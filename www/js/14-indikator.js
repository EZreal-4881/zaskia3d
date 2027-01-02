"use strict";
/* ============================================================================
   Zaskia3D — 14-indikator.js: Accordion Cards, Battery, Tab Indikator, On-Demand RAM Monitor & 5s Factory Reset
   ============================================================================ */

/* ============================================================================
   15B. ZASKIA3D v6.5: KARTU BUKA-TUTUP (↓/↑), TAB INDIKATOR & RESET UNIVERSAL 5s
   ============================================================================ */
let collapsedCardsMap = {};
function loadCollapsedCards() {
  try {
    const raw = localStorage.getItem(CARD_COLLAPSE_KEY);
    if (raw) collapsedCardsMap = JSON.parse(raw) || {};
  } catch (e) { collapsedCardsMap = {}; }
}
function saveCollapsedCards() {
  try { localStorage.setItem(CARD_COLLAPSE_KEY, JSON.stringify(collapsedCardsMap)); } catch (e) {}
}

function setCardCollapsed(cardEl, collapsed, save = true) {
  if (!cardEl) return;
  const cid = cardEl.dataset.cardId;
  cardEl.classList.toggle("is-collapsed", !!collapsed);
  const btn = cardEl.querySelector(":scope > .zcard-head > .zcard-toggle");
  if (btn) {
    // Tertutup -> tampilkan ↓ (buka ke bawah); Terbuka -> tampilkan ↑ (tutup ke atas)
    btn.textContent = collapsed ? "↓" : "↑";
    btn.setAttribute("aria-expanded", String(!collapsed));
    btn.title = collapsed ? "Buka kartu ke bawah" : "Tutup kartu ke atas";
  }
  if (save && cid) {
    if (collapsed) collapsedCardsMap[cid] = true;
    else delete collapsedCardsMap[cid];
    saveCollapsedCards();
  }
}

function initCollapsibleCards() {
  loadCollapsedCards();
  const cards = $$("[data-card-id]");
  cards.forEach((card) => {
    if (card.dataset.cardInited === "1") return;
    card.dataset.cardInited = "1";
    const cid = card.dataset.cardId;
    const title = card.dataset.cardTitle || "Bagian";
    card.classList.add("zcard");

    const body = document.createElement("div");
    body.className = "zcard-body space-y-2";
    while (card.firstChild) {
      body.appendChild(card.firstChild);
    }

    const head = document.createElement("div");
    head.className = "zcard-head";
    const tSpan = document.createElement("span");
    tSpan.className = "zcard-title";
    tSpan.textContent = title;
    const tBtn = document.createElement("button");
    tBtn.type = "button";
    tBtn.className = "zcard-toggle no-pin";
    tBtn.textContent = "↑";
    tBtn.setAttribute("aria-expanded", "true");

    const onToggle = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willCollapse = !card.classList.contains("is-collapsed");
      setCardCollapsed(card, willCollapse, true);
    };
    head.addEventListener("click", onToggle);
    tBtn.addEventListener("click", onToggle);

    head.append(tSpan, tBtn);
    card.append(head, body);

    if (collapsedCardsMap[cid]) {
      setCardCollapsed(card, true, false);
    }
  });

  // Tambah bar kecil Buka Semua ↓ / Tutup Semua ↑ di tab yang punya >= 2 kartu
  $$(".tab-panel").forEach((panel) => {
    const pCards = Array.from(panel.querySelectorAll("[data-card-id]"));
    if (pCards.length < 2 || panel.querySelector(".zcard-batch-bar")) return;
    const bar = document.createElement("div");
    bar.className = "zcard-batch-bar";
    const bOpen = document.createElement("button");
    bOpen.type = "button";
    bOpen.className = "btn btn-xs no-pin zcard-batch-btn";
    bOpen.textContent = "Buka Semua ↓";
    bOpen.onclick = () => pCards.forEach((c) => setCardCollapsed(c, false, true));
    const bClose = document.createElement("button");
    bClose.type = "button";
    bClose.className = "btn btn-xs no-pin zcard-batch-btn";
    bClose.textContent = "Tutup Semua ↑";
    bClose.onclick = () => pCards.forEach((c) => setCardCollapsed(c, true, true));
    bar.append(bOpen, bClose);
    panel.insertBefore(bar, panel.firstChild);
  });
}

function initBatteryMonitor() {
  if (typeof navigator.getBattery !== "function") return;
  navigator.getBattery().then((bat) => {
    const syncBat = () => {
      batteryLevelPct = Math.round((bat.level || 0) * 100);
      batteryCharging = !!bat.charging;
    };
    syncBat();
    bat.addEventListener("levelchange", syncBat);
    bat.addEventListener("chargingchange", syncBat);
  }).catch(() => {});
}

let indLogFilter = "all";

function normalizeSystemLogEntry(entry) {
  if (entry && typeof entry === "object") {
    return {
      ts: String(entry.ts || "--:--:--"),
      msg: String(entry.msg || ""),
      level: String(entry.level || "info").toLowerCase(),
      code: String(entry.code || "").trim()
    };
  }
  const raw = String(entry || "");
  const m = raw.match(/^\[(\d{2}:\d{2}:\d{2})\]\s*(.*)$/);
  const ts = m ? m[1] : "--:--:--";
  const msg = m ? m[2] : raw;
  let level = "info";
  if (/gagal|error|putus|brownout|timeout|ditolak/i.test(msg)) level = "err";
  else if (/peringatan|warn|idle|lemah|bentrok/i.test(msg)) level = "warn";
  return { ts, msg, level, code: "" };
}

function syncIndLogErrBadge() {
  const badge = $("#indLogErrBadge");
  if (!badge) return;
  let errCnt = 0;
  for (let i = 0; i < systemEventLogs.length; i++) {
    if (normalizeSystemLogEntry(systemEventLogs[i]).level === "err") errCnt++;
  }
  badge.textContent = String(errCnt > 99 ? "99+" : errCnt);
  badge.classList.toggle("hidden", errCnt === 0);
}

function renderIndikatorLogs() {
  syncIndLogErrBadge();
  $$(".ind-log-filter").forEach((b) => {
    b.setAttribute("aria-pressed", String((b.dataset.lfilt || "all") === indLogFilter));
  });
  const host = $("#indLogList");
  if (!host) return;
  const entries = systemEventLogs.map(normalizeSystemLogEntry);
  const filtered = entries.filter((e) => {
    if (indLogFilter === "err") return e.level === "err";
    if (indLogFilter === "warn") return e.level === "warn";
    if (indLogFilter === "sys") {
      return /^(KBD|DMX|ARTNET|ESP)/i.test(e.code) || /keyboard|kbd|dmx|art-?net|esp32|wi-?fi|failsafe/i.test(e.msg);
    }
    return true;
  });
  const sig = indLogFilter + "|" + filtered.slice(0, 60).map((e) => `${e.ts}|${e.level}|${e.code}|${e.msg}`).join("\n");
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig;
  if (!filtered.length) {
    host.innerHTML = '<div class="t-mute italic">Belum ada catatan pada filter ini.</div>';
    return;
  }
  host.innerHTML = "";
  filtered.slice(0, 60).forEach((e) => {
    const row = document.createElement("div");
    const lvlCls = e.level === "err" ? " is-err" : (e.level === "warn" ? " is-warn" : (e.level === "ok" ? " is-ok" : ""));
    row.className = "ind-log-row" + lvlCls;
    const tsEl = document.createElement("span");
    tsEl.className = "font-mono t-mute shrink-0 text-[9.5px]";
    tsEl.textContent = `[${e.ts}]`;
    row.appendChild(tsEl);
    if (e.code) {
      const cd = document.createElement("span");
      cd.className = "ind-log-code";
      cd.textContent = `[${e.code}]`;
      row.appendChild(cd);
    }
    const msgEl = document.createElement("span");
    msgEl.className = "flex-1 min-w-0";
    msgEl.textContent = e.msg;
    row.appendChild(msgEl);
    host.appendChild(row);
  });
}

function runLampConnectionDiagnostic() {
  const host = $("#indLampDiagResult");
  if (!host) return;
  const findings = [];
  const addFinding = (sev, title, detail) => findings.push({ sev, title, detail });

  // 1. Jalur HP -> Wi-Fi -> ESP32
  if (!state.artnet || !state.artnet.enabled) {
    addFinding("err", "1. Art-Net DMX sedang OFF", "Aktifkan saklar Art-Net di Tab DMX / Indikator agar sinyal dikirim ke ESP32.");
  } else {
    const anParts = [
      `Target ${state.artnet.ip || "192.168.4.1"}:${state.artnet.port || 6454}`,
      `Native: ${artNetNativeReady ? "Ya" : "Browser"}`,
      `Wi-Fi Bound: ${artNetWifiBound ? "Ya" : "Belum"}`,
      `Rate: ${artNetPps || 0} pkt/dtk`
    ];
    if (artNetLastErr) {
      addFinding("err", "1. Error Pengiriman Art-Net", `${artNetLastErr} (${anParts.join(" · ")})`);
    } else if (artNetNativeReady && !artNetWifiBound) {
      addFinding("warn", "1. Wi-Fi Belum Terikat ke AP ESP32", `Pastikan HP terhubung ke Wi-Fi ESP32 & matikan data seluler otomatis. (${anParts.join(" · ")})`);
    } else if ((artNetPps || 0) <= 0) {
      addFinding("warn", "1. Paket Art-Net 0 pkt/dtk", anParts.join(" · "));
    } else {
      addFinding("ok", "1. Jalur HP → Wi-Fi → ESP32 Aktif", anParts.join(" · "));
    }
  }
  if (typeof esp32Monitor !== "undefined" && esp32Monitor.enabled) {
    const st = esp32Monitor.status;
    const nowMonMs = performance.now();
    const stale = !st || (esp32Monitor.lastReplyMs > 0 && (nowMonMs - esp32Monitor.lastReplyMs) > 5000);
    if (stale) {
      addFinding("warn", "1b. Monitor ESP32 Timeout", "ESP32 tidak membalas paket status >5 detik. Cek IP target & koneksi Wi-Fi.");
    } else {
      const flags = [];
      if (st.brownout) flags.push("BROWNOUT (Catu daya ESP32 drop!)");
      if (st.fallbackAp) flags.push("Fallback AP aktif");
      if (st.otaEnabled) flags.push("Mode OTA aktif");
      if (flags.length) addFinding(st.brownout ? "err" : "warn", "1b. Status Peringatan ESP32", flags.join(" · "));
    }
  }

  // 2. Universe & Alamat
  const baseUniv = Number(state.artnet && state.artnet.universe) || 0;
  const maxCh = clamp(Number(state.maxCh) || 256, 1, 2048);
  const hiAddrFx = state.fx.map((f, i) => ({ f, i })).filter(({ f }) => (Number(f.addr) || 1) > 512);
  if (baseUniv > 0 || hiAddrFx.length > 0) {
    const notes = [];
    if (baseUniv > 0) notes.push(`Universe dasar = ${baseUniv} (node ESP32 standar umumnya membaca Universe 0)`);
    if (hiAddrFx.length > 0) notes.push(`${hiAddrFx.length} unit berada di Ch > 512 (${hiAddrFx.map((x) => "L" + (x.i + 1) + "@" + x.f.addr).join(", ")})`);
    addFinding("warn", "2. Peringatan Universe / Alamat > 512", notes.join(" · "));
  } else {
    addFinding("ok", "2. Universe & Alamat Normal", `Universe 0 · Batas ${maxCh} Ch · ${state.fx.length} lampu dalam rentang 1–512.`);
  }

  // 3. Penghalang Layer Software & Konflik DMX
  const blockers = [];
  if (typeof testRaw !== "undefined" && testRaw.active) blockers.push("Gate A Test Raw 16CH AKTIF (mem-bypass mesin Live)");
  if (typeof faderBlind !== "undefined" && faderBlind) {
    if (typeof faderBlindMode !== "undefined" && faderBlindMode === "freeze") {
      blockers.push("Blind Edit FREEZE AKTIF (output fisik ditahan di snapshot; Blackout/Flash/Park tetap tembus)");
    } else {
      blockers.push("Blind Edit AKTIF (panggung tetap Live Jalan; editan fader 3D belum diterapkan)");
    }
  }
  if (blackout) blockers.push("BLACKOUT AKTIF (semua dimmer dipaksa 0)");
  if (masterDim < 10) blockers.push(`Master Dimmer rendah (${masterDim}%)`);
  const gmDiag = typeof getActiveSubDimSummary === "function" ? getActiveSubDimSummary() : null;
  if (gmDiag && Array.isArray(gmDiag.items)) {
    gmDiag.items.forEach((it) => {
      if (it.mute) blockers.push(`Group Master ${it.name} MUTE (dimmer dipaksa 0)`);
      else if (it.pct <= 0) blockers.push(`Group Master ${it.name} 0% (${it.mode === "limit" ? "LIMIT" : "SCALE"})`);
    });
  }
  if (typeof faderHighlight !== "undefined" && faderHighlight) {
    const llOn = typeof isFaderLowlightActive === "function" && isFaderLowlightActive();
    blockers.push(`Highlight (${llOn ? "HL+LL" : "HL"}) AKTIF (hanya ${sel.size} lampu terpilih terang penuh)`);
  }
  const parkCnt = Object.keys(dmxPark || {}).length;
  if (parkCnt > 0) blockers.push(`DMX Park mengunci ${parkCnt} channel`);
  if (typeof analyzeDmxChannels === "function") {
    const an = analyzeDmxChannels();
    if (an && an.conflictCount > 0) blockers.push(`${an.conflictCount} channel bentrok antar-lampu`);
    if (an && an.overflowCount > 0) blockers.push(`${an.overflowCount} channel melebihi batas maxCh (${maxCh})`);
  }
  if (blockers.length) {
    addFinding("warn", "3. Penghalang Layer / Konflik DMX", blockers.join(" · "));
  } else {
    addFinding("ok", "3. Layer Software & Peta DMX Bersih", "Tidak ada Blackout, Blind, Test Raw, Submaster 0%, maupun bentrok alamat.");
  }

  // 4. Byte Output Aktual (dmxUniverse 0-based) per unit L1..Ln
  const lockDimNotes = [];
  const unitLines = state.fx.map((f, idx) => {
    const prof = getFixtureProfile(f);
    const offs = prof.offs || {};
    const base = Math.max(1, Number(f.addr) || 1);
    const readOff = (k) => {
      const o = Number(offs[k]) || 0;
      if (o <= 0) return null;
      const chIdx = base + o - 2; // 0-based index in dmxUniverse
      return (chIdx >= 0 && chIdx < dmxUniverse.length) ? dmxUniverse[chIdx] : 0;
    };
    if (prof.isRawDirect) {
      const b0 = dmxUniverse[base - 1] || 0;
      const b1 = dmxUniverse[base] || 0;
      const b2 = dmxUniverse[base + 1] || 0;
      const b3 = dmxUniverse[base + 2] || 0;
      return `L${idx + 1}@${base} [RAW]: ${b0},${b1},${b2},${b3}...`;
    }
    const dimB = readOff("dim");
    const strB = readOff("strobe");
    const rB = readOff("r"), gB = readOff("g"), bB = readOff("b"), wB = readOff("w");
    const panB = readOff("pan"), tiltB = readOff("tilt");
    if (f.type === "beam" && prof.lockDim255 && (dimB === null || dimB < 15)) {
      const fxT = getFxTimeSec(activeNowSec);
      const effNow = typeof resolveStageLiveFixtureOutput === "function"
        ? resolveStageLiveFixtureOutput(idx, f, fxT)
        : (typeof computeEffectiveFixtureOutput === "function" ? computeEffectiveFixtureOutput(idx, f, fxT) : null);
      if (!effNow || (effNow.dim || 0) < 15) {
        lockDimNotes.push(`L${idx + 1} (Dim < 15 · mode 255-Lock akan membuka dimmer penuh begitu naik ≥15)`);
      }
    }
    const parts = [];
    if (dimB !== null) parts.push(`D:${dimB}`);
    if (strB !== null) parts.push(`Sh:${strB}`);
    if (rB !== null || gB !== null || bB !== null) parts.push(`RGB:${rB ?? 0}/${gB ?? 0}/${bB ?? 0}${wB !== null ? "/" + wB : ""}`);
    if (panB !== null || tiltB !== null) parts.push(`PT:${panB ?? 0}/${tiltB ?? 0}`);
    return `L${idx + 1}@${base}: ${parts.join(" ") || "0"}`;
  });
  if (lockDimNotes.length) {
    addFinding("warn", "4b. Catatan Dim 255-Lock Beam", lockDimNotes.join(" · "));
  }

  host.innerHTML = "";
  findings.forEach((item) => {
    const d = document.createElement("div");
    d.className = "ind-log-row " + (item.sev === "err" ? "is-err" : (item.sev === "warn" ? "is-warn" : "is-ok"));
    d.innerHTML = `<div class="min-w-0 flex-1"><div class="font-bold">${item.title}</div><div class="opacity-90">${item.detail}</div></div>`;
    host.appendChild(d);
  });

  const byteBox = document.createElement("div");
  byteBox.className = "p-1.5 rounded border t-line t-panel-2 font-mono text-[9.5px] space-y-0.5";
  const byteTitle = document.createElement("div");
  byteTitle.className = "font-bold t-ink";
  byteTitle.textContent = "4. Byte Output Aktual (dmxUniverse):";
  byteBox.appendChild(byteTitle);
  unitLines.forEach((ln) => {
    const r = document.createElement("div");
    r.className = "t-mute truncate";
    r.textContent = ln;
    byteBox.appendChild(r);
  });
  host.appendChild(byteBox);

  const hasSoftIssue = findings.some((x) => x.sev === "err" || x.sev === "warn");
  if (!hasSoftIssue) {
    const chk = document.createElement("div");
    chk.className = "p-2 rounded border t-line text-[10px] space-y-1";
    chk.style.background = "rgba(52, 211, 153, 0.07)";
    chk.style.borderColor = "rgba(52, 211, 153, 0.42)";
    chk.innerHTML =
      `<div class="font-bold" style="color:var(--ok)">✓ Semua jalur software hijau — Cek 4 Poin Fisik jika lampu tetap diam:</div>` +
      `<ol class="list-decimal pl-4 space-y-0.5 t-mute">` +
      `<li>Cocokkan alamat DIP/LCD di bodi lampu dengan alamat di Zaskia3D (mis. L1 = Ch ${state.fx[0] ? state.fx[0].addr : 1}).</li>` +
      `<li>Pastikan bodi lampu berada di mode <strong>DMX</strong> (bukan Auto, Sound, atau Slave).</li>` +
      `<li>Cek kabel XLR DMX, polaritas D+/D- modul MAX485, serta catu daya &amp; ground.</li>` +
      `<li>Jika lampu berkedip/tidak merespons di 35Hz, coba ubah <strong>Timing DMX ESP32 → Aman (25Hz)</strong> di Tab DMX.</li>` +
      `</ol>`;
    host.appendChild(chk);
  }
}

let lastIndikatorTickMs = 0;
let lastIndikatorSlowMs = 0;
let indBeamCardCache = [];
let indBeamCardSig = "";
function renderIndikatorTab(force = false) {
  if (activeTab !== "indikator") return;
  const nowMs = activeNowMs || performance.now();
  if (!force && (nowMs - lastIndikatorTickMs) < 55) return;
  lastIndikatorTickMs = nowMs;
  const doSlowCards = force || (nowMs - lastIndikatorSlowMs) >= 500;
  if (doSlowCards) lastIndikatorSlowMs = nowMs;

  // 1. Mic & Bar Suara Live
  const ownerMap = { none: "Tidak Ada", ai: "AI Auto-Director", beat: "Live Mic Beat", monitor: "Tes Mic" };
  const sPill = $("#indMicStatePill");
  if (sPill) {
    sPill.textContent = micLiveStats.active ? (((aiDir.active && aiDir.isAppPlayer) || (micBeat.active && micBeat.isAppPlayer) || (micMonitor.active && micMonitor.isAppPlayer)) ? "● LAGU INTERNAL" : (micLiveStats.isPhoneSpeaker ? "● SPEAKER HP" : "● MIC AKTIF")) : "● MIC MATI";
    sPill.className = "ind-status-pill" + (micLiveStats.active ? " is-ok" : "");
  }
  const oPill = $("#indMicOwnerPill");
  if (oPill) {
    oPill.textContent = "Pemilik: " + (ownerMap[micLiveStats.owner] || "Tidak Ada");
    oPill.className = "ind-status-pill" + (micLiveStats.active ? " is-warn" : "");
  }
  const cPill = $("#indMicCtxPill");
  if (cPill) {
    cPill.textContent = "Ctx: " + (micLiveStats.ctxState || "closed");
    cPill.className = "ind-status-pill font-mono" + (micLiveStats.ctxState === "running" ? " is-ok" : (micLiveStats.ctxState === "suspended" ? " is-bad" : ""));
  }
  if ($("#indMicClip")) $("#indMicClip").classList.toggle("hidden", !micLiveStats.clipping);
  if ($("#indMicDeviceTxt")) {
    $("#indMicDeviceTxt").textContent = micLiveStats.active
      ? `Perangkat: ${micLiveStats.deviceLabel}`
      : "Perangkat: Belum aktif (tekan Tes Mic / AI / Mic Beat)";
  }

  const pV = Math.round(micLiveStats.volume * 100);
  const pB = Math.round(micLiveStats.bass * 100);
  const pM = Math.round(micLiveStats.mid * 100);
  const pH = Math.round(micLiveStats.high * 100);
  if ($("#indMicVolPct"))  $("#indMicVolPct").textContent  = pV + "%";
  if ($("#indMicBassPct")) $("#indMicBassPct").textContent = pB + "%";
  if ($("#indMicMidPct"))  $("#indMicMidPct").textContent  = pM + "%";
  if ($("#indMicHighPct")) $("#indMicHighPct").textContent = pH + "%";
  if ($("#indMicBeatDot")) $("#indMicBeatDot").classList.toggle("is-hit", nowMs < micLiveStats.beatHitUntilMs);
  if ($("#indMicBpm")) $("#indMicBpm").textContent = `BPM: ${micLiveStats.bpm || state.bpm}`;
  if ($("#indMicPhase")) {
    const phTxt = aiDir.active ? aiDir.phase.toUpperCase() : (aiDir.manualPhase ? aiDir.manualPhase.toUpperCase() : "Standby");
    $("#indMicPhase").textContent = `Fase AI: ${aiDir.manualPhase ? "🔒 " : ""}${phTxt}`;
  }
  const gCur = clamp(Number((state.aiDirector && state.aiDirector.audioGain) ?? 1.0), 0.3, 3.0);
  if ($("#indMicGain") && document.activeElement !== $("#indMicGain")) $("#indMicGain").value = String(gCur);
  if ($("#indMicGainOut")) $("#indMicGainOut").textContent = gCur.toFixed(1) + "×";
  drawIndikatorEq16(nowMs);
  syncIndikatorMicButtons();

  // 2. Art-Net, Wi-Fi & Status Failsafe
  const an = state.artnet;
  const anPill = $("#indAnStatePill");
  if (anPill) {
    anPill.textContent = an.enabled ? (artNetLastErr ? "● ERROR" : "● LIVE") : "● STOP";
    anPill.className = "ind-status-pill" + (an.enabled ? (artNetLastErr ? " is-bad" : " is-ok") : "");
  }
  const wfPill = $("#indAnWifiPill");
  if (wfPill) {
    const wfTxt = artNetNativeReady ? (artNetWifiBound ? "Wi-Fi Terkunci" : "Jalur Default") : "Browser Sim";
    wfPill.textContent = wfTxt;
    wfPill.className = "ind-status-pill" + (artNetWifiBound ? " is-ok" : "");
  }
  const bgPill = $("#indAnBgPill");
  if (bgPill) {
    bgPill.textContent = artNetBgRunning ? "BG Service: ON" : "BG Service: OFF";
    bgPill.className = "ind-status-pill" + (artNetBgRunning ? " is-ok" : "");
  }
  if ($("#btnIndAnToggle")) $("#btnIndAnToggle").textContent = an.enabled ? "■ Stop Art-Net" : "▶ Kirim Art-Net";
  if ($("#indAnTarget")) $("#indAnTarget").textContent = `${an.ip}:${an.port}`;
  if ($("#indAnPps")) $("#indAnPps").textContent = `${artNetPps} pkt/dtk` + (artNetFailCount ? ` (${artNetFailCount} err)` : "");
  if ($("#indAnLastOk")) {
    if (!artNetLastOkMs) $("#indAnLastOk").textContent = "Belum kirim";
    else {
      const agoSec = Math.max(0, (performance.now() - artNetLastOkMs) / 1000);
      $("#indAnLastOk").textContent = agoSec < 0.2 ? "Baru saja" : `${agoSec.toFixed(1)} dtk lalu`;
    }
  }
  if ($("#indAnFailsafe")) {
    const fsOn = an.failsafeEnabled !== false;
    const fsSec = an.failsafeTimeoutSec || 2.5;
    const silentSec = artNetLastOkMs ? Math.max(0, (performance.now() - artNetLastOkMs) / 1000) : 0;
    if (!an.enabled) {
      $("#indAnFailsafe").textContent = "Stop Resmi (Diam)";
      $("#indAnFailsafe").style.color = "";
    } else if (artNetLastErr && fsOn && silentSec >= fsSec) {
      $("#indAnFailsafe").textContent = "⚡ Failsafe Gerak!";
      $("#indAnFailsafe").style.color = "var(--acc)";
      if (!artNetDropLogged) {
        artNetDropLogged = true;
        pushSystemLog(`Art-Net putus >${fsSec}s → ESP32 Failsafe Auto-Lanjut Gerak aktif.`);
      }
    } else if (artNetLastErr) {
      $("#indAnFailsafe").textContent = fsOn ? `Gangguan (<${fsSec}s)` : "Koneksi Gangguan";
      $("#indAnFailsafe").style.color = "var(--bad)";
    } else {
      $("#indAnFailsafe").textContent = fsOn ? `Siaga (${fsSec}s)` : "Live (FS OFF)";
      $("#indAnFailsafe").style.color = "var(--ok)";
    }
  }
  const errLine = $("#indAnErrLine");
  if (errLine) {
    errLine.classList.toggle("hidden", !artNetLastErr);
    if (artNetLastErr) errLine.textContent = "Error terakhir: " + artNetLastErr;
  }
  if (doSlowCards) {
    if (typeof renderEsp32StatusBlocks === "function") renderEsp32StatusBlocks();
    if (typeof renderAiDiagnosticCard === "function") renderAiDiagnosticCard();
    if (typeof renderIndikatorRigSpecCard === "function") renderIndikatorRigSpecCard();
  }

  // 3. Radar Prioritas Layer
  const lHost = $("#indLayerList");
  if (lHost) {
    const layers = getPriorityLayerSnapshot();
    const layerSig = layers.map((ly) => `${ly.id}:${ly.on ? 1 : 0}:${ly.name}:${ly.detail}`).join("|");
    if (force || lHost.dataset.sig !== layerSig) {
      lHost.dataset.sig = layerSig;
      lHost.innerHTML = "";
      layers.forEach((ly) => {
        const row = document.createElement("div");
        row.className = "ind-layer-row" + (ly.on ? " is-on" : "");
        const left = document.createElement("div");
        left.className = "flex items-center gap-2 min-w-0";
        const dot = document.createElement("span");
        dot.className = "led-dot";
        const txt = document.createElement("span");
        txt.className = "truncate";
        txt.innerHTML = `<strong>${ly.name}</strong> <span class="t-mute text-[10.5px]">· ${ly.detail}</span>`;
        left.append(dot, txt);
        row.appendChild(left);
        if (ly.on && typeof ly.clear === "function") {
          const xb = document.createElement("button");
          xb.type = "button";
          xb.className = "btn btn-xs btn-danger no-pin shrink-0";
          xb.style.minHeight = "22px";
          xb.textContent = "✕";
          xb.title = "Matikan " + ly.name;
          xb.onclick = () => { ly.clear(); renderIndikatorTab(true); };
          row.appendChild(xb);
        }
        lHost.appendChild(row);
      });
    }
  }

  // 4. Monitor Kesehatan Beam Multi-Merek (Per-Fixture Profile)
  const beamsAll = getBeamIndicesSorted();
  const dimLockCnt = beamsAll.filter((idx) => getFixtureProfile(state.fx[idx]).lockDim255 === true).length;
  const softCnt = beamsAll.filter((idx) => {
    const sh = getFixtureProfile(state.fx[idx]).shutter || {};
    return sh.softStrobe === true && !sh.rawMode;
  }).length;
  const nudgeCnt = beamsAll.filter((idx) => getFixtureProfile(state.fx[idx]).antiResetNudge === true).length;

  const dimLockEl = $("#indBeamDimLock");
  if (dimLockEl) {
    dimLockEl.textContent = beamsAll.length ? `Dim 255-Lock: ${dimLockCnt}/${beamsAll.length}` : "Dim 255-Lock: 0";
    dimLockEl.className = "ind-status-pill" + (dimLockCnt > 0 ? " is-ok" : "");
  }
  const softEl = $("#indBeamSoftStrobe");
  if (softEl) {
    softEl.textContent = beamsAll.length ? `Soft-Strobe: ${softCnt}/${beamsAll.length}` : "Soft-Strobe: 0";
    softEl.className = "ind-status-pill" + (softCnt > 0 ? " is-ok" : " is-warn");
  }
  const nudgeEl = $("#indBeamNudge");
  if (nudgeEl) {
    const firing = (nowMs - lastBeamNudgeFireMs) < 500;
    nudgeEl.textContent = firing ? "⚡ Auto-Nudge: TEMBAK!" : `Auto-Nudge: ${nudgeCnt}/${beamsAll.length}`;
    nudgeEl.className = "ind-status-pill" + (firing ? " is-warn" : "");
  }
  const limEl = $("#indBeamLimiter");
  if (limEl) {
    const activeScopes = typeof countActiveFixtureLimitScopes === "function" ? countActiveFixtureLimitScopes() : (state.ptLimit && state.ptLimit.enabled ? 1 : 0);
    const gOn = !!(state.ptLimit && state.ptLimit.enabled);
    limEl.textContent = gOn
      ? `Limiter: ON (${state.ptLimit.panMin}-${state.ptLimit.panMax}${activeScopes > 1 ? ` +${activeScopes - 1}` : ""})`
      : (activeScopes > 0 ? `Limiter: ON (${activeScopes} target)` : "Limiter: OFF");
    limEl.className = "ind-status-pill" + (activeScopes > 0 ? " is-ok" : "");
  }

  const bGrid = $("#indBeamGrid");
  if (bGrid) {
    const fxTime = getFxTimeSec(activeNowSec);
    const shownBeams = beamsAll.slice(0, 8);
    const sig = shownBeams.map((fxIdx) => {
      const f = state.fx[fxIdx];
      return `${fxIdx}:${f ? f.profileId : ""}:${f ? f.addr : 0}`;
    }).join("|");
    if (sig !== indBeamCardSig || indBeamCardCache.length !== shownBeams.length) {
      indBeamCardSig = sig;
      indBeamCardCache = [];
      bGrid.innerHTML = "";
      const frag = document.createDocumentFragment();
      shownBeams.forEach((fxIdx, rIdx) => {
        const f = state.fx[fxIdx];
        const prof = getFixtureProfile(f);
        const card = document.createElement("div");
        card.className = "ind-beam-card space-y-1";
        card.innerHTML =
          `<div class="flex items-center justify-between gap-1 font-bold">` +
          `<span class="truncate ib-title">B${rIdx + 1} · ${getProfileShortName(prof)}</span>` +
          `<span class="inline-flex items-center gap-1 text-[10.5px] font-normal shrink-0"><span class="ib-col-dot" style="width:9px;height:9px;border-radius:99px;border:1px solid rgba(255,255,255,0.4);display:inline-block"></span><span class="ib-col-name"></span></span>` +
          `</div>` +
          `<div class="font-mono text-[10px] t-mute ib-r1"></div>` +
          `<div class="font-mono text-[10px] t-mute ib-r2"></div>` +
          `<div class="font-mono text-[10px] t-mute ib-r3"></div>`;
        frag.appendChild(card);
        indBeamCardCache.push({
          dot: card.querySelector(".ib-col-dot"),
          colName: card.querySelector(".ib-col-name"),
          r1: card.querySelector(".ib-r1"),
          r2: card.querySelector(".ib-r2"),
          r3: card.querySelector(".ib-r3"),
          pCol: "", pNm: "", p1: "", p2: "", p3: ""
        });
      });
      bGrid.appendChild(frag);
    }
    shownBeams.forEach((fxIdx, rIdx) => {
      const c = indBeamCardCache[rIdx];
      if (!c) return;
      const f = state.fx[fxIdx];
      const prof = getFixtureProfile(f);
      const shCfg = prof.shutter || {};
      const eff = typeof resolveStageLiveFixtureOutput === "function"
        ? resolveStageLiveFixtureOutput(fxIdx, f, fxTime)
        : computeEffectiveFixtureOutput(fxIdx, f, fxTime);
      const slot = resolveBeamWheelSlot(eff.col, prof);
      const goboObj = GOBO_SLOTS[resolveBeamGoboIndex(eff.gobo)] || GOBO_SLOTS[0];
      const actDim = mapBeamDimmerDmx(eff.dim, prof);
      const prTxt = eff.prism < 10 ? "Off" : (eff.prism < 85 ? "3S" : (eff.prism < 170 ? "5S" : "8S"));
      let strTxt = "Open";
      if (eff.isStrobeFlash) strTxt = "FLASH";
      else if (eff.strobe > 0) {
        strTxt = (shCfg.softStrobe === true && !shCfg.rawMode)
          ? `Soft ${getSoftStrobeHz(eff.strobe).toFixed(1)}Hz`
          : `HW ${eff.strobe}`;
      }
      const modeTag = prof.lockDim255 ? "255L" : "Lin";
      const ringTag = (prof.offs && prof.offs.ringDim > 0) ? ` · R:${eff.ringDim || 0}` : "";
      const t1 = `Dim:${actDim} (${modeTag}) · ${strTxt}`;
      const t2 = `Gb:${goboObj.name} · Pr:${prTxt}${ringTag}`;
      const t3 = `P:${Math.round(eff.pan)} · T:${Math.round(eff.tilt)} · Ch ${f.addr}`;
      if (c.pCol !== slot.css) { c.pCol = slot.css; c.dot.style.background = slot.css; }
      if (c.pNm !== slot.name) { c.pNm = slot.name; c.colName.textContent = slot.name; }
      if (c.p1 !== t1) { c.p1 = t1; c.r1.textContent = t1; }
      if (c.p2 !== t2) { c.p2 = t2; c.r2.textContent = t2; }
      if (c.p3 !== t3) { c.p3 = t3; c.r3.textContent = t3; }
    });
  }

  // 5. Kesehatan HP, RAM On-Demand & Log
  if ($("#indBatVal")) {
    $("#indBatVal").textContent = batteryLevelPct !== null ? `${batteryLevelPct}%${batteryCharging ? " ⚡" : ""}` : "Tidak terbaca";
  }
  if ($("#indRenderVal")) {
    const fpsTxt = $("#fpsBadge") ? $("#fpsBadge").textContent : "-- FPS";
    $("#indRenderVal").textContent = pause3D ? "3D PAUSE" : fpsTxt;
  }
  if ($("#indWakeVal")) {
    $("#indWakeVal").textContent = state.artnet.wakeLock ? "ON (Nyala)" : "OFF";
  }
  if (ramMonitorActive && (nowMs - ramMonitorLastPollMs) >= 2000) {
    pollRamStatsNow();
  }
  if (indHealthTab === "log") renderIndikatorLogs();
  else syncIndLogErrBadge();
}

function getPriorityLayerSnapshot() {
  const isFlashOn = isFlashActive("blinder") || isFlashActive("strobe") || isFlashActive("beamhit");
  const fxActive = !!((patTargets && patTargets.length) || parPatActive || strobePatActive || chaseRunning || (typeof phaserRunning !== "undefined" && phaserRunning) || (typeof pixelMapRunning !== "undefined" && pixelMapRunning) || autoBusk.active);
  const cueNames = cueSlots.filter((s) => s && s.curBtn).map((s) => {
    const p = normalizeCuePriority(s.curBtn.priority);
    const pTag = s.isSwop ? "☀SWOP" : (s.isTemp ? `🎚${Math.round((s.tempLevel || 0) * 100)}%` : (p !== "ltp" ? p.toUpperCase() : ""));
    return `${s.curBtn.name}${pTag ? " [" + pTag + "]" : ""} (${getCueTargetShortLabel(s.curBtn.target)})`;
  });
  const activeSwopSlots = cueSlots.filter((s) => s && s.isSwop && s.curBtn);
  const gStomp = (typeof playbackStompBits === "number") ? (playbackStompBits & STOMP_BIT_ALL) : 0;
  const gFilt = (typeof playbackAttrFilterBits === "number") ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
  return [
    { id: "test",     name: "Test Raw 16CH",    on: !!testRaw.active,     detail: testRaw.active ? "Bypass semua mesin Live" : "Mati", clear: () => { testRaw.active = false; renderTestRawUI(); } },
    { id: "blackout", name: "BLACKOUT",         on: !!blackout,           detail: blackout ? "Semua Dimmer 0" : "Mati", clear: () => { blackout = false; syncMasterBarUI(); } },
    { id: "blind",    name: "Blind Edit",       on: !!faderBlind,         detail: faderBlind ? ((typeof blindCueTarget !== "undefined" && blindCueTarget) ? `Edit Cue: ${blindCueTarget.btnName} S${blindCueTarget.stepIdx + 1}` : `${(typeof faderBlindMode !== "undefined" && faderBlindMode === "freeze") ? "Panggung FREEZE" : "Panggung LIVE Jalan"} · ${typeof countBlindDirtyFixtures === "function" ? countBlindDirtyFixtures() : 0} diubah`) : "Mati", clear: () => { if (typeof revertFaderBlind === "function") revertFaderBlind(); else if (typeof toggleFaderBlind === "function") toggleFaderBlind(false); } },
    { id: "scenemaster", name: "🎭 Scene Master", on: !!(typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed), detail: (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed) ? `ARMED · XFade ${Math.round((sceneMaster.xfade || 0) * 100)}%` : "Mati", clear: () => { if (typeof cancelSceneMaster === "function") cancelSceneMaster(); } },
    { id: "park",     name: "🅿 DMX Channel Park", on: Object.keys(dmxPark || {}).length > 0, detail: Object.keys(dmxPark || {}).length > 0 ? `${Object.keys(dmxPark).length} Ch dikunci (kebal Blackout)` : "Mati", clear: () => { if (typeof clearAllDmxParks === "function") clearAllDmxParks(true); } },
    { id: "hl",       name: "Highlight / Lowlight", on: !!faderHighlight, detail: faderHighlight ? `${(typeof isFaderLowlightActive === "function" && isFaderLowlightActive()) ? "HL+LL" : "HL"} (${sel.size} lampu terpilih)` : "Mati", clear: () => { if (typeof toggleFaderHighlight === "function") toggleFaderHighlight(false); } },
    { id: "flash",    name: "Flash / Bump",     on: isFlashOn,            detail: isFlashOn ? "Ditahan aktif" : "Mati", clear: null },
    { id: "swop",     name: "☀ Swop Solo",      on: activeSwopSlots.length > 0, detail: activeSwopSlots.length ? activeSwopSlots.map((s) => s.curBtn.name).join(" + ") : "Mati", clear: null },
    { id: "stomp",    name: "🛑 Stomp FX",      on: gStomp > 0,           detail: gStomp > 0 ? `FX diinjak: ${formatStompBitsShort(gStomp)}` : "Mati", clear: () => { if (typeof clearPlaybackStomp === "function") clearPlaybackStomp(false); } },
    { id: "pfilt",    name: "🎚 Filter Atribut", on: gFilt !== ATTR_BIT_ALL, detail: gFilt !== ATTR_BIT_ALL ? `Hanya: ${formatAttrBitsShort(gFilt)}` : "Semua (ALL)", clear: () => { if (typeof resetPlaybackAttrFilter === "function") resetPlaybackAttrFilter(false); } },
    { id: "color",    name: "Warna Override",   on: !!liveOverride.color, detail: liveOverride.color ? `${liveOverride.color.kind}: ${liveOverride.color.key}` : "Mati", clear: () => { liveOverride.color = null; syncLiveOverrideUI(); } },
    { id: "optics",   name: "Optik Override",   on: typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics(), detail: (typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics()) ? ($("#liveOptStatus") ? $("#liveOptStatus").textContent.replace(/^AKTIF:\s*/, "") : "Aktif") : "Mati", clear: () => { if (typeof clearLiveOpticsOverride === "function") clearLiveOpticsOverride(); } },
    { id: "subdim",   name: "Group Master",     on: (typeof getActiveSubDimSummary === "function") && getActiveSubDimSummary().anyReduced, detail: (typeof getActiveSubDimSummary === "function") ? (() => { const s = getActiveSubDimSummary(); return s.items.length ? s.items.map((it) => { const p = []; if (it.mute) p.push("MUTE"); else if (it.pct < 100) p.push(`${it.pct}%${it.mode === "limit" ? " LIM" : ""}`); if (it.hue) p.push(`H${it.hue > 0 ? "+" : ""}${it.hue}°`); if (it.sat < 100) p.push(`SAT ${it.sat}%`); if (it.strobe > 0) p.push(`STR ${it.strobe}`); return `${it.name} ${p.length ? p.join(" ") : (it.pct + "%")}`; }).join(" · ") : "Semua 100%"; })() : "Semua 100%", clear: () => { if (typeof resetGroupSubDims === "function") resetGroupSubDims(false); } },
    { id: "spdxf",    name: "Master Speed/Cross", on: (typeof getMasterSpeedCrossSummary === "function") && getMasterSpeedCrossSummary().anyActive, detail: (typeof getMasterSpeedCrossSummary === "function") ? (() => { const m = getMasterSpeedCrossSummary(); return `${m.spdLabel} · Cross ${m.crossLabel} (${m.tgtShort})`; })() : "1.0× · AUTO", clear: () => { if (typeof resetMasterSpeedCross === "function") resetMasterSpeedCross(false); } },
    { id: "look",     name: "Look Instan",      on: !!liveOverride.look,  detail: liveOverride.look ? (LOOK_LABELS[liveOverride.look] || liveOverride.look) : "Mati", clear: () => { if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(false); else { liveOverride.look = null; syncLiveOverrideUI(); } } },
    { id: "cue",      name: cueNames.length > 1 ? `Tombol Cue (${cueNames.length})` : "Tombol Cue", on: cueNames.length > 0, detail: cueNames.length ? cueNames.join(" + ") : "Mati", clear: () => stopPlayback(true) },
    { id: "superscene", name: "🎬 Super Scene", on: !!(typeof isSuperScenePlaying === "function" && isSuperScenePlaying()), detail: (typeof isSuperScenePlaying === "function" && isSuperScenePlaying()) ? `Berjalan @ ${Math.floor((typeof getSuperScenePlayheadSec === "function" ? getSuperScenePlayheadSec() : 0))}s` : "Mati", clear: () => { if (typeof stopSuperScene === "function") stopSuperScene(true, false); } },
    { id: "ai",       name: "AI Auto-Director", on: !!aiDir.active,       detail: aiDir.active ? `Fase ${aiDir.phase.toUpperCase()}` : "Mati", clear: () => stopAiDirector() },
    { id: "fx",       name: "FX Pola / Phaser / Pixel / Chase",  on: fxActive,             detail: fxActive ? [patTargets && patTargets.length ? ("B:" + state.pp.type) : "", parPatActive ? ("P:" + state.ppPar.type) : "", strobePatActive ? ("S:" + state.ppStrobe.type) : "", chaseRunning ? "Chase" : "", (typeof phaserRunning !== "undefined" && phaserRunning) ? ("✨" + (state.phaser ? state.phaser.name : "Phaser")) : "", (typeof pixelMapRunning !== "undefined" && pixelMapRunning) ? ("🎨" + (state.pixelMap ? state.pixelMap.name : "Pixel")) : "", autoBusk.active ? "Auto-Busk" : ""].filter(Boolean).join(" + ") : "Mati", clear: () => { if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true); else { patTargets = null; parPatActive = false; strobePatActive = false; chaseRunning = false; if (typeof phaserRunning !== "undefined") { phaserRunning = false; phaserTargets = null; } if (typeof pixelMapRunning !== "undefined") pixelMapRunning = false; } autoBusk.active = false; syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); if (typeof syncPixelMapUI === "function") syncPixelMapUI(); syncAutoBuskUI(); } },
    { id: "base",     name: "Fader Dasar",      on: true,                 detail: `Master ${masterDim}%`, clear: null }
  ];
}

let customLayerDrawerOpen = false;
let customLayerOffFoldOpen = false;
let lastCustomLayerTickMs = 0;

function setCustomLayerDrawerOpen(open) {
  customLayerDrawerOpen = !!open;
  const drawer = $("#customLayerDrawer");
  if (!customLayerDrawerOpen && drawer && document.activeElement && drawer.contains(document.activeElement)) {
    try { document.activeElement.blur(); } catch (e) {}
  }
  if (drawer) {
    drawer.classList.toggle("is-open", customLayerDrawerOpen);
    drawer.setAttribute("aria-hidden", String(!customLayerDrawerOpen));
  }
  const btn = $("#btnCustomLayerDrawer");
  if (btn) btn.setAttribute("aria-pressed", String(customLayerDrawerOpen));
  if (customLayerDrawerOpen) syncCustomLayerBadgeAndDrawer(true);
}

function syncCustomLayerBadgeAndDrawer(force = false) {
  if (activeTab !== "custom") return;
  const nowMs = activeNowMs || performance.now();
  if (!force && (nowMs - lastCustomLayerTickMs) < 140) return;
  lastCustomLayerTickMs = nowMs;

  const layers = getPriorityLayerSnapshot();
  const activeOverrides = layers.filter((ly) => ly.on && ly.id !== "base");

  const btn = $("#btnCustomLayerDrawer");
  if (btn) {
    const wantTxt = activeOverrides.length > 0 ? ("🎛 " + activeOverrides.length) : "🎛";
    if (btn.textContent !== wantTxt) btn.textContent = wantTxt;
    btn.classList.toggle("has-active-layers", activeOverrides.length > 0);
    btn.setAttribute("aria-pressed", String(customLayerDrawerOpen));
  }

  if (!customLayerDrawerOpen) return;

  const titleEl = $("#customLayerDrawerTitle");
  if (titleEl) titleEl.textContent = "🎛 Layer (" + activeOverrides.length + ")";

  const host = $("#customLayerDrawerList");
  if (!host) return;
  const layerSig = layers.map((ly) => `${ly.id}:${ly.on ? 1 : 0}:${ly.name}:${ly.detail}`).join("|");
  if (!force && host.dataset.sig === layerSig) return;
  host.dataset.sig = layerSig;

  host.innerHTML = "";

  if (activeOverrides.length === 0) {
    const card = document.createElement("div");
    card.className = "cld-card";
    const row1 = document.createElement("div");
    row1.className = "text-[10.5px] font-bold t-ink";
    row1.textContent = "✓ Normal";
    const row2 = document.createElement("div");
    row2.className = "text-[9.5px] t-mute truncate";
    row2.textContent = `Fader Dasar · Master ${masterDim}%`;
    card.append(row1, row2);
    host.appendChild(card);
  } else {
    activeOverrides.forEach((ly) => {
      const card = document.createElement("div");
      card.className = "cld-card is-on";

      const row1 = document.createElement("div");
      row1.className = "flex items-center gap-1.5 min-w-0";
      const dot = document.createElement("span");
      dot.className = "led-dot shrink-0";
      const nameEl = document.createElement("strong");
      nameEl.className = "text-[10.5px] truncate flex-1";
      nameEl.textContent = ly.name;
      row1.append(dot, nameEl);

      if (typeof ly.clear === "function") {
        const xb = document.createElement("button");
        xb.type = "button";
        xb.className = "btn btn-xs btn-danger no-pin shrink-0";
        xb.style.minHeight = "22px";
        xb.style.padding = "1px 6px";
        xb.textContent = "✕";
        xb.title = "Matikan " + ly.name;
        xb.onclick = () => {
          ly.clear();
          syncCustomLayerBadgeAndDrawer(true);
        };
        row1.appendChild(xb);
      }

      const row2 = document.createElement("div");
      row2.className = "text-[9.5px] t-mute truncate pl-4";
      row2.textContent = ly.detail;

      card.append(row1, row2);
      host.appendChild(card);
    });

    const baseRow = document.createElement("div");
    baseRow.className = "text-[9.5px] t-mute px-1.5 py-0.5 truncate";
    baseRow.textContent = `Fader Dasar · Master ${masterDim}%`;
    host.appendChild(baseRow);
  }

  const offLayers = layers.filter((ly) => !ly.on);
  if (offLayers.length > 0) {
    const det = document.createElement("details");
    det.className = "cld-off-fold";
    det.open = customLayerOffFoldOpen;
    det.ontoggle = () => { customLayerOffFoldOpen = det.open; };

    const sum = document.createElement("summary");
    sum.textContent = `${offLayers.length} Layer Mati`;
    det.appendChild(sum);

    const list = document.createElement("div");
    list.className = "cld-off-list";
    offLayers.forEach((ly) => {
      const item = document.createElement("div");
      item.className = "flex items-center gap-1.5 min-w-0 text-[9.5px] t-mute";
      const dot = document.createElement("span");
      dot.className = "led-dot shrink-0";
      const lbl = document.createElement("span");
      lbl.className = "truncate";
      lbl.textContent = ly.name;
      item.append(dot, lbl);
      list.appendChild(item);
    });
    det.appendChild(list);
    host.appendChild(det);
  }
}

let ramMonitorActive = false;
let ramMonitorLastPollMs = 0;

function syncRamMonitorUI() {
  const btn = $("#btnIndRamToggle");
  if (btn) {
    btn.textContent = ramMonitorActive ? "📊 Cek RAM: ON" : "📊 Cek RAM: OFF";
    btn.setAttribute("aria-pressed", String(ramMonitorActive));
  }
  if ($("#btnIndRamRefresh")) $("#btnIndRamRefresh").classList.toggle("hidden", !ramMonitorActive);
  if ($("#indRamBox")) $("#indRamBox").classList.toggle("hidden", !ramMonitorActive);
}

function stopRamMonitor(silent = false) {
  ramMonitorActive = false;
  syncRamMonitorUI();
  if (!silent) pushSystemLog("Cek RAM On-Demand dimatikan.");
}

function toggleRamMonitor() {
  if (ramMonitorActive) {
    stopRamMonitor(false);
    return;
  }
  ramMonitorActive = true;
  ramMonitorLastPollMs = 0;
  syncRamMonitorUI();
  pollRamStatsNow();
}

async function pollRamStatsNow() {
  if (!ramMonitorActive) return;
  ramMonitorLastPollMs = activeNowMs || performance.now();

  // 1. JS Heap WebView
  const perfMem = (window.performance && window.performance.memory) ? window.performance.memory : null;
  if ($("#indRamHeapVal")) {
    if (perfMem && perfMem.usedJSHeapSize) {
      const usedMb = (perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1);
      const limMb = perfMem.jsHeapSizeLimit ? Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024)) : 0;
      $("#indRamHeapVal").textContent = limMb ? `${usedMb} / ${limMb} MB` : `${usedMb} MB`;
    } else {
      $("#indRamHeapVal").textContent = "N/A (WebView)";
    }
  }

  // 2. Native Android PSS & System RAM via ArtNetPlugin.getMemoryStats()
  const plugin = getNativeArtNetPlugin();
  if (plugin && typeof plugin.getMemoryStats === "function") {
    try {
      const st = await plugin.getMemoryStats();
      if (!ramMonitorActive) return;
      if (st && st.ok) {
        if ($("#indRamAppVal")) $("#indRamAppVal").textContent = `${Number(st.appPssMb || 0).toFixed(1)} MB`;
        if ($("#indRamAppDetail")) {
          $("#indRamAppDetail").textContent = `J:${Math.round(st.dalvikPssMb || 0)}M · N:${Math.round(st.nativePssMb || 0)}M · WV:${Math.round(st.otherPssMb || 0)}M`;
        }
        const totGb = (Number(st.sysTotalMb || 0) / 1024).toFixed(2);
        const usedGb = (Number(st.sysUsedMb || 0) / 1024).toFixed(2);
        const availGb = (Number(st.sysAvailMb || 0) / 1024).toFixed(2);
        const pct = st.sysTotalMb > 0 ? clamp(Math.round((st.sysUsedMb / st.sysTotalMb) * 100), 0, 100) : 0;
        if ($("#indRamSysVal")) $("#indRamSysVal").textContent = `${usedGb} / ${totGb} GB (Sisa ${availGb} GB)`;
        if ($("#indRamSysBar")) {
          $("#indRamSysBar").style.width = pct + "%";
          $("#indRamSysBar").style.background = pct >= 85 ? "var(--bad)" : (pct >= 70 ? "var(--acc)" : "var(--ok)");
        }
        if ($("#indRamLowFlag")) {
          $("#indRamLowFlag").textContent = st.lowMemory ? "⚠ RAM HP Menipis!" : `Terpakai: ${pct}%`;
        }
        return;
      }
    } catch (e) {}
  }

  // Fallback jika dijalankan di browser PC tanpa APK
  if ($("#indRamAppVal")) $("#indRamAppVal").textContent = perfMem ? `${(perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1)} MB (Heap)` : "Khusus APK";
  if ($("#indRamSysVal")) {
    const devMem = navigator.deviceMemory ? `${navigator.deviceMemory} GB (Browser)` : "Khusus APK Android";
    $("#indRamSysVal").textContent = devMem;
  }
}

function bindCountdownHoldReset(btn, holdMs, onComplete) {
  const fillEl = btn.querySelector(".hold-fill");
  const lblEl = btn.querySelector(".reset-btn-lbl");
  const origTxt = lblEl ? lblEl.textContent : "";
  let timer = null, rafId = null, t0 = 0, activeHold = false;

  const cancel = (showCancelToast = false) => {
    const wasHolding = activeHold;
    activeHold = false;
    clearTimeout(timer); timer = null;
    if (rafId) cancelAnimationFrame(rafId); rafId = null;
    if (fillEl) fillEl.style.width = "0%";
    if (lblEl) lblEl.textContent = origTxt;
    if (showCancelToast && wasHolding) {
      showToast("Reset Universal dibatalkan (harus ditahan penuh 5 detik).", "info");
    }
  };

  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (guardLiveLocked("Reset Universal Pabrik")) return;
    cancel(false);
    activeHold = true;
    t0 = performance.now();
    const tickFill = () => {
      if (!activeHold) return;
      const elapsed = performance.now() - t0;
      const pct = clamp((elapsed / holdMs) * 100, 0, 100);
      const rem = Math.max(0, (holdMs - elapsed) / 1000);
      if (fillEl) fillEl.style.width = pct + "%";
      if (lblEl) lblEl.textContent = `⏳ Tahan ${rem.toFixed(1)} dtk lagi...`;
      if (pct < 100 && timer) rafId = requestAnimationFrame(tickFill);
    };
    timer = setTimeout(() => {
      activeHold = false;
      if (fillEl) fillEl.style.width = "100%";
      if (lblEl) lblEl.textContent = "♻ Mereset ke Setelan Pabrik...";
      onComplete();
    }, holdMs);
    rafId = requestAnimationFrame(tickFill);
  });
  btn.addEventListener("pointerup", () => cancel(true));
  btn.addEventListener("pointercancel", () => cancel(false));
  btn.addEventListener("pointerleave", () => cancel(true));
}

async function performUniversalFactoryReset() {
  if (guardLiveLocked("Reset Universal Pabrik")) return;
  if (typeof isFactoryResetting !== "undefined") isFactoryResetting = true;
  if (typeof persistPending !== "undefined") persistPending = false;
  try { if (typeof persistTimer !== "undefined" && persistTimer) { clearTimeout(persistTimer); persistTimer = null; } } catch (e) {}
  try { stopAiDirector(true); } catch (e) {}
  try { stopMicBeat(true); } catch (e) {}
  try { stopMicMonitor(true); } catch (e) {}
  try { stopPlayback(false, false); } catch (e) {}
  try { if (typeof stopSuperScene === "function") stopSuperScene(false, true); } catch (e) {}
  try { if (typeof cancelAllLiveMacros === "function") cancelAllLiveMacros(true); } catch (e) {}
  try { if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState(); } catch (e) {}
  try { if (typeof resetBlindRuntimeState === "function") resetBlindRuntimeState(); } catch (e) {}
  try { if (typeof setOneClickMappingMode === "function") setOneClickMappingMode(false, true); } catch (e) {}
  try { if (typeof releaseAllHeldMidiActions === "function") releaseAllHeldMidiActions(); } catch (e) {}
  try { if (typeof rigCalTest !== "undefined") rigCalTest.active = false; } catch (e) {}
  try {
    const plugin = getNativeArtNetPlugin();
    if (plugin && typeof plugin.stopBackground === "function") {
      await plugin.stopBackground({
        ip: state.artnet.ip || "192.168.4.1",
        port: state.artnet.port || 6454,
        stopPayload: buildStopResmiPayloadBase64()
      });
    }
  } catch (e) {}
  try { if (typeof persistPending !== "undefined") persistPending = false; } catch (e) {}
  try { if (typeof persistTimer !== "undefined" && persistTimer) { clearTimeout(persistTimer); persistTimer = null; } } catch (e) {}
  try {
    [STORAGE_KEY, THEME_KEY, ACCENT_KEY, typeof STAGE3D_DAYLIGHT_KEY !== "undefined" ? STAGE3D_DAYLIGHT_KEY : "zaskia3d_stage3d_daylight", typeof QUICK_DOCK_KEY !== "undefined" ? QUICK_DOCK_KEY : "zaskia3d_quick_dock_v1", GEMINI_KEY_STORAGE, OPENROUTER_KEY_STORAGE, GEMINI_MODELS_CACHE_KEY, OPENROUTER_MODELS_CACHE_KEY, CARD_COLLAPSE_KEY, typeof ENCY_FAV_KEY !== "undefined" ? ENCY_FAV_KEY : "zaskia3d_ency_favs", typeof ENCY_COLLAPSE_KEY !== "undefined" ? ENCY_COLLAPSE_KEY : "zaskia3d_ency_collapsed", typeof ENCY_SPLIT_KEY !== "undefined" ? ENCY_SPLIT_KEY : "zaskia3d_ency_list_mode"].forEach((k) => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
  } catch (e) {}
  showToast("♻ Reset Universal selesai! Memuat ulang Zaskia3D seperti baru install...", "ok");
  setTimeout(() => {
    try { window.location.reload(); } catch (e) {}
  }, 380);
}

function renderAiDiagnosticCard() {
  if (typeof getActiveAiCapabilities !== "function") return;
  const caps = getActiveAiCapabilities();
  const tel = (typeof aiTelemetry !== "undefined") ? aiTelemetry : {};
  const tSec = Math.round((typeof getAiTimeoutMs === "function" ? getAiTimeoutMs() : 30000) / 1000);

  const pProv = $("#indAiProvPill");
  if (pProv) {
    pProv.textContent = getAiProviderLabel(caps.provider);
    pProv.className = "ind-status-pill" + (caps.provider === "offline" ? "" : (caps.hasKey ? " is-ok" : " is-warn"));
  }
  const pTo = $("#indAiTimeoutPill");
  if (pTo) pTo.textContent = `Timeout: ${tSec} dtk`;

  const pStat = $("#indAiStatePill");
  if (pStat) {
    const st = tel.lastStatus || "idle";
    if (st === "ok") {
      pStat.textContent = `● OK · ${(tel.lastLatencyMs / 1000).toFixed(1)}s`;
      pStat.className = "ind-status-pill is-ok";
    } else if (st === "timeout") {
      pStat.textContent = "● TIMEOUT";
      pStat.className = "ind-status-pill is-bad";
    } else if (st === "error" || st === "fallback") {
      pStat.textContent = tel.lastHttpCode ? `● HTTP ${tel.lastHttpCode}` : "● FALLBACK";
      pStat.className = "ind-status-pill " + (st === "error" ? "is-bad" : "is-warn");
    } else {
      pStat.textContent = "● SIAGA (0% Beban)";
      pStat.className = "ind-status-pill";
    }
  }

  if ($("#indAiModelTxt")) {
    $("#indAiModelTxt").textContent = caps.provider === "offline"
      ? "Mesin Offline Instan (Tanpa Internet)"
      : `${caps.modelId}${caps.free ? " · [FREE]" : ""}${!caps.hasKey ? " · ⚠ API Key kosong" : ""}`;
  }

  // Lampu kesiapan 4 fitur AI
  const setCapBadge = (id, ok, okTxt, warnTxt, isBad = false) => {
    const el = $(id);
    if (!el) return;
    el.textContent = ok ? okTxt : warnTxt;
    el.className = "ind-status-pill " + (ok ? "is-ok" : (isBad ? "is-bad" : "is-warn"));
  };
  setCapBadge("#indAiCapCue", true, "Cue: ✓ Siap", "Cue: Offline");
  setCapBadge("#indAiCapChat", true, "Tanya AI: ✓ Siap", "Tanya AI: Lokal");
  setCapBadge("#indAiCapVis", caps.vision, "Foto DMX: ✓ Vision", caps.provider === "offline" ? "Foto DMX: Offline" : "Foto DMX: ⚠ Teks Saja");
  setCapBadge("#indAiCapAud", caps.audio, "Hybrid: ✓ Audio", caps.provider === "offline" ? "Hybrid: DSP Offline" : "Hybrid: ⚠ Non-Audio");

  // Statistik Latensi, Sukses/Fallback, Token
  const avgSec = tel.latencyCount > 0 ? ((tel.totalLatencyMs / tel.latencyCount) / 1000).toFixed(1) + "s" : "--";
  const lastSec = tel.lastLatencyMs > 0 ? (tel.lastLatencyMs / 1000).toFixed(1) + "s" : "--";
  if ($("#indAiLatVal")) $("#indAiLatVal").textContent = `${lastSec} (Avg ${avgSec})`;
  if ($("#indAiRatioVal")) $("#indAiRatioVal").textContent = `${tel.okCount || 0} OK / ${(tel.failCount || 0) + (tel.fallbackCount || 0)} Err`;
  const totTok = (tel.estTokensIn || 0) + (tel.estTokensOut || 0);
  if ($("#indAiTokVal")) $("#indAiTokVal").textContent = totTok > 0 ? `~${totTok.toLocaleString()} tok` : "0 tok";

  // Auto-Director Summary
  if ($("#indAiDirVal")) {
    const ph = aiDir.active ? aiDir.phase.toUpperCase() : "OFF";
    const lk = aiDir.manualPhase ? "🔒" : "";
    const fat = Math.round((aiDir.fatigueScore || 0) * 100);
    const rl = typeof countAiRlEntries === "function" ? countAiRlEntries() : 0;
    const activeHint = (typeof getActiveHybridHint === "function") ? getActiveHybridHint() : aiDir.hybridHint;
    const hint = (activeHint && activeHint.note) ? ` · Hyb:${activeHint.note}` : "";
    $("#indAiDirVal").textContent = `${lk}${ph} · Fat ${fat}% · RL ${rl}${hint}`;
  }

  // Baris Error HTTP Asli Terakhir
  const errBox = $("#indAiErrBox");
  if (errBox) {
    const hasErr = !!(tel.lastErrorMsg);
    errBox.classList.toggle("hidden", !hasErr);
    if (hasErr) {
      errBox.textContent = `${tel.lastFeature ? "[" + tel.lastFeature + "] " : ""}${tel.lastErrorMsg}`;
    }
  }
}

function resetAiTelemetryStats() {
  if (typeof aiTelemetry === "undefined") return;
  Object.assign(aiTelemetry, {
    lastStatus: "idle",
    lastLatencyMs: 0,
    totalLatencyMs: 0,
    latencyCount: 0,
    okCount: 0,
    failCount: 0,
    fallbackCount: 0,
    estTokensIn: 0,
    estTokensOut: 0,
    lastHttpCode: 0,
    lastErrorMsg: "",
    lastUpdatedAt: 0
  });
  renderAiDiagnosticCard();
  showToast("Statistik & error AI sesi direset.", "ok");
}

const indEqPeaks = new Float32Array(16);
let indEqDrawMode = false;
let indEqHoverBand = -1;
let indEqGradCache = { key: "", map: null };
let indEqIdleSig = "";

function drawIndikatorEq16(nowMs) {
  if (activeTab !== "indikator") return;
  const cv = $("#indMicEqCanvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(220, Math.round(cv.clientWidth || 300));
  const cssH = Math.max(118, Math.round(cv.clientHeight || 132));
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const spkMode = !!(micLiveStats && micLiveStats.isPhoneSpeaker) || (state.aiDirector && state.aiDirector.deviceId === "__phone_speaker__");
  const eqGains = (typeof getEq16GainsArray === "function") ? getEq16GainsArray() : null;
  const nf = clamp(Number((state.aiDirector && state.aiDirector.noiseFloor) || 0.04), 0.01, 0.40);

  // Skip redraw saat Mic MATI, bukan mode gambar grafik, dan semua peak-hold sudah turun ke 0
  if ((!micLiveStats || !micLiveStats.active) && !indEqDrawMode && cv.width === targetW && cv.height === targetH) {
    let anyPeak = false;
    for (let i = 0; i < 16; i++) { if (indEqPeaks[i] > 0.001) { anyPeak = true; break; } }
    if (!anyPeak) {
      const idleSig = `${targetW}x${targetH}|${isLight ? 1 : 0}|${spkMode ? 1 : 0}|${nf.toFixed(3)}|${eqGains ? eqGains.join(",") : ""}`;
      if (idleSig === indEqIdleSig) return;
      indEqIdleSig = idleSig;
    } else {
      indEqIdleSig = "";
    }
  } else {
    indEqIdleSig = "";
  }

  if (cv.width !== targetW || cv.height !== targetH) {
    cv.width = targetW;
    cv.height = targetH;
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const padX = 6, padT = 10, padB = 26;
  const plotW = cssW - padX * 2;
  const plotH = cssH - padT - padB;

  // Cache 5 LinearGradient sekali per ukuran plot & tema (0 alokasi per frame)
  const gKey = `${padT}|${plotH}|${isLight ? 1 : 0}`;
  if (indEqGradCache.key !== gKey || !indEqGradCache.map) {
    const mkGrad = (cBot, cTop) => {
      const g = ctx.createLinearGradient(0, padT + plotH, 0, padT);
      g.addColorStop(0, cBot);
      g.addColorStop(1, cTop);
      return g;
    };
    indEqGradCache = {
      key: gKey,
      map: {
        bass: mkGrad("#e11d48", "#fb923c"),
        sub:  mkGrad("#64748b", "#94a3b8"),
        mid:  mkGrad("#059669", "#34d399"),
        high: mkGrad("#0284c7", "#38bdf8"),
        clip: mkGrad("#e11d48", "#ef4444")
      }
    };
  }

  // Grid latar halus (25%, 50%, 75%)
  ctx.strokeStyle = isLight ? "rgba(100,90,120,0.14)" : "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (let g = 1; g <= 3; g++) {
    const gy = padT + plotH * (g / 4);
    ctx.beginPath();
    ctx.moveTo(padX, gy);
    ctx.lineTo(cssW - padX, gy);
    ctx.stroke();
  }

  const gap = 3;
  const barW = Math.max(4, (plotW - gap * 15) / 16);
  const bands = (micLiveStats && micLiveStats.eqBands) ? micLiveStats.eqBands : null;
  const clipping = !!(micLiveStats && micLiveStats.clipping);
  const labels = (typeof EQ16_LABELS !== "undefined") ? EQ16_LABELS : [];

  const getBandZone = (idx) => {
    if (spkMode) {
      if (idx >= 3 && idx <= 6) return "bass"; // 120-350Hz punch bass Speaker HP
      if (idx <= 2) return "sub";              // 45-90Hz sub rumble
      if (idx <= 11) return "mid";
      return "high";
    }
    if (idx <= 4) return "bass";
    if (idx <= 11) return "mid";
    return "high";
  };

  for (let i = 0; i < 16; i++) {
    const v = (bands && micLiveStats.active) ? clamp(bands[i], 0, 1) : 0;
    if (v >= indEqPeaks[i]) indEqPeaks[i] = v;
    else indEqPeaks[i] = Math.max(0, indEqPeaks[i] - 0.028);

    const x = padX + i * (barW + gap);
    const barH = Math.max(2, Math.round(v * plotH));
    const y = padT + plotH - barH;
    const zone = getBandZone(i);

    // Latar track batang (sorot jika disentuh saat Edit Grafik)
    ctx.fillStyle = (indEqDrawMode && indEqHoverBand === i)
      ? (isLight ? "rgba(2,132,199,0.18)" : "rgba(56,189,248,0.18)")
      : (isLight ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.045)");
    ctx.fillRect(x, padT, barW, plotH);

    const lblCol = zone === "bass" ? (isLight ? "#be123c" : "#fb7185")
      : (zone === "sub" ? (isLight ? "#475569" : "#94a3b8")
      : (zone === "mid" ? (isLight ? "#047857" : "#34d399")
      : (isLight ? "#0369a1" : "#38bdf8")));

    ctx.fillStyle = (clipping && v > 0.85) ? indEqGradCache.map.clip : indEqGradCache.map[zone];
    ctx.fillRect(x, y, barW, barH);

    // Garis Peak-Hold
    if (indEqPeaks[i] > 0.02) {
      const py = padT + plotH - Math.round(indEqPeaks[i] * plotH);
      ctx.fillStyle = clipping && indEqPeaks[i] > 0.85 ? "#ef4444" : (isLight ? "#1a1523" : "#f8fafc");
      ctx.fillRect(x, Math.max(padT, py - 2), barW, 2);
    }

    // Label Frekuensi di bawah tiap batang (2 baris selang-seling agar 100% terbaca rapi tanpa bertumpuk!)
    const cx = x + barW / 2;
    const isRow2 = (i % 2 === 1);
    const lblY = padT + plotH + (isRow2 ? 21 : 11);
    if (isRow2) {
      ctx.strokeStyle = isLight ? "rgba(100,90,120,0.28)" : "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, padT + plotH + 1);
      ctx.lineTo(cx, padT + plotH + 12);
      ctx.stroke();
    }
    ctx.fillStyle = lblCol;
    ctx.font = "600 8.5px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(labels[i] || String(i + 1), cx, lblY);
  }

  // Garis tipis patokan Noise Floor
  const nfY = padT + plotH - Math.round(nf * plotH);
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = isLight ? "rgba(217,119,6,0.75)" : "rgba(255,179,71,0.70)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, nfY);
  ctx.lineTo(cssW - padX, nfY);
  ctx.stroke();
  ctx.restore();

  // Overlay Kurva 16-Band EQ (-12 dB .. +12 dB, 0 dB di tengah plot)
  if (eqGains) {
    const anyNonZero = eqGains.some((g) => Math.abs(g) >= 0.1);
    if (indEqDrawMode || anyNonZero) {
      const zeroY = padT + plotH * 0.5;
      // Garis 0 dB tengah
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = isLight ? "rgba(15,23,42,0.28)" : "rgba(255,255,255,0.24)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, zeroY);
      ctx.lineTo(cssW - padX, zeroY);
      ctx.stroke();
      ctx.restore();

      // Garis kurva penghubung 16 titik EQ
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const cx = padX + i * (barW + gap) + barW / 2;
        const db = clamp(Number(eqGains[i]) || 0, -12, 12);
        const cy = padT + plotH * (0.5 - (db / 24));
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = indEqDrawMode ? "#38bdf8" : "rgba(255, 179, 71, 0.85)";
      ctx.lineWidth = indEqDrawMode ? 2 : 1.5;
      ctx.stroke();

      // Titik simpul di tiap band
      for (let i = 0; i < 16; i++) {
        const cx = padX + i * (barW + gap) + barW / 2;
        const db = clamp(Number(eqGains[i]) || 0, -12, 12);
        const cy = padT + plotH * (0.5 - (db / 24));
        ctx.beginPath();
        ctx.arc(cx, cy, indEqDrawMode ? (indEqHoverBand === i ? 4.2 : 3.2) : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = (indEqHoverBand === i) ? "#ffffff" : (indEqDrawMode ? "#38bdf8" : "#ffb347");
        ctx.fill();
      }
    }
  }

  // Kilatan pinggir merah halus saat CLIP!
  if (clipping) {
    ctx.strokeStyle = "rgba(239,68,68,0.85)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, cssW - 2, cssH - 2);
  }

  ctx.restore();
}

function setupIndikatorEqCanvasTouch() {
  const cv = $("#indMicEqCanvas");
  if (!cv || cv.dataset.eqTouchBound === "1") return;
  cv.dataset.eqTouchBound = "1";
  let dragging = false;

  const applyFromPointer = (ev) => {
    if (!indEqDrawMode) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const padX = 6, padT = 10, padB = 26;
    const plotW = Math.max(10, rect.width - padX * 2);
    const plotH = Math.max(10, rect.height - padT - padB);
    const rx = clamp((ev.clientX - rect.left - padX) / plotW, 0, 0.999);
    const ry = clamp((ev.clientY - rect.top - padT) / plotH, 0, 1);
    const bandIdx = clamp(Math.floor(rx * 16), 0, 15);
    const dbRaw = (0.5 - ry) * 24; // atas = +12 dB, tengah = 0 dB, bawah = -12 dB
    const dbStep = Math.round(clamp(dbRaw, -12, 12) * 2) / 2;
    indEqHoverBand = bandIdx;
    setEq16BandGainRealtime(bandIdx, dbStep, true);
    const ro = $("#indEqTouchReadout");
    if (ro) {
      const fLo = EQ16_EDGES_HZ[bandIdx];
      const fHi = EQ16_EDGES_HZ[bandIdx + 1];
      ro.textContent = `Band ${bandIdx + 1} (${EQ16_LABELS[bandIdx]}Hz · ${fLo}–${fHi}Hz) = ${formatEqDb(dbStep)}`;
    }
  };

  cv.addEventListener("pointerdown", (e) => {
    if (!indEqDrawMode) return;
    e.preventDefault();
    dragging = true;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    applyFromPointer(e);
  });
  cv.addEventListener("pointermove", (e) => {
    if (!dragging || !indEqDrawMode) return;
    e.preventDefault();
    applyFromPointer(e);
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    indEqHoverBand = -1;
    persist();
    drawIndikatorEq16(activeNowMs || performance.now());
  };
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);
  cv.addEventListener("lostpointercapture", endDrag);
}


function renderIndikatorRigSpecCard() {
  const st = state.stage || makeDefaultStage();
  const floorMap = { grid: "Grid Meter", matte: "Hitam Doff", reflective: "Reflektif" };
  const roofMap  = { none: "Tanpa Atap", flat: "Atap Datar", arch: "Atap Lengkung" };
  const bdMap    = { none: "Kosong", curtain: "Tirai Hitam", led: `LED Videotron (${st.backdropBri ?? 35}%)` };
  const propMap  = { none: "Polos", dj: "Booth DJ", band: "Set Band" };
  const qMap     = { low: "Hemat", med: "Standar", high: "Ultra" };

  if ($("#indRigDimVal")) {
    $("#indRigDimVal").textContent = `${st.width}m × ${st.depth}m · Truss ${st.trussH}m`;
  }
  if ($("#indRigDeckVal")) {
    const cwTxt = st.catwalk ? " + Catwalk" : "";
    $("#indRigDeckVal").textContent = `Deck ${Number(st.deckH || 0).toFixed(1)}m${cwTxt} · ${floorMap[st.floorStyle] || "Grid"}`;
  }
  if ($("#indRigEncVal")) {
    const enc = st.enclosure || { enabled: false, pad: 3.5, height: 8.5 };
    const roofTxt = roofMap[st.roofType] || "Tanpa Atap";
    $("#indRigEncVal").textContent = enc.enabled
      ? `Batas ON (+${enc.pad}m · T:${enc.height}m) · ${roofTxt}`
      : `Batas OFF (Terbuka) · ${roofTxt}`;
  }
  if ($("#indRigTrussVal")) {
    const trs = Array.isArray(st.trusses) ? st.trusses : [];
    const cnt = { straight: 0, arch: 0, circle: 0, vwing: 0, tower: 0 };
    trs.forEach((t) => { if (cnt[t.shape] !== undefined) cnt[t.shape]++; });
    const parts = [];
    if (cnt.tower)    parts.push(`${cnt.tower} Tiang`);
    if (cnt.straight) parts.push(`${cnt.straight} Lurus`);
    if (cnt.arch)     parts.push(`${cnt.arch} Lengkung`);
    if (cnt.circle)   parts.push(`${cnt.circle} Circle`);
    if (cnt.vwing)    parts.push(`${cnt.vwing} V-Wing`);
    const colTxt = st.trussColor === "black" ? "Hitam" : "Perak";
    $("#indRigTrussVal").textContent = trs.length
      ? `${trs.length} seg (${colTxt}): ${parts.join(" · ")}`
      : "0 segmen (Kosong)";
  }
  if ($("#indRigPropsVal")) {
    const items = [bdMap[st.backdrop] || "Kosong"];
    if (st.wings) items.push("Wing");
    if (st.speakers) items.push("Speaker");
    if (st.propMode && st.propMode !== "none") items.push(propMap[st.propMode]);
    items.push(`${st.humanCount ?? 0} Siluet`);
    items.push(`3D:${qMap[st.quality3d] || "Standar"}`);
    $("#indRigPropsVal").textContent = items.join(" · ");
  }
  if ($("#indRigFxVal")) {
    const mapBrand = new Map();
    state.fx.forEach((f) => {
      const nm = getProfileShortName(getFixtureProfile(f));
      mapBrand.set(nm, (mapBrand.get(nm) || 0) + 1);
    });
    const list = Array.from(mapBrand.entries()).map(([k, v]) => `${v}× ${k}`).join(" + ");
    const rc = getRigCapacitySummary();
    $("#indRigFxVal").textContent = `${rc.count} Unit (${rc.usedCh}/${rc.maxCh} Ch): ${list}`;
  }
  if ($("#btnIndOpenEdit3D")) $("#btnIndOpenEdit3D").disabled = !!liveLocked;
}


/* ============================================================================
   18E. TAB INDIKATOR FLIP: 🔐 IZIN APLIKASI ANDROID (CEK & MINTA 1-KETUK)
   ============================================================================ */
function syncIndHealthFlipUI() {
  $$(".ind-health-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ihtab === indHealthTab)));
  if ($("#indHealthPane")) $("#indHealthPane").classList.toggle("hidden", indHealthTab !== "health");
  if ($("#indPermsPane"))  $("#indPermsPane").classList.toggle("hidden", indHealthTab !== "perms");
  if ($("#indKbdPane"))    $("#indKbdPane").classList.toggle("hidden", indHealthTab !== "kbd");
  if ($("#indLogPane"))    $("#indLogPane").classList.toggle("hidden", indHealthTab !== "log");
  if (indHealthTab === "perms") checkAppPermissionsUI(false);
  if (indHealthTab === "kbd") {
    if (typeof mountKeyboardTesterUI === "function") mountKeyboardTesterUI();
  } else {
    if (typeof unmountKeyboardTesterUI === "function") unmountKeyboardTesterUI();
  }
  if (indHealthTab === "log") {
    runLampConnectionDiagnostic();
    renderIndikatorLogs();
  }
}

function renderAppPermissionsList(st) {
  const host = $("#indPermList");
  const sumEl = $("#indPermSummary");
  const warnDot = $("#indPermWarnDot");
  if (!host) return;

  const isNative = !!(st && st.native);
  const rows = [
    {
      key: "microphone",
      icon: "🎙",
      name: "Mikrofon (Audio)",
      desc: "Untuk AI Auto-Director, Live Mic Beat & RTA 16-Band",
      granted: !!(st && st.microphone),
      canRequest: true
    },
    {
      key: "notifications",
      icon: "🔔",
      name: "Notifikasi Background",
      desc: "Wajib agar Art-Net Background Service stabil di Android 13+",
      granted: !!(st && st.notifications),
      canRequest: true
    },
    {
      key: "battery",
      icon: "🔋",
      name: "Abaikan Optimasi Baterai",
      desc: "Mencegah HP mematikan sinyal Art-Net saat aplikasi di-minimize",
      granted: !!(st && st.battery),
      canRequest: true
    },
    {
      key: "storage",
      icon: "📁",
      name: "Penyimpanan (Documents/Zaskia3D)",
      desc: "Simpan & muat Proyek, Preset, dan Denah 2D otomatis",
      granted: !!(st && st.storage),
      canRequest: !!(st && !st.storage)
    },
    {
      key: "wifi",
      icon: "📡",
      name: "Wi-Fi, Multicast & WakeLock",
      desc: "Kirim paket Art-Net UDP 6454 & jaga layar tetap menyala",
      granted: true,
      canRequest: false
    }
  ];

  const missingCount = rows.filter((r) => !r.granted).length;
  if (warnDot) warnDot.classList.toggle("hidden", !isNative || missingCount === 0);
  if (sumEl) {
    if (!isNative) {
      sumEl.textContent = "Mode Browser — cek & minta izin langsung aktif penuh saat dijalankan di APK Android.";
    } else if (missingCount === 0) {
      sumEl.textContent = "✓ Semua izin penting sudah aktif (siap manggung & minimize!).";
    } else {
      sumEl.textContent = `⚠ ${missingCount} izin belum aktif — ketuk ⚡ Izinkan Semua atau izinkan satu per satu.`;
    }
  }

  host.innerHTML = "";
  rows.forEach((r) => {
    const row = document.createElement("div");
    row.className = "perm-row " + (r.granted ? "is-granted" : "is-missing");

    const left = document.createElement("div");
    left.className = "min-w-0 flex-1";
    left.innerHTML = `<div class="text-[11.5px] font-bold t-ink">${r.icon} ${r.name}</div><div class="text-[10px] t-mute leading-snug">${r.desc}</div>`;

    const right = document.createElement("div");
    right.className = "shrink-0";
    if (r.granted) {
      const pill = document.createElement("span");
      pill.className = "ind-status-pill is-ok";
      pill.textContent = r.canRequest ? "✓ Aktif" : "✓ Otomatis";
      right.appendChild(pill);
    } else {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-xs btn-acc font-bold no-pin";
      btn.textContent = "Izinkan";
      btn.onclick = () => requestSingleAppPermission(r.key);
      right.appendChild(btn);
    }

    row.append(left, right);
    host.appendChild(row);
  });
}

async function checkAppPermissionsUI(showFeedback = false) {
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.checkAppPermissions !== "function") {
    let micWeb = false;
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const res = await navigator.permissions.query({ name: "microphone" });
        micWeb = res.state === "granted";
      }
    } catch (e) {}
    appPermsCache = { native: false, microphone: micWeb, notifications: true, battery: true, storage: true, wifi: true, wakelock: true };
    renderAppPermissionsList(appPermsCache);
    if (showFeedback) showToast("Mode Browser — fitur penuh izin otomatis aktif di APK Android.", "info");
    return appPermsCache;
  }
  try {
    const res = await plugin.checkAppPermissions();
    appPermsCache = res;
    renderAppPermissionsList(res);
    if (showFeedback) showToast("✓ Status izin aplikasi diperbarui.", "ok");
    return res;
  } catch (err) {
    if (showFeedback) showToast("Gagal memeriksa izin: " + (err.message || err), "warn");
    return null;
  }
}

async function requestSingleAppPermission(permKey) {
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.requestAppPermission !== "function") {
    if (permKey === "microphone" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
        checkAppPermissionsUI(false);
        showToast("✓ Izin Mikrofon diberikan!", "ok");
        return true;
      } catch (e) {
        showToast("Izin mikrofon ditolak di browser.", "warn");
        return false;
      }
    }
    showToast("Minta izin sistem tersedia langsung di APK Android.", "info");
    return false;
  }
  try {
    const res = await plugin.requestAppPermission({ perm: permKey });
    await checkAppPermissionsUI(false);
    if (res && res.granted) {
      showToast(`✓ Izin ${permKey} berhasil diaktifkan!`, "ok");
      return true;
    }
    if (res && res.openedDialog) {
      showToast("Pilih 'Izinkan' pada dialog sistem yang muncul.", "info");
      return false;
    }
    showToast(`Izin ${permKey} belum diberikan. Jika pernah ditolak permanen, tekan ⚙ Info Aplikasi.`, "warn");
    return false;
  } catch (err) {
    showToast("Gagal meminta izin: " + (err.message || err), "bad");
    return false;
  }
}

async function requestAllAppPermissions() {
  const st = await checkAppPermissionsUI(false);
  if (!st || !st.native) {
    showToast("⚡ Izinkan Semua aktif penuh di APK Android.", "info");
    return;
  }
  const order = ["microphone", "notifications", "storage", "battery"];
  let requestedAny = false;
  for (let i = 0; i < order.length; i++) {
    const k = order[i];
    if (!st[k]) {
      requestedAny = true;
      await requestSingleAppPermission(k);
    }
  }
  if (!requestedAny) {
    showToast("✓ Semua izin penting sudah aktif semua!", "ok");
  } else {
    await checkAppPermissionsUI(false);
  }
}

async function openNativeAppSettings() {
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.openAppSettings !== "function") {
    showToast("Pintasan Info Aplikasi hanya tersedia di APK Android.", "info");
    return;
  }
  try {
    await plugin.openAppSettings();
  } catch (err) {
    showToast("Gagal membuka Info Aplikasi: " + (err.message || err), "bad");
  }
}
