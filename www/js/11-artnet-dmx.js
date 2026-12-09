"use strict";
/* ============================================================================
   Zaskia3D — 11-artnet-dmx.js: Live DMX 512 Buffer, Auto-Nudge Beam, Art-Net UDP, Failsafe ESP32 & Background Worker
   ============================================================================ */

/* ============================================================================
   15. SINGLE-GATE LIVE DMX 512 BUFFER + BACKGROUND ART-NET FOREGROUND SERVICE
   ============================================================================ */
const beamNudgeState = [];
function triggerBeamFxRefresh(indices = null, delayMs = 0) {
  const nowMs = activeNowMs || performance.now();
  const list = Array.isArray(indices) ? indices : state.fx.map((f, i) => f.type === "beam" ? i : -1).filter((i) => i >= 0);
  list.forEach((idx) => {
    const ns = beamNudgeState[idx] || (beamNudgeState[idx] = { lastDim: -1, anchorDim: -1, lastShutter: -1, pendingAtMs: 0, maxWaitMs: 0, activeUntilMs: 0, cooldownUntilMs: 0 });
    ns.cooldownUntilMs = 0;
    if (delayMs > 0) {
      ns.pendingAtMs = nowMs + delayMs;
      ns.maxWaitMs = nowMs + delayMs + 250;
    } else {
      ns.pendingAtMs = 0;
      ns.activeUntilMs = nowMs + 95;
    }
  });
}

const dmxUniverse = new Uint8Array(512);
const artNetPacket = new Uint8Array(530);
let artNetSeq = 1;
let artNetLastSendMs = 0;
let artNetSentCount = 0;
let artNetPps = 0;
let artNetInFlight = false;
let artNetLastErr = "";
let artNetNativeReady = false;
let artNetWifiBound = false;
let artNetBgRunning = false;
let webWakeLockSentinel = null;
let lastMonTickMs = 0;
let bgFallbackTimer = null;

let lastFsCfgSendMs = 0;
let artNetDropLogged = false;

function getArtNetPhysicalFlag(isStopResmi = false) {
  if (isStopResmi) return 0xff;
  if (state.artnet && state.artnet.failsafeEnabled !== false) {
    const halfSecs = clamp(Math.round((state.artnet.failsafeTimeoutSec || 2.5) * 2), 1, 120);
    return 0x80 | (halfSecs & 0x7f);
  }
  return 0x00;
}

function initArtNetHeader(isStopResmi = false) {
  const id = [0x41, 0x72, 0x74, 0x2d, 0x4e, 0x65, 0x74, 0x00];
  artNetPacket.set(id, 0);
  artNetPacket[8]  = 0x00;
  artNetPacket[9]  = 0x50;
  artNetPacket[10] = 0x00;
  artNetPacket[11] = 0x0e;
  artNetPacket[13] = getArtNetPhysicalFlag(isStopResmi);
  const u = clamp(Math.round(state.artnet.universe || 0), 0, 32767);
  artNetPacket[14] = u & 0xff;
  artNetPacket[15] = (u >> 8) & 0x7f;
  artNetPacket[16] = 0x02;
  artNetPacket[17] = 0x00;
}

function buildStopResmiPayloadBase64() {
  const stopPkt = new Uint8Array(530);
  const id = [0x41, 0x72, 0x74, 0x2d, 0x4e, 0x65, 0x74, 0x00];
  stopPkt.set(id, 0);
  stopPkt[8]  = 0x00;
  stopPkt[9]  = 0x50;
  stopPkt[10] = 0x00;
  stopPkt[11] = 0x0e;
  stopPkt[12] = artNetSeq;
  stopPkt[13] = 0xff; // Kode Stop Resmi (patuh penuh tombol Stop Art-Net!)
  const u = clamp(Math.round(state.artnet.universe || 0), 0, 32767);
  stopPkt[14] = u & 0xff;
  stopPkt[15] = (u >> 8) & 0x7f;
  stopPkt[16] = 0x02;
  stopPkt[17] = 0x00;
  stopPkt.set(dmxUniverse, 18);
  return uint8ToBase64(stopPkt);
}

function buildFailsafeConfigPayloadBase64() {
  const beams = getBeamIndicesSorted().slice(0, 16);
  const prof = state.profiles.beam || makeDefaultProfiles().beam;
  const offs = prof.offs || {};
  const sh = prof.shutter || { open: 255, closed: 0 };
  const lim = state.ptLimit || { enabled: false, panMin: 20, panMax: 235, tiltMin: 25, tiltMax: 220 };

  const buf = new Uint8Array(16 + beams.length * 14);
  const magic = [0x5a, 0x33, 0x44, 0x46, 0x53, 0x43, 0x46, 0x47]; // "Z3DFSCFG"
  buf.set(magic, 0);
  buf[8] = 0x01; // version 1
  const fsOn = state.artnet.failsafeEnabled !== false;
  buf[9] = (fsOn ? 0x01 : 0x00) | (lim.enabled ? 0x02 : 0x00);
  buf[10] = clamp(Math.round((state.artnet.failsafeTimeoutSec || 2.5) * 2), 1, 120);
  buf[11] = beams.length;
  buf[12] = lim.enabled ? clamp(Math.round(lim.panMin), 0, 255) : 15;
  buf[13] = lim.enabled ? clamp(Math.round(lim.panMax), 0, 255) : 240;
  buf[14] = lim.enabled ? clamp(Math.round(lim.tiltMin), 0, 255) : 20;
  buf[15] = lim.enabled ? clamp(Math.round(lim.tiltMax), 0, 255) : 235;

  const putU16 = (pos, val) => {
    const v = clamp(Math.round(val || 0), 0, 512);
    buf[pos] = v & 0xff;
    buf[pos + 1] = (v >> 8) & 0xff;
  };

  for (let i = 0; i < beams.length; i++) {
    const f = state.fx[beams[i]];
    const o = 16 + i * 14;
    const chOf = (k) => (offs[k] && offs[k] > 0) ? (f.addr + offs[k] - 1) : 0;
    putU16(o + 0,  chOf("pan"));
    putU16(o + 2,  chOf("panFine"));
    putU16(o + 4,  chOf("tilt"));
    putU16(o + 6,  chOf("tiltFine"));
    putU16(o + 8,  chOf("dim"));
    putU16(o + 10, chOf("strobe"));
    buf[o + 12] = clamp(Math.round(sh.open ?? 255), 0, 255);
    buf[o + 13] = clamp(Math.round(sh.closed ?? 0), 0, 255);
  }
  return uint8ToBase64(buf);
}

function sendFailsafeConfigToEsp32() {
  if (!state.artnet.enabled) return;
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.sendRaw !== "function") return;
  lastFsCfgSendMs = performance.now();
  try {
    Promise.resolve(plugin.sendRaw({
      ip: state.artnet.ip || "192.168.4.1",
      port: state.artnet.port || 6454,
      payload: buildFailsafeConfigPayloadBase64()
    })).catch(() => {});
  } catch (e) {}
}

function uint8ToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function getNativeArtNetPlugin() {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.ArtNet)
    ? window.Capacitor.Plugins.ArtNet
    : null;
}

/**
 * SINGLE-GATE DMX OUTPUT ENGINE (ANTI-BENTROK 100%):
 *  - Jika testRaw.active === true -> HANYA menulis nilai fader Raw 0-255 dari Tab Test!
 *  - Jika testRaw.active === false -> HANYA menjalankan Mesin Live (FX, Chase 4 Beam, Cue, Flash, Safe Cmd)!
 */
function computeLiveDmxUniverse(tmSec) {
  dmxUniverse.fill(0);
  let activeChCount = 0;

  // GATE A: TEST MANUAL RAW 16CH (ISOLATED)
  if (testRaw.active && !liveLocked) {
    const targets = getTestTargetIndices();
    for (let t = 0; t < targets.length; t++) {
      const f = state.fx[targets[t]];
      if (!f) continue;
      const fp = getFixtureFootprint(f.type);
      for (let ch = 1; ch <= fp; ch++) {
        const dmxCh = f.addr + ch - 1;
        const v = clamp(Math.round(testRaw.values[ch - 1] || 0), 0, 255);
        if (dmxCh >= 1 && dmxCh <= state.maxCh && dmxCh <= 512) {
          dmxUniverse[dmxCh - 1] = v;
          if (v > 0) activeChCount++;
        }
      }
    }
    return activeChCount;
  }

  // GATE B: LIVE SHOW ENGINE (Unified 6-Layer Non-Destructive Stack + Anti-Reset Beam Auto-Nudge)
  const fxTime = getFxTimeSec(tmSec);
  const useAntiReset = !!(state.profiles.beam && state.profiles.beam.antiResetNudge !== false);
  const nowMs = activeNowMs || performance.now();

  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const eff = computeEffectiveFixtureOutput(i, f, fxTime);
    let sendEff = eff;

    if (f.type === "beam" && useAntiReset) {
      const actualDim = mapBeamDimmerDmx(eff.dim);
      let ns = beamNudgeState[i];
      if (!ns) {
        ns = { lastDim: actualDim, anchorDim: actualDim, lastShutter: -1, pendingAtMs: 0, maxWaitMs: 0, activeUntilMs: 0, cooldownUntilMs: 0 };
        beamNudgeState[i] = ns;
      }
      const shProf = (state.profiles.beam && state.profiles.beam.shutter) || {};
      const usingSoftChop = (shProf.softStrobe !== false && !shProf.rawMode && !eff.shutterOverride && (eff.strobe || 0) > 0);
      const curShutter = usingSoftChop ? (shProf.open ?? 255) : mapShutterDmx("beam", eff.strobe ?? 0, eff.shutterOverride, tmSec);
      if (ns.lastShutter === -1) ns.lastShutter = curShutter;

      const dimTurnedOnOr255 = (ns.lastDim < 255 && actualDim === 255) || (ns.lastDim >= 255 && actualDim < 255 && actualDim > 0);
      const dimShiftedWhileSub255 = actualDim > 0 && actualDim < 255 && Math.abs(actualDim - ns.anchorDim) >= 5;
      const shutterChanged = curShutter !== ns.lastShutter;

      if (!(eff.isBlinder || eff.isStrobeFlash) && (dimTurnedOnOr255 || dimShiftedWhileSub255 || shutterChanged) && nowMs >= ns.cooldownUntilMs) {
        if (ns.pendingAtMs === 0) ns.maxWaitMs = nowMs + 440;
        ns.pendingAtMs = Math.min(ns.maxWaitMs, nowMs + 175);
        ns.anchorDim = actualDim;
      }
      ns.lastDim = actualDim;
      ns.lastShutter = curShutter;

      if (ns.pendingAtMs > 0 && nowMs >= ns.pendingAtMs) {
        ns.pendingAtMs = 0;
        ns.maxWaitMs = 0;
        ns.activeUntilMs = nowMs + 115; // ~4 frame Art-Net 35Hz
        ns.cooldownUntilMs = nowMs + 480;
        lastBeamNudgeFireMs = nowMs;
      }

      if (nowMs < ns.activeUntilMs && actualDim > 0) {
        const hasOpticalFx = (eff.col > 0) || (eff.gobo > 0) || (eff.prism > 0);
        if (hasOpticalFx) {
          sendEff = Object.assign({}, eff);
          if (eff.col > 0)   sendEff.col   = eff.col <= 252 ? (eff.col + 3) : (eff.col - 3);
          if (eff.gobo > 0)  sendEff.gobo  = eff.gobo <= 251 ? (eff.gobo + 4) : (eff.gobo - 4);
          if (eff.prism > 0) sendEff.prism = eff.prism <= 251 ? (eff.prism + 4) : (eff.prism - 4);
        }
      }
    }

    const rows = getFixtureChannels(f, i, sendEff, sendEff.shutterOverride);
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const r = rows[rIdx];
      if (r.ch >= 1 && r.ch <= state.maxCh && r.ch <= 512) {
        dmxUniverse[r.ch - 1] = r.v;
        if (r.v > 0) activeChCount++;
      }
    }
  }
  return activeChCount;
}

function tickArtNetOutput(nowMs) {
  if (!state.artnet.enabled) return;
  const intervalMs = 1000 / clamp(state.artnet.hz || 35, 10, 44);
  if (nowMs - artNetLastSendMs < intervalMs) return;
  artNetLastSendMs = nowMs;

  if ((performance.now() - lastFsCfgSendMs) > 2500) sendFailsafeConfigToEsp32();
  initArtNetHeader(false);
  artNetPacket[12] = artNetSeq;
  artNetSeq = artNetSeq >= 255 ? 1 : artNetSeq + 1;
  artNetPacket.set(dmxUniverse, 18);

  const plugin = getNativeArtNetPlugin();
  if (plugin) {
    if (artNetInFlight) return;
    artNetInFlight = true;
    const payload = uint8ToBase64(artNetPacket);
    Promise.resolve(plugin.send({
      ip: state.artnet.ip || "192.168.4.1",
      port: state.artnet.port || 6454,
      payload
    })).then((res) => {
      artNetInFlight = false;
      artNetSentCount++;
      artNetLastErr = (res && res.error) ? String(res.error) : "";
      if (artNetLastErr) {
        artNetFailCount++;
      } else {
        if (artNetDropLogged) {
          artNetDropLogged = false;
          pushSystemLog("Koneksi Art-Net pulih — kembali ke kontrol Live.");
        }
        artNetLastOkMs = performance.now();
      }
      if (res && typeof res.wifiBound === "boolean") artNetWifiBound = res.wifiBound;
      if (res && typeof res.backgroundRunning === "boolean") artNetBgRunning = res.backgroundRunning;
    }).catch((err) => {
      artNetInFlight = false;
      artNetFailCount++;
      artNetLastErr = (err && err.message) ? err.message : "Gagal kirim UDP";
    });
  } else {
    artNetSentCount++;
    artNetLastOkMs = performance.now();
  }
}

async function toggleArtNetEnabled() {
  state.artnet.enabled = !state.artnet.enabled;
  artNetLastErr = "";
  initArtNetHeader();
  const plugin = getNativeArtNetPlugin();

  if (state.artnet.enabled) {
    applyWakeLock(state.artnet.wakeLock);
    startBackgroundJsFallback();
    if (plugin) {
      if (typeof plugin.requestNotifPermission === "function") {
        try { await plugin.requestNotifPermission(); } catch (e) {}
      }
      if (typeof plugin.startBackground === "function") {
        try {
          const res = await plugin.startBackground({
            ip: state.artnet.ip || "192.168.4.1",
            port: state.artnet.port || 6454,
            hz: state.artnet.hz || 35
          });
          artNetBgRunning = !!(res && res.backgroundRunning);
        } catch (e) {}
      }
    }
    artNetDropLogged = false;
    sendFailsafeConfigToEsp32();
    const fsInfo = state.artnet.failsafeEnabled !== false ? ` · Failsafe ${state.artnet.failsafeTimeoutSec || 2.5}s` : "";
    pushSystemLog(`Art-Net LIVE → ${state.artnet.ip}:${state.artnet.port} (${state.artnet.hz}Hz${fsInfo})`);
    showToast(
      artNetNativeReady
        ? `Art-Net LIVE + Background aktif${fsInfo} → ${state.artnet.ip}:${state.artnet.port}`
        : "Art-Net aktif dalam mode Simulasi Browser.",
      "ok"
    );
  } else {
    stopBackgroundJsFallback();
    const stopPayload = buildStopResmiPayloadBase64();
    if (plugin && typeof plugin.stopBackground === "function") {
      try {
        await plugin.stopBackground({
          ip: state.artnet.ip || "192.168.4.1",
          port: state.artnet.port || 6454,
          stopPayload
        });
      } catch (e) {}
    }
    artNetBgRunning = false;
    artNetDropLogged = false;
    pushSystemLog("Art-Net Stop Resmi (0xFF ×3) → lampu langsung diam.");
    showToast("■ Art-Net dihentikan (Stop Resmi terkirim ke ESP32).");
  }

  syncArtNetUI();
  persist();
}

let bgWorker = null;
let bgWorkerUrl = null;
let silentKeepAliveCtx = null;
let lastRafNowMs = 0;

function startSilentAudioKeepAlive() {
  if (silentKeepAliveCtx) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 30;
    gain.gain.value = 0.00001; // Hening total, mencegah WebView Android mencekik timer ke 1Hz saat minimize
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    silentKeepAliveCtx = ctx;
  } catch (e) {}
}

function stopSilentAudioKeepAlive() {
  if (silentKeepAliveCtx) {
    try { silentKeepAliveCtx.close(); } catch (e) {}
    silentKeepAliveCtx = null;
  }
}

function runBackgroundDmxStep() {
  if (!state.artnet.enabled) { stopBackgroundJsFallback(); return; }
  const nowMs = performance.now();
  // Saat foreground (rAF aktif baru jalan <45ms lalu), biarkan rAF yang menangani agar tidak dobel
  if (!document.hidden && (nowMs - lastRafNowMs) < 45) return;

  activeNowMs = nowMs;
  activeNowSec = nowMs * 0.001;
  if (cueRunner) tickPlayback(nowMs);
  if (smoothTrans) tickSmoothTransition(nowMs);
  tickAutoBusk(nowMs);
  tickMicBeat(nowMs);
  tickAiDirector(nowMs);
  tickMicMonitor(nowMs);
  tickSafeCmd(nowMs);
  tickAutoShowPlayback();
  tickCueTimecode();
  computeLiveDmxUniverse(activeNowSec);
  tickArtNetOutput(nowMs);
}

function startBackgroundJsFallback() {
  if (!state.artnet.enabled) return;
  startSilentAudioKeepAlive();

  if (!bgWorker && typeof Worker !== "undefined") {
    try {
      const hz = clamp(state.artnet.hz || 35, 25, 40);
      const periodMs = Math.max(22, Math.round(1000 / hz));
      const code = `let t=setInterval(()=>postMessage(1),${periodMs});onmessage=e=>{if(e.data==="stop")clearInterval(t);};`;
      const blob = new Blob([code], { type: "application/javascript" });
      bgWorkerUrl = URL.createObjectURL(blob);
      bgWorker = new Worker(bgWorkerUrl);
      bgWorker.onmessage = () => runBackgroundDmxStep();
      return;
    } catch (e) {
      bgWorker = null;
    }
  }
  if (!bgFallbackTimer && !bgWorker) {
    bgFallbackTimer = setInterval(runBackgroundDmxStep, 28);
  }
}

function stopBackgroundJsFallback() {
  if (bgWorker) {
    try { bgWorker.postMessage("stop"); bgWorker.terminate(); } catch (e) {}
    bgWorker = null;
  }
  if (bgWorkerUrl) {
    try { URL.revokeObjectURL(bgWorkerUrl); } catch (e) {}
    bgWorkerUrl = null;
  }
  if (bgFallbackTimer) {
    clearInterval(bgFallbackTimer);
    bgFallbackTimer = null;
  }
  if (!state.artnet.enabled) stopSilentAudioKeepAlive();
}

async function applyWakeLock(enabled) {
  const plugin = getNativeArtNetPlugin();
  if (plugin && typeof plugin.setWakeLock === "function") {
    try { await plugin.setWakeLock({ enabled: !!enabled }); } catch (e) {}
  }
  if ("wakeLock" in navigator) {
    try {
      if (enabled && !webWakeLockSentinel) {
        webWakeLockSentinel = await navigator.wakeLock.request("screen");
        webWakeLockSentinel.addEventListener("release", () => { webWakeLockSentinel = null; });
      } else if (!enabled && webWakeLockSentinel) {
        await webWakeLockSentinel.release();
        webWakeLockSentinel = null;
      }
    } catch (e) {}
  }
}

function checkNativeArtNetStatus() {
  const plugin = getNativeArtNetPlugin();
  artNetNativeReady = !!plugin;
  if (plugin && typeof plugin.getStatus === "function") {
    Promise.resolve(plugin.getStatus()).then((res) => {
      artNetNativeReady = !!(res && res.native);
      artNetWifiBound = !!(res && res.wifiBound);
      artNetBgRunning = !!(res && res.backgroundRunning);
      syncArtNetUI();
    }).catch(() => syncArtNetUI());
  } else {
    syncArtNetUI();
  }
}

function syncArtNetUI() {
  const an = state.artnet;
  if ($("#artnetIp")) $("#artnetIp").value = an.ip;
  if ($("#artnetUniv")) $("#artnetUniv").value = String(an.universe);
  if ($("#artnetHz")) $("#artnetHz").value = String(an.hz);
  if ($("#chkWakeLock")) $("#chkWakeLock").checked = !!an.wakeLock;
  if ($("#chkArtNetFailsafe")) $("#chkArtNetFailsafe").checked = an.failsafeEnabled !== false;
  if ($("#artnetFsTimeout")) $("#artnetFsTimeout").value = String(an.failsafeTimeoutSec || 2.5);

  const btn = $("#btnArtNetToggle");
  if (btn) {
    btn.textContent = an.enabled ? "■ Stop Art-Net" : "▶ Kirim Art-Net";
    btn.setAttribute("aria-pressed", String(!!an.enabled));
  }
  const qBtn = $("#btnArtNetQuick");
  if (qBtn) qBtn.setAttribute("aria-pressed", String(!!an.enabled));
  const qDot = $("#artnetQuickDot");
  if (qDot) qDot.classList.toggle("is-live", !!an.enabled);
  const qTxt = $("#artnetQuickTxt");
  if (qTxt) qTxt.textContent = an.enabled ? `${artNetPps || an.hz}Hz` : "Art-Net";

  const dot = $("#artnetDot");
  if (dot) dot.classList.toggle("is-live", !!an.enabled);
  const badge = $("#artnetBadge");
  if (badge) badge.classList.toggle("hidden", !an.enabled);

  const st = $("#artnetModeStatus");
  if (st) {
    if (artNetNativeReady) {
      const routeTxt = artNetWifiBound ? "Wi-Fi Terkunci" : "Jalur Default";
      const bgTxt = artNetBgRunning ? " · BG Service ON" : "";
      st.textContent = artNetLastErr
        ? `APK Native · Error: ${artNetLastErr}`
        : `APK Native (${routeTxt}${bgTxt}) → ${an.ip}:${an.port}`;
      st.style.color = artNetLastErr ? "var(--bad)" : "var(--ok)";
    } else {
      st.textContent = an.enabled
        ? `Simulasi Browser (Build APK untuk kirim UDP & Background Service ke ${an.ip})`
        : "Mode Browser (Build APK untuk output Wi-Fi UDP & Folder Documents/Zaskia3D)";
      st.style.color = "var(--mute)";
    }
  }
}

function renderLiveDmxMonitor() {
  if (activeTab !== "dmx") return;
  const host = $("#dmxLiveMonGrid");
  if (!host) return;
  const mode = $("#dmxMonRange") ? $("#dmxMonRange").value : "patched";

  let chList = [];
  if (mode === "patched") {
    const chSet = new Set();
    state.fx.forEach((f, i) => {
      getFixtureChannels(f, i, f).forEach((r) => {
        if (r.ch >= 1 && r.ch <= state.maxCh && r.ch <= 512) chSet.add(r.ch);
      });
    });
    chList = Array.from(chSet).sort((a, b) => a - b);
  } else {
    const [a, b] = mode.split("-").map(Number);
    const lim = Math.min(b, state.maxCh, 512);
    for (let c = a; c <= lim; c++) chList.push(c);
  }

  const keySig = chList.join(",");
  if (host.dataset.sig !== keySig) {
    host.dataset.sig = keySig;
    host.innerHTML = "";
    chList.forEach((ch) => {
      const cell = document.createElement("div");
      cell.className = "dmx-cell";
      cell.dataset.ch = String(ch);
      cell.innerHTML = `<div class="dmx-cell-bar" style="height:0%"></div><div class="dmx-cell-ch">Ch ${ch}</div><div class="dmx-cell-val">0</div>`;
      host.appendChild(cell);
    });
  }

  const cells = host.children;
  for (let k = 0; k < cells.length; k++) {
    const cell = cells[k];
    const ch = Number(cell.dataset.ch);
    const v = dmxUniverse[ch - 1] || 0;
    cell.firstChild.style.height = Math.round((v / 255) * 100) + "%";
    cell.lastChild.textContent = String(v);
  }
}

