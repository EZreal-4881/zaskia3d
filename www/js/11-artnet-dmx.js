"use strict";
/* ============================================================================
   Zaskia3D — 11-artnet-dmx.js: Live DMX 512 Buffer, Auto-Nudge Beam, Art-Net UDP, Failsafe ESP32 & Background Worker
   ============================================================================ */

/* ============================================================================
   15. SINGLE-GATE LIVE DMX 512 BUFFER + BACKGROUND ART-NET FOREGROUND SERVICE
   ============================================================================ */
const beamNudgeState = [];
// GUARD: Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MCU Beam tidak reset.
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

const dmxUniverse = new Uint8Array(2048);
const blindHoldUniverse = new Uint8Array(2048);
const artNetUnivHadData = [true, false, false, false];

const BLIND_FADER_KEYS = [
  "dim", "pan", "tilt", "col", "r", "g", "b", "w",
  "strobe", "gobo", "prism", "prot", "prism2", "fx",
  "zoom", "focus", "ptSpeed", "ringDim", "ringCol", "ringFx",
  "macro", "speed", "aux1"
];
let blindBaseFx = null;
let blindHoldEff = null;
let blindBaseRecipes = null;
let blindBaseLayoutProj = null;
let blindBaseLayoutOrder = null;
let blindBaseLayoutManualPos = null;
let blindBasePhaser = null;
let blindBaseCustomPhasers = null;
let blindBasePhaserRunning = false;
let blindBasePhaserTargets = null;
let blindBasePhaserOrigin = 0;
let blindBasePhaserOriginByType = null;
let blindBasePhaserSoftEnv = 1;
let blindBasePhaserOverlay = null;
let blindBasePixelMap = null;
let blindBaseCustomPixelMaps = null;
let blindBasePixelMapRunning = false;
let blindBasePixelMapOrigin = 0;
let blindBasePixelMapOriginByType = null;
let blindBasePixelMapSoftEnv = 1;
let blindBasePixelMapOverlay = null;
let blindBaseSelSet = null;       // Snapshot pilihan lampu `sel` saat masuk Blind (mencegah target "selected" bocor ke live_base)
let blindPrevHighlight = false;
let blindEnteredAtMs = 0;
let blindCueTarget = null;        // { btnId, stepIdx, btnName, target } saat mode BlindEdit Cue (gaya grandMA3)
let blindCueBaseline = null;      // Snapshot awal step Cue yang sedang diedit Blind (untuk diff & Clear Selection)
let blindUndoStack = [];          // Isolated Undo stack khusus draft fader Blind (0% sentuh panggung Live / undoStack utama)
let blindRedoStack = [];
const BLIND_FADE_PRESETS = [0, 1, 2, 3];

function clearBlindUndoHistory() {
  blindUndoStack = [];
  blindRedoStack = [];
}

function captureBlindFxSnapshot() {
  return JSON.stringify({
    fx: state.fx.map(cloneBlindFx),
    colorRecipes: state.colorRecipes ? Object.assign({}, state.colorRecipes) : makeDefaultColorRecipes(),
    layout2d: state.layout2d ? {
      proj: state.layout2d.proj || "front",
      order: Array.isArray(state.layout2d.order) ? state.layout2d.order.slice() : [],
      manualPos: state.layout2d.manualPos ? JSON.parse(JSON.stringify(state.layout2d.manualPos)) : {}
    } : makeDefaultLayout2d(),
    phaser: (state.phaser && typeof clonePhaserObj === "function") ? clonePhaserObj(state.phaser) : null,
    customPhasers: Array.isArray(state.customPhasers) ? JSON.parse(JSON.stringify(state.customPhasers)) : [],
    phaserRunning: !!(typeof phaserRunning !== "undefined" && phaserRunning),
    pixelMap: (state.pixelMap && typeof clonePixelMapObj === "function") ? clonePixelMapObj(state.pixelMap) : null,
    customPixelMaps: Array.isArray(state.customPixelMaps) ? JSON.parse(JSON.stringify(state.customPixelMaps)) : [],
    pixelMapRunning: !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning)
  });
}

function pushBlindUndo() {
  if (!faderBlind) return;
  const snap = captureBlindFxSnapshot();
  if (blindUndoStack.length && blindUndoStack[blindUndoStack.length - 1] === snap) return;
  blindUndoStack.push(snap);
  const cap = (typeof MAX_UNDO === "number" && MAX_UNDO > 0) ? MAX_UNDO : 40;
  if (blindUndoStack.length > cap) blindUndoStack.shift();
  blindRedoStack = [];
  if (typeof syncUndoButtons === "function") syncUndoButtons();
}

function _applyBlindUndoSnapshot(jsonStr, label) {
  let parsed = null;
  try { parsed = JSON.parse(jsonStr); } catch (_) { return false; }
  const arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.fx) ? parsed.fx : null);
  if (!arr || arr.length !== state.fx.length) return false;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;
  _restoreStateFxFromBase(arr);
  if (parsed && !Array.isArray(parsed)) {
    if (parsed.colorRecipes && typeof parsed.colorRecipes === "object") {
      state.colorRecipes = Object.assign(makeDefaultColorRecipes(), parsed.colorRecipes);
      if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
    }
    if (parsed.layout2d && typeof parsed.layout2d === "object") {
      state.layout2d = Object.assign(makeDefaultLayout2d(), parsed.layout2d);
      if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
    }
    if (parsed.phaser && typeof sanitizePhaserObj === "function") {
      state.phaser = sanitizePhaserObj(parsed.phaser);
    }
    if (Array.isArray(parsed.customPhasers) && typeof sanitizePhaserObj === "function") {
      state.customPhasers = parsed.customPhasers.map((p) => sanitizePhaserObj(p));
    }
    if (parsed.phaserRunning !== undefined && typeof phaserRunning !== "undefined") {
      phaserRunning = !!parsed.phaserRunning;
      if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.phaser = false;
      if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.phaser = null;
      if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.phaser = phaserRunning ? 1 : 0;
      if (phaserRunning && typeof resolvePhaserTargetIndices === "function") {
        phaserTargets = resolvePhaserTargetIndices(state.phaser, false);
      } else if (!phaserRunning) {
        phaserTargets = null;
      }
    }
    if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
    if (parsed.pixelMap && typeof sanitizePixelMapObj === "function") {
      state.pixelMap = sanitizePixelMapObj(parsed.pixelMap);
    }
    if (Array.isArray(parsed.customPixelMaps) && typeof sanitizePixelMapObj === "function") {
      state.customPixelMaps = parsed.customPixelMaps.map((p) => sanitizePixelMapObj(p));
    }
    if (parsed.pixelMapRunning !== undefined && typeof pixelMapRunning !== "undefined") {
      pixelMapRunning = !!parsed.pixelMapRunning;
      if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.pixelMap = false;
      if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.pixelMap = null;
      if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.pixelMap = pixelMapRunning ? 1 : 0;
    }
    if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncUndoButtons === "function") syncUndoButtons();
  showToast(label, "info");
  return true;
}

function doBlindUndo() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Blind Undo")) return;
  if (!faderBlind || !blindUndoStack.length) return;
  blindRedoStack.push(captureBlindFxSnapshot());
  const prev = blindUndoStack.pop();
  _applyBlindUndoSnapshot(prev, "🕶 Blind: Perubahan fader diurungkan (Undo).");
}

function doBlindRedo() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Blind Redo")) return;
  if (!faderBlind || !blindRedoStack.length) return;
  blindUndoStack.push(captureBlindFxSnapshot());
  const next = blindRedoStack.pop();
  _applyBlindUndoSnapshot(next, "🕶 Blind: Perubahan fader dikembalikan (Redo).");
}

function cloneBlindFx(f) {
  const c = Object.assign({}, f);
  if (Array.isArray(f.rawCh)) c.rawCh = f.rawCh.slice();
  return c;
}

function resetBlindRuntimeState() {
  faderBlind = false;
  faderBlindView = "blind";
  blindBaseFx = null;
  blindHoldEff = null;
  blindBaseRecipes = null;
  blindBaseLayoutProj = null;
  blindBaseLayoutOrder = null;
  blindBaseLayoutManualPos = null;
  blindBasePhaser = null;
  blindBaseCustomPhasers = null;
  blindBasePhaserRunning = false;
  blindBasePhaserTargets = null;
  blindBasePhaserOrigin = 0;
  blindBasePhaserOriginByType = null;
  blindBasePhaserSoftEnv = 1;
  blindBasePhaserOverlay = null;
  blindBasePixelMap = null;
  blindBaseCustomPixelMaps = null;
  blindBasePixelMapRunning = false;
  blindBasePixelMapOrigin = 0;
  blindBasePixelMapOriginByType = null;
  blindBasePixelMapSoftEnv = 1;
  blindBasePixelMapOverlay = null;
  blindBaseSelSet = null;
  blindPrevHighlight = false;
  blindEnteredAtMs = 0;
  blindCueTarget = null;
  blindCueBaseline = null;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;
  clearBlindUndoHistory();
  blindHoldUniverse.fill(0);
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof syncUndoButtons === "function") syncUndoButtons();
}

function getBlindSafeUndoOverrides() {
  if (!faderBlind) return null;
  return {
    colorRecipes: blindBaseRecipes ? Object.assign({}, blindBaseRecipes) : undefined,
    phaser: (blindBasePhaser && typeof clonePhaserObj === "function") ? clonePhaserObj(blindBasePhaser) : undefined,
    customPhasers: Array.isArray(blindBaseCustomPhasers) ? JSON.parse(JSON.stringify(blindBaseCustomPhasers)) : undefined,
    pixelMap: (blindBasePixelMap && typeof clonePixelMapObj === "function") ? clonePixelMapObj(blindBasePixelMap) : undefined,
    customPixelMaps: Array.isArray(blindBaseCustomPixelMaps) ? JSON.parse(JSON.stringify(blindBaseCustomPixelMaps)) : undefined,
    layout2d: Array.isArray(blindBaseLayoutOrder) ? {
      proj: (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front") ? blindBaseLayoutProj : ((state.layout2d && state.layout2d.proj) || "front"),
      order: blindBaseLayoutOrder.slice(),
      manualPos: blindBaseLayoutManualPos ? JSON.parse(JSON.stringify(blindBaseLayoutManualPos)) : {}
    } : undefined
  };
}

function getBlindNonFxChangeLabels() {
  if (!faderBlind || blindCueTarget) return [];
  const parts = [];
  const recipeDirty = !!(blindBaseRecipes && state.colorRecipes && (blindBaseRecipes.colA !== state.colorRecipes.colA || blindBaseRecipes.colB !== state.colorRecipes.colB));
  const layoutDirty = !!(
    (blindBaseLayoutProj && state.layout2d && blindBaseLayoutProj !== (state.layout2d.proj || "front")) ||
    (Array.isArray(blindBaseLayoutOrder) && state.layout2d && blindBaseLayoutOrder.join(",") !== (state.layout2d.order || []).join(",")) ||
    (blindBaseLayoutManualPos && state.layout2d && JSON.stringify(blindBaseLayoutManualPos) !== JSON.stringify(state.layout2d.manualPos || {}))
  );
  const phaserDirty = !!(
    (blindBasePhaser && state.phaser && JSON.stringify(blindBasePhaser) !== JSON.stringify(state.phaser)) ||
    (Array.isArray(blindBaseCustomPhasers) && JSON.stringify(blindBaseCustomPhasers) !== JSON.stringify(state.customPhasers || [])) ||
    (typeof phaserRunning !== "undefined" && blindBasePhaserRunning !== !!phaserRunning)
  );
  const pixelMapDirty = !!(
    (blindBasePixelMap && state.pixelMap && JSON.stringify(blindBasePixelMap) !== JSON.stringify(state.pixelMap)) ||
    (Array.isArray(blindBaseCustomPixelMaps) && JSON.stringify(blindBaseCustomPixelMaps) !== JSON.stringify(state.customPixelMaps || [])) ||
    (typeof pixelMapRunning !== "undefined" && blindBasePixelMapRunning !== !!pixelMapRunning)
  );
  if (recipeDirty) parts.push("Recipe");
  if (layoutDirty) parts.push("2D");
  if (phaserDirty) parts.push("Phaser");
  if (pixelMapDirty) parts.push("PxMap");
  return parts;
}

function getBlindDiffBaseline() {
  if (blindCueTarget && Array.isArray(blindCueBaseline) && blindCueBaseline.length === state.fx.length) {
    return blindCueBaseline;
  }
  return blindBaseFx;
}

function isBlindFixtureDirty(i, baseList = null) {
  const ref = baseList || getBlindDiffBaseline();
  if (!faderBlind || !Array.isArray(ref) || ref.length !== state.fx.length) return false;
  const cur = state.fx[i];
  const base = ref[i];
  if (!cur || !base) return false;
  for (let k = 0; k < BLIND_FADER_KEYS.length; k++) {
    const key = BLIND_FADER_KEYS[k];
    if (Math.abs((Number(cur[key]) || 0) - (Number(base[key]) || 0)) > 0.05) return true;
  }
  if (Array.isArray(cur.rawCh) || Array.isArray(base.rawCh)) {
    const a = Array.isArray(cur.rawCh) ? cur.rawCh : [];
    const b = Array.isArray(base.rawCh) ? base.rawCh : [];
    const len = Math.max(a.length, b.length);
    for (let r = 0; r < len; r++) {
      if ((a[r] || 0) !== (b[r] || 0)) return true;
    }
  }
  return false;
}

function getBlindDirtyFixtureMask() {
  const ref = getBlindDiffBaseline();
  const mask = new Array(state.fx.length).fill(false);
  if (!faderBlind || !Array.isArray(ref) || ref.length !== state.fx.length) return mask;
  for (let i = 0; i < state.fx.length; i++) {
    mask[i] = isBlindFixtureDirty(i, ref);
  }
  return mask;
}

function countBlindDirtyFixtures() {
  const ref = getBlindDiffBaseline();
  if (!faderBlind || !Array.isArray(ref) || ref.length !== state.fx.length) return 0;
  let dirty = 0;
  for (let i = 0; i < state.fx.length; i++) {
    if (isBlindFixtureDirty(i, ref)) dirty++;
  }
  return dirty;
}

// Preallocated pool per fixture index agar computeBlindFrozenFixtureEff 0-allocation di 60fps
const _blindFrozenEffPool = [];

function _getBlindFrozenEffSlot(i, held) {
  let slot = _blindFrozenEffPool[i];
  if (!slot) {
    slot = {};
    _blindFrozenEffPool[i] = slot;
  }
  slot.dim = held.dim; slot.pan = held.pan; slot.tilt = held.tilt; slot.col = held.col;
  slot.r = held.r; slot.g = held.g; slot.b = held.b; slot.w = held.w;
  slot.strobe = held.strobe; slot.gobo = held.gobo; slot.prism = held.prism; slot.prot = held.prot;
  slot.prism2 = held.prism2; slot.fx = held.fx; slot.zoom = held.zoom; slot.focus = held.focus;
  slot.ptSpeed = held.ptSpeed; slot.reset = held.reset; slot.lamp = held.lamp;
  slot.ringDim = held.ringDim; slot.ringCol = held.ringCol; slot.ringFx = held.ringFx;
  slot.macro = held.macro; slot.speed = held.speed; slot.aux1 = held.aux1;
  slot.rawCh = held.rawCh;
  slot.shutterOverride = held.shutterOverride;
  slot._ptLimited = held._ptLimited;
  return slot;
}

function computeBlindFrozenFixtureEff(i, fBase, held) {
  if (!fBase || !held) return held;
  const nowMs = activeNowMs || performance.now();
  const isBoHold = typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold");
  const isBuildUp = typeof isLiveImpactActive === "function" && isLiveImpactActive("buildup");
  const isDropHit = typeof isLiveImpactActive === "function" && isLiveImpactActive("drophit");
  const isBlinder = isFlashActive("blinder");
  const isStrobeFlash = isFlashActive("strobe");
  const isBeamHit = isFlashActive("beamhit") && fBase.type === "beam";
  const isAiDropFlash = !!(
    fBase.type === "beam" && typeof aiDir !== "undefined" && aiDir && aiDir.active &&
    state.aiDirector && state.aiDirector.auth && state.aiDirector.auth.dim !== false &&
    nowMs < (aiDir.dropFlashUntilMs || 0)
  );
  const isFlashingThis = isBlinder || isStrobeFlash || isBeamHit;
  const masterFactor = blackout ? 0 : (masterDim / 100);
  const gmBlinder = !blackout && !isBoHold && !isFlashingThis && typeof getFixtureGroupMasterBlinder === "function" && getFixtureGroupMasterBlinder(i);
  const gmMute = !isFlashingThis && !gmBlinder && typeof getFixtureGroupMasterMute === "function" && getFixtureGroupMasterMute(i);
  const gmScale = (isFlashingThis || gmBlinder || isDropHit) ? 1 : (typeof getFixtureGroupMasterScale === "function" ? getFixtureGroupMasterScale(i) : 1);
  const gmCap = typeof getFixtureGroupMasterCap === "function" ? getFixtureGroupMasterCap(i) : 255;
  const prof = getFixtureProfile(fBase);
  const hasDimLim = typeof hasFixtureDimLimit === "function" && hasFixtureDimLimit(i);
  const isDischargeLim = !!(fBase.type === "beam" && prof && prof.lockDim255);
  const limFloor = (hasDimLim && !isDischargeLim && typeof getFixtureDimLimitMinDmx === "function") ? getFixtureDimLimitMinDmx(i) : 0;
  const limCeil = (hasDimLim && typeof getFixtureDimLimitMaxDmx === "function") ? getFixtureDimLimitMaxDmx(i) : 255;
  const effCeilCap = isFlashingThis ? gmCap : Math.min(gmCap, limCeil);
  const gmHue = typeof getFixtureGroupMasterHue === "function" ? getFixtureGroupMasterHue(i) : 0;
  const gmSat = typeof getFixtureGroupMasterSat === "function" ? getFixtureGroupMasterSat(i) : 1;
  const gmStrobe = typeof getFixtureGroupMasterStrobe === "function" ? getFixtureGroupMasterStrobe(i) : 0;
  const hasGmColor = Math.abs(gmHue) > 0.5 || gmSat < 0.995;
  const hasSafeCmd = !!(fBase.type === "beam" && safeCmdOverride && safeCmdOverride.active);
  let ptClipped = false;
  if (fBase.type === "beam" && typeof getFixturePanTiltBounds === "function") {
    const pb = getFixturePanTiltBounds(fBase, i);
    if (pb && pb.enabled && (held.pan < pb.panMin || held.pan > pb.panMax || held.tilt < pb.tiltMin || held.tilt > pb.tiltMax)) {
      ptClipped = true;
    }
  }
  const needOverride = blackout || isBoHold || isBuildUp || isDropHit || isAiDropFlash || isFlashingThis || gmBlinder || gmMute || hasSafeCmd || hasGmColor || gmStrobe > 0 || masterFactor < 0.999 || gmScale < 0.999 || limFloor > 0.001 || effCeilCap < 254.999 || ptClipped;

  if (!needOverride) return held;

  const wheelWhiteDmx = (prof && prof.wheel && prof.wheel[0]) ? prof.wheel[0].dmx : 0;
  const outEff = _getBlindFrozenEffSlot(i, held);
  outEff.isBlinder = isBlinder || gmBlinder;
  outEff.isStrobeFlash = isStrobeFlash;
  outEff.isBeamHit = isBeamHit;
  outEff.isFlashingThis = isFlashingThis;

  if (hasSafeCmd) {
    if (safeCmdOverride.key === "reset") outEff.reset = safeCmdOverride.value;
    if (safeCmdOverride.key === "lamp") outEff.lamp = safeCmdOverride.value;
  }

  let baseDim = held.dim || 0;
  if (hasDimLim) {
    if (baseDim < limFloor) baseDim = limFloor;
    if (baseDim > limCeil) baseDim = limCeil;
  }
  if (isBuildUp && !isBoHold && !blackout) {
    const bProg = clamp((nowMs - (liveImpactStartMs.buildup || nowMs)) / 3200, 0, 1);
    baseDim = Math.max(baseDim, Math.round(180 + 75 * bProg));
    outEff.strobe = Math.max(outEff.strobe || 0, Math.round(65 + 185 * bProg));
    if (fBase.type === "beam") {
      outEff.tilt = typeof applyTiltRaiseDelta === "function" ? applyTiltRaiseDelta(fBase, outEff.tilt, 22 * bProg) : clamp(outEff.tilt - 22 * bProg, 0, 255);
    } else if (fBase.type === "strobe") {
      if ((outEff.r + outEff.g + outEff.b + outEff.w) < 30) { outEff.r = 255; outEff.g = 255; outEff.b = 255; outEff.w = 255; }
      outEff.macro = 0;
    }
  } else if (isDropHit && !isBoHold && !blackout) {
    baseDim = 255;
    if (fBase.type === "beam") {
      if (typeof calcAimScratch === "function") {
        const tmpAim = calcAimScratch(fBase, fBase.x * 0.4, Math.max(1.2, state.aimY), (state.stage.depth / 2) + 1.4);
        outEff.pan = tmpAim.pan;
        outEff.tilt = tmpAim.tilt;
      }
      outEff.prism = 210; outEff.prot = 145; outEff.strobe = 0;
    } else if (fBase.type === "strobe") {
      if ((outEff.r + outEff.g + outEff.b + outEff.w) < 30) { outEff.r = 255; outEff.g = 255; outEff.b = 255; outEff.w = 255; }
      outEff.strobe = 185; outEff.macro = 0;
    }
  }
  if (isAiDropFlash && !blackout && !isBoHold) {
    baseDim = 255;
    outEff.strobe = 0;
  }

  if (isFlashingThis || gmBlinder) {
    outEff.dim = Math.round(clamp(Math.min(255, effCeilCap), 0, 255));
    if (isBlinder || isStrobeFlash || gmBlinder) {
      if (fBase.type === "beam") {
        outEff.col = wheelWhiteDmx;
        outEff.gobo = 0; outEff.prism = 0; outEff.prot = 0; outEff.prism2 = 0; outEff.fx = 0;
      } else {
        outEff.r = 255; outEff.g = 255; outEff.b = 255; outEff.w = 255; outEff.macro = 0;
      }
    }
    if (isStrobeFlash) {
      outEff.strobe = outEff.dim > 0 ? 255 : 0;
      outEff.shutterOverride = outEff.dim > 0 ? "fast" : "closed";
    } else {
      outEff.strobe = 0;
      outEff.shutterOverride = outEff.dim > 0 ? "open" : "closed";
    }
  } else if (blackout || isBoHold || gmMute) {
    // Blackout/Mute AMAN saat Freeze: padamkan dimmer/shutter/RGBW/ring, PERTAHANKAN Pan/Tilt agar motor Beam tidak pulang ke 0!
    outEff.dim = 0;
    outEff.strobe = 0;
    outEff.ringDim = 0;
    outEff.ringCol = 0;
    outEff.ringFx = 0;
    if (fBase.type !== "beam") {
      outEff.r = 0; outEff.g = 0; outEff.b = 0; outEff.w = 0; outEff.macro = 0;
    }
    outEff.shutterOverride = "closed";
  } else {
    if (hasGmColor && typeof _applyHueSatToRgbScratch === "function" && typeof _gmRgbTmp !== "undefined") {
      if (fBase.type === "beam") {
        const curSlot = resolveBeamWheelSlot(outEff.col || 0, prof);
        const sRgb = (curSlot && curSlot.rgb) ? curSlot.rgb : [255, 255, 255];
        _applyHueSatToRgbScratch(sRgb[0], sRgb[1], sRgb[2], gmHue, gmSat);
        outEff.col = typeof rgbToBeamColDmxSmart === "function"
          ? rgbToBeamColDmxSmart(_gmRgbTmp[0], _gmRgbTmp[1], _gmRgbTmp[2], prof)
          : rgbToNearestBeamWheelDmx(_gmRgbTmp[0], _gmRgbTmp[1], _gmRgbTmp[2], prof);
      } else {
        _applyHueSatToRgbScratch(outEff.r ?? 0, outEff.g ?? 0, outEff.b ?? 0, gmHue, gmSat);
        outEff.r = _gmRgbTmp[0];
        outEff.g = _gmRgbTmp[1];
        outEff.b = _gmRgbTmp[2];
        if (fBase.type === "strobe") outEff.macro = 0;
      }
    }
    if (gmStrobe > 0) {
      outEff.strobe = gmStrobe;
      if (fBase.type === "strobe") outEff.macro = 0;
    }
    const scale = clamp(masterFactor * gmScale, 0, 1);
    outEff.dim = Math.round(clamp(Math.min(baseDim * scale, effCeilCap), 0, 255));
    outEff.ringDim = Math.round(clamp(Math.min((held.ringDim || 0) * scale, effCeilCap), 0, 255));
    if (outEff.dim <= 0) outEff.strobe = 0;
  }
  if (fBase.type === "beam" && typeof applyPanTiltLimiter === "function") {
    const ptLim = applyPanTiltLimiter(fBase, outEff.pan, outEff.tilt, i);
    outEff.pan = ptLim.pan;
    outEff.tilt = ptLim.tilt;
    outEff._ptLimited = true;
  }
  return outEff;
}

function resolveStageLiveFixtureOutput(i, f, fxTime) {
  if (typeof faderBlind !== "undefined" && faderBlind) {
    const fBase = (Array.isArray(blindBaseFx) && blindBaseFx[i]) ? blindBaseFx[i] : f;
    if (faderBlindMode === "freeze" && Array.isArray(blindHoldEff) && blindHoldEff[i]) {
      return computeBlindFrozenFixtureEff(i, fBase, blindHoldEff[i]);
    }
    return computeEffectiveFixtureOutput(i, fBase, fxTime, false, false, false, "live_base");
  }
  if (typeof isSceneMasterHoldReady === "function" && isSceneMasterHoldReady() && typeof computeSceneMasterFixtureEff === "function") {
    return computeSceneMasterFixtureEff(i, f, fxTime, activeNowMs || performance.now());
  }
  return computeEffectiveFixtureOutput(i, f, fxTime);
}

function resolveStagePreviewFixtureOutput(i, f, fxTime) {
  if (!faderBlind) return computeEffectiveFixtureOutput(i, f, fxTime);
  if (faderBlindView === "live") {
    const fBase = (Array.isArray(blindBaseFx) && blindBaseFx[i]) ? blindBaseFx[i] : f;
    if (faderBlindMode === "freeze" && Array.isArray(blindHoldEff) && blindHoldEff[i]) {
      return computeBlindFrozenFixtureEff(i, fBase, blindHoldEff[i]);
    }
    return computeEffectiveFixtureOutput(i, fBase, fxTime, false, false, false, "live_base");
  }
  return computeEffectiveFixtureOutput(i, f, fxTime, false, false, false, "blind_preview");
}

function captureBlindStageOutputs(tmSec, ignoreMaster = true) {
  const fxTime = getFxTimeSec(tmSec);
  if (faderBlind && faderBlindMode === "freeze" && Array.isArray(blindHoldEff) && blindHoldEff.length === state.fx.length) {
    return blindHoldEff.map((e) => {
      const c = Object.assign({}, e);
      if (Array.isArray(e && e.rawCh)) c.rawCh = e.rawCh.slice();
      return c;
    });
  }
  const srcList = (faderBlind && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : state.fx;
  return srcList.map((f, i) => {
    const res = computeEffectiveFixtureOutput(i, f, fxTime, ignoreMaster, false, true, faderBlind ? "live_base" : null);
    const c = Object.assign({}, res);
    if (Array.isArray(res && res.rawCh)) c.rawCh = res.rawCh.slice();
    return c;
  });
}

function setFaderBlindMode(mode) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Mode Blind")) return;
  const next = mode === "freeze" ? "freeze" : "live";
  if (next === faderBlindMode) return;
  const tmSec = activeNowSec || (performance.now() * 0.001);
  if (faderBlind && next === "freeze") {
    blindHoldEff = captureBlindStageOutputs(tmSec, true);
    computeLiveDmxUniverse(tmSec);
    blindHoldUniverse.set(dmxUniverse);
    faderBlindMode = "freeze";
    pushSystemLog("🕶 Blind Mode: FREEZE Panggung — DMX fisik ditahan (Blackout/Flash/Park tetap tembus).");
    showToast("❄️ Panggung di-FREEZE — bebas uji FX, Cue, Look & Fader di 3D (Blackout/Flash tetap tembus).", "info");
  } else if (faderBlind && next === "live") {
    if (Array.isArray(blindHoldEff) && blindHoldEff.length === state.fx.length) {
      liveBuskBlend = {
        t0Ms: activeNowMs || performance.now(),
        durMs: 600,
        fromArr: blindHoldEff.map((e) => Object.assign({}, e))
      };
    }
    faderBlindMode = "live";
    pushSystemLog("🕶 Blind Mode: LIVE JALAN — panggung melanjutkan show dengan fader dasar sebelum Blind.");
    showToast("🟢 Panggung LIVE JALAN — Cue/FX/AI tetap hidup sambil Anda edit fader di 3D.", "ok");
  } else {
    faderBlindMode = next;
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof renderIndikatorTab === "function" && activeTab === "indikator") renderIndikatorTab(true);
}

function setFaderBlindView(view) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Tampilan 3D Blind")) return;
  const next = view === "live" ? "live" : "blind";
  if (next === faderBlindView) return;
  faderBlindView = next;
  if (typeof syncFaderProUI === "function") syncFaderProUI();
}

function setFaderBlindFadeSec(sec) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Fade Blind")) return;
  const v = clamp(Number(sec) || 0, 0, 10);
  faderBlindFadeSec = v;
  if (typeof syncFaderProUI === "function") syncFaderProUI();
}

function cycleFaderBlindFade() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Fade Blind")) return;
  const cur = Number(faderBlindFadeSec) || 0;
  let idx = BLIND_FADE_PRESETS.findIndex((x) => Math.abs(x - cur) < 0.05);
  const next = BLIND_FADE_PRESETS[(idx + 1) % BLIND_FADE_PRESETS.length];
  setFaderBlindFadeSec(next);
}

function clearBlindSelectedFixtures() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Clear Blind")) return;
  if (!faderBlind) return;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;
  const ref = getBlindDiffBaseline();
  if (!Array.isArray(ref) || ref.length !== state.fx.length) return;
  const targets = (sel && sel.size > 0) ? Array.from(sel) : [];
  if (!targets.length) return;
  let cleared = 0;
  if (typeof pushUndo === "function") pushUndo();
  for (let t = 0; t < targets.length; t++) {
    const i = targets[t];
    const f = state.fx[i];
    const base = ref[i];
    if (!f || !base || !isBlindFixtureDirty(i, ref)) continue;
    for (let k = 0; k < BLIND_FADER_KEYS.length; k++) {
      const key = BLIND_FADER_KEYS[k];
      if (base[key] !== undefined) f[key] = base[key];
    }
    if (Array.isArray(base.rawCh)) f.rawCh = base.rawCh.slice();
    cleared++;
  }
  if (cleared === 0) {
    showToast("Lampu terpilih belum diubah dari kondisi awal Blind.", "info");
    return;
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof markDmxDirty === "function") markDmxDirty();
  showToast(`🧹 ${cleared} lampu terpilih di-reset ke baseline Blind.`, "info");
}

function startBlindEditCueStep(btnId, stepIdx = 0) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Blind Cue")) return;
  if (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed) {
    showToast("🎭 Scene Master sedang ARMED — Commit atau Batalkan dulu sebelum masuk Blind Edit.", "warn");
    return;
  }
  if (testRaw && testRaw.active) {
    showToast("Matikan Output Test Raw dulu sebelum memakai Edit Blind Cue.", "warn");
    return;
  }
  const found = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(btnId) : null;
  if (!found || !found.btn || !Array.isArray(found.btn.steps) || !found.btn.steps[stepIdx]) {
    showToast("Step Cue tidak ditemukan.", "warn");
    return;
  }
  const btn = found.btn;
  const stepObj = btn.steps[stepIdx];
  const tmSec = activeNowSec || (performance.now() * 0.001);

  if (typeof clearEditStepPreview === "function") clearEditStepPreview();

  // Jika belum Blind, tangkap snapshot panggung asli (blindBaseFx) dan aktifkan Blind Live-Through!
  if (!faderBlind) {
    blindBaseFx = state.fx.map(cloneBlindFx);
    blindBaseRecipes = state.colorRecipes ? Object.assign({}, state.colorRecipes) : makeDefaultColorRecipes();
    blindBaseLayoutProj = (state.layout2d && state.layout2d.proj === "top") ? "top" : "front";
    blindBaseLayoutOrder = (state.layout2d && Array.isArray(state.layout2d.order)) ? state.layout2d.order.slice() : [];
    blindBaseLayoutManualPos = (state.layout2d && state.layout2d.manualPos) ? JSON.parse(JSON.stringify(state.layout2d.manualPos)) : {};
    blindBasePhaser = (state.phaser && typeof clonePhaserObj === "function") ? clonePhaserObj(state.phaser) : null;
    blindBaseCustomPhasers = Array.isArray(state.customPhasers) ? JSON.parse(JSON.stringify(state.customPhasers)) : [];
    blindBasePhaserRunning = !!(typeof phaserRunning !== "undefined" && phaserRunning);
    blindBasePhaserTargets = Array.isArray(phaserTargets) ? phaserTargets.slice() : null;
    blindBasePhaserOrigin = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && Number.isFinite(fxKindOriginSec.phaser)) ? fxKindOriginSec.phaser : 0;
    blindBasePhaserOriginByType = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && fxKindOriginSec.phaserByType)
      ? Object.assign({}, fxKindOriginSec.phaserByType)
      : { beam: 0, par: 0, strobe: 0 };
    blindBasePhaserSoftEnv = (typeof fxSoftEnv !== "undefined" && fxSoftEnv && Number.isFinite(fxSoftEnv.phaser)) ? fxSoftEnv.phaser : 1;
    blindBasePhaserOverlay = (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) ? fxOverlayCueSlots.phaser : null;
    blindBasePixelMap = (state.pixelMap && typeof clonePixelMapObj === "function") ? clonePixelMapObj(state.pixelMap) : null;
    blindBaseCustomPixelMaps = Array.isArray(state.customPixelMaps) ? JSON.parse(JSON.stringify(state.customPixelMaps)) : [];
    blindBasePixelMapRunning = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning);
    blindBasePixelMapOrigin = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && Number.isFinite(fxKindOriginSec.pixelMap)) ? fxKindOriginSec.pixelMap : 0;
    blindBasePixelMapOriginByType = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && fxKindOriginSec.pixelMapByType)
      ? Object.assign({}, fxKindOriginSec.pixelMapByType)
      : { beam: 0, par: 0, strobe: 0 };
    blindBasePixelMapSoftEnv = (typeof fxSoftEnv !== "undefined" && fxSoftEnv && Number.isFinite(fxSoftEnv.pixelMap)) ? fxSoftEnv.pixelMap : 1;
    blindBasePixelMapOverlay = (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) ? fxOverlayCueSlots.pixelMap : null;
    blindBaseSelSet = (typeof sel !== "undefined" && sel) ? new Set(sel) : new Set();
    blindHoldEff = captureBlindStageOutputs(tmSec, true);
    computeLiveDmxUniverse(tmSec);
    blindHoldUniverse.set(dmxUniverse);
    blindPrevHighlight = !!(typeof faderHighlight !== "undefined" && faderHighlight);
    blindEnteredAtMs = activeNowMs || performance.now();
    faderBlindMode = "live";
    faderBlind = true;
  } else {
    // Jika sudah Blind biasa, sinkronkan sandbox non-fx & fx ke blindBase* agar draft lama tidak tercampur diam-diam di Mode Edit Cue
    if (Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) {
      _restoreStateFxFromBase(blindBaseFx);
    }
    if (blindBaseRecipes && typeof blindBaseRecipes === "object") {
      state.colorRecipes = Object.assign(makeDefaultColorRecipes(), blindBaseRecipes);
      if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
    }
    if (Array.isArray(blindBaseLayoutOrder)) {
      if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
      if (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front") state.layout2d.proj = blindBaseLayoutProj;
      state.layout2d.order = blindBaseLayoutOrder.slice();
      if (blindBaseLayoutManualPos && typeof blindBaseLayoutManualPos === "object") {
        state.layout2d.manualPos = JSON.parse(JSON.stringify(blindBaseLayoutManualPos));
      }
      if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
    }
    if (blindBasePhaser && typeof clonePhaserObj === "function") state.phaser = clonePhaserObj(blindBasePhaser);
    if (Array.isArray(blindBaseCustomPhasers)) state.customPhasers = JSON.parse(JSON.stringify(blindBaseCustomPhasers));
    if (typeof phaserRunning !== "undefined") {
      phaserRunning = !!blindBasePhaserRunning;
      phaserTargets = Array.isArray(blindBasePhaserTargets) ? blindBasePhaserTargets.slice() : null;
      if (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec) {
        fxKindOriginSec.phaser = blindBasePhaserOrigin;
        if (blindBasePhaserOriginByType) fxKindOriginSec.phaserByType = Object.assign({}, blindBasePhaserOriginByType);
      }
      if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.phaser = blindBasePhaserSoftEnv;
      if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.phaser = false;
      if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.phaser = null;
      if (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) fxOverlayCueSlots.phaser = blindBasePhaserOverlay;
    }
    if (blindBasePixelMap && typeof clonePixelMapObj === "function") state.pixelMap = clonePixelMapObj(blindBasePixelMap);
    if (Array.isArray(blindBaseCustomPixelMaps)) state.customPixelMaps = JSON.parse(JSON.stringify(blindBaseCustomPixelMaps));
    if (typeof pixelMapRunning !== "undefined") {
      pixelMapRunning = !!blindBasePixelMapRunning;
      if (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec) {
        fxKindOriginSec.pixelMap = blindBasePixelMapOrigin;
        if (blindBasePixelMapOriginByType) fxKindOriginSec.pixelMapByType = Object.assign({}, blindBasePixelMapOriginByType);
      }
      if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.pixelMap = blindBasePixelMapSoftEnv;
      if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.pixelMap = false;
      if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.pixelMap = null;
      if (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) fxOverlayCueSlots.pixelMap = blindBasePixelMapOverlay;
    }
    if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
    if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  }
  if (typeof smoothTrans !== "undefined") smoothTrans = null;

  // Muat nilai step Cue ke sandbox Blind (state.fx) tanpa mengganggu panggung fisik!
  const tIdxs = typeof resolveCueTargetIndices === "function"
    ? resolveCueTargetIndices(btn.target || "all")
    : state.fx.map((_, idx) => idx);
  for (let t = 0; t < tIdxs.length; t++) {
    const fi = tIdxs[t];
    const f = state.fx[fi];
    const st = stepObj.state && stepObj.state[fi];
    if (!f || !st) continue;
    for (let k = 0; k < BLIND_FADER_KEYS.length; k++) {
      const key = BLIND_FADER_KEYS[k];
      if (st[key] !== undefined) f[key] = st[key];
    }
    if (Array.isArray(st.rawCh)) f.rawCh = st.rawCh.slice(0, 32);
    f.reset = 0;
    f.lamp = 0;
  }

  // Pilih lampu target pertama jika lampu terpilih saat ini di luar target Cue
  if (tIdxs.length > 0 && sel && !tIdxs.some((idx) => sel.has(idx))) {
    sel = new Set([tIdxs[0]]);
  }

  blindCueTarget = {
    btnId: btn.id,
    stepIdx,
    btnName: btn.name || "Cue",
    target: btn.target || "all"
  };
  blindCueBaseline = state.fx.map(cloneBlindFx);
  clearBlindUndoHistory();
  faderBlindView = "blind";

  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof switchTab === "function") switchTab("ctrl");
  if (typeof syncSelectionUI === "function") syncSelectionUI();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof syncUndoButtons === "function") syncUndoButtons();
  if (typeof renderCueList === "function") renderCueList();
  pushSystemLog(`🕶 BlindEdit Cue: "${btn.name}" Step S${stepIdx + 1} (panggung tetap Live Jalan).`);
  showToast(`🕶 Edit Blind "${btn.name}" (S${stepIdx + 1}) — atur di 3D lalu klik "💾 Update Cue" (panggung tidak berubah).`, "info");
}

function grabLiveToBlind() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Ambil Live ke Blind")) return;
  if (!faderBlind) return;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;
  const tmSec = activeNowSec || (performance.now() * 0.001);
  const liveSnap = captureBlindStageOutputs(tmSec, true);
  if (typeof pushUndo === "function") pushUndo();
  const targetIndices = (blindCueTarget && typeof resolveCueTargetIndices === "function")
    ? resolveCueTargetIndices(blindCueTarget.target || "all")
    : state.fx.map((_, idx) => idx);
  for (let t = 0; t < targetIndices.length; t++) {
    const i = targetIndices[t];
    const f = state.fx[i];
    const s = liveSnap[i];
    if (!f || !s) continue;
    for (let k = 0; k < BLIND_FADER_KEYS.length; k++) {
      const key = BLIND_FADER_KEYS[k];
      if (s[key] !== undefined) f[key] = s[key];
    }
    if (Array.isArray(s.rawCh)) f.rawCh = s.rawCh.slice();
  }
  faderBlindView = "blind";
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof markDmxDirty === "function") markDmxDirty();
  showToast(
    blindCueTarget
      ? `⚡ Output panggung disalin khusus target Cue "${blindCueTarget.btnName}" — siap dimodifikasi di Blind.`
      : "⚡ Output panggung saat ini disalin ke Blind — siap dimodifikasi tanpa mengganggu panggung.",
    "ok"
  );
}

function _restoreStateFxFromBase(baseArr) {
  if (!Array.isArray(baseArr) || baseArr.length !== state.fx.length) return false;
  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const base = baseArr[i];
    if (!f || !base) continue;
    for (let k = 0; k < BLIND_FADER_KEYS.length; k++) {
      const key = BLIND_FADER_KEYS[k];
      if (base[key] !== undefined) f[key] = base[key];
    }
    if (Array.isArray(base.rawCh)) f.rawCh = base.rawCh.slice();
  }
  return true;
}

function commitFaderBlind(fadeSecOverride = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Terapkan Blind")) return;
  if (!faderBlind) return;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;

  // MODE A: BLIND EDIT CUE (gaya grandMA3 BlindEdit -> Update Cue tanpa menyentuh panggung!)
  if (blindCueTarget) {
    const tgt = blindCueTarget;
    const found = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(tgt.btnId) : null;
    if (!found || !found.btn || !Array.isArray(found.btn.steps) || !found.btn.steps[tgt.stepIdx]) {
      showToast("Cue target sudah dihapus — perubahan dibatalkan dengan aman.", "warn");
      revertFaderBlind();
      return;
    }
    const btn = found.btn;
    const stepObj = btn.steps[tgt.stepIdx];
    const dirtyCnt = countBlindDirtyFixtures();
    const newSnap = typeof snapAll === "function" ? snapAll(false) : state.fx.map(makeFixtureState);
    const prevStepState = Array.isArray(stepObj.state) ? stepObj.state : [];
    const tSet = new Set(typeof resolveCueTargetIndices === "function" ? resolveCueTargetIndices(btn.target || "all") : state.fx.map((_, idx) => idx));

    // Pertahankan nilai fixture di luar target Cue agar tidak tertimpa
    const mergedState = newSnap.map((st, idx) => {
      if (!tSet.has(idx) && prevStepState[idx]) return Object.assign({}, prevStepState[idx]);
      return st;
    });

    // Kembalikan state.fx, colorRecipes & layout2d ke baseline pra-Blind agar panggung Live TIDAK berubah/berkedip!
    const wasFreeze = faderBlindMode === "freeze";
    const fromFreezeArr = (wasFreeze && Array.isArray(blindHoldEff)) ? blindHoldEff.map((e) => Object.assign({}, e)) : null;
    _restoreStateFxFromBase(blindBaseFx);
    if (blindBaseRecipes && typeof blindBaseRecipes === "object") {
      state.colorRecipes = Object.assign(makeDefaultColorRecipes(), blindBaseRecipes);
    }
    if (Array.isArray(blindBaseLayoutOrder)) {
      if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
      if (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front") state.layout2d.proj = blindBaseLayoutProj;
      state.layout2d.order = blindBaseLayoutOrder.slice();
      if (blindBaseLayoutManualPos && typeof blindBaseLayoutManualPos === "object") {
        state.layout2d.manualPos = JSON.parse(JSON.stringify(blindBaseLayoutManualPos));
      }
    }
    if (blindBasePhaser && typeof clonePhaserObj === "function") {
      state.phaser = clonePhaserObj(blindBasePhaser);
    }
    if (Array.isArray(blindBaseCustomPhasers)) {
      state.customPhasers = JSON.parse(JSON.stringify(blindBaseCustomPhasers));
    }
    if (typeof phaserRunning !== "undefined") {
      phaserRunning = !!blindBasePhaserRunning;
      phaserTargets = Array.isArray(blindBasePhaserTargets) ? blindBasePhaserTargets.slice() : null;
      if (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec) {
        fxKindOriginSec.phaser = blindBasePhaserOrigin;
        if (blindBasePhaserOriginByType) fxKindOriginSec.phaserByType = Object.assign({}, blindBasePhaserOriginByType);
      }
      if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.phaser = blindBasePhaserSoftEnv;
      if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.phaser = false;
      if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.phaser = null;
      if (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) fxOverlayCueSlots.phaser = blindBasePhaserOverlay;
    }
    if (blindBasePixelMap && typeof clonePixelMapObj === "function") {
      state.pixelMap = clonePixelMapObj(blindBasePixelMap);
    }
    if (Array.isArray(blindBaseCustomPixelMaps)) {
      state.customPixelMaps = JSON.parse(JSON.stringify(blindBaseCustomPixelMaps));
    }
    if (typeof pixelMapRunning !== "undefined") {
      pixelMapRunning = !!blindBasePixelMapRunning;
      if (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec) {
        fxKindOriginSec.pixelMap = blindBasePixelMapOrigin;
        if (blindBasePixelMapOriginByType) fxKindOriginSec.pixelMapByType = Object.assign({}, blindBasePixelMapOriginByType);
      }
      if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.pixelMap = blindBasePixelMapSoftEnv;
      if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.pixelMap = false;
      if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.pixelMap = null;
      if (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) fxOverlayCueSlots.pixelMap = blindBasePixelMapOverlay;
    }

    // Simpan ke Cue Step (catat ke undoStack utama karena perubahan Cue bersifat permanen)
    if (typeof pushUndo === "function") pushUndo(true);
    stepObj.state = mergedState;

    // Jika Cue ini kebetulan sedang aktif berjalan di step yang sama, segarkan target output-nya
    if (typeof getCueSlotByBtnId === "function") {
      const runSl = getCueSlotByBtnId(btn.id);
      if (runSl && runSl.stepIdx === tgt.stepIdx && typeof cloneSnapStateArr === "function") {
        runSl.toState = cloneSnapStateArr(mergedState);
        if (runSl.phase === "hold" || runSl.phase === "static") {
          runSl.curOutput = cloneSnapStateArr(mergedState);
        }
      }
    }

    let hlAutoCleared = false;
    if (!blindPrevHighlight && typeof faderHighlight !== "undefined" && faderHighlight) {
      faderHighlight = false;
      hlAutoCleared = true;
    }

    faderBlind = false;
    faderBlindView = "blind";
    blindBaseFx = null;
    blindHoldEff = null;
    blindBaseRecipes = null;
    blindBaseLayoutProj = null;
    blindBaseLayoutOrder = null;
    blindBaseLayoutManualPos = null;
    blindBasePhaser = null;
    blindBaseCustomPhasers = null;
    blindBasePhaserRunning = false;
    blindBasePhaserTargets = null;
    blindBasePhaserOrigin = 0;
    blindBasePhaserOriginByType = null;
    blindBasePhaserSoftEnv = 1;
    blindBasePhaserOverlay = null;
    blindBasePixelMap = null;
    blindBaseCustomPixelMaps = null;
    blindBasePixelMapRunning = false;
    blindBasePixelMapOrigin = 0;
    blindBasePixelMapOriginByType = null;
    blindBasePixelMapSoftEnv = 1;
    blindBasePixelMapOverlay = null;
    blindBaseSelSet = null;
    blindPrevHighlight = false;
    blindEnteredAtMs = 0;
    blindCueTarget = null;
    blindCueBaseline = null;
    clearBlindUndoHistory();

    if (wasFreeze && fromFreezeArr) {
      liveBuskBlend = { t0Ms: activeNowMs || performance.now(), durMs: 500, fromArr: fromFreezeArr };
    }

    if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
    if (typeof _refreshLiveRecipeOverrideIfActive === "function") _refreshLiveRecipeOverrideIfActive();
    if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
    if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
    if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof syncFaderProUI === "function") syncFaderProUI();
    if (typeof syncFadersAndRig === "function") syncFadersAndRig();
    if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
    if (typeof syncLayout2dUI === "function") syncLayout2dUI();
    if (typeof syncLiveMatricksUI === "function") syncLiveMatricksUI();
    if (typeof syncPhaserUI === "function") syncPhaserUI();
    if (typeof syncPixelMapUI === "function") syncPixelMapUI();
    if (typeof syncUndoButtons === "function") syncUndoButtons();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof persist === "function") persist();
    if (typeof renderCueList === "function") renderCueList();
    if (state.artnet && state.artnet.enabled) flushArtNetNow();
    if (typeof renderIndikatorTab === "function" && activeTab === "indikator") renderIndikatorTab(true);

    pushSystemLog(`💾 BlindEdit Cue UPDATED: "${btn.name}" S${tgt.stepIdx + 1} (${dirtyCnt} lampu diubah, panggung tidak terganggu).`);
    showToast(`💾 Cue "${btn.name}" S${tgt.stepIdx + 1} diperbarui (${dirtyCnt} lampu)${hlAutoCleared ? " · HL dimatikan" : ""} — panggung tetap aman.`, "ok");
    return;
  }

  // MODE B: SELECTIVE BLIND PROGRAMMER COMMIT (Hanya lampu yang diubah yang di-fade masuk ke Live!)
  const tmSec = activeNowSec || (performance.now() * 0.001);
  const nowMs = activeNowMs || performance.now();
  const dirtyMask = getBlindDirtyFixtureMask();
  const dirtyCnt = dirtyMask.reduce((acc, v) => acc + (v ? 1 : 0), 0);
  const recipeDirty = !!(blindBaseRecipes && state.colorRecipes && (blindBaseRecipes.colA !== state.colorRecipes.colA || blindBaseRecipes.colB !== state.colorRecipes.colB));
  const layoutOrderDirty = !!(
    (blindBaseLayoutProj && state.layout2d && blindBaseLayoutProj !== (state.layout2d.proj || "front")) ||
    (Array.isArray(blindBaseLayoutOrder) && state.layout2d && blindBaseLayoutOrder.join(",") !== (state.layout2d.order || []).join(",")) ||
    (blindBaseLayoutManualPos && state.layout2d && JSON.stringify(blindBaseLayoutManualPos) !== JSON.stringify(state.layout2d.manualPos || {}))
  );
  const phaserDirty = !!(
    (blindBasePhaser && state.phaser && JSON.stringify(blindBasePhaser) !== JSON.stringify(state.phaser)) ||
    (Array.isArray(blindBaseCustomPhasers) && JSON.stringify(blindBaseCustomPhasers) !== JSON.stringify(state.customPhasers || [])) ||
    (typeof phaserRunning !== "undefined" && blindBasePhaserRunning !== !!phaserRunning)
  );
  const pixelMapDirty = !!(
    (blindBasePixelMap && state.pixelMap && JSON.stringify(blindBasePixelMap) !== JSON.stringify(state.pixelMap)) ||
    (Array.isArray(blindBaseCustomPixelMaps) && JSON.stringify(blindBaseCustomPixelMaps) !== JSON.stringify(state.customPixelMaps || [])) ||
    (typeof pixelMapRunning !== "undefined" && blindBasePixelMapRunning !== !!pixelMapRunning)
  );
  const wasFreeze = faderBlindMode === "freeze";
  const fadeSec = fadeSecOverride !== null ? clamp(Number(fadeSecOverride) || 0, 0, 10) : clamp(Number(faderBlindFadeSec) || 0, 0, 10);
  const needBlend = fadeSec > 0.02 && (dirtyCnt > 0 || recipeDirty || layoutOrderDirty || phaserDirty || pixelMapDirty || wasFreeze);

  // Selective Fade (gaya grandMA3): saat mode Live-Through, hanya fixture yang disentuh (dirtyMask[i] === true)
  // yang ikut crossfade; jika Recipe A/B, Phaser, atau Pixel Map diubah saat Blind, seluruh fixture ikut fade mulus!
  let fromArr = null;
  if (needBlend) {
    const fullFrom = captureBlindStageOutputs(tmSec, true);
    fromArr = (wasFreeze || recipeDirty || phaserDirty || pixelMapDirty)
      ? fullFrom
      : fullFrom.map((st, idx) => (dirtyMask[idx] ? st : null));
  }

  // Catat 1 titik Undo bersih kondisi pra-Blind ke undoStack utama jika ada perubahan fader / Recipe / Layout 2D / Phaser / Pixel Map
  if ((dirtyCnt > 0 || recipeDirty || layoutOrderDirty || phaserDirty || pixelMapDirty) && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length && typeof pushUndo === "function") {
    pushUndo(true, blindBaseFx, {
      colorRecipes: blindBaseRecipes ? Object.assign({}, blindBaseRecipes) : undefined,
      phaser: (blindBasePhaser && typeof clonePhaserObj === "function") ? clonePhaserObj(blindBasePhaser) : undefined,
      customPhasers: Array.isArray(blindBaseCustomPhasers) ? JSON.parse(JSON.stringify(blindBaseCustomPhasers)) : undefined,
      pixelMap: (blindBasePixelMap && typeof clonePixelMapObj === "function") ? clonePixelMapObj(blindBasePixelMap) : undefined,
      customPixelMaps: Array.isArray(blindBaseCustomPixelMaps) ? JSON.parse(JSON.stringify(blindBaseCustomPixelMaps)) : undefined,
      layout2d: Array.isArray(blindBaseLayoutOrder) ? {
        proj: (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front") ? blindBaseLayoutProj : ((state.layout2d && state.layout2d.proj) || "front"),
        order: blindBaseLayoutOrder.slice(),
        manualPos: blindBaseLayoutManualPos ? JSON.parse(JSON.stringify(blindBaseLayoutManualPos)) : {}
      } : undefined
    });
  }

  let hlAutoCleared = false;
  if (!blindPrevHighlight && typeof faderHighlight !== "undefined" && faderHighlight) {
    faderHighlight = false;
    hlAutoCleared = true;
  }

  faderBlind = false;
  faderBlindView = "blind";
  blindBaseFx = null;
  blindHoldEff = null;
  blindBaseRecipes = null;
  blindBaseLayoutProj = null;
  blindBaseLayoutOrder = null;
  blindBaseLayoutManualPos = null;
  blindBasePhaser = null;
  blindBaseCustomPhasers = null;
  blindBasePhaserRunning = false;
  blindBasePhaserTargets = null;
  blindBasePhaserOrigin = 0;
  blindBasePhaserOriginByType = null;
  blindBasePhaserSoftEnv = 1;
  blindBasePhaserOverlay = null;
  blindBasePixelMap = null;
  blindBaseCustomPixelMaps = null;
  blindBasePixelMapRunning = false;
  blindBasePixelMapOrigin = 0;
  blindBasePixelMapOriginByType = null;
  blindBasePixelMapSoftEnv = 1;
  blindBasePixelMapOverlay = null;
  blindBaseSelSet = null;
  blindPrevHighlight = false;
  blindEnteredAtMs = 0;
  blindCueTarget = null;
  blindCueBaseline = null;
  clearBlindUndoHistory();

  if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof refreshRunningFxTargetsForLayoutOrder === "function") refreshRunningFxTargetsForLayoutOrder();

  if (needBlend && fromArr) {
    let durMs = Math.round(fadeSec * 1000);
    let delaysByFx = null, fadeDurByFx = null, maxDelayMs = 0, totalMs = durMs;
    const hasTiming = typeof hasActiveMatricksTiming === "function"
      ? hasActiveMatricksTiming()
      : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
    if (hasTiming && typeof fillMatricksDelaysByFixture === "function") {
      const cfg = typeof getActiveSweepMatricksCfg === "function" ? getActiveSweepMatricksCfg(true) : null;
      const hasCustomOrd = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false);
      const ordAll = typeof getOrderedAllFixtureIndices === "function" ? getOrderedAllFixtureIndices(false) : null;
      const sw = fillMatricksDelaysByFixture(ordAll, cfg, null, { preserveOrder: hasCustomOrd, fadeSec });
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
    liveBuskBlend = {
      t0Ms: nowMs,
      durMs,
      maxDelayMs,
      totalMs,
      delaysByFx,
      fadeDurByFx,
      fromArr,
      colorOnly: (dirtyCnt === 0 && recipeDirty && !phaserDirty && !pixelMapDirty && !layoutOrderDirty && !wasFreeze)
    };
  }

  if (typeof _refreshLiveRecipeOverrideIfActive === "function") _refreshLiveRecipeOverrideIfActive();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof syncLiveMatricksUI === "function") syncLiveMatricksUI();
  if (typeof syncPatternUI === "function") syncPatternUI();
  if (typeof syncChaseUI === "function") syncChaseUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  if (typeof syncUndoButtons === "function") syncUndoButtons();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof persist === "function") persist();
  if (state.artnet && state.artnet.enabled) flushArtNetNow();
  if (typeof renderIndikatorTab === "function" && activeTab === "indikator") renderIndikatorTab(true);

  const hasUpperLayer = !!(liveOverride.look || (Array.isArray(cueSlots) && cueSlots.length > 0) || (aiDir && aiDir.active));
  const fadeTxt = needBlend ? `Fade ${fadeSec.toFixed(fadeSec % 1 ? 1 : 0)}s` : "Instan";
  const extraNotes = [];
  if (hlAutoCleared) extraNotes.push("HL dimatikan otomatis");
  if (dirtyCnt > 0 && hasUpperLayer && !wasFreeze) extraNotes.push("Look/Cue/AI masih aktif di lapisan atas");
  const suffix = extraNotes.length ? ` (${extraNotes.join(" · ")})` : "";

  const hasAnyBlindChange = dirtyCnt > 0 || recipeDirty || layoutOrderDirty || phaserDirty || pixelMapDirty || wasFreeze;
  if (!hasAnyBlindChange) {
    pushSystemLog("🕶 Blind Edit dimatikan (tidak ada perubahan).");
    showToast("🕶 Blind Edit OFF — kembali ke mode normal." + suffix, "ok");
  } else {
    const chParts = [];
    if (dirtyCnt > 0) chParts.push(`${dirtyCnt} lampu`);
    if (recipeDirty) chParts.push("Recipe A/B");
    if (layoutOrderDirty) chParts.push("Layout 2D");
    if (phaserDirty) chParts.push("Phaser");
    if (pixelMapDirty) chParts.push("Pixel Map");
    if (!chParts.length && wasFreeze) chParts.push("Freeze");
    pushSystemLog(`🕶 Blind Edit DITERAPKAN ke Live (${chParts.join(" + ")}, ${fadeTxt}).`);
    showToast(`🚀 Blind diterapkan (${chParts.join(" + ")} · ${fadeTxt})${suffix}.`, "ok");
  }
}

function revertFaderBlind(bypassLockGuard = false) {
  if (!bypassLockGuard && typeof guardLiveLocked === "function" && guardLiveLocked("Batalkan Blind")) return;
  if (!faderBlind) return;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;
  const wasCueEdit = !!blindCueTarget;
  const cueLabel = wasCueEdit ? `${blindCueTarget.btnName} S${blindCueTarget.stepIdx + 1}` : "";
  const wasFreeze = faderBlindMode === "freeze";
  const fromArr = wasFreeze && Array.isArray(blindHoldEff) ? blindHoldEff.map((e) => Object.assign({}, e)) : null;

  _restoreStateFxFromBase(blindBaseFx);
  if (blindBaseRecipes && typeof blindBaseRecipes === "object") {
    state.colorRecipes = Object.assign(makeDefaultColorRecipes(), blindBaseRecipes);
  }
  if (Array.isArray(blindBaseLayoutOrder)) {
    if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
    if (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front") state.layout2d.proj = blindBaseLayoutProj;
    state.layout2d.order = blindBaseLayoutOrder.slice();
    if (blindBaseLayoutManualPos && typeof blindBaseLayoutManualPos === "object") {
      state.layout2d.manualPos = JSON.parse(JSON.stringify(blindBaseLayoutManualPos));
    }
  }
  if (blindBasePhaser && typeof clonePhaserObj === "function") {
    state.phaser = clonePhaserObj(blindBasePhaser);
  }
  if (Array.isArray(blindBaseCustomPhasers)) {
    state.customPhasers = JSON.parse(JSON.stringify(blindBaseCustomPhasers));
  }
  if (typeof phaserRunning !== "undefined") {
    phaserRunning = !!blindBasePhaserRunning;
    phaserTargets = Array.isArray(blindBasePhaserTargets) ? blindBasePhaserTargets.slice() : null;
    if (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec) {
      fxKindOriginSec.phaser = blindBasePhaserOrigin;
      if (blindBasePhaserOriginByType) fxKindOriginSec.phaserByType = Object.assign({}, blindBasePhaserOriginByType);
    }
    if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.phaser = blindBasePhaserSoftEnv;
    if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.phaser = false;
    if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.phaser = null;
    if (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) fxOverlayCueSlots.phaser = blindBasePhaserOverlay;
  }
  if (blindBasePixelMap && typeof clonePixelMapObj === "function") {
    state.pixelMap = clonePixelMapObj(blindBasePixelMap);
  }
  if (Array.isArray(blindBaseCustomPixelMaps)) {
    state.customPixelMaps = JSON.parse(JSON.stringify(blindBaseCustomPixelMaps));
  }
  if (typeof pixelMapRunning !== "undefined") {
    pixelMapRunning = !!blindBasePixelMapRunning;
    if (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec) {
      fxKindOriginSec.pixelMap = blindBasePixelMapOrigin;
      if (blindBasePixelMapOriginByType) fxKindOriginSec.pixelMapByType = Object.assign({}, blindBasePixelMapOriginByType);
    }
    if (typeof fxSoftEnv !== "undefined" && fxSoftEnv) fxSoftEnv.pixelMap = blindBasePixelMapSoftEnv;
    if (typeof fxStopping !== "undefined" && fxStopping) fxStopping.pixelMap = false;
    if (typeof fxOneShot !== "undefined" && fxOneShot) fxOneShot.pixelMap = null;
    if (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) fxOverlayCueSlots.pixelMap = blindBasePixelMapOverlay;
  }

  let hlAutoCleared = false;
  if (!blindPrevHighlight && typeof faderHighlight !== "undefined" && faderHighlight) {
    faderHighlight = false;
    hlAutoCleared = true;
  }

  faderBlind = false;
  faderBlindView = "blind";
  blindBaseFx = null;
  blindHoldEff = null;
  blindBaseRecipes = null;
  blindBaseLayoutProj = null;
  blindBaseLayoutOrder = null;
  blindBaseLayoutManualPos = null;
  blindBasePhaser = null;
  blindBaseCustomPhasers = null;
  blindBasePhaserRunning = false;
  blindBasePhaserTargets = null;
  blindBasePhaserOrigin = 0;
  blindBasePhaserOriginByType = null;
  blindBasePhaserSoftEnv = 1;
  blindBasePhaserOverlay = null;
  blindBasePixelMap = null;
  blindBaseCustomPixelMaps = null;
  blindBasePixelMapRunning = false;
  blindBasePixelMapOrigin = 0;
  blindBasePixelMapOriginByType = null;
  blindBasePixelMapSoftEnv = 1;
  blindBasePixelMapOverlay = null;
  blindBaseSelSet = null;
  blindPrevHighlight = false;
  blindEnteredAtMs = 0;
  blindCueTarget = null;
  blindCueBaseline = null;
  clearBlindUndoHistory();
  if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
  if (typeof _refreshLiveRecipeOverrideIfActive === "function") _refreshLiveRecipeOverrideIfActive();
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof syncLiveMatricksUI === "function") syncLiveMatricksUI();
  if (typeof syncPatternUI === "function") syncPatternUI();
  if (typeof syncChaseUI === "function") syncChaseUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();

  if (wasFreeze && fromArr) {
    liveBuskBlend = {
      t0Ms: activeNowMs || performance.now(),
      durMs: 500,
      fromArr
    };
  }

  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncUndoButtons === "function") syncUndoButtons();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (wasCueEdit && typeof renderCueList === "function") renderCueList();
  if (state.artnet && state.artnet.enabled) flushArtNetNow();
  if (typeof renderIndikatorTab === "function" && activeTab === "indikator") renderIndikatorTab(true);

  pushSystemLog(wasCueEdit ? `↩ BlindEdit Cue "${cueLabel}" DIBATALKAN.` : "↩ Blind Edit DIBATALKAN — fader dikembalikan ke kondisi sebelum Blind.");
  showToast(
    wasCueEdit
      ? `↩ Edit Blind "${cueLabel}" dibatalkan — Cue & panggung tidak berubah${hlAutoCleared ? " (HL dimatikan)" : ""}.`
      : `↩ Blind dibatalkan — fader dikembalikan tanpa mengubah panggung${hlAutoCleared ? " (HL dimatikan)" : ""}.`,
    "info"
  );
}

function toggleFaderBlind(forceState = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Blind Edit")) return;
  const next = forceState !== null ? !!forceState : !faderBlind;
  if (next === faderBlind) return;
  if (next) {
    if (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed) {
      showToast("🎭 Scene Master sedang ARMED — Commit atau Batalkan dulu sebelum masuk Blind Edit.", "warn");
      return;
    }
    if (testRaw && testRaw.active) {
      showToast("Matikan Output Test Raw dulu sebelum memakai Blind Edit.", "warn");
      return;
    }
    if (typeof rigCalTest !== "undefined" && rigCalTest.active) {
      rigCalTest.active = false;
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof syncRigProUI === "function") syncRigProUI();
      if (typeof markDmxDirty === "function") markDmxDirty();
    }
    const tmSec = activeNowSec || (performance.now() * 0.001);
    blindBaseFx = state.fx.map(cloneBlindFx);
    blindBaseRecipes = state.colorRecipes ? Object.assign({}, state.colorRecipes) : makeDefaultColorRecipes();
    blindBaseLayoutProj = (state.layout2d && state.layout2d.proj === "top") ? "top" : "front";
    blindBaseLayoutOrder = (state.layout2d && Array.isArray(state.layout2d.order)) ? state.layout2d.order.slice() : [];
    blindBaseLayoutManualPos = (state.layout2d && state.layout2d.manualPos) ? JSON.parse(JSON.stringify(state.layout2d.manualPos)) : {};
    blindBasePhaser = (state.phaser && typeof clonePhaserObj === "function") ? clonePhaserObj(state.phaser) : null;
    blindBaseCustomPhasers = Array.isArray(state.customPhasers) ? JSON.parse(JSON.stringify(state.customPhasers)) : [];
    blindBasePhaserRunning = !!(typeof phaserRunning !== "undefined" && phaserRunning);
    blindBasePhaserTargets = Array.isArray(phaserTargets) ? phaserTargets.slice() : null;
    blindBasePhaserOrigin = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && Number.isFinite(fxKindOriginSec.phaser)) ? fxKindOriginSec.phaser : 0;
    blindBasePhaserOriginByType = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && fxKindOriginSec.phaserByType)
      ? Object.assign({}, fxKindOriginSec.phaserByType)
      : { beam: 0, par: 0, strobe: 0 };
    blindBasePhaserSoftEnv = (typeof fxSoftEnv !== "undefined" && fxSoftEnv && Number.isFinite(fxSoftEnv.phaser)) ? fxSoftEnv.phaser : 1;
    blindBasePhaserOverlay = (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) ? fxOverlayCueSlots.phaser : null;
    blindBasePixelMap = (state.pixelMap && typeof clonePixelMapObj === "function") ? clonePixelMapObj(state.pixelMap) : null;
    blindBaseCustomPixelMaps = Array.isArray(state.customPixelMaps) ? JSON.parse(JSON.stringify(state.customPixelMaps)) : [];
    blindBasePixelMapRunning = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning);
    blindBasePixelMapOrigin = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && Number.isFinite(fxKindOriginSec.pixelMap)) ? fxKindOriginSec.pixelMap : 0;
    blindBasePixelMapOriginByType = (typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && fxKindOriginSec.pixelMapByType)
      ? Object.assign({}, fxKindOriginSec.pixelMapByType)
      : { beam: 0, par: 0, strobe: 0 };
    blindBasePixelMapSoftEnv = (typeof fxSoftEnv !== "undefined" && fxSoftEnv && Number.isFinite(fxSoftEnv.pixelMap)) ? fxSoftEnv.pixelMap : 1;
    blindBasePixelMapOverlay = (typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) ? fxOverlayCueSlots.pixelMap : null;
    blindBaseSelSet = (typeof sel !== "undefined" && sel) ? new Set(sel) : new Set();
    blindHoldEff = captureBlindStageOutputs(tmSec, true);
    computeLiveDmxUniverse(tmSec);
    blindHoldUniverse.set(dmxUniverse);
    blindPrevHighlight = !!(typeof faderHighlight !== "undefined" && faderHighlight);
    blindEnteredAtMs = activeNowMs || performance.now();
    clearBlindUndoHistory();
    faderBlindView = "blind";
    faderBlind = true;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    const modeLabel = faderBlindMode === "freeze" ? "Panggung FREEZE" : "Panggung LIVE Tetap Jalan";
    pushSystemLog(`🕶 Blind Edit AKTIF (${modeLabel}).`);
    showToast(`🕶 Blind ON (${modeLabel}) — edit bebas di 3D lalu tekan Terapkan atau Batal.`, "info");
    if (typeof syncFaderProUI === "function") syncFaderProUI();
    if (typeof syncUndoButtons === "function") syncUndoButtons();
    if (typeof renderIndikatorTab === "function" && activeTab === "indikator") renderIndikatorTab(true);
  } else {
    if (blindCueTarget && countBlindDirtyFixtures() === 0) {
      revertFaderBlind();
    } else {
      commitFaderBlind();
    }
  }
}
const artNetPacket = new Uint8Array(530);
let artNetSeq = 1;
let artNetLastSendMs = 0;
let artNetLastFlushMs = 0;
let artNetFlushPending = false;
let artNetSentCount = 0;
let artNetPps = 0;
let artNetInFlight = false;
let artNetLastErr = "";
let artNetNativeReady = false;
let artNetWifiBound = false;
let artNetBgRunning = false;
let webWakeLockSentinel = null;
let lastMonTickMs = 0;
let lastDmxComputeMs = 0;
let lastActiveChCount = 0;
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

function initArtNetHeader(isStopResmi = false, univOffset = 0) {
  const id = [0x41, 0x72, 0x74, 0x2d, 0x4e, 0x65, 0x74, 0x00];
  artNetPacket.set(id, 0);
  artNetPacket[8]  = 0x00;
  artNetPacket[9]  = 0x50;
  artNetPacket[10] = 0x00;
  artNetPacket[11] = 0x0e;
  artNetPacket[13] = getArtNetPhysicalFlag(isStopResmi);
  const u = clamp(Math.round((state.artnet.universe || 0) + univOffset), 0, 32767);
  artNetPacket[14] = u & 0xff;
  artNetPacket[15] = (u >> 8) & 0x7f;
  artNetPacket[16] = 0x02;
  artNetPacket[17] = 0x00;
}

// GUARD: Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah menyalakan Failsafe.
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
  stopPkt.set(dmxUniverse.subarray(0, 512), 18);
  return uint8ToBase64(stopPkt);
}

function buildFailsafeConfigPayloadBase64() {
  const beams = getBeamIndicesSorted().slice(0, 16);
  const lim = state.ptLimit || { enabled: false, panMin: 20, panMax: 235, tiltMin: 25, tiltMax: 220 };
  const logPMin = lim.enabled ? clamp(Math.round(lim.panMin), 0, 255) : 15;
  const logPMax = lim.enabled ? clamp(Math.round(lim.panMax), 0, 255) : 240;
  const logTMin = lim.enabled ? clamp(Math.round(lim.tiltMin), 0, 255) : 20;
  const logTMax = lim.enabled ? clamp(Math.round(lim.tiltMax), 0, 255) : 235;

  // Z3DFSCFG v2: 16B header + 19B per-Beam (termasuk batas DMX fisik pasca invert/trim & arah calFlags)
  const REC_SIZE = 19;
  const buf = new Uint8Array(16 + beams.length * REC_SIZE);
  const magic = [0x5a, 0x33, 0x44, 0x46, 0x53, 0x43, 0x46, 0x47]; // "Z3DFSCFG"
  buf.set(magic, 0);
  buf[8] = 0x02; // version 2 (per-beam physical limits + calFlags)
  const fsOn = state.artnet.failsafeEnabled !== false;
  const fsMode = [0, 1, 2].includes(Number(state.artnet.failsafeMode)) ? Number(state.artnet.failsafeMode) : 1;
  buf[9] = (fsOn ? 0x01 : 0x00) | (lim.enabled ? 0x02 : 0x00) | 0x04 | ((fsMode & 0x03) << 3);
  buf[10] = clamp(Math.round((state.artnet.failsafeTimeoutSec || 2.5) * 2), 1, 120);
  buf[11] = beams.length;
  buf[12] = logPMin;
  buf[13] = logPMax;
  buf[14] = logTMin;
  buf[15] = logTMax;

  const putU16 = (pos, val) => {
    const v = clamp(Math.round(val || 0), 0, 512);
    buf[pos] = v & 0xff;
    buf[pos + 1] = (v >> 8) & 0xff;
  };

  for (let i = 0; i < beams.length; i++) {
    const f = state.fx[beams[i]];
    const prof = getFixtureProfile(f);
    const offs = (prof && prof.offs) || {};
    const sh = (prof && prof.shutter) || { open: 255, closed: 0 };
    const o = 16 + i * REC_SIZE;
    const chOf = (k) => {
      const absCh = (offs[k] && offs[k] > 0) ? (f.addr + offs[k] - 1) : 0;
      return (absCh >= 1 && absCh <= 512) ? absCh : 0;
    };
    putU16(o + 0,  chOf("pan"));
    putU16(o + 2,  chOf("panFine"));
    putU16(o + 4,  chOf("tilt"));
    putU16(o + 6,  chOf("tiltFine"));
    putU16(o + 8,  chOf("dim"));
    putU16(o + 10, chOf("strobe"));
    buf[o + 12] = clamp(Math.round(sh.open ?? 255), 0, 255);
    buf[o + 13] = clamp(Math.round(sh.closed ?? 0), 0, 255);

    const ptA = computePhysicalDmxPanTilt(f, logPMin, logTMin);
    const ptB = computePhysicalDmxPanTilt(f, logPMax, logTMax);
    buf[o + 14] = clamp(Math.round(Math.min(ptA.panFloat, ptB.panFloat)), 0, 255);
    buf[o + 15] = clamp(Math.round(Math.max(ptA.panFloat, ptB.panFloat)), 0, 255);
    buf[o + 16] = clamp(Math.round(Math.min(ptA.tiltFloat, ptB.tiltFloat)), 0, 255);
    buf[o + 17] = clamp(Math.round(Math.max(ptA.tiltFloat, ptB.tiltFloat)), 0, 255);

    const isRight = f.x > 0.05;
    const isStanding = f.mount === "standing";
    const panDirNeg = (isRight ? 1 : 0) ^ (f.invertPan ? 1 : 0) ^ (isStanding ? 1 : 0);
    const tiltDirNeg = (f.invertTilt ? 1 : 0) ^ (isStanding ? 1 : 0);
    buf[o + 18] = 0x04 | (panDirNeg ? 0x01 : 0x00) | (tiltDirNeg ? 0x02 : 0x00);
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
  if (bytes.length <= 4096) {
    return btoa(String.fromCharCode.apply(null, bytes));
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i += 4096) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + 4096, bytes.length)));
  }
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
// GUARD: DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak mati saat Blackout/Blind.
function applyDmxParkLayer() {
  if (!dmxPark || typeof dmxPark !== "object") return;
  const keys = Object.keys(dmxPark);
  for (let i = 0; i < keys.length; i++) {
    const ch = Number(keys[i]);
    if (ch >= 1 && ch <= state.maxCh && ch <= 2048) {
      dmxUniverse[ch - 1] = clamp(Math.round(dmxPark[keys[i]] || 0), 0, 255);
    }
  }
}

function _applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs) {
  let sendEff = eff;
  if (f.type === "beam" && prof && prof.antiResetNudge === true) {
    const actualDim = mapBeamDimmerDmx(eff.dim, prof);
    let ns = beamNudgeState[i];
    if (!ns) {
      ns = { lastDim: actualDim, anchorDim: actualDim, lastShutter: -1, pendingAtMs: 0, maxWaitMs: 0, activeUntilMs: 0, cooldownUntilMs: 0 };
      beamNudgeState[i] = ns;
    }
    const shProf = prof.shutter || {};
    const usingSoftChop = (shProf.softStrobe === true && !shProf.rawMode && !eff.shutterOverride && (eff.strobe || 0) > 0);
    const curShutter = usingSoftChop ? (shProf.open ?? 255) : mapShutterDmx(f, eff.strobe ?? 0, eff.shutterOverride, tmSec);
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
      ns.activeUntilMs = nowMs + 115;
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
  return sendEff;
}

// GUARD: Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind tetap ditembus Blackout & Park.
function computeLiveDmxUniverse(tmSec) {
  dmxUniverse.fill(0);
  lastDmxComputeMs = activeNowMs || performance.now();
  const maxLimit = clamp(Number(state.maxCh) || 256, 1, 2048);

  // GATE A: TEST MANUAL RAW (ISOLATED — tidak dicampur DMX Park atau Live Engine)
  if (testRaw.active && !liveLocked) {
    let activeChCount = 0;
    const targets = getTestTargetIndices();
    for (let t = 0; t < targets.length; t++) {
      const f = state.fx[targets[t]];
      if (!f) continue;
      const lim = testRaw.scanFootprint > 0 ? clamp(testRaw.scanFootprint, 1, 32) : clamp(getFixtureFootprint(f), 1, 32);
      for (let ch = 1; ch <= lim; ch++) {
        const dmxCh = f.addr + ch - 1;
        const v = clamp(Math.round(testRaw.values[ch - 1] || 0), 0, 255);
        if (dmxCh >= 1 && dmxCh <= maxLimit) {
          dmxUniverse[dmxCh - 1] = v;
          if (v > 0) activeChCount++;
        }
      }
    }
    lastActiveChCount = activeChCount;
    return activeChCount;
  }

  // GATE A2: BLIND EDIT (Live-Through via blindBaseFx atau Freeze via blindHoldEff; BLACKOUT aman, FLASH & DMX PARK tetap tembus!)
  if (typeof faderBlind !== "undefined" && faderBlind) {
    const fxTime = getFxTimeSec(tmSec);
    const nowMs = activeNowMs || performance.now();

    if (faderBlindMode === "freeze" && Array.isArray(blindHoldEff) && blindHoldEff.length === state.fx.length) {
      for (let i = 0; i < state.fx.length; i++) {
        const fBase = (Array.isArray(blindBaseFx) && blindBaseFx[i]) ? blindBaseFx[i] : state.fx[i];
        const held = blindHoldEff[i];
        if (!fBase || !held) continue;
        const prof = getFixtureProfile(fBase);
        const outEff = computeBlindFrozenFixtureEff(i, fBase, held);
        const sendEff = _applyBeamAntiResetNudge(i, fBase, prof, outEff, tmSec, nowMs);
        const rows = getFixtureChannels(fBase, i, sendEff, sendEff.shutterOverride);
        for (let rIdx = 0; rIdx < rows.length; rIdx++) {
          const r = rows[rIdx];
          if (r.ch >= 1 && r.ch <= maxLimit) dmxUniverse[r.ch - 1] = r.v;
        }
      }
    } else if (Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) {
      for (let i = 0; i < blindBaseFx.length; i++) {
        const fBase = blindBaseFx[i];
        if (!fBase) continue;
        const prof = getFixtureProfile(fBase);
        const eff = computeEffectiveFixtureOutput(i, fBase, fxTime, false, false, false, "live_base");
        const sendEff = _applyBeamAntiResetNudge(i, fBase, prof, eff, tmSec, nowMs);
        const rows = getFixtureChannels(fBase, i, sendEff, sendEff.shutterOverride);
        for (let rIdx = 0; rIdx < rows.length; rIdx++) {
          const r = rows[rIdx];
          if (r.ch >= 1 && r.ch <= maxLimit) dmxUniverse[r.ch - 1] = r.v;
        }
      }
    } else {
      if (blackout) {
        dmxUniverse.fill(0);
      } else {
        dmxUniverse.set(blindHoldUniverse);
      }
    }

    applyDmxParkLayer();
    let cnt = 0;
    for (let k = 0; k < maxLimit; k++) {
      if (dmxUniverse[k] > 0) cnt++;
    }
    lastActiveChCount = cnt;
    return cnt;
  }

  // GATE A2-SM: SCENE MASTER (Avolites Titan Arm -> Crossfade 0..100% -> Commit; Mutex ketat dengan Blind,
  // Blackout/BO Hold, Layer 6 Flash, Group Master Limit, mapBeamDimmerDmx & DMX Park WAJIB tetap tembus!)
  if (typeof isSceneMasterHoldReady === "function" && isSceneMasterHoldReady() && typeof computeSceneMasterFixtureEff === "function") {
    const fxTime = getFxTimeSec(tmSec);
    const nowMs = activeNowMs || performance.now();
    for (let i = 0; i < state.fx.length; i++) {
      const f = state.fx[i];
      if (!f) continue;
      const prof = getFixtureProfile(f);
      const eff = computeSceneMasterFixtureEff(i, f, fxTime, nowMs);
      if (!eff) continue;
      const sendEff = _applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs);
      const rows = getFixtureChannels(f, i, sendEff, sendEff.shutterOverride);
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const r = rows[rIdx];
        if (r.ch >= 1 && r.ch <= maxLimit) dmxUniverse[r.ch - 1] = r.v;
      }
    }
    applyDmxParkLayer();
    let smCnt = 0;
    for (let k = 0; k < maxLimit; k++) {
      if (dmxUniverse[k] > 0) smCnt++;
    }
    lastActiveChCount = smCnt;
    return smCnt;
  }

  // GATE B: LIVE SHOW ENGINE (Unified Non-Destructive Stack + Anti-Reset Auto-Nudge + Multi-Universe up to 2048 Ch)
  const fxTime = getFxTimeSec(tmSec);
  const nowMs = activeNowMs || performance.now();

  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const prof = getFixtureProfile(f);
    const eff = computeEffectiveFixtureOutput(i, f, fxTime);
    const sendEff = _applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs);

    const rows = getFixtureChannels(f, i, sendEff, sendEff.shutterOverride);
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const r = rows[rIdx];
      if (r.ch >= 1 && r.ch <= maxLimit) {
        dmxUniverse[r.ch - 1] = r.v;
      }
    }
  }

  // Terapkan DMX Channel Park (paling tinggi — kebal Cue/FX/Blackout untuk Hazer/Worklight)
  applyDmxParkLayer();

  let activeChCount = 0;
  for (let k = 0; k < maxLimit; k++) {
    if (dmxUniverse[k] > 0) activeChCount++;
  }
  lastActiveChCount = activeChCount;
  return activeChCount;
}

function _dispatchArtNetFrame(nowMs, computeFresh = false) {
  const plugin = getNativeArtNetPlugin();
  if (plugin && artNetInFlight) return false;
  artNetLastSendMs = nowMs;

  if (computeFresh) computeLiveDmxUniverse(activeNowSec || (nowMs * 0.001));

  if ((performance.now() - lastFsCfgSendMs) > 2500) sendFailsafeConfigToEsp32();

  const univCount = clamp(Math.ceil((Number(state.maxCh) || 256) / 512), 1, 4);
  const payloads = [];
  for (let uOff = 0; uOff < univCount; uOff++) {
    const startByte = uOff * 512;
    const slice = dmxUniverse.subarray(startByte, startByte + 512);
    let hasNonZero = (uOff === 0);
    if (!hasNonZero) {
      for (let k = 0; k < 512; k++) { if (slice[k] > 0) { hasNonZero = true; break; } }
    }
    // Kirim universe tambahan hanya bila aktif atau baru saja berubah ke 0 (agar lampu di U2-U4 ikut padam bersih)
    if (!hasNonZero && !artNetUnivHadData[uOff]) continue;
    artNetUnivHadData[uOff] = hasNonZero;

    initArtNetHeader(false, uOff);
    artNetPacket[12] = artNetSeq;
    artNetSeq = artNetSeq >= 255 ? 1 : artNetSeq + 1;
    artNetPacket.set(slice, 18);
    payloads.push(uint8ToBase64(artNetPacket));
  }

  if (plugin) {
    artNetInFlight = true;
    const ip = state.artnet.ip || "192.168.4.1";
    const port = state.artnet.port || 6454;
    Promise.all(payloads.map((payload) => Promise.resolve(plugin.send({ ip, port, payload }))))
      .then((results) => {
        artNetInFlight = false;
        artNetSentCount++;
        const lastRes = results[results.length - 1] || {};
        artNetLastErr = (lastRes && lastRes.error) ? String(lastRes.error) : "";
        if (artNetLastErr) {
          artNetFailCount++;
        } else {
          if (artNetDropLogged) {
            artNetDropLogged = false;
            pushSystemLog("Koneksi Art-Net pulih — kembali ke kontrol Live.");
          }
          artNetLastOkMs = performance.now();
        }
        if (lastRes && typeof lastRes.wifiBound === "boolean") artNetWifiBound = lastRes.wifiBound;
        if (lastRes && typeof lastRes.backgroundRunning === "boolean") artNetBgRunning = lastRes.backgroundRunning;
        if (artNetFlushPending) {
          artNetFlushPending = false;
          if (state.artnet && state.artnet.enabled) flushArtNetNow();
        }
      }).catch((err) => {
        artNetInFlight = false;
        artNetFailCount++;
        artNetLastErr = (err && err.message) ? err.message : "Gagal kirim UDP";
        if (artNetFlushPending) {
          artNetFlushPending = false;
          if (state.artnet && state.artnet.enabled) flushArtNetNow();
        }
      });
  } else {
    artNetSentCount++;
    artNetLastOkMs = performance.now();
  }
  return true;
}

function tickArtNetOutput(nowMs, computeFresh = false) {
  if (!state.artnet.enabled) return;
  const intervalMs = 1000 / clamp(state.artnet.hz || 35, 10, 44);
  if (!artNetFlushPending && (nowMs - artNetLastSendMs < intervalMs)) return;
  const sent = _dispatchArtNetFrame(nowMs, computeFresh);
  if (sent && artNetFlushPending) {
    artNetFlushPending = false;
    artNetLastFlushMs = nowMs;
  }
}

function flushArtNetNow() {
  if (!state.artnet || !state.artnet.enabled) return;
  const nowMs = performance.now();
  const plugin = getNativeArtNetPlugin();
  if (plugin && artNetInFlight) {
    artNetFlushPending = true;
    return;
  }
  const sinceFlush = nowMs - artNetLastFlushMs;
  if (sinceFlush < 1) return;
  if (sinceFlush < 8) {
    artNetFlushPending = true;
    return;
  }
  artNetFlushPending = false;
  artNetLastFlushMs = nowMs;
  activeNowMs = nowMs;
  activeNowSec = nowMs * 0.001;
  if (typeof tickPlayback === "function" && (cueSlots.length || cueReleaseTransitions.length)) {
    tickPlayback(nowMs);
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  _dispatchArtNetFrame(nowMs, true);
}

let artNetToggling = false;
async function toggleArtNetEnabled() {
  if (artNetToggling) return;
  artNetToggling = true;
  try {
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
      artNetFlushPending = false;
      stopBackgroundJsFallback();
      const stopPayload = buildStopResmiPayloadBase64();
      if (state.maxCh > 512 && plugin && typeof plugin.send === "function") {
        const univCount = clamp(Math.ceil((Number(state.maxCh) || 256) / 512), 1, 4);
        for (let uOff = 1; uOff < univCount; uOff++) {
          if (!artNetUnivHadData[uOff]) continue;
          initArtNetHeader(true, uOff);
          artNetPacket[12] = artNetSeq;
          artNetSeq = artNetSeq >= 255 ? 1 : artNetSeq + 1;
          artNetPacket.set(dmxUniverse.subarray(uOff * 512, uOff * 512 + 512), 18);
          try {
            await plugin.send({
              ip: state.artnet.ip || "192.168.4.1",
              port: state.artnet.port || 6454,
              payload: uint8ToBase64(artNetPacket)
            });
          } catch (e) {}
          artNetUnivHadData[uOff] = false;
        }
      }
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
  } finally {
    artNetToggling = false;
  }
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
  if (typeof tickFxEnvelopesAndOneShot === "function") tickFxEnvelopesAndOneShot(activeNowSec, 0.028);
  if (typeof tickSceneMaster === "function") tickSceneMaster(nowMs);
  if (cueSlots.length || cueReleaseTransitions.length) tickPlayback(nowMs);
  if (smoothTrans) tickSmoothTransition(nowMs);
  tickAutoBusk(nowMs);
  tickMicBeat(nowMs);
  tickAiDirector(nowMs);
  tickMicMonitor(nowMs);
  tickSafeCmd(nowMs);
  if (typeof tickSuperScene === "function") tickSuperScene(nowMs);
  tickAutoShowPlayback();
  tickCueTimecode();
  tickArtNetOutput(nowMs, true);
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

function syncArtNetUI(statusOnly = false) {
  const an = state.artnet;
  if (!statusOnly) {
    const ipEl = $("#artnetIp");
    if (ipEl && document.activeElement !== ipEl) ipEl.value = an.ip;
    const univEl = $("#artnetUniv");
    if (univEl && document.activeElement !== univEl) univEl.value = String(an.universe);
    const hzEl = $("#artnetHz");
    if (hzEl && document.activeElement !== hzEl) hzEl.value = String(an.hz);
    if ($("#chkWakeLock")) $("#chkWakeLock").checked = !!an.wakeLock;
    if ($("#chkArtNetFailsafe")) $("#chkArtNetFailsafe").checked = an.failsafeEnabled !== false;
    const fsToEl = $("#artnetFsTimeout");
    if (fsToEl && document.activeElement !== fsToEl) fsToEl.value = String(an.failsafeTimeoutSec || 2.5);
    if ($("#artnetFsMode")) $("#artnetFsMode").value = String([0, 1, 2].includes(Number(an.failsafeMode)) ? Number(an.failsafeMode) : 1);
    if ($("#chkArtNetAutoStart")) $("#chkArtNetAutoStart").checked = !!an.autoStart;

    const btn = $("#btnArtNetToggle");
    if (btn) {
      btn.textContent = an.enabled ? "■ Stop Art-Net" : "▶ Kirim Art-Net";
      btn.setAttribute("aria-pressed", String(!!an.enabled));
    }
    const qBtn = $("#btnArtNetQuick");
    if (qBtn) qBtn.setAttribute("aria-pressed", String(!!an.enabled));
    const qDot = $("#artnetQuickDot");
    if (qDot) qDot.classList.toggle("is-live", !!an.enabled);

    const dot = $("#artnetDot");
    if (dot) dot.classList.toggle("is-live", !!an.enabled);
  }

  const qTxt = $("#artnetQuickTxt");
  if (qTxt) {
    const nextQ = an.enabled ? `${artNetPps || an.hz}Hz` : "Art-Net";
    if (qTxt.textContent !== nextQ) qTxt.textContent = nextQ;
  }

  const st = $("#artnetModeStatus");
  if (st) {
    let nextTxt, nextCol;
    if (artNetNativeReady) {
      const routeTxt = artNetWifiBound ? "Wi-Fi Terkunci" : "Jalur Default";
      const bgTxt = artNetBgRunning ? " · BG Service ON" : "";
      nextTxt = artNetLastErr
        ? `APK Native · Error: ${artNetLastErr}`
        : `APK Native (${routeTxt}${bgTxt}) → ${an.ip}:${an.port}`;
      nextCol = artNetLastErr ? "var(--bad)" : "var(--ok)";
    } else {
      nextTxt = an.enabled
        ? `Simulasi Browser (Build APK untuk kirim UDP & Background Service ke ${an.ip})`
        : "Mode Browser (Build APK untuk output Wi-Fi UDP & Folder Documents/Zaskia3D)";
      nextCol = "var(--mute)";
    }
    if (st.textContent !== nextTxt) st.textContent = nextTxt;
    if (st.style.color !== nextCol) st.style.color = nextCol;
  }
}

let _dmxLabelMapCache = null;
let _dmxLabelMapSig = "";
function invalidateDmxLabelCache() {
  _dmxLabelMapSig = "";
}

function buildChannelLabelMap() {
  let sig = `${state.maxCh}|${state.fx.length}|`;
  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    sig += `${f.addr}:${f.type}:${f.profileId || ""},`;
  }
  if (_dmxLabelMapCache && _dmxLabelMapSig === sig) return _dmxLabelMapCache;

  const map = {};
  state.fx.forEach((f, i) => {
    const rows = getFixtureChannels(f, i, f, "static");
    rows.forEach((r) => {
      if (r.ch >= 1 && r.ch <= state.maxCh && r.ch <= 2048) {
        const shortFn = r.fn.replace(/\s*\([^)]*\)/g, "").replace("Color Wheel", "Col").replace("Gobo Wheel", "Gobo").replace("Strobe/Shut", "Shut").replace("Dimmer", "Dim").replace("Putar Prisma", "PRot").slice(0, 7);
        map[r.ch] = `L${i + 1} ${shortFn}`;
      }
    });
  });
  _dmxLabelMapSig = sig;
  _dmxLabelMapCache = map;
  return map;
}

function renderLiveDmxMonitor() {
  if (activeTab !== "dmx" || dmxPatchTab !== "mon") return;
  const host = $("#dmxLiveMonGrid");
  if (!host) return;
  const mode = $("#dmxMonRange") ? $("#dmxMonRange").value : "patched";
  const maxLimit = clamp(Number(state.maxCh) || 256, 1, 2048);
  const labelMap = buildChannelLabelMap();
  const parkKeys = Object.keys(dmxPark || {}).map(Number).filter((c) => c >= 1 && c <= maxLimit);

  // Tampilkan pemilih Universe hanya jika batas > 512 Ch dan mode blok 64CH dipakai
  const uSel = $("#dmxMonUnivSel");
  const isBlockRange = mode.includes("-");
  if (uSel) {
    uSel.classList.toggle("hidden", !(maxLimit > 512 && isBlockRange));
    const maxU = Math.max(0, Math.ceil(maxLimit / 512) - 1);
    if (dmxMonUniv > maxU) dmxMonUniv = 0;
    const uValStr = String(dmxMonUniv);
    if (uSel.value !== uValStr) uSel.value = uValStr;
    if (uSel.dataset.maxU !== String(maxU)) {
      uSel.dataset.maxU = String(maxU);
      Array.from(uSel.options).forEach((opt) => { opt.disabled = Number(opt.value) > maxU; });
    }
  }

  let chList = [];
  if (mode === "patched") {
    const chSet = new Set(parkKeys);
    Object.keys(labelMap).forEach((k) => chSet.add(Number(k)));
    chList = Array.from(chSet).sort((a, b) => a - b);
  } else if (mode === "active") {
    for (let c = 1; c <= maxLimit; c++) {
      if (dmxUniverse[c - 1] > 0 || dmxPark[c] !== undefined) chList.push(c);
    }
  } else if (mode === "parked") {
    chList = parkKeys.sort((a, b) => a - b);
  } else {
    const [a, b] = mode.split("-").map(Number);
    const offset = (maxLimit > 512 ? dmxMonUniv : 0) * 512;
    const lim = Math.min(offset + b, maxLimit);
    for (let c = offset + a; c <= lim; c++) chList.push(c);
  }

  const keySig = `${mode}|${maxLimit}|${dmxMonUniv}|${dmxMonShowLabels ? 1 : 0}|P:${parkKeys.join(",")}|` + chList.join(",");
  if (host.dataset.sig !== keySig) {
    host.dataset.sig = keySig;
    host.innerHTML = "";
    host._cellRefs = [];
    if (!chList.length) {
      host.innerHTML = `<div class="col-span-full text-center text-[11px] t-mute py-4">${mode === "parked" ? "Belum ada channel yang diparkir." : "Tidak ada channel aktif (>0) saat ini."}</div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    const cellRefs = [];
    for (let ci = 0; ci < chList.length; ci++) {
      const ch = chList[ci];
      const cell = document.createElement("div");
      const isPk = dmxPark[ch] !== undefined;
      cell.className = "dmx-cell" + (isPk ? " is-parked" : "");
      cell.dataset.ch = String(ch);
      const chTxt = maxLimit > 512 ? formatDmxChShort(ch) : `Ch ${ch}`;
      const lbl = labelMap[ch] || "";
      cell.title = `${chTxt}${lbl ? " · " + lbl : ""} — ketuk untuk Park/Kunci`;

      const barEl = document.createElement("div");
      barEl.className = "dmx-cell-bar";
      barEl.style.height = "0%";
      const chEl = document.createElement("div");
      chEl.className = "dmx-cell-ch";
      chEl.textContent = (isPk ? "🅿 " : "") + chTxt;
      cell.append(barEl, chEl);
      if (dmxMonShowLabels && lbl) {
        const lblEl = document.createElement("div");
        lblEl.className = "dmx-cell-lbl";
        lblEl.textContent = lbl;
        cell.appendChild(lblEl);
      }
      const valEl = document.createElement("div");
      valEl.className = "dmx-cell-val";
      valEl.textContent = "0";
      cell.appendChild(valEl);

      cell.onclick = () => openDmxParkModal(ch, lbl);
      frag.appendChild(cell);
      cellRefs.push({ cell, ch, barEl, valEl, lastVal: -1, lastPk: isPk });
    }
    host.appendChild(frag);
    host._cellRefs = cellRefs;
  }

  const refs = host._cellRefs;
  if (!refs) return;
  for (let k = 0; k < refs.length; k++) {
    const r = refs[k];
    const v = dmxUniverse[r.ch - 1] || 0;
    const isPk = dmxPark[r.ch] !== undefined;
    if (isPk !== r.lastPk) {
      r.lastPk = isPk;
      r.cell.classList.toggle("is-parked", isPk);
    }
    if (v !== r.lastVal) {
      r.lastVal = v;
      r.barEl.style.height = Math.round((v / 255) * 100) + "%";
      r.valEl.textContent = String(v);
    }
  }
}

function openDmxParkModal(ch, lbl = "") {
  dmxParkEditCh = clamp(Math.round(Number(ch) || 1), 1, Math.max(256, state.maxCh));
  const modal = $("#dmxParkModal");
  if (!modal) return;
  if (!state.artnet.enabled) computeLiveDmxUniverse(activeNowSec || (performance.now() * 0.001));
  const curVal = dmxPark[dmxParkEditCh] !== undefined ? dmxPark[dmxParkEditCh] : (dmxUniverse[dmxParkEditCh - 1] || 0);
  const chDisp = state.maxCh > 512 ? `${formatDmxChShort(dmxParkEditCh)} (Abs ${dmxParkEditCh})` : `Ch ${dmxParkEditCh}`;
  if ($("#dmxParkTitle")) $("#dmxParkTitle").textContent = `🅿 Park ${chDisp}${lbl ? " · " + lbl : ""}`;
  if ($("#dmxParkSub")) $("#dmxParkSub").textContent = dmxPark[dmxParkEditCh] !== undefined
    ? `Sedang terkunci di DMX ${dmxPark[dmxParkEditCh]} (kebal Cue/FX/Blackout)`
    : "Kunci channel ini di angka tetap (misal Hazer / Lampu Kerja)";
  const pkSlider = $("#dmxParkSlider");
  if (pkSlider) pkSlider.value = String(curVal);
  if ($("#dmxParkNum")) $("#dmxParkNum").value = String(curVal);
  if ($("#btnDmxParkRelease")) $("#btnDmxParkRelease").disabled = (dmxPark[dmxParkEditCh] === undefined);
  modal.classList.remove("hidden");
  if (pkSlider && typeof updateFaderTrackFill === "function") updateFaderTrackFill(pkSlider);
}

function closeDmxParkModal() {
  dmxParkEditCh = 0;
  if ($("#dmxParkModal")) $("#dmxParkModal").classList.add("hidden");
}

function applyDmxPark(ch, val) {
  const c = clamp(Math.round(Number(ch) || 0), 1, 2048);
  if (!c) return;
  const v = clamp(Math.round(Number(val) || 0), 0, 255);
  dmxPark[c] = v;
  syncDmxProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  renderLiveDmxMonitor();
  renderDMX(true);
  if (activeTab === "indikator" && typeof renderIndikatorTab === "function") renderIndikatorTab(true);
  pushSystemLog(`🅿 DMX Park Ch ${c} dikunci di ${v}.`);
  showToast(`🅿 Ch ${formatDmxChShort(c)} dikunci di DMX ${v} (kebal Blackout/Cue).`, "ok");
}

function releaseDmxPark(ch) {
  const c = Number(ch);
  if (dmxPark[c] !== undefined) {
    delete dmxPark[c];
    syncDmxProUI();
    if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
    renderLiveDmxMonitor();
    renderDMX(true);
    if (activeTab === "indikator" && typeof renderIndikatorTab === "function") renderIndikatorTab(true);
    showToast(`✓ Park Ch ${formatDmxChShort(c)} dilepas.`);
  }
}

function clearAllDmxParks(showMsg = true) {
  const cnt = Object.keys(dmxPark || {}).length;
  dmxPark = {};
  syncDmxProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  renderLiveDmxMonitor();
  renderDMX(true);
  if (activeTab === "indikator" && typeof renderIndikatorTab === "function") renderIndikatorTab(true);
  if (showMsg && cnt > 0) showToast(`✓ ${cnt} channel DMX Park dilepas semua.`, "ok");
}

function triggerDmxUnitIdentify(fxIdx) {
  const f = state.fx[fxIdx];
  if (!f) return;
  dmxIdentify = { active: true, fxIdx, untilMs: (activeNowMs || performance.now()) + 2000 };
  showToast(`💡 Mengedipkan L${fxIdx + 1} (${formatDmxChShort(f.addr)}) selama 2 detik...`, "info");
}

function renderDmxPatchMap() {
  const host = $("#dmxPatchMapWrap");
  if (!host) return;
  host.innerHTML = "";
  const maxLimit = clamp(Number(state.maxCh) || 256, 256, 2048);
  const { entries } = analyzeDmxChannels(state.fx);
  const conflictFxSet = new Set();
  entries.forEach((r) => {
    if (r.conflict || r.overflow) conflictFxSet.add(r.l - 1);
  });

  const univCount = Math.max(1, Math.ceil(maxLimit / 512));
  if (dmxPatchSelectedFx >= state.fx.length) dmxPatchSelectedFx = 0;

  for (let u = 0; u < univCount; u++) {
    const uStart = u * 512 + 1;
    const uEnd = Math.min((u + 1) * 512, maxLimit);
    const uSpan = Math.max(1, uEnd - uStart + 1);

    const card = document.createElement("div");
    card.className = "dmx-univ-card space-y-1.5";

    const head = document.createElement("div");
    head.className = "flex items-center justify-between text-[10px] font-mono t-mute";
    head.innerHTML = `<span class="font-bold t-ink">Universe ${u + 1} (Ch ${uStart}–${uEnd})</span><span>Lokal 1–${uSpan}</span>`;
    card.appendChild(head);

    const bar = document.createElement("div");
    bar.className = "dmx-patch-bar";

    const chips = document.createElement("div");
    chips.className = "dmx-patch-chips";

    state.fx.forEach((f, fi) => {
      const fp = getFixtureFootprint(f);
      const a0 = f.addr;
      const a1 = f.addr + fp - 1;
      if (a1 < uStart || a0 > uEnd) return;
      const c0 = Math.max(a0, uStart);
      const c1 = Math.min(a1, uEnd);
      const leftPct = ((c0 - uStart) / uSpan) * 100;
      const widthPct = Math.max(2.6, ((c1 - c0 + 1) / uSpan) * 100);
      const prof = getFixtureProfile(f);
      const tCls = (prof && prof.isRawDirect) ? "t-raw" : ("t-" + f.type);
      const isBad = conflictFxSet.has(fi);

      const blk = document.createElement("button");
      blk.type = "button";
      blk.className = `dmx-patch-blk ${tCls}${isBad ? " is-conflict" : ""}${fi === dmxPatchSelectedFx ? " is-picked" : ""} no-pin`;
      blk.style.left = leftPct.toFixed(2) + "%";
      blk.style.width = Math.min(100 - leftPct, widthPct).toFixed(2) + "%";
      blk.textContent = `L${fi + 1}`;
      blk.title = `L${fi + 1} (${getProfileShortName(prof)}) · Ch ${a0}–${a1}`;
      blk.onclick = () => { dmxPatchSelectedFx = fi; renderDmxPatchMap(); };
      bar.appendChild(blk);

      const chp = document.createElement("button");
      chp.type = "button";
      chp.className = "btn btn-xs font-mono no-pin" + (isBad ? " btn-danger" : (fi === dmxPatchSelectedFx ? " btn-acc" : ""));
      chp.style.minHeight = "22px";
      chp.style.padding = "1px 6px";
      chp.style.fontSize = "10px";
      chp.textContent = `L${fi + 1}:${formatDmxChShort(a0)}`;
      chp.onclick = () => { dmxPatchSelectedFx = fi; renderDmxPatchMap(); };
      chips.appendChild(chp);
    });

    card.append(bar, chips);
    host.appendChild(card);
  }

  // Update Quick Inspector for selected unit
  const insp = $("#dmxPatchInspector");
  const sf = state.fx[dmxPatchSelectedFx];
  if (insp && sf) {
    insp.classList.remove("hidden");
    const prof = getFixtureProfile(sf);
    const fp = getFixtureFootprint(sf);
    const uNum = Math.floor((sf.addr - 1) / 512) + 1;
    const uLoc = ((sf.addr - 1) % 512) + 1;
    if ($("#dmxPiTitle")) $("#dmxPiTitle").textContent = `L${dmxPatchSelectedFx + 1} · ${getProfileShortName(prof)} (${fp}CH)`;
    if ($("#dmxPiUnivTxt")) $("#dmxPiUnivTxt").textContent = `U${uNum} · Lokal ${String(uLoc).padStart(3, "0")} (Ch ${sf.addr}–${sf.addr + fp - 1})`;
    if ($("#dmxPiAddrInp")) {
      $("#dmxPiAddrInp").max = String(maxLimit);
      $("#dmxPiAddrInp").value = String(sf.addr);
    }
  } else if (insp) {
    insp.classList.add("hidden");
  }
}

function renderDipSwitchCalculator(explicitAddr = null) {
  const fxSel = $("#dipFxSelect");
  const inp = $("#dipAddrInp");
  const host = $("#dipSwitchHost");
  if (!host) return;

  if (fxSel) {
    const prev = fxSel.value;
    const fxSig = state.fx.map((f, i) => `${i}:${f.profileId || ""}:${getProfileShortName(getFixtureProfile(f))}:${f.addr}`).join("|");
    if (fxSel.dataset.sig !== fxSig) {
      fxSel.dataset.sig = fxSig;
      fxSel.innerHTML = "";
      state.fx.forEach((f, i) => {
        fxSel.add(new Option(`L${i + 1} · ${getProfileShortName(getFixtureProfile(f))} (Ch ${f.addr})`, String(i)));
      });
      fxSel.add(new Option("Ketik Alamat Manual...", "manual"));
    }
    if (explicitAddr !== null) fxSel.value = "manual";
    else if (Array.from(fxSel.options).some((o) => o.value === prev)) fxSel.value = prev;
    else fxSel.value = "0";
  }

  let absAddr = explicitAddr !== null ? Number(explicitAddr) : Number((inp && inp.value) || 1);
  if (explicitAddr === null && fxSel && fxSel.value !== "manual") {
    const f = state.fx[Number(fxSel.value)];
    if (f) absAddr = f.addr;
  }
  absAddr = clamp(Math.round(absAddr || 1), 1, 2048);
  if (inp && document.activeElement !== inp) inp.value = String(absAddr);

  const uNum = Math.floor((absAddr - 1) / 512) + 1;
  const localAddr = ((absAddr - 1) % 512) + 1;
  const onPins = [];
  if (!host._dipPins) {
    host.innerHTML = "";
    const frag = document.createDocumentFragment();
    const pins = [];
    for (let bit = 0; bit < 9; bit++) {
      const wt = 1 << bit;
      const pin = document.createElement("div");
      pin.className = "dip-pin";
      pin.innerHTML = `<div class="dip-num">${bit + 1}</div><div class="dip-slot"><div class="dip-knob"></div></div><div class="dip-wt">${wt}</div>`;
      frag.appendChild(pin);
      pins.push(pin);
    }
    host.appendChild(frag);
    host._dipPins = pins;
  }
  for (let bit = 0; bit < 9; bit++) {
    const isOn = (localAddr & (1 << bit)) !== 0;
    if (isOn) onPins.push(bit + 1);
    host._dipPins[bit].classList.toggle("is-on", isOn);
  }
  if ($("#dipAddrInfo")) {
    const onTxt = onPins.length ? `ON: ${onPins.join(",")}` : "Semua OFF";
    $("#dipAddrInfo").textContent = `U${uNum} · Lokal ${String(localAddr).padStart(3, "0")} (${onTxt})`;
  }
}

function syncDmxProUI() {
  // Flip tabs in Kartu 1, 2, 3
  $$(".dmx-net-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dntab === dmxNetTab)));
  if ($("#dmxNetArtnetPane")) $("#dmxNetArtnetPane").classList.toggle("hidden", dmxNetTab !== "artnet");
  if ($("#dmxNetEsp32Pane"))  $("#dmxNetEsp32Pane").classList.toggle("hidden", dmxNetTab !== "esp32");

  $$(".dmx-patch-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dptab === dmxPatchTab)));
  if ($("#dmxPatchMapPane")) $("#dmxPatchMapPane").classList.toggle("hidden", dmxPatchTab !== "map");
  if ($("#dmxPatchMonPane")) $("#dmxPatchMonPane").classList.toggle("hidden", dmxPatchTab !== "mon");
  if ($("#dmxPatchTblPane")) $("#dmxPatchTblPane").classList.toggle("hidden", dmxPatchTab !== "tbl");

  $$(".dmx-prof-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dproftab === dmxProfTab)));
  if ($("#dmxProfEditorPane")) $("#dmxProfEditorPane").classList.toggle("hidden", dmxProfTab !== "editor");
  if ($("#dmxProfIoPane"))     $("#dmxProfIoPane").classList.toggle("hidden", dmxProfTab !== "io");

  // Park badges & summary
  const maxLimit = clamp(Number(state.maxCh) || 256, 1, 2048);
  const pKeys = Object.keys(dmxPark || {}).filter((c) => Number(c) >= 1 && Number(c) <= maxLimit);
  const pCnt = pKeys.length;
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if ($("#dmxDotPark")) $("#dmxDotPark").classList.toggle("hidden", pCnt === 0);
  if ($("#btnDmxUnparkAll")) $("#btnDmxUnparkAll").classList.toggle("hidden", pCnt === 0);
  if ($("#dmxParkSummary")) {
    $("#dmxParkSummary").textContent = pCnt > 0
      ? `🅿 ${pCnt} channel dikunci: ${pKeys.slice(0, 6).map((c) => `${formatDmxChShort(c)}=${dmxPark[c]}`).join(", ")}${pCnt > 6 ? "..." : ""}`
      : "Ketuk kotak channel untuk Park/Kunci (hazer/lampu kerja).";
  }
  if ($("#dmxDotEsp32")) $("#dmxDotEsp32").classList.toggle("hidden", !esp32Monitor.enabled);
  if ($("#chkDmxMonLabels")) $("#chkDmxMonLabels").checked = !!dmxMonShowLabels;

  if (activeTab === "dmx") {
    if (dmxPatchTab === "map") { renderDMX(false, false, true); renderDmxPatchMap(); }
    else if (dmxPatchTab === "mon") {
      renderDMX(false, false, true);
      if (!state.artnet.enabled) computeLiveDmxUniverse(activeNowSec || (performance.now() * 0.001));
      renderLiveDmxMonitor();
    }
    else if (dmxPatchTab === "tbl") { renderDMX(false, false, true); renderDipSwitchCalculator(); }
  }
}

/* ============================================================================
   15C. ZASKIA3D v7.2.0: ESP32 PRO CONTROL (TX POWER, KANAL, BROWNOUT, ROUTER,
        SSID/HIDDEN, TIMING DMX, OTA) & INDIKATOR ON/OFF (PAKET TERKIRIM TETAP ON)
   ============================================================================ */
const ESP32_TX_LABELS = [
  "Default (Bawaan)",
  "19.5 dBm (Maks)",
  "17.0 dBm (Stabil)",
  "15.0 dBm (Anti-BO)",
  "11.0 dBm (Dekat)"
];

function base64ToUint8(b64) {
  const bin = atob(String(b64 || ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out;
}

function buildEsp32PingPayloadBase64() {
  const buf = new Uint8Array([0x5a, 0x33, 0x44, 0x50, 0x49, 0x4e, 0x47, 0x21]); // "Z3DPING!"
  return uint8ToBase64(buf);
}

function buildEsp32WifiCfgPayloadBase64(flags, opts = {}) {
  const cfg = state.esp32Cfg || {};
  const encStr = (s, maxLen = 32) => {
    const clean = String(s || "").slice(0, maxLen);
    const bytes = [];
    for (let i = 0; i < clean.length; i++) {
      const code = clean.charCodeAt(i);
      if (code >= 32 && code <= 126) bytes.push(code);
    }
    return bytes.slice(0, maxLen);
  };

  const apSsidB  = encStr(opts.apSsid  !== undefined ? opts.apSsid  : cfg.apSsid,  32);
  const apPassB  = encStr(opts.apPass  !== undefined ? opts.apPass  : cfg.apPass,  32);
  const staSsidB = encStr(opts.staSsid !== undefined ? opts.staSsid : cfg.staSsid, 32);
  const staPassB = encStr(opts.staPass !== undefined ? opts.staPass : cfg.staPass, 32);

  const includeStrs = !!(flags & (0x10 | 0x20));
  const totalLen = 16 + (includeStrs ? (4 + apSsidB.length + apPassB.length + staSsidB.length + staPassB.length) : 0);
  const buf = new Uint8Array(totalLen);
  const magic = [0x5a, 0x33, 0x44, 0x57, 0x49, 0x46, 0x49, 0x43]; // "Z3DWIFIC"
  buf.set(magic, 0);
  buf[8]  = 0x01;
  buf[9]  = flags & 0xff;
  buf[10] = clamp(Number(opts.txMode !== undefined ? opts.txMode : (cfg.txMode || 0)), 0, 4);
  buf[11] = [1, 6, 11].includes(Number(opts.wifiChannel !== undefined ? opts.wifiChannel : cfg.wifiChannel))
    ? Number(opts.wifiChannel !== undefined ? opts.wifiChannel : cfg.wifiChannel) : 6;
  buf[12] = (opts.dmxTiming !== undefined ? opts.dmxTiming : cfg.dmxTiming) ? 1 : 0;
  buf[13] = opts.otaEnabled ? 1 : 0;
  buf[14] = (opts.wifiMode !== undefined ? opts.wifiMode : cfg.wifiMode) ? 1 : 0;
  buf[15] = (opts.apHidden !== undefined ? opts.apHidden : cfg.apHidden) ? 1 : 0;

  if (includeStrs) {
    let pos = 16;
    [apSsidB, apPassB, staSsidB, staPassB].forEach((arr) => {
      buf[pos++] = arr.length;
      for (let i = 0; i < arr.length; i++) buf[pos++] = arr[i];
    });
  }
  return uint8ToBase64(buf);
}

function parseEsp32StatusPacket(bytes) {
  if (!bytes || bytes.length < 32) return null;
  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7]);
  if (sig !== "Z3DSTAT1") return null;

  const s8 = (v) => (v > 127 ? v - 256 : v);
  const txMode = clamp(bytes[9], 0, 4);
  const actualTxQdbm = s8(bytes[10]);
  const wifiChannel = bytes[11];
  const rssi = s8(bytes[12]);
  const activeWifiMode = bytes[13]; // 0=AP, 1=STA
  const cfgWifiMode = bytes[14];
  const dmxTiming = bytes[15];
  const otaEnabled = bytes[16] !== 0;
  const apHidden = bytes[17] !== 0;
  const flags = bytes[18];
  const resetReason = bytes[19];
  const uptimeSec = (bytes[20] | (bytes[21] << 8) | (bytes[22] << 16) | (bytes[23] << 24)) >>> 0;
  const activeIp = `${bytes[24]}.${bytes[25]}.${bytes[26]}.${bytes[27]}`;
  const clients = bytes[28];
  const ssidLen = Math.min(32, bytes[29] || 0);
  let activeSsid = "";
  for (let i = 0; i < ssidLen && (30 + i) < bytes.length; i++) {
    const ch = bytes[30 + i];
    if (ch >= 32 && ch <= 126) activeSsid += String.fromCharCode(ch);
  }
  const fwVer = (bytes.length >= 64) ? `v${bytes[62]}.${bytes[63]}` : "v7.2";

  return {
    txMode,
    actualTxDbm: Number((actualTxQdbm * 0.25).toFixed(2)),
    wifiChannel,
    rssi,
    activeWifiMode,
    cfgWifiMode,
    dmxTiming,
    otaEnabled,
    apHidden,
    brownout: !!(flags & 0x01),
    brownoutAutoStep: !!(flags & 0x02),
    fallbackAp: !!(flags & 0x04),
    physReset: !!(flags & 0x08),
    failsafeActive: !!(flags & 0x10),
    restartingWifiAck: !!(flags & 0x20),
    ht20Active: !!(flags & 0x40),
    resetReason,
    uptimeSec,
    activeIp,
    clients,
    activeSsid,
    fwVer
  };
}

function fmtEsp32Uptime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0) return `${m}m ${r}d`;
  return `${r} dtk`;
}

function describeRssi(rssi) {
  if (!rssi || rssi >= 0) return { label: "Belum terbaca", pct: 0, cls: "" };
  if (rssi >= -60) return { label: "Kuat", pct: 95, cls: "is-ok" };
  if (rssi >= -72) return { label: "Baik", pct: 72, cls: "is-ok" };
  if (rssi >= -82) return { label: "Sedang", pct: 45, cls: "is-warn" };
  return { label: "Lemah", pct: 18, cls: "is-bad" };
}

async function queryEsp32Once(payloadB64, timeoutMs = 480) {
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.queryEsp32 !== "function") {
    return { ok: false, unsupported: true, error: "Khusus APK Android" };
  }
  try {
    const res = await plugin.queryEsp32({
      ip: state.artnet.ip || "192.168.4.1",
      port: state.artnet.port || 6454,
      payload: payloadB64,
      timeoutMs
    });
    if (res && res.replied && res.payload) {
      const parsed = parseEsp32StatusPacket(base64ToUint8(res.payload));
      if (parsed) {
        const prevSt = esp32Monitor.status;
        esp32Monitor.status = parsed;
        esp32Monitor.lastReplyMs = performance.now();
        esp32Monitor.rttMs = Number(res.rttMs || 0);
        esp32Monitor.lastErr = "";

        if (parsed.brownout && (!prevSt || !prevSt.brownout)) {
          pushSystemLog(parsed.brownoutAutoStep
            ? `⚠ ESP32 BROWNOUT terdeteksi! TX Power diturunkan otomatis ke ${ESP32_TX_LABELS[parsed.txMode]}.`
            : "⚠ ESP32 melaporkan restart karena BROWNOUT (cek kabel/power bank 5V).");
        }
        if (parsed.fallbackAp && (!prevSt || !prevSt.fallbackAp)) {
          pushSystemLog("⚠ ESP32 gagal konek Router (8 dtk) → Auto-Fallback ke AP Langsung.");
        }
        if (parsed.physReset && (!prevSt || !prevSt.physReset)) {
          pushSystemLog("♻ ESP32 baru saja di-Reset Pabrik lewat tombol fisik BOOT (5 dtk).");
        }
        return { ok: true, replied: true, status: parsed, rttMs: esp32Monitor.rttMs };
      }
    }
    esp32Monitor.lastErr = (res && res.error) ? String(res.error) : "ESP32 tidak merespons (cek firmware v7.2 / Wi-Fi)";
    return { ok: true, replied: false, error: esp32Monitor.lastErr };
  } catch (err) {
    esp32Monitor.lastErr = (err && err.message) ? err.message : "Gagal query ESP32";
    return { ok: false, replied: false, error: esp32Monitor.lastErr };
  }
}

async function pollEsp32StatusNow(manual = false) {
  if (esp32Monitor.busy) return;
  esp32Monitor.busy = true;
  esp32Monitor.lastPollMs = activeNowMs || performance.now();
  if (manual) renderEsp32StatusBlocks();
  try {
    const res = await queryEsp32Once(buildEsp32PingPayloadBase64(), manual ? 650 : 420);
    if (manual) {
      if (res.unsupported) {
        showToast("Pantau ESP32 2-arah aktif di APK Android (koneksi langsung ke ESP32).", "info");
      } else if (res.replied && res.status) {
        const st = res.status;
        showToast(`✓ ESP32 ${st.fwVer}: ${ESP32_TX_LABELS[st.txMode]} · Ch ${st.wifiChannel} · RSSI ${st.rssi || "--"} dBm`, "ok");
      } else {
        showToast("ESP32 belum merespons (pastikan Wi-Fi tersambung & firmware ESP32 v7.2 terpasang).", "warn");
      }
    }
  } finally {
    esp32Monitor.busy = false;
    renderEsp32StatusBlocks();
  }
}

function toggleEsp32Monitor() {
  esp32Monitor.enabled = !esp32Monitor.enabled;
  esp32Monitor.lastPollMs = 0;
  renderEsp32StatusBlocks();
  if ($("#dmxDotEsp32")) $("#dmxDotEsp32").classList.toggle("hidden", !esp32Monitor.enabled);
  if (esp32Monitor.enabled) {
    pushSystemLog("Pantau Indikator ESP32 (RSSI/TX/Brownout) AKTIF.");
    pollEsp32StatusNow(true);
  } else {
    pushSystemLog("Pantau Indikator ESP32 dimatikan (0% beban ekstra · paket terkirim tetap aktif).");
  }
}

function tickEsp32Monitor(nowMs) {
  if (!esp32Monitor.enabled) return;
  if (activeTab !== "dmx" && activeTab !== "indikator") return;
  if (esp32Monitor.busy) return;
  if ((nowMs - esp32Monitor.lastPollMs) >= 1500) {
    pollEsp32StatusNow(false);
  }
}

async function sendEsp32Config(flags, opts = {}, desc = "Pengaturan ESP32") {
  if (guardLiveLocked(desc)) return false;
  const payload = buildEsp32WifiCfgPayloadBase64(flags, opts);
  const pill = $("#esp32AckPill");
  if (pill) {
    pill.textContent = "⏳ Mengirim ke ESP32...";
    pill.className = "ind-status-pill is-warn";
  }

  const res = await queryEsp32Once(payload, 750);
  if (res.unsupported) {
    showToast(`${desc} disimpan lokal (kirim langsung ke ESP32 aktif saat dijalankan di APK Android).`, "info");
    syncEsp32ControlUI();
    return true;
  }
  if (res.replied && res.status) {
    const st = res.status;
    if (st.restartingWifiAck) {
      if (pill) {
        pill.textContent = "↻ AP Restart (~1.5 dtk)...";
        pill.className = "ind-status-pill is-warn";
      }
      pushSystemLog(`${desc} terkirim → ESP32 restart Wi-Fi (~1.5 dtk).`);
      showToast(`✓ ${desc} diterima ESP32! Wi-Fi restart ~1.5 dtk, tunggu tersambung kembali.`, "ok");
    } else {
      pushSystemLog(`✓ ${desc} aktif di ESP32 (${ESP32_TX_LABELS[st.txMode]} · Ch ${st.wifiChannel}).`);
      showToast(`✓ ${desc} aktif & tersimpan di ESP32!`, "ok");
    }
    syncEsp32ControlUI();
    return true;
  }

  // Fallback kirim satu arah (sendRaw) bila ESP32 sempat sibuk
  const plugin = getNativeArtNetPlugin();
  if (plugin && typeof plugin.sendRaw === "function") {
    try {
      await plugin.sendRaw({
        ip: state.artnet.ip || "192.168.4.1",
        port: state.artnet.port || 6454,
        payload
      });
    } catch (e) {}
  }
  showToast(`Perintah dikirim, tapi belum ada ACK dari ESP32 (${res.error || "timeout"}). Cek Wi-Fi / firmware v7.2.`, "warn");
  syncEsp32ControlUI();
  return false;
}

async function openEsp32OtaBrowser() {
  if (guardLiveLocked("Buka OTA ESP32")) return;
  const targetIp = (esp32Monitor.status && esp32Monitor.status.activeIp && esp32Monitor.status.activeIp !== "0.0.0.0")
    ? esp32Monitor.status.activeIp
    : (state.artnet.ip || "192.168.4.1");
  const url = `http://${targetIp}/update`;
  const plugin = getNativeArtNetPlugin();
  if (plugin && typeof plugin.openExternalUrl === "function") {
    try {
      await plugin.openExternalUrl({ url });
      showToast(`Membuka halaman OTA di browser: ${url}`, "ok");
      return;
    } catch (e) {}
  }
  try { window.open(url, "_blank"); } catch (e) {}
  showToast(`Buka di browser HP: ${url}`, "info");
}

function syncEsp32ControlUI() {
  const cfg = state.esp32Cfg || {};
  if ($("#esp32TxMode"))      $("#esp32TxMode").value = String(cfg.txMode ?? 0);
  if ($("#esp32WifiCh"))      $("#esp32WifiCh").value = String(cfg.wifiChannel ?? 6);
  if ($("#esp32DmxTiming"))   $("#esp32DmxTiming").value = String(cfg.dmxTiming ?? 0);
  if ($("#esp32WifiMode"))    $("#esp32WifiMode").value = String(cfg.wifiMode ?? 0);
  if ($("#chkEsp32Hidden"))   $("#chkEsp32Hidden").checked = !!cfg.apHidden;
  if ($("#esp32ApSsid"))      $("#esp32ApSsid").value = cfg.apSsid || "Zaskia lighting";
  if ($("#esp32ApPass"))      $("#esp32ApPass").value = cfg.apPass || "zaskialighting";
  if ($("#esp32StaSsid"))     $("#esp32StaSsid").value = cfg.staSsid || "";
  if ($("#esp32StaPass"))     $("#esp32StaPass").value = cfg.staPass || "";

  if ($("#esp32StaBox")) $("#esp32StaBox").classList.toggle("hidden", Number(cfg.wifiMode) !== 1);
  if ($("#esp32TxWarn")) $("#esp32TxWarn").classList.toggle("hidden", Number(cfg.txMode) !== 1);

  $$(".esp32-lock-ctrl").forEach((el) => {
    if (el.tagName === "BUTTON" || el.tagName === "SELECT" || el.tagName === "INPUT") {
      el.disabled = !!liveLocked;
    }
  });

  renderEsp32StatusBlocks();
}

function renderEsp32StatusBlocks() {
  const st = esp32Monitor.status;
  const on = !!esp32Monitor.enabled;

  // Toggle buttons (Tab DMX & Tab Indikator)
  ["#btnEsp32MonToggle", "#btnIndEsp32MonToggle"].forEach((selId) => {
    const b = $(selId);
    if (b) {
      b.textContent = on ? "📡 Pantau ESP32: ON" : "📡 Pantau ESP32: OFF";
      b.setAttribute("aria-pressed", String(on));
    }
  });

  // OTA Toggle button
  const otaOn = !!(st && st.otaEnabled);
  const otaBtn = $("#btnEsp32OtaToggle");
  if (otaBtn) {
    otaBtn.textContent = otaOn ? "🔥 OTA Wi-Fi: ON" : "📦 OTA Wi-Fi: OFF";
    otaBtn.setAttribute("aria-pressed", String(otaOn));
  }
  if ($("#btnEsp32OtaOpen")) $("#btnEsp32OtaOpen").classList.toggle("hidden", !otaOn);

  // ACK / Sync Pill in Tab DMX
  const ackPill = $("#esp32AckPill");
  if (ackPill) {
    if (st) {
      const txLbl = ESP32_TX_LABELS[st.txMode] || `${st.actualTxDbm} dBm`;
      const modeLbl = st.activeWifiMode === 1 ? "Router" : (st.fallbackAp ? "Fallback AP" : "AP");
      ackPill.textContent = `✓ ESP32: ${txLbl} · Ch ${st.wifiChannel} · ${modeLbl}`;
      ackPill.className = "ind-status-pill " + (st.brownout || st.fallbackAp ? "is-warn" : "is-ok");
    } else if (esp32Monitor.lastErr) {
      ackPill.textContent = `⚠ ${esp32Monitor.lastErr}`;
      ackPill.className = "ind-status-pill is-bad";
    } else {
      ackPill.textContent = on ? "Menunggu balasan ESP32..." : "Pantau OFF (0% beban · klik Cek 1× / Simpan)";
      ackPill.className = "ind-status-pill";
    }
  }

  // Telemetry Detail Boxes (Tab DMX & Tab Indikator)
  const showDetail = on || !!st;
  if ($("#esp32LiveBox")) $("#esp32LiveBox").classList.toggle("hidden", !showDetail);
  if ($("#indEsp32Box"))  $("#indEsp32Box").classList.toggle("hidden", !showDetail);

  const rInfo = st ? describeRssi(st.rssi) : { label: "Belum cek", pct: 0, cls: "" };
  const rttTxt = (st && esp32Monitor.rttMs > 0) ? ` · RTT ${esp32Monitor.rttMs} ms` : "";
  const rssiTxt = (st && st.rssi < 0) ? `${st.rssi} dBm (${rInfo.label})${rttTxt}` : (st && esp32Monitor.rttMs > 0 ? `RTT ${esp32Monitor.rttMs} ms` : "Belum terbaca");
  const txTxt = st ? `${ESP32_TX_LABELS[st.txMode]} (${st.actualTxDbm} dBm)` : "--";
  const chTxt = st ? `Ch ${st.wifiChannel}${st.ht20Active ? " · HT20" : ""}` : "--";
  const dmxTxt = st ? (st.dmxTiming === 1 ? "Aman 25Hz (Break+)" : "Standar 40Hz") : "--";
  const netTxt = st
    ? (st.activeWifiMode === 1 ? `Router (${st.activeIp})` : (st.fallbackAp ? `⚠ Fallback AP (${st.activeIp})` : `AP (${st.activeIp})`))
    : "--";
  const pwrTxt = st
    ? (st.brownout ? (st.brownoutAutoStep ? "⚠ BROWNOUT · Auto-Turun" : "⚠ BROWNOUT") : `Normal · Up ${fmtEsp32Uptime(st.uptimeSec)}`)
    : "--";
  const ssidTxt = st ? `${st.activeSsid || "Zaskia lighting"}${st.apHidden ? " (Hidden)" : ""}` : "--";

  // Fill Tab DMX telemetry
  if ($("#e32RssiVal")) $("#e32RssiVal").textContent = rssiTxt;
  if ($("#e32RssiBar")) {
    $("#e32RssiBar").style.width = rInfo.pct + "%";
    $("#e32RssiBar").style.background = rInfo.cls === "is-bad" ? "var(--bad)" : (rInfo.cls === "is-warn" ? "var(--acc)" : "var(--ok)");
  }
  if ($("#e32PowerVal")) {
    $("#e32PowerVal").textContent = pwrTxt;
    $("#e32PowerVal").style.color = (st && st.brownout) ? "var(--bad)" : "";
  }
  if ($("#e32NetVal")) $("#e32NetVal").textContent = `${netTxt} · ${ssidTxt}`;
  if ($("#e32DmxVal")) $("#e32DmxVal").textContent = `${dmxTxt} · ${st ? st.fwVer : ""} ${otaOn ? "⚠ OTA" : ""}`.trim();

  // Alert Banner (Brownout / Fallback / OTA ON)
  const alertBox = $("#esp32WarnBanner");
  if (alertBox) {
    const warns = [];
    if (st && st.brownout) warns.push(st.brownoutAutoStep ? "⚠ BROWNOUT terdeteksi! ESP32 otomatis menurunkan TX Power 1 tingkat agar stabil." : "⚠ ESP32 baru restart karena BROWNOUT (cek kabel/adaptor 5V atau turunkan TX ke 15/17 dBm).");
    if (st && st.fallbackAp) warns.push("⚠ Mode Router gagal konek (8 dtk) → ESP32 otomatis kembali ke AP Zaskia lighting.");
    if (st && st.physReset) warns.push("♻ ESP32 baru saja di-reset lewat tombol fisik BOOT (5 dtk).");
    if (otaOn) warns.push("⚠ OTA Wi-Fi sedang AKTIF — matikan kembali sebelum mulai acara live!");
    alertBox.classList.toggle("hidden", warns.length === 0);
    if ($("#esp32WarnText")) $("#esp32WarnText").textContent = warns.join(" ");
  }

  // Fill Tab Indikator compact ESP32 status
  if ($("#indE32TxCh"))  $("#indE32TxCh").textContent = st ? `${txTxt} · ${chTxt}` : "Belum cek";
  if ($("#indE32Rssi"))  $("#indE32Rssi").textContent = rssiTxt;
  if ($("#indE32Power")) {
    $("#indE32Power").textContent = pwrTxt;
    $("#indE32Power").style.color = (st && st.brownout) ? "var(--bad)" : "";
  }
  if ($("#indE32Mode"))  $("#indE32Mode").textContent = `${netTxt} · ${dmxTxt}`;
  const otaPill = $("#indAnOtaPill");
  if (otaPill) {
    otaPill.classList.toggle("hidden", !otaOn);
  }
}
