"use strict";
/* ============================================================================
   Zaskia3D — 07-audio-mic.js: Audio Player, Persistent AudioContext Bridge, WebView Mic, Tes Mic, Mic Beat & Auto-Show
   ============================================================================ */

function fmtAudioSec(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function loadAudioFile(file) {
  if (!file) return;
  if (typeof hasSuperSceneOwnedState === "function" && hasSuperSceneOwnedState() &&
      ((typeof faderBlind !== "undefined" && faderBlind) || (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed))) {
    showToast("Commit/Batalkan Blind atau Scene Master dulu sebelum ganti lagu saat Super Scene aktif.", "warn");
    return;
  }
  autoShowPlaying = false;
  autoShowActiveSegIdx = -1;
  if (typeof stopSuperScene === "function") stopSuperScene(false, true);
  lastTimecodeSec = -0.001;
  audioDecodedFile = file;
  if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
  audioObjectUrl = URL.createObjectURL(file);
  audioEl.src = audioObjectUrl;
  audioEl.load();
  if (typeof aiDir !== "undefined") {
    aiDir.hybridHint = null;
    aiDir.hybridLastTrack = "";
  }
  $("#audioTrackName").textContent = file.name;
  const sk = $("#audioSeek");
  if (sk) {
    sk.value = "0";
    if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(sk);
  }
  if ($("#btnAudioPlay")) {
    $("#btnAudioPlay").textContent = "▶ Putar";
    $("#btnAudioPlay").setAttribute("aria-pressed", "false");
  }
  if ($("#btnAnalyzeMusic")) $("#btnAnalyzeMusic").disabled = false;
  if ($("#autoShowStatus")) $("#autoShowStatus").textContent = `Lagu siap: ${file.name} (memuat waveform...)`;
  if (typeof decodeAudioFileWaveformLazy === "function") decodeAudioFileWaveformLazy(file);
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  showToast(`Lagu dimuat: ${file.name}`, "ok");
}

function initAudioPlayer() {
  audioEl = new Audio();
  audioEl.preload = "metadata";
  audioEl.volume = 0.8;
  audioEl.addEventListener("loadedmetadata", () => {
    if ($("#audioSeek")) {
      $("#audioSeek").max = String(audioEl.duration || 100);
      $("#audioSeek").disabled = false;
      if (typeof updateFaderTrackFill === "function") updateFaderTrackFill($("#audioSeek"));
    }
    if ($("#btnAudioPlay")) $("#btnAudioPlay").disabled = false;
    if ($("#btnAudioSyncCue")) $("#btnAudioSyncCue").disabled = false;
    if ($("#btnAudioSyncShow")) $("#btnAudioSyncShow").disabled = false;
    if ($("#btnPlayAutoShow")) $("#btnPlayAutoShow").disabled = false;
    if ($("#audioTime")) $("#audioTime").textContent = `00:00 / ${fmtAudioSec(audioEl.duration)}`;
    if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  });
  audioEl.addEventListener("timeupdate", () => {
    if (!audioEl.duration) return;
    if ($("#audioSeek")) {
      $("#audioSeek").value = String(audioEl.currentTime);
      if (typeof updateFaderTrackFill === "function") updateFaderTrackFill($("#audioSeek"));
    }
    if ($("#audioTime")) $("#audioTime").textContent = `${fmtAudioSec(audioEl.currentTime)} / ${fmtAudioSec(audioEl.duration)}`;
  });
  audioEl.addEventListener("pause", () => {
    if (typeof isSuperScenePlaying === "function" && isSuperScenePlaying() &&
        typeof superSceneRt !== "undefined" && superSceneRt && superSceneRt.clockMode === "audio" &&
        !audioEl.ended && !superSceneRt.scrubbing && typeof pauseSuperScene === "function") {
      pauseSuperScene();
    }
    if (aiDir.active && aiDir.isAppPlayer && !aiDir.manualPhase && state.aiDirector.autoStandby !== false && aiDir.phase !== "standby") {
      enterAiPhase("standby", activeNowMs || performance.now(), false);
    }
  });
  audioEl.addEventListener("ended", () => {
    autoShowPlaying = false;
    autoShowActiveSegIdx = -1;
    if (typeof isSuperScenePlaying === "function" && isSuperScenePlaying()) {
      const sc = typeof getActiveSuperScene === "function" ? getActiveSuperScene() : null;
      const stagingActive = (typeof faderBlind !== "undefined" && faderBlind) || (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed);
      if (stagingActive) {
        if (typeof superSceneRt !== "undefined" && superSceneRt) {
          const endSec = Math.max(1, (sc && sc.durationSec) || audioEl.duration || 60);
          superSceneRt.playheadSec = endSec;
          superSceneRt.prevPlayheadSec = endSec;
        }
        return;
      }
      if (sc && sc.loop) {
        if (typeof _ssFiredMacroIds !== "undefined" && _ssFiredMacroIds && typeof _ssFiredMacroIds.clear === "function") _ssFiredMacroIds.clear();
        if (typeof superSceneRt !== "undefined" && superSceneRt) {
          superSceneRt.playheadSec = 0;
          superSceneRt.prevPlayheadSec = 0;
          superSceneRt.firstForwardTick = true;
        }
        try { audioEl.currentTime = 0; audioEl.play().catch(() => {}); } catch (e) {}
        return;
      }
      if (typeof stopSuperScene === "function") stopSuperScene(true, false);
    }
    if ($("#btnAudioPlay")) {
      $("#btnAudioPlay").textContent = "▶ Putar";
      $("#btnAudioPlay").setAttribute("aria-pressed", "false");
    }
    if (aiDir.active && aiDir.isAppPlayer && !aiDir.manualPhase && state.aiDirector.autoStandby !== false && aiDir.phase !== "standby") {
      enterAiPhase("standby", activeNowMs || performance.now(), false);
    }
    renderAutoShowTimeline();
  });
}


function ensureAppPlayerAudioGraph() {
  if (!audioEl && typeof initAudioPlayer === "function") initAudioPlayer();
  if (!audioEl) throw new Error("Pemutar lagu aplikasi belum siap.");
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error("Web Audio API tidak tersedia.");

  if (!appPlayerAudioBridge.ctx) {
    appPlayerAudioBridge.ctx = new AudioCtx();
  }
  const ctx = appPlayerAudioBridge.ctx;
  if (ctx.state === "suspended") {
    try { ctx.resume(); } catch (e) {}
  }
  if (!appPlayerAudioBridge.connected) {
    const src = ctx.createMediaElementSource(audioEl);
    const gainNode = ctx.createGain();
    gainNode.gain.value = clamp(Number((state.aiDirector && state.aiDirector.audioGain) ?? 1.0), 0.3, 3.0);
    const eqChain = buildEq16FilterChain(ctx, gainNode);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.25;
    // Sadap digital: Master Gain -> 16-Band EQ -> Analyser AI (speaker/earphone tetap murni 1x!)
    src.connect(gainNode);
    eqChain.tail.connect(analyser);
    src.connect(ctx.destination);
    appPlayerAudioBridge.src = src;
    appPlayerAudioBridge.gainNode = gainNode;
    appPlayerAudioBridge.eqFilters = eqChain.filters;
    appPlayerAudioBridge.analyser = analyser;
    appPlayerAudioBridge.connected = true;
  } else {
    if (appPlayerAudioBridge.gainNode) {
      appPlayerAudioBridge.gainNode.gain.value = clamp(Number((state.aiDirector && state.aiDirector.audioGain) ?? 1.0), 0.3, 3.0);
    }
    syncFilterChainGains(appPlayerAudioBridge.eqFilters, ctx);
  }
  return appPlayerAudioBridge;
}


function ensureStlMultiBandState() {
  if (!state.stlMultiBand || typeof state.stlMultiBand !== "object") {
    state.stlMultiBand = makeDefaultStlMultiBand();
  }
  const def = makeDefaultStlMultiBand();
  if (!state.stlMultiBand.bands || typeof state.stlMultiBand.bands !== "object") {
    state.stlMultiBand.bands = def.bands;
  }
  ["bass", "mid", "high"].forEach((k) => {
    if (!state.stlMultiBand.bands[k] || typeof state.stlMultiBand.bands[k] !== "object") {
      state.stlMultiBand.bands[k] = Object.assign({}, def.bands[k]);
    }
  });
  return state.stlMultiBand;
}

function syncStlBandRuntimeFlags() {
  const stl = ensureStlMultiBandState();
  const bs = stl && stl.bands;
  if (!bs) return;
  const bB = bs.bass;
  const bM = bs.mid;
  const bH = bs.high;
  micBeat.hasChaseBand = !!(
    (bB && bB.enabled && bB.action === "chase") ||
    (bM && bM.enabled && bM.action === "chase") ||
    (bH && bH.enabled && bH.action === "chase")
  );
  micBeat.hasPumpBand = !!(
    (bB && bB.enabled && bB.action === "pump") ||
    (bM && bM.enabled && bM.action === "pump") ||
    (bH && bH.enabled && bH.action === "pump")
  );
  micBeat.hasBeatDrive = !!(
    (bB && bB.enabled) ||
    (bM && bM.enabled && (bM.action === "beat_sync" || bM.action === "cue")) ||
    (bH && bH.enabled && (bH.action === "beat_sync" || bH.action === "cue"))
  );
}

function loadMicConfigIntoRuntime() {
  const stl = ensureStlMultiBandState();
  const mc = state.micConfig || {};
  const bBass = stl.bands.bass;
  micBeat.action = bBass.action || mc.action || "chase";
  micBeat.sens = clamp(Number(bBass.sens ?? mc.sens ?? 65), 15, 95);
  micBeat.cooldownMs = clamp(Number(bBass.cooldownMs ?? mc.cooldownMs ?? 240), 80, 1500);
  micBeat.divider = [1, 2, 4].includes(Number(bBass.divider ?? mc.divider)) ? Number(bBass.divider ?? mc.divider) : 1;
  micBeat.bassIso = mc.bassIso !== undefined ? !!mc.bassIso : true;
  micBeat.autoGain = stl.autoGain !== undefined ? !!stl.autoGain : (mc.autoGain !== undefined ? !!mc.autoGain : true);
  micBeat.autoBpm = !!(stl.autoBpm !== undefined ? stl.autoBpm : mc.autoBpm);
  micBeat.silentHold = stl.silentHold !== undefined ? !!stl.silentHold : (mc.silentHold !== undefined ? !!mc.silentHold : true);
  syncStlBandRuntimeFlags();
}

function saveMicConfigFromRuntime() {
  const stl = ensureStlMultiBandState();
  const bBass = stl.bands.bass;
  stl.autoGain = !!micBeat.autoGain;
  stl.autoBpm = !!micBeat.autoBpm;
  stl.silentHold = !!micBeat.silentHold;
  // Sinkronkan legacy state.micConfig dari Band Bass agar proyek tetap 100% kompatibel mundur
  const legacyAct = ["chase", "cue", "snap", "color", "pump"].includes(bBass.action)
    ? bBass.action
    : (bBass.action === "col_cycle" ? "color" : "chase");
  state.micConfig = {
    action: legacyAct,
    sens: clamp(Number(bBass.sens ?? 65), 15, 95),
    cooldownMs: clamp(Number(bBass.cooldownMs ?? 240), 100, 600),
    divider: [1, 2, 4].includes(Number(bBass.divider)) ? Number(bBass.divider) : 1,
    bassIso: !!micBeat.bassIso,
    autoGain: !!stl.autoGain,
    autoBpm: !!stl.autoBpm,
    silentHold: !!stl.silentHold
  };
  micBeat.action = bBass.action;
  micBeat.sens = bBass.sens;
  micBeat.cooldownMs = bBass.cooldownMs;
  micBeat.divider = bBass.divider;
  syncStlBandRuntimeFlags();
  persist();
}

function updateMicFilterRouting() {
  if (!micBeat.ctx || !micBeat.lpFilter || !micBeat.hpFilter) return;
  const spkBeat = !!(state.aiDirector && state.aiDirector.deviceId === "__phone_speaker__");
  micBeat.hpFilter.frequency.value = micBeat.bassIso ? (spkBeat ? 120 : 38) : 20;
  micBeat.lpFilter.frequency.value = micBeat.bassIso ? (spkBeat ? 300 : 155) : 4200;
}


// Unified Live Mic Telemetry & Single-Owner Anti-Bentrok Engine (AI / Mic Beat / Tes Mic Indikator)
const micLiveStats = {
  owner: "none", // "none" | "ai" | "beat" | "monitor"
  active: false,
  isPhoneSpeaker: false,
  ctxState: "closed",
  deviceLabel: "-",
  volume: 0,
  bass: 0,
  mid: 0,
  high: 0,
  eqBands: new Float32Array(16),
  clipping: false,
  beatHitUntilMs: 0,
  bpm: 0
};

const EQ16_EDGES_HZ = [
  36, 55, 78, 105, 138, 175,
  280, 420, 620, 900, 1300, 1950, 2900,
  3900, 5200, 6700, 8600
];
const EQ16_CENTERS_HZ = [
  45, 65, 90, 120, 155, 225,
  350, 500, 750, 1100, 1600, 2400, 3400,
  4500, 6000, 7600
];
const EQ16_LABELS = [
  "45", "65", "90", "120", "155", "225",
  "350", "500", "750", "1.1k", "1.6k", "2.4k", "3.4k",
  "4.5k", "6k", "7.6k"
];
const EQ16_PRESETS = {
  flat:    { label: "Flat (0 dB)",        gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  kick:    { label: "Boost Kick / Koplo", gains: [-6, -4, 5, 6, 4, 1, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0] },
  cut50:   { label: "Cut Dengung 50Hz",   gains: [-10, -8, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  speaker: { label: "Speaker HP Punch",   gains: [-6, -4, 0, 5, 6, 6, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0] }
};

function getEq16GainsArray() {
  if (!state.aiDirector) return makeDefaultEq16Gains();
  if (!Array.isArray(state.aiDirector.eq16Gains) || state.aiDirector.eq16Gains.length !== 16) {
    state.aiDirector.eq16Gains = makeDefaultEq16Gains();
  }
  return state.aiDirector.eq16Gains;
}

function buildEq16FilterChain(ctx, inputNode) {
  const gains = getEq16GainsArray();
  const filters = [];
  let prev = inputNode;
  for (let i = 0; i < 16; i++) {
    const f = ctx.createBiquadFilter();
    f.type = "peaking";
    f.frequency.value = EQ16_CENTERS_HZ[i];
    f.Q.value = 2.6;
    f.gain.value = clamp(Number(gains[i]) || 0, -12, 12);
    prev.connect(f);
    prev = f;
    filters.push(f);
  }
  return { filters, tail: prev };
}

function syncFilterChainGains(filters, ctx) {
  if (!Array.isArray(filters) || filters.length !== 16) return;
  const gains = getEq16GainsArray();
  const now = (ctx && typeof ctx.currentTime === "number") ? ctx.currentTime : 0;
  for (let i = 0; i < 16; i++) {
    const g = clamp(Number(gains[i]) || 0, -12, 12);
    try {
      if (ctx && filters[i].gain.setTargetAtTime) filters[i].gain.setTargetAtTime(g, now, 0.015);
      else filters[i].gain.value = g;
    } catch (e) {}
  }
}

function syncAllActiveEq16Filters() {
  try { syncFilterChainGains(appPlayerAudioBridge.eqFilters, appPlayerAudioBridge.ctx); } catch (e) {}
  try { if (typeof aiDir !== "undefined") syncFilterChainGains(aiDir.eqFilters, aiDir.ctx); } catch (e) {}
  try { if (typeof micBeat !== "undefined") syncFilterChainGains(micBeat.eqFilters, micBeat.ctx); } catch (e) {}
  try { if (typeof micMonitor !== "undefined") syncFilterChainGains(micMonitor.eqFilters, micMonitor.ctx); } catch (e) {}
}

function formatEqDb(v) {
  const n = Number(v) || 0;
  if (Math.abs(n) < 0.05) return "0dB";
  return (n > 0 ? "+" : "") + n.toFixed(1) + "dB";
}

function syncEq16ControlsUI() {
  const gains = getEq16GainsArray();
  let activeCount = 0;
  for (let i = 0; i < 16; i++) {
    if (Math.abs(gains[i]) >= 0.1) activeCount++;
  }
  $$(".eq16-band-slider").forEach((inp) => {
    const b = Number(inp.dataset.eqBand);
    if (b >= 0 && b < 16 && document.activeElement !== inp) {
      inp.value = String(gains[b]);
    }
    if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
  });
  $$(".eq16-band-val").forEach((out) => {
    const b = Number(out.dataset.eqBand);
    if (b >= 0 && b < 16) out.textContent = formatEqDb(gains[b]);
  });
  const badgeTxt = activeCount > 0 ? `${activeCount} band aktif` : "Flat 0 dB";
  if ($("#indEq16SummaryBadge")) $("#indEq16SummaryBadge").textContent = badgeTxt;
  if ($("#aiEq16SummaryBadge")) $("#aiEq16SummaryBadge").textContent = badgeTxt;
  if (typeof drawIndikatorEq16 === "function" && activeTab === "indikator") {
    drawIndikatorEq16(activeNowMs || performance.now());
  }
}

function setEq16BandGainRealtime(bandIdx, dbVal, skipPersist = false) {
  const idx = clamp(Math.round(Number(bandIdx)), 0, 15);
  const g = Number(clamp(Number(dbVal) || 0, -12, 12).toFixed(1));
  const gains = getEq16GainsArray();
  gains[idx] = g;
  syncAllActiveEq16Filters();
  syncEq16ControlsUI();
  if (!skipPersist) persist();
  return g;
}

function applyEq16Preset(presetKey, silent = false) {
  const p = EQ16_PRESETS[presetKey];
  if (!p) return;
  state.aiDirector.eq16Gains = p.gains.slice();
  syncAllActiveEq16Filters();
  syncEq16ControlsUI();
  persist();
  if (!silent) showToast(`🎚 Preset EQ 16-Band "${p.label}" diterapkan real-time!`, "ok");
}

function renderEq16ControlsUI() {
  const gains = getEq16GainsArray();
  const buildInto = (hostSel) => {
    const host = $(hostSel);
    if (!host) return;
    host.innerHTML = "";
    for (let i = 0; i < 16; i++) {
      const col = i <= 4 ? "#fb7185" : (i <= 11 ? "#34d399" : "#38bdf8");
      const row = document.createElement("div");
      row.className = "eq16-row";

      const lbl = document.createElement("span");
      lbl.className = "eq16-freq-lbl font-mono";
      lbl.style.color = col;
      lbl.textContent = EQ16_LABELS[i] + "Hz";

      const inp = document.createElement("input");
      inp.type = "range";
      inp.min = "-12";
      inp.max = "12";
      inp.step = "0.5";
      inp.value = String(gains[i]);
      inp.dataset.eqBand = String(i);
      inp.className = "fader eq16-band-slider" + (i > 4 ? " fader-cyan" : "");
      inp.style.height = "18px";
      inp.setAttribute("aria-label", `Gain EQ ${EQ16_LABELS[i]}Hz`);
      inp.oninput = (e) => {
        setEq16BandGainRealtime(i, Number(e.target.value), false);
      };

      const out = document.createElement("output");
      out.dataset.eqBand = String(i);
      out.className = "eq16-band-val font-mono text-right";
      out.textContent = formatEqDb(gains[i]);

      row.append(lbl, inp, out);
      host.appendChild(row);
    }
  };
  buildInto("#indEq16Grid");
  buildInto("#aiEq16Grid");
  syncEq16ControlsUI();
}

function extractEq16Bands(freqBuf, sr, fftSize, outArr) {
  if (!freqBuf || !outArr) return;
  const binHz = (sr || 44100) / (fftSize || 1024);
  const maxIdx = freqBuf.length - 1;
  for (let b = 0; b < 16; b++) {
    const fLo = EQ16_EDGES_HZ[b];
    const fHi = EQ16_EDGES_HZ[b + 1];
    let i0 = clamp(Math.floor(fLo / binHz), 1, maxIdx);
    let i1 = clamp(Math.ceil(fHi / binHz), i0, maxIdx);
    let sum = 0;
    let peak = 0;
    for (let k = i0; k <= i1; k++) {
      const v = freqBuf[k];
      sum += v;
      if (v > peak) peak = v;
    }
    const avg = sum / Math.max(1, i1 - i0 + 1);
    const val = clamp((avg * 0.6 + peak * 0.4) / 255, 0, 1);
    outArr[b] = outArr[b] * 0.35 + val * 0.65;
  }
}

function applyAudioInputGainRealtime(rawVal) {
  const g = Number(clamp(Number(rawVal) || 1.0, 0.3, 3.0).toFixed(2));
  if (state.aiDirector) state.aiDirector.audioGain = g;
  try { if (appPlayerAudioBridge.gainNode) appPlayerAudioBridge.gainNode.gain.value = g; } catch (e) {}
  try { if (typeof aiDir !== "undefined" && aiDir.gainNode) aiDir.gainNode.gain.value = g; } catch (e) {}
  try { if (typeof micBeat !== "undefined" && micBeat.gainNode) micBeat.gainNode.gain.value = g; } catch (e) {}
  try { if (typeof micMonitor !== "undefined" && micMonitor.gainNode) micMonitor.gainNode.gain.value = g; } catch (e) {}
  if ($("#aiAudioGain")) $("#aiAudioGain").value = String(g);
  if ($("#aiAudioGainOut")) $("#aiAudioGainOut").textContent = g.toFixed(1) + "×";
  if ($("#indMicGain")) $("#indMicGain").value = String(g);
  if ($("#indMicGainOut")) $("#indMicGainOut").textContent = g.toFixed(1) + "×";
  return g;
}

const micMonitor = {
  active: false,
  isAppPlayer: false,
  ctx: null,
  stream: null,
  gainNode: null,
  eqFilters: null,
  analyser: null,
  silentGain: null,
  freqBuf: null,
  timeBuf: null
};

function resetMicLiveStatsIfIdle() {
  if (aiDir.active || micBeat.active || micMonitor.active) return;
  micLiveStats.owner = "none";
  micLiveStats.active = false;
  micLiveStats.isPhoneSpeaker = false;
  micLiveStats.ctxState = "closed";
  micLiveStats.deviceLabel = "-";
  micLiveStats.volume = 0;
  micLiveStats.bass = 0;
  micLiveStats.mid = 0;
  micLiveStats.high = 0;
  if (micLiveStats.eqBands) micLiveStats.eqBands.fill(0);
  micLiveStats.clipping = false;
  micLiveStats.bpm = 0;
}

function acquireMicOwner(nextOwner) {
  const switched = [];
  if (nextOwner !== "ai" && aiDir.active) {
    stopAiDirector(true);
    switched.push("AI Auto-Director");
  }
  if (nextOwner !== "beat" && micBeat.active) {
    stopMicBeat(true);
    switched.push("Live Mic Beat");
  }
  if (nextOwner !== "monitor" && micMonitor.active) {
    stopMicMonitor(true);
    switched.push("Tes Mic");
  }
  if (switched.length) {
    pushSystemLog(`Anti-Bentrok Mic: ${switched.join(", ")} dimatikan otomatis.`);
  }
}

// GUARD: Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dibungkam/dibekukan Android WebView.
async function openWebViewMicAudio(deviceId = "") {
  const plugin = getNativeArtNetPlugin();
  if (plugin && typeof plugin.requestMicPermission === "function") {
    try {
      const perm = await plugin.requestMicPermission();
      if (!perm || !perm.granted) {
        throw new Error("Izin mikrofon ditolak di Android.");
      }
    } catch (e) {
      if (e && String(e.message || "").includes("ditolak")) throw e;
    }
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("Mikrofon tidak didukung di WebView/browser ini.");
  }

  // Buat & buka AudioContext segera agar WebView Android tidak menahan status suspended
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error("Web Audio API tidak tersedia.");
  const ctx = new AudioCtx();
  let stream = null;
  try {
    try { if (ctx.state === "suspended") await ctx.resume(); } catch (e) {}

    const isSpecialMode = (deviceId === "__phone_speaker__" || deviceId === "__app_player__");
    const realDevId = isSpecialMode ? "" : deviceId;
    // Matikan total AEC / Noise Suppression / AGC (termasuk flag goog* Chromium) agar suara speaker HP TIDAK diredam Android!
    const rawConstraint = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      googEchoCancellation: false,
      googAutoGainControl: false,
      googNoiseSuppression: false,
      googHighpassFilter: false
    };
    if (realDevId) rawConstraint.deviceId = { ideal: realDevId };

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: rawConstraint });
    } catch (e1) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: Object.assign({ echoCancellation: false, noiseSuppression: false, autoGainControl: false }, realDevId ? { deviceId: { ideal: realDevId } } : {})
        });
      } catch (e2) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    }

    try { if (ctx.state === "suspended") await ctx.resume(); } catch (e) {}
    const rawSrc = ctx.createMediaStreamSource(stream);
    // Rantai Audio Pro: Master Gain (0.3x - 3.0x) -> 16-Band EQ (-12..+12 dB) -> AI / Mic Beat / RTA
    const gainNode = ctx.createGain();
    gainNode.gain.value = clamp(Number((state.aiDirector && state.aiDirector.audioGain) ?? 1.0), 0.3, 3.0);
    rawSrc.connect(gainNode);
    const eqChain = buildEq16FilterChain(ctx, gainNode);
    // Jalur output hening (gain = 0) wajib agar Chromium/WebView Android aktif menarik sampel audio dari mic!
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    silentGain.connect(ctx.destination);

    const track = stream.getAudioTracks && stream.getAudioTracks()[0];
    const devLabel = deviceId === "__phone_speaker__"
      ? "🔊 Speaker HP (Semua Aplikasi · via Mic)"
      : ((track && track.label) ? track.label : "Mikrofon Perangkat");
    return { ctx, stream, rawSrc, src: eqChain.tail, gainNode, eqFilters: eqChain.filters, silentGain, devLabel };
  } catch (err) {
    try { if (stream) stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
    try { ctx.close(); } catch (e) {}
    throw err;
  }
}

function updateSpectrumToMicStats(analyser, freqBuf, timeBuf, ctx, owner, nowMs, bpmVal = 0) {
  if (!analyser || !freqBuf) return { bass: 0, mid: 0, high: 0, vol: 0, clipping: false };
  if (ctx && ctx.state === "suspended") {
    try { ctx.resume(); } catch (e) {}
  }
  analyser.getByteFrequencyData(freqBuf);
  let peakAmp = 0;
  if (timeBuf) {
    analyser.getByteTimeDomainData(timeBuf);
    for (let i = 0; i < timeBuf.length; i += 4) {
      const a = Math.abs(timeBuf[i] - 128) / 128;
      if (a > peakAmp) peakAmp = a;
    }
  }
  const sr = (ctx && ctx.sampleRate) ? ctx.sampleRate : 44100;
  const binHz = sr / analyser.fftSize;
  const phoneSpk = !!(state.aiDirector && state.aiDirector.deviceId === "__phone_speaker__");
  const b1S = Math.max(1, Math.floor((phoneSpk ? 125 : 38) / binHz));
  const b1E = Math.max(b1S + 1, Math.ceil((phoneSpk ? 300 : 155) / binHz));
  const b2S = Math.floor((phoneSpk ? 350 : 300) / binHz);
  const b2E = Math.min(freqBuf.length - 1, Math.ceil(3000 / binHz));
  const b3S = Math.floor(3000 / binHz);
  const b3E = Math.min(freqBuf.length - 1, Math.ceil(8000 / binHz));

  let sB = 0, sM = 0, sH = 0;
  for (let k = b1S; k <= b1E; k++) sB += freqBuf[k];
  for (let k = b2S; k <= b2E; k++) sM += freqBuf[k];
  for (let k = b3S; k <= b3E; k++) sH += freqBuf[k];

  const bass = clamp(sB / ((b1E - b1S + 1) * 255), 0, 1);
  const mid  = clamp(sM / ((b2E - b2S + 1) * 255), 0, 1);
  const high = clamp(sH / ((b3E - b3S + 1) * 255), 0, 1);
  const vol  = clamp(Math.max(peakAmp, bass * 0.55 + mid * 0.30 + high * 0.15), 0, 1);
  const clipping = peakAmp > 0.96;

  micLiveStats.owner = owner;
  micLiveStats.active = true;
  micLiveStats.ctxState = ctx ? ctx.state : "running";
  micLiveStats.volume = vol;
  micLiveStats.bass = bass;
  micLiveStats.mid = mid;
  micLiveStats.high = high;
  extractEq16Bands(freqBuf, sr, analyser.fftSize, micLiveStats.eqBands);
  micLiveStats.clipping = clipping;
  if (bpmVal > 0) micLiveStats.bpm = bpmVal;
  return { bass, mid, high, vol, clipping };
}

let micMonitorStarting = false;
async function toggleMicMonitor() {
  if (micMonitor.active) {
    stopMicMonitor();
    return;
  }
  if (micMonitorStarting) return;
  const devId = (state.aiDirector && state.aiDirector.deviceId) || "";
  const isAppPlayer = (devId === "__app_player__");
  if (isAppPlayer && (!audioEl || !audioEl.src)) {
    showToast("Pilih file lagu MP3/WAV dulu di Bar Lagu atas untuk sumber Player Internal.", "warn");
    return;
  }
  micMonitorStarting = true;
  acquireMicOwner("monitor");
  try {
    let ctx, stream, gainNode, eqFilters, analyser, silentGain, devLabel;
    if (isAppPlayer) {
      const bridge = ensureAppPlayerAudioGraph();
      ctx = bridge.ctx;
      gainNode = bridge.gainNode;
      eqFilters = bridge.eqFilters;
      analyser = bridge.analyser;
      stream = null;
      silentGain = null;
      devLabel = "🎵 Pemutar Lagu Aplikasi (Internal)";
      micMonitor.isAppPlayer = true;
    } else {
      micMonitor.isAppPlayer = false;
      const opened = await openWebViewMicAudio(devId);
      ctx = opened.ctx;
      stream = opened.stream;
      gainNode = opened.gainNode;
      eqFilters = opened.eqFilters;
      silentGain = opened.silentGain;
      devLabel = opened.devLabel;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;
      opened.src.connect(analyser);
      analyser.connect(silentGain);
    }

    micMonitor.ctx = ctx;
    micMonitor.stream = stream;
    micMonitor.gainNode = gainNode;
    micMonitor.eqFilters = eqFilters;
    micMonitor.analyser = analyser;
    micMonitor.silentGain = silentGain;
    micMonitor.freqBuf = new Uint8Array(analyser.frequencyBinCount);
    micMonitor.timeBuf = new Uint8Array(analyser.fftSize);
    micMonitor.active = true;
    micLiveStats.owner = "monitor";
    micLiveStats.active = true;
    micLiveStats.isPhoneSpeaker = (devId === "__phone_speaker__");
    micLiveStats.deviceLabel = devLabel;
    micLiveStats.ctxState = ctx.state;
    pushSystemLog("Tes Mic Indikator AKTIF (" + devLabel + ")");
    syncIndikatorMicButtons();
    showToast("🎙 Tes Mic Indikator AKTIF — pantau bar suara (lampu tidak berubah).", "ok");
  } catch (err) {
    showToast("Gagal membuka mikrofon: " + (err.message || err), "bad");
  } finally {
    micMonitorStarting = false;
  }
}

function stopMicMonitor(silent = false) {
  const wasActive = micMonitor.active;
  const wasAppPlayer = micMonitor.isAppPlayer;
  micMonitor.active = false;
  micMonitor.isAppPlayer = false;
  try { if (micMonitor.stream) micMonitor.stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
  if (!wasAppPlayer) {
    try { if (micMonitor.ctx) micMonitor.ctx.close(); } catch (e) {}
  }
  micMonitor.stream = null; micMonitor.ctx = null; micMonitor.gainNode = null; micMonitor.eqFilters = null; micMonitor.analyser = null; micMonitor.silentGain = null;
  resetMicLiveStatsIfIdle();
  syncIndikatorMicButtons();
  if (wasActive && !silent) pushSystemLog("Tes Mic Indikator dimatikan.");
}

function tickMicMonitor(nowMs) {
  if (!micMonitor.active || !micMonitor.analyser) return;
  const st = updateSpectrumToMicStats(micMonitor.analyser, micMonitor.freqBuf, micMonitor.timeBuf, micMonitor.ctx, "monitor", nowMs, state.bpm);
  if (st.bass > 0.38) micLiveStats.beatHitUntilMs = nowMs + 110;
}

function syncIndikatorMicButtons() {
  const b = $("#btnIndMicTest");
  if (b) {
    b.textContent = micMonitor.active ? "■ Stop Tes Mic" : "🎙 Tes Mic";
    b.setAttribute("aria-pressed", String(micMonitor.active));
  }
}

let micBeatStarting = false;

// Fase 4 v14.0: Sound-to-Light Multi-Band (3-Band Independent) Zero-Allocation Buffers
const _STL_BAND_KEYS = ["bass", "mid", "high"];
const _stlRaw = new Float32Array(3);
const _stlNorm = new Float32Array(3);
const _stlAvg = new Float32Array([0.06, 0.06, 0.05]);
const _stlPeak = new Float32Array([0.25, 0.25, 0.22]);
const _stlEnv = new Float32Array(3);
const _stlLastTrigMs = new Float64Array(3);
const _stlFlashUntilMs = new Float64Array(3);
const _stlHitCount = new Int32Array(3);
const _stlBpmRing = new Float64Array(8);
const _stlBpmSort = new Float64Array(8);
let _stlBpmLen = 0;
let _stlBpmHead = 0;
let _stlMidColIdx = 0;

function resetStlBandTrackers() {
  for (let b = 0; b < 3; b++) {
    _stlRaw[b] = 0;
    _stlNorm[b] = 0;
    _stlAvg[b] = b === 2 ? 0.05 : 0.06;
    _stlPeak[b] = b === 2 ? 0.22 : 0.25;
    _stlEnv[b] = 0;
    _stlLastTrigMs[b] = 0;
    _stlFlashUntilMs[b] = 0;
    _stlHitCount[b] = 0;
  }
  _stlBpmLen = 0;
  _stlBpmHead = 0;
  if (typeof micBeat !== "undefined" && micBeat) micBeat.pumpEverHit = false;
}

function getStlActiveBandsShortSummary() {
  const stl = ensureStlMultiBandState();
  let s = "";
  if (stl.bands.bass && stl.bands.bass.enabled) s += (s ? "·" : "") + "B";
  if (stl.bands.mid && stl.bands.mid.enabled) s += (s ? "·" : "") + "M";
  if (stl.bands.high && stl.bands.high.enabled) s += (s ? "·" : "") + "H";
  return s || "OFF";
}

function executeStlBandAction(bandIdx, action, cueId, nowMs) {
  if (!action) return false;

  const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
  const isSmArmed = typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed;
  // Saat Scene Master ARMED, isolasi aksi yang memutasi panggung staging (tetap izinkan flash/hit/beat/pump tembus Live!)
  if (isSmArmed && ["cue", "cue_pin", "chase", "snap", "col_cycle", "color", "recipe_swap", "par_fx", "pixel_ripple"].includes(action)) {
    return false;
  }

  if (action === "beat_sync") {
    if (typeof onCueExternalBeatHit === "function") onCueExternalBeatHit(nowMs);
    return true;
  }
  if (action === "cue") {
    if (cueSlots.length && typeof advanceCueRunnerStep === "function") advanceCueRunnerStep(nowMs, 0);
    else if (typeof cueGoNext === "function") cueGoNext();
    return true;
  }
  if (action === "cue_pin") {
    if (cueId && typeof startCueButton === "function") {
      if (typeof findCueButtonAnywhere === "function" && findCueButtonAnywhere(cueId)) {
        startCueButton(cueId, "button", 0, 0, nowMs);
        return true;
      }
    }
    return false;
  }
  if (action === "strobe_hit") {
    if (typeof flashHoldUntilMs === "object" && flashHoldUntilMs) {
      flashHoldUntilMs.strobe = Math.max(flashHoldUntilMs.strobe || 0, nowMs + 120);
      if (typeof syncFlashBadge === "function") syncFlashBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    }
    return true;
  }
  if (action === "timed_flash") {
    if (typeof flashHoldUntilMs === "object" && flashHoldUntilMs) {
      flashHoldUntilMs.blinder = Math.max(flashHoldUntilMs.blinder || 0, nowMs + 140);
      if (typeof syncFlashBadge === "function") syncFlashBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    }
    return true;
  }
  if (action === "beam_hit") {
    if (typeof flashHoldUntilMs === "object" && flashHoldUntilMs) {
      flashHoldUntilMs.beamhit = Math.max(flashHoldUntilMs.beamhit || 0, nowMs + 130);
      if (typeof syncFlashBadge === "function") syncFlashBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    }
    return true;
  }
  if (action === "drop_flash") {
    if (typeof liveImpactHoldUntilMs === "object" && liveImpactHoldUntilMs) {
      liveImpactHoldUntilMs.drophit = Math.max(liveImpactHoldUntilMs.drophit || 0, nowMs + 180);
      if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    }
    return true;
  }
  if (action === "chase") {
    micBeat.manualChaseStep++;
    if (!chaseRunning || fxStopping.chase) {
      chaseRunning = true;
      fxStopping.chase = false;
      if (!state.fxMaster || state.fxMaster.softSec <= 0.02) fxSoftEnv.chase = 1;
      if (typeof syncChaseUI === "function") syncChaseUI();
    }
    return true;
  }
  if (action === "snap") {
    const beams = getBeamIndicesSorted();
    if (beams.length) {
      const snapPeriod = (typeof getEffectivePeriodSec === "function") ? getEffectivePeriodSec() : Math.max(0.5, state.pp.period || 4);
      if (typeof nudgeFxPhaseSec === "function") nudgeFxPhaseSec(snapPeriod / 4);
      if (!patTargets || fxStopping.beam) {
        state.pp.type = "snap4";
        patTargets = beams;
        fxStopping.beam = false;
        if (!state.fxMaster || state.fxMaster.softSec <= 0.02) fxSoftEnv.beam = 1;
        if (typeof syncPatternUI === "function") syncPatternUI();
      }
    }
    return true;
  }
  if (action === "col_cycle" || action === "color") {
    // Non-destructive Layer 4 override ONLY (DILARANG panggil applyColPalette() karena memutasi state.fx, pushUndo & stopPlayback!)
    const colPals = (state && state.palettes && Array.isArray(state.palettes.col)) ? state.palettes.col : [];
    const cols = {};
    let labelKey = "S2L";
    if (colPals.length > 0) {
      const pal = colPals[(_stlMidColIdx++) % colPals.length];
      labelKey = "S2L: " + (pal.name || "Pal");
      const rgbw = Array.isArray(pal.rgbw) ? pal.rgbw : [255, 255, 255, 0];
      for (let idx = 0; idx < state.fx.length; idx++) {
        const f = state.fx[idx];
        const prof = getFixtureProfile(f);
        if (prof && (prof.followLookAi === false || prof.isRawDirect)) continue;
        cols[idx] = {
          dmx: (f.type === "beam") ? (Array.isArray(pal.rgbw) ? rgbToNearestBeamWheelDmx(rgbw[0], rgbw[1], rgbw[2], prof) : (pal.col ?? 0)) : undefined,
          rgb: [rgbw[0] ?? 255, rgbw[1] ?? 255, rgbw[2] ?? 255],
          w: rgbw[3] ?? 0
        };
      }
    } else {
      const wheel = DEFAULT_BEAM_WHEEL;
      const nextSlot = wheel[(_stlMidColIdx++) % wheel.length];
      labelKey = "S2L: " + nextSlot.name;
      for (let idx = 0; idx < state.fx.length; idx++) {
        const f = state.fx[idx];
        const prof = getFixtureProfile(f);
        if (prof && (prof.followLookAi === false || prof.isRawDirect)) continue;
        cols[idx] = {
          name: nextSlot.name,
          rgb: [nextSlot.rgb[0], nextSlot.rgb[1], nextSlot.rgb[2]],
          w: nextSlot.name === "Putih" ? 220 : (nextSlot.name === "Warm" ? 180 : 0)
        };
      }
    }
    liveOverride.color = { kind: "mic", key: labelKey, cols };
    if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    return true;
  }
  if (action === "recipe_swap") {
    if (isBlindNow) return false;
    if (typeof swapLiveRecipeColors === "function") {
      swapLiveRecipeColors({ skipUndo: true, skipPersist: true, silent: true });
    }
    return true;
  }
  if (action === "par_fx") {
    if (!parPatActive || fxStopping.par) {
      if (typeof requestFxStart === "function") requestFxStart("par", true);
    } else if (typeof nudgeFxPhaseSec === "function") {
      const per = typeof getParEffectivePeriodSec === "function" ? getParEffectivePeriodSec() : 2;
      nudgeFxPhaseSec(per / 4);
    }
    return true;
  }
  if (action === "pixel_ripple") {
    if (isBlindNow) return false;
    if (!pixelMapRunning || fxStopping.pixelMap) {
      if (typeof requestFxStart === "function") requestFxStart("pixelMap", true);
    } else if (typeof nudgeFxPhaseSec === "function") {
      const per = typeof getPixelMapEffectivePeriodSec === "function" ? getPixelMapEffectivePeriodSec() : 2;
      nudgeFxPhaseSec(per / 4);
    }
    return true;
  }
  if (action === "pump") {
    micBeat.pumpLevel = 1.0;
    micBeat.pumpEverHit = true;
    return true;
  }
  return false;
}

/**
 * ZERO-ALLOCATION 3-Band Sound-to-Light Evaluator dari micLiveStats.eqBands (Float32Array 16-band).
 * Mengembalikan bitmask band yang terpicu: bit0=Bass (1), bit1=Mid (2), bit2=High (4).
 */
function evaluateStlBandsFromEq(eqBands, nowMs, isPhoneSpk = false) {
  if (!eqBands || eqBands.length < 16) return 0;
  const stl = ensureStlMultiBandState();
  syncStlBandRuntimeFlags();

  // Ekstraksi energi 3 band dari 16-band EQ preallocated (0 alokasi!)
  // Bass: 45-155Hz (0..4) atau 90-225Hz (2..5) di speaker HP
  let rawB = isPhoneSpk
    ? (eqBands[2] * 0.25 + eqBands[3] * 0.35 + eqBands[4] * 0.25 + eqBands[5] * 0.15)
    : (eqBands[0] * 0.22 + eqBands[1] * 0.28 + eqBands[2] * 0.26 + eqBands[3] * 0.16 + eqBands[4] * 0.08);
  // Mid: 225Hz-2.4kHz (5..11)
  let rawM = (eqBands[5] + eqBands[6] + eqBands[7] + eqBands[8] + eqBands[9] + eqBands[10] + eqBands[11]) / 7;
  // High: 3.4kHz-7.6kHz (12..15)
  let rawH = (eqBands[12] * 0.22 + eqBands[13] * 0.30 + eqBands[14] * 0.28 + eqBands[15] * 0.20);

  _stlRaw[0] = clamp(rawB, 0, 1);
  _stlRaw[1] = clamp(rawM, 0, 1);
  _stlRaw[2] = clamp(rawH, 0, 1);

  const overallPeak = _stlRaw[0] > _stlRaw[1] ? (_stlRaw[0] > _stlRaw[2] ? _stlRaw[0] : _stlRaw[2]) : (_stlRaw[1] > _stlRaw[2] ? _stlRaw[1] : _stlRaw[2]);
  const isSilent = !!stl.silentHold && overallPeak < 0.035;
  micBeat.isSilent = isSilent;

  // Hormati FREEZE, Blackout, dan BO Hold — meter visual tetap hidup, pemicu otomatis DIBLOKIR total!
  const stageBlocked = !!(
    (typeof fxFrozen !== "undefined" && fxFrozen) ||
    (typeof blackout !== "undefined" && blackout) ||
    (typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold"))
  );
  if (stageBlocked) {
    micBeat.pumpLevel = 0;
  } else {
    micBeat.pumpLevel = Math.max(0, micBeat.pumpLevel - 0.055);
  }

  let triggeredMask = 0;
  for (let b = 0; b < 3; b++) {
    const raw = _stlRaw[b];
    // Adaptive baseline & peak tracker (0 alokasi)
    _stlAvg[b] = _stlAvg[b] * 0.955 + raw * 0.045;
    if (raw > _stlPeak[b]) _stlPeak[b] = _stlPeak[b] * 0.70 + raw * 0.30;
    else _stlPeak[b] = Math.max(b === 2 ? 0.12 : 0.14, _stlPeak[b] * 0.996);

    const norm = stl.autoGain
      ? clamp(raw / Math.max(0.14, _stlPeak[b]), 0, 1)
      : raw;
    _stlNorm[b] = norm;
    // Smoothed meter envelope (attack cepat, decay halus)
    _stlEnv[b] = norm > _stlEnv[b] ? (norm * 0.65 + _stlEnv[b] * 0.35) : (_stlEnv[b] * 0.84 + norm * 0.16);

    if (stageBlocked || isSilent) continue;

    const bKey = _STL_BAND_KEYS[b];
    const bCfg = stl.bands[bKey];
    if (!bCfg || !bCfg.enabled) continue;

    const sens = clamp(Number(bCfg.sens ?? 65), 15, 95);
    const cool = clamp(Number(bCfg.cooldownMs ?? 240), 80, 1500);
    const thresh = 1.0 - (sens / 100) * 0.82;
    const spikeMult = 1.15 + (100 - sens) * 0.007;
    const needSpike = stl.autoGain ? (raw > _stlAvg[b] * spikeMult) : true;

    if (norm >= thresh && needSpike && (nowMs - _stlLastTrigMs[b]) >= cool) {
      const dtPrev = _stlLastTrigMs[b] > 0 ? (nowMs - _stlLastTrigMs[b]) : 0;
      _stlLastTrigMs[b] = nowMs;
      _stlFlashUntilMs[b] = nowMs + 120;
      _stlHitCount[b]++;

      if (b === 0) {
        micBeat.lastTriggerMs = nowMs;
        micBeat.beatFlashUntilMs = nowMs + 120;
        micLiveStats.beatHitUntilMs = nowMs + 125;
        micBeat.hitCount++;

        // Zero-allocation Auto-BPM dari interval Bass (65..185 BPM)
        if (dtPrev >= 320 && dtPrev <= 950) {
          _stlBpmRing[_stlBpmHead] = dtPrev;
          _stlBpmHead = (_stlBpmHead + 1) & 7;
          if (_stlBpmLen < 8) _stlBpmLen++;
          if (_stlBpmLen >= 4) {
            for (let k = 0; k < _stlBpmLen; k++) _stlBpmSort[k] = _stlBpmRing[k];
            // Insertion sort in-place (N <= 8, 0 alokasi!)
            for (let i = 1; i < _stlBpmLen; i++) {
              const v = _stlBpmSort[i];
              let j = i - 1;
              while (j >= 0 && _stlBpmSort[j] > v) {
                _stlBpmSort[j + 1] = _stlBpmSort[j];
                j--;
              }
              _stlBpmSort[j + 1] = v;
            }
            const med = _stlBpmSort[_stlBpmLen >> 1];
            micBeat.estBpm = Math.round(clamp(60000 / med, 65, 185));
            if (stl.autoBpm && Math.abs(state.bpm - micBeat.estBpm) >= 2) {
              state.bpm = micBeat.estBpm;
              if ($("#bpmInput")) $("#bpmInput").value = String(state.bpm);
            }
          }
        }
      }

      const div = [1, 2, 4].includes(Number(bCfg.divider)) ? Number(bCfg.divider) : 1;
      if ((_stlHitCount[b] % div) === 0) {
        if (b === 0 && bCfg.action !== "cue" && bCfg.action !== "beat_sync" && typeof onCueExternalBeatHit === "function") {
          onCueExternalBeatHit(nowMs);
        }
        executeStlBandAction(b, bCfg.action, bCfg.cueId, nowMs);
        triggeredMask |= (1 << b);
      }
    }
  }
  return triggeredMask;
}

function populateStlCueSelectOptions() {
  const selEl = $("#stlBandCueSel");
  if (!selEl) return;
  const stl = ensureStlMultiBandState();
  const activeKey = ["bass", "mid", "high"].includes(stlActiveBandTab) ? stlActiveBandTab : "bass";
  const bCfg = stl.bands[activeKey];
  const prevVal = (bCfg && bCfg.cueId) ? bCfg.cueId : "";
  selEl.innerHTML = "";
  selEl.add(new Option("-- Pilih Tombol Cue --", ""));
  (state.cueBanks || []).forEach((bk) => {
    (bk.buttons || []).forEach((btn) => {
      selEl.add(new Option(`${bk.name}: ${btn.name}`, btn.id));
    });
  });
  selEl.value = prevVal;
}

async function toggleMicBeat() {
  if (micBeat.active) {
    stopMicBeat();
    return;
  }
  if (micBeatStarting) return;
  const devId = (state.aiDirector && state.aiDirector.deviceId) || "";
  if (devId === "__app_player__" && (!audioEl || !audioEl.src)) {
    showToast("Pilih file lagu MP3/WAV dulu di Bar Lagu atas untuk sumber Player Internal.", "warn");
    return;
  }
  micBeatStarting = true;
  acquireMicOwner("beat");
  try {
    let ctx, stream, srcTail, gainNode, eqFilters, silentGain = null, devLabel;
    let isAppPlayer = false;
    let bridge = null;
    if (devId === "__app_player__") {
      bridge = ensureAppPlayerAudioGraph();
      ctx = bridge.ctx;
      srcTail = (bridge.eqFilters && bridge.eqFilters.length) ? bridge.eqFilters[bridge.eqFilters.length - 1] : bridge.gainNode;
      stream = null;
      gainNode = bridge.gainNode;
      eqFilters = bridge.eqFilters;
      devLabel = "🎵 Pemutar Lagu Aplikasi (Internal)";
      isAppPlayer = true;
    } else {
      const opened = await openWebViewMicAudio(devId);
      ctx = opened.ctx;
      stream = opened.stream;
      srcTail = opened.src;
      gainNode = opened.gainNode;
      eqFilters = opened.eqFilters;
      silentGain = opened.silentGain;
      devLabel = opened.devLabel;
    }

    // Filter Bandpass Bass 38-155 Hz untuk mengisolasi hentakan Kick/Sub-Bass dan menolak suara MC!
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    const spkBeat = (devId === "__phone_speaker__");
    hp.frequency.value = micBeat.bassIso ? (spkBeat ? 120 : 38) : 20;
    hp.Q.value = 0.7;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = micBeat.bassIso ? (spkBeat ? 300 : 155) : 4200;
    lp.Q.value = 0.9;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.35;

    srcTail.connect(hp);
    hp.connect(lp);
    lp.connect(analyser);
    if (!isAppPlayer && silentGain) analyser.connect(silentGain);

    let rawAnalyser;
    if (isAppPlayer) {
      rawAnalyser = bridge.analyser;
    } else {
      // Analyser spektrum penuh khusus pemantauan Tab Indikator (tidak memengaruhi filter bass)
      rawAnalyser = ctx.createAnalyser();
      rawAnalyser.fftSize = 1024;
      rawAnalyser.smoothingTimeConstant = 0.25;
      srcTail.connect(rawAnalyser);
      if (silentGain) rawAnalyser.connect(silentGain);
    }

    micBeat.isAppPlayer = isAppPlayer;
    micBeat.appPlayerTapSrc = isAppPlayer ? srcTail : null;
    micBeat.stream = stream;
    micBeat.ctx = ctx;
    micBeat.gainNode = gainNode;
    micBeat.eqFilters = eqFilters;
    micBeat.hpFilter = hp;
    micBeat.lpFilter = lp;
    micBeat.analyser = analyser;
    micBeat.rawAnalyser = rawAnalyser;
    micBeat.rawFreqBuf = rawAnalyser ? new Uint8Array(rawAnalyser.frequencyBinCount) : null;
    micBeat.rawTimeBuf = rawAnalyser ? new Uint8Array(rawAnalyser.fftSize) : null;
    micBeat.buf = new Uint8Array(analyser.frequencyBinCount);
    micBeat.rollingAvg = 0.06;
    micBeat.rollingPeak = 0.25;
    micBeat.hitCount = 0;
    micBeat.beatIntervals = [];
    micBeat.estBpm = 0;
    micBeat.isSilent = false;
    resetStlBandTrackers();
    micBeat.active = true;

    micLiveStats.owner = "beat";
    micLiveStats.active = true;
    micLiveStats.isPhoneSpeaker = (devId === "__phone_speaker__");
    micLiveStats.deviceLabel = devLabel;
    micLiveStats.ctxState = ctx.state;

    pushSystemLog("Sound-to-Light 3-Band AKTIF (" + devLabel + ")");
    syncMicBeatUI();
    showToast("🎙 Sound-to-Light 3-Band AKTIF (" + getStlActiveBandsShortSummary() + ").", "ok");
  } catch (err) {
    showToast("Gagal membuka mikrofon: " + (err.message || err), "bad");
  } finally {
    micBeatStarting = false;
  }
}

function stopMicBeat(silent = false) {
  const wasActive = micBeat.active;
  micBeat.active = false;
  micBeat.pumpLevel = 0;
  micBeat.isSilent = false;
  if (micBeat.isAppPlayer) {
    try { if (micBeat.appPlayerTapSrc && micBeat.hpFilter) micBeat.appPlayerTapSrc.disconnect(micBeat.hpFilter); } catch (e) {}
    try { if (micBeat.hpFilter) micBeat.hpFilter.disconnect(); } catch (e) {}
    try { if (micBeat.lpFilter) micBeat.lpFilter.disconnect(); } catch (e) {}
    try { if (micBeat.analyser) micBeat.analyser.disconnect(); } catch (e) {}
    micBeat.isAppPlayer = false;
    micBeat.appPlayerTapSrc = null;
  } else {
    try { if (micBeat.stream) micBeat.stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
    try { if (micBeat.ctx) micBeat.ctx.close(); } catch (e) {}
  }
  micBeat.stream = null; micBeat.ctx = null; micBeat.gainNode = null; micBeat.eqFilters = null; micBeat.analyser = null; micBeat.rawAnalyser = null; micBeat.hpFilter = null; micBeat.lpFilter = null;
  if (liveOverride && liveOverride.color && liveOverride.color.kind === "mic") {
    liveOverride.color = null;
    if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
  }
  const fill = $("#micMeterFill");
  if (fill) { fill._lastW = "0%"; fill.style.width = "0%"; }
  for (let b = 0; b < 3; b++) {
    const bk = _STL_BAND_KEYS[b];
    const bf = $("#stlMeterFill_" + bk);
    if (bf) { bf._lastW = "0%"; bf.style.width = "0%"; }
    const bd = $("#stlBandDot_" + bk);
    if (bd) bd.classList.remove("is-hit");
  }
  resetStlBandTrackers();
  const dot = $("#micBeatDot");
  if (dot) dot.classList.remove("is-hit");
  resetMicLiveStatsIfIdle();
  syncMicBeatUI();
  if (wasActive && !silent) pushSystemLog("Sound-to-Light 3-Band dimatikan.");
}

function syncMicBeatUI() {
  const stl = ensureStlMultiBandState();
  syncStlBandRuntimeFlags();
  const activeKey = ["bass", "mid", "high"].includes(stlActiveBandTab) ? stlActiveBandTab : "bass";
  const bCfg = stl.bands[activeKey] || stl.bands.bass;

  // Sinkronkan tab pemilih band (Bass / Mid / High) + indikator aktif & garis threshold per meter
  ["bass", "mid", "high"].forEach((k) => {
    const cfg = stl.bands[k];
    const tabBtn = $("#stlBandTab_" + k);
    if (tabBtn) {
      tabBtn.setAttribute("aria-pressed", String(k === activeKey));
      tabBtn.classList.toggle("is-band-on", !!(cfg && cfg.enabled));
    }
    const thPct = Math.round(clamp((1.0 - ((cfg ? cfg.sens : 65) / 100) * 0.82) * 100, 12, 92));
    const thEl = $("#stlThresh_" + k);
    if (thEl) thEl.style.left = thPct + "%";
  });

  if ($("#chkStlBandEnabled")) $("#chkStlBandEnabled").checked = !!bCfg.enabled;
  if ($("#micAction")) $("#micAction").value = bCfg.action || "chase";
  if ($("#micDivider")) $("#micDivider").value = String(bCfg.divider || 1);
  if ($("#micSens")) $("#micSens").value = String(bCfg.sens ?? 65);
  if ($("#micSensOut")) $("#micSensOut").textContent = (bCfg.sens ?? 65) + "%";
  if ($("#micCool")) $("#micCool").value = String(bCfg.cooldownMs ?? 240);
  if ($("#micCoolOut")) $("#micCoolOut").textContent = (bCfg.cooldownMs ?? 240) + "ms";
  if ($("#chkMicBassIso")) $("#chkMicBassIso").checked = !!micBeat.bassIso;
  if ($("#chkMicAutoGain")) $("#chkMicAutoGain").checked = !!stl.autoGain;
  if ($("#chkMicSilentHold")) $("#chkMicSilentHold").checked = !!stl.silentHold;
  if ($("#chkMicAutoBpm")) $("#chkMicAutoBpm").checked = !!stl.autoBpm;

  const cueWrap = $("#stlBandCueWrap");
  if (cueWrap) {
    const showCue = bCfg.action === "cue_pin";
    cueWrap.classList.toggle("hidden", !showCue);
    if (showCue) populateStlCueSelectOptions();
  }

  const threshPct = Math.round(clamp((1.0 - ((bCfg.sens ?? 65) / 100) * 0.82) * 100, 12, 92));
  if ($("#micThreshLine")) $("#micThreshLine").style.left = threshPct + "%";

  const btn = $("#btnMicBeat");
  if (btn) {
    btn.textContent = micBeat.active ? "■ Stop S2L" : "🎙 Aktifkan S2L";
    btn.setAttribute("aria-pressed", String(micBeat.active));
  }
  const st = $("#micBeatStatus");
  if (st) {
    const bandSum = getStlActiveBandsShortSummary();
    st.textContent = micBeat.active
      ? `Aktif (${bandSum}) · ${activeKey.toUpperCase()}: ${String(bCfg.action || "").toUpperCase()}`
      : `3-Band Independen (${bandSum}) · Auto-Gain & Anti-Freeze.`;
  }
  const info = $("#micLiveInfo");
  if (info && !micBeat.active) info.textContent = "Standby";
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  syncCustomBoardActiveStates();
}

function tickMicBeat(nowMs) {
  if (!micBeat.active || !micBeat.analyser || !micBeat.buf) return;
  if (micBeat.lastTickMs && (nowMs - micBeat.lastTickMs) < 15) return;
  micBeat.lastTickMs = nowMs;
  if (micBeat.ctx && micBeat.ctx.state === "suspended") {
    try { micBeat.ctx.resume(); } catch (e) {}
  }
  if (micBeat.rawAnalyser && micBeat.rawFreqBuf) {
    updateSpectrumToMicStats(micBeat.rawAnalyser, micBeat.rawFreqBuf, micBeat.rawTimeBuf, micBeat.ctx, "beat", nowMs, micBeat.estBpm || state.bpm);
  }
  // Evaluasi 3-Band Independen dari micLiveStats.eqBands (0 alokasi!)
  evaluateStlBandsFromEq(micLiveStats.eqBands, nowMs, !!micLiveStats.isPhoneSpeaker);

  const micPaneVisible = (activeTab === "live" && typeof liveAutoTab !== "undefined" && liveAutoTab === "mic");
  if (micPaneVisible) {
    for (let b = 0; b < 3; b++) {
      const bk = _STL_BAND_KEYS[b];
      const bf = $("#stlMeterFill_" + bk);
      if (bf) {
        const wStr = Math.round(_stlEnv[b] * 100) + "%";
        if (bf._lastW !== wStr) { bf._lastW = wStr; bf.style.width = wStr; }
      }
      const bd = $("#stlBandDot_" + bk);
      if (bd) bd.classList.toggle("is-hit", nowMs < _stlFlashUntilMs[b]);
    }
    const activeIdx = stlActiveBandTab === "mid" ? 1 : (stlActiveBandTab === "high" ? 2 : 0);
    const fill = $("#micMeterFill");
    if (fill) {
      const wStr = Math.round(_stlEnv[activeIdx] * 100) + "%";
      if (fill._lastW !== wStr) { fill._lastW = wStr; fill.style.width = wStr; }
    }
    const dot = $("#micBeatDot");
    if (dot) dot.classList.toggle("is-hit", nowMs < _stlFlashUntilMs[activeIdx]);
    if ((nowMs % 180) < 25) {
      const info = $("#micLiveInfo");
      if (info) {
        const stageBlocked = !!(fxFrozen || blackout);
        const txt = stageBlocked
          ? (blackout ? "Tahan: BLACKOUT" : "Tahan: FREEZE")
          : (micBeat.isSilent
            ? "Silent Hold"
            : (micBeat.estBpm ? `~${micBeat.estBpm} BPM` : `B:${Math.round(_stlEnv[0]*100)} M:${Math.round(_stlEnv[1]*100)} H:${Math.round(_stlEnv[2]*100)}`));
        if (info.textContent !== txt) info.textContent = txt;
      }
    }
  }
}


// Music Analyzer -> Auto-Generate Timeline Show (Editable Tipis-Tipis!)
async function analyzeLoadedAudioFile() {
  if (!audioDecodedFile) {
    showToast("Pilih file MP3/WAV dulu.", "warn");
    return;
  }
  if (typeof hasSuperSceneOwnedState === "function" && hasSuperSceneOwnedState() &&
      ((typeof faderBlind !== "undefined" && faderBlind) || (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed))) {
    showToast("Commit/Batalkan Blind atau Scene Master dulu sebelum Auto-Isi Super Scene.", "warn");
    return;
  }
  $("#autoShowStatus").textContent = "Menganalisa beat & energi lagu (2–5 detik)...";
  let ctx = null;
  try {
    const ab = await audioDecodedFile.arrayBuffer();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    const audioBuf = await ctx.decodeAudioData(ab.slice(0));
    const chData = audioBuf.getChannelData(0);
    const sr = audioBuf.sampleRate;
    const dur = audioBuf.duration;
    if (typeof buildSuperSceneWaveformFromPcm === "function") {
      buildSuperSceneWaveformFromPcm(chData, dur, audioDecodedFile.name);
    }

    // 1. Hitung energi RMS per 0.5 detik
    const winSamples = Math.max(1, Math.floor(sr * 0.5));
    const rmsArr = [];
    for (let i = 0; i < chData.length; i += winSamples) {
      let sum = 0;
      const end = Math.min(chData.length, i + winSamples);
      for (let j = i; j < end; j++) sum += chData[j] * chData[j];
      rmsArr.push(Math.sqrt(sum / Math.max(1, end - i)));
    }
    const sorted = rmsArr.slice().sort((a, b) => a - b);
    const p30 = sorted[Math.floor(sorted.length * 0.30)] || 0.05;
    const p72 = sorted[Math.floor(sorted.length * 0.72)] || 0.15;

    // 2. Estimasi BPM sederhana dari puncak energi onset per 0.05 detik (20Hz)
    const hop = Math.max(1, Math.floor(sr * 0.05));
    const env = [];
    for (let i = 0; i < Math.min(chData.length, sr * 45); i += hop) {
      let s = 0;
      const end = Math.min(chData.length, i + hop);
      for (let j = i; j < end; j++) s += Math.abs(chData[j]);
      env.push(s / (end - i));
    }
    let bestLag = 10, bestCorr = -1;
    // BPM 80..160 => period 0.375s..0.75s => lag 7..15 (at 20Hz)
    for (let lag = 7; lag <= 15; lag++) {
      let corr = 0;
      for (let i = 0; i < env.length - lag; i++) corr += env[i] * env[i + lag];
      if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
    }
    const estBpm = Math.round(clamp(60 / (bestLag * 0.05), 70, 175));

    // 3. Kelompokkan ke blok 8–16 detik berdasarkan tingkat energi (Intro / Tenang / Build / Drop / Outro)
    const blockSec = Math.max(8, Math.round((60 / estBpm) * 16));
    const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
    const segments = [];
    let prevMood = "";
    for (let t = 0; t < dur - 2; t += blockSec) {
      const i0 = Math.floor(t * 2);
      const i1 = Math.min(rmsArr.length, Math.floor((t + blockSec) * 2));
      let avg = 0;
      for (let k = i0; k < i1; k++) avg += rmsArr[k];
      avg /= Math.max(1, i1 - i0);

      let mood = "mid", label = "Mid / Verse", pat = "ballyhoo", colIdx = 3, chase = false, strobe = false, spd = 1;
      if (t === 0) {
        mood = "intro"; label = "Intro"; pat = "skysearch"; colIdx = 8; chase = false; strobe = false; spd = 0.5;
      } else if (t >= dur - blockSec * 1.2) {
        mood = "outro"; label = "Outro"; pat = "tiltwave"; colIdx = 7; chase = false; strobe = false; spd = 0.5;
      } else if (avg >= p72) {
        mood = "drop"; label = "Drop / Reff"; pat = (segments.length % 2 === 0) ? "flyout" : "dropslam";
        colIdx = (segments.length % 2 === 0) ? 0 : 1; chase = true; strobe = false; spd = 1;
      } else if (avg <= p30) {
        mood = "break"; label = "Break / Tenang"; pat = "fansweep"; colIdx = 9; chase = false; strobe = false; spd = 0.5;
      } else if (prevMood === "break" || prevMood === "intro") {
        mood = "build"; label = "Build-Up"; pat = "helix"; colIdx = 5; chase = true; strobe = false; spd = 1;
      }
      prevMood = mood;
      segments.push({
        tSec: Number(t.toFixed(1)),
        label,
        pat,
        col: (wheel[colIdx % wheel.length] || wheel[0]).dmx,
        chase,
        strobe,
        speed: spd
      });
    }

    state.autoShow = { trackName: audioDecodedFile.name, bpm: estBpm, segments };
    state.bpm = estBpm;
    syncMasterBarUI();
    if (typeof populateSuperSceneFromAudioAnalysis === "function") {
      if (!populateSuperSceneFromAudioAnalysis(estBpm, segments, audioDecodedFile.name, dur)) return;
    } else {
      renderAutoShowTimeline();
      persist(true);
    }
    if ($("#btnPlayAutoShow")) $("#btnPlayAutoShow").disabled = false;
    if ($("#btnAudioSyncShow")) $("#btnAudioSyncShow").disabled = false;
    if ($("#autoShowStatus")) $("#autoShowStatus").textContent = `✓ Auto-Isi Super Scene: ~${estBpm} BPM · ${segments.length} segmen terstruktur!`;
    showToast(`✨ Super Scene diisi otomatis (${estBpm} BPM, ${segments.length} segmen)!`, "ok");
  } catch (err) {
    if ($("#autoShowStatus")) $("#autoShowStatus").textContent = "Gagal analisa audio: " + (err.message || err);
    showToast("Gagal analisa file audio.", "bad");
  } finally {
    if (ctx) { try { ctx.close(); } catch (e) {} }
  }
}

function renderAutoShowTimeline() {
  if (typeof syncSuperSceneUI === "function") {
    syncSuperSceneUI(true);
    return;
  }
  const ul = $("#autoShowList");
  if (!ul) return;
  ul.innerHTML = "";
  const segs = (state.autoShow && Array.isArray(state.autoShow.segments)) ? state.autoShow.segments : [];
  if (!segs.length) {
    ul.innerHTML = '<li class="text-xs t-mute italic py-2">Belum ada segmen Auto-Show. Pilih MP3/WAV lalu tekan Analisa, atau klik + Segmen.</li>';
    return;
  }
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
  segs.sort((a, b) => a.tSec - b.tSec);

  segs.forEach((seg, idx) => {
    const li = document.createElement("li");
    li.className = "cue-item space-y-1.5" + (autoShowPlaying && autoShowActiveSegIdx === idx ? " is-playing" : "");

    const r1 = document.createElement("div");
    r1.className = "flex flex-wrap items-center gap-1.5";

    const tInp = document.createElement("input");
    tInp.type = "number"; tInp.min = "0"; tInp.step = "0.5"; tInp.value = String(seg.tSec);
    tInp.className = "inp inp-sm w-16 font-mono text-center";
    tInp.title = "Detik mulai";
    tInp.onchange = (e) => { if (guardLiveLocked("Edit Segmen Auto-Show")) { renderAutoShowTimeline(); return; } seg.tSec = Math.max(0, Number(e.target.value) || 0); persist(); renderAutoShowTimeline(); };

    const lblInp = document.createElement("input");
    lblInp.type = "text"; lblInp.value = seg.label || ("Segmen " + (idx + 1));
    lblInp.className = "inp inp-sm flex-1 min-w-[90px] font-semibold";
    lblInp.onchange = (e) => { if (guardLiveLocked("Edit Segmen Auto-Show")) { renderAutoShowTimeline(); return; } seg.label = e.target.value.slice(0, 28); persist(); };

    const btnDel = document.createElement("button");
    btnDel.className = "btn btn-xs btn-danger no-pin";
    btnDel.textContent = "×";
    btnDel.onclick = () => { if (guardLiveLocked("Hapus Segmen Auto-Show")) return; segs.splice(idx, 1); persist(); renderAutoShowTimeline(); };

    r1.append(tInp, lblInp, btnDel);

    const r2 = document.createElement("div");
    r2.className = "flex flex-wrap items-center gap-1.5 text-[11px]";

    const patSel = document.createElement("select");
    patSel.className = "inp inp-sm flex-1 min-w-[110px]";
    patSel.add(new Option("Diam (Tanpa FX)", "none"));
    Object.entries(PATTERNS_DEF).forEach(([k, v]) => patSel.add(new Option(v[0], k)));
    patSel.value = seg.pat || "ballyhoo";
    patSel.onchange = (e) => { if (guardLiveLocked("Edit Segmen Auto-Show")) { renderAutoShowTimeline(); return; } seg.pat = e.target.value; persist(); };

    const colSel = document.createElement("select");
    colSel.className = "inp inp-sm w-24";
    wheel.forEach((w) => colSel.add(new Option(w.name, String(w.dmx))));
    colSel.value = String(seg.col ?? 0);
    colSel.onchange = (e) => { if (guardLiveLocked("Edit Segmen Auto-Show")) { renderAutoShowTimeline(); return; } seg.col = Number(e.target.value); persist(); };

    const spdSel = document.createElement("select");
    spdSel.className = "inp inp-sm w-16 font-mono";
    [[0.5, "½×"], [1, "1×"], [2, "2×"]].forEach(([v, t]) => spdSel.add(new Option(t, String(v))));
    spdSel.value = String(seg.speed || 1);
    spdSel.onchange = (e) => { if (guardLiveLocked("Edit Segmen Auto-Show")) { renderAutoShowTimeline(); return; } seg.speed = Number(e.target.value); persist(); };

    const mkChk = (txt, checked, cb) => {
      const l = document.createElement("label");
      l.className = "inline-flex items-center gap-1 cursor-pointer select-none";
      const c = document.createElement("input");
      c.type = "checkbox"; c.checked = !!checked; c.className = "accent-amber-400";
      c.onchange = (e) => { if (guardLiveLocked("Edit Segmen Auto-Show")) { renderAutoShowTimeline(); return; } cb(e.target.checked); persist(); };
      l.append(c, document.createTextNode(txt));
      return l;
    };

    r2.append(
      patSel, colSel, spdSel,
      mkChk("Chase", seg.chase, (v) => { seg.chase = v; }),
      mkChk("Strobe", seg.strobe, (v) => { seg.strobe = v; })
    );

    li.append(r1, r2);
    ul.appendChild(li);
  });
}

function applyAutoShowSegment(seg) {
  const beams = getBeamIndicesSorted();
  if (typeof setMasterSpeedMul === "function") setMasterSpeedMul(seg.speed || 1);
  else { fxSpeedMul = seg.speed || 1; syncSpeedMulUI(); }
  if (seg.pat && seg.pat !== "none" && PATTERNS_DEF[seg.pat] && beams.length) {
    state.pp.type = seg.pat;
    state.pp.mirror = true;
    state.pp.wings = 2;
    patTargets = beams;
    fxStopping.beam = false;
    if (!state.fxMaster || state.fxMaster.softSec <= 0.02) fxSoftEnv.beam = 1;
  } else {
    patTargets = null;
  }
  const refSlot = resolveBeamWheelSlot(seg.col ?? 0);
  state.fx.forEach((f) => {
    const prof = getFixtureProfile(f);
    if (prof && prof.followLookAi === false) return;
    if (f.type === "beam") {
      f.dim = 240;
      f.col = mapColorNameToFixtureDmx(refSlot.name, prof, seg.col ?? 0);
      f.strobe = seg.strobe ? 120 : 0;
    } else if (f.type === "par") {
      f.dim = 225;
      f.r = refSlot.rgb[0]; f.g = refSlot.rgb[1]; f.b = refSlot.rgb[2];
      f.w = refSlot.name === "Putih" ? 200 : (refSlot.name === "Warm" ? 150 : 0);
      f.strobe = seg.strobe ? 110 : 0;
    } else if (f.type === "strobe") {
      f.macro = 0;
      f.dim = seg.strobe || seg.chase ? 210 : 0;
      f.r = refSlot.rgb[0]; f.g = refSlot.rgb[1]; f.b = refSlot.rgb[2]; f.w = 0;
      f.strobe = seg.strobe ? 150 : 0;
    }
  });
  state.chase.target = state.fx.some((f) => f.type !== "beam") ? "all" : "beam";
  chaseRunning = !!seg.chase;
  if (chaseRunning) {
    fxStopping.chase = false;
    if (!state.fxMaster || state.fxMaster.softSec <= 0.02) fxSoftEnv.chase = 1;
  }
  syncPatternUI();
  syncChaseUI();
  syncFadersAndRig();
  syncLiveQuickButtons();
}

function tickAutoShowPlayback() {
  if (!autoShowPlaying || !audioEl || audioEl.paused) return;
  const segs = state.autoShow.segments || [];
  if (!segs.length) return;
  const t = audioEl.currentTime;
  let activeIdx = -1;
  for (let i = 0; i < segs.length; i++) {
    if (t >= segs[i].tSec) activeIdx = i;
  }
  if (activeIdx >= 0 && activeIdx !== autoShowActiveSegIdx) {
    autoShowActiveSegIdx = activeIdx;
    applyAutoShowSegment(segs[activeIdx]);
    renderAutoShowTimeline();
  }
}

