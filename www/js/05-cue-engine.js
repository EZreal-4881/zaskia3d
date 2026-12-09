"use strict";
/* ============================================================================
   Zaskia3D — 05-cue-engine.js: Cue Banks, Synthesized Cue Runner, GO/Beat/Timer, MIB, Timecode & Smooth Trans
   ============================================================================ */

/* ============================================================================
   8. SYNTHESIZED CUE ENGINE (BANKS + TOMBOL CUE MANDIRI + GO/BEAT/MIB) & TRANSITIONS
   ============================================================================ */
function getActiveCueBank() {
  if (!Array.isArray(state.cueBanks) || !state.cueBanks.length) {
    state.cueBanks = [{ id: "bank_main", name: "Bank 1 · Utama", buttons: [] }];
  }
  let bk = state.cueBanks.find((b) => b.id === state.activeCueBankId);
  if (!bk) {
    bk = state.cueBanks[0];
    state.activeCueBankId = bk.id;
  }
  return bk;
}

function findCueButtonAnywhere(btnId) {
  for (let b = 0; b < state.cueBanks.length; b++) {
    const bk = state.cueBanks[b];
    const idx = bk.buttons.findIndex((x) => x.id === btnId);
    if (idx >= 0) return { bank: bk, btn: bk.buttons[idx], idx };
  }
  return null;
}

function cloneSnapStateArr(srcArr) {
  return state.fx.map((f, i) => {
    const s = (srcArr && srcArr[i]) ? srcArr[i] : makeFixtureState(f);
    return Object.assign({}, makeFixtureState(f), s);
  });
}

function captureCurrentLiveForCueFrom() {
  if (cueRunner && cueRunner.curOutput) return cloneSnapStateArr(cueRunner.curOutput);
  return snapAll(false);
}

function stopPlayback(updateStatusMsg = true) {
  if (play) play = null;
  if (cueRunner) {
    cueRunner = null;
    if ($("#btnPlayAll")) {
      $("#btnPlayAll").textContent = "▶ Putar Bank";
      $("#btnPlayAll").setAttribute("aria-pressed", "false");
    }
    if ($("#btnCuePause")) {
      $("#btnCuePause").textContent = "⏸ Jeda";
      $("#btnCuePause").setAttribute("aria-pressed", "false");
    }
    if ($("#cueProgressBar")) $("#cueProgressBar").style.width = "0%";
    if ($("#cueProgressPct")) $("#cueProgressPct").textContent = "";
    if (updateStatusMsg && $("#cueStatus")) $("#cueStatus").textContent = "Cue dihentikan (kembali ke fader dasar).";
    syncCueRunnerBadges();
    renderCueList();
    syncCustomBoardActiveStates();
  }
}

function syncCueRunnerBadges() {
  const b = $("#cueBtnBadge");
  if (b) {
    const active = !!(cueRunner && cueRunner.curBtn);
    b.classList.toggle("hidden", !active);
    if (active) b.textContent = "CUE: " + cueRunner.curBtn.name.slice(0, 14);
  }
}

function startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null) {
  const found = findCueButtonAnywhere(btnId);
  if (!found || !found.btn.steps || !found.btn.steps.length) {
    stopPlayback();
    return;
  }
  const { bank, btn, idx } = found;
  const baseNow = Number.isFinite(refNowMs) ? refNowMs : (activeNowMs || performance.now());
  const fromSnap = captureCurrentLiveForCueFrom();
  lastCueIdx = idx;

  // Jika Look Instan sedang aktif saat operator sengaja menekan Cue baru, lepaskan Look agar Cue langsung terlihat
  if (liveOverride.look) {
    liveOverride.look = null;
    syncLiveOverrideUI();
  }

  cueRunner = {
    mode,
    bankId: bank.id,
    btnId: btn.id,
    btnIdx: mode === "bank" ? bankBtnIdx : idx,
    curBtn: btn,
    stepIdx: 0,
    stepT0Ms: baseNow - clamp(carryMs, 0, 50),
    paused: false,
    pauseStartMs: 0,
    pausedByLook: false,
    lookPauseMs: 0,
    beatAccum: 0,
    lastBeatTickMs: baseNow,
    fromSnap,
    curOutput: cloneSnapStateArr(fromSnap),
    progress: 0,
    waitGo: false
  };

  if ($("#btnPlayAll")) {
    const isBank = mode === "bank";
    $("#btnPlayAll").textContent = isBank ? "■ Stop Bank" : "▶ Putar Bank";
    $("#btnPlayAll").setAttribute("aria-pressed", String(isBank));
  }
  if ($("#btnCuePause")) {
    $("#btnCuePause").textContent = "⏸ Jeda";
    $("#btnCuePause").setAttribute("aria-pressed", "false");
  }
  syncCueRunnerBadges();
  renderCueList();
  syncCustomBoardActiveStates();
}

function toggleCueButton(btnId) {
  if (!(cueRunner && cueRunner.btnId === btnId)) notifyAiOperatorOverride("cuebtn:" + btnId);
  if (cueRunner && cueRunner.btnId === btnId) {
    stopPlayback(true);
    return;
  }
  startCueButton(btnId, "button");
}

function startCueBank(startIdx = 0) {
  const bk = getActiveCueBank();
  if (!bk.buttons.length) {
    showToast("Belum ada Tombol Cue di bank ini.", "warn");
    return;
  }
  const idx = clamp(startIdx, 0, bk.buttons.length - 1);
  startCueButton(bk.buttons[idx].id, "bank", idx);
}

// Kompatibilitas pemanggil lama (misal AudioSyncCue)
function startCue(index) {
  startCueBank(index || 0);
}

function advanceCueRunnerStep(nowMs, carryMs = 0) {
  if (!cueRunner || !cueRunner.curBtn) return;
  const btn = cueRunner.curBtn;
  const steps = btn.steps || [];
  const nextStep = cueRunner.stepIdx + 1;

  if (nextStep < steps.length) {
    cueRunner.fromSnap = cloneSnapStateArr(cueRunner.curOutput);
    cueRunner.stepIdx = nextStep;
    cueRunner.stepT0Ms = nowMs - clamp(carryMs, 0, 50);
    cueRunner.waitGo = false;
    cueRunner.beatAccum = 0;
    cueRunner.lastBeatTickMs = nowMs;
    renderCueList();
    return;
  }

  // Akhir dari semua step pada tombol ini
  if (cueRunner.mode === "button") {
    if (btn.loop && steps.length > 1) {
      cueRunner.fromSnap = cloneSnapStateArr(cueRunner.curOutput);
      cueRunner.stepIdx = 0;
      cueRunner.stepT0Ms = nowMs - clamp(carryMs, 0, 50);
      cueRunner.waitGo = false;
      cueRunner.beatAccum = 0;
      cueRunner.lastBeatTickMs = nowMs;
      return;
    }
    if (steps.length === 1) {
      // Tombol 1-step tetap menyala (latch) sampai diklik ke-2 kali untuk OFF (non-destruktif)
      cueRunner.waitGo = true;
      return;
    }
    // Multi-step dengan Loop OFF -> selesai 1x lalu mati otomatis kembali ke kondisi sebelumnya
    const doneName = btn.name;
    stopPlayback(false);
    if ($("#cueStatus")) $("#cueStatus").textContent = `Selesai (1×): ${doneName}`;
    return;
  }

  // Mode Bank Sequence: pindah ke tombol berikutnya di Bank
  const bk = state.cueBanks.find((b) => b.id === cueRunner.bankId) || getActiveCueBank();
  const nextBtnIdx = cueRunner.btnIdx + 1;
  if (nextBtnIdx < bk.buttons.length) {
    startCueButton(bk.buttons[nextBtnIdx].id, "bank", nextBtnIdx, carryMs, nowMs);
  } else if ($("#chkLoop") && $("#chkLoop").checked && bk.buttons.length > 0) {
    startCueButton(bk.buttons[0].id, "bank", 0, carryMs, nowMs);
  } else {
    stopPlayback(false);
    if ($("#cueStatus")) $("#cueStatus").textContent = "Semua tombol di Bank selesai diputar.";
  }
}

function cueGoNext() {
  const nowMs = activeNowMs || performance.now();
  const bk = getActiveCueBank();
  if (!bk.buttons.length) {
    showToast("Belum ada Tombol Cue di bank ini.", "warn");
    return;
  }
  if (!cueRunner) {
    const startIdx = (lastCueIdx >= 0 && lastCueIdx + 1 < bk.buttons.length) ? (lastCueIdx + 1) : 0;
    startCueButton(bk.buttons[startIdx].id, "bank", startIdx, 0, nowMs);
    return;
  }
  if (cueRunner.paused) toggleCuePause();
  const btn = cueRunner.curBtn;
  if (btn && btn.steps.length > 1 && cueRunner.stepIdx + 1 < btn.steps.length) {
    advanceCueRunnerStep(nowMs, 0);
    return;
  }
  if (cueRunner.mode === "button" && btn && btn.loop && btn.steps.length > 1) {
    advanceCueRunnerStep(nowMs, 0);
    return;
  }
  const nextIdx = (cueRunner.btnIdx + 1) % bk.buttons.length;
  startCueButton(bk.buttons[nextIdx].id, cueRunner.mode === "bank" ? "bank" : "button", nextIdx, 0, nowMs);
}

function cueGoBack() {
  const nowMs = activeNowMs || performance.now();
  const bk = getActiveCueBank();
  if (!bk.buttons.length) return;
  if (!cueRunner) {
    const prevIdx = lastCueIdx > 0 ? lastCueIdx - 1 : bk.buttons.length - 1;
    startCueButton(bk.buttons[prevIdx].id, "button", prevIdx, 0, nowMs);
    return;
  }
  if (cueRunner.stepIdx > 0) {
    cueRunner.fromSnap = cloneSnapStateArr(cueRunner.curOutput);
    cueRunner.stepIdx -= 1;
    cueRunner.stepT0Ms = nowMs;
    cueRunner.waitGo = false;
    renderCueList();
    return;
  }
  const prevIdx = cueRunner.btnIdx <= 0 ? bk.buttons.length - 1 : cueRunner.btnIdx - 1;
  startCueButton(bk.buttons[prevIdx].id, cueRunner.mode, prevIdx, 0, nowMs);
}

function toggleCuePause() {
  if (!cueRunner) return;
  const nowMs = activeNowMs || performance.now();
  if (!cueRunner.paused) {
    cueRunner.paused = true;
    cueRunner.pauseStartMs = nowMs;
  } else {
    const dt = Math.max(0, nowMs - cueRunner.pauseStartMs);
    cueRunner.stepT0Ms += dt;
    cueRunner.lastBeatTickMs += dt;
    cueRunner.paused = false;
  }
  if ($("#btnCuePause")) {
    $("#btnCuePause").textContent = cueRunner.paused ? "▶ Lanjut" : "⏸ Jeda";
    $("#btnCuePause").setAttribute("aria-pressed", String(cueRunner.paused));
  }
  syncCustomBoardActiveStates();
}

function onCueExternalBeatHit(nowMs) {
  if (!cueRunner || cueRunner.paused || cueRunner.pausedByLook || !cueRunner.curBtn) return;
  const btn = cueRunner.curBtn;
  if (btn.trigger !== "beat") return;
  cueRunner.beatAccum = (cueRunner.beatAccum || 0) + 1;
  if (cueRunner.beatAccum >= (btn.beats || 2)) {
    cueRunner.beatAccum = 0;
    advanceCueRunnerStep(nowMs, 0);
  }
}

function tickPlayback(nowMs) {
  if (!cueRunner || !cueRunner.curBtn) return;
  if (cueRunner.paused || cueRunner.pausedByLook) return;

  const btn = cueRunner.curBtn;
  const step = btn.steps[cueRunner.stepIdx];
  if (!step) { stopPlayback(false); return; }

  const rawDurMs = btn.curve === "snap" ? 0 : Math.max(0, step.time) * 1000;
  const elapsed = Math.max(0, nowMs - cueRunner.stepT0Ms);
  const p = rawDurMs > 0 ? clamp(elapsed / rawDurMs, 0, 1) : 1;
  const ease = btn.curve === "linear" ? p : (btn.curve === "snap" ? 1 : (p * p * (3 - 2 * p)));
  const snapAt = Number.isFinite(Number(btn.snapAt)) ? Number(btn.snapAt) : 0.5;
  const snapped = snapAt <= 0 ? true : (snapAt >= 1 ? p >= 1 : p >= snapAt);

  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const a = cueRunner.fromSnap[i] || makeFixtureState(f);
    const b = step.state[i] || a;
    const out = cueRunner.curOutput[i] || (cueRunner.curOutput[i] = makeFixtureState(f));

    // Move-In-Black (MIB): jika mulai gelap & target terang, gerak Pan/Tilt saat masih gelap (0..60%), buka Dimmer di 60..100%
    const useMib = !!(btn.mib && f.type === "beam" && a.dim <= 3 && b.dim > 3 && rawDurMs > 80);
    const ptEase = useMib ? clamp(p / 0.6, 0, 1) : ease;
    const dimEase = useMib ? clamp((p - 0.6) / 0.4, 0, 1) : ease;

    out.dim = a.dim + (b.dim - a.dim) * dimEase;
    out.strobe = snapped ? (b.strobe ?? 0) : (a.strobe ?? 0);

    if (f.type === "beam") {
      out.pan   = a.pan  + (b.pan  - a.pan)  * ptEase;
      out.tilt  = a.tilt + (b.tilt - a.tilt) * ptEase;
      out.zoom  = a.zoom + ((b.zoom ?? a.zoom) - a.zoom) * ease;
      out.focus = (a.focus ?? 128) + ((b.focus ?? 128) - (a.focus ?? 128)) * ease;
      out.gobo    = snapped ? (b.gobo ?? 0) : (a.gobo ?? 0);
      out.prism   = snapped ? (b.prism ?? 0) : (a.prism ?? 0);
      out.prot    = snapped ? (b.prot ?? 0) : (a.prot ?? 0);
      out.prism2  = snapped ? (b.prism2 ?? 0) : (a.prism2 ?? 0);
      out.fx      = snapped ? (b.fx ?? 0) : (a.fx ?? 0);
      out.ringDim = (a.ringDim ?? 0) + ((b.ringDim ?? 0) - (a.ringDim ?? 0)) * ease;
      out.ringCol = snapped ? (b.ringCol ?? 0) : (a.ringCol ?? 0);
      out.ringFx  = snapped ? (b.ringFx ?? 0) : (a.ringFx ?? 0);
      const profF = getFixtureProfile(f);
      if ((profF && profF.useColorWheel) || a.col <= 15 || b.col <= 15) {
        out.col = snapped ? b.col : a.col;
      } else {
        out.col = (a.col + (((b.col - a.col + 384) % 256) - 128) * ease + 256) % 256;
      }
    } else {
      out.r = a.r + ((b.r ?? 255) - a.r) * ease;
      out.g = a.g + ((b.g ?? 255) - a.g) * ease;
      out.b = a.b + ((b.b ?? 255) - a.b) * ease;
      out.w = a.w + ((b.w ?? 0) - a.w) * ease;
    }
  }

  cueRunner.progress = p;
  if (nowMs - lastUiTick >= 100 || p >= 1) {
    lastUiTick = nowMs;
    const pct = Math.round(p * 100);
    const stepTag = btn.steps.length > 1 ? ` [${cueRunner.stepIdx + 1}/${btn.steps.length}]` : "";
    const trigTag = btn.trigger === "go" && p >= 1 ? " · Tunggu GO" : (btn.trigger === "beat" ? ` · ${btn.beats}B` : "");
    if ($("#cueStatus")) $("#cueStatus").textContent = `▶ ${btn.name}${stepTag}${trigTag}`;
    if ($("#cueProgressPct")) $("#cueProgressPct").textContent = pct + "%";
    if ($("#cueProgressBar")) $("#cueProgressBar").style.width = pct + "%";
    const cardProg = document.querySelector(`.cue-pad-card[data-cuebtn-id="${btn.id}"] .cue-pad-prog`);
    if (cardProg) cardProg.style.width = pct + "%";
  }

  // Trigger advance rules
  if (btn.trigger === "go") {
    if (p >= 1) cueRunner.waitGo = true;
    return;
  }

  if (btn.trigger === "beat") {
    // Jika Live Mic Beat aktif, beat dipicu langsung oleh hentakan bass di onCueExternalBeatHit()
    if (!micBeat.active) {
      const beatMs = (60000 / clamp(state.bpm, 40, 240)) / Math.max(0.25, fxSpeedMul);
      const targetMs = beatMs * (btn.beats || 2);
      if (nowMs - cueRunner.lastBeatTickMs >= targetMs) {
        const carry = (nowMs - cueRunner.lastBeatTickMs) - targetMs;
        advanceCueRunnerStep(nowMs, carry);
      }
    }
    return;
  }

  // Timer trigger
  const holdMs = Math.max(0, step.hold ?? 0.3) * 1000;
  if (elapsed >= rawDurMs + holdMs) {
    const carryMs = elapsed - (rawDurMs + holdMs);
    if (btn.steps.length === 1 && cueRunner.mode === "button") {
      // Single-step button remains latched until user clicks it again to turn OFF
      return;
    }
    advanceCueRunnerStep(nowMs, carryMs);
  }
}

function tickCueTimecode() {
  if (!audioEl || audioEl.paused || autoShowPlaying) return;
  const cur = audioEl.currentTime;
  if (cur < lastTimecodeSec) lastTimecodeSec = cur;
  const bk = getActiveCueBank();
  for (let i = 0; i < bk.buttons.length; i++) {
    const b = bk.buttons[i];
    if (b.timecodeSec !== null && b.timecodeSec > lastTimecodeSec && b.timecodeSec <= cur) {
      startCueButton(b.id, "button", i);
    }
  }
  lastTimecodeSec = cur;
}

/**
 * Transisi halus (Smooth 0.8s / 1.8s) atau instan (Snap 0s) untuk Palette & Look Instan
 */
function transitionFixturesTo(targetsMap) {
  const durMs = Math.round((state.transFadeSec || 0) * 1000);
  if (durMs <= 20) {
    smoothTrans = null;
    targetsMap.forEach((vals, idx) => {
      const f = state.fx[idx];
      if (!f) return;
      Object.assign(f, vals);
    });
    syncFadersAndRig();
    markDmxDirty();
    persist();
    return;
  }
  const fromMap = new Map();
  targetsMap.forEach((vals, idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const fromObj = {};
    Object.keys(vals).forEach((k) => { fromObj[k] = f[k] ?? 0; });
    fromMap.set(idx, fromObj);
  });
  smoothTrans = { t0: activeNowMs || performance.now(), durMs, fromMap, toMap: targetsMap };
}

function tickSmoothTransition(nowMs) {
  if (!smoothTrans) return;
  const p = clamp((nowMs - smoothTrans.t0) / Math.max(1, smoothTrans.durMs), 0, 1);
  const ease = p * p * (3 - 2 * p);
  smoothTrans.toMap.forEach((toObj, idx) => {
    const f = state.fx[idx];
    const fromObj = smoothTrans.fromMap.get(idx);
    if (!f || !fromObj) return;
    Object.keys(toObj).forEach((k) => {
      if (k === "pan" || k === "tilt" || k === "dim" || k === "r" || k === "g" || k === "b" || k === "w" || k === "zoom" || k === "focus") {
        f[k] = fromObj[k] + (toObj[k] - fromObj[k]) * ease;
      } else if (p >= 0.45) {
        f[k] = toObj[k];
      }
    });
  });
  if (p >= 1) {
    smoothTrans = null;
    syncFadersAndRig();
    markDmxDirty();
    persist();
  }
}

