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

function renderIndikatorLogs() {
  const host = $("#indLogList");
  if (!host) return;
  if (!systemEventLogs.length) {
    host.innerHTML = '<div class="t-mute italic">Belum ada catatan kejadian.</div>';
    return;
  }
  host.innerHTML = "";
  systemEventLogs.slice(0, 10).forEach((line) => {
    const d = document.createElement("div");
    d.className = "truncate";
    d.textContent = line;
    host.appendChild(d);
  });
}

let lastIndikatorTickMs = 0;
function renderIndikatorTab(force = false) {
  if (activeTab !== "indikator") return;
  const nowMs = activeNowMs || performance.now();
  if (!force && (nowMs - lastIndikatorTickMs) < 55) return;
  lastIndikatorTickMs = nowMs;

  // 1. Mic & Bar Suara Live
  const ownerMap = { none: "Tidak Ada", ai: "AI Auto-Director", beat: "Live Mic Beat", monitor: "Tes Mic" };
  const sPill = $("#indMicStatePill");
  if (sPill) {
    sPill.textContent = micLiveStats.active ? (aiDir.active && aiDir.isAppPlayer ? "● LAGU INTERNAL" : (micLiveStats.isPhoneSpeaker ? "● SPEAKER HP" : "● MIC AKTIF")) : "● MIC MATI";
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
  if (typeof renderEsp32StatusBlocks === "function") renderEsp32StatusBlocks();
  if (typeof renderAiDiagnosticCard === "function") renderAiDiagnosticCard();
  if (typeof renderIndikatorRigSpecCard === "function") renderIndikatorRigSpecCard();

  // 3. Radar Prioritas Layer
  const lHost = $("#indLayerList");
  if (lHost) {
    const isFlashOn = isFlashActive("blinder") || isFlashActive("strobe") || isFlashActive("beamhit");
    const fxActive = !!((patTargets && patTargets.length) || parPatActive || strobePatActive || chaseRunning || autoBusk.active);
    const cueNames = cueSlots.filter((s) => s && s.curBtn).map((s) => `${s.curBtn.name} (${getCueTargetShortLabel(s.curBtn.target)})`);
    const layers = [
      { id: "test",     name: "Test Pro (Isolasi)", on: !!testRaw.active,   detail: testRaw.active ? ((typeof getTestActiveModeLabel === "function" ? getTestActiveModeLabel() : "Aktif") + " · Bypass Live") : "Mati", clear: () => { if (typeof stopTestRawCompletely === "function") stopTestRawCompletely(false); else { testRaw.active = false; renderTestRawUI(); } } },
      { id: "blackout", name: "BLACKOUT",         on: !!blackout,           detail: blackout ? "Semua Dimmer 0" : "Mati", clear: () => { blackout = false; syncMasterBarUI(); } },
      { id: "blind",    name: "Blind Edit (Hold)",on: !!faderBlind,         detail: faderBlind ? "Art-Net tahan frame lama (3D edit)" : "Mati", clear: () => { if (typeof toggleFaderBlind === "function") toggleFaderBlind(false); } },
      { id: "park",     name: "🅿 DMX Channel Park", on: Object.keys(dmxPark || {}).length > 0, detail: Object.keys(dmxPark || {}).length > 0 ? `${Object.keys(dmxPark).length} Ch dikunci (kebal Blackout)` : "Mati", clear: () => { if (typeof clearAllDmxParks === "function") clearAllDmxParks(true); } },
      { id: "hl",       name: "Highlight (HL)",   on: !!faderHighlight,     detail: faderHighlight ? `Putih terang (${sel.size} lampu terpilih)` : "Mati", clear: () => { if (typeof toggleFaderHighlight === "function") toggleFaderHighlight(false); } },
      { id: "flash",    name: "Flash / Bump",     on: isFlashOn,            detail: isFlashOn ? "Ditahan aktif" : "Mati", clear: null },
      { id: "color",    name: "Warna Override",   on: !!liveOverride.color, detail: liveOverride.color ? `${liveOverride.color.kind}: ${liveOverride.color.key}` : "Mati", clear: () => { liveOverride.color = null; syncLiveOverrideUI(); } },
      { id: "optics",   name: "Optik Override",   on: typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics(), detail: (typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics()) ? ($("#liveOptStatus") ? $("#liveOptStatus").textContent.replace(/^AKTIF:\s*/, "") : "Aktif") : "Mati", clear: () => { if (typeof clearLiveOpticsOverride === "function") clearLiveOpticsOverride(); } },
      { id: "subdim",   name: "Submaster Grup",   on: (typeof getActiveSubDimSummary === "function") && getActiveSubDimSummary().anyReduced, detail: `Beam ${Math.round(groupSubDim.beam ?? 100)}% · Par ${Math.round(groupSubDim.par ?? 100)}% · Str ${Math.round(groupSubDim.strobe ?? 100)}%`, clear: () => { if (typeof resetGroupSubDims === "function") resetGroupSubDims(false); } },
      { id: "look",     name: "Look Instan",      on: !!liveOverride.look,  detail: liveOverride.look ? (LOOK_LABELS[liveOverride.look] || liveOverride.look) : "Mati", clear: () => { if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(false); else { liveOverride.look = null; syncLiveOverrideUI(); } } },
      { id: "cue",      name: cueNames.length > 1 ? `Tombol Cue (${cueNames.length})` : "Tombol Cue", on: cueNames.length > 0, detail: cueNames.length ? cueNames.join(" + ") : "Mati", clear: () => stopPlayback(true) },
      { id: "ai",       name: "AI Auto-Director", on: !!aiDir.active,       detail: aiDir.active ? `Fase ${aiDir.phase.toUpperCase()}` : "Mati", clear: () => stopAiDirector() },
      { id: "fx",       name: "FX Pola / Chase",  on: fxActive,             detail: fxActive ? [patTargets && patTargets.length ? ("B:" + state.pp.type) : "", parPatActive ? ("P:" + state.ppPar.type) : "", strobePatActive ? ("S:" + state.ppStrobe.type) : "", chaseRunning ? "Chase" : "", autoBusk.active ? "Auto-Busk" : ""].filter(Boolean).join(" + ") : "Mati", clear: () => { patTargets = null; parPatActive = false; strobePatActive = false; chaseRunning = false; autoBusk.active = false; syncPatternUI(); syncChaseUI(); syncAutoBuskUI(); } },
      { id: "base",     name: "Fader Dasar",      on: true,                 detail: `Master ${masterDim}%`, clear: null }
    ];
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
    const on = !!(state.ptLimit && state.ptLimit.enabled);
    limEl.textContent = on ? `Limiter: ON (${state.ptLimit.panMin}-${state.ptLimit.panMax})` : "Limiter: OFF";
    limEl.className = "ind-status-pill" + (on ? " is-ok" : "");
  }

  const bGrid = $("#indBeamGrid");
  if (bGrid) {
    const fxTime = getFxTimeSec(activeNowSec);
    bGrid.innerHTML = "";
    beamsAll.slice(0, 8).forEach((fxIdx, rIdx) => {
      const f = state.fx[fxIdx];
      const prof = getFixtureProfile(f);
      const shCfg = prof.shutter || {};
      const eff = computeEffectiveFixtureOutput(fxIdx, f, fxTime);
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
      const card = document.createElement("div");
      card.className = "ind-beam-card space-y-1";
      card.innerHTML =
        `<div class="flex items-center justify-between gap-1 font-bold">` +
        `<span class="truncate">B${rIdx + 1} · ${getProfileShortName(prof)}</span>` +
        `<span class="inline-flex items-center gap-1 text-[10.5px] font-normal shrink-0"><span style="width:9px;height:9px;border-radius:99px;background:${slot.css};border:1px solid rgba(255,255,255,0.4);display:inline-block"></span>${slot.name}</span>` +
        `</div>` +
        `<div class="font-mono text-[10px] t-mute">Dim:${actDim} (${modeTag}) · ${strTxt}</div>` +
        `<div class="font-mono text-[10px] t-mute">Gb:${goboObj.name} · Pr:${prTxt}${ringTag}</div>` +
        `<div class="font-mono text-[10px] t-mute">P:${Math.round(eff.pan)} · T:${Math.round(eff.tilt)} · Ch ${f.addr}</div>`;
      bGrid.appendChild(card);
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
  renderIndikatorLogs();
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
  try { stopAiDirector(true); } catch (e) {}
  try { stopMicBeat(true); } catch (e) {}
  try { stopMicMonitor(true); } catch (e) {}
  try { stopPlayback(false); } catch (e) {}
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
  try {
    [STORAGE_KEY, THEME_KEY, ACCENT_KEY, GEMINI_KEY_STORAGE, OPENROUTER_KEY_STORAGE, GEMINI_MODELS_CACHE_KEY, OPENROUTER_MODELS_CACHE_KEY, CARD_COLLAPSE_KEY, typeof ENCY_FAV_KEY !== "undefined" ? ENCY_FAV_KEY : "zaskia3d_ency_favs", typeof ENCY_COLLAPSE_KEY !== "undefined" ? ENCY_COLLAPSE_KEY : "zaskia3d_ency_collapsed", typeof ENCY_SPLIT_KEY !== "undefined" ? ENCY_SPLIT_KEY : "zaskia3d_ency_list_mode"].forEach((k) => {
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
  if (cv.width !== targetW || cv.height !== targetH) {
    cv.width = targetW;
    cv.height = targetH;
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const padX = 6, padT = 10, padB = 26;
  const plotW = cssW - padX * 2;
  const plotH = cssH - padT - padB;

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
  const spkMode = !!(micLiveStats && micLiveStats.isPhoneSpeaker) || (state.aiDirector && state.aiDirector.deviceId === "__phone_speaker__");
  const eqGains = (typeof getEq16GainsArray === "function") ? getEq16GainsArray() : null;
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

    let cBot, cTop, lblCol;
    if (zone === "bass") {
      cBot = "#e11d48"; cTop = "#fb923c"; lblCol = isLight ? "#be123c" : "#fb7185";
    } else if (zone === "sub") {
      cBot = "#64748b"; cTop = "#94a3b8"; lblCol = isLight ? "#475569" : "#94a3b8";
    } else if (zone === "mid") {
      cBot = "#059669"; cTop = "#34d399"; lblCol = isLight ? "#047857" : "#34d399";
    } else {
      cBot = "#0284c7"; cTop = "#38bdf8"; lblCol = isLight ? "#0369a1" : "#38bdf8";
    }

    const grad = ctx.createLinearGradient(0, padT + plotH, 0, padT);
    grad.addColorStop(0, cBot);
    grad.addColorStop(1, clipping && v > 0.85 ? "#ef4444" : cTop);
    ctx.fillStyle = grad;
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
  const nf = clamp(Number((state.aiDirector && state.aiDirector.noiseFloor) || 0.04), 0.01, 0.40);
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
  if (indHealthTab === "perms") checkAppPermissionsUI(false);
  if (indHealthTab === "kbd") mountIndKeyboardTester();
  else unmountIndKeyboardTester();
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


/* ============================================================================
   18F. TAB INDIKATOR FLIP: ⌨ TEST KEYBOARD FULL (LAZY MOUNT · 0% RAM SAAT TUTUP)
   ============================================================================ */
const KBD_FULL_ROWS = [
  [
    ["Escape", "ESC"], ["F1", "F1"], ["F2", "F2"], ["F3", "F3"], ["F4", "F4"], ["F5", "F5"], ["F6", "F6"],
    ["F7", "F7"], ["F8", "F8"], ["F9", "F9"], ["F10", "F10"], ["F11", "F11"], ["F12", "F12"]
  ],
  [
    ["Backquote", "`"], ["Digit1", "1"], ["Digit2", "2"], ["Digit3", "3"], ["Digit4", "4"], ["Digit5", "5"],
    ["Digit6", "6"], ["Digit7", "7"], ["Digit8", "8"], ["Digit9", "9"], ["Digit0", "0"], ["Minus", "-"], ["Equal", "="], ["Backspace", "BS", "w-wide"]
  ],
  [
    ["Tab", "TAB", "w-wide"], ["KeyQ", "Q"], ["KeyW", "W"], ["KeyE", "E"], ["KeyR", "R"], ["KeyT", "T"],
    ["KeyY", "Y"], ["KeyU", "U"], ["KeyI", "I"], ["KeyO", "O"], ["KeyP", "P"], ["BracketLeft", "["], ["BracketRight", "]"]
  ],
  [
    ["CapsLock", "CAP", "w-wide"], ["KeyA", "A"], ["KeyS", "S"], ["KeyD", "D"], ["KeyF", "F"], ["KeyG", "G"],
    ["KeyH", "H"], ["KeyJ", "J"], ["KeyK", "K"], ["KeyL", "L"], ["Semicolon", ";"], ["Enter", "ENT", "w-wide"]
  ],
  [
    ["ShiftLeft", "SHF", "w-wide"], ["KeyZ", "Z"], ["KeyX", "X"], ["KeyC", "C"], ["KeyV", "V"], ["KeyB", "B"],
    ["KeyN", "N"], ["KeyM", "M"], ["Comma", ","], ["Period", "."], ["Slash", "/"], ["ArrowUp", "↑"]
  ],
  [
    ["ControlLeft", "CTL"], ["AltLeft", "ALT"], ["Space", "SPACE", "w-space"], ["AltRight", "ALT"],
    ["ArrowLeft", "←"], ["ArrowDown", "↓"], ["ArrowRight", "→"]
  ]
];

function updateIndKbdDevStatus() {
  const el = $("#indKbdDevTxt");
  if (!el) return;
  if (customKbdState.connected) {
    el.textContent = `🟢 Terhubung: ${customKbdState.name || "Keyboard Fisik (BT / Type-C)"}`;
  } else {
    el.textContent = "⌨ Standby — Tekan tombol di keyboard BT / USB Type-C untuk uji";
  }
}

function mountIndKeyboardTester() {
  const host = $("#indKbdVisualHost");
  if (!host) return;
  kbdTestActive = true;
  if (typeof pollNativeHardwareKeyboards === "function") pollNativeHardwareKeyboards(false);
  updateIndKbdDevStatus();

  const pg = typeof getActiveCustomPage === "function" ? getActiveCustomPage() : null;
  const mappedCodes = new Set(((pg && pg.items) || []).map((it) => it.hotkey).filter(Boolean));

  host.innerHTML = "";
  KBD_FULL_ROWS.forEach((rowDef) => {
    const rEl = document.createElement("div");
    rEl.className = "kbd-vis-row";
    rowDef.forEach(([code, lbl, cls]) => {
      const kEl = document.createElement("div");
      kEl.className = "kbd-key" + (cls ? " " + cls : "") + (mappedCodes.has(code) ? " is-mapped" : "");
      kEl.dataset.kcode = code;
      kEl.textContent = lbl;
      rEl.appendChild(kEl);
    });
    host.appendChild(rEl);
  });
}

function unmountIndKeyboardTester() {
  if (!kbdTestActive) return;
  kbdTestActive = false;
  const host = $("#indKbdVisualHost");
  if (host) host.innerHTML = ""; // 0% RAM saat ditutup!
}

function handleIndKbdTestKeyEvent(e, isDown) {
  if (!kbdTestActive || activeTab !== "indikator" || indHealthTab !== "kbd") return;
  const host = $("#indKbdVisualHost");
  if (!host) return;
  const keyEl = host.querySelector(`.kbd-key[data-kcode="${e.code}"]`);
  if (keyEl) keyEl.classList.toggle("is-down", !!isDown);
  if (isDown && $("#indKbdLastTxt")) {
    const pg = typeof getActiveCustomPage === "function" ? getActiveCustomPage() : null;
    const mapped = pg && pg.items ? pg.items.find((it) => it.hotkey === e.code) : null;
    const mapNote = mapped ? ` → Pin: "${mapped.label}"` : " (belum di-mapping)";
    $("#indKbdLastTxt").textContent = `Tombol: ${e.code} (${e.key})${mapNote}`;
  }
}
