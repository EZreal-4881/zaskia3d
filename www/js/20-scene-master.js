"use strict";
/* ============================================================================
   Zaskia3D — 20-scene-master.js: Avolites Titan Scene Master (v14.0.0 Fase 4)
   Arm -> Stage in 3D -> Manual Crossfade 0..100% / Commit / Cancel
   - Strictly Mutually Exclusive with Blind Edit (faderBlind)
   - Zero-Allocation 60fps Hot Loop (preallocated _smHoldPool & _smEffPool)
   - Hardware-Safe Crossfade: continuous lerp + discrete/lockDim255 safe snap
   - Full Safety Layer Bypass: Blackout, BO Hold, Layer 6 Flash, Drop Hit,
     Group Master Scale+Limit, Safe Beam Cmd, Anti-Reset Nudge & DMX Park!
   ============================================================================ */

const _smHoldPool = [];
const _smEffPool = [];
let _smHoldCount = 0;
let _smCancelSnapshot = null;
let _smXfadeSliderBound = false;

function _smMakeEffSlot() {
  return {
    dim: 0, pan: 127.5, tilt: 127.5, col: 0,
    r: 0, g: 0, b: 0, w: 0,
    strobe: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, fx: 0,
    zoom: 0, focus: 128, ptSpeed: 0, reset: 0, lamp: 0,
    ringDim: 0, ringCol: 0, ringFx: 0,
    macro: 0, speed: 0, aux1: 0,
    rawCh: undefined,
    shutterOverride: null,
    isBlinder: false, isStrobeFlash: false, isBeamHit: false, isFlashingThis: false,
    _ptLimited: true
  };
}

function _smEnsurePools(count) {
  while (_smHoldPool.length < count) _smHoldPool.push(_smMakeEffSlot());
  while (_smEffPool.length < count) _smEffPool.push(_smMakeEffSlot());
}

function _smCopyEffInto(dst, src) {
  dst.dim = src.dim ?? 0;
  dst.pan = src.pan ?? 127.5;
  dst.tilt = src.tilt ?? 127.5;
  dst.col = src.col ?? 0;
  dst.r = src.r ?? 0;
  dst.g = src.g ?? 0;
  dst.b = src.b ?? 0;
  dst.w = src.w ?? 0;
  dst.strobe = src.strobe ?? 0;
  dst.gobo = src.gobo ?? 0;
  dst.prism = src.prism ?? 0;
  dst.prot = src.prot ?? 0;
  dst.prism2 = src.prism2 ?? 0;
  dst.fx = src.fx ?? 0;
  dst.zoom = src.zoom ?? 0;
  dst.focus = src.focus ?? 128;
  dst.ptSpeed = src.ptSpeed ?? 0;
  dst.reset = src.reset ?? 0;
  dst.lamp = src.lamp ?? 0;
  dst.ringDim = src.ringDim ?? 0;
  dst.ringCol = src.ringCol ?? 0;
  dst.ringFx = src.ringFx ?? 0;
  dst.macro = src.macro ?? 0;
  dst.speed = src.speed ?? 0;
  dst.aux1 = src.aux1 ?? 0;
  dst.shutterOverride = src.shutterOverride || null;
  dst.isBlinder = false;
  dst.isStrobeFlash = false;
  dst.isBeamHit = false;
  dst.isFlashingThis = false;
  dst._ptLimited = true;
  if (Array.isArray(src.rawCh)) {
    if (!Array.isArray(dst.rawCh) || dst.rawCh.length !== src.rawCh.length) {
      dst.rawCh = src.rawCh.slice();
    } else {
      for (let k = 0; k < src.rawCh.length; k++) dst.rawCh[k] = src.rawCh[k];
    }
  } else {
    dst.rawCh = undefined;
  }
}

function isSceneMasterArmed() {
  return !!(typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed);
}

function isSceneMasterHoldReady() {
  return isSceneMasterArmed() && _smHoldCount === (state && state.fx ? state.fx.length : 0) && _smHoldCount > 0;
}

function getSceneMasterSafePersistOverlay() {
  if (!isSceneMasterArmed() || !_smCancelSnapshot) return null;
  return {
    fx: _smCancelSnapshot.fx,
    colorRecipes: _smCancelSnapshot.colorRecipes,
    phaser: _smCancelSnapshot.phaser,
    customPhasers: _smCancelSnapshot.customPhasers,
    pixelMap: _smCancelSnapshot.pixelMap,
    customPixelMaps: _smCancelSnapshot.customPixelMaps,
    layout2d: _smCancelSnapshot.layout2d,
    groupMasters: _smCancelSnapshot.groupMasters,
    pp: _smCancelSnapshot.pp,
    ppPar: _smCancelSnapshot.ppPar,
    ppStrobe: _smCancelSnapshot.ppStrobe,
    chase: _smCancelSnapshot.chase,
    fxMaster: _smCancelSnapshot.fxMaster
  };
}

function resetSceneMasterRuntimeState() {
  if (typeof sceneMaster === "undefined" || !sceneMaster) return;
  sceneMaster.armed = false;
  sceneMaster.xfade = 0;
  sceneMaster.committing = false;
  sceneMaster.commitStartMs = 0;
  sceneMaster.commitFromXfade = 0;
  sceneMaster.commitDurMs = 0;
  sceneMaster.armedAtMs = 0;
  _smHoldCount = 0;
  _smCancelSnapshot = null;
  if (typeof syncSceneMasterUI === "function") syncSceneMasterUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
}

function _captureSceneMasterCancelSnapshot() {
  const activeCues = Array.isArray(cueSlots)
    ? cueSlots
        .filter((sl) => sl && !sl.isFlash && !sl.isSwop && !sl.isTemp && !sl.isTimedFlash)
        .map((sl) => ({
          btnId: sl.btnId,
          mode: sl.mode,
          btnIdx: sl.btnIdx,
          stepIdx: sl.stepIdx,
          playAttrBits: sl.playAttrBits,
          isPreload: !!sl.isPreload,
          fromSuperScene: !!(typeof isCueOwnedBySuperScene === "function" && isCueOwnedBySuperScene(sl.btnId) && !(typeof _manualCueIds !== "undefined" && _manualCueIds && _manualCueIds.has(sl.btnId)))
        }))
    : [];
  const activeTempCues = Array.isArray(cueSlots)
    ? cueSlots
        .filter((sl) => sl && sl.isTemp && (sl.tempLevel ?? 0) > 0.001)
        .map((sl) => ({
          btnId: sl.btnId,
          pct: clamp(Math.round((sl.tempLevel ?? 0) * 100), 1, 100),
          stepIdx: sl.stepIdx,
          playAttrBits: sl.playAttrBits
        }))
    : [];
  return {
    fx: Array.isArray(state.fx) ? JSON.parse(JSON.stringify(state.fx)) : [],
    colorRecipes: state.colorRecipes ? Object.assign({}, state.colorRecipes) : makeDefaultColorRecipes(),
    phaser: state.phaser ? JSON.parse(JSON.stringify(state.phaser)) : null,
    customPhasers: Array.isArray(state.customPhasers) ? JSON.parse(JSON.stringify(state.customPhasers)) : [],
    pixelMap: state.pixelMap ? JSON.parse(JSON.stringify(state.pixelMap)) : null,
    customPixelMaps: Array.isArray(state.customPixelMaps) ? JSON.parse(JSON.stringify(state.customPixelMaps)) : [],
    layout2d: state.layout2d ? JSON.parse(JSON.stringify(state.layout2d)) : null,
    groupMasters: state.groupMasters ? JSON.parse(JSON.stringify(state.groupMasters)) : null,
    superScenePlaying: !!(typeof superSceneRt !== "undefined" && superSceneRt && superSceneRt.playing),
    superSceneOwned: !!(typeof hasSuperSceneOwnedState === "function" && hasSuperSceneOwnedState()),
    aiDirActive: !!(typeof aiDir !== "undefined" && aiDir && aiDir.active),
    autoBusk: (typeof autoBusk !== "undefined" && autoBusk) ? { active: !!autoBusk.active, mood: autoBusk.mood, beats: autoBusk.beats } : null,
    playbackStompBits: (typeof playbackStompBits === "number") ? (playbackStompBits & STOMP_BIT_ALL) : 0,
    playbackAttrFilterBits: (typeof playbackAttrFilterBits === "number") ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL,
    activeTempCues,
    pp: state.pp ? Object.assign({}, state.pp) : null,
    ppPar: state.ppPar ? Object.assign({}, state.ppPar) : null,
    ppStrobe: state.ppStrobe ? Object.assign({}, state.ppStrobe) : null,
    chase: state.chase ? Object.assign({}, state.chase) : null,
    fxMaster: state.fxMaster ? Object.assign({}, state.fxMaster) : { sizeMul: 100, softSec: 0 },
    fxFrozen: !!(typeof fxFrozen !== "undefined" && fxFrozen),
    patTargets: Array.isArray(patTargets) ? patTargets.slice() : null,
    parPatActive: !!(typeof parPatActive !== "undefined" && parPatActive),
    parPatTargets: Array.isArray(parPatTargets) ? parPatTargets.slice() : null,
    strobePatActive: !!(typeof strobePatActive !== "undefined" && strobePatActive),
    strobePatTargets: Array.isArray(strobePatTargets) ? strobePatTargets.slice() : null,
    chaseRunning: !!(typeof chaseRunning !== "undefined" && chaseRunning),
    phaserRunning: !!(typeof phaserRunning !== "undefined" && phaserRunning),
    phaserTargets: Array.isArray(phaserTargets) ? phaserTargets.slice() : null,
    pixelMapRunning: !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning),
    fxSoftEnv: (typeof fxSoftEnv === "object" && fxSoftEnv) ? Object.assign({}, fxSoftEnv) : null,
    fxKindOriginPixelMap: (typeof fxKindOriginSec === "object" && fxKindOriginSec && Number.isFinite(fxKindOriginSec.pixelMap)) ? fxKindOriginSec.pixelMap : 0,
    fxKindOriginPixelMapByType: (typeof fxKindOriginSec === "object" && fxKindOriginSec && fxKindOriginSec.pixelMapByType)
      ? Object.assign({}, fxKindOriginSec.pixelMapByType)
      : { beam: 0, par: 0, strobe: 0 },
    liveOverride: {
      look: liveOverride ? liveOverride.look : null,
      lookT0Sec: liveOverride ? (liveOverride.lookT0Sec || 0) : 0,
      color: (liveOverride && liveOverride.color) ? JSON.parse(JSON.stringify(liveOverride.color)) : null,
      optics: (liveOverride && liveOverride.optics) ? Object.assign({}, liveOverride.optics) : { gobo: null, prism: null, spin: false, frost: null, strobe: null }
    },
    activeCues,
    autoloadOwnership: typeof exportAutoloadOwnershipSnapshot === "function" ? exportAutoloadOwnershipSnapshot() : null
  };
}

function armSceneMaster() {
  // MUTEX KETAT dengan Blind Edit & Test Raw
  if (typeof faderBlind !== "undefined" && faderBlind) {
    showToast("🕶 Blind Edit sedang aktif — Commit atau Batal Blind dulu sebelum Arm Scene Master.", "warn");
    return false;
  }
  if (typeof testRaw !== "undefined" && testRaw && testRaw.active && !liveLocked) {
    showToast("Matikan Output Test Raw dulu sebelum memakai Scene Master.", "warn");
    return false;
  }
  if (!state || !Array.isArray(state.fx) || !state.fx.length) {
    showToast("Rig belum memiliki lampu untuk Scene Master.", "warn");
    return false;
  }
  if (sceneMaster.armed) return true;

  const tmSec = activeNowSec || (performance.now() * 0.001);
  const fxTime = typeof getFxTimeSec === "function" ? getFxTimeSec(tmSec) : tmSec;
  const count = state.fx.length;
  _smEnsurePools(count);
  for (let i = 0; i < count; i++) {
    const f = state.fx[i];
    // Tangkap output efektif PRE-master & PRE-layer sementara agar Blackout, Group Master & Flash tetap hidup!
    const snap = computeEffectiveFixtureOutput(i, f, fxTime, true, false, true);
    _smCopyEffInto(_smHoldPool[i], snap);
  }
  _smHoldCount = count;
  _smCancelSnapshot = _captureSceneMasterCancelSnapshot();

  sceneMaster.armed = true;
  sceneMaster.xfade = 0;
  sceneMaster.committing = false;
  sceneMaster.commitStartMs = 0;
  sceneMaster.commitFromXfade = 0;
  sceneMaster.commitDurMs = 0;
  sceneMaster.armedAtMs = activeNowMs || performance.now();
  sceneMaster.drawerOpen = true;

  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncSceneMasterUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof pushSystemLog === "function") pushSystemLog("Scene Master ARMED — panggung Art-Net ditahan, rakit tampilan baru di 3D.");
  showToast("🎭 SCENE MASTER ARMED — Panggung DMX tertahan aman, rakit tampilan baru di 3D!", "ok");
  return true;
}

function setSceneMasterXfade(pct, fromUserEnd = false) {
  if (!sceneMaster.armed) return;
  const norm = clamp(Number(pct) || 0, 0, 100) / 100;
  sceneMaster.committing = false;
  sceneMaster.xfade = norm;

  const cfg = (state && state.sceneMaster) ? state.sceneMaster : makeDefaultSceneMaster();
  if (fromUserEnd && cfg.autoCommit && norm >= 0.995) {
    commitSceneMaster(0);
    return;
  }

  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncSceneMasterUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
}

function commitSceneMaster(fadeSecOverride = null) {
  if (!sceneMaster.armed) return false;
  const cfg = (state && state.sceneMaster) ? state.sceneMaster : makeDefaultSceneMaster();
  let fadeSec;
  if (fadeSecOverride !== null && fadeSecOverride !== undefined && Number.isFinite(Number(fadeSecOverride))) {
    fadeSec = clamp(Number(fadeSecOverride), 0, 15);
  } else if (cfg.fadeSec !== null && cfg.fadeSec !== undefined && Number.isFinite(Number(cfg.fadeSec))) {
    fadeSec = clamp(Number(cfg.fadeSec), 0, 15);
  } else {
    fadeSec = clamp(Number(state && state.buskFadeSec) || 0, 0, 15);
  }

  if (fadeSec <= 0.02 || sceneMaster.xfade >= 0.995) {
    sceneMaster.armed = false;
    sceneMaster.xfade = 0;
    sceneMaster.committing = false;
    _smHoldCount = 0;
    _smCancelSnapshot = null;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncSceneMasterUI();
    if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    if (typeof persist === "function") persist();
    if (typeof pushSystemLog === "function") pushSystemLog("Scene Master COMMITTED ke panggung Art-Net.");
    showToast("🚀 SCENE COMMITTED — Tampilan baru aktif di panggung nyata!", "ok");
    return true;
  }

  sceneMaster.committing = true;
  sceneMaster.commitStartMs = activeNowMs || performance.now();
  sceneMaster.commitFromXfade = sceneMaster.xfade;
  sceneMaster.commitDurMs = Math.max(40, Math.round(fadeSec * 1000 * (1 - sceneMaster.xfade)));
  syncSceneMasterUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  showToast(`🚀 Scene Master crossfade ${fadeSec.toFixed(1)}s menuju panggung...`, "info");
  return true;
}

function cancelSceneMaster(silent = false) {
  if (!sceneMaster.armed) return false;
  const snap = _smCancelSnapshot;
  // Pulihkan state sebelum Arm agar mematikan Scene Master TIDAK membocorkan rancangan batal ke panggung!
  if (typeof liveBuskBlend !== "undefined") liveBuskBlend = null;
  if (typeof smoothTrans !== "undefined") smoothTrans = null;
  if (typeof cueReleaseTransitions !== "undefined" && Array.isArray(cueReleaseTransitions)) cueReleaseTransitions.length = 0;
  if (snap) {
    if (typeof stopPlayback === "function") stopPlayback(false, false);
    if (!snap.superScenePlaying && typeof superSceneRt !== "undefined" && superSceneRt && superSceneRt.playing) {
      if (snap.superSceneOwned && typeof pauseSuperScene === "function") pauseSuperScene();
      else if (typeof stopSuperScene === "function") stopSuperScene(false, true);
    }
    if (Array.isArray(snap.fx) && snap.fx.length === state.fx.length) {
      state.fx = JSON.parse(JSON.stringify(snap.fx));
    }
    if (snap.colorRecipes) state.colorRecipes = Object.assign({}, snap.colorRecipes);
    if (snap.phaser) state.phaser = JSON.parse(JSON.stringify(snap.phaser));
    else state.phaser = null;
    if (Array.isArray(snap.customPhasers)) state.customPhasers = JSON.parse(JSON.stringify(snap.customPhasers));
    if (snap.pixelMap) state.pixelMap = JSON.parse(JSON.stringify(snap.pixelMap));
    else state.pixelMap = null;
    if (Array.isArray(snap.customPixelMaps)) state.customPixelMaps = JSON.parse(JSON.stringify(snap.customPixelMaps));
    if (snap.layout2d && typeof snap.layout2d === "object") state.layout2d = JSON.parse(JSON.stringify(snap.layout2d));
    if (snap.groupMasters && typeof snap.groupMasters === "object") {
      state.groupMasters = JSON.parse(JSON.stringify(snap.groupMasters));
      if (typeof groupBlinderActive === "object" && groupBlinderActive) {
        Object.keys(groupBlinderActive).forEach((k) => { delete groupBlinderActive[k]; });
      }
      if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
      else if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
    }
    if (!snap.aiDirActive && typeof aiDir !== "undefined" && aiDir && aiDir.active && typeof stopAiDirector === "function") {
      stopAiDirector(true);
    }
    if (snap.autoBusk && typeof autoBusk !== "undefined" && autoBusk) {
      autoBusk.active = !!snap.autoBusk.active;
      if (snap.autoBusk.mood) autoBusk.mood = snap.autoBusk.mood;
      if (snap.autoBusk.beats) autoBusk.beats = snap.autoBusk.beats;
    }
    if (snap.pp) state.pp = Object.assign({}, snap.pp);
    if (snap.ppPar) state.ppPar = Object.assign({}, snap.ppPar);
    if (snap.ppStrobe) state.ppStrobe = Object.assign({}, snap.ppStrobe);
    if (snap.chase) state.chase = Object.assign({}, snap.chase);
    if (snap.fxMaster && typeof snap.fxMaster === "object") {
      state.fxMaster = Object.assign({ sizeMul: 100, softSec: 0 }, snap.fxMaster);
    }
    if (typeof snap.fxFrozen === "boolean" && typeof fxFrozen !== "undefined") {
      fxFrozen = snap.fxFrozen;
      const nowS = activeNowSec || (performance.now() * 0.001);
      fxClockLastSec = nowS;
      fxFrozenAtSec = nowS;
    }

    patTargets = Array.isArray(snap.patTargets) ? snap.patTargets.slice() : null;
    parPatActive = !!snap.parPatActive;
    parPatTargets = Array.isArray(snap.parPatTargets) ? snap.parPatTargets.slice() : null;
    strobePatActive = !!snap.strobePatActive;
    strobePatTargets = Array.isArray(snap.strobePatTargets) ? snap.strobePatTargets.slice() : null;
    chaseRunning = !!snap.chaseRunning;
    phaserRunning = !!snap.phaserRunning;
    phaserTargets = Array.isArray(snap.phaserTargets) ? snap.phaserTargets.slice() : null;
    pixelMapRunning = !!snap.pixelMapRunning;
    if (typeof fxStopping === "object" && fxStopping) {
      fxStopping.beam = false; fxStopping.par = false; fxStopping.strobe = false;
      fxStopping.chase = false; fxStopping.phaser = false; fxStopping.pixelMap = false;
    }
    if (typeof fxOneShot === "object" && fxOneShot) {
      fxOneShot.beam = null; fxOneShot.par = null; fxOneShot.strobe = null;
      fxOneShot.phaser = null; fxOneShot.pixelMap = null;
    }
    if (typeof fxOverlayCueSlots === "object" && fxOverlayCueSlots) {
      fxOverlayCueSlots.beam = null; fxOverlayCueSlots.par = null; fxOverlayCueSlots.strobe = null;
      fxOverlayCueSlots.chase = null; fxOverlayCueSlots.phaser = null; fxOverlayCueSlots.pixelMap = null;
    }
    if (typeof fxPendingRestore === "object" && fxPendingRestore) {
      fxPendingRestore.beam = null; fxPendingRestore.par = null; fxPendingRestore.strobe = null;
      fxPendingRestore.chase = null; fxPendingRestore.phaser = null; fxPendingRestore.pixelMap = null;
    }
    if (typeof fxKindOriginSec === "object" && fxKindOriginSec) {
      if (Number.isFinite(snap.fxKindOriginPixelMap)) fxKindOriginSec.pixelMap = snap.fxKindOriginPixelMap;
      if (snap.fxKindOriginPixelMapByType && typeof snap.fxKindOriginPixelMapByType === "object") {
        fxKindOriginSec.pixelMapByType = Object.assign({}, snap.fxKindOriginPixelMapByType);
      }
    }
    if (snap.fxSoftEnv && typeof fxSoftEnv === "object" && fxSoftEnv) {
      Object.assign(fxSoftEnv, snap.fxSoftEnv);
    }

    if (liveOverride && snap.liveOverride) {
      liveOverride.look = snap.liveOverride.look;
      liveOverride.lookT0Sec = snap.liveOverride.lookT0Sec || 0;
      liveOverride.color = snap.liveOverride.color ? JSON.parse(JSON.stringify(snap.liveOverride.color)) : null;
      liveOverride.optics = Object.assign({ gobo: null, prism: null, spin: false, frost: null, strobe: null }, snap.liveOverride.optics || {});
    }

    if (typeof snap.playbackStompBits === "number" && typeof playbackStompBits === "number") {
      playbackStompBits = snap.playbackStompBits & STOMP_BIT_ALL;
    }
    if (typeof snap.playbackAttrFilterBits === "number" && typeof playbackAttrFilterBits === "number") {
      playbackAttrFilterBits = snap.playbackAttrFilterBits & ATTR_BIT_ALL;
    }

    // Pulihkan Cue aktif sebelum Arm (skip autoload cascade selama pemulihan cepat; hormati playAttrBits & isPreload!)
    if (Array.isArray(snap.activeCues) && typeof startCueButton === "function") {
      const nowMs = activeNowMs || performance.now();
      for (let k = 0; k < snap.activeCues.length; k++) {
        const ac = snap.activeCues[k];
        if (!ac || !ac.btnId) continue;
        startCueButton(ac.btnId, ac.mode || "button", ac.btnIdx || 0, 0, nowMs, {
          skipAutoload: true,
          fromSuperScene: !!ac.fromSuperScene,
          isPreload: !!ac.isPreload,
          playAttrBits: Number.isFinite(Number(ac.playAttrBits)) ? Number(ac.playAttrBits) : undefined
        });
        const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(ac.btnId) : null;
        if (sl && ac.stepIdx > 0 && sl.curBtn && sl.curBtn.steps && ac.stepIdx < sl.curBtn.steps.length) {
          sl.stepIdx = ac.stepIdx;
        }
      }
    }
    if (Array.isArray(snap.activeTempCues) && typeof startCueButton === "function") {
      const nowMs = activeNowMs || performance.now();
      for (let k = 0; k < snap.activeTempCues.length; k++) {
        const tc = snap.activeTempCues[k];
        if (!tc || !tc.btnId || !tc.pct) continue;
        if (typeof cueTempValues === "object" && cueTempValues) cueTempValues[tc.btnId] = tc.pct;
        startCueButton(tc.btnId, "button", 0, 0, nowMs, {
          skipAutoload: true,
          isTemp: true,
          tempLevel: clamp(tc.pct / 100, 0, 1),
          playAttrBits: Number.isFinite(Number(tc.playAttrBits)) ? Number(tc.playAttrBits) : undefined
        });
        const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(tc.btnId) : null;
        if (sl && tc.stepIdx > 0 && sl.curBtn && sl.curBtn.steps && tc.stepIdx < sl.curBtn.steps.length) {
          sl.stepIdx = tc.stepIdx;
        }
        if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(tc.btnId);
      }
    }
    if (snap.autoloadOwnership && typeof restoreAutoloadOwnershipSnapshot === "function") {
      restoreAutoloadOwnershipSnapshot(snap.autoloadOwnership);
    }
  }

  sceneMaster.armed = false;
  sceneMaster.xfade = 0;
  sceneMaster.committing = false;
  _smHoldCount = 0;
  _smCancelSnapshot = null;

  if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
  if (typeof _refreshLiveRecipeOverrideIfActive === "function") _refreshLiveRecipeOverrideIfActive();
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  if (typeof syncPatternUI === "function") syncPatternUI();
  if (typeof syncChaseUI === "function") syncChaseUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof syncAutoBuskUI === "function") syncAutoBuskUI();
  if (typeof syncAiDirectorUI === "function") syncAiDirectorUI();
  if (typeof syncMasterBarUI === "function") syncMasterBarUI();
  if (typeof syncMasterSpeedCrossUI === "function") syncMasterSpeedCrossUI();
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncCueListRunningStates === "function") syncCueListRunningStates();
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  syncSceneMasterUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof flushArtNetNow === "function") flushArtNetNow();

  if (!silent) {
    if (typeof pushSystemLog === "function") pushSystemLog("Scene Master dibatalkan — tampilan lama dipulihkan tanpa mengganggu panggung.");
    showToast("↩ Scene Master dibatalkan — panggung tetap utuh.", "info");
  }
  return true;
}

function toggleSceneMasterArm() {
  if (sceneMaster.armed) return commitSceneMaster();
  return armSceneMaster();
}

function toggleSceneMasterPane(forceOpen = null) {
  sceneMaster.drawerOpen = forceOpen !== null ? !!forceOpen : !sceneMaster.drawerOpen;
  syncSceneMasterUI();
}

function tickSceneMaster(nowMs) {
  if (!sceneMaster || !sceneMaster.armed || !sceneMaster.committing) return;
  const elapsed = Math.max(0, nowMs - sceneMaster.commitStartMs);
  const p = sceneMaster.commitDurMs > 0 ? clamp(elapsed / sceneMaster.commitDurMs, 0, 1) : 1;
  // Smoothstep curve for graceful stage crossfade
  const eased = p * p * (3 - 2 * p);
  sceneMaster.xfade = clamp(sceneMaster.commitFromXfade + (1 - sceneMaster.commitFromXfade) * eased, 0, 1);

  if (p >= 1) {
    sceneMaster.armed = false;
    sceneMaster.xfade = 0;
    sceneMaster.committing = false;
    _smHoldCount = 0;
    _smCancelSnapshot = null;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncSceneMasterUI();
    if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    if (typeof persist === "function") persist();
    if (typeof pushSystemLog === "function") pushSystemLog("Scene Master fade commit selesai.");
    return;
  }

  // Throttle UI redraw during fade (syncSceneMasterUI already syncs #activeHoldStatusStrip)
  if (typeof markDmxDirty === "function") markDmxDirty();
  if ((nowMs % 60) < 20) {
    syncSceneMasterUI();
  }
}

/**
 * ZERO-ALLOCATION 60fps Scene Master Hardware-Safe Blend + Live Safety Layer Bypass.
 * Dipanggil oleh Gate A2-SM di computeLiveDmxUniverse() (11-artnet-dmx.js).
 */
function computeSceneMasterFixtureEff(i, f, fxTime, nowMs) {
  const held = _smHoldPool[i];
  const out = _smEffPool[i];
  if (!f || !held || !out) return null;

  const prof = getFixtureProfile(f);
  const wheelWhiteDmx = (prof && prof.wheel && prof.wheel[0]) ? prof.wheel[0].dmx : 0;
  const isLock255 = !!(f.type === "beam" && prof && prof.lockDim255 === true);
  const t = clamp(sceneMaster.xfade || 0, 0, 1);
  const snapAt = (state && state.sceneMaster && Number.isFinite(Number(state.sceneMaster.snapAt)))
    ? clamp(Number(state.sceneMaster.snapAt), 0.05, 0.95)
    : 0.5;

  let rawDim, rawPan, rawTilt, rawCol, rawR, rawG, rawB, rawW;
  let rawStrobe, rawGobo, rawPrism, rawProt, rawPrism2, rawFx;
  let rawZoom, rawFocus, rawPtSpeed, rawReset, rawLamp;
  let rawRingDim, rawRingCol, rawRingFx, rawMacro, rawSpeed, rawAux1;
  let rawShutter = null;

  if (t <= 0.0001) {
    // Pure Armed Hold (0% xfade): 0% kebocoran staged state, 0% overhead evaluasi 6-layer
    rawDim = held.dim; rawPan = held.pan; rawTilt = held.tilt; rawCol = held.col;
    rawR = held.r; rawG = held.g; rawB = held.b; rawW = held.w;
    rawStrobe = held.strobe; rawGobo = held.gobo; rawPrism = held.prism; rawProt = held.prot;
    rawPrism2 = held.prism2; rawFx = held.fx;
    rawZoom = held.zoom; rawFocus = held.focus; rawPtSpeed = held.ptSpeed;
    rawReset = held.reset; rawLamp = held.lamp;
    rawRingDim = held.ringDim; rawRingCol = held.ringCol; rawRingFx = held.ringFx;
    rawMacro = held.macro; rawSpeed = held.speed; rawAux1 = held.aux1;
    rawShutter = held.shutterOverride;
    out.rawCh = held.rawCh;
  } else {
    // Crossfade 0..100%: evaluasi staged live PRE-master & PRE-temp-layers (tidak merusak _effFrameCache 3D!)
    const live = computeEffectiveFixtureOutput(i, f, fxTime, true, false, true);
    const useLiveDiscrete = t >= snapAt;

    // Channel kontinu: interpolasi halus
    rawPan = held.pan + (live.pan - held.pan) * t;
    rawTilt = held.tilt + (live.tilt - held.tilt) * t;
    rawR = Math.round(held.r + (live.r - held.r) * t);
    rawG = Math.round(held.g + (live.g - held.g) * t);
    rawB = Math.round(held.b + (live.b - held.b) * t);
    rawW = Math.round(held.w + (live.w - held.w) * t);
    rawZoom = Math.round(held.zoom + (live.zoom - held.zoom) * t);
    rawFocus = Math.round(held.focus + (live.focus - held.focus) * t);
    rawRingDim = Math.round(held.ringDim + (live.ringDim - held.ringDim) * t);
    rawSpeed = Math.round(held.speed + (live.speed - held.speed) * t);
    rawAux1 = Math.round(held.aux1 + (live.aux1 - held.aux1) * t);

    // Dimmer: kontinu untuk LED/non-lockDim255; SNAP AMAN untuk Beam Discharge lockDim255!
    if (isLock255) {
      rawDim = useLiveDiscrete ? live.dim : held.dim;
    } else {
      rawDim = Math.round(held.dim + (live.dim - held.dim) * t);
    }

    // Channel diskrit/mekanik: SNAP AMAN di ambang snapAt (anti motor getar & anti ballast kedip liar!)
    rawCol = useLiveDiscrete ? live.col : held.col;
    rawGobo = useLiveDiscrete ? live.gobo : held.gobo;
    rawPrism = useLiveDiscrete ? live.prism : held.prism;
    rawProt = useLiveDiscrete ? live.prot : held.prot;
    rawPrism2 = useLiveDiscrete ? live.prism2 : held.prism2;
    rawFx = useLiveDiscrete ? live.fx : held.fx;
    rawStrobe = useLiveDiscrete ? live.strobe : held.strobe;
    rawMacro = useLiveDiscrete ? live.macro : held.macro;
    rawPtSpeed = useLiveDiscrete ? live.ptSpeed : held.ptSpeed;
    rawReset = useLiveDiscrete ? live.reset : held.reset;
    rawLamp = useLiveDiscrete ? live.lamp : held.lamp;
    rawRingCol = useLiveDiscrete ? live.ringCol : held.ringCol;
    rawRingFx = useLiveDiscrete ? live.ringFx : held.ringFx;
    rawShutter = useLiveDiscrete ? live.shutterOverride : held.shutterOverride;
    out.rawCh = useLiveDiscrete ? live.rawCh : held.rawCh;
  }

  // === LIVE SAFETY LAYER BYPASS (WAJIB TEMBUS SAAT ARMED & CROSSFADE!) ===
  // 1. Layer 5: Safe Beam Command (Lamp ON/OFF & Motor Reset)
  if (f.type === "beam" && typeof safeCmdOverride !== "undefined" && safeCmdOverride && safeCmdOverride.active) {
    if (safeCmdOverride.key === "reset") rawReset = safeCmdOverride.value;
    if (safeCmdOverride.key === "lamp") rawLamp = safeCmdOverride.value;
  }

  // 2. Layer 5.5: Momentary Show Impact (BO Hold, Build-Up, Drop Hit)
  const isBoHold = typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold");
  const isBuildUp = typeof isLiveImpactActive === "function" && isLiveImpactActive("buildup");
  const isDropHit = typeof isLiveImpactActive === "function" && isLiveImpactActive("drophit");

  if (isBuildUp && !isBoHold) {
    const bProg = clamp((nowMs - ((typeof liveImpactStartMs !== "undefined" && liveImpactStartMs.buildup) || nowMs)) / 3200, 0, 1);
    rawDim = Math.max(rawDim, Math.round(180 + 75 * bProg));
    rawStrobe = Math.max(rawStrobe || 0, Math.round(65 + 185 * bProg));
    if (f.type === "beam") {
      rawTilt = typeof applyTiltRaiseDelta === "function" ? applyTiltRaiseDelta(f, rawTilt, 22 * bProg) : clamp(rawTilt - 22 * bProg, 0, 255);
    } else if (f.type === "strobe") {
      if ((rawR + rawG + rawB + rawW) < 30) { rawR = 255; rawG = 255; rawB = 255; rawW = 255; }
      rawMacro = 0;
    }
  } else if (isDropHit && !isBoHold) {
    rawDim = 255;
    if (f.type === "beam") {
      if (typeof calcAimScratch === "function") {
        const tmpAim = calcAimScratch(f, f.x * 0.4, Math.max(1.2, state.aimY), (state.stage.depth / 2) + 1.4);
        rawPan = tmpAim.pan;
        rawTilt = tmpAim.tilt;
      }
      rawPrism = 210; rawProt = 145; rawStrobe = 0;
    } else if (f.type === "strobe") {
      if ((rawR + rawG + rawB + rawW) < 30) { rawR = 255; rawG = 255; rawB = 255; rawW = 255; }
      rawStrobe = 185; rawMacro = 0;
    }
  }

  // 3. Layer 6: Emergency Flash & AI Drop Flash (Tembus Blackout, BO Hold & Scene Master!)
  const isBlinder = typeof isFlashActive === "function" && isFlashActive("blinder");
  const isStrobeFlash = typeof isFlashActive === "function" && isFlashActive("strobe");
  const isBeamHit = typeof isFlashActive === "function" && isFlashActive("beamhit") && f.type === "beam";
  const isAiDropFlash = !!(
    f.type === "beam" && !(prof && (prof.followLookAi === false || prof.isRawDirect)) &&
    typeof aiDir !== "undefined" && aiDir && aiDir.active &&
    state.aiDirector && state.aiDirector.auth && state.aiDirector.auth.dim !== false &&
    nowMs < (aiDir.dropFlashUntilMs || 0)
  );
  const isFlashingThis = isBlinder || isStrobeFlash || isBeamHit;
  const masterFactor = blackout ? 0 : (masterDim / 100);
  const isBoLive = !isFlashingThis && (blackout || isBoHold);
  const hasDimCh = !!(prof && prof.offs && prof.offs.dim > 0);

  // 4. Layer 4.75 Fixture Limits (Dimmer Floor/Ceiling) + Live Mixer Rack (Scale/Limit + Mute + Group Blinder) via O(1) LUT
  let _limDimCeilDmx = 255;
  if (typeof hasFixtureDimLimit === "function" && hasFixtureDimLimit(i)) {
    const isDischargeLim = !!(f.type === "beam" && prof && prof.lockDim255);
    const limFloorDmx = isDischargeLim ? 0 : getFixtureDimLimitMinDmx(i);
    _limDimCeilDmx = getFixtureDimLimitMaxDmx(i);
    if (rawDim < limFloorDmx) rawDim = limFloorDmx;
    if (rawDim > _limDimCeilDmx) rawDim = _limDimCeilDmx;
  }

  const gmBlinder = !isBoLive && !isFlashingThis && typeof getFixtureGroupMasterBlinder === "function" && getFixtureGroupMasterBlinder(i);
  const gmMute = !isFlashingThis && !gmBlinder && typeof getFixtureGroupMasterMute === "function" && getFixtureGroupMasterMute(i);
  const bypassGroupScale = isFlashingThis || gmBlinder || isDropHit;
  const gmScale = bypassGroupScale ? 1 : (typeof getFixtureGroupMasterScale === "function" ? getFixtureGroupMasterScale(i) : 1);
  const gmCap = typeof getFixtureGroupMasterCap === "function" ? getFixtureGroupMasterCap(i) : 255;
  const effCeilCap = (!isFlashingThis && _limDimCeilDmx < 254.999) ? Math.min(gmCap, _limDimCeilDmx) : gmCap;

  if (isAiDropFlash && !blackout && !isBoHold) {
    rawDim = 255;
    rawStrobe = 0;
  }

  let finalDim;
  if (isFlashingThis) finalDim = Math.round(clamp(Math.min(255, gmCap), 0, 255));
  else if (isBoHold || blackout) finalDim = 0;
  else if (gmBlinder) finalDim = Math.round(clamp(Math.min(255, effCeilCap), 0, 255));
  else if (gmMute) finalDim = 0;
  else if (isDropHit) finalDim = Math.round(clamp(Math.min(255 * masterFactor, effCeilCap), 0, 255));
  else finalDim = Math.round(clamp(Math.min(rawDim * masterFactor * gmScale, effCeilCap), 0, 255));

  let shutterOverride = rawShutter;
  if (isStrobeFlash) shutterOverride = finalDim > 0 ? "fast" : "closed";
  else if (isBlinder || isBeamHit || gmBlinder) shutterOverride = finalDim > 0 ? "open" : "closed";
  else if (isBoLive || gmMute || (!hasDimCh && finalDim <= 0)) shutterOverride = "closed";

  const lim = applyPanTiltLimiter(f, rawPan, rawTilt, i);
  const forceWhite = isBlinder || isStrobeFlash || gmBlinder;
  const isNonBeamDark = f.type !== "beam" && (isBoLive || gmMute);
  const ringDark = !isFlashingThis && !gmBlinder && (blackout || isBoHold || gmMute || masterFactor <= 0 || gmScale <= 0 || effCeilCap <= 0);
  const finalRingDim = ringDark ? 0 : Math.round(clamp(Math.min((rawRingDim || 0) * masterFactor * gmScale, effCeilCap), 0, 255));

  // Non-destructive Group Hue/Sat & Group Strobe during Scene Master (O(1) LUT, zero allocation!)
  if (!forceWhite && !isBoLive && !gmMute) {
    const gmHue = typeof getFixtureGroupMasterHue === "function" ? getFixtureGroupMasterHue(i) : 0;
    const gmSat = typeof getFixtureGroupMasterSat === "function" ? getFixtureGroupMasterSat(i) : 1;
    if ((Math.abs(gmHue) > 0.5 || gmSat < 0.995) && typeof _applyHueSatToRgbScratch === "function") {
      if (f.type === "beam") {
        const ws = resolveBeamWheelSlot(rawCol || 0, prof);
        const sRgb = (ws && ws.rgb) ? ws.rgb : [255, 255, 255];
        _applyHueSatToRgbScratch(sRgb[0], sRgb[1], sRgb[2], gmHue, gmSat);
        rawCol = typeof rgbToBeamColDmxSmart === "function"
          ? rgbToBeamColDmxSmart(_gmRgbTmp[0], _gmRgbTmp[1], _gmRgbTmp[2], prof)
          : rgbToNearestBeamWheelDmx(_gmRgbTmp[0], _gmRgbTmp[1], _gmRgbTmp[2], prof);
      } else {
        _applyHueSatToRgbScratch(rawR ?? 0, rawG ?? 0, rawB ?? 0, gmHue, gmSat);
        rawR = _gmRgbTmp[0]; rawG = _gmRgbTmp[1]; rawB = _gmRgbTmp[2];
        if (f.type === "strobe") rawMacro = 0;
      }
    }
    const gmStr = typeof getFixtureGroupMasterStrobe === "function" ? getFixtureGroupMasterStrobe(i) : 0;
    if (gmStr > 0) {
      rawStrobe = gmStr;
      if (f.type === "strobe") rawMacro = 0;
    }
  }
  const finalStrobe = (finalDim <= 0 || gmBlinder) ? 0 : Math.round(rawStrobe || 0);

  // Tulis langsung ke preallocated slot _smEffPool[i] (ZERO ALLOCATION!)
  out.dim = finalDim;
  out.pan = lim.pan;
  out.tilt = lim.tilt;
  out.col = forceWhite ? wheelWhiteDmx : Math.round(rawCol || 0);
  out.r = forceWhite ? 255 : (isNonBeamDark ? 0 : clamp(Math.round(rawR ?? 0), 0, 255));
  out.g = forceWhite ? 255 : (isNonBeamDark ? 0 : clamp(Math.round(rawG ?? 0), 0, 255));
  out.b = forceWhite ? 255 : (isNonBeamDark ? 0 : clamp(Math.round(rawB ?? 0), 0, 255));
  out.w = forceWhite ? ((f.type === "par" || f.type === "strobe") ? 255 : 0) : (isNonBeamDark ? 0 : clamp(Math.round(rawW ?? 0), 0, 255));
  out.strobe = finalStrobe;
  out.gobo = forceWhite ? 0 : Math.round(rawGobo || 0);
  out.prism = forceWhite ? 0 : Math.round(rawPrism || 0);
  out.prot = forceWhite ? 0 : Math.round(rawProt || 0);
  out.prism2 = forceWhite ? 0 : Math.round(rawPrism2 || 0);
  out.fx = forceWhite ? 0 : Math.round(rawFx || 0);
  out.zoom = clamp(Math.round(rawZoom || 0), 0, 255);
  out.focus = clamp(Math.round(rawFocus ?? 128), 0, 255);
  out.ptSpeed = clamp(Math.round(rawPtSpeed || 0), 0, 255);
  out.reset = clamp(Math.round(rawReset || 0), 0, 255);
  out.lamp = clamp(Math.round(rawLamp || 0), 0, 255);
  out.ringDim = finalRingDim;
  out.ringCol = ringDark ? 0 : Math.round(rawRingCol || 0);
  out.ringFx = ringDark ? 0 : Math.round(rawRingFx || 0);
  out.macro = (forceWhite || isNonBeamDark) ? 0 : Math.round(rawMacro || 0);
  out.speed = clamp(Math.round(rawSpeed || 0), 0, 255);
  out.aux1 = clamp(Math.round(rawAux1 || 0), 0, 255);
  out.shutterOverride = shutterOverride;
  out.isBlinder = isBlinder;
  out.isStrobeFlash = isStrobeFlash;
  out.isBeamHit = isBeamHit;
  out.isFlashingThis = isFlashingThis;
  out._ptLimited = true;
  return out;
}

/* ============================================================================
   SCENE MASTER UI SYNC & EVENTS (0px saat dilipat · ramah jempol layar 6 inci)
   ============================================================================ */
function syncSceneMasterUI() {
  const armed = isSceneMasterArmed();
  const pct = Math.round(clamp((sceneMaster.xfade || 0) * 100, 0, 100));
  const cfg = (state && state.sceneMaster) ? state.sceneMaster : makeDefaultSceneMaster();

  const toggleBtn = $("#btnLiveSceneMasterToggle");
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-expanded", String(!!sceneMaster.drawerOpen));
    toggleBtn.setAttribute("aria-pressed", String(armed));
    toggleBtn.classList.toggle("btn-acc", armed);
    toggleBtn.textContent = armed ? (pct > 0 ? `🎭 ${pct}%` : "🎭 ARMED") : "🎭 Scene";
  }

  const pane = $("#liveSceneMasterPane");
  if (pane) pane.classList.toggle("hidden", !sceneMaster.drawerOpen);

  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();

  const armBtn = $("#btnSceneMasterArm");
  if (armBtn) {
    armBtn.textContent = armed ? "🔒 ARMED (Tahan DMX)" : "🎭 ARM SCENE";
    armBtn.setAttribute("aria-pressed", String(armed));
    armBtn.classList.toggle("btn-acc", armed);
    armBtn.classList.toggle("btn-cyan", !armed);
  }
  const commitBtn = $("#btnSceneMasterCommit");
  if (commitBtn) {
    commitBtn.disabled = !armed;
    commitBtn.textContent = sceneMaster.committing ? `🚀 Fading ${pct}%` : "🚀 COMMIT";
  }
  const cancelBtn = $("#btnSceneMasterCancel");
  if (cancelBtn) cancelBtn.disabled = !armed;

  const fadeSel = $("#sceneMasterFadeSel");
  if (fadeSel) fadeSel.value = cfg.fadeSec === null ? "busk" : String(cfg.fadeSec);

  const autoChk = $("#chkSceneMasterAutoCommit");
  if (autoChk) autoChk.checked = !!cfg.autoCommit;

  const track = $("#sceneMasterXfadeTrack");
  if (track) {
    track.classList.toggle("opacity-45", !armed);
    track.classList.toggle("pointer-events-none", !armed);
    if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(track, pct, 100);
  }
  const outEl = $("#sceneMasterXfadeOut");
  if (outEl) outEl.textContent = armed ? `${pct}%` : "OFF";

  const hint = $("#sceneMasterHint");
  if (hint) {
    hint.textContent = armed
      ? (pct > 0
        ? `Crossfade manual ${pct}% · Channel diskrit & Beam discharge snap aman di ${Math.round((cfg.snapAt || 0.5) * 100)}%`
        : "Panggung Art-Net tertahan · Rakit Cue/FX/Pixel di 3D lalu dorong Fader atau klik COMMIT")
      : "Tahan panggung Art-Net nyata sambil rakit tampilan baru di 3D (Blackout, Flash & Park tetap tembus).";
  }
}

function bindSceneMasterUIEvents() {
  const toggleBtn = $("#btnLiveSceneMasterToggle");
  if (toggleBtn) toggleBtn.onclick = () => toggleSceneMasterPane();

  const armBtn = $("#btnSceneMasterArm");
  if (armBtn) armBtn.onclick = () => { if (!sceneMaster.armed) armSceneMaster(); else showToast("Scene Master sudah ARMED. Dorong fader, COMMIT, atau Batal.", "info"); };

  const commitBtn = $("#btnSceneMasterCommit");
  if (commitBtn) commitBtn.onclick = () => commitSceneMaster();

  const cancelBtn = $("#btnSceneMasterCancel");
  if (cancelBtn) cancelBtn.onclick = () => cancelSceneMaster(false);

  const fadeSel = $("#sceneMasterFadeSel");
  if (fadeSel) {
    fadeSel.onchange = (e) => {
      if (!state.sceneMaster) state.sceneMaster = makeDefaultSceneMaster();
      state.sceneMaster.fadeSec = e.target.value === "busk" ? null : clamp(Number(e.target.value) || 0, 0, 15);
      persist();
      syncSceneMasterUI();
    };
  }

  const autoChk = $("#chkSceneMasterAutoCommit");
  if (autoChk) {
    autoChk.onchange = (e) => {
      if (!state.sceneMaster) state.sceneMaster = makeDefaultSceneMaster();
      state.sceneMaster.autoCommit = !!e.target.checked;
      persist();
    };
  }

  const track = $("#sceneMasterXfadeTrack");
  if (track && !_smXfadeSliderBound && typeof bindHorizontalFaderTrack === "function") {
    _smXfadeSliderBound = true;
    bindHorizontalFaderTrack(
      track,
      100,
      false,
      null,
      (v) => setSceneMasterXfade(v, false),
      () => {
        // bindHorizontalFaderTrack calls onEnd() with 0 args — read current sceneMaster.xfade!
        const cfg = (state && state.sceneMaster) ? state.sceneMaster : null;
        if (sceneMaster.armed && cfg && cfg.autoCommit && sceneMaster.xfade >= 0.995) {
          commitSceneMaster(0);
        }
      }
    );
  }
}

function initSceneMasterUI() {
  bindSceneMasterUIEvents();
  syncSceneMasterUI();
}
