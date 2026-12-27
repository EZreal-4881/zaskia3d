"use strict";
/* ============================================================================
   Zaskia3D — 05-cue-engine.js (v7.5.0 Final Build Tab Cue)
   - Multi-Slot Parallel Cue Engine (Beam / Par LED / Strobe dapat hidup bersamaan!)
   - Target Lampu per Cue + Mode Toggle vs Flash (Tekan-Tahan) + Smooth Release
   - Full Par/Strobe Channel Playback (dim, r, g, b, w, strobe, macro, speed, aux1)
   - Template Bank 1-Klik, Ekspor/Impor File Cue (.json · Append Non-Destruktif)
   - Panduan Input Manual ke Mixer Fisik (Step-by-Step · SCAN Page A/B · Delta · 3D Preview · .txt)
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

function isCueBtnRunning(btnId) {
  return cueSlots.some((s) => s && s.btnId === btnId);
}

function getCueSlotByBtnId(btnId) {
  return cueSlots.find((s) => s && s.btnId === btnId) || null;
}

function syncPrimaryCueRunnerRef() {
  cueRunner = cueSlots.length ? cueSlots[cueSlots.length - 1] : null;
}

function cloneSnapStateArr(srcArr) {
  return state.fx.map((f, i) => {
    const s = (srcArr && srcArr[i]) ? srcArr[i] : makeFixtureState(f);
    return Object.assign({}, makeFixtureState(f), s, {
      rawCh: Array.isArray(s.rawCh) ? s.rawCh.slice(0, 32) : (Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : undefined)
    });
  });
}

function isCueSlotMibEnabled(btn) {
  const cfg = (state && state.mibCfg) || makeDefaultMibCfg();
  return !!(cfg.enabled && btn && (cfg.scope === "all" || !!btn.mib));
}

function shouldClearLookForTargets(targetIndices, isFlash) {
  if (isFlash || !liveOverride.look) return false;
  if (liveOverride.look === "park") {
    return Array.isArray(targetIndices) && targetIndices.some((i) => state.fx[i] && state.fx[i].type === "beam");
  }
  return true;
}

function captureCurrentLiveForCueFrom(targetSet = null) {
  const fxTime = getFxTimeSec(activeNowSec);
  return state.fx.map((f, i) => {
    if ((!targetSet || targetSet.has(i)) && typeof computeEffectiveFixtureOutput === "function") {
      const eff = computeEffectiveFixtureOutput(i, f, fxTime, true, false, true);
      return Object.assign({}, makeFixtureState(f), eff, {
        reset: 0,
        lamp: 0,
        rawCh: Array.isArray(eff.rawCh) ? eff.rawCh.slice(0, 32) : (Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : undefined)
      });
    }
    const sl = findActiveCueSlotForFixture(i);
    if (sl && sl.curOutput && sl.curOutput[i]) {
      const cs = sl.curOutput[i];
      return Object.assign({}, makeFixtureState(f), cs, {
        reset: 0,
        lamp: 0,
        rawCh: Array.isArray(cs.rawCh) ? cs.rawCh.slice(0, 32) : (Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : undefined)
      });
    }
    return makeFixtureState(f);
  });
}

function prepareCueSlotStepMib(sl, isCueEntry = false) {
  if (!sl) return;
  sl.mibGateMs = 0;
  sl.mibGateActive = false;
  sl.mibPlan = {};
  sl.mibDarkMask = {};
  sl.mibPtEase = {};
  if (sl.isFlash || !sl.curBtn || !isCueSlotMibEnabled(sl.curBtn)) return;

  const cfg = (state && state.mibCfg) || makeDefaultMibCfg();
  const btn = sl.curBtn;
  const step = btn.steps && btn.steps[sl.stepIdx];
  const mk = btn.mask || { pos: true, col: true, dim: true, gobo: true, fx: true };
  if (!step || !mk.dim) return;

  const padMs = clamp(Math.round(cfg.shutterPadMs || 180), 100, 350);
  for (let k = 0; k < sl.targetIndices.length; k++) {
    const i = sl.targetIndices[k];
    const f = state.fx[i];
    if (!f || f.type !== "beam") continue;
    const a = (sl.fromSnap && sl.fromSnap[i]) || makeFixtureState(f);
    const b = (step.state && step.state[i]) || a;
    const wasDark = isCueEntry ? !!(sl.wasDarkByFx && sl.wasDarkByFx[i]) : ((a.dim ?? 0) <= 3);
    const targetDim = b.dim ?? 0;
    if (targetDim <= 3) continue;

    const hasDynPat = !!(mk.fx && btn.dynamicFx && btn.dynamicFx.patActive && btn.dynamicFx.pp);
    const dPan = mk.pos ? Math.abs((b.pan ?? a.pan) - a.pan) : 0;
    const dTilt = mk.pos ? Math.abs((b.tilt ?? a.tilt) - a.tilt) : 0;
    let maxDeltaPt = Math.max(dPan, dTilt);
    if (hasDynPat) {
      const pp = btn.dynamicFx.pp;
      maxDeltaPt += Math.max(pp.panSize ?? pp.size ?? 0, pp.tiltSize ?? pp.size ?? 0) * 0.6;
    }

    let opticsChanged = false;
    if (cfg.includeOptics) {
      if (mk.col && Math.abs((b.col ?? a.col) - a.col) > 1) opticsChanged = true;
      if (!opticsChanged && mk.gobo) {
        if (
          Math.abs((b.gobo ?? 0) - (a.gobo ?? 0)) > 1 ||
          Math.abs((b.prism ?? 0) - (a.prism ?? 0)) > 1 ||
          Math.abs((b.prot ?? 0) - (a.prot ?? 0)) > 1 ||
          Math.abs((b.prism2 ?? 0) - (a.prism2 ?? 0)) > 1 ||
          Math.abs((b.zoom ?? a.zoom) - (a.zoom ?? 0)) > 2 ||
          Math.abs((b.focus ?? (a.focus ?? 128)) - (a.focus ?? 128)) > 2 ||
          Math.abs((b.fx ?? 0) - (a.fx ?? 0)) > 1
        ) {
          opticsChanged = true;
        }
      }
    }

    let kind = null;
    if (wasDark) {
      if (maxDeltaPt > 2 || opticsChanged) kind = "mib_in";
    } else if (isCueEntry && cfg.mode === "autodark" && maxDeltaPt > 8) {
      kind = "autodark";
    }

    if (kind) {
      let moveMs;
      if (maxDeltaPt <= 2) {
        moveMs = 200;
      } else if (cfg.timeMode === "fixed") {
        moveMs = Math.max(200, Math.round((cfg.fixedSec || 1.2) * 1000));
      } else {
        moveMs = clamp(Math.round(450 + maxDeltaPt * 6.5), 550, 1800);
      }
      const preCloseMs = kind === "autodark" ? padMs : 0;
      const settleMs = kind === "autodark" ? Math.round(padMs * 0.7) : padMs;
      sl.mibPlan[i] = { kind, preCloseMs, moveMs, settleMs };
      sl.mibGateMs = Math.max(sl.mibGateMs, preCloseMs + moveMs + settleMs);
    }
  }

  if (sl.mibGateMs > 0) {
    sl.mibGateActive = true;
    Object.keys(sl.mibPlan).forEach((kIdx) => {
      sl.mibDarkMask[kIdx] = true;
      sl.mibPtEase[kIdx] = 0;
    });
  }
}

function rearmCueSlotMibFromPark(sl, nowMs, parkSnap) {
  if (!sl || !sl.curBtn) return;
  sl.fromSnap = cloneSnapStateArr(parkSnap);
  sl.curOutput = cloneSnapStateArr(parkSnap);
  sl.stepT0Ms = nowMs;
  sl.lastTickMs = nowMs;
  sl.stepScaledElapsedMs = 0;
  sl.beatScaledElapsedMs = 0;
  sl.lastBeatTickMs = nowMs;
  sl.waitGo = false;
  sl.uiDoneAtOne = false;
  sl.pausedByLook = false;
  sl.wasDarkByFx = {};
  if (Array.isArray(sl.targetIndices)) {
    sl.targetIndices.forEach((i) => {
      sl.wasDarkByFx[i] = !!(parkSnap && parkSnap[i] && (parkSnap[i].dim ?? 0) <= 3);
    });
  }
  prepareCueSlotStepMib(sl, true);
}

function queueSmoothReleaseForSlot(slot) {
  if (!slot || !slot.curOutput) return;
  const durMs = Math.round((state.buskFadeSec || 0) * 1000);
  if (durMs <= 20) return;
  const fxTime = getFxTimeSec(activeNowSec);
  const fromByFx = {};
  slot.targetIndices.forEach((i) => {
    const f = state.fx[i];
    if (f && typeof computeEffectiveFixtureOutput === "function") {
      fromByFx[i] = Object.assign({}, makeFixtureState(f), computeEffectiveFixtureOutput(i, f, fxTime, true));
    } else if (slot.curOutput[i]) {
      fromByFx[i] = Object.assign({}, slot.curOutput[i]);
    }
  });
  cueReleaseTransitions.push({
    t0Ms: activeNowMs || performance.now(),
    durMs,
    fromByFx
  });
  if (cueReleaseTransitions.length > 8) cueReleaseTransitions.shift();
}

function syncCueRunnerBadges() {
  const b = $("#cueBtnBadge");
  if (b) {
    const cnt = cueSlots.length;
    b.classList.toggle("hidden", cnt === 0);
    if (cnt === 1 && cueSlots[0].curBtn) {
      b.textContent = "CUE: " + cueSlots[0].curBtn.name.slice(0, 14);
    } else if (cnt > 1) {
      b.textContent = `CUE (${cnt} AKTIF)`;
    }
  }
  const hasBankMode = cueSlots.some((s) => s.mode === "bank");
  if ($("#btnPlayAll")) {
    $("#btnPlayAll").setAttribute("aria-pressed", String(hasBankMode));
  }
  const anyPaused = cueSlots.some((s) => s.paused);
  if ($("#btnCuePause")) {
    $("#btnCuePause").textContent = anyPaused ? "▶ Lanjut" : "⏸ Jeda";
    $("#btnCuePause").setAttribute("aria-pressed", String(anyPaused));
  }
}

function stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true) {
  const idx = cueSlots.findIndex((s) => s.btnId === btnId);
  if (idx < 0) return;
  const targetSlot = cueSlots[idx];
  if (useSmoothRelease && !targetSlot.isFlash) queueSmoothReleaseForSlot(targetSlot);
  const removed = cueSlots.splice(idx, 1)[0];
  syncPrimaryCueRunnerRef();
  syncCueRunnerBadges();
  if (!cueSlots.length) {
    if ($("#cueProgressBar")) $("#cueProgressBar").style.width = "0%";
    if ($("#cueProgressPct")) $("#cueProgressPct").textContent = "";
    if (updateStatusMsg && $("#cueStatus")) $("#cueStatus").textContent = `Cue "${removed.curBtn.name}" dimatikan.`;
  } else if (updateStatusMsg && $("#cueStatus")) {
    $("#cueStatus").textContent = `▶ Aktif (${cueSlots.length}): ${cueSlots.map((s) => s.curBtn.name).join(" + ")}`;
  }
  syncCueListRunningStates();
  syncCustomBoardActiveStates();
}

function stopPlayback(updateStatusMsg = true, useSmoothRelease = true) {
  if (play) play = null;
  if (cueSlots.length) {
    if (useSmoothRelease) {
      cueSlots.forEach((sl) => queueSmoothReleaseForSlot(sl));
    } else {
      cueReleaseTransitions = [];
    }
    cueSlots = [];
    syncPrimaryCueRunnerRef();
    syncCueRunnerBadges();
    if ($("#cueProgressBar")) $("#cueProgressBar").style.width = "0%";
    if ($("#cueProgressPct")) $("#cueProgressPct").textContent = "";
    if (updateStatusMsg && $("#cueStatus")) $("#cueStatus").textContent = "Semua Cue dihentikan (kembali ke fader dasar).";
    syncCueListRunningStates();
    syncCustomBoardActiveStates();
  }
}

function startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlash = false) {
  const found = findCueButtonAnywhere(btnId);
  if (!found || !found.btn.steps || !found.btn.steps.length) {
    return;
  }
  const { bank, btn, idx } = found;
  const baseNow = Number.isFinite(refNowMs) ? refNowMs : (activeNowMs || performance.now());
  const targetIndices = resolveCueTargetIndices(btn.target || "all");
  const targetSet = new Set(targetIndices);
  if (!targetIndices.length) {
    showToast(`Tidak ada lampu yang cocok untuk target "${getCueTargetShortLabel(btn.target)}".`, "warn");
    return false;
  }

  if (typeof editStepPreviewKey !== "undefined" && editStepPreviewKey) {
    clearEditStepPreview();
    if (activeTab === "cue" && cueViewEditMode && typeof renderCueList === "function") renderCueList();
  }

  const fromSnap = captureCurrentLiveForCueFrom(targetSet);
  const wasDarkByFx = {};
  targetIndices.forEach((i) => {
    const f = state.fx[i];
    if (!f) return;
    const lookBlocks = !!(liveOverride.look && !(liveOverride.look === "park" && f.type !== "beam"));
    let hasActiveCueLit = false;
    if (!lookBlocks) {
      for (let sIdx = 0; sIdx < cueSlots.length; sIdx++) {
        const ex = cueSlots[sIdx];
        if (!ex || ex.paused || ex.pausedByLook) continue;
        if (ex.targetSet && !ex.targetSet.has(i)) continue;
        if (ex.curOutput && ex.curOutput[i] && (ex.curOutput[i].dim ?? 0) > 3) {
          hasActiveCueLit = true;
          break;
        }
      }
    }
    wasDarkByFx[i] = !hasActiveCueLit && ((fromSnap[i] ? (fromSnap[i].dim ?? 0) : 0) <= 3);
  });
  lastCueIdx = idx;

  // Lepaskan Look Instan secara terpusat (aman dari beku & double-pause!)
  if (typeof clearLiveLookOverride === "function" && shouldClearLookForTargets(targetIndices, isFlash)) clearLiveLookOverride(false, true, true);

  // Bersihkan sisa smooth-release untuk unit target agar tidak bertabrakan
  if (cueReleaseTransitions.length) {
    cueReleaseTransitions.forEach((rel) => {
      if (rel && rel.fromByFx) targetIndices.forEach((fi) => { delete rel.fromByFx[fi]; });
    });
  }

  // Jika mode Flash (Tekan-Tahan): tumpuk di atas slot aktif tanpa mematikan Toggle Cue di bawahnya!
  // Jika mode normal/Toggle: hentikan HANYA slot lama yang target lampunya bertabrakan (atau sesama bank runner).
  cueSlots = cueSlots.filter((sl) => {
    if (sl.btnId === btn.id) return false;
    if (isFlash) return true;
    if (mode === "bank" && sl.mode === "bank") return false;
    if (sl.isFlash) return true;
    for (let k = 0; k < targetIndices.length; k++) {
      if (sl.targetSet && sl.targetSet.has(targetIndices[k])) return false;
    }
    return true;
  });

  const newSlot = {
    mode,
    isFlash: !!isFlash,
    bankId: bank.id,
    btnId: btn.id,
    btnIdx: mode === "bank" ? bankBtnIdx : idx,
    curBtn: btn,
    targetIndices,
    targetSet,
    stepIdx: 0,
    stepT0Ms: baseNow - clamp(carryMs, 0, 50),
    lastTickMs: baseNow,
    stepScaledElapsedMs: clamp(carryMs, 0, 50),
    beatScaledElapsedMs: clamp(carryMs, 0, 50),
    fxOriginSec: getFxTimeSec(Number.isFinite(refNowMs) ? (refNowMs * 0.001) : (performance.now() * 0.001)),
    fxOriginByType: {
      beam: getFxTimeSecForType(Number.isFinite(refNowMs) ? (refNowMs * 0.001) : (performance.now() * 0.001), "beam"),
      par: getFxTimeSecForType(Number.isFinite(refNowMs) ? (refNowMs * 0.001) : (performance.now() * 0.001), "par"),
      strobe: getFxTimeSecForType(Number.isFinite(refNowMs) ? (refNowMs * 0.001) : (performance.now() * 0.001), "strobe")
    },
    paused: false,
    pauseStartMs: 0,
    pausedByLook: false,
    lookPauseMs: 0,
    beatAccum: 0,
    lastBeatTickMs: baseNow,
    fromSnap,
    curOutput: cloneSnapStateArr(fromSnap),
    progress: 0,
    uiDoneAtOne: false,
    waitGo: false,
    wasDarkByFx,
    mibGateMs: 0,
    mibGateActive: false,
    mibPlan: {},
    mibDarkMask: {},
    mibPtEase: {}
  };
  prepareCueSlotStepMib(newSlot, true);

  // Pastikan slot Flash selalu berada di lapisan paling atas saat multi-touch
  if (newSlot.isFlash) {
    cueSlots.push(newSlot);
  } else {
    const firstFlashIdx = cueSlots.findIndex((s) => s && s.isFlash);
    if (firstFlashIdx >= 0) cueSlots.splice(firstFlashIdx, 0, newSlot);
    else cueSlots.push(newSlot);
  }
  syncPrimaryCueRunnerRef();
  syncCueRunnerBadges();
  syncCueListRunningStates();
  syncCustomBoardActiveStates();
  return true;
}

function toggleCueButton(btnId) {
  if (!isCueBtnRunning(btnId)) notifyAiOperatorOverride("cuebtn:" + btnId);
  if (isCueBtnRunning(btnId)) {
    stopCueSlotByBtnId(btnId, true, true);
    return;
  }
  startCueButton(btnId, "button");
}

function findNextPlayableBankBtnIdx(bk, startFromIdx, allowWrap = false) {
  if (!bk || !Array.isArray(bk.buttons) || !bk.buttons.length) return -1;
  const n = bk.buttons.length;
  for (let i = Math.max(0, startFromIdx); i < n; i++) {
    const b = bk.buttons[i];
    if (b && b.steps && b.steps.length && resolveCueTargetIndices(b.target || "all").length > 0) return i;
  }
  if (allowWrap) {
    for (let i = 0; i < Math.min(startFromIdx, n); i++) {
      const b = bk.buttons[i];
      if (b && b.steps && b.steps.length && resolveCueTargetIndices(b.target || "all").length > 0) return i;
    }
  }
  return -1;
}

function findPrevPlayableBankBtnIdx(bk, startFromIdx, allowWrap = true) {
  if (!bk || !Array.isArray(bk.buttons) || !bk.buttons.length) return -1;
  const n = bk.buttons.length;
  for (let i = Math.min(n - 1, startFromIdx); i >= 0; i--) {
    const b = bk.buttons[i];
    if (b && b.steps && b.steps.length && resolveCueTargetIndices(b.target || "all").length > 0) return i;
  }
  if (allowWrap) {
    for (let i = n - 1; i > Math.max(-1, startFromIdx); i--) {
      const b = bk.buttons[i];
      if (b && b.steps && b.steps.length && resolveCueTargetIndices(b.target || "all").length > 0) return i;
    }
  }
  return -1;
}

function startCueBank(startIdx = 0) {
  const bk = getActiveCueBank();
  if (!bk.buttons.length) {
    showToast("Belum ada Tombol Cue di bank ini.", "warn");
    return;
  }
  const idx = clamp(startIdx, 0, bk.buttons.length - 1);
  const playableIdx = findNextPlayableBankBtnIdx(bk, idx, true);
  if (playableIdx < 0) {
    showToast("Tidak ada Tombol Cue di bank ini yang cocok dengan lampu di Rig saat ini.", "warn");
    return;
  }
  startCueButton(bk.buttons[playableIdx].id, "bank", playableIdx);
}

// Kompatibilitas pemanggil lama (misal AudioSyncCue)
function startCue(index) {
  startCueBank(index || 0);
}

function advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false) {
  if (!slot || !slot.curBtn) return;
  const btn = slot.curBtn;
  const steps = btn.steps || [];
  const nextStep = slot.stepIdx + 1;

  if (nextStep < steps.length) {
    slot.fromSnap = cloneSnapStateArr(slot.curOutput);
    slot.stepIdx = nextStep;
    slot.stepT0Ms = nowMs - clamp(carryMs, 0, 50);
    slot.lastTickMs = nowMs;
    slot.stepScaledElapsedMs = clamp(carryMs, 0, 50);
    slot.beatScaledElapsedMs = clamp(carryMs, 0, 50);
    slot.waitGo = false;
    slot.uiDoneAtOne = false;
    slot.beatAccum = 0;
    slot.lastBeatTickMs = nowMs;
    prepareCueSlotStepMib(slot, !!forceEntryMib);
    syncCueListRunningStates();
    return;
  }

  if (slot.mode === "button") {
    if (btn.loop && steps.length > 1) {
      slot.fromSnap = cloneSnapStateArr(slot.curOutput);
      slot.stepIdx = 0;
      slot.stepT0Ms = nowMs - clamp(carryMs, 0, 50);
      slot.lastTickMs = nowMs;
      slot.stepScaledElapsedMs = clamp(carryMs, 0, 50);
      slot.beatScaledElapsedMs = clamp(carryMs, 0, 50);
      slot.waitGo = false;
      slot.uiDoneAtOne = false;
      slot.beatAccum = 0;
      slot.lastBeatTickMs = nowMs;
      prepareCueSlotStepMib(slot, !!forceEntryMib);
      return;
    }
    if (steps.length === 1) {
      slot.waitGo = true;
      return;
    }
    const doneName = btn.name;
    stopCueSlotByBtnId(btn.id, true, false);
    if ($("#cueStatus")) $("#cueStatus").textContent = `Selesai (1×): ${doneName}`;
    return;
  }

  // Mode Bank Sequence (resolusi indeks terkini by btnId + otomatis lewati target kosong!)
  const bk = state.cueBanks.find((b) => b.id === slot.bankId) || getActiveCueBank();
  const curLiveIdx = bk.buttons.findIndex((b) => b.id === slot.btnId);
  const nextSearchIdx = (curLiveIdx >= 0 ? curLiveIdx : slot.btnIdx) + 1;
  const loopOn = !!($("#chkLoop") && $("#chkLoop").checked);
  const nextPlayIdx = findNextPlayableBankBtnIdx(bk, nextSearchIdx, loopOn);
  if (nextPlayIdx >= 0) {
    startCueButton(bk.buttons[nextPlayIdx].id, "bank", nextPlayIdx, carryMs, nowMs);
  } else {
    stopCueSlotByBtnId(btn.id, true, false);
    if ($("#cueStatus")) $("#cueStatus").textContent = "Semua tombol di Bank selesai diputar.";
  }
}

// Kompatibilitas untuk Live Mic Beat (memajukan semua slot aktif)
function advanceCueRunnerStep(nowMs, carryMs = 0) {
  const snapshot = cueSlots.slice();
  snapshot.forEach((sl) => advanceCueSlotStep(sl, nowMs, carryMs));
}

function pickPreferredCueSlotForGo(bk) {
  if (!cueSlots.length) return null;
  // Prioritas 1: slot bertipe Manual GO yang sedang menunggu GO (terutama di bank aktif)
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    const s = cueSlots[i];
    if (s && !s.isFlash && s.curBtn && s.curBtn.trigger === "go" && s.bankId === bk.id) return s;
  }
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    const s = cueSlots[i];
    if (s && !s.isFlash && s.curBtn && s.curBtn.trigger === "go") return s;
  }
  // Prioritas 2: slot dari bank aktif
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    const s = cueSlots[i];
    if (s && !s.isFlash && s.bankId === bk.id) return s;
  }
  // Fallback: slot non-flash terbaru
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    if (cueSlots[i] && !cueSlots[i].isFlash) return cueSlots[i];
  }
  return cueRunner;
}

function cueGoNext() {
  const nowMs = activeNowMs || performance.now();
  const bk = getActiveCueBank();
  if (!bk.buttons.length) {
    showToast("Belum ada Tombol Cue di bank ini.", "warn");
    return;
  }
  const sl = pickPreferredCueSlotForGo(bk);
  if (!sl) {
    const startIdx = (lastCueIdx >= 0 && lastCueIdx + 1 < bk.buttons.length) ? (lastCueIdx + 1) : 0;
    const playableIdx = findNextPlayableBankBtnIdx(bk, startIdx, true);
    if (playableIdx < 0) {
      showToast("Tidak ada Tombol Cue yang cocok dengan lampu di Rig saat ini.", "warn");
      return;
    }
    startCueButton(bk.buttons[playableIdx].id, "bank", playableIdx, 0, nowMs);
    return;
  }
  const btn = sl.curBtn;
  const willStepInternal = !!((btn && btn.steps.length > 1 && sl.stepIdx + 1 < btn.steps.length) || (sl.mode === "button" && btn && btn.loop && btn.steps.length > 1));
  if (willStepInternal) {
    const willClearLook = typeof clearLiveLookOverride === "function" && shouldClearLookForTargets(sl.targetIndices, false);
    const releasingPark = willClearLook && liveOverride.look === "park";
    const parkSnap = releasingPark ? captureCurrentLiveForCueFrom(sl.targetSet) : null;
    if (willClearLook) clearLiveLookOverride(false, true, true);
    if (sl.paused) toggleCuePause();
    if (releasingPark && parkSnap) {
      sl.curOutput = cloneSnapStateArr(parkSnap);
      sl.wasDarkByFx = {};
      sl.targetIndices.forEach((i) => {
        sl.wasDarkByFx[i] = !!(parkSnap[i] && (parkSnap[i].dim ?? 0) <= 3);
      });
      advanceCueSlotStep(sl, nowMs, 0, true);
    } else {
      advanceCueSlotStep(sl, nowMs, 0);
    }
    return;
  }
  if (sl.paused) toggleCuePause();
  const slotBk = state.cueBanks.find((b) => b.id === sl.bankId) || bk;
  if (!slotBk.buttons.length) return;
  const curIdx = slotBk.buttons.findIndex((x) => x.id === sl.btnId);
  const searchFrom = ((curIdx >= 0 ? curIdx : sl.btnIdx) + 1) % slotBk.buttons.length;
  const nextIdx = findNextPlayableBankBtnIdx(slotBk, searchFrom, true);
  if (nextIdx < 0) {
    showToast("Tidak ada Tombol Cue yang cocok dengan lampu di Rig saat ini.", "warn");
    return;
  }
  startCueButton(slotBk.buttons[nextIdx].id, sl.mode === "bank" ? "bank" : "button", nextIdx, 0, nowMs);
}

function cueGoBack() {
  const nowMs = activeNowMs || performance.now();
  const bk = getActiveCueBank();
  if (!bk.buttons.length) return;
  const sl = pickPreferredCueSlotForGo(bk);
  if (!sl) {
    const startIdx = lastCueIdx > 0 ? Math.min(lastCueIdx - 1, bk.buttons.length - 1) : bk.buttons.length - 1;
    const prevIdx = findPrevPlayableBankBtnIdx(bk, startIdx, true);
    if (prevIdx < 0) {
      showToast("Tidak ada Tombol Cue yang cocok dengan lampu di Rig saat ini.", "warn");
      return;
    }
    startCueButton(bk.buttons[prevIdx].id, "button", prevIdx, 0, nowMs);
    return;
  }
  if (sl.stepIdx > 0) {
    const willClearLook = typeof clearLiveLookOverride === "function" && shouldClearLookForTargets(sl.targetIndices, false);
    const releasingPark = willClearLook && liveOverride.look === "park";
    const parkSnap = releasingPark ? captureCurrentLiveForCueFrom(sl.targetSet) : null;
    if (willClearLook) clearLiveLookOverride(false, true, true);
    if (sl.paused) toggleCuePause();
    if (releasingPark && parkSnap) {
      sl.fromSnap = cloneSnapStateArr(parkSnap);
      sl.curOutput = cloneSnapStateArr(parkSnap);
      sl.wasDarkByFx = {};
      sl.targetIndices.forEach((i) => {
        sl.wasDarkByFx[i] = !!(parkSnap[i] && (parkSnap[i].dim ?? 0) <= 3);
      });
    } else {
      sl.fromSnap = cloneSnapStateArr(sl.curOutput);
    }
    sl.stepIdx -= 1;
    sl.stepT0Ms = nowMs;
    sl.lastTickMs = nowMs;
    sl.stepScaledElapsedMs = 0;
    sl.beatScaledElapsedMs = 0;
    sl.waitGo = false;
    sl.uiDoneAtOne = false;
    sl.beatAccum = 0;
    sl.lastBeatTickMs = nowMs;
    prepareCueSlotStepMib(sl, !!releasingPark);
    syncCueListRunningStates();
    return;
  }
  if (sl.paused) toggleCuePause();
  const slotBk = state.cueBanks.find((b) => b.id === sl.bankId) || bk;
  if (!slotBk.buttons.length) return;
  const curIdx = slotBk.buttons.findIndex((x) => x.id === sl.btnId);
  const safeCur = curIdx >= 0 ? curIdx : 0;
  const searchFrom = safeCur <= 0 ? slotBk.buttons.length - 1 : safeCur - 1;
  const prevIdx = findPrevPlayableBankBtnIdx(slotBk, searchFrom, true);
  if (prevIdx < 0) {
    showToast("Tidak ada Tombol Cue yang cocok dengan lampu di Rig saat ini.", "warn");
    return;
  }
  startCueButton(slotBk.buttons[prevIdx].id, sl.mode, prevIdx, 0, nowMs);
}

function toggleCuePause() {
  if (!cueSlots.length) return;
  const nowMs = activeNowMs || performance.now();
  const wantPause = !cueSlots.some((s) => s.paused);
  cueSlots.forEach((sl) => {
    if (wantPause && !sl.paused) {
      sl.paused = true;
      sl.pauseStartMs = nowMs;
    } else if (!wantPause && sl.paused) {
      const dt = Math.max(0, nowMs - sl.pauseStartMs);
      sl.stepT0Ms += dt;
      sl.lastBeatTickMs += dt;
      sl.lastTickMs = nowMs;
      sl.paused = false;
    }
  });
  syncCueRunnerBadges();
  syncCustomBoardActiveStates();
}

function onCueExternalBeatHit(nowMs) {
  if (!cueSlots.length) return;
  cueSlots.slice().forEach((sl) => {
    if (!sl || sl.paused || sl.pausedByLook || sl.mibGateActive || !sl.curBtn) return;
    if (sl.curBtn.trigger !== "beat") return;
    if (sl.curBtn.steps.length === 1 && sl.mode === "button") return;
    sl.beatAccum = (sl.beatAccum || 0) + 1;
    if (sl.beatAccum >= (sl.curBtn.beats || 2)) {
      sl.beatAccum = 0;
      advanceCueSlotStep(sl, nowMs, 0);
    }
  });
}

function tickSingleCueSlot(sl, nowMs) {
  if (!sl || !sl.curBtn) return;
  if (sl.paused || sl.pausedByLook) {
    sl.lastTickMs = nowMs;
    return;
  }
  const btn = sl.curBtn;
  const step = btn.steps[sl.stepIdx];
  if (!step) { stopCueSlotByBtnId(btn.id, false, false); return; }

  const rawDtMs = (sl.lastTickMs && sl.lastTickMs > 0) ? clamp(nowMs - sl.lastTickMs, 0, 120) : 0;
  sl.lastTickMs = nowMs;
  const slotSpeed = typeof getMasterSpeedForTargetIndices === "function" ? getMasterSpeedForTargetIndices(sl.targetIndices) : 1;

  const rawDurMs = btn.curve === "snap" ? 0 : Math.max(0, step.time) * 1000;
  const holdMs = Math.max(0, step.hold ?? 0.3) * 1000;
  const totalStepMs = ((btn.steps.length > 1 || sl.mode === "bank") && (rawDurMs + holdMs) < 80) ? 80 : (rawDurMs + holdMs);
  const beatCycleMs = (60000 / clamp(state.bpm, 40, 240)) * (btn.beats || 2);
  const crossBudgetMs = btn.trigger === "beat"
    ? beatCycleMs
    : (btn.trigger === "go" ? Math.max(rawDurMs, 1500) : (totalStepMs > 0 ? totalStepMs : 1000));

  const mibCfg = (state && state.mibCfg) || makeDefaultMibCfg();
  const mibActive = !sl.isFlash && isCueSlotMibEnabled(btn);
  if (!mibActive && (sl.mibGateActive || sl.mibGateMs > 0)) {
    const wasGate = !!sl.mibGateActive;
    sl.mibGateMs = 0;
    sl.mibGateActive = false;
    sl.mibPlan = {};
    sl.mibDarkMask = {};
    sl.mibPtEase = {};
    sl.stepT0Ms = nowMs;
    sl.lastBeatTickMs = nowMs;
    sl.stepScaledElapsedMs = 0;
    sl.beatScaledElapsedMs = 0;
    if (wasGate) {
      const nowS = nowMs * 0.001;
      sl.fxOriginSec = getFxTimeSec(nowS);
      if (sl.fxOriginByType) {
        sl.fxOriginByType.beam = getFxTimeSecForType(nowS, "beam");
        sl.fxOriginByType.par = getFxTimeSecForType(nowS, "par");
        sl.fxOriginByType.strobe = getFxTimeSecForType(nowS, "strobe");
      }
    }
  }
  const effGateMs = mibActive ? (sl.mibGateMs || 0) : 0;
  const elapsed = Math.max(0, nowMs - sl.stepT0Ms);
  const inMibGate = effGateMs > 0 && elapsed < effGateMs;
  const wasInMibGate = !!sl.mibGateActive;
  sl.mibGateActive = inMibGate;
  if (wasInMibGate && !inMibGate) {
    const nowS = nowMs * 0.001;
    sl.fxOriginSec = getFxTimeSec(nowS);
    if (sl.fxOriginByType) {
      sl.fxOriginByType.beam = getFxTimeSecForType(nowS, "beam");
      sl.fxOriginByType.par = getFxTimeSecForType(nowS, "par");
      sl.fxOriginByType.strobe = getFxTimeSecForType(nowS, "strobe");
    }
    sl.stepScaledElapsedMs = 0;
    sl.beatScaledElapsedMs = 0;
  }
  if (inMibGate) {
    sl.lastBeatTickMs = nowMs;
  } else {
    sl.stepScaledElapsedMs = (sl.stepScaledElapsedMs || 0) + rawDtMs * slotSpeed;
    sl.beatScaledElapsedMs = (sl.beatScaledElapsedMs || 0) + rawDtMs * slotSpeed;
  }
  const effElapsed = inMibGate ? 0 : (sl.stepScaledElapsedMs || 0);
  const pOrig = inMibGate ? 0 : (rawDurMs > 0 ? clamp(effElapsed / rawDurMs, 0, 1) : 1);
  const easeOrig = inMibGate ? 0 : (btn.curve === "linear" ? pOrig : (btn.curve === "snap" ? 1 : (pOrig * pOrig * (3 - 2 * pOrig))));
  const snapAt = Number.isFinite(Number(btn.snapAt)) ? Number(btn.snapAt) : 0.5;
  const snappedOrig = snapAt <= 0 ? true : (snapAt >= 1 ? pOrig >= 1 : pOrig >= snapAt);

  const gCross = typeof getMasterCrossPct === "function" ? getMasterCrossPct() : null;
  let pCrossGlobal = pOrig;
  let easeCrossGlobal = easeOrig;
  let snappedCrossGlobal = snappedOrig;
  if (!inMibGate && gCross !== null) {
    if (gCross <= 0.5) {
      pCrossGlobal = 1;
      easeCrossGlobal = 1;
      snappedCrossGlobal = true;
    } else {
      const crossFadeMs = Math.max(1, crossBudgetMs * (gCross / 100));
      pCrossGlobal = clamp(effElapsed / crossFadeMs, 0, 1);
      easeCrossGlobal = pCrossGlobal * pCrossGlobal * (3 - 2 * pCrossGlobal);
      const mechSnapThresh = Math.min(snapAt, 0.25);
      snappedCrossGlobal = mechSnapThresh <= 0 ? true : (pCrossGlobal >= mechSnapThresh);
    }
  }

  let slotAnyCrossed = false;
  for (let i = 0; i < state.fx.length; i++) {
    if (sl.targetSet && !sl.targetSet.has(i)) continue;
    const f = state.fx[i];
    const useCrossHere = (gCross !== null && typeof isMasterTargetTypeEnabled === "function" && isMasterTargetTypeEnabled(f.type));
    if (useCrossHere) slotAnyCrossed = true;
    const p = useCrossHere ? pCrossGlobal : pOrig;
    const ease = useCrossHere ? easeCrossGlobal : easeOrig;
    const snapped = useCrossHere ? snappedCrossGlobal : snappedOrig;
    const effFadeZero = useCrossHere ? (gCross <= 0.5) : (rawDurMs <= 0);
    const a = sl.fromSnap[i] || makeFixtureState(f);
    const b = step.state[i] || a;
    const out = sl.curOutput[i] || (sl.curOutput[i] = makeFixtureState(f));

    const plan = (mibActive && f.type === "beam" && sl.mibPlan) ? sl.mibPlan[i] : null;
    if (plan) {
      if (!sl.mibDarkMask) sl.mibDarkMask = {};
      if (!sl.mibPtEase) sl.mibPtEase = {};
      if (inMibGate) {
        sl.mibDarkMask[i] = true;
        const ptEase = elapsed < plan.preCloseMs ? 0 : clamp((elapsed - plan.preCloseMs) / Math.max(1, plan.moveMs), 0, 1);
        sl.mibPtEase[i] = ptEase;
        out.dim = 0;
        out.ringDim = 0;
        out.strobe = 0;
        out.pan = a.pan + (b.pan - a.pan) * ptEase;
        out.tilt = a.tilt + (b.tilt - a.tilt) * ptEase;
        if (mibCfg.includeOptics) {
          const optReady = elapsed >= plan.preCloseMs;
          out.col = optReady ? b.col : a.col;
          out.gobo = optReady ? (b.gobo ?? 0) : (a.gobo ?? 0);
          out.prism = optReady ? (b.prism ?? 0) : (a.prism ?? 0);
          out.prot = optReady ? (b.prot ?? 0) : (a.prot ?? 0);
          out.prism2 = optReady ? (b.prism2 ?? 0) : (a.prism2 ?? 0);
          out.fx = optReady ? (b.fx ?? 0) : (a.fx ?? 0);
          out.ringCol = optReady ? (b.ringCol ?? 0) : (a.ringCol ?? 0);
          out.ringFx = optReady ? (b.ringFx ?? 0) : (a.ringFx ?? 0);
          out.ptSpeed = optReady ? (b.ptSpeed ?? 0) : (a.ptSpeed ?? 0);
          out.zoom = a.zoom + ((b.zoom ?? a.zoom) - a.zoom) * ptEase;
          out.focus = (a.focus ?? 128) + ((b.focus ?? 128) - (a.focus ?? 128)) * ptEase;
        } else {
          out.col = a.col;
          out.gobo = a.gobo ?? 0;
          out.prism = a.prism ?? 0;
          out.prot = a.prot ?? 0;
          out.prism2 = a.prism2 ?? 0;
          out.fx = a.fx ?? 0;
          out.ringCol = a.ringCol ?? 0;
          out.ringFx = a.ringFx ?? 0;
          out.ptSpeed = a.ptSpeed ?? 0;
          out.zoom = a.zoom;
          out.focus = a.focus ?? 128;
        }
      } else {
        sl.mibDarkMask[i] = false;
        sl.mibPtEase[i] = 1;
        out.pan = b.pan;
        out.tilt = b.tilt;
        out.dim = b.dim * ease;
        out.ringDim = (b.ringDim ?? 0) * ease;
        out.strobe = (p > 0 || effFadeZero) ? (b.strobe ?? 0) : 0;
        if (mibCfg.includeOptics) {
          out.col = b.col;
          out.gobo = b.gobo ?? 0;
          out.prism = b.prism ?? 0;
          out.prot = b.prot ?? 0;
          out.prism2 = b.prism2 ?? 0;
          out.fx = b.fx ?? 0;
          out.ringCol = b.ringCol ?? 0;
          out.ringFx = b.ringFx ?? 0;
          out.ptSpeed = b.ptSpeed ?? 0;
          out.zoom = b.zoom ?? a.zoom;
          out.focus = b.focus ?? 128;
        } else {
          out.ptSpeed = snapped ? (b.ptSpeed ?? 0) : (a.ptSpeed ?? 0);
          out.zoom = a.zoom + ((b.zoom ?? a.zoom) - a.zoom) * ease;
          out.focus = (a.focus ?? 128) + ((b.focus ?? 128) - (a.focus ?? 128)) * ease;
          out.gobo = snapped ? (b.gobo ?? 0) : (a.gobo ?? 0);
          out.prism = snapped ? (b.prism ?? 0) : (a.prism ?? 0);
          out.prot = snapped ? (b.prot ?? 0) : (a.prot ?? 0);
          out.prism2 = snapped ? (b.prism2 ?? 0) : (a.prism2 ?? 0);
          out.fx = snapped ? (b.fx ?? 0) : (a.fx ?? 0);
          out.ringCol = snapped ? (b.ringCol ?? 0) : (a.ringCol ?? 0);
          out.ringFx = snapped ? (b.ringFx ?? 0) : (a.ringFx ?? 0);
          const profF = getFixtureProfile(f);
          if ((profF && profF.useColorWheel) || a.col <= 15 || b.col <= 15) {
            out.col = snapped ? b.col : a.col;
          } else {
            out.col = (a.col + (((b.col - a.col + 384) % 256) - 128) * ease + 256) % 256;
          }
        }
      }
    } else {
      if (sl.mibDarkMask) sl.mibDarkMask[i] = false;
      if (sl.mibPtEase) sl.mibPtEase[i] = 1;

      out.dim = a.dim + (b.dim - a.dim) * ease;
      out.strobe = snapped ? (b.strobe ?? 0) : (a.strobe ?? 0);

      if (f.type === "beam") {
        out.pan   = a.pan  + (b.pan  - a.pan)  * ease;
        out.tilt  = a.tilt + (b.tilt - a.tilt) * ease;
        out.ptSpeed = snapped ? (b.ptSpeed ?? 0) : (a.ptSpeed ?? 0);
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
        // Full Par LED & Strobe playback (termasuk macro, speed, aux1!)
        out.r = a.r + ((b.r ?? 0) - a.r) * ease;
        out.g = a.g + ((b.g ?? 0) - a.g) * ease;
        out.b = a.b + ((b.b ?? 0) - a.b) * ease;
        out.w = a.w + ((b.w ?? 0) - a.w) * ease;
        out.macro = snapped ? (b.macro ?? 0) : (a.macro ?? 0);
        out.speed = snapped ? (b.speed ?? 0) : (a.speed ?? 0);
        out.aux1  = snapped ? (b.aux1 ?? 0)  : (a.aux1 ?? 0);
      }
    }
    if (Array.isArray(a.rawCh) || Array.isArray(b.rawCh)) {
      const len = Math.max(a.rawCh?.length || 0, b.rawCh?.length || 0, 16);
      const rawOut = new Array(len);
      for (let c = 0; c < len; c++) {
        const va = a.rawCh?.[c] ?? 0;
        const vb = b.rawCh?.[c] ?? 0;
        rawOut[c] = Math.round(va + (vb - va) * ease);
      }
      out.rawCh = rawOut;
    }
  }

  if (inMibGate) {
    sl.progress = 0;
    return;
  }

  const pProg = slotAnyCrossed ? pCrossGlobal : pOrig;
  sl.progress = pProg;
  if ((pProg < 1 && nowMs - lastUiTick >= 95) || (pProg >= 1 && !sl.uiDoneAtOne)) {
    if (pProg >= 1) sl.uiDoneAtOne = true;
    if (activeTab === "cue") {
      const cardProg = document.querySelector(`.cue-pad-card[data-cuebtn-id="${btn.id}"] .cue-pad-prog`);
      if (cardProg) cardProg.style.width = Math.round(pProg * 100) + "%";
    }
  }

  if (btn.trigger === "go") {
    if (pProg >= 1) sl.waitGo = true;
    return;
  }

  if (btn.trigger === "beat") {
    if (btn.steps.length === 1 && sl.mode === "button") return;
    if (!micBeat.active) {
      if ((sl.beatScaledElapsedMs || 0) >= beatCycleMs) {
        const carry = (sl.beatScaledElapsedMs || 0) - beatCycleMs;
        advanceCueSlotStep(sl, nowMs, carry);
      }
    }
    return;
  }

  if (effElapsed >= totalStepMs) {
    const carryMs = effElapsed - totalStepMs;
    if (btn.steps.length === 1 && sl.mode === "button") return;
    advanceCueSlotStep(sl, nowMs, carryMs);
  }
}

let lastCueBarSig = "";
function tickPlayback(nowMs) {
  // Prune finished smooth-release transitions
  if (cueReleaseTransitions.length) {
    cueReleaseTransitions = cueReleaseTransitions.filter((r) => (nowMs - r.t0Ms) < r.durMs);
  }
  if (!cueSlots.length) { lastCueBarSig = ""; return; }

  const snapList = cueSlots.slice();
  for (let s = 0; s < snapList.length; s++) {
    tickSingleCueSlot(snapList[s], nowMs);
  }

  syncPrimaryCueRunnerRef();
  if (activeTab === "cue" && cueRunner && (nowMs - lastUiTick >= 95)) {
    lastUiTick = nowMs;
    const btn = cueRunner.curBtn;
    const pct = Math.round((cueRunner.progress || 0) * 100);
    const stepTag = btn.steps.length > 1 ? ` [${cueRunner.stepIdx + 1}/${btn.steps.length}]` : "";
    const multiTag = cueSlots.length > 1 ? ` (+${cueSlots.length - 1} lain)` : "";
    const trigTag = btn.trigger === "go" && cueRunner.progress >= 1 ? " · Tunggu GO" : (btn.trigger === "beat" ? ` · ${btn.beats}B` : "");
    const mibTag = cueRunner.mibGateActive ? " · MIB" : "";
    const statusTxt = `▶ ${btn.name}${stepTag}${trigTag}${mibTag}${multiTag}`;
    const sig = `${statusTxt}|${pct}`;
    if (sig !== lastCueBarSig) {
      lastCueBarSig = sig;
      if ($("#cueStatus")) $("#cueStatus").textContent = statusTxt;
      if ($("#cueProgressPct")) $("#cueProgressPct").textContent = pct + "%";
      if ($("#cueProgressBar")) $("#cueProgressBar").style.width = pct + "%";
    }
  }
}

function tickCueTimecode() {
  if (!audioEl || audioEl.paused || autoShowPlaying) return;
  const cur = audioEl.currentTime;
  if (cur < lastTimecodeSec) lastTimecodeSec = cur - 0.001;
  const bk = getActiveCueBank();
  for (let i = 0; i < bk.buttons.length; i++) {
    const b = bk.buttons[i];
    if (b.timecodeSec !== null && b.timecodeSec > lastTimecodeSec && b.timecodeSec <= cur) {
      startCueButton(b.id, "button", i);
    }
  }
  lastTimecodeSec = cur;
}

function transitionFixturesTo(targetsMap) {
  const durMs = Math.round((state.buskFadeSec || 0) * 1000);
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

/* ============================================================================
   8B. TEMPLATE BANK 1-KLIK & EKSPOR / IMPOR FILE CUE (.JSON · APPEND SAFE)
   ============================================================================ */
function buildParStrobeStepState(parRgbw, parDim, strRgbw, strDim, strSpeed = 0) {
  let parCursor = 0;
  return state.fx.map((origF) => {
    const f = makeFixtureState(origF);
    if (origF.type === "par") {
      f.dim = parDim;
      const col = Array.isArray(parRgbw[0]) ? parRgbw[(parCursor++) % parRgbw.length] : parRgbw;
      f.r = col[0]; f.g = col[1]; f.b = col[2]; f.w = col[3] ?? 0;
      f.strobe = 0; f.macro = 0;
    } else if (origF.type === "strobe") {
      f.dim = strDim;
      f.r = strRgbw[0]; f.g = strRgbw[1]; f.b = strRgbw[2]; f.w = strRgbw[3] ?? 0;
      f.strobe = strSpeed; f.macro = 0;
    }
    return f;
  });
}

function applyCueTemplatePack(packKey) {
  if (guardLiveLocked("Isi Template Cue")) return;
  const bk = getActiveCueBank();
  let newBtns = [];

  if (packKey === "koplo4" && typeof materializeAiCueSpecsToButtons === "function") {
    newBtns = materializeAiCueSpecsToButtons([
      { name: "Intro Koplo",    pos: "fan",      dim: 195, colorA: "biru",   colorB: "cyan",  split: "inout",   pattern: "tiltwave", gobo: 85,  fxPeriod: 5.5, aiTag: "intro", tagColor: "cyan"   },
      { name: "Verse Asik",     pos: "fan",      dim: 235, colorA: "kuning", colorB: "putih", split: "inout",   pattern: "koploswing", prism: 125, gobo: 40, fxPeriod: 3.4, aiTag: "build", tagColor: "amber" },
      { name: "Reff Drop",      pos: "audience", dim: 255, colorA: "merah",  colorB: "putih", split: "oddeven", pattern: "flyout",   chaseMode: "wings_out", prism: 210, gobo: 130, fxPeriod: 1.8, aiTag: "drop", tagColor: "rose" },
      { name: "Break Kendang",  pos: "cross",    dim: 175, colorA: "ungu",   colorB: "pink",  split: "lr",      gobo: 85, fade: 0.5, aiTag: "break", tagColor: "violet" }
    ]);
    newBtns.forEach((b) => { b.target = "beam"; b.pressMode = "toggle"; });
  } else if (packKey === "formal4" && typeof materializeAiCueSpecsToButtons === "function") {
    newBtns = materializeAiCueSpecsToButtons([
      { name: "MC / Sambutan",  pos: "center", dim: 215, colorA: "putih",  colorB: "warm",  split: "inout", zoom: 65, fade: 1.5, aiTag: "mc",    tagColor: "emerald" },
      { name: "Foto / Cerah",   pos: "fan",    dim: 255, colorA: "warm",   colorB: "putih", split: "inout", zoom: 85, fade: 1.2, aiTag: "intro", tagColor: "amber"   },
      { name: "Slow Romantis",  pos: "fan",    dim: 190, colorA: "biru",   colorB: "cyan",  split: "inout", pattern: "figsflow", gobo: 85, prism: 45, fxPeriod: 6.2, fade: 1.8, aiTag: "intro", tagColor: "cyan" },
      { name: "Asik Formal",    pos: "fan",    dim: 225, colorA: "kuning", colorB: "putih", split: "lr",    pattern: "fansweep", prism: 45, fxPeriod: 4.5, fade: 1.5, aiTag: "drop",  tagColor: "amber" }
    ]);
    newBtns.forEach((b) => { b.target = "beam"; b.pressMode = "toggle"; });
  } else if (packKey === "parstrobe4") {
    const mkPs = (idSuf, name, color, target, pressMode, steps, dynFx = null) => ({
      id: "cb_tpl_" + idSuf + "_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      name, color, target, pressMode, loop: true, trigger: "timer", beats: 2, curve: "smooth",
      mib: false, snapAt: 0.5, timecodeSec: null, aiTag: "",
      mask: { pos: false, col: true, dim: true, gobo: true, fx: !!dynFx },
      dynamicFx: dynFx,
      steps
    });
    newBtns = [
      mkPs("ps1", "Par Warm Cerah", "amber", "par", "toggle", [
        { time: 1.0, hold: 0.5, state: buildParStrobeStepState([255, 205, 110, 180], 235, [0, 0, 0, 0], 0) }
      ]),
      mkPs("ps2", "Par Koplo Bounce", "cyan", "par", "toggle", [
        { time: 0.5, hold: 0.5, state: buildParStrobeStepState([[255, 20, 40, 0], [0, 220, 255, 0]], 255, [0, 0, 0, 0], 0) },
        { time: 0.5, hold: 0.5, state: buildParStrobeStepState([[0, 220, 255, 0], [255, 20, 40, 0]], 255, [0, 0, 0, 0], 0) }
      ]),
      mkPs("ps3", "Par+Str Drop Hype", "rose", "par_strobe", "toggle", [
        { time: 0.3, hold: 0.4, state: buildParStrobeStepState([255, 20, 40, 0], 255, [255, 255, 255, 255], 255, 190) },
        { time: 0.3, hold: 0.4, state: buildParStrobeStepState([25, 100, 255, 0], 255, [0, 225, 255, 0], 255, 160) }
      ]),
      mkPs("ps4", "⚡ Flash Strobe Putih", "slate", "strobe", "flash", [
        { time: 0.0, hold: 0.2, state: buildParStrobeStepState([0, 0, 0, 0], 0, [255, 255, 255, 255], 255, 220) }
      ])
    ];
  }

  if (!newBtns.length) return;
  pushUndo();
  newBtns.forEach((b) => bk.buttons.push(b));
  persist(true);
  renderCueList();
  showToast(`⚡ ${newBtns.length} Cue template ditambahkan ke ${bk.name}! (Bisa di-Undo)`, "ok");
}

function exportCueJson(scope = "bank", singleBtnId = null) {
  const bk = getActiveCueBank();
  let buttons = [];
  let title = bk.name;
  if (scope === "single" && singleBtnId) {
    const f = findCueButtonAnywhere(singleBtnId);
    if (!f) { showToast("Tombol Cue tidak ditemukan.", "warn"); return; }
    buttons = [f.btn];
    title = f.btn.name;
  } else {
    buttons = bk.buttons || [];
  }
  if (!buttons.length) {
    showToast("Belum ada Tombol Cue untuk diekspor.", "warn");
    return;
  }
  const payload = {
    app: "zaskia3d_cue",
    v: 750,
    exportedAt: new Date().toISOString(),
    bankName: title,
    rigSummary: state.fx.map((f, i) => ({
      l: i + 1,
      type: f.type,
      addr: f.addr,
      profileId: f.profileId,
      name: getProfileShortName(getFixtureProfile(f))
    })),
    buttons
  };
  const safeName = title.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 28) || "cue";
  const stamp = new Date().toISOString().slice(0, 10);
  saveToZaskiaFolder("Proyek", `zaskia3d-cue_${safeName}_${stamp}.json`, JSON.stringify(payload, null, 2), "application/json");
}

function sanitizeImportedCueButton(rawBtn, fallbackIdx = 0) {
  const o = (rawBtn && typeof rawBtn === "object") ? rawBtn : {};
  const validColors = ["amber", "cyan", "emerald", "rose", "violet", "slate"];
  const rawSteps = (Array.isArray(o.steps) && o.steps.length) ? o.steps : [{ time: 1.0, hold: 0.3, state: [] }];
  const steps = rawSteps.slice(0, 48).map((st) => {
    const stArr = Array.isArray(st && st.state) ? st.state : [];
    const mappedState = state.fx.map((m, i) => {
      const base = makeFixtureState(m);
      const s = (stArr[i] && typeof stArr[i] === "object") ? stArr[i] : {};
      const colVal = Math.round(safeNum(s.col, 0, 255, base.col));
      const fbRgbw = legacyColToRgbw(colVal);
      return {
        pan: safeNum(s.pan, 0, 255, base.pan),
        tilt: safeNum(s.tilt, 0, 255, base.tilt),
        dim: Math.round(safeNum(s.dim, 0, 255, base.dim)),
        col: colVal,
        r: Math.round(safeNum(s.r, 0, 255, m.type === "beam" ? fbRgbw[0] : base.r)),
        g: Math.round(safeNum(s.g, 0, 255, m.type === "beam" ? fbRgbw[1] : base.g)),
        b: Math.round(safeNum(s.b, 0, 255, m.type === "beam" ? fbRgbw[2] : base.b)),
        w: Math.round(safeNum(s.w, 0, 255, base.w)),
        strobe: Math.round(safeNum(s.strobe, 0, 255, base.strobe)),
        prism: Math.round(safeNum(s.prism, 0, 255, base.prism)),
        prot: Math.round(safeNum(s.prot, 0, 255, base.prot)),
        prism2: Math.round(safeNum(s.prism2, 0, 255, base.prism2)),
        fx: Math.round(safeNum(s.fx, 0, 255, base.fx)),
        zoom: Math.round(safeNum(s.zoom, 0, 255, base.zoom)),
        gobo: Math.round(safeNum(s.gobo, 0, 255, base.gobo)),
        focus: Math.round(safeNum(s.focus, 0, 255, base.focus)),
        ptSpeed: Math.round(safeNum(s.ptSpeed, 0, 255, base.ptSpeed)),
        reset: 0,
        lamp: 0,
        ringDim: Math.round(safeNum(s.ringDim, 0, 255, base.ringDim)),
        ringCol: Math.round(safeNum(s.ringCol, 0, 255, base.ringCol)),
        ringFx: Math.round(safeNum(s.ringFx, 0, 255, base.ringFx)),
        macro: Math.round(safeNum(s.macro, 0, 255, base.macro)),
        speed: Math.round(safeNum(s.speed, 0, 255, base.speed)),
        aux1: Math.round(safeNum(s.aux1, 0, 255, base.aux1)),
        rawCh: Array.isArray(s.rawCh) ? s.rawCh.slice(0, 32).map((v) => Math.round(safeNum(v, 0, 255, 0))) : undefined
      };
    });
    return {
      time: safeNum(st && st.time, 0, 60, 1.0),
      hold: safeNum(st && st.hold, 0, 30, 0.3),
      state: mappedState
    };
  });
  const mk = (o.mask && typeof o.mask === "object") ? o.mask : {};
  const rawTgt = typeof o.target === "string" ? o.target.trim().slice(0, 60) : "all";
  let validTgt = "all";
  if (["all", "beam", "par", "strobe", "par_strobe"].includes(rawTgt)) {
    validTgt = rawTgt;
  } else if (rawTgt.startsWith("grp:")) {
    const gid = rawTgt.slice(4);
    validTgt = (state.customGroups || []).some((g) => g.id === gid) ? rawTgt : "all";
  } else if (rawTgt.startsWith("sel:")) {
    const validIdxs = rawTgt.slice(4).split(",").map((x) => Math.round(Number(x))).filter((n) => Number.isInteger(n) && n >= 0 && n < state.fx.length);
    validTgt = validIdxs.length ? ("sel:" + validIdxs.join(",")) : "all";
  }

  // Sanitasi dynamicFx dari JSON impor agar aman dari nama pola/period rusak
  let cleanDynFx = null;
  if (o.dynamicFx && typeof o.dynamicFx === "object") {
    const d = o.dynamicFx;
    const patOn = !!(d.patActive && d.pp && typeof d.pp === "object");
    const parOn = !!(d.parPatActive && d.ppPar && typeof d.ppPar === "object");
    const strOn = !!(d.strobePatActive && d.ppStrobe && typeof d.ppStrobe === "object");
    const chOn  = !!(d.chaseActive && d.chase && typeof d.chase === "object");
    if (patOn || parOn || strOn || chOn) {
      const cHex = (v, fb) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) ? v : fb;
      const cDir = (v, rev) => ["fwd", "rev", "bounce"].includes(v) ? v : (rev ? "rev" : "fwd");
      const cBlk = (v) => [1, 2, 4].includes(Number(v)) ? Number(v) : 1;
      const cGrp = (v) => [0, 2, 3, 4].includes(Number(v)) ? Number(v) : 0;
      const cWave = (v) => ["off", "snap", "smooth", "meteor", "ramp"].includes(v) ? v : "off";
      const ppImpSz = patOn ? safeNum(d.pp.size, 5, 127, 42) : 42;
      cleanDynFx = {
        patActive: patOn,
        pp: patOn ? {
          type: PATTERNS_DEF[d.pp.type] ? d.pp.type : "ballyhoo",
          size: ppImpSz,
          panSize: safeNum(d.pp.panSize, 0, 127, ppImpSz),
          tiltSize: safeNum(d.pp.tiltSize, 0, 127, ppImpSz),
          rotate: Math.round(safeNum(d.pp.rotate, 0, 360, 0)),
          period: safeNum(d.pp.period, 0.5, 20, 4),
          beats: safeNum(d.pp.beats, 1, 32, 4),
          spread: safeNum(d.pp.spread, 0, 100, 25),
          rev: cDir(d.pp.dirMode, !!d.pp.rev) === "rev",
          dirMode: cDir(d.pp.dirMode, !!d.pp.rev),
          mirror: d.pp.mirror !== undefined ? !!d.pp.mirror : true,
          block: cBlk(d.pp.block),
          group: cGrp(d.pp.group),
          shuffle: !!d.pp.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.pp.shuffleSeed, 1, 999999, 1)))
        } : null,
        parPatActive: parOn,
        ppPar: parOn ? {
          type: (typeof PAR_PATTERNS_DEF !== "undefined" && PAR_PATTERNS_DEF[d.ppPar.type]) ? d.ppPar.type : "warm_breath",
          intensity: safeNum(d.ppPar.intensity, 10, 100, 100),
          period: safeNum(d.ppPar.period, 0.4, 20, 4),
          beats: safeNum(d.ppPar.beats, 0.5, 16, 4),
          spread: safeNum(d.ppPar.spread, 0, 100, 25),
          rev: cDir(d.ppPar.dirMode, !!d.ppPar.rev) === "rev",
          dirMode: cDir(d.ppPar.dirMode, !!d.ppPar.rev),
          mirror: !!d.ppPar.mirror,
          block: cBlk(d.ppPar.block),
          group: cGrp(d.ppPar.group),
          shuffle: !!d.ppPar.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.ppPar.shuffleSeed, 1, 999999, 1))),
          colA: cHex(d.ppPar.colA, "#ff7a14"),
          colB: cHex(d.ppPar.colB, "#00e5ff"),
          waveform: cWave(d.ppPar.waveform),
          width: Math.round(safeNum(d.ppPar.width, 15, 85, 35)),
          floor: Math.round(safeNum(d.ppPar.floor, 0, 60, 0))
        } : null,
        strobePatActive: strOn,
        ppStrobe: strOn ? {
          type: (typeof STROBE_PATTERNS_DEF !== "undefined" && STROBE_PATTERNS_DEF[d.ppStrobe.type]) ? d.ppStrobe.type : "drop_mgun",
          intensity: safeNum(d.ppStrobe.intensity, 10, 100, 100),
          period: safeNum(d.ppStrobe.period, 0.25, 12, 2),
          beats: safeNum(d.ppStrobe.beats, 0.5, 16, 2),
          spread: safeNum(d.ppStrobe.spread, 0, 100, 25),
          rev: cDir(d.ppStrobe.dirMode, !!d.ppStrobe.rev) === "rev",
          dirMode: cDir(d.ppStrobe.dirMode, !!d.ppStrobe.rev),
          mirror: !!d.ppStrobe.mirror,
          block: cBlk(d.ppStrobe.block),
          group: cGrp(d.ppStrobe.group),
          shuffle: !!d.ppStrobe.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.ppStrobe.shuffleSeed, 1, 999999, 1))),
          colA: cHex(d.ppStrobe.colA, "#ffffff"),
          colB: cHex(d.ppStrobe.colB, "#00e5ff"),
          waveform: cWave(d.ppStrobe.waveform),
          width: Math.round(safeNum(d.ppStrobe.width, 15, 85, 35)),
          floor: Math.round(safeNum(d.ppStrobe.floor, 0, 60, 0))
        } : null,
        chaseActive: chOn,
        chase: chOn ? {
          target: (() => {
            const rawChTgt = typeof d.chase.target === "string" ? d.chase.target.trim().slice(0, 60) : "";
            if (["beam", "all", "both", "par", "strobe"].includes(rawChTgt)) return rawChTgt;
            if (rawChTgt.startsWith("grp:")) {
              const gid = rawChTgt.slice(4);
              return (state.customGroups || []).some((g) => g.id === gid) ? rawChTgt : "all";
            }
            return "all";
          })(),
          dimMode: ["none", "chase_lr", "chase_rl", "wings_in", "wings_out", "odd_even", "sparkle"].includes(d.chase.dimMode) ? d.chase.dimMode : "chase_lr",
          waveform: ["snap", "smooth", "meteor", "ramp"].includes(d.chase.waveform) ? d.chase.waveform : "snap",
          width: Math.round(safeNum(d.chase.width, 15, 85, 35)),
          floor: Math.round(safeNum(d.chase.floor, 0, 60, 0)),
          dirMode: cDir(d.chase.dirMode, false),
          block: cBlk(d.chase.block),
          shuffle: !!d.chase.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.chase.shuffleSeed, 1, 999999, 1))),
          colMode: ["none", "swap2", "swap3", "swap4", "rainbow"].includes(d.chase.colMode) ? d.chase.colMode : "none",
          colA: cHex(d.chase.colA, "#ffffff"),
          colB: cHex(d.chase.colB, "#00e5ff"),
          colC: cHex(d.chase.colC, "#ffb347"),
          colD: cHex(d.chase.colD, "#ff2ea6"),
          period: safeNum(d.chase.period, 0.2, 16, 2),
          beats: safeNum(d.chase.beats, 0.5, 16, 2)
        } : null
      };
    }
  }

  return {
    id: "cb_imp_" + Date.now() + "_" + fallbackIdx + "_" + Math.floor(Math.random() * 9999),
    name: (typeof o.name === "string" && o.name.trim()) ? o.name.trim().slice(0, 36) : ("Cue Impor " + (fallbackIdx + 1)),
    color: validColors.includes(o.color) ? o.color : "cyan",
    target: validTgt,
    pressMode: o.pressMode === "flash" ? "flash" : "toggle",
    loop: o.loop !== undefined ? !!o.loop : true,
    trigger: ["timer", "beat", "go"].includes(o.trigger) ? o.trigger : "timer",
    beats: [1, 2, 4, 8].includes(Number(o.beats)) ? Number(o.beats) : 2,
    curve: ["smooth", "linear", "snap"].includes(o.curve) ? o.curve : "smooth",
    mib: !!o.mib,
    snapAt: [0, 0.5, 1].includes(Number(o.snapAt)) ? Number(o.snapAt) : 0.5,
    timecodeSec: (o.timecodeSec !== null && o.timecodeSec !== "" && Number.isFinite(Number(o.timecodeSec))) ? Math.max(0, Number(o.timecodeSec)) : null,
    aiTag: ["", "intro", "build", "drop", "break", "mc"].includes(o.aiTag) ? o.aiTag : "",
    mask: {
      pos: mk.pos !== undefined ? !!mk.pos : true,
      col: mk.col !== undefined ? !!mk.col : true,
      dim: mk.dim !== undefined ? !!mk.dim : true,
      gobo: mk.gobo !== undefined ? !!mk.gobo : true,
      fx: mk.fx !== undefined ? !!mk.fx : true
    },
    dynamicFx: cleanDynFx,
    steps
  };
}

function parseImportedCueJson(rawText) {
  let parsed;
  try { parsed = JSON.parse(rawText); } catch (e) { throw new Error("File bukan JSON yang valid."); }
  let rawBtns = [];
  if (parsed && parsed.app === "zaskia3d_cue" && Array.isArray(parsed.buttons)) {
    rawBtns = parsed.buttons;
  } else if (parsed && Array.isArray(parsed.cueBanks)) {
    parsed.cueBanks.forEach((b) => { if (Array.isArray(b.buttons)) rawBtns.push(...b.buttons); });
  } else if (parsed && Array.isArray(parsed.buttons)) {
    rawBtns = parsed.buttons;
  } else if (parsed && Array.isArray(parsed.steps)) {
    rawBtns = [parsed];
  } else if (Array.isArray(parsed)) {
    rawBtns = parsed;
  }
  if (!rawBtns.length) throw new Error("Tidak ditemukan data Tombol Cue di dalam file JSON ini.");
  return rawBtns.slice(0, 64).map((b, idx) => sanitizeImportedCueButton(b, idx));
}

function appendImportedCueButtonsToActiveBank(buttons) {
  if (guardLiveLocked("Impor Cue")) return 0;
  if (!Array.isArray(buttons) || !buttons.length) return 0;
  const bk = getActiveCueBank();
  pushUndo();
  buttons.forEach((b, idx) => {
    const copy = sanitizeImportedCueButton(b, idx);
    bk.buttons.push(copy);
  });
  persist(true);
  renderCueList();
  return buttons.length;
}

/* ============================================================================
   8C. PANDUAN INPUT MANUAL KE MIXER FISIK (STEP-BY-STEP · SCAN PAGE A/B · DELTA)
   ============================================================================ */
const mixerGuide = {
  open: false,
  sourceButtons: [],   // Buttons available in dropdown (Bank cues OR imported external cues)
  isExternalImport: false,
  selectedIdx: 0,
  stepIdx: 0,
  format: "scan",      // "scan" (SCAN + Page A/B) | "dmx" (Ch 1-512)
  hideZero: true,
  deltaOnly: true,     // From Step 2+, highlight & filter only changed channels
  preview3d: false,
  bakedStepsOverride: null, // Optional temporary split steps for 1-step dynamicFx cue
  checkedSteps: {}     // { "btnIdx:stepIdx": true }
};

function getMixerGuideActiveCue() {
  return mixerGuide.sourceButtons[mixerGuide.selectedIdx] || null;
}

function getMixerGuideSteps(btn) {
  if (!btn) return [];
  if (mixerGuide.bakedStepsOverride && mixerGuide.bakedStepsOverride.btnId === btn.id) {
    return mixerGuide.bakedStepsOverride.steps;
  }
  return Array.isArray(btn.steps) ? btn.steps : [];
}

function bakeDynamicFxForMixerPreview(btn, stepCount = 8) {
  if (!btn || !btn.dynamicFx) return;
  const dfx = btn.dynamicFx;
  const tgtSet = new Set(resolveCueTargetIndices(btn.target || "all"));
  const savedChasePeriod = (dfx.chaseActive && dfx.chase)
    ? (state.bpmSync ? Math.max(0.125, (dfx.chase.beats || 2) * (60 / clamp(state.bpm, 40, 240))) : Math.max(0.2, dfx.chase.period || 2))
    : getChasePeriodSec();
  let period = dfx.patActive && dfx.pp
    ? (state.bpmSync ? Math.max(0.25, (dfx.pp.beats || 4) * (60 / clamp(state.bpm, 40, 240))) : Math.max(0.5, dfx.pp.period || 4))
    : (dfx.parPatActive && dfx.ppPar ? getParEffectivePeriodSec(dfx.ppPar)
    : (dfx.strobePatActive && dfx.ppStrobe ? getStrobeEffectivePeriodSec(dfx.ppStrobe) : savedChasePeriod));
  const primaryDir = (dfx.patActive && dfx.pp)
    ? dfx.pp.dirMode
    : ((dfx.parPatActive && dfx.ppPar) ? dfx.ppPar.dirMode
    : ((dfx.strobePatActive && dfx.ppStrobe) ? dfx.ppStrobe.dirMode
    : (dfx.chaseActive && dfx.chase ? dfx.chase.dirMode : "fwd")));
  if (primaryDir === "bounce") period *= 2;
  const fallbackBaseState = (btn.steps && btn.steps[0] && btn.steps[0].state) ? btn.steps[0].state : snapAll(false);
  const beams = getBeamIndicesSorted().filter((idx) => tgtSet.has(idx));
  const pars = getParIndicesSorted().filter((idx) => tgtSet.has(idx) && !(getFixtureProfile(state.fx[idx]) && getFixtureProfile(state.fx[idx]).isRawDirect));
  const strs = getStrobeIndicesSorted().filter((idx) => tgtSet.has(idx) && !(getFixtureProfile(state.fx[idx]) && getFixtureProfile(state.fx[idx]).isRawDirect));

  const outSteps = [];
  for (let k = 0; k < stepCount; k++) {
    const srcStepIdx = (btn.steps && btn.steps.length > 1)
      ? Math.min(btn.steps.length - 1, Math.floor((k / stepCount) * btn.steps.length))
      : 0;
    const baseState = (btn.steps && btn.steps[srcStepIdx] && btn.steps[srcStepIdx].state) ? btn.steps[srcStepIdx].state : fallbackBaseState;
    const tSample = (k / stepCount) * period;
    const stArr = state.fx.map((f, i) => {
      const s = Object.assign({}, makeFixtureState(f), baseState[i] || {});
      s.rawCh = Array.isArray(s.rawCh) ? s.rawCh.slice(0, 32) : undefined;
      if (!tgtSet.has(i)) return s;
      let dimMul = 1;
      let fxModulatedDim = false;
      if (dfx.patActive && dfx.pp && f.type === "beam") {
        const r = beams.indexOf(i);
        if (r >= 0) {
          const ev = evalCustomPatternForFixture(i, r, beams.length, tSample, dfx.pp);
          const lim = applyPanTiltLimiter(f, clamp(s.pan + ev.panOff, 0, 255), clamp(s.tilt + ev.tiltOff, 0, 255));
          s.pan = lim.pan; s.tilt = lim.tilt; dimMul *= ev.dimMul;
        }
      }
      if (dfx.parPatActive && dfx.ppPar && f.type === "par") {
        const r = pars.indexOf(i);
        if (r >= 0) {
          const ep = evalParPatternForFixture(i, r, pars.length, tSample, dfx.ppPar);
          if (ep) { s.dim = Math.max(s.dim, 235); dimMul *= ep.dimMul; s.r = ep.r; s.g = ep.g; s.b = ep.b; s.w = ep.w; fxModulatedDim = true; }
        }
      }
      if (dfx.strobePatActive && dfx.ppStrobe && f.type === "strobe") {
        const r = strs.indexOf(i);
        if (r >= 0) {
          const es = evalStrobePatternForFixture(i, r, strs.length, tSample, dfx.ppStrobe);
          if (es) { s.dim = Math.max(s.dim, 245); dimMul *= es.dimMul; s.r = es.r; s.g = es.g; s.b = es.b; s.w = es.w; s.strobe = es.strobe; s.macro = 0; fxModulatedDim = true; }
        }
      }
      if (dfx.chaseActive && dfx.chase) {
        const ch = evalCustomChaseForFixture(i, tSample, dfx.chase);
        if (ch) {
          const chaseHasAction = !!(dfx.chase.dimMode !== "none" || dfx.chase.colMode !== "none");
          if (!fxModulatedDim && s.dim < 5 && chaseHasAction) s.dim = 235;
          dimMul *= ch.dimMul;
          if (f.type === "beam" && ch.beamCol !== null) s.col = ch.beamCol;
          else if (f.type !== "beam" && ch.rgbw) { s.r = ch.rgbw[0]; s.g = ch.rgbw[1]; s.b = ch.rgbw[2]; s.w = f.type === "par" ? ch.rgbw[3] : 0; }
          else if (!fxModulatedDim && f.type !== "beam" && !ch.rgbw && chaseHasAction && (s.r + s.g + s.b + s.w) < 10) {
            s.r = 255; s.g = 255; s.b = 255; s.w = f.type === "par" ? 180 : 255;
            if (f.type === "strobe") s.macro = 0;
          }
        }
      }
      s.dim = Math.round(clamp(s.dim * dimMul, 0, 255));
      return s;
    });
    outSteps.push({ time: Number((period / stepCount).toFixed(2)), hold: 0, state: stArr });
  }
  mixerGuide.bakedStepsOverride = { btnId: btn.id, steps: outSteps };
  mixerGuide.stepIdx = 0;
  mixerGuide.checkedSteps = {};
  renderMixerGuideModal();
  showToast(`FX dipecah jadi ${stepCount} Step khusus panduan mixer (Cue asli tidak berubah).`, "ok");
}

function getEffectiveMixerCueMask(btn, isBaked = false) {
  if (!btn || !btn.mask) return null;
  if (!isBaked || !btn.dynamicFx) return btn.mask;
  const dfx = btn.dynamicFx;
  return {
    pos: !!(btn.mask.pos || dfx.patActive),
    col: !!(btn.mask.col || dfx.parPatActive || dfx.strobePatActive || (dfx.chaseActive && dfx.chase && dfx.chase.colMode && dfx.chase.colMode !== "none")),
    dim: !!(btn.mask.dim || dfx.patActive || dfx.parPatActive || dfx.strobePatActive || dfx.chaseActive),
    gobo: !!(btn.mask.gobo || dfx.strobePatActive),
    fx: !!btn.mask.fx
  };
}

function isChannelAllowedByCueMask(f, rowKey, mask, prof) {
  if (rowKey === "reset" || rowKey === "lamp") return false;
  if (rowKey && (rowKey.startsWith("cch_") || rowKey.startsWith("raw_"))) return true;
  if (!mask) return true;
  if (rowKey === "dim" || rowKey === "strobe") return !!mask.dim;
  if (rowKey === "pan" || rowKey === "panFine" || rowKey === "tilt" || rowKey === "tiltFine" || rowKey === "ptSpeed") return !!mask.pos;
  if (rowKey === "col") return !!mask.col;
  if (rowKey === "r" || rowKey === "g" || rowKey === "b" || rowKey === "w") {
    return (f.type !== "beam" && !(prof && prof.offs && prof.offs.dim > 0)) ? !!(mask.col || mask.dim) : !!mask.col;
  }
  if (rowKey === "gobo" || rowKey === "prism" || rowKey === "prot" || rowKey === "prism2" || rowKey === "fx" || rowKey === "zoom" || rowKey === "focus" || rowKey === "ringDim" || rowKey === "ringCol" || rowKey === "ringFx" || rowKey === "macro" || rowKey === "speed" || rowKey === "aux1") {
    return !!mask.gobo;
  }
  return true;
}

function getMixerChannelHint(f, row, stepState = null) {
  const prof = getFixtureProfile(f);
  if (f.type === "beam" && row.k === "col") {
    if (!(prof && prof.useColorWheel)) return "";
    const slot = resolveBeamWheelSlot(row.v, prof);
    return slot ? slot.name : "";
  }
  if (f.type === "beam" && row.k === "gobo") {
    const g = GOBO_SLOTS[resolveBeamGoboIndex(row.v)];
    return g ? g.name : "";
  }
  if (row.k === "dim") {
    return row.v <= 0 ? "Padam" : "";
  }
  if (row.k === "strobe") {
    if (prof && prof.shutter) {
      if (stepState && Math.round(stepState.dim ?? 0) <= 0 && !(prof.offs && prof.offs.dim > 0) && row.v === (prof.shutter.closed ?? 0)) {
        return "Tutup";
      }
      if (prof.shutter.rawMode) return "";
      if (row.v === prof.shutter.open) return "Open";
      if (row.v === (prof.shutter.closed ?? 0)) return "Tutup";
    }
  }
  return "";
}

let editStepPreviewKey = ""; // "btnId:stepIdx" when previewing a step from Mode Edit Cue

function clearEditStepPreview() {
  if (!editStepPreviewKey) return;
  editStepPreviewKey = "";
  if (!mixerGuide.open || !mixerGuide.preview3d) mixerPreviewSnap = null;
}

function toggleEditStepPreview(btnId, stepIdx) {
  const key = `${btnId}:${stepIdx}`;
  if (editStepPreviewKey === key) {
    clearEditStepPreview();
    renderCueList();
    return;
  }
  const found = findCueButtonAnywhere(btnId);
  if (!found || !found.btn.steps || !found.btn.steps[stepIdx]) return;
  if (pause3D) { pause3D = false; syncMasterBarUI(); setTimeout(fitCanvas, 80); }
  editStepPreviewKey = key;
  mixerPreviewSnap = {
    state: found.btn.steps[stepIdx].state,
    targetSet: new Set(resolveCueTargetIndices(found.btn.target || "all")),
    mask: found.btn.mask || null
  };
  renderCueList();
  showToast(`👁 Pratinjau 3D: "${found.btn.name}" Step S${stepIdx + 1} (klik lagi untuk selesai).`, "info");
}

function computeMixerFixtureStepRows(f, fxIdx, stepState, prevStepState, cueMask = null) {
  const prof = getFixtureProfile(f);
  const curRows = getFixtureChannels(f, fxIdx, stepState, "static")
    .filter((r) => isChannelAllowedByCueMask(f, r.k, cueMask, prof));
  const prevMap = new Map();
  if (prevStepState) {
    getFixtureChannels(f, fxIdx, prevStepState, "static")
      .filter((r) => isChannelAllowedByCueMask(f, r.k, cueMask, prof))
      .forEach((r) => prevMap.set(r.ch, r.v));
  }
  const fmtScanKey = (ch) => {
    const u = Math.floor((ch - 1) / 512) + 1;
    const loc = ((ch - 1) % 512) + 1;
    const sc = Math.floor((loc - 1) / 16) + 1;
    return (state.maxCh > 512 || ch > 512) ? ("U" + u + "·SCAN " + sc) : ("SCAN " + sc);
  };
  const scanKeys = [];
  const scanSeen = new Set();
  const items = curRows.map((r) => {
    const scanKey = fmtScanKey(r.ch);
    if (!scanSeen.has(scanKey)) {
      scanSeen.add(scanKey);
      scanKeys.push(scanKey);
    }
    const locCh = ((r.ch - 1) % 512) + 1;
    const localFader = ((locCh - 1) % 16) + 1;
    const page = localFader <= 8 ? "A" : "B";
    const faderOnPage = localFader <= 8 ? localFader : (localFader - 8);
    const prevV = prevMap.has(r.ch) ? prevMap.get(r.ch) : null;
    const changed = prevV === null ? true : (prevV !== r.v);
    const hint = getMixerChannelHint(f, r, stepState);
    return {
      k: r.k,
      ch: r.ch,
      chShort: formatDmxChShort(r.ch),
      scanKey,
      localFader,
      page,
      faderOnPage,
      fn: r.fn,
      v: r.v,
      prevV,
      changed,
      hint
    };
  });
  if (!scanKeys.length) scanKeys.push(fmtScanKey(f.addr));
  const stepDim = Math.round(stepState && stepState.dim !== undefined ? stepState.dim : (f.dim ?? 0));
  return { scanKeys, stepDim, items };
}

function filterMixerGuideItems(items, f, stepDim, isDelta) {
  if (isDelta) return items.filter((it) => it.changed);
  if (!mixerGuide.hideZero) return items;
  return items.filter((it) =>
    it.v > 0
    || (it.k === "col" && f.type === "beam" && stepDim > 0)
    || (it.k === "dim" && stepDim <= 0)
    || (it.k === "strobe" && it.hint === "Tutup")
  );
}

function formatMixerTimingHint(btn, step, totalSteps = 1, isBakedFx = false) {
  const fade = Number(step && step.time) || 0;
  const hold = Number(step && step.hold) || 0;
  const total = Number((fade + hold).toFixed(2));
  const isSnap = (!isBakedFx && btn && btn.curve === "snap") || fade <= 0.05;
  const crossTxt = isSnap ? "CROSS 0 (lompat)" : `CROSS ~${fade.toFixed(1)}s (halus)`;
  const mibTag = (btn && btn.mib) ? " · MIB" : "";
  if (totalSteps <= 1) return `Scene 1 Step (Statis) · ${crossTxt}${mibTag}`;
  if (!isBakedFx && btn && btn.trigger === "go") return `Mixer → Manual GO (Pindah step manual) · ${crossTxt}${mibTag}`;
  if (!isBakedFx && btn && btn.trigger === "beat") {
    const beatSec = (btn.beats || 2) * (60 / clamp(state.bpm, 40, 240));
    return `Mixer → SPEED ~${beatSec.toFixed(2)}s (${btn.beats || 2} Beat @ ${state.bpm} BPM) · ${crossTxt}${mibTag}`;
  }
  return `Mixer → SPEED ~${Math.max(0.1, total).toFixed(1)}s · ${crossTxt}${mibTag}`;
}

function syncMixerPreviewTo3D() {
  const modal = $("#mixerGuideModal");
  const isOn = !!(mixerGuide.open && mixerGuide.preview3d);
  if (modal) modal.classList.toggle("is-preview-3d", isOn);
  if (!isOn) {
    if (!editStepPreviewKey) mixerPreviewSnap = null;
    return;
  }
  if (pause3D) { pause3D = false; syncMasterBarUI(); setTimeout(fitCanvas, 80); }
  const btn = getMixerGuideActiveCue();
  const steps = getMixerGuideSteps(btn);
  const st = steps[mixerGuide.stepIdx];
  if (!btn || !st) { mixerPreviewSnap = null; return; }
  const isBaked = !!(mixerGuide.bakedStepsOverride && mixerGuide.bakedStepsOverride.btnId === btn.id);
  mixerPreviewSnap = {
    state: st.state,
    targetSet: new Set(resolveCueTargetIndices(btn.target || "all")),
    mask: getEffectiveMixerCueMask(btn, isBaked)
  };
}

function openMixerGuideModal(initialBtnId = null, externalButtons = null) {
  if (Array.isArray(externalButtons) && externalButtons.length) {
    mixerGuide.sourceButtons = externalButtons;
    mixerGuide.isExternalImport = true;
    mixerGuide.selectedIdx = 0;
  } else {
    const bk = getActiveCueBank();
    if (!bk.buttons.length) {
      showToast("Bank Cue masih kosong — buat atau impor file Cue dulu.", "warn");
      return;
    }
    mixerGuide.sourceButtons = bk.buttons;
    mixerGuide.isExternalImport = false;
    const fIdx = initialBtnId ? bk.buttons.findIndex((b) => b.id === initialBtnId) : 0;
    mixerGuide.selectedIdx = fIdx >= 0 ? fIdx : 0;
  }
  mixerGuide.stepIdx = 0;
  mixerGuide.bakedStepsOverride = null;
  mixerGuide.checkedSteps = {};
  if (editStepPreviewKey) {
    clearEditStepPreview();
    if (typeof renderCueList === "function") renderCueList();
  }
  mixerGuide.preview3d = false;
  mixerGuide.open = true;
  mixerPreviewSnap = null;

  const modal = $("#mixerGuideModal");
  if (modal) modal.classList.remove("hidden");
  renderMixerGuideModal();
}

function closeMixerGuideModal() {
  mixerGuide.open = false;
  mixerGuide.preview3d = false;
  if (!editStepPreviewKey) mixerPreviewSnap = null;
  const modal = $("#mixerGuideModal");
  if (modal) {
    modal.classList.remove("is-preview-3d");
    modal.classList.add("hidden");
  }
  const body = $("#mgStepCardsHost");
  if (body) body.innerHTML = "";
}

function buildMixerGuideTextExport() {
  const btn = getMixerGuideActiveCue();
  if (!btn) return "";
  const steps = getMixerGuideSteps(btn);
  const isBaked = !!(mixerGuide.bakedStepsOverride && mixerGuide.bakedStepsOverride.btnId === btn.id);
  const effMask = getEffectiveMixerCueMask(btn, isBaked);
  const targetIndices = resolveCueTargetIndices(btn.target || "all");
  const useScan = mixerGuide.format === "scan";

  const lines = [];
  lines.push(`PANDUAN INPUT MANUAL MIXER — Zaskia3D`);
  lines.push(`Cue    : ${btn.name} (${steps.length} Step · Target: ${getCueTargetShortLabel(btn.target)})`);
  lines.push(`Format : ${useScan ? "SCAN + Page A (F1-F8) / Page B (F9-F16)" : "Channel DMX Langsung"}`);
  lines.push(`======================================================`);

  steps.forEach((st, sIdx) => {
    const prevSt = sIdx > 0 ? steps[sIdx - 1] : null;
    const isDelta = sIdx > 0 && mixerGuide.deltaOnly;
    lines.push(`\n[STEP ${sIdx + 1} / ${steps.length}]  Fade: ${st.time}s | Tahan: ${st.hold ?? 0}s${isDelta ? "  (Yang berubah saja)" : ""}`);

    lines.push(`  (${formatMixerTimingHint(btn, st, steps.length, isBaked)})`);
    targetIndices.forEach((fxIdx) => {
      const f = state.fx[fxIdx];
      if (!f) return;
      const addrStr = (state.maxCh > 512 || f.addr > 512) ? formatDmxChShort(f.addr) : String(f.addr).padStart(3, "0");
      const { scanKeys, stepDim, items } = computeMixerFixtureStepRows(f, fxIdx, st.state[fxIdx], prevSt ? prevSt.state[fxIdx] : null, effMask);
      const filtered = filterMixerGuideItems(items, f, stepDim, isDelta);
      const scanLbl = scanKeys.length > 1 ? `${scanKeys[0]}–${scanKeys[scanKeys.length - 1]}` : scanKeys[0];
      lines.push(`• ${scanLbl} · L${fxIdx + 1} ${getProfileShortName(getFixtureProfile(f))} (Add ${addrStr}):`);
      if (!filtered.length) {
        const emptyTxt = !items.length
          ? "Tidak diubah oleh Mask Cue — biarkan fader tetap."
          : (isDelta ? "Tetap — tidak perlu diubah" : "Semua fader 0 (lampu padam di step ini).");
        lines.push(`    (${emptyTxt})`);
        return;
      }
      if (useScan) {
        const fmtIt = (x) => `F${x.faderOnPage} ${x.fn}=${x.v}${x.hint ? "(" + x.hint + ")" : ""}${isDelta && x.prevV !== null ? " [dari " + x.prevV + "]" : ""}`;
        const usedScanKeys = [];
        const usedScanSeen = new Set();
        filtered.forEach((x) => {
          if (!usedScanSeen.has(x.scanKey)) {
            usedScanSeen.add(x.scanKey);
            usedScanKeys.push(x.scanKey);
          }
        });
        usedScanKeys.forEach((sk) => {
          const pfx = usedScanKeys.length > 1 ? `${sk} · ` : "";
          const pageA = filtered.filter((x) => x.scanKey === sk && x.page === "A");
          const pageB = filtered.filter((x) => x.scanKey === sk && x.page === "B");
          if (pageA.length) lines.push(`    ${pfx}Page A: ` + pageA.map(fmtIt).join(" | "));
          if (pageB.length) lines.push(`    ${pfx}Page B: ` + pageB.map(fmtIt).join(" | "));
        });
      } else {
        const fmtD = (x) => `${x.chShort.startsWith("U") ? x.chShort : ("Ch" + x.chShort)} ${x.fn}=${x.v}${x.hint ? "(" + x.hint + ")" : ""}${isDelta && x.prevV !== null ? " [dari " + x.prevV + "]" : ""}`;
        lines.push("    " + filtered.map(fmtD).join(" | "));
      }
    });
  });

  return lines.join("\n") + "\n";
}

function renderMixerGuideModal() {
  if (!mixerGuide.open) return;
  const selEl = $("#mgCueSelect");
  if (selEl) {
    selEl.innerHTML = "";
    mixerGuide.sourceButtons.forEach((b, i) => {
      selEl.add(new Option(`${i + 1}. ${b.name} (${getCueTargetShortLabel(b.target)} · ${b.steps.length} Step)`, String(i)));
    });
    selEl.value = String(clamp(mixerGuide.selectedIdx, 0, Math.max(0, mixerGuide.sourceButtons.length - 1)));
  }

  const btn = getMixerGuideActiveCue();
  if (!btn) return;
  const steps = getMixerGuideSteps(btn);
  const isBaked = !!(mixerGuide.bakedStepsOverride && mixerGuide.bakedStepsOverride.btnId === btn.id);
  const effMask = getEffectiveMixerCueMask(btn, isBaked);
  mixerGuide.stepIdx = clamp(mixerGuide.stepIdx, 0, Math.max(0, steps.length - 1));
  const curStep = steps[mixerGuide.stepIdx];
  const prevStep = mixerGuide.stepIdx > 0 ? steps[mixerGuide.stepIdx - 1] : null;
  const isDelta = mixerGuide.stepIdx > 0 && mixerGuide.deltaOnly;

  // Toggle buttons state
  if ($("#mgAddExternalBtn")) $("#mgAddExternalBtn").classList.toggle("hidden", !mixerGuide.isExternalImport);
  if ($("#mgFmtScan")) $("#mgFmtScan").setAttribute("aria-pressed", String(mixerGuide.format === "scan"));
  if ($("#mgFmtDmx"))  $("#mgFmtDmx").setAttribute("aria-pressed", String(mixerGuide.format === "dmx"));
  if ($("#chkMgHideZero")) $("#chkMgHideZero").checked = !!mixerGuide.hideZero;
  if ($("#chkMgDelta"))    $("#chkMgDelta").checked = !!mixerGuide.deltaOnly;
  if ($("#btnMgPreview3D")) {
    $("#btnMgPreview3D").setAttribute("aria-pressed", String(mixerGuide.preview3d));
    $("#btnMgPreview3D").textContent = mixerGuide.preview3d ? "👁 Pratinjau 3D: ON" : "👁 Lihat di 3D";
  }

  // Show FX Split helper if Cue has active dynamicFx and Mask allows FX
  const fxSplitBar = $("#mgFxSplitBar");
  if (fxSplitBar) {
    const canSplit = !!(btn.dynamicFx && !(btn.mask && btn.mask.fx === false) && (btn.dynamicFx.patActive || btn.dynamicFx.parPatActive || btn.dynamicFx.strobePatActive || btn.dynamicFx.chaseActive));
    fxSplitBar.classList.toggle("hidden", !canSplit);
  }

  if ($("#btnMgResetSplit")) {
    $("#btnMgResetSplit").classList.toggle("hidden", !isBaked);
  }
  // Step counter, mixer SPEED/CROSS hint & done checkbox
  const doneKey = `${mixerGuide.selectedIdx}:${mixerGuide.stepIdx}`;
  const isDone = !!mixerGuide.checkedSteps[doneKey];
  if ($("#mgStepTitle")) {
    const fTxt = Number(curStep.time || 0).toFixed(curStep.time % 1 === 0 ? 1 : 2);
    const hTxt = Number(curStep.hold ?? 0).toFixed((curStep.hold ?? 0) % 1 === 0 ? 1 : 2);
    $("#mgStepTitle").textContent = `STEP ${mixerGuide.stepIdx + 1} / ${steps.length} · Fade ${fTxt}s · Tahan ${hTxt}s`;
  }
  if ($("#mgMixerTimingHint")) {
    $("#mgMixerTimingHint").textContent = formatMixerTimingHint(btn, curStep, steps.length, isBaked);
  }
  if ($("#btnMgPrev")) $("#btnMgPrev").disabled = mixerGuide.stepIdx <= 0;
  if ($("#btnMgNext")) $("#btnMgNext").disabled = mixerGuide.stepIdx >= steps.length - 1;
  if ($("#chkMgStepDone")) $("#chkMgStepDone").checked = isDone;

  // Build easy-to-read cards per fixture in Target
  const host = $("#mgStepCardsHost");
  if (!host) return;
  host.innerHTML = "";
  const targetIndices = resolveCueTargetIndices(btn.target || "all");
  const useScan = mixerGuide.format === "scan";

  if (!targetIndices.length) {
    const emptyMsg = document.createElement("div");
    emptyMsg.className = "p-3 rounded-xl border border-dashed t-line text-center text-xs t-mute";
    emptyMsg.textContent = `Tidak ada lampu di Rig saat ini yang cocok dengan target "${getCueTargetShortLabel(btn.target)}".`;
    host.appendChild(emptyMsg);
    syncMixerPreviewTo3D();
    return;
  }

  targetIndices.forEach((fxIdx) => {
    const f = state.fx[fxIdx];
    if (!f) return;
    const addrStr = (state.maxCh > 512 || f.addr > 512) ? formatDmxChShort(f.addr) : String(f.addr).padStart(3, "0");
    const { scanKeys, stepDim, items } = computeMixerFixtureStepRows(f, fxIdx, curStep.state[fxIdx], prevStep ? prevStep.state[fxIdx] : null, effMask);
    const filtered = filterMixerGuideItems(items, f, stepDim, isDelta);

    const card = document.createElement("div");
    card.className = "p-2.5 rounded-xl border t-panel-2 space-y-1.5" + (isDone ? " opacity-70" : "");

    const scanHdrLbl = scanKeys.length > 1 ? `${scanKeys[0]}–${scanKeys[scanKeys.length - 1]}` : scanKeys[0];
    const head = document.createElement("div");
    head.className = "flex flex-wrap items-center justify-between gap-1.5 pb-1 border-t-0 border-b t-line";
    const headTitle = document.createElement("span");
    headTitle.className = "text-xs font-bold t-ink";
    headTitle.textContent = `🎛 ${scanHdrLbl} · L${fxIdx + 1} ${getProfileShortName(getFixtureProfile(f))}`;
    const headAddr = document.createElement("span");
    headAddr.className = "text-[10.5px] font-mono px-1.5 py-0.5 rounded t-bg border t-line";
    headAddr.style.color = "var(--cyan)";
    headAddr.textContent = `Add ${addrStr}`;
    head.append(headTitle, headAddr);
    card.appendChild(head);

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "text-[11px] t-mute italic";
      empty.textContent = !items.length
        ? "Tidak diubah oleh Mask Cue — biarkan fader tetap."
        : (isDelta ? "Tetap — tidak perlu diubah" : "Semua fader 0 (lampu padam di step ini).");
      card.appendChild(empty);
      host.appendChild(card);
      return;
    }

    const renderGroupRows = (titleTxt, rowList) => {
      if (!rowList.length) return;
      if (titleTxt) {
        const sub = document.createElement("div");
        sub.className = "text-[10px] font-bold uppercase tracking-wider t-mute pt-0.5";
        sub.textContent = titleTxt;
        card.appendChild(sub);
      }
      const grid = document.createElement("div");
      grid.className = "grid grid-cols-1 sm:grid-cols-2 gap-1";
      rowList.forEach((x) => {
        const pill = document.createElement("div");
        pill.className = "flex items-center justify-between gap-2 px-2 py-1 rounded-lg t-bg border t-line text-[11px] font-mono";
        const keyTxt = useScan ? `F${x.faderOnPage}` : (x.chShort.startsWith("U") ? x.chShort : ("Ch" + x.chShort));

        const leftSpan = document.createElement("span");
        leftSpan.className = "truncate";
        const keyStrong = document.createElement("strong");
        keyStrong.style.color = "var(--cyan)";
        keyStrong.textContent = keyTxt;
        leftSpan.append(keyStrong, document.createTextNode(" " + x.fn));
        if (x.hint) {
          const hintSpan = document.createElement("span");
          hintSpan.className = "text-[10px]";
          hintSpan.style.color = "var(--acc)";
          hintSpan.textContent = ` (${x.hint})`;
          leftSpan.appendChild(hintSpan);
        }

        const rightSpan = document.createElement("span");
        rightSpan.className = "shrink-0 font-bold t-ink";
        if (isDelta && x.prevV !== null) {
          const prevSpan = document.createElement("span");
          prevSpan.className = "t-mute text-[10px] mr-1";
          prevSpan.textContent = `${x.prevV}→`;
          rightSpan.appendChild(prevSpan);
        }
        rightSpan.appendChild(document.createTextNode(String(x.v)));

        pill.append(leftSpan, rightSpan);
        grid.appendChild(pill);
      });
      card.appendChild(grid);
    };

    if (useScan) {
      const usedScanKeys = [];
      const usedScanSeen = new Set();
      filtered.forEach((x) => {
        if (!usedScanSeen.has(x.scanKey)) {
          usedScanSeen.add(x.scanKey);
          usedScanKeys.push(x.scanKey);
        }
      });
      usedScanKeys.forEach((sk) => {
        const pfx = usedScanKeys.length > 1 ? `${sk} · ` : "";
        renderGroupRows(`${pfx}Page A (Fader 1–8)`, filtered.filter((x) => x.scanKey === sk && x.page === "A"));
        renderGroupRows(`${pfx}Page B (Fader 9–16)`, filtered.filter((x) => x.scanKey === sk && x.page === "B"));
      });
    } else {
      renderGroupRows("", filtered);
    }

    host.appendChild(card);
  });

  syncMixerPreviewTo3D();
}
