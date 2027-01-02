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

function shouldClearLookForTargets(targetIndices, isFlashOrMomentary, prio = "ltp") {
  if (isFlashOrMomentary || prio === "super" || !liveOverride.look) return false;
  if (liveOverride.look === "park") {
    return Array.isArray(targetIndices) && targetIndices.some((i) => state.fx[i] && state.fx[i].type === "beam");
  }
  return true;
}

function captureCurrentLiveForCueFrom(targetSet = null) {
  const fxTime = getFxTimeSec(activeNowSec);
  const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
  const isBlindFreeze = isBlindNow && typeof faderBlindMode !== "undefined" && faderBlindMode === "freeze" &&
    typeof blindHoldEff !== "undefined" && Array.isArray(blindHoldEff) && blindHoldEff.length === state.fx.length;
  const srcFx = (isBlindNow && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length)
    ? blindBaseFx
    : state.fx;
  return srcFx.map((f, i) => {
    if ((!targetSet || targetSet.has(i)) && typeof computeEffectiveFixtureOutput === "function") {
      const eff = isBlindFreeze
        ? Object.assign({}, blindHoldEff[i])
        : computeEffectiveFixtureOutput(i, f, fxTime, true, false, true, isBlindNow ? "live_base" : null);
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
  if (sl.isFlash || sl.isSwop || sl.isTemp || sl.isPreload || !sl.curBtn || !isCueSlotMibEnabled(sl.curBtn)) return;

  const cfg = (state && state.mibCfg) || makeDefaultMibCfg();
  const btn = sl.curBtn;
  const step = btn.steps && btn.steps[sl.stepIdx];
  const effBits = typeof getSlotEffectiveAttrBits === "function" ? getSlotEffectiveAttrBits(sl) : attrMaskObjToBits(btn.mask);
  if (!step || !(effBits & ATTR_BIT_DIM)) return;
  const mk = attrBitsToMaskObj(effBits);

  const padMs = clamp(Math.round(cfg.shutterPadMs || 180), 100, 350);
  for (let k = 0; k < sl.targetIndices.length; k++) {
    const i = sl.targetIndices[k];
    const f = state.fx[i];
    if (!f || f.type !== "beam") continue;
    const a = (sl.fromSnap && sl.fromSnap[i]) || makeFixtureState(f);
    const b = (step.state && step.state[i]) || a;
    const wasDark = isCueEntry ? !!(sl.wasDarkByFx && sl.wasDarkByFx[i]) : ((a.dim ?? 0) <= 3);
    const hasDynPhaser = !!(mk.fx && btn.dynamicFx && btn.dynamicFx.phaserActive && btn.dynamicFx.phaser);
    const hasDynPhaserDim = !!(hasDynPhaser && btn.dynamicFx.phaser.attrs && btn.dynamicFx.phaser.attrs.dim);
    const hasDynPixelMap = !!(mk.fx && btn.dynamicFx && btn.dynamicFx.pixelMapActive && btn.dynamicFx.pixelMap && btn.dynamicFx.pixelMap.beamMode !== "skip");
    const targetDim = (hasDynPhaserDim || hasDynPixelMap) ? Math.max(b.dim ?? 0, 255) : (b.dim ?? 0);
    if (targetDim <= 3) continue;

    const hasDynPat = !!(mk.fx && btn.dynamicFx && btn.dynamicFx.patActive && btn.dynamicFx.pp);
    const dPan = mk.pos ? Math.abs((b.pan ?? a.pan) - a.pan) : 0;
    const dTilt = mk.pos ? Math.abs((b.tilt ?? a.tilt) - a.tilt) : 0;
    let maxDeltaPt = Math.max(dPan, dTilt);
    if (hasDynPat) {
      const pp = btn.dynamicFx.pp;
      maxDeltaPt += Math.max(pp.panSize ?? pp.size ?? 0, pp.tiltSize ?? pp.size ?? 0) * 0.6;
    }
    if (hasDynPhaser && mk.pos && btn.dynamicFx.phaser.attrs && btn.dynamicFx.phaser.attrs.pt) {
      const phCfgMib = btn.dynamicFx.phaser;
      const phSteps = phCfgMib.steps || [];
      const isPhAbs = phCfgMib.ptMode === "abs";
      let phSpan = 0;
      for (let ps = 0; ps < phSteps.length; ps++) {
        const sp = Number(phSteps[ps].pan) || 0;
        const st = Number(phSteps[ps].tilt) || 0;
        const dp = isPhAbs ? Math.abs(sp - (a.pan ?? 128)) : Math.abs(sp);
        const dt = isPhAbs ? Math.abs(st - (a.tilt ?? 108)) : Math.abs(st);
        phSpan = Math.max(phSpan, dp, dt);
      }
      maxDeltaPt += isPhAbs ? Math.min(255, phSpan) : Math.min(127, phSpan * 0.65);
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

function _assignCueSlotSweepDelays(sl) {
  const hasTiming = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
  if (!sl || sl.isFlash || sl.isSwop || sl.isTemp || !hasTiming || typeof fillMatricksDelaysByFixture !== "function") {
    if (sl) {
      sl.sweepDelaysByFx = null;
      sl.sweepMaxDelayMs = 0;
      sl.sweepTimingMode = "delay";
      sl.sweepPerFxFadeMs = 0;
      sl.sweepFadeDurByFx = null;
    }
    return;
  }
  if (!Array.isArray(sl.targetIndices) || sl.targetIndices.length <= 1) {
    sl.sweepDelaysByFx = null;
    sl.sweepMaxDelayMs = 0;
    sl.sweepTimingMode = "delay";
    sl.sweepPerFxFadeMs = 0;
    sl.sweepFadeDurByFx = null;
    return;
  }
  const cfg = typeof getActiveSweepMatricksCfg === "function" ? getActiveSweepMatricksCfg(true) : null;
  const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
  const hasCustomOrd = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(isBlindNow);
  const orderedTgt = (hasCustomOrd && typeof orderFixtureIndicesByLayout === "function")
    ? orderFixtureIndicesByLayout(sl.targetIndices, isBlindNow)
    : sl.targetIndices;
  const curStep = (sl.curBtn && Array.isArray(sl.curBtn.steps)) ? sl.curBtn.steps[sl.stepIdx || 0] : null;
  const stepFadeSec = (curStep && sl.curBtn && sl.curBtn.curve !== "snap") ? Math.max(0, Number(curStep.time) || 0) : 0;
  const res = fillMatricksDelaysByFixture(orderedTgt, cfg, sl.sweepDelaysByFx || null, {
    preserveOrder: hasCustomOrd,
    fadeSec: stepFadeSec
  });
  sl.sweepDelaysByFx = res.maxDelayMs > 0 ? res.delaysByFx : null;
  sl.sweepMaxDelayMs = res.maxDelayMs || 0;
  sl.sweepTimingMode = res.timingMode || "delay";
  sl.sweepPerFxFadeMs = res.perFxFadeMs || 0;
  sl.sweepFadeDurByFx = res.fadeDurByFx || null;
}

// Fase 1 v14.0 (Release Mask): Latch atribut yang bit Release Mask-nya TIDAK dicentang agar tetap bertahan di nilai terakhir.
// Blind Guard: saat faderBlind === true, tulis ke blindBaseFx (bukan state.fx) agar staging Blind tidak korup!
function latchUnmaskedAttributesOnSlotRelease(slot) {
  if (!slot || !slot.curBtn || slot.isFlash || slot.isSwop || slot.isTemp) return false;
  const relBits = typeof normalizeReleaseMaskBits === "function"
    ? normalizeReleaseMaskBits(slot.curBtn.releaseMaskBits)
    : ATTR_BIT_ALL;
  if (relBits === ATTR_BIT_ALL) return false;
  const effBits = typeof getSlotEffectiveAttrBits === "function"
    ? getSlotEffectiveAttrBits(slot)
    : attrMaskObjToBits(slot.curBtn.mask);
  const latchBits = effBits & (~relBits) & (ATTR_BIT_DIM | ATTR_BIT_POS | ATTR_BIT_COL | ATTR_BIT_BEAM);
  if (!latchBits) return false;

  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  const targetArr = (isBlind && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx))
    ? blindBaseFx
    : state.fx;
  if (!Array.isArray(targetArr) || !Array.isArray(slot.targetIndices) || !slot.targetIndices.length) return false;

  const fxTime = getFxTimeSec(activeNowSec);
  let latchedAny = false;
  for (let k = 0; k < slot.targetIndices.length; k++) {
    const i = slot.targetIndices[k];
    const dst = targetArr[i];
    if (!dst) continue;
    let src = null;
    if (!isBlind && state.fx[i] && typeof computeEffectiveFixtureOutput === "function") {
      src = computeEffectiveFixtureOutput(i, state.fx[i], fxTime, true, false, true);
    } else if (isBlind && blindBaseFx && blindBaseFx[i] && typeof computeEffectiveFixtureOutput === "function") {
      src = computeEffectiveFixtureOutput(i, blindBaseFx[i], fxTime, true, false, true, "live_base");
    } else if (slot.curOutput && slot.curOutput[i]) {
      src = slot.curOutput[i];
    }
    if (!src) continue;

    if (latchBits & ATTR_BIT_DIM) {
      dst.dim = clamp(Math.round(src.dim ?? dst.dim ?? 0), 0, 255);
      if (dst.type === "beam" && src.ringDim !== undefined) dst.ringDim = clamp(Math.round(src.ringDim), 0, 255);
      latchedAny = true;
    }
    if ((latchBits & ATTR_BIT_POS) && dst.type === "beam") {
      dst.pan = clamp(Number(src.pan ?? dst.pan ?? 127.5), 0, 255);
      dst.tilt = clamp(Number(src.tilt ?? dst.tilt ?? 108), 0, 255);
      if (src.ptSpeed !== undefined) dst.ptSpeed = clamp(Math.round(src.ptSpeed), 0, 255);
      latchedAny = true;
    }
    if (latchBits & ATTR_BIT_COL) {
      if (dst.type === "beam") {
        dst.col = clamp(Math.round(src.col ?? dst.col ?? 0), 0, 255);
      } else {
        dst.r = clamp(Math.round(src.r ?? dst.r ?? 0), 0, 255);
        dst.g = clamp(Math.round(src.g ?? dst.g ?? 0), 0, 255);
        dst.b = clamp(Math.round(src.b ?? dst.b ?? 0), 0, 255);
        if (dst.type === "par") dst.w = clamp(Math.round(src.w ?? dst.w ?? 0), 0, 255);
      }
      latchedAny = true;
    }
    if (latchBits & ATTR_BIT_BEAM) {
      if (dst.type === "beam") {
        if (src.gobo !== undefined) dst.gobo = clamp(Math.round(src.gobo), 0, 255);
        if (src.prism !== undefined) dst.prism = clamp(Math.round(src.prism), 0, 255);
        if (src.prot !== undefined) dst.prot = clamp(Math.round(src.prot), 0, 255);
        if (src.prism2 !== undefined) dst.prism2 = clamp(Math.round(src.prism2), 0, 255);
        if (src.zoom !== undefined) dst.zoom = clamp(Math.round(src.zoom), 0, 255);
        if (src.focus !== undefined) dst.focus = clamp(Math.round(src.focus), 0, 255);
        if (src.fx !== undefined) dst.fx = clamp(Math.round(src.fx), 0, 255);
        if (src.strobe !== undefined) dst.strobe = clamp(Math.round(src.strobe), 0, 255);
        if (src.ringCol !== undefined) dst.ringCol = clamp(Math.round(src.ringCol), 0, 255);
        if (src.ringFx !== undefined) dst.ringFx = clamp(Math.round(src.ringFx), 0, 255);
      } else {
        if (src.strobe !== undefined) dst.strobe = clamp(Math.round(src.strobe), 0, 255);
        if (src.macro !== undefined) dst.macro = clamp(Math.round(src.macro), 0, 255);
        if (src.speed !== undefined) dst.speed = clamp(Math.round(src.speed), 0, 255);
        if (src.aux1 !== undefined) dst.aux1 = clamp(Math.round(src.aux1), 0, 255);
      }
      latchedAny = true;
    }
  }
  if (latchedAny && !isBlind) {
    if (typeof syncFadersAndRig === "function") syncFadersAndRig();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof persist === "function") persist();
  }
  return latchedAny;
}

function queueSmoothReleaseForSlot(slot, opts = null) {
  if (!slot || !slot.curOutput) return;
  const isTimedFlashRel = !!(opts && opts.isTimedFlashRelease) || !!slot.isTimedFlash;
  let relSec = Number(state.buskFadeSec || 0);
  if (isTimedFlashRel && relSec <= 0.02) {
    const st0 = (slot.curBtn && Array.isArray(slot.curBtn.steps) && slot.curBtn.steps[0]) ? slot.curBtn.steps[0] : null;
    const stepRel = (st0 && Number(st0.time) > 0.05) ? Number(st0.time) : 0.6;
    relSec = clamp(stepRel, 0.15, 6);
  }
  let durMs = Math.round(relSec * 1000);
  const hasTiming = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
  if (durMs <= 20 && !hasTiming) return;
  const fxTime = getFxTimeSec(activeNowSec);
  const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
  const effBits = typeof getSlotEffectiveAttrBits === "function"
    ? getSlotEffectiveAttrBits(slot)
    : attrMaskObjToBits(slot.curBtn && slot.curBtn.mask);
  const relMaskBits = (!isTimedFlashRel && typeof normalizeReleaseMaskBits === "function")
    ? normalizeReleaseMaskBits(slot.curBtn && slot.curBtn.releaseMaskBits)
    : ATTR_BIT_ALL;
  const relAttrBits = effBits & relMaskBits & ATTR_BIT_ALL;
  if (!relAttrBits) return;
  const isSuperBand = (getCuePriorityRank(slot.curBtn && slot.curBtn.priority) >= 4) || !!slot.isSwop;
  const fromByFx = {};
  slot.targetIndices.forEach((i) => {
    const f = (isBlindNow && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx[i])
      ? blindBaseFx[i]
      : state.fx[i];
    if (f && typeof computeEffectiveFixtureOutput === "function") {
      fromByFx[i] = Object.assign({}, makeFixtureState(f), computeEffectiveFixtureOutput(i, f, fxTime, true, false, false, isBlindNow ? "live_base" : null));
    } else if (slot.curOutput[i]) {
      fromByFx[i] = Object.assign({}, slot.curOutput[i]);
    }
  });
  let delaysByFx = null;
  let maxDelayMs = 0;
  let fadeDurByFx = null;
  let totalMs = durMs;
  if (hasTiming && typeof fillMatricksDelaysByFixture === "function" && slot.targetIndices.length > 1) {
    const cfg = typeof getActiveSweepMatricksCfg === "function" ? getActiveSweepMatricksCfg(true) : null;
    const hasCustomOrd = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(isBlindNow);
    const orderedTgt = (hasCustomOrd && typeof orderFixtureIndicesByLayout === "function")
      ? orderFixtureIndicesByLayout(slot.targetIndices, isBlindNow)
      : slot.targetIndices;
    const sw = fillMatricksDelaysByFixture(orderedTgt, cfg, null, { preserveOrder: hasCustomOrd, fadeSec: relSec });
    if (sw.maxDelayMs > 0) {
      delaysByFx = sw.delaysByFx;
      maxDelayMs = sw.maxDelayMs;
      if (sw.timingMode === "overlap") {
        durMs = Math.round(sw.perFxFadeMs || durMs);
        fadeDurByFx = sw.fadeDurByFx || null;
        totalMs = Math.max(Math.round(relSec * 1000), durMs + maxDelayMs);
      } else {
        totalMs = durMs + maxDelayMs;
      }
    }
  }
  if (durMs <= 20 && maxDelayMs <= 0) return;
  cueReleaseTransitions.push({
    t0Ms: activeNowMs || performance.now(),
    durMs,
    maxDelayMs,
    totalMs,
    delaysByFx,
    fadeDurByFx,
    fromByFx,
    relAttrBits,
    isSuperBand,
    isTimedFlashRelease: isTimedFlashRel
  });
  if (cueReleaseTransitions.length > 8) cueReleaseTransitions.shift();
}

function syncCueRunnerBadges() {
  const hasBankMode = cueSlots.some((s) => s.mode === "bank");
  if ($("#btnPlayAll")) {
    $("#btnPlayAll").setAttribute("aria-pressed", String(hasBankMode));
  }
  const anyPaused = cueSlots.some((s) => s.paused);
  if ($("#btnCuePause")) {
    $("#btnCuePause").textContent = anyPaused ? "▶ Lanjut" : "⏸ Jeda";
    $("#btnCuePause").setAttribute("aria-pressed", String(anyPaused));
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
}

function stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true, opts = null) {
  const fromAutoload = !!(opts && opts.fromAutoload);
  const fromSuperScene = !!(opts && opts.fromSuperScene);
  if (fromSuperScene) {
    // Isolasi kepemilikan Super Scene: JANGAN pernah matikan Cue manual operator atau Autoload aktif!
    const alOwners = _autoloadOwnersByTarget.get(btnId);
    if (_manualCueIds.has(btnId) || (alOwners && alOwners.size > 0)) return;
  } else {
    _manualCueIds.delete(btnId);
    _autoloadOwnersByTarget.delete(btnId);
  }
  const idx = cueSlots.findIndex((s) => s.btnId === btnId);
  if (idx < 0) {
    releaseAutoloadsForParent(btnId, useSmoothRelease);
    if (cueTempValues && cueTempValues[btnId]) {
      cueTempValues[btnId] = 0;
      if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(btnId);
    }
    return;
  }
  const targetSlot = cueSlots[idx];
  const allowSmoothRel = useSmoothRelease && (targetSlot.isTimedFlash || (!targetSlot.isFlash && !targetSlot.isSwop && !targetSlot.isTemp));
  if (allowSmoothRel) {
    queueSmoothReleaseForSlot(targetSlot, targetSlot.isTimedFlash ? { isTimedFlashRelease: true } : null);
  }
  if (!fromSuperScene) latchUnmaskedAttributesOnSlotRelease(targetSlot);
  const removed = cueSlots.splice(idx, 1)[0];
  releaseAutoloadsForParent(btnId, useSmoothRelease);
  if (removed && removed.isTemp && cueTempValues) {
    cueTempValues[btnId] = 0;
    if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(btnId);
  }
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
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
}

function stopPlayback(updateStatusMsg = true, useSmoothRelease = true) {
  if (play) play = null;
  clearAutoloadRuntimeTracking();
  if (typeof cancelAllLiveMacros === "function" && !(typeof _inMacroStepExecDepth !== "undefined" && _inMacroStepExecDepth > 0)) {
    cancelAllLiveMacros(true);
  }
  if (cueTempValues) {
    const tKeys = Object.keys(cueTempValues);
    for (let k = 0; k < tKeys.length; k++) {
      cueTempValues[tKeys[k]] = 0;
      if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(tKeys[k]);
    }
  }
  if (!useSmoothRelease && cueReleaseTransitions.length) {
    cueReleaseTransitions = [];
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  }
  if (cueSlots.length) {
    if (useSmoothRelease) {
      cueSlots.forEach((sl) => {
        if (sl && (sl.isTimedFlash || (!sl.isFlash && !sl.isSwop && !sl.isTemp))) {
          queueSmoothReleaseForSlot(sl, sl.isTimedFlash ? { isTimedFlashRelease: true } : null);
        }
        if (sl) latchUnmaskedAttributesOnSlotRelease(sl);
      });
    } else {
      cueSlots.forEach((sl) => { if (sl) latchUnmaskedAttributesOnSlotRelease(sl); });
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
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  }
}

// Fase 2 v14.0 (Avolites Include): Tarik isi Cue / Step ke Programmer (Live atau staging Blind)
// Berbeda dengan BlindEdit: TIDAK mengikat / mengubah Cue sumber, menghormati target & attrMask!
function includeCueToProgrammer(btnId, stepIdx = 0, opts = null) {
  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Include Cue ke Programmer")) {
    return false;
  }
  const found = findCueButtonAnywhere(btnId);
  if (!found || !found.btn || !Array.isArray(found.btn.steps) || !found.btn.steps.length) {
    showToast("Cue sumber tidak ditemukan untuk Include.", "warn");
    return false;
  }
  const btn = found.btn;
  const sIdx = clamp(Math.round(Number(stepIdx) || 0), 0, btn.steps.length - 1);
  const stepObj = btn.steps[sIdx];
  if (!stepObj || !Array.isArray(stepObj.state)) {
    showToast("Data Step Cue kosong.", "warn");
    return false;
  }
  const targetIndices = typeof resolveCueTargetIndices === "function"
    ? resolveCueTargetIndices(btn.target || "all")
    : state.fx.map((_, idx) => idx);
  if (!targetIndices.length) {
    showToast(`Tidak ada lampu cocok pada target "${getCueTargetShortLabel(btn.target || "all")}".`, "warn");
    return false;
  }

  let effBits = (btn.mask && typeof attrMaskObjToBits === "function")
    ? attrMaskObjToBits(btn.mask)
    : ATTR_BIT_ALL;
  if (opts && typeof opts.attrBits === "number") {
    effBits = effBits & (opts.attrBits & ATTR_BIT_ALL);
  }
  if (!effBits) {
    showToast(`Cue "${btn.name}" tidak memiliki atribut aktif untuk di-Include.`, "warn");
    return false;
  }

  const validTargetIndices = [];
  for (let k = 0; k < targetIndices.length; k++) {
    const fi = targetIndices[k];
    if (state.fx[fi] && stepObj.state[fi]) validTargetIndices.push(fi);
  }
  const hasAnyPullableDynamicFx = !!(
    (effBits & ATTR_BIT_FX) && btn.dynamicFx && typeof btn.dynamicFx === "object" && (
      (btn.dynamicFx.phaserActive && btn.dynamicFx.phaser) ||
      (btn.dynamicFx.pixelMapActive && btn.dynamicFx.pixelMap) ||
      (!isBlind && (
        (btn.dynamicFx.patActive && btn.dynamicFx.pp) ||
        (btn.dynamicFx.parPatActive && btn.dynamicFx.ppPar) ||
        (btn.dynamicFx.strobePatActive && btn.dynamicFx.ppStrobe) ||
        (btn.dynamicFx.chaseActive && btn.dynamicFx.chase)
      ))
    )
  );
  if (!validTargetIndices.length && !hasAnyPullableDynamicFx) {
    showToast(`Step S${sIdx + 1} pada Cue "${btn.name}" tidak memiliki data lampu yang cocok dengan rig saat ini.`, "warn");
    return false;
  }

  if (isBlind && typeof pushBlindUndo === "function") pushBlindUndo();
  else pushUndo();

  if (typeof clearEditStepPreview === "function") clearEditStepPreview();

  // Di mode Live, hentikan hanya slot Cue sumber (jika sedang jalan) agar editan programmer langsung terlihat.
  // Di mode Blind, DILARANG menyentuh cueSlots atau panggung Live!
  if (!isBlind && (!opts || opts.stopSourceIfRunning !== false) && isCueBtnRunning(btn.id)) {
    stopCueSlotByBtnId(btn.id, false, false);
  }

  let hasBeamT = false;
  let hasNonBeamT = false;
  for (let k = 0; k < validTargetIndices.length; k++) {
    const fCheck = state.fx[validTargetIndices[k]];
    if (!fCheck) continue;
    if (fCheck.type === "beam") hasBeamT = true;
    else hasNonBeamT = true;
  }
  const hasMixedTypes = hasBeamT && hasNonBeamT;
  const recCache = typeof getRecipeRgbwCached === "function" ? getRecipeRgbwCached(false) : null;
  const isNumOk = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

  for (let rank = 0; rank < validTargetIndices.length; rank++) {
    const fi = validTargetIndices[rank];
    const f = state.fx[fi];
    const st = stepObj.state[fi];
    if (!f || !st) continue;

    if (effBits & ATTR_BIT_DIM) {
      if (isNumOk(st.dim)) f.dim = Math.round(clamp(Number(st.dim), 0, 255));
      if (f.type === "beam" && isNumOk(st.ringDim)) f.ringDim = Math.round(clamp(Number(st.ringDim), 0, 255));
    }
    if ((effBits & ATTR_BIT_POS) && f.type === "beam") {
      if (isNumOk(st.pan)) f.pan = Number(clamp(Number(st.pan), 0, 255).toFixed(2));
      if (isNumOk(st.tilt)) f.tilt = Number(clamp(Number(st.tilt), 0, 255).toFixed(2));
      if (isNumOk(st.ptSpeed)) f.ptSpeed = Math.round(clamp(Number(st.ptSpeed), 0, 255));
    }
    if (effBits & ATTR_BIT_COL) {
      const recSlot = typeof resolveCueRecipeSlotForFixture === "function"
        ? resolveCueRecipeSlotForFixture(btn, stepObj, fi, f, rank, hasMixedTypes)
        : 0;
      if (f.type === "beam") {
        if (recSlot > 0 && typeof getRecipeBeamColDmx === "function") {
          f.col = getRecipeBeamColDmx(recSlot, f, false);
        } else if (isNumOk(st.col)) {
          f.col = Math.round(clamp(Number(st.col), 0, 255));
        }
        if (isNumOk(st.ringCol)) f.ringCol = Math.round(clamp(Number(st.ringCol), 0, 255));
      } else {
        if (recSlot === 1 && recCache) {
          f.r = recCache.rA; f.g = recCache.gA; f.b = recCache.bA; f.w = recCache.wA;
        } else if (recSlot === 2 && recCache) {
          f.r = recCache.rB; f.g = recCache.gB; f.b = recCache.bB; f.w = recCache.wB;
        } else {
          if (isNumOk(st.r)) f.r = Math.round(clamp(Number(st.r), 0, 255));
          if (isNumOk(st.g)) f.g = Math.round(clamp(Number(st.g), 0, 255));
          if (isNumOk(st.b)) f.b = Math.round(clamp(Number(st.b), 0, 255));
          if (isNumOk(st.w)) f.w = Math.round(clamp(Number(st.w), 0, 255));
        }
      }
    }
    if (effBits & ATTR_BIT_BEAM) {
      if (isNumOk(st.strobe)) f.strobe = Math.round(clamp(Number(st.strobe), 0, 255));
      if (f.type === "beam") {
        if (isNumOk(st.gobo)) f.gobo = Math.round(clamp(Number(st.gobo), 0, 255));
        if (isNumOk(st.prism)) f.prism = Math.round(clamp(Number(st.prism), 0, 255));
        if (isNumOk(st.prot)) f.prot = Math.round(clamp(Number(st.prot), 0, 255));
        if (isNumOk(st.prism2)) f.prism2 = Math.round(clamp(Number(st.prism2), 0, 255));
        if (isNumOk(st.fx)) f.fx = Math.round(clamp(Number(st.fx), 0, 255));
        if (isNumOk(st.zoom)) f.zoom = Math.round(clamp(Number(st.zoom), 0, 255));
        if (isNumOk(st.focus)) f.focus = Math.round(clamp(Number(st.focus), 0, 255));
        if (isNumOk(st.ringFx)) f.ringFx = Math.round(clamp(Number(st.ringFx), 0, 255));
      } else {
        if (isNumOk(st.macro)) f.macro = Math.round(clamp(Number(st.macro), 0, 255));
        if (isNumOk(st.speed)) f.speed = Math.round(clamp(Number(st.speed), 0, 255));
        if (isNumOk(st.aux1)) f.aux1 = Math.round(clamp(Number(st.aux1), 0, 255));
      }
    }
    if (effBits === ATTR_BIT_ALL && Array.isArray(st.rawCh)) {
      f.rawCh = st.rawCh.slice(0, 32).map((rv) => isNumOk(rv) ? Math.round(clamp(Number(rv), 0, 255)) : 0);
    }
    f.reset = 0;
    f.lamp = 0;
  }

  // Tarik dynamicFx / Phaser tertanam secara aman (di mode Blind hanya Phaser yang terisolasi sandbox)
  const pulledFx = [];
  let skippedLiveFxInBlind = false;
  if ((effBits & ATTR_BIT_FX) && btn.dynamicFx && typeof btn.dynamicFx === "object") {
    const dfx = btn.dynamicFx;
    if (dfx.phaserActive && dfx.phaser && typeof clonePhaserObj === "function") {
      state.phaser = clonePhaserObj(dfx.phaser);
      if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
      if (typeof requestFxStart === "function") requestFxStart("phaser", false);
      pulledFx.push("Phaser");
    }
    if (dfx.pixelMapActive && dfx.pixelMap && typeof clonePixelMapObj === "function") {
      state.pixelMap = clonePixelMapObj(dfx.pixelMap);
      if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
      if (typeof requestFxStart === "function") requestFxStart("pixelMap", false);
      pulledFx.push("Pixel Map");
    }
    const hasClassicFx = !!(
      (dfx.patActive && dfx.pp) ||
      (dfx.parPatActive && dfx.ppPar) ||
      (dfx.strobePatActive && dfx.ppStrobe) ||
      (dfx.chaseActive && dfx.chase)
    );
    if (hasClassicFx) {
      if (!isBlind) {
        if (dfx.patActive && dfx.pp) {
          Object.assign(state.pp, dfx.pp);
          if (typeof requestFxStart === "function") requestFxStart("beam", false);
          pulledFx.push("Beam FX");
        }
        if (dfx.parPatActive && dfx.ppPar) {
          Object.assign(state.ppPar, dfx.ppPar);
          if (typeof requestFxStart === "function") requestFxStart("par", false);
          pulledFx.push("Par FX");
        }
        if (dfx.strobePatActive && dfx.ppStrobe) {
          Object.assign(state.ppStrobe, dfx.ppStrobe);
          if (typeof requestFxStart === "function") requestFxStart("strobe", false);
          pulledFx.push("Strobe FX");
        }
        if (dfx.chaseActive && dfx.chase) {
          Object.assign(state.chase, dfx.chase);
          if (typeof requestFxStart === "function") requestFxStart("chase", false);
          pulledFx.push("Chase");
        }
      } else {
        skippedLiveFxInBlind = true;
      }
    }
  }

  // Otomatis pilih lampu target ke dalam sel agar operator bisa langsung Fader / Fan / Align
  const selTargets = validTargetIndices.length ? validTargetIndices : targetIndices;
  if (!opts || opts.selectTargets !== false) {
    sel = new Set(selTargets);
    if (typeof renderedFaderMode !== "undefined") renderedFaderMode = "";
  }

  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof renderColorSwatches === "function") renderColorSwatches();
  if (typeof syncSelectionUI === "function") syncSelectionUI();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncPatternUI === "function") syncPatternUI();
  if (typeof syncChaseUI === "function") syncChaseUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (isBlind) {
    if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
    if (typeof syncBlindBarUI === "function") syncBlindBarUI();
  } else {
    persist();
  }
  if (typeof renderCueList === "function") renderCueList();
  if (!opts || opts.switchToFader !== false) {
    if (typeof switchTab === "function") switchTab("ctrl");
  }

  const maskTxt = typeof formatAttrBitsShort === "function" ? formatAttrBitsShort(effBits) : "ALL";
  const fxNote = pulledFx.length ? ` + ${pulledFx.join("/")}` : "";
  const blindNote = isBlind
    ? (skippedLiveFxInBlind ? " (Blind · FX klasik live ditahan aman)" : " (staging Blind)")
    : "";
  const appliedCount = validTargetIndices.length;
  pushSystemLog(`📥 Include "${btn.name}" S${sIdx + 1} -> ${appliedCount} lampu [${maskTxt}]${fxNote}${blindNote}.`);
  showToast(`📥 Include "${btn.name}" (S${sIdx + 1}) → ${appliedCount} lampu terpilih [${maskTxt}]${fxNote}${blindNote}.`, "ok");
  return { ok: true, count: appliedCount, effBits, pulledFx, skippedLiveFxInBlind, isBlind };
}

// Registry & Pelepasan Darurat Semua Tombol Sentuh Momentary (Swop / Flash / Impact)
// Mencegah Swop/Flash nyangkut permanen saat window blur, notifikasi masuk, pindah tab/bank, atau DOM rebuild!
const _momentaryTouchReleaseSet = new Set();

function releaseAllMomentaryTouchAndSlots() {
  if (_momentaryTouchReleaseSet.size) {
    const cbs = Array.from(_momentaryTouchReleaseSet);
    _momentaryTouchReleaseSet.clear();
    for (let k = 0; k < cbs.length; k++) {
      try { cbs[k](); } catch (err) {}
    }
  }
  let changed = false;
  if (Array.isArray(cueSlots) && cueSlots.length) {
    const before = cueSlots.length;
    const droppedMom = [];
    for (let k = 0; k < cueSlots.length; k++) {
      const sl = cueSlots[k];
      if (sl && (sl.isFlash || sl.isSwop || sl.isTimedFlash)) {
        if (sl.isTimedFlash) {
          queueSmoothReleaseForSlot(sl, { isTimedFlashRelease: true });
        }
        droppedMom.push({ btnId: sl.btnId, isTimed: !!sl.isTimedFlash });
      }
    }
    cueSlots = cueSlots.filter((sl) => !(sl && (sl.isFlash || sl.isSwop || sl.isTimedFlash)));
    for (let d = 0; d < droppedMom.length; d++) {
      releaseAutoloadsForParent(droppedMom[d].btnId, droppedMom[d].isTimed);
    }
    if (cueSlots.length !== before) {
      changed = true;
      syncPrimaryCueRunnerRef();
      syncCueRunnerBadges();
      syncCueListRunningStates();
    }
  }
  if (typeof flashState !== "undefined" && flashState) {
    ["blinder", "strobe", "beamhit"].forEach((k) => {
      if (flashState[k]) { flashState[k] = false; changed = true; }
    });
    if (typeof syncFlashBadge === "function") syncFlashBadge();
  }
  if (typeof liveImpact !== "undefined" && liveImpact) {
    ["bohold", "buildup", "drophit"].forEach((k) => {
      if (liveImpact[k]) { liveImpact[k] = false; changed = true; }
    });
    if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
  }
  if (typeof groupBlinderActive === "object" && groupBlinderActive) {
    const gKeys = Object.keys(groupBlinderActive);
    if (gKeys.length) {
      gKeys.forEach((k) => { delete groupBlinderActive[k]; });
      changed = true;
      if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
      if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
    }
  }
  if (typeof document !== "undefined" && document.querySelectorAll) {
    document.querySelectorAll(".is-flashing").forEach((el) => el.classList.remove("is-flashing"));
  }
  if (changed) {
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  }
}

function startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlashOrOpts = false) {
  const found = findCueButtonAnywhere(btnId);
  if (!found || !found.btn.steps || !found.btn.steps.length) {
    return false;
  }
  const { bank, btn, idx } = found;
  const opts = (isFlashOrOpts && typeof isFlashOrOpts === "object") ? isFlashOrOpts : null;
  const btnPressMode = normalizeCuePressMode(btn.pressMode);
  const isSwop = !!(opts && opts.isSwop);
  const isTimedFlash = !!(opts && opts.isTimedFlash) || (!opts && !isSwop && isFlashOrOpts === true && btnPressMode === "timed_flash");
  const isFlash = !!(opts ? (opts.isFlash || opts.isTimedFlash) : isFlashOrOpts) || isSwop || isTimedFlash;
  const isTemp = (opts && opts.isTemp !== undefined)
    ? !!opts.isTemp
    : (!isFlash && !isSwop && !isTimedFlash && !(opts && opts.isPreload) && mode !== "bank" && btnPressMode === "temp");
  const isMomentary = isFlash || isSwop || isTemp || isTimedFlash;
  const isPreload = !isMomentary && ((opts && opts.isPreload !== undefined) ? !!opts.isPreload : (btnPressMode === "preload"));
  const tempLevel = isTemp ? clamp(Number((opts && opts.tempLevel !== undefined) ? opts.tempLevel : 1), 0, 1) : 1;
  let playAttrBits = (opts && Number.isFinite(Number(opts.playAttrBits)))
    ? (Number(opts.playAttrBits) & ATTR_BIT_ALL)
    : (typeof playbackAttrFilterBits === "number" ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL);
  if (isPreload) {
    // Key Profile PRELOAD: wajib mask keluar ATTR_BIT_DIM agar tidak menyalakan/mematikan Dimmer!
    playAttrBits &= ~ATTR_BIT_DIM;
  }

  const newPrio = normalizeCuePriority(btn.priority);
  const newRank = getCuePriorityRank(newPrio);
  const newEffBits = resolveEffectiveAttrBits(btn.mask, playAttrBits);
  const newStompBits = typeof stompModeToBits === "function" ? stompModeToBits(btn.stomp) : 0;
  const newHasDfx = !!(btn.dynamicFx && (btn.dynamicFx.patActive || btn.dynamicFx.parPatActive || btn.dynamicFx.strobePatActive || btn.dynamicFx.chaseActive || btn.dynamicFx.phaserActive || btn.dynamicFx.pixelMapActive));
  const newPurePartialStomp = newStompBits > 0 && newStompBits !== STOMP_BIT_ALL && !newHasDfx;
  const newCoverBits = newPurePartialStomp ? (newEffBits & ~ATTR_BIT_FX) : (newStompBits ? (newEffBits | ATTR_BIT_FX) : newEffBits);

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

  const initPlayDir = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(btn.playDir) : "fwd";
  const initStepIdx = (initPlayDir === "rev" && btn.steps.length > 1) ? (btn.steps.length - 1) : 0;

  // Untuk Temp Fader & Timed Flash, step awal langsung memakai target state agar punch 0ms / temp 0..100% instan tanpa lag fade-in!
  const fromSnap = (isTemp || isTimedFlash)
    ? cloneSnapStateArr((btn.steps[initStepIdx] && btn.steps[initStepIdx].state) ? btn.steps[initStepIdx].state : captureCurrentLiveForCueFrom(targetSet))
    : captureCurrentLiveForCueFrom(targetSet);

  const wasDarkByFx = {};
  if (!isMomentary) {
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
  }
  lastCueIdx = idx;

  // Lepaskan Look Instan hanya untuk Cue normal non-momentary, non-Preload & non-Super
  if (typeof clearLiveLookOverride === "function" && shouldClearLookForTargets(targetIndices, isMomentary || isPreload, newPrio)) {
    clearLiveLookOverride(false, true, true);
  }

  // Bersihkan sisa smooth-release untuk unit target agar tidak bertabrakan (hanya jika non-momentary & non-Preload)
  if (!isMomentary && !isPreload && cueReleaseTransitions.length) {
    cueReleaseTransitions.forEach((rel) => {
      if (rel && rel.fromByFx) targetIndices.forEach((fi) => { delete rel.fromByFx[fi]; });
    });
  }

  const isFromAutoload = !!(opts && opts.fromAutoload);
  const isFromSuperScene = !!(opts && opts.fromSuperScene);
  const autoloadParentId = (opts && typeof opts.autoloadParentId === "string") ? opts.autoloadParentId : "";
  const skipAutoload = !!(opts && opts.skipAutoload);
  if (!isFromAutoload && !isFromSuperScene && !isMomentary) {
    _manualCueIds.add(btn.id);
  }

  // Fase 2 grandMA3: Off-on-Overwritten (Auto-Cleanup Slot Pintar!)
  // - Momentary (Flash / Swop / Temp) DILARANG memicu atau terkena Off-on-Overwritten!
  // - Autoloaded child Cue DILARANG Off-on-Overwritten terhadap induk/ancestor yang memicunya!
  // - HTP sesama HTP TIDAK saling mematikan agar intensitas dimmer bisa menyatu mulus!
  // - Cue lama hanya mati jika offOnOverwrite !== false, newRank >= oldRank,
  //   DAN seluruh lampu + seluruh grup atribut Cue lama tertutup 100% oleh Cue baru.
  const overwrittenParents = [];
  const existingOwnersOfNew = _autoloadOwnersByTarget.get(btn.id);
  cueSlots = cueSlots.filter((sl) => {
    if (!sl || sl.btnId === btn.id) return false;
    if (isFromAutoload && (sl.btnId === autoloadParentId || _autoloadActiveChain.has(sl.btnId) || (existingOwnersOfNew && existingOwnersOfNew.has(sl.btnId)))) {
      return true;
    }
    if (isFromSuperScene && (_manualCueIds.has(sl.btnId) || (_autoloadOwnersByTarget.has(sl.btnId) && _autoloadOwnersByTarget.get(sl.btnId).size > 0))) {
      return true;
    }
    if (mode === "bank" && sl.mode === "bank") {
      if (sl.btnId !== btn.id) overwrittenParents.push(sl.btnId);
      return false;
    }
    if (isMomentary || isPreload) return true;
    if (sl.isFlash || sl.isSwop || sl.isTemp || sl.isTimedFlash || sl.isPreload) return true;
    if (sl.curBtn && sl.curBtn.offOnOverwrite === false) return true;

    const oldPrio = normalizeCuePriority(sl.curBtn && sl.curBtn.priority);
    const oldRank = getCuePriorityRank(oldPrio);
    if (newRank < oldRank) return true;
    if (newPrio === "htp" && oldPrio === "htp") return true;

    // 1. Cek cakupan penuh seluruh lampu milik slot lama
    const oldTargets = Array.isArray(sl.targetIndices) ? sl.targetIndices : [];
    if (!oldTargets.length) {
      overwrittenParents.push(sl.btnId);
      return false;
    }
    for (let k = 0; k < oldTargets.length; k++) {
      if (!targetSet.has(oldTargets[k])) return true; // hanya sebagian lampu -> DILARANG Off-on-Overwritten!
    }

    // 2. Cek cakupan penuh seluruh grup atribut aktif & bit Stomp milik slot lama
    if (newCoverBits === 0 && newStompBits === 0) return true;
    const oldEffBits = typeof getSlotEffectiveAttrBits === "function"
      ? getSlotEffectiveAttrBits(sl)
      : attrMaskObjToBits(sl.curBtn && sl.curBtn.mask);
    const oldStompBits = (sl.curBtn && typeof stompModeToBits === "function") ? stompModeToBits(sl.curBtn.stomp) : 0;
    const oldDfx = sl.curBtn && sl.curBtn.dynamicFx;
    const oldHasDfx = !!(oldDfx && (oldDfx.patActive || oldDfx.parPatActive || oldDfx.strobePatActive || oldDfx.chaseActive || oldDfx.phaserActive || oldDfx.pixelMapActive));
    const oldPurePartialStomp = oldStompBits > 0 && oldStompBits !== STOMP_BIT_ALL && !oldHasDfx;
    const oldCoverBits = oldPurePartialStomp ? (oldEffBits & ~ATTR_BIT_FX) : (oldStompBits ? (oldEffBits | ATTR_BIT_FX) : oldEffBits);
    // Pure Stomp Cue (tanpa dynamicFx sendiri) bersifat non-destruktif terhadap Cue FX di bawahnya:
    // saat Cue Stomp dimatikan, Cue FX di bawahnya wajib kembali menyala bersih (bukan terhapus OoO)!
    if (newStompBits > 0 && !newHasDfx && oldStompBits === 0 && (oldEffBits & ATTR_BIT_FX) !== 0) return true;
    if ((oldCoverBits & ~newCoverBits) !== 0) return true; // hanya sebagian atribut -> DILARANG Off-on-Overwritten!
    if (oldStompBits !== 0) {
      const newFullFxOverride = !newPurePartialStomp && ((newEffBits & ATTR_BIT_FX) !== 0 || newStompBits === STOMP_BIT_ALL);
      if (!newFullFxOverride && (oldStompBits & ~newStompBits) !== 0) return true; // Stomp beda kategori (mis. Warna vs Gerak) -> DILARANG saling mematikan!
    }

    // Seluruh lampu + seluruh atribut tertimpa penuh pada prioritas >= -> Off-on-Overwritten!
    overwrittenParents.push(sl.btnId);
    return false;
  });

  const nowSecRef = Number.isFinite(refNowMs) ? (refNowMs * 0.001) : (performance.now() * 0.001);
  const initFxOrig = getFxTimeSec(nowSecRef);
  const initFxOrigBeam = getFxTimeSecForType(nowSecRef, "beam");
  const initFxOrigPar = getFxTimeSecForType(nowSecRef, "par");
  const initFxOrigStr = getFxTimeSecForType(nowSecRef, "strobe");
  const newSlot = {
    mode,
    isFlash: !!isFlash,
    isTimedFlash: !!isTimedFlash,
    isPreload: !!isPreload,
    isSwop: !!isSwop,
    isTemp: !!isTemp,
    tempLevel,
    playAttrBits,
    slotSeq: ++cueSlotSeqCounter,
    bankId: bank.id,
    btnId: btn.id,
    btnIdx: mode === "bank" ? bankBtnIdx : idx,
    curBtn: btn,
    targetIndices,
    targetSet,
    stepIdx: initStepIdx,
    playDir: initPlayDir,
    bounceDir: 1,
    loopsCompleted: 0,
    speedMul: 1,
    fxSpeedUsed: false,
    sizeMul: 1,
    phaseOffsetDeg: 0,
    stepT0Ms: baseNow - clamp(carryMs, 0, 50),
    lastTickMs: baseNow,
    stepScaledElapsedMs: clamp(carryMs, 0, 50),
    beatScaledElapsedMs: clamp(carryMs, 0, 50),
    fxOriginSec: initFxOrig,
    fxOriginByType: {
      beam: initFxOrigBeam,
      par: initFxOrigPar,
      strobe: initFxOrigStr
    },
    fxSpeedAnchorInByType: {
      beam: initFxOrigBeam,
      par: initFxOrigPar,
      strobe: initFxOrigStr
    },
    fxSpeedAnchorOutByType: {
      beam: 0,
      par: 0,
      strobe: 0
    },
    paused: false,
    pauseStartMs: 0,
    pausedByLook: false,
    lookPauseMs: 0,
    beatAccum: 0,
    lastBeatTickMs: baseNow,
    fromSnap,
    curOutput: cloneSnapStateArr(fromSnap),
    progress: ((isTemp || isTimedFlash) && btn.steps.length === 1) ? 1 : (isTimedFlash ? 1 : 0),
    uiDoneAtOne: false,
    waitGo: false,
    wasDarkByFx,
    mibGateMs: 0,
    mibGateActive: false,
    mibPlan: {},
    mibDarkMask: {},
    mibPtEase: {},
    sweepDelaysByFx: null,
    sweepMaxDelayMs: 0,
    sweepTimingMode: "delay",
    sweepPerFxFadeMs: 0,
    sweepFadeDurByFx: null
  };
  _assignCueSlotSweepDelays(newSlot);
  prepareCueSlotStepMib(newSlot, true);

  // Sisipkan secara deterministik sesuai urutan prioritas (LTP < HTP < High < Super; Toggle/Temp < Flash < Swop; slotSeq)
  cueSlots.push(newSlot);
  if (typeof _compareSlotPriorityOrder === "function" && cueSlots.length > 1) {
    cueSlots.sort(_compareSlotPriorityOrder);
  }
  for (let ow = 0; ow < overwrittenParents.length; ow++) {
    const ovId = overwrittenParents[ow];
    _manualCueIds.delete(ovId);
    releaseAutoloadsForParent(ovId, true);
  }
  if (!skipAutoload) {
    syncAutoloadsForParentSlot(newSlot, baseNow);
  }
  if (isTemp && typeof cueTempValues === "object" && cueTempValues) {
    cueTempValues[btn.id] = clamp(Math.round(tempLevel * 100), 1, 100);
    if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(btn.id);
  }
  syncPrimaryCueRunnerRef();
  syncCueRunnerBadges();
  syncCueListRunningStates();
  syncCustomBoardActiveStates();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  return true;
}

function setCueTempFader(btnId, pct, refNowMs = null) {
  const cleanPct = clamp(Math.round(Number(pct) || 0), 0, 100);
  if (cleanPct <= 0) {
    cueTempValues[btnId] = 0;
    const ex = getCueSlotByBtnId(btnId);
    if (ex && ex.isTemp) stopCueSlotByBtnId(btnId, false, false);
    if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(btnId);
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    return 0;
  }
  cueTempValues[btnId] = cleanPct;
  const ex = getCueSlotByBtnId(btnId);
  if (ex && ex.isTemp) {
    ex.tempLevel = cleanPct / 100;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  } else {
    startCueButton(btnId, "button", 0, 0, refNowMs, { isTemp: true, tempLevel: cleanPct / 100 });
  }
  if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(btnId);
  return cleanPct;
}

function togglePlaybackAttrFilterBit(bit) {
  const b = Number(bit) & ATTR_BIT_ALL;
  if (!b) return playbackAttrFilterBits;
  const next = playbackAttrFilterBits ^ b;
  playbackAttrFilterBits = next === 0 ? ATTR_BIT_ALL : next;
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  return playbackAttrFilterBits;
}

function resetPlaybackAttrFilter(showMsg = false) {
  playbackAttrFilterBits = ATTR_BIT_ALL;
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (showMsg) showToast("Filter Atribut Playback dikembalikan ke SEMUA.", "info");
}

function togglePlaybackStompMode(mode) {
  const bits = stompModeToBits(mode);
  if (!bits) {
    playbackStompBits = 0;
  } else if (bits === STOMP_BIT_ALL) {
    playbackStompBits = (playbackStompBits & STOMP_BIT_ALL) === STOMP_BIT_ALL ? 0 : STOMP_BIT_ALL;
  } else if ((playbackStompBits & bits) === bits) {
    playbackStompBits &= ~bits;
  } else {
    playbackStompBits |= bits;
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return playbackStompBits;
}

function clearPlaybackStomp(showMsg = false) {
  playbackStompBits = 0;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  if (showMsg) showToast("Stomp FX dilepas — FX latar kembali aktif.", "info");
}

function toggleCueButton(btnId, execModeOverride = null) {
  const fnd = findCueButtonAnywhere(btnId);
  const effMode = execModeOverride ? normalizeCuePressMode(execModeOverride) : normalizeCuePressMode(fnd && fnd.btn && fnd.btn.pressMode);
  if (effMode === "temp") {
    const curPct = (cueTempValues && cueTempValues[btnId]) || 0;
    if (curPct <= 0) notifyAiOperatorOverride("cuebtn:" + btnId);
    setCueTempFader(btnId, curPct > 0 ? 0 : 100);
    return;
  }
  if (!isCueBtnRunning(btnId)) notifyAiOperatorOverride("cuebtn:" + btnId);
  if (isCueBtnRunning(btnId)) {
    stopCueSlotByBtnId(btnId, true, true);
    return;
  }
  if (effMode === "preload") {
    startCueButton(btnId, "button", 0, 0, null, { isPreload: true });
    return;
  }
  startCueButton(btnId, "button", 0, 0, null, execModeOverride ? { isPreload: false, isTemp: false } : false);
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

// Fase 1 v15.0: Per-Scene Live Controls (Speed / Size / Phase / Dir) + Anti-Loop Jump Guard
let _cueJumpBurstCount = 0;
let _cueJumpBurstT0Ms = 0;
const _cueJumpBurstVisited = new Set();
const MAX_CUE_JUMP_BURST = 12;

function setCueSlotLiveSpeed(btnId, speedMul) {
  const sl = getCueSlotByBtnId(btnId);
  if (!sl) return false;
  const nextMul = clamp(Number(speedMul) || 1, 0.25, 4.0);
  const prevMul = clamp(sl.speedMul ?? 1, 0.25, 4.0);
  if (Math.abs(nextMul - prevMul) > 0.0005) {
    const nowSec = activeNowSec || (performance.now() * 0.001);
    if (!sl.fxSpeedAnchorInByType) {
      sl.fxSpeedAnchorInByType = Object.assign({ beam: sl.fxOriginSec || 0, par: sl.fxOriginSec || 0, strobe: sl.fxOriginSec || 0 }, sl.fxOriginByType || {});
    }
    if (!sl.fxSpeedAnchorOutByType) {
      sl.fxSpeedAnchorOutByType = { beam: 0, par: 0, strobe: 0 };
    }
    ["beam", "par", "strobe"].forEach((tp) => {
      const tCur = getFxTimeSecForType(nowSec, tp);
      const aIn = Number.isFinite(sl.fxSpeedAnchorInByType[tp]) ? sl.fxSpeedAnchorInByType[tp] : tCur;
      sl.fxSpeedAnchorOutByType[tp] = Math.max(0, (sl.fxSpeedAnchorOutByType[tp] || 0) + (tCur - aIn) * prevMul);
      sl.fxSpeedAnchorInByType[tp] = tCur;
    });
    sl.speedMul = nextMul;
    sl.fxSpeedUsed = true;
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncCueListRunningStates === "function") syncCueListRunningStates();
  return true;
}

function setCueSlotLiveSize(btnId, sizePct) {
  const sl = getCueSlotByBtnId(btnId);
  if (!sl) return false;
  const rawSz = Number(sizePct);
  sl.sizeMul = clamp((Number.isFinite(rawSz) ? rawSz : 100) / 100, 0, 1.0);
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncCueListRunningStates === "function") syncCueListRunningStates();
  return true;
}

function setCueSlotLivePhase(btnId, deg) {
  const sl = getCueSlotByBtnId(btnId);
  if (!sl) return false;
  sl.phaseOffsetDeg = clamp(Math.round(Number(deg) || 0), 0, 360);
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncCueListRunningStates === "function") syncCueListRunningStates();
  return true;
}

function setCueSlotLiveDir(btnId, dir) {
  const sl = getCueSlotByBtnId(btnId);
  if (!sl) return false;
  const cleanDir = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(dir) : "fwd";
  sl.playDir = cleanDir;
  if (cleanDir === "bounce" && sl.bounceDir !== 1 && sl.bounceDir !== -1) sl.bounceDir = 1;
  if (typeof syncCueListRunningStates === "function") syncCueListRunningStates();
  return true;
}

function resetCueSlotLiveControls(btnId) {
  const sl = getCueSlotByBtnId(btnId);
  if (!sl) return false;
  sl.speedMul = 1;
  sl.fxSpeedUsed = false;
  if (sl.fxOriginByType) {
    sl.fxSpeedAnchorInByType = {
      beam: sl.fxOriginByType.beam ?? sl.fxOriginSec ?? 0,
      par: sl.fxOriginByType.par ?? sl.fxOriginSec ?? 0,
      strobe: sl.fxOriginByType.strobe ?? sl.fxOriginSec ?? 0
    };
  }
  sl.fxSpeedAnchorOutByType = { beam: 0, par: 0, strobe: 0 };
  sl.sizeMul = 1;
  sl.phaseOffsetDeg = 0;
  sl.playDir = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(sl.curBtn && sl.curBtn.playDir) : "fwd";
  sl.bounceDir = 1;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncCueListRunningStates === "function") syncCueListRunningStates();
  return true;
}

function _executeCueJumpToTarget(fromBtn, targetId, carryMs, nowMs) {
  if (!targetId || !fromBtn || targetId === fromBtn.id) return false;
  const tNow = Number.isFinite(nowMs) ? nowMs : (activeNowMs || performance.now());
  if (tNow - _cueJumpBurstT0Ms > 400) {
    _cueJumpBurstT0Ms = tNow;
    _cueJumpBurstCount = 0;
    _cueJumpBurstVisited.clear();
  }
  if (_cueJumpBurstVisited.has(targetId) || _cueJumpBurstCount >= MAX_CUE_JUMP_BURST) {
    showToast("🛡 Anti-Loop Guard: rantai Jump-to-Cue dihentikan otomatis agar tidak loop tak terbatas.", "warn");
    return false;
  }
  const tgtFound = findCueButtonAnywhere(targetId);
  if (!tgtFound || !tgtFound.btn || !Array.isArray(tgtFound.btn.steps) || !tgtFound.btn.steps.length) {
    // Orphan target safety: 0 crash bila Cue target sudah dihapus!
    return false;
  }
  _cueJumpBurstVisited.add(fromBtn.id);
  _cueJumpBurstVisited.add(targetId);
  _cueJumpBurstCount++;
  return startCueButton(tgtFound.btn.id, "button", tgtFound.idx, carryMs, tNow);
}

function advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false) {
  if (!slot || !slot.curBtn) return;
  const btn = slot.curBtn;
  const steps = btn.steps || [];
  const len = steps.length;
  const dir = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(slot.playDir || btn.playDir) : "fwd";

  let nextStep = -1;
  let cycleDone = false;
  let wrapStep = 0;

  if (len <= 1) {
    cycleDone = true;
    wrapStep = 0;
  } else if (dir === "rev") {
    if (slot.stepIdx - 1 >= 0) {
      nextStep = slot.stepIdx - 1;
    } else {
      cycleDone = true;
      wrapStep = len - 1;
    }
  } else if (dir === "bounce") {
    const bDir = slot.bounceDir === -1 ? -1 : 1;
    if (bDir > 0) {
      if (slot.stepIdx + 1 < len) {
        nextStep = slot.stepIdx + 1;
      } else if (len === 2) {
        cycleDone = true;
        wrapStep = 0;
      } else {
        slot.bounceDir = -1;
        nextStep = len - 2;
      }
    } else {
      if (slot.stepIdx > 0) {
        nextStep = slot.stepIdx - 1;
      } else {
        cycleDone = true;
        slot.bounceDir = 1;
        wrapStep = 1;
      }
    }
  } else {
    if (slot.stepIdx + 1 < len) {
      nextStep = slot.stepIdx + 1;
    } else {
      cycleDone = true;
      wrapStep = 0;
    }
  }

  const transitionToStep = (targetStepIdx) => {
    slot.fromSnap = cloneSnapStateArr(slot.curOutput);
    slot.stepIdx = clamp(targetStepIdx, 0, Math.max(0, len - 1));
    slot.stepT0Ms = nowMs - clamp(carryMs, 0, 50);
    slot.lastTickMs = nowMs;
    slot.stepScaledElapsedMs = clamp(carryMs, 0, 50);
    slot.beatScaledElapsedMs = clamp(carryMs, 0, 50);
    slot.waitGo = false;
    slot.uiDoneAtOne = false;
    slot.beatAccum = 0;
    slot.lastBeatTickMs = nowMs;
    _assignCueSlotSweepDelays(slot);
    prepareCueSlotStepMib(slot, !!forceEntryMib);
    syncAutoloadsForParentSlot(slot, nowMs);
    syncCueListRunningStates();
  };

  if (!cycleDone && nextStep >= 0 && nextStep < len) {
    transitionToStep(nextStep);
    return;
  }

  if (slot.mode === "button") {
    const isMomentarySlot = !!(slot.isTemp || slot.isSwop || slot.isFlash || slot.isTimedFlash);
    slot.loopsCompleted = (slot.loopsCompleted || 0) + 1;
    const maxLoops = Math.round(safeNum(btn.loopCount, 0, 16, 0));
    const jumpId = (typeof btn.jumpToCueId === "string" && btn.jumpToCueId.trim()) ? btn.jumpToCueId.trim() : "";

    if (maxLoops > 0) {
      if (slot.loopsCompleted < maxLoops) {
        transitionToStep(wrapStep);
        return;
      }
      if (isMomentarySlot) {
        // Temp Fader / Swop / Flash: tahan di step terakhir selama operator masih menahan fader/tombol!
        slot.waitGo = true;
        return;
      }
      // Selesai N putaran penuh -> hentikan bersih (lepas autoload) + lompat ke jumpToCueId bila ada
      const doneName = btn.name;
      stopCueSlotByBtnId(btn.id, true, false);
      const jumped = jumpId ? _executeCueJumpToTarget(btn, jumpId, carryMs, nowMs) : false;
      if ($("#cueStatus")) {
        $("#cueStatus").textContent = jumped
          ? `Selesai ${maxLoops}× (${doneName}) → Jump Cue`
          : `Selesai (${maxLoops}×): ${doneName}`;
      }
      return;
    }

    if (btn.loop && len > 1) {
      transitionToStep(wrapStep);
      return;
    }
    if (isMomentarySlot || (len === 1 && !jumpId)) {
      slot.waitGo = true;
      return;
    }
    const doneName = btn.name;
    stopCueSlotByBtnId(btn.id, true, false);
    const jumped = jumpId ? _executeCueJumpToTarget(btn, jumpId, carryMs, nowMs) : false;
    if ($("#cueStatus")) {
      $("#cueStatus").textContent = jumped
        ? `Selesai (${doneName}) → Jump Cue`
        : `Selesai (1×): ${doneName}`;
    }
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
  const isLatched = (s) => !!(s && !s.isFlash && !s.isSwop && !s.isTemp);
  const isNotAutoOnly = (s) => !isCueOwnedOnlyByAutoload(s.btnId);
  // Prioritas 1: slot manual/induk bertipe Manual GO (di bank aktif, lalu lintas bank)
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    const s = cueSlots[i];
    if (isLatched(s) && isNotAutoOnly(s) && s.curBtn && s.curBtn.trigger === "go" && s.bankId === bk.id) return s;
  }
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    const s = cueSlots[i];
    if (isLatched(s) && isNotAutoOnly(s) && s.curBtn && s.curBtn.trigger === "go") return s;
  }
  // Prioritas 2: slot manual/induk dari bank aktif
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    const s = cueSlots[i];
    if (isLatched(s) && isNotAutoOnly(s) && s.bankId === bk.id) return s;
  }
  // Prioritas 3: slot manual/induk terbaru
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    if (isLatched(cueSlots[i]) && isNotAutoOnly(cueSlots[i])) return cueSlots[i];
  }
  // Fallback terakhir: slot latched apapun
  for (let i = cueSlots.length - 1; i >= 0; i--) {
    if (isLatched(cueSlots[i])) return cueSlots[i];
  }
  return null;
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
  const stLen = (btn && Array.isArray(btn.steps)) ? btn.steps.length : 0;
  const slDir = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(sl.playDir || (btn && btn.playDir)) : "fwd";
  const hasMoreInCycle = stLen > 1 && (
    slDir === "rev"
      ? (sl.stepIdx > 0)
      : (slDir === "bounce"
          ? ((sl.bounceDir === -1) ? (sl.stepIdx > 0) : (sl.stepIdx + 1 < stLen || stLen > 2))
          : (sl.stepIdx + 1 < stLen))
  );
  const maxLp = Math.round(safeNum(btn && btn.loopCount, 0, 16, 0));
  const hasMoreLoops = sl.mode === "button" && stLen > 1 && (
    maxLp > 0 ? ((sl.loopsCompleted || 0) + 1 < maxLp) : !!(btn && btn.loop)
  );
  const willStepInternal = hasMoreInCycle || hasMoreLoops;
  if (willStepInternal) {
    const willClearLook = typeof clearLiveLookOverride === "function" && shouldClearLookForTargets(sl.targetIndices, false, normalizeCuePriority(btn && btn.priority));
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
  const slBtnBack = sl.curBtn;
  const slDirBack = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(sl.playDir || (slBtnBack && slBtnBack.playDir)) : "fwd";
  const stLenBack = (slBtnBack && Array.isArray(slBtnBack.steps)) ? slBtnBack.steps.length : 0;
  const canStepBack = (slDirBack === "rev" && stLenBack > 1) ? (sl.stepIdx + 1 < stLenBack) : (sl.stepIdx > 0);
  if (canStepBack) {
    const willClearLook = typeof clearLiveLookOverride === "function" && shouldClearLookForTargets(sl.targetIndices, false, normalizeCuePriority(slBtnBack && slBtnBack.priority));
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
    sl.stepIdx += (slDirBack === "rev" ? 1 : -1);
    sl.stepT0Ms = nowMs;
    sl.lastTickMs = nowMs;
    sl.stepScaledElapsedMs = 0;
    sl.beatScaledElapsedMs = 0;
    sl.waitGo = false;
    sl.uiDoneAtOne = false;
    sl.beatAccum = 0;
    sl.lastBeatTickMs = nowMs;
    _assignCueSlotSweepDelays(sl);
    prepareCueSlotStepMib(sl, !!releasingPark);
    syncAutoloadsForParentSlot(sl, nowMs);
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
  if (!cueSlots.length || (typeof fxFrozen !== "undefined" && fxFrozen)) return;
  cueSlots.slice().forEach((sl) => {
    if (!sl || sl.paused || sl.pausedByLook || sl.mibGateActive || !sl.curBtn) return;
    if (sl.curBtn.trigger !== "beat") return;
    const oneStepFinish = !!(sl.curBtn.steps.length === 1 && sl.mode === "button" && !sl.isFlash && !sl.isSwop && !sl.isTemp && !sl.isTimedFlash && ((sl.curBtn.loopCount || 0) > 0 || (!sl.curBtn.loop && sl.curBtn.jumpToCueId)));
    if (sl.curBtn.steps.length === 1 && sl.mode === "button" && !oneStepFinish) return;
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
  const isSlotFrozen = !!(typeof fxFrozen !== "undefined" && fxFrozen && !sl.isFlash && !sl.isSwop && !sl.isTimedFlash && !sl.isTemp);
  const masterSlotSpeed = typeof getMasterSpeedForTargetIndices === "function" ? getMasterSpeedForTargetIndices(sl.targetIndices) : 1;
  const slotSpeed = masterSlotSpeed * clamp(sl.speedMul ?? 1, 0.25, 4.0);

  const rawDurMs = (btn.curve === "snap" || (sl.isTimedFlash && sl.stepIdx === 0)) ? 0 : Math.max(0, step.time) * 1000;
  const holdMs = Math.max(0, step.hold ?? 0.3) * 1000;
  const beatCycleMs = (60000 / clamp(state.bpm, 40, 240)) * (btn.beats || 2);
  const rawSweepMaxMs = (!sl.isFlash && !sl.isSwop && !sl.isTemp && sl.sweepMaxDelayMs > 0) ? sl.sweepMaxDelayMs : 0;
  const isOverlapSweep = sl.sweepTimingMode === "overlap" && rawSweepMaxMs > 0;
  const sweepScale = (btn.trigger === "beat" && btn.steps.length > 1 && rawSweepMaxMs > beatCycleMs * 0.70)
    ? ((beatCycleMs * 0.70) / rawSweepMaxMs)
    : 1;
  const effSweepMaxMs = rawSweepMaxMs * sweepScale;
  const effFadeSpanMs = isOverlapSweep
    ? Math.max(rawDurMs, (sl.sweepPerFxFadeMs || 0) * sweepScale + effSweepMaxMs)
    : (rawDurMs + effSweepMaxMs);
  const totalStepMs = ((btn.steps.length > 1 || sl.mode === "bank") && (effFadeSpanMs + holdMs) < 80) ? 80 : (effFadeSpanMs + holdMs);
  const stepFinishBudgetMs = btn.trigger === "beat" ? beatCycleMs : totalStepMs;
  const crossBudgetMs = btn.trigger === "beat"
    ? beatCycleMs
    : (btn.trigger === "go" ? Math.max(effFadeSpanMs, 1500) : (totalStepMs > 0 ? totalStepMs : 1000));

  const mibCfg = (state && state.mibCfg) || makeDefaultMibCfg();
  const mibActive = !sl.isFlash && !sl.isSwop && !sl.isTemp && !sl.isPreload && isCueSlotMibEnabled(btn);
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
    if (isSlotFrozen) sl.stepT0Ms += rawDtMs;
    sl.lastBeatTickMs = nowMs;
  } else if (!isSlotFrozen) {
    sl.stepScaledElapsedMs = (sl.stepScaledElapsedMs || 0) + rawDtMs * slotSpeed;
    sl.beatScaledElapsedMs = (sl.beatScaledElapsedMs || 0) + rawDtMs * slotSpeed;
  }
  const effElapsed = inMibGate ? 0 : (sl.stepScaledElapsedMs || 0);
  const pOrig = inMibGate ? 0 : (rawDurMs > 0 ? clamp(effElapsed / rawDurMs, 0, 1) : 1);
  const easeOrig = inMibGate ? 0 : (btn.curve === "linear" ? pOrig : (btn.curve === "snap" ? 1 : (pOrig * pOrig * (3 - 2 * pOrig))));
  const snapAt = Number.isFinite(Number(btn.snapAt)) ? Number(btn.snapAt) : 0.5;
  const snappedOrig = snapAt <= 0 ? true : (snapAt >= 1 ? pOrig >= 1 : pOrig >= snapAt);

  const gCross = typeof getMasterCrossPct === "function" ? getMasterCrossPct() : null;
  let crossFadeMsGlobal = 0;
  let pCrossGlobal = pOrig;
  let easeCrossGlobal = easeOrig;
  let snappedCrossGlobal = snappedOrig;
  if (!inMibGate && gCross !== null) {
    if (gCross <= 0.5) {
      pCrossGlobal = 1;
      easeCrossGlobal = 1;
      snappedCrossGlobal = true;
    } else {
      crossFadeMsGlobal = Math.max(1, crossBudgetMs * (gCross / 100));
      pCrossGlobal = clamp(effElapsed / crossFadeMsGlobal, 0, 1);
      easeCrossGlobal = pCrossGlobal * pCrossGlobal * (3 - 2 * pCrossGlobal);
      const mechSnapThresh = Math.min(snapAt, 0.25);
      snappedCrossGlobal = mechSnapThresh <= 0 ? true : (pCrossGlobal >= mechSnapThresh);
    }
  }

  let slotAnyCrossed = false;
  const sweepAvailFadeMs = effSweepMaxMs > 0
    ? Math.max(1, stepFinishBudgetMs - effSweepMaxMs)
    : 0;
  const hasSlotRecipe = !!((btn && btn.recipeCol) || (step && step.recipeCol && step.recipeCol !== "none"));
  let slotHasMixedTypes = false;
  if (hasSlotRecipe && Array.isArray(sl.targetIndices)) {
    let hb = false, hw = false;
    for (let tk = 0; tk < sl.targetIndices.length; tk++) {
      const tf = state.fx[sl.targetIndices[tk]];
      if (!tf) continue;
      if (tf.type === "beam") hb = true; else hw = true;
      if (hb && hw) { slotHasMixedTypes = true; break; }
    }
  }
  for (let i = 0; i < state.fx.length; i++) {
    if (sl.targetSet && !sl.targetSet.has(i)) continue;
    const f = state.fx[i];
    const useCrossHere = (gCross !== null && typeof isMasterTargetTypeEnabled === "function" && isMasterTargetTypeEnabled(f.type));
    if (useCrossHere) slotAnyCrossed = true;
    const effFadeZero = useCrossHere ? (gCross <= 0.5) : (rawDurMs <= 0);
    const fxDelayMs = (!inMibGate && !sl.isFlash && !sl.isSwop && !sl.isTemp && sl.sweepDelaysByFx && sl.sweepDelaysByFx[i]) ? (sl.sweepDelaysByFx[i] * sweepScale) : 0;
    let p, ease, snapped;
    if (fxDelayMs > 0 || (isOverlapSweep && !inMibGate)) {
      const locEl = effElapsed - fxDelayMs;
      let baseDurLocal = useCrossHere ? crossFadeMsGlobal : rawDurMs;
      if (isOverlapSweep && !useCrossHere) {
        const ovDur = (sl.sweepFadeDurByFx && sl.sweepFadeDurByFx[i] > 0) ? sl.sweepFadeDurByFx[i] : (sl.sweepPerFxFadeMs || baseDurLocal);
        baseDurLocal = ovDur * sweepScale;
      }
      // Pastikan lampu paling ujung tetap selesai 100% sebelum step berikutnya berganti (termasuk saat Master Cross / Beat cepat!)
      const durLocal = (btn.steps.length > 1 || sl.mode === "bank") && sweepAvailFadeMs > 0
        ? Math.min(baseDurLocal, sweepAvailFadeMs)
        : baseDurLocal;
      if (locEl < 0) {
        p = 0;
        ease = 0;
        snapped = false;
      } else if (((!isOverlapSweep || useCrossHere) && effFadeZero) || locEl >= Math.max(1, durLocal)) {
        p = 1;
        ease = 1;
        snapped = true;
      } else {
        p = clamp(locEl / Math.max(1, durLocal), 0, 1);
        ease = (useCrossHere || btn.curve !== "linear") ? (p * p * (3 - 2 * p)) : p;
        const mechThresh = useCrossHere ? Math.min(snapAt, 0.25) : snapAt;
        snapped = mechThresh <= 0 ? true : (mechThresh >= 1 ? p >= 1 : p >= mechThresh);
      }
    } else {
      p = useCrossHere ? pCrossGlobal : pOrig;
      ease = useCrossHere ? easeCrossGlobal : easeOrig;
      snapped = useCrossHere ? snappedCrossGlobal : snappedOrig;
    }
    const a = sl.fromSnap[i] || makeFixtureState(f);
    const b = step.state[i] || a;
    const out = sl.curOutput[i] || (sl.curOutput[i] = makeFixtureState(f));
    let bColEff = b.col;
    let bREff = b.r ?? 0, bGEff = b.g ?? 0, bBEff = b.b ?? 0, bWEff = b.w ?? 0;
    if (hasSlotRecipe && typeof resolveCueRecipeSlotForFixture === "function") {
      const rRank = Array.isArray(sl.targetIndices) ? sl.targetIndices.indexOf(i) : i;
      const rSlot = resolveCueRecipeSlotForFixture(btn, step, i, f, rRank >= 0 ? rRank : 0, slotHasMixedTypes);
      if (rSlot > 0) {
        if (f.type === "beam" && typeof getRecipeBeamColDmx === "function") {
          bColEff = getRecipeBeamColDmx(rSlot, f, true);
        } else if (f.type !== "beam" && typeof getRecipeRgbwCached === "function") {
          const rc = getRecipeRgbwCached(true);
          if (rSlot === 2) { bREff = rc.rB; bGEff = rc.gB; bBEff = rc.bB; bWEff = f.type === "strobe" ? 0 : rc.wB; }
          else { bREff = rc.rA; bGEff = rc.gA; bBEff = rc.bA; bWEff = f.type === "strobe" ? 0 : rc.wA; }
        }
      }
    }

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
          out.col = optReady ? bColEff : a.col;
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
        out.strobe = (p > 0 || ((!isOverlapSweep || useCrossHere) && effFadeZero && fxDelayMs <= 0)) ? (b.strobe ?? 0) : 0;
        if (mibCfg.includeOptics) {
          out.col = bColEff;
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
          if ((profF && profF.useColorWheel) || a.col <= 15 || bColEff <= 15) {
            out.col = snapped ? bColEff : a.col;
          } else {
            out.col = (a.col + (((bColEff - a.col + 384) % 256) - 128) * ease + 256) % 256;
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
        if ((profF && profF.useColorWheel) || a.col <= 15 || bColEff <= 15) {
          out.col = snapped ? bColEff : a.col;
        } else {
          out.col = (a.col + (((bColEff - a.col + 384) % 256) - 128) * ease + 256) % 256;
        }
      } else {
        // Full Par LED & Strobe playback (termasuk macro, speed, aux1!)
        out.r = a.r + (bREff - a.r) * ease;
        out.g = a.g + (bGEff - a.g) * ease;
        out.b = a.b + (bBEff - a.b) * ease;
        out.w = a.w + (bWEff - a.w) * ease;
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

  const pProg = effSweepMaxMs > 0
    ? clamp(effElapsed / Math.max(1, isOverlapSweep ? effFadeSpanMs : ((slotAnyCrossed ? crossFadeMsGlobal : rawDurMs) + effSweepMaxMs)), 0, 1)
    : (slotAnyCrossed ? pCrossGlobal : pOrig);
  sl.progress = pProg;
  if ((pProg < 1 && nowMs - lastUiTick >= 95) || (pProg >= 1 && !sl.uiDoneAtOne)) {
    if (pProg >= 1) sl.uiDoneAtOne = true;
    if (activeTab === "cue") {
      const cardProg = document.querySelector(`.cue-pad-card[data-cuebtn-id="${btn.id}"] .cue-pad-prog`);
      if (cardProg) cardProg.style.width = Math.round(pProg * 100) + "%";
    }
  }

  if (isSlotFrozen) return;

  if (btn.trigger === "go") {
    if (pProg >= 1) sl.waitGo = true;
    return;
  }

  const hasOneStepAutoFinish = !!(btn.steps.length === 1 && sl.mode === "button" && !sl.isFlash && !sl.isSwop && !sl.isTemp && !sl.isTimedFlash && ((btn.loopCount || 0) > 0 || (!btn.loop && btn.jumpToCueId)));

  if (btn.trigger === "beat") {
    if (btn.steps.length === 1 && sl.mode === "button" && !hasOneStepAutoFinish) return;
    if (!micBeat.active || micBeat.hasBeatDrive === false) {
      if ((sl.beatScaledElapsedMs || 0) >= beatCycleMs) {
        const carry = (sl.beatScaledElapsedMs || 0) - beatCycleMs;
        advanceCueSlotStep(sl, nowMs, carry);
      }
    }
    return;
  }

  if (effElapsed >= totalStepMs) {
    const carryMs = effElapsed - totalStepMs;
    if (btn.steps.length === 1 && sl.mode === "button" && !hasOneStepAutoFinish) return;
    advanceCueSlotStep(sl, nowMs, carryMs);
  }
}

let lastCueBarSig = "";

// Fase 4 v14.0: Playback Autoload Ownership, Cycle Guard & Blind Isolation
const _autoloadOwnersByTarget = new Map(); // targetBtnId -> Set<parentBtnId>
const _manualCueIds = new Set();           // btnId started manually (non-autoload)
const _autoloadActiveChain = new Set();    // active recursion/cycle guard
let _autoloadDepth = 0;
const MAX_AUTOLOAD_DEPTH = 4;

function clearAutoloadRuntimeTracking() {
  _autoloadOwnersByTarget.clear();
  _manualCueIds.clear();
  _autoloadActiveChain.clear();
  _autoloadDepth = 0;
}

function exportAutoloadOwnershipSnapshot() {
  const ownersObj = {};
  _autoloadOwnersByTarget.forEach((setVal, k) => {
    ownersObj[k] = Array.from(setVal);
  });
  return {
    owners: ownersObj,
    manual: Array.from(_manualCueIds)
  };
}

function restoreAutoloadOwnershipSnapshot(snap) {
  clearAutoloadRuntimeTracking();
  if (!snap || typeof snap !== "object") return;
  if (Array.isArray(snap.manual)) {
    snap.manual.forEach((id) => { if (typeof id === "string" && id) _manualCueIds.add(id); });
  }
  if (snap.owners && typeof snap.owners === "object") {
    Object.keys(snap.owners).forEach((tid) => {
      const arr = snap.owners[tid];
      if (Array.isArray(arr) && arr.length) _autoloadOwnersByTarget.set(tid, new Set(arr));
    });
  }
}

function isCueOwnedOnlyByAutoload(btnId) {
  const owners = _autoloadOwnersByTarget.get(btnId);
  return !!(owners && owners.size > 0 && !_manualCueIds.has(btnId));
}

function releaseAutoloadsForParent(parentBtnId, useSmoothRelease = true) {
  if (!parentBtnId || !_autoloadOwnersByTarget.size) return;
  const toRelease = [];
  _autoloadOwnersByTarget.forEach((owners, targetId) => {
    if (!owners || !owners.has(parentBtnId)) return;
    owners.delete(parentBtnId);
    if (owners.size === 0) {
      _autoloadOwnersByTarget.delete(targetId);
      if (!_manualCueIds.has(targetId) && isCueBtnRunning(targetId) && !_autoloadActiveChain.has(targetId)) {
        toRelease.push(targetId);
      }
    }
  });
  for (let k = 0; k < toRelease.length; k++) {
    stopCueSlotByBtnId(toRelease[k], useSmoothRelease, false, { fromAutoload: true });
  }
}

function syncAutoloadsForParentSlot(slot, nowMs = null) {
  // GUARD #4: Blind Mode Isolation — jangan pernah bocorkan Cue Autoload ke panggung Art-Net saat Blind Edit!
  if (typeof faderBlind !== "undefined" && faderBlind) return;
  if (!slot || !slot.curBtn || !Array.isArray(slot.curBtn.steps)) return;
  if (slot.isFlash || slot.isSwop || slot.isTemp || slot.isTimedFlash || slot.isPreload) return;

  const parentId = slot.btnId;
  if (!parentId) return;
  // GUARD #1: Anti-Infinite Loop / Cycle Guard
  if (_autoloadActiveChain.has(parentId) || _autoloadDepth >= MAX_AUTOLOAD_DEPTH) {
    if (typeof pushSystemLog === "function") {
      pushSystemLog(`Autoload cycle/depth guard menghentikan rantai pada Cue "${slot.curBtn.name}".`, "warn", "AUTOLOAD-CYCLE");
    }
    return;
  }

  const stepObj = slot.curBtn.steps[slot.stepIdx];
  const list = (stepObj && Array.isArray(stepObj.autoloads)) ? stepObj.autoloads : [];
  const nextOnSet = new Set();
  const offList = [];
  for (let i = 0; i < list.length; i++) {
    const al = list[i];
    if (!al || typeof al.btnId !== "string" || !al.btnId || al.btnId === parentId) continue;
    if (al.action === "off") offList.push(al.btnId);
    else nextOnSet.add(al.btnId);
  }

  const refNow = Number.isFinite(nowMs) ? nowMs : (activeNowMs || performance.now());
  _autoloadActiveChain.add(parentId);
  _autoloadDepth++;
  try {
    // 1. Auto-release target lama milik induk ini yang tidak lagi aktif di step baru
    const staleRelease = [];
    _autoloadOwnersByTarget.forEach((owners, targetId) => {
      if (!owners || !owners.has(parentId) || nextOnSet.has(targetId)) return;
      owners.delete(parentId);
      if (owners.size === 0) {
        _autoloadOwnersByTarget.delete(targetId);
        if (!_manualCueIds.has(targetId) && isCueBtnRunning(targetId) && !_autoloadActiveChain.has(targetId)) {
          staleRelease.push(targetId);
        }
      }
    });
    for (let k = 0; k < staleRelease.length; k++) {
      stopCueSlotByBtnId(staleRelease[k], true, false, { fromAutoload: true });
    }

    // 2. Jalankan aksi eksplisit "off"
    for (let k = 0; k < offList.length; k++) {
      const tid = offList[k];
      if (tid === parentId || _autoloadActiveChain.has(tid)) continue;
      if (isCueBtnRunning(tid)) {
        stopCueSlotByBtnId(tid, true, false, { fromAutoload: true });
      }
    }

    // 3. Jalankan aksi "on" dengan Cycle Guard & Orphan Safety
    nextOnSet.forEach((tid) => {
      if (tid === parentId || _autoloadActiveChain.has(tid) || _autoloadDepth >= MAX_AUTOLOAD_DEPTH) return;
      // GUARD #3: Orphan Safety — lewati target yang sudah dihapus/tidak ditemukan tanpa crash
      if (!findCueButtonAnywhere(tid)) return;
      let owners = _autoloadOwnersByTarget.get(tid);
      if (!owners) {
        owners = new Set();
        _autoloadOwnersByTarget.set(tid, owners);
      }
      owners.add(parentId);
      if (!isCueBtnRunning(tid)) {
        startCueButton(tid, "button", 0, 0, refNow, { fromAutoload: true, autoloadParentId: parentId });
      }
    });
  } finally {
    _autoloadDepth--;
    _autoloadActiveChain.delete(parentId);
  }
}
function tickPlayback(nowMs) {
  // Prune finished smooth-release transitions (termasuk durasi Delay Sweep / Overlap · wall-clock aktif meski FREEZE!)
  if (cueReleaseTransitions.length) {
    cueReleaseTransitions = cueReleaseTransitions.filter((r) => (nowMs - r.t0Ms) < (r.totalMs || ((r.durMs || 0) + (r.maxDelayMs || 0))));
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
  if (!audioEl || audioEl.paused || autoShowPlaying || (typeof isSuperScenePlaying === "function" && isSuperScenePlaying())) return;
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

function transitionFixturesTo(targetsMap, orderedTargets = null) {
  const fadeSec = Number(state.buskFadeSec || 0);
  let durMs = Math.round(fadeSec * 1000);
  const hasTiming = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
  let delaysByFx = null;
  let fadeDurByFx = null;
  let maxDelayMs = 0;
  let totalMs = durMs;
  if (hasTiming && typeof fillMatricksDelaysByFixture === "function" && targetsMap && targetsMap.size > 1) {
    let orderList = Array.isArray(orderedTargets) && orderedTargets.length
      ? orderedTargets
      : Array.from(targetsMap.keys()).sort((a, b) => ((state.fx[a]?.x ?? 0) - (state.fx[b]?.x ?? 0)) || (a - b));
    const hasCustomOrd = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false);
    if (hasCustomOrd && typeof orderFixtureIndicesByLayout === "function") {
      orderList = orderFixtureIndicesByLayout(orderList, false);
    }
    const cfg = typeof getActiveSweepMatricksCfg === "function" ? getActiveSweepMatricksCfg(true) : null;
    const sw = fillMatricksDelaysByFixture(orderList, cfg, null, { preserveOrder: hasCustomOrd, fadeSec });
    if (sw.maxDelayMs > 0) {
      delaysByFx = sw.delaysByFx;
      maxDelayMs = sw.maxDelayMs;
      if (sw.timingMode === "overlap") {
        durMs = Math.round(sw.perFxFadeMs || durMs);
        fadeDurByFx = sw.fadeDurByFx || null;
        totalMs = Math.max(Math.round(fadeSec * 1000), durMs + maxDelayMs);
      } else {
        totalMs = durMs + maxDelayMs;
      }
    }
  }
  if (durMs <= 20 && maxDelayMs <= 0) {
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
  smoothTrans = { t0: activeNowMs || performance.now(), durMs, maxDelayMs, totalMs, delaysByFx, fadeDurByFx, fromMap, toMap: targetsMap };
}

function tickSmoothTransition(nowMs) {
  if (!smoothTrans) return;
  const elapsed = nowMs - smoothTrans.t0;
  const totalDur = Math.max(1, smoothTrans.totalMs || ((smoothTrans.durMs || 0) + (smoothTrans.maxDelayMs || 0)));
  const doneAll = elapsed >= totalDur;
  smoothTrans.toMap.forEach((toObj, idx) => {
    const f = state.fx[idx];
    const fromObj = smoothTrans.fromMap.get(idx);
    if (!f || !fromObj) return;
    const dMs = (smoothTrans.delaysByFx && smoothTrans.delaysByFx[idx]) ? smoothTrans.delaysByFx[idx] : 0;
    const fxDur = (smoothTrans.fadeDurByFx && smoothTrans.fadeDurByFx[idx] > 0) ? smoothTrans.fadeDurByFx[idx] : (smoothTrans.durMs || 0);
    const locEl = elapsed - dMs;
    const p = doneAll ? 1 : (locEl < 0 ? 0 : (fxDur <= 20 ? 1 : clamp(locEl / Math.max(1, fxDur), 0, 1)));
    const ease = p * p * (3 - 2 * p);
    Object.keys(toObj).forEach((k) => {
      if (k === "pan" || k === "tilt" || k === "dim" || k === "r" || k === "g" || k === "b" || k === "w" || k === "zoom" || k === "focus") {
        f[k] = fromObj[k] + (toObj[k] - fromObj[k]) * ease;
      } else if (p >= 0.45) {
        f[k] = toObj[k];
      } else {
        f[k] = fromObj[k];
      }
    });
  });
  if (doneAll) {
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
    const rawAuto = (st && Array.isArray(st.autoloads)) ? st.autoloads : [];
    const seenAuto = new Set();
    const autoloads = rawAuto.slice(0, 8)
      .filter((al) => al && typeof al === "object" && typeof al.btnId === "string" && al.btnId.trim() && al.btnId.trim() !== o.id)
      .map((al) => ({
        btnId: al.btnId.trim().slice(0, 40),
        action: al.action === "off" ? "off" : "on"
      }))
      .filter((al) => {
        if (seenAuto.has(al.btnId)) return false;
        seenAuto.add(al.btnId);
        return true;
      });
    return {
      time: safeNum(st && st.time, 0, 60, 1.0),
      hold: safeNum(st && st.hold, 0, 30, 0.3),
      recipeCol: typeof normalizeStepRecipeColSlot === "function" ? normalizeStepRecipeColSlot(st && st.recipeCol) : "",
      autoloads,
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
    const phOn  = !!(d.phaserActive && d.phaser && typeof d.phaser === "object");
    const pmOn  = !!(d.pixelMapActive && d.pixelMap && typeof d.pixelMap === "object");
    if (patOn || parOn || strOn || chOn || phOn || pmOn) {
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
          beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(d.pp.beats, 4) : safeNum(d.pp.beats, 0.25, 32, 4),
          spread: safeNum(d.pp.spread, 0, 100, 25),
          rev: cDir(d.pp.dirMode, !!d.pp.rev) === "rev",
          dirMode: cDir(d.pp.dirMode, !!d.pp.rev),
          mirror: ([0, 2, 4].includes(Number(d.pp.wings)) ? Number(d.pp.wings) : (d.pp.mirror !== undefined ? (d.pp.mirror ? 2 : 0) : 2)) >= 2,
          wings: [0, 2, 4].includes(Number(d.pp.wings)) ? Number(d.pp.wings) : (d.pp.mirror !== undefined ? (d.pp.mirror ? 2 : 0) : 2),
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
          beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(d.ppPar.beats, 4) : safeNum(d.ppPar.beats, 0.25, 16, 4),
          spread: safeNum(d.ppPar.spread, 0, 100, 25),
          rev: cDir(d.ppPar.dirMode, !!d.ppPar.rev) === "rev",
          dirMode: cDir(d.ppPar.dirMode, !!d.ppPar.rev),
          mirror: ([0, 2, 4].includes(Number(d.ppPar.wings)) ? Number(d.ppPar.wings) : (d.ppPar.mirror ? 2 : 0)) >= 2,
          wings: [0, 2, 4].includes(Number(d.ppPar.wings)) ? Number(d.ppPar.wings) : (d.ppPar.mirror ? 2 : 0),
          block: cBlk(d.ppPar.block),
          group: cGrp(d.ppPar.group),
          shuffle: !!d.ppPar.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.ppPar.shuffleSeed, 1, 999999, 1))),
          colA: cHex(d.ppPar.colA, "#ff7a14"),
          colB: cHex(d.ppPar.colB, "#00e5ff"),
          useRecipeA: !!d.ppPar.useRecipeA,
          useRecipeB: !!d.ppPar.useRecipeB,
          waveform: cWave(d.ppPar.waveform),
          width: Math.round(safeNum(d.ppPar.width, 15, 85, 35)),
          floor: Math.round(safeNum(d.ppPar.floor, 0, 60, 0))
        } : null,
        strobePatActive: strOn,
        ppStrobe: strOn ? {
          type: (typeof STROBE_PATTERNS_DEF !== "undefined" && STROBE_PATTERNS_DEF[d.ppStrobe.type]) ? d.ppStrobe.type : "drop_mgun",
          intensity: safeNum(d.ppStrobe.intensity, 10, 100, 100),
          period: safeNum(d.ppStrobe.period, 0.25, 12, 2),
          beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(d.ppStrobe.beats, 2) : safeNum(d.ppStrobe.beats, 0.25, 16, 2),
          spread: safeNum(d.ppStrobe.spread, 0, 100, 25),
          rev: cDir(d.ppStrobe.dirMode, !!d.ppStrobe.rev) === "rev",
          dirMode: cDir(d.ppStrobe.dirMode, !!d.ppStrobe.rev),
          mirror: ([0, 2, 4].includes(Number(d.ppStrobe.wings)) ? Number(d.ppStrobe.wings) : (d.ppStrobe.mirror ? 2 : 0)) >= 2,
          wings: [0, 2, 4].includes(Number(d.ppStrobe.wings)) ? Number(d.ppStrobe.wings) : (d.ppStrobe.mirror ? 2 : 0),
          block: cBlk(d.ppStrobe.block),
          group: cGrp(d.ppStrobe.group),
          shuffle: !!d.ppStrobe.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.ppStrobe.shuffleSeed, 1, 999999, 1))),
          colA: cHex(d.ppStrobe.colA, "#ffffff"),
          colB: cHex(d.ppStrobe.colB, "#00e5ff"),
          useRecipeA: !!d.ppStrobe.useRecipeA,
          useRecipeB: !!d.ppStrobe.useRecipeB,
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
          wings: [0, 2, 4].includes(Number(d.chase.wings)) ? Number(d.chase.wings) : (d.chase.mirror ? 2 : 0),
          shuffle: !!d.chase.shuffle,
          shuffleSeed: Math.max(1, Math.round(safeNum(d.chase.shuffleSeed, 1, 999999, 1))),
          colMode: ["none", "swap2", "swap3", "swap4", "rainbow"].includes(d.chase.colMode) ? d.chase.colMode : "none",
          colA: cHex(d.chase.colA, "#ffffff"),
          colB: cHex(d.chase.colB, "#00e5ff"),
          colC: cHex(d.chase.colC, "#ffb347"),
          colD: cHex(d.chase.colD, "#ff2ea6"),
          useRecipeA: !!d.chase.useRecipeA,
          useRecipeB: !!d.chase.useRecipeB,
          period: safeNum(d.chase.period, 0.2, 16, 2),
          beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(d.chase.beats, 2) : safeNum(d.chase.beats, 0.25, 16, 2)
        } : null,
        phaserActive: phOn,
        phaser: (() => {
          if (!phOn) return null;
          const sp = typeof sanitizePhaserObj === "function" ? sanitizePhaserObj(d.phaser) : Object.assign({}, d.phaser);
          if (sp && sp.target === "selected") sp.target = "all";
          return sp;
        })(),
        pixelMapActive: pmOn,
        pixelMap: pmOn ? (typeof sanitizePixelMapObj === "function" ? sanitizePixelMapObj(d.pixelMap) : Object.assign({}, d.pixelMap)) : null
      };
    }
  }

  return {
    id: "cb_imp_" + Date.now() + "_" + fallbackIdx + "_" + Math.floor(Math.random() * 9999),
    name: (typeof o.name === "string" && o.name.trim()) ? o.name.trim().slice(0, 36) : ("Cue Impor " + (fallbackIdx + 1)),
    color: validColors.includes(o.color) ? o.color : "cyan",
    target: validTgt,
    pressMode: normalizeCuePressMode(o.pressMode),
    priority: normalizeCuePriority(o.priority),
    offOnOverwrite: o.offOnOverwrite !== undefined ? !!o.offOnOverwrite : true,
    stomp: normalizeCueStompMode(o.stomp),
    releaseMaskBits: typeof normalizeReleaseMaskBits === "function" ? normalizeReleaseMaskBits(o.releaseMaskBits) : ATTR_BIT_ALL,
    haloColor: typeof normalizeHaloColor === "function" ? normalizeHaloColor(o.haloColor) : "",
    iconKey: typeof normalizeStageIconKey === "function" ? normalizeStageIconKey(o.iconKey) : "",
    recipeCol: typeof normalizeRecipeColSlot === "function" ? normalizeRecipeColSlot(o.recipeCol) : "",
    phaserPure: !!o.phaserPure,
    pixelMapPure: !!o.pixelMapPure,
    loop: o.loop !== undefined ? !!o.loop : true,
    playDir: typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(o.playDir) : "fwd",
    loopCount: Math.round(safeNum(o.loopCount, 0, 16, 0)),
    jumpToCueId: (typeof o.jumpToCueId === "string" && o.jumpToCueId.trim() && o.jumpToCueId.trim() !== o.id) ? o.jumpToCueId.trim().slice(0, 40) : "",
    trigger: ["timer", "beat", "go"].includes(o.trigger) ? o.trigger : "timer",
    beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(o.beats, 2) : safeNum(o.beats, 0.25, 32, 2),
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
  const idRemap = new Map();
  const copies = buttons.map((b, idx) => {
    const copy = sanitizeImportedCueButton(b, idx);
    if (b && typeof b.id === "string" && b.id.trim()) idRemap.set(b.id.trim(), copy.id);
    return copy;
  });
  copies.forEach((copy) => {
    (copy.steps || []).forEach((st) => {
      if (!Array.isArray(st.autoloads)) return;
      st.autoloads = st.autoloads
        .map((al) => ({ btnId: idRemap.get(al.btnId) || al.btnId, action: al.action }))
        .filter((al) => al.btnId !== copy.id);
    });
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
  let period = (dfx.pixelMapActive && dfx.pixelMap && typeof getPixelMapEffectivePeriodSec === "function")
    ? getPixelMapEffectivePeriodSec(dfx.pixelMap)
    : ((dfx.phaserActive && dfx.phaser && typeof getPhaserEffectivePeriodSec === "function")
    ? getPhaserEffectivePeriodSec(dfx.phaser)
    : (dfx.patActive && dfx.pp
    ? (state.bpmSync ? Math.max(0.25, (dfx.pp.beats || 4) * (60 / clamp(state.bpm, 40, 240))) : Math.max(0.5, dfx.pp.period || 4))
    : (dfx.parPatActive && dfx.ppPar ? getParEffectivePeriodSec(dfx.ppPar)
    : (dfx.strobePatActive && dfx.ppStrobe ? getStrobeEffectivePeriodSec(dfx.ppStrobe) : savedChasePeriod))));
  const primaryDir = (dfx.phaserActive && dfx.phaser)
    ? dfx.phaser.dirMode
    : ((dfx.patActive && dfx.pp)
    ? dfx.pp.dirMode
    : ((dfx.parPatActive && dfx.ppPar) ? dfx.ppPar.dirMode
    : ((dfx.strobePatActive && dfx.ppStrobe) ? dfx.ppStrobe.dirMode
    : (dfx.chaseActive && dfx.chase ? dfx.chase.dirMode : "fwd"))));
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
          const lim = applyPanTiltLimiter(f, clamp(s.pan + ev.panOff, 0, 255), clamp(s.tilt + ev.tiltOff, 0, 255), i);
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
      if (dfx.phaserActive && dfx.phaser && typeof applyPhaserToOutput === "function" && typeof resolvePhaserCueSlotRank === "function") {
        const rc = resolvePhaserCueSlotRank(dfx.phaser, tgtSet, i, false);
        if (rc.rank >= 0) {
          const prof = getFixtureProfile(f);
          dimMul = applyPhaserToOutput(i, f, prof, s, dimMul, tSample, dfx.phaser, rc.rank, rc.count, 1, 1, 1, 1, false, true, false, false);
          if (f.type === "beam") {
            const lim = applyPanTiltLimiter(f, s.pan, s.tilt, i);
            s.pan = lim.pan; s.tilt = lim.tilt;
          }
        }
      }
      if (dfx.pixelMapActive && dfx.pixelMap && typeof applyPixelMapToOutput === "function") {
        const prof = getFixtureProfile(f);
        dimMul = applyPixelMapToOutput(i, f, prof, s, dimMul, tSample, dfx.pixelMap, 1, 1, tgtSet, false, true, false, false);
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
  if (rowKey === "dim") return !!mask.dim;
  if (rowKey === "strobe") return !!mask.gobo;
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
