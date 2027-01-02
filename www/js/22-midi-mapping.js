"use strict";
/* ============================================================================
   Zaskia3D — 22-midi-mapping.js: USB MIDI OTG Controller & One-Click Mapping Mode
   Classic non-module script (global scope, zero-allocation hot path, graceful WebView fallback)
   ============================================================================ */

const MIDI_MAX_ENTRIES = 128;

const midiRuntime = {
  supported: false,
  access: null,
  inputs: [],
  outputs: [],
  statusText: "Belum Terhubung",
  connectedName: "",
  mappingMode: false,
  learnTarget: null,      // { actionType, actionId, label, kind: "btn"|"fader", mode: "toggle"|"momentary", el }
  pendingConflict: null,  // { signal, target, conflictEntry, conflictLabel, conflictKind }
  lastSignalText: "",
  activeHeldEntries: new Set()
};

// Zero-allocation pre-allocated lookup tables & buffers (60fps safe, 0 GC!)
// 17 slots per channel dimension: 0..15 = explicit MIDI ch 1..16, 16 = omni (-1)
const _midiNoteIdx = new Int16Array(17 * 128);
const _midiCcIdx = new Int16Array(17 * 128);
const _midiPendingCcVal = new Int16Array(MIDI_MAX_ENTRIES);
const _midiPendingCcQueue = new Int16Array(MIDI_MAX_ENTRIES);
let _midiPendingCcCount = 0;
const _midiLastPhysNorm = new Float32Array(MIDI_MAX_ENTRIES);
const _midiLastAppliedNorm = new Float32Array(MIDI_MAX_ENTRIES);
const _midiPickupLatched = new Uint8Array(MIDI_MAX_ENTRIES);
const _midiLedLastSent = new Int16Array(MIDI_MAX_ENTRIES);
const _midiTxBuf = new Uint8Array(3);
let _midiLastLedTickMs = 0;
let _midiKbdMap = new Map(); // code -> entry index (rebuilt only on mapping change)
let _midiMapEventsBound = false;

function _resetMidiTypedTables() {
  _midiNoteIdx.fill(-1);
  _midiCcIdx.fill(-1);
  _midiPendingCcVal.fill(-1);
  _midiPendingCcCount = 0;
  _midiLastPhysNorm.fill(-1);
  _midiLastAppliedNorm.fill(-1);
  _midiPickupLatched.fill(0);
  _midiLedLastSent.fill(-1);
  _midiKbdMap.clear();
}
_resetMidiTypedTables();

function ensureMidiMapState() {
  if (typeof state === "undefined" || !state) return null;
  if (!state.midiMap || typeof state.midiMap !== "object") {
    state.midiMap = (typeof makeDefaultMidiMap === "function")
      ? makeDefaultMidiMap()
      : { enabled: true, softTakeover: false, ledFeedback: true, entries: [] };
  }
  if (!Array.isArray(state.midiMap.entries)) state.midiMap.entries = [];
  return state.midiMap;
}

function rebuildMidiLookupTables() {
  _resetMidiTypedTables();
  const mm = ensureMidiMapState();
  if (!mm) return;
  const list = mm.entries;
  const len = Math.min(MIDI_MAX_ENTRIES, list.length);
  for (let i = 0; i < len; i++) {
    const en = list[i];
    if (!en) continue;
    if (en.msgType === "note") {
      const chSlot = (en.channel >= 0 && en.channel <= 15) ? en.channel : 16;
      const num = clamp(Math.round(Number(en.num) || 0), 0, 127);
      _midiNoteIdx[chSlot * 128 + num] = i;
    } else if (en.msgType === "cc") {
      const chSlot = (en.channel >= 0 && en.channel <= 15) ? en.channel : 16;
      const num = clamp(Math.round(Number(en.num) || 0), 0, 127);
      _midiCcIdx[chSlot * 128 + num] = i;
    } else if (en.msgType === "kbd" && en.keyCode) {
      _midiKbdMap.set(en.keyCode, i);
    }
  }
}

function isOneClickMappingModeActive() {
  return !!midiRuntime.mappingMode;
}

function formatMidiEntryShortBadge(en) {
  if (!en) return "";
  if (en.msgType === "cc") {
    const chTag = (en.channel >= 0 && en.channel <= 15) ? `Ch${en.channel + 1}·` : "";
    return `${chTag}CC${en.num}`;
  }
  if (en.msgType === "note") {
    const chTag = (en.channel >= 0 && en.channel <= 15) ? `Ch${en.channel + 1}·` : "";
    return `${chTag}N${en.num}`;
  }
  if (en.msgType === "kbd") {
    return en.keyLabel || en.keyCode || "KEY";
  }
  return "";
}

// ============================================================================
// DIRECT ENGINE API DISPATCHER (0 DOM .click() SIMULATION!)
// ============================================================================

function _isContinuousMidiAction(actionType) {
  return actionType === "master_dim" ||
    actionType === "gm_dim" ||
    actionType === "gm_hue" ||
    actionType === "gm_sat" ||
    actionType === "gm_strobe" ||
    actionType === "cue_temp" ||
    actionType === "cue_speed" ||
    actionType === "cue_size" ||
    actionType === "cue_phase" ||
    actionType === "fx_size" ||
    actionType === "master_speed" ||
    actionType === "scene_xfade" ||
    actionType === "super_scrub";
}

function _buildWidgetTargetKeyForMidi(actionType, actionId) {
  if (actionType === "master_dim" || actionType === "fx_size" || actionType === "master_speed" || actionType === "scene_xfade") {
    return actionType;
  }
  return actionType + ":" + (actionId || "");
}

function readMidiEntryNorm(entry) {
  if (!entry) return 0;
  if (entry.actionType === "super_scrub") {
    return typeof getSuperSceneNormProgress === "function" ? clamp(getSuperSceneNormProgress(), 0, 1) : 0;
  }
  if (_isContinuousMidiAction(entry.actionType)) {
    const wKey = _buildWidgetTargetKeyForMidi(entry.actionType, entry.actionId);
    if (typeof readCustomWidgetFaderState === "function") {
      return clamp(readCustomWidgetFaderState(wKey).norm, 0, 1);
    }
    if (entry.actionType === "master_dim") return clamp((Number(masterDim) || 0) / 100, 0, 1);
    return 0;
  }
  return isMidiActionActive(entry) ? 1 : 0;
}

function isMidiActionActive(entry) {
  if (!entry) return false;
  const at = entry.actionType;
  const aid = entry.actionId || "";
  if (at === "blackout") return !!(typeof blackout !== "undefined" && blackout);
  if (at === "flash") return !!(typeof isFlashActive === "function" && isFlashActive(aid));
  if (at === "impact") return !!(typeof isLiveImpactActive === "function" && isLiveImpactActive(aid));
  if (at === "cue") return !!(typeof isCueBtnRunning === "function" && isCueBtnRunning(aid));
  if (at === "gm_mute") {
    const gm = typeof getGroupMasterEntry === "function" ? getGroupMasterEntry(aid) : null;
    return !!(gm && gm.mute);
  }
  if (at === "gm_blinder") {
    return !!(typeof groupBlinderActive !== "undefined" && groupBlinderActive && groupBlinderActive[aid]);
  }
  if (at === "macro") return !!(typeof isLiveMacroActive === "function" && isLiveMacroActive(aid));
  if (at === "scene_arm") return !!(typeof isSceneMasterArmed === "function" && isSceneMasterArmed());
  if (at === "scene_commit") return !!(typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.committing);
  if (at === "freeze") return !!(typeof fxFrozen !== "undefined" && fxFrozen);
  if (at === "super_play") return !!(typeof isSuperScenePlaying === "function" && isSuperScenePlaying());
  if (at === "super_stop") return false;
  if (at === "pin") return !!(typeof isCustomPinActive === "function" && isCustomPinActive(aid));
  return false;
}

function applyMidiContinuousNorm(entry, norm01, forceRelease = false) {
  if (!entry) return false;
  if (!forceRelease && typeof lockMode !== "undefined" && lockMode === "full") return false;
  const n = clamp(Number(norm01) || 0, 0, 1);
  if (entry.actionType === "super_scrub") {
    return typeof scrubSuperSceneNorm === "function" ? scrubSuperSceneNorm(n) : false;
  }
  const wKey = _buildWidgetTargetKeyForMidi(entry.actionType, entry.actionId);
  if (typeof applyCustomWidgetFaderValue === "function") {
    const ok = applyCustomWidgetFaderValue(wKey, n, { isEnd: false, forceRelease: !!forceRelease });
    if (ok && typeof syncCustomBoardActiveStates === "function" && typeof activeTab !== "undefined" && activeTab === "custom") {
      syncCustomBoardActiveStates();
    }
    return ok;
  }
  // Minimal direct fallback if 13-custom-board not ready
  if (entry.actionType === "master_dim") {
    masterDim = Math.round(n * 100);
    if (typeof syncMasterBarUI === "function") syncMasterBarUI();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  return false;
}

function executeMidiActionDown(entry) {
  if (!entry) return false;
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const at = entry.actionType;
  const aid = entry.actionId || "";
  const isMom = entry.mode === "momentary";

  if (_isContinuousMidiAction(at)) {
    return applyMidiContinuousNorm(entry, isMom ? 1 : (readMidiEntryNorm(entry) > 0.5 ? 0 : 1));
  }

  if (at === "blackout") {
    if (isMom) {
      blackout = true;
    } else {
      blackout = !blackout;
    }
    if (typeof syncMasterBarUI === "function") syncMasterBarUI();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "flash") {
    if (typeof flashState !== "undefined" && flashState && Object.prototype.hasOwnProperty.call(flashState, aid)) {
      flashState[aid] = isMom ? true : !flashState[aid];
      if (typeof syncFlashBadge === "function") syncFlashBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    return false;
  }
  if (at === "impact") {
    if (typeof liveImpact !== "undefined" && liveImpact && Object.prototype.hasOwnProperty.call(liveImpact, aid)) {
      liveImpact[aid] = isMom ? true : !liveImpact[aid];
      if (liveImpact[aid] && typeof liveImpactStartMs !== "undefined" && liveImpactStartMs) {
        liveImpactStartMs[aid] = (typeof activeNowMs !== "undefined" && activeNowMs) || performance.now();
      }
      if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    return false;
  }
  if (at === "cue") {
    const fnd = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(aid) : null;
    const nativeMode = (fnd && fnd.btn && typeof normalizeCuePressMode === "function") ? normalizeCuePressMode(fnd.btn.pressMode) : "toggle";
    const pMode = (entry.execMode && ["toggle", "flash", "timed_flash", "swop", "preload"].includes(entry.execMode)) ? entry.execMode : nativeMode;
    if (pMode === "preload") {
      if (isMom) {
        if (typeof startCueButton === "function") {
          const baseFilt = (typeof playbackAttrFilterBits === "number") ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
          startCueButton(aid, "button", 0, 0, null, { isFlash: true, isTimedFlash: false, playAttrBits: baseFilt & ~ATTR_BIT_DIM });
        }
      } else if (typeof toggleCueButton === "function") {
        toggleCueButton(aid, "preload");
      }
    } else if (isMom) {
      if (typeof startCueButton === "function") {
        if (pMode === "swop") startCueButton(aid, "button", 0, 0, null, { isSwop: true });
        else if (pMode === "timed_flash") startCueButton(aid, "button", 0, 0, null, { isFlash: true, isTimedFlash: true });
        else startCueButton(aid, "button", 0, 0, null, { isFlash: true, isTimedFlash: false });
      }
    } else {
      if (typeof toggleCueButton === "function") toggleCueButton(aid, entry.execMode || null);
    }
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "gm_mute") {
    if (isMom) {
      if (typeof setGroupMasterFx === "function") setGroupMasterFx(aid, { mute: true }, true);
    } else {
      if (typeof toggleGroupMute === "function") toggleGroupMute(aid);
    }
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "gm_blinder") {
    if (typeof setGroupBlinder === "function") {
      const next = isMom ? true : !(groupBlinderActive && groupBlinderActive[aid]);
      setGroupBlinder(aid, next);
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    return false;
  }
  if (at === "macro") {
    if (typeof runLiveMacro === "function") {
      runLiveMacro(aid);
      return true;
    }
    return false;
  }
  if (at === "scene_arm") {
    if (typeof toggleSceneMasterArm === "function") {
      toggleSceneMasterArm();
      return true;
    }
    return false;
  }
  if (at === "scene_commit") {
    if (typeof commitSceneMaster === "function") {
      commitSceneMaster();
      return true;
    }
    return false;
  }
  if (at === "freeze") {
    if (typeof toggleFxFreeze === "function") {
      toggleFxFreeze(isMom ? true : null);
      return true;
    }
    return false;
  }
  if (at === "super_play") {
    if (isMom) {
      return typeof playSuperScene === "function" ? playSuperScene(false) : false;
    }
    return typeof toggleSuperScenePlay === "function" ? toggleSuperScenePlay() : false;
  }
  if (at === "super_stop") {
    return typeof stopSuperScene === "function" ? stopSuperScene(true, false) : false;
  }
  if (at === "pin") {
    if (aid.startsWith("flash:")) {
      const fk = aid.slice(6);
      if (typeof flashState !== "undefined" && flashState && Object.prototype.hasOwnProperty.call(flashState, fk)) {
        flashState[fk] = isMom ? true : !flashState[fk];
        if (typeof syncFlashBadge === "function") syncFlashBadge();
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
        if (typeof flushArtNetNow === "function") flushArtNetNow();
        return true;
      }
    }
    if (aid.startsWith("impact:")) {
      const ik = aid.slice(7);
      if (typeof liveImpact !== "undefined" && liveImpact && Object.prototype.hasOwnProperty.call(liveImpact, ik)) {
        liveImpact[ik] = isMom ? true : !liveImpact[ik];
        if (liveImpact[ik] && typeof liveImpactStartMs !== "undefined" && liveImpactStartMs) {
          liveImpactStartMs[ik] = (typeof activeNowMs !== "undefined" && activeNowMs) || performance.now();
        }
        if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
        if (typeof flushArtNetNow === "function") flushArtNetNow();
        return true;
      }
    }
    if (typeof executeCustomPin === "function") {
      executeCustomPin(aid);
      if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
      return true;
    }
    return false;
  }
  return false;
}

function executeMidiActionUp(entry, forceRelease = false) {
  if (!entry || entry.mode !== "momentary") return false;
  if (!forceRelease && typeof lockMode !== "undefined" && lockMode === "full") return false;
  const at = entry.actionType;
  const aid = entry.actionId || "";

  if (_isContinuousMidiAction(at)) {
    return applyMidiContinuousNorm(entry, 0, !!forceRelease);
  }
  if (at === "blackout") {
    blackout = false;
    if (typeof syncMasterBarUI === "function") syncMasterBarUI();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "flash") {
    if (typeof flashState !== "undefined" && flashState && Object.prototype.hasOwnProperty.call(flashState, aid)) {
      flashState[aid] = false;
      if (typeof syncFlashBadge === "function") syncFlashBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    return false;
  }
  if (at === "impact") {
    if (typeof liveImpact !== "undefined" && liveImpact && Object.prototype.hasOwnProperty.call(liveImpact, aid)) {
      liveImpact[aid] = false;
      if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    return false;
  }
  if (at === "cue") {
    const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(aid) : null;
    if (sl && (sl.isFlash || sl.isSwop || sl.isTimedFlash) && typeof stopCueSlotByBtnId === "function") {
      stopCueSlotByBtnId(aid, !!sl.isTimedFlash, false);
    }
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "gm_mute") {
    if (typeof setGroupMasterFx === "function") setGroupMasterFx(aid, { mute: false }, true);
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "gm_blinder") {
    if (typeof setGroupBlinder === "function") setGroupBlinder(aid, false);
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }
  if (at === "freeze") {
    if (typeof toggleFxFreeze === "function") toggleFxFreeze(false);
    return true;
  }
  if (at === "super_play") {
    return typeof pauseSuperScene === "function" ? pauseSuperScene() : false;
  }
  if (at === "pin") {
    if (aid.startsWith("flash:")) {
      const fk = aid.slice(6);
      if (typeof flashState !== "undefined" && flashState && Object.prototype.hasOwnProperty.call(flashState, fk)) {
        flashState[fk] = false;
        if (typeof syncFlashBadge === "function") syncFlashBadge();
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
        if (typeof flushArtNetNow === "function") flushArtNetNow();
        return true;
      }
    }
    if (aid.startsWith("impact:")) {
      const ik = aid.slice(7);
      if (typeof liveImpact !== "undefined" && liveImpact && Object.prototype.hasOwnProperty.call(liveImpact, ik)) {
        liveImpact[ik] = false;
        if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
        if (typeof flushArtNetNow === "function") flushArtNetNow();
        return true;
      }
    }
  }
  return false;
}

function releaseAllHeldMidiActions() {
  if (!midiRuntime.activeHeldEntries.size) return;
  const mm = ensureMidiMapState();
  const held = Array.from(midiRuntime.activeHeldEntries);
  midiRuntime.activeHeldEntries.clear();
  if (!mm) return;
  for (let i = 0; i < held.length; i++) {
    const idx = held[i];
    if (idx >= 0 && idx < _midiLastPhysNorm.length) _midiLastPhysNorm[idx] = -1;
    const en = mm.entries[idx];
    if (en) executeMidiActionUp(en, true);
  }
}
// ============================================================================

function _lookupNoteEntryIdx(ch, noteNum) {
  const exact = _midiNoteIdx[(ch & 0x0F) * 128 + (noteNum & 0x7F)];
  if (exact >= 0) return exact;
  return _midiNoteIdx[16 * 128 + (noteNum & 0x7F)];
}

function _lookupCcEntryIdx(ch, ccNum) {
  const exact = _midiCcIdx[(ch & 0x0F) * 128 + (ccNum & 0x7F)];
  if (exact >= 0) return exact;
  return _midiCcIdx[16 * 128 + (ccNum & 0x7F)];
}

function handleMidiMessageBytes(status, data1, data2) {
  // Full Lock memblokir seluruh input MIDI fisik; Partial Lock tetap membolehkan busking!
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const mm = ensureMidiMapState();
  if (!mm || !mm.enabled) return false;

  const st = status & 0xFF;
  const cmd = st & 0xF0;
  const ch = st & 0x0F;
  const d1 = data1 & 0x7F;
  const d2 = data2 & 0x7F;

  // One-Click Mapping Mode Learn Capture (hanya saat lockMode === "off")
  if (midiRuntime.mappingMode && midiRuntime.learnTarget) {
    if (typeof lockMode !== "undefined" && lockMode !== "off") return false;
    if (cmd === 0x90 && d2 > 0) {
      captureMidiLearnSignal({ msgType: "note", channel: ch, num: d1 });
      return true;
    }
    if (cmd === 0xB0) {
      captureMidiLearnSignal({ msgType: "cc", channel: ch, num: d1 });
      return true;
    }
    return false;
  }

  // Note On (vel > 0)
  if (cmd === 0x90 && d2 > 0) {
    const idx = _lookupNoteEntryIdx(ch, d1);
    if (idx < 0) return false;
    const en = mm.entries[idx];
    if (!en) return false;
    if (en.mode === "momentary") midiRuntime.activeHeldEntries.add(idx);
    return executeMidiActionDown(en);
  }

  // Note Off (0x80 or 0x90 vel === 0)
  if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
    const idx = _lookupNoteEntryIdx(ch, d1);
    if (idx < 0) return false;
    const en = mm.entries[idx];
    if (!en) return false;
    midiRuntime.activeHeldEntries.delete(idx);
    return executeMidiActionUp(en);
  }

  // Control Change (0xB0) -> Coalesce per frame (0 allocations!)
  if (cmd === 0xB0) {
    const idx = _lookupCcEntryIdx(ch, d1);
    if (idx < 0) return false;
    if (_midiPendingCcVal[idx] < 0 && _midiPendingCcCount < MIDI_MAX_ENTRIES) {
      _midiPendingCcQueue[_midiPendingCcCount++] = idx;
    }
    _midiPendingCcVal[idx] = d2;
    return true;
  }
  return false;
}

function flushPendingMidiCc() {
  if (_midiPendingCcCount <= 0) return 0;
  if (typeof lockMode !== "undefined" && lockMode === "full") {
    for (let q = 0; q < _midiPendingCcCount; q++) {
      _midiPendingCcVal[_midiPendingCcQueue[q]] = -1;
    }
    _midiPendingCcCount = 0;
    return 0;
  }
  const mm = ensureMidiMapState();
  if (!mm || !mm.enabled) {
    for (let q = 0; q < _midiPendingCcCount; q++) {
      _midiPendingCcVal[_midiPendingCcQueue[q]] = -1;
    }
    _midiPendingCcCount = 0;
    return 0;
  }

  const usePickup = !!mm.softTakeover;
  let processed = 0;
  const count = _midiPendingCcCount;
  _midiPendingCcCount = 0;

  for (let q = 0; q < count; q++) {
    const idx = _midiPendingCcQueue[q];
    const rawVal = _midiPendingCcVal[idx];
    _midiPendingCcVal[idx] = -1;
    if (rawVal < 0) continue;
    const en = mm.entries[idx];
    if (!en) continue;

    if (!_isContinuousMidiAction(en.actionType)) {
      const nextHigh = rawVal >= 64;
      const prevHigh = _midiLastPhysNorm[idx] >= 0.5;
      _midiLastPhysNorm[idx] = nextHigh ? 1 : 0;
      if (nextHigh && !prevHigh) {
        if (en.mode === "momentary") midiRuntime.activeHeldEntries.add(idx);
        executeMidiActionDown(en);
      } else if (!nextHigh && prevHigh) {
        midiRuntime.activeHeldEntries.delete(idx);
        executeMidiActionUp(en);
      }
      processed++;
      continue;
    }

    const nextNorm = rawVal / 127;
    if (usePickup) {
      const curNorm = readMidiEntryNorm(en);
      const prevApplied = _midiLastAppliedNorm[idx];
      if (_midiPickupLatched[idx] && prevApplied >= 0 && Math.abs(curNorm - prevApplied) > 0.08) {
        _midiPickupLatched[idx] = 0;
      }
      if (!_midiPickupLatched[idx]) {
        const prevPhys = _midiLastPhysNorm[idx];
        const closeEnough = Math.abs(nextNorm - curNorm) <= 0.045;
        const crossed = prevPhys >= 0 && (
          (prevPhys < curNorm && nextNorm >= curNorm) ||
          (prevPhys > curNorm && nextNorm <= curNorm)
        );
        _midiLastPhysNorm[idx] = nextNorm;
        if (!closeEnough && !crossed) {
          continue; // Soft-takeover menahan lompatan kasar sampai fader fisik bertemu nilai aktif!
        }
        _midiPickupLatched[idx] = 1;
      } else {
        _midiLastPhysNorm[idx] = nextNorm;
      }
    } else {
      _midiLastPhysNorm[idx] = nextNorm;
      _midiPickupLatched[idx] = 1;
    }

    applyMidiContinuousNorm(en, nextNorm);
    _midiLastAppliedNorm[idx] = nextNorm;
    processed++;
  }
  return processed;
}

// ============================================================================
// ZERO-ALLOCATION THROTTLED MIDI OUT LED FEEDBACK (DELTA-ONLY)
// ============================================================================

function tickMidiLedFeedback(nowMs = 0, force = false) {
  const mm = ensureMidiMapState();
  if (!mm || !mm.enabled || !mm.ledFeedback) return 0;
  const outs = midiRuntime.outputs;
  if (!outs || !outs.length) return 0;
  if (!force && (nowMs - _midiLastLedTickMs) < 66) return 0;
  _midiLastLedTickMs = nowMs;

  const list = mm.entries;
  const len = Math.min(MIDI_MAX_ENTRIES, list.length);
  let sentCount = 0;

  for (let i = 0; i < len; i++) {
    const en = list[i];
    if (!en || (en.msgType !== "note" && en.msgType !== "cc")) continue;
    let outVal = 0;
    if (_isContinuousMidiAction(en.actionType)) {
      outVal = clamp(Math.round(readMidiEntryNorm(en) * 127), 0, 127);
    } else {
      outVal = isMidiActionActive(en) ? 127 : 0;
    }
    if (!force && _midiLedLastSent[i] === outVal) continue;
    _midiLedLastSent[i] = outVal;

    const ch = (en.channel >= 0 && en.channel <= 15) ? en.channel : 0;
    _midiTxBuf[0] = (en.msgType === "cc" ? 0xB0 : 0x90) | ch;
    _midiTxBuf[1] = en.num & 0x7F;
    _midiTxBuf[2] = outVal & 0x7F;

    for (let o = 0; o < outs.length; o++) {
      const port = outs[o];
      if (port && typeof port.send === "function") {
        try { port.send(_midiTxBuf); sentCount++; } catch (_) {}
      }
    }
  }
  return sentCount;
}

function tickMidiEngine(nowMs = 0) {
  flushPendingMidiCc();
  tickMidiLedFeedback(nowMs, false);
}

// ============================================================================
// WEB MIDI API DISCOVERY, HOT-PLUG & GRACEFUL WEBVIEW FALLBACK
// ============================================================================

function _onMidiPortMessage(ev) {
  const data = ev && ev.data;
  if (!data || data.length < 2) return;
  handleMidiMessageBytes(data[0], data[1], data.length >= 3 ? data[2] : 0);
}

function _refreshMidiPortsFromAccess() {
  const acc = midiRuntime.access;
  midiRuntime.inputs = [];
  midiRuntime.outputs = [];
  if (!acc) {
    midiRuntime.connectedName = "";
    midiRuntime.statusText = midiRuntime.supported ? "Belum Terhubung" : "MIDI Tidak Tersedia";
    syncMidiStatusUI();
    return;
  }

  const addIn = (port) => {
    if (!port) return;
    if (port.state && port.state !== "connected") {
      try { port.onmidimessage = null; } catch (_) {}
      return;
    }
    port.onmidimessage = _onMidiPortMessage;
    midiRuntime.inputs.push(port);
  };
  const addOut = (port) => {
    if (!port) return;
    if (port.state && port.state !== "connected") return;
    midiRuntime.outputs.push(port);
  };

  if (acc.inputs && typeof acc.inputs.forEach === "function") acc.inputs.forEach(addIn);
  if (acc.outputs && typeof acc.outputs.forEach === "function") acc.outputs.forEach(addOut);

  const firstIn = midiRuntime.inputs[0];
  const firstOut = midiRuntime.outputs[0];
  const devName = (firstIn && firstIn.name) || (firstOut && firstOut.name) || "";
  midiRuntime.connectedName = devName;
  if (midiRuntime.inputs.length > 0 || midiRuntime.outputs.length > 0) {
    midiRuntime.statusText = devName
      ? `${devName.slice(0, 20)} (${midiRuntime.inputs.length}in/${midiRuntime.outputs.length}out)`
      : `USB MIDI (${midiRuntime.inputs.length}in/${midiRuntime.outputs.length}out)`;
    _midiLedLastSent.fill(-1);
    tickMidiLedFeedback(performance.now ? performance.now() : 0, true);
  } else {
    midiRuntime.statusText = "Siap · Colok USB MIDI OTG";
  }
  syncMidiStatusUI();
}

function syncMidiStatusUI() {
  const mm = ensureMidiMapState();
  const pill = $("#customMidiStatusPill");
  if (pill) {
    const isConn = midiRuntime.inputs.length > 0 || midiRuntime.outputs.length > 0;
    pill.classList.toggle("is-ok", isConn);
    pill.classList.toggle("is-bad", !midiRuntime.supported);
    if (!midiRuntime.supported) {
      pill.textContent = "⚪ MIDI Tidak Tersedia (Keyboard Map Aktif)";
    } else if (isConn) {
      pill.textContent = `🟢 ${midiRuntime.statusText}`;
    } else {
      pill.textContent = `🟡 ${midiRuntime.statusText}`;
    }
  }
  const chkPu = $("#chkMidiSoftTakeover");
  if (chkPu && mm) chkPu.checked = !!mm.softTakeover;
  const chkLed = $("#chkMidiLedFb");
  if (chkLed && mm) chkLed.checked = !!mm.ledFeedback;
  const btnMap = $("#btnCustomMidiMapMode");
  if (btnMap) {
    btnMap.setAttribute("aria-pressed", String(!!midiRuntime.mappingMode));
    btnMap.classList.toggle("btn-acc", !!midiRuntime.mappingMode);
    btnMap.textContent = midiRuntime.mappingMode ? "✓ Selesai Map" : "🎹 Map";
  }
}

async function initMidiEngine(isManualRescan = false) {
  ensureMidiMapState();
  rebuildMidiLookupTables();
  _bindMidiUiAndMappingEvents();

  if (typeof navigator === "undefined" || typeof navigator.requestMIDIAccess !== "function") {
    midiRuntime.supported = false;
    midiRuntime.access = null;
    midiRuntime.inputs = [];
    midiRuntime.outputs = [];
    midiRuntime.statusText = "MIDI Tidak Tersedia";
    syncMidiStatusUI();
    if (isManualRescan && typeof showToast === "function") {
      showToast("WebView ini belum mendukung Web MIDI USB — Mode Mapping tetap aktif untuk Keyboard fisik.", "info");
    }
    return false;
  }

  try {
    midiRuntime.supported = true;
    const access = await navigator.requestMIDIAccess({ sysex: false });
    midiRuntime.access = access;
    if (access) {
      access.onstatechange = () => {
        const prevCnt = midiRuntime.inputs.length;
        _refreshMidiPortsFromAccess();
        const nextCnt = midiRuntime.inputs.length;
        if (nextCnt > prevCnt && typeof showToast === "function") {
          showToast(`🎹 USB MIDI terhubung: ${midiRuntime.connectedName || "Controller"}`, "ok");
        } else if (nextCnt < prevCnt) {
          releaseAllHeldMidiActions();
          if (typeof showToast === "function") showToast("🎹 USB MIDI dicabut.", "warn");
        }
      };
    }
    _refreshMidiPortsFromAccess();
    if (isManualRescan && typeof showToast === "function") {
      showToast(midiRuntime.inputs.length ? `🎹 MIDI terhubung: ${midiRuntime.statusText}` : "🎹 Web MIDI siap — colok controller USB OTG.", "ok");
    }
    return true;
  } catch (err) {
    midiRuntime.supported = false;
    midiRuntime.access = null;
    midiRuntime.inputs = [];
    midiRuntime.outputs = [];
    midiRuntime.statusText = "MIDI Tidak Tersedia";
    syncMidiStatusUI();
    return false;
  }
}

// ============================================================================
// ONE-CLICK MAPPING MODE (TERPADU MIDI OTG + KEYBOARD FISIK · DETEKSI BENTROK)
// ============================================================================

function findMidiMappingEntryForTarget(actionType, actionId) {
  const mm = ensureMidiMapState();
  if (!mm) return null;
  const aid = String(actionId || "");
  return mm.entries.find((en) => en && en.actionType === actionType && String(en.actionId || "") === aid) || null;
}

const _MIDI_MAPPABLE_SELECTOR = [
  "[data-midi-target]",
  "#customBoardGrid .custom-tile",
  ".cue-pad-card[data-cuebtn-id]",
  ".cue-temp-card[data-cuebtn-id]",
  ".flash-btn[data-flash]",
  ".impact-btn[data-impact]",
  ".cam-preset[data-cam]",
  "#btnBlackout",
  "#masterDim",
  "#btnSceneMasterArm",
  "#btnSceneMasterCommit",
  "#sceneMasterXfadeTrack",
  "#subDimTrack_beam", "#subDimTrack_par", "#subDimTrack_strobe",
  "#subMuteBtn_beam", "#subMuteBtn_par", "#subMuteBtn_strobe",
  "#subBlindBtn_beam", "#subBlindBtn_par", "#subBlindBtn_strobe",
  "#masterSpeedTrack_live", "#masterSpeedTrack_custom",
  "#masterFxSizeTrack_live", "#masterFxSizeTrack_custom",
  "#btnMasterFreeze_live", "#btnMasterFreeze_custom"
].join(", ");

function resolveMidiTargetFromElement(rawEl) {
  if (!rawEl || !rawEl.closest) return null;
  const el = rawEl.closest(_MIDI_MAPPABLE_SELECTOR);
  if (!el) return null;
  if (el.closest("#midiMapOverlayBar")) return null;

  // 1. Explicit data-midi-target
  const dt = el.dataset && el.dataset.midiTarget;
  if (dt) {
    if (dt === "master_dim" || dt === "fx_size" || dt === "master_speed" || dt === "scene_xfade" || dt === "super_scrub") {
      return { actionType: dt, actionId: "", label: el.dataset.midiLabel || dt, kind: "fader", mode: "toggle", el };
    }
    const colon = dt.indexOf(":");
    if (colon > 0) {
      const at = dt.slice(0, colon);
      const aid = dt.slice(colon + 1);
      const isFader = _isContinuousMidiAction(at);
      const isMom = (at === "flash" || at === "impact" || at === "gm_blinder");
      return { actionType: at, actionId: aid, label: el.dataset.midiLabel || (el.textContent || "").trim().slice(0, 28) || dt, kind: isFader ? "fader" : "btn", mode: isMom ? "momentary" : "toggle", el };
    }
    return { actionType: dt, actionId: "", label: el.dataset.midiLabel || (el.textContent || "").trim().slice(0, 28) || dt, kind: "btn", mode: "toggle", el };
  }

  // 2. Well-known global & Live Tab IDs
  const id = el.id || "";
  if (id === "btnBlackout") return { actionType: "blackout", actionId: "", label: "Blackout", kind: "btn", mode: "toggle", el };
  if (id === "masterDim") return { actionType: "master_dim", actionId: "", label: "Master Dimmer", kind: "fader", mode: "toggle", el };
  if (id === "btnSceneMasterArm") return { actionType: "scene_arm", actionId: "", label: "Scene Master Arm", kind: "btn", mode: "toggle", el };
  if (id === "btnSceneMasterCommit") return { actionType: "scene_commit", actionId: "", label: "Scene Master Commit", kind: "btn", mode: "toggle", el };
  if (id === "sceneMasterXfadeTrack") return { actionType: "scene_xfade", actionId: "", label: "Scene Master Xfade", kind: "fader", mode: "toggle", el };
  if (id === "masterSpeedTrack_live" || id === "masterSpeedTrack_custom") return { actionType: "master_speed", actionId: "", label: "Master Speed", kind: "fader", mode: "toggle", el };
  if (id === "masterFxSizeTrack_live" || id === "masterFxSizeTrack_custom") return { actionType: "fx_size", actionId: "", label: "Master FX Size", kind: "fader", mode: "toggle", el };
  if (id === "btnMasterFreeze_live" || id === "btnMasterFreeze_custom") return { actionType: "freeze", actionId: "", label: "FX Freeze", kind: "btn", mode: "toggle", el };
  if (id.startsWith("subDimTrack_")) { const g = id.slice(12); return { actionType: "gm_dim", actionId: g, label: `${g.toUpperCase()} Dimmer`, kind: "fader", mode: "toggle", el }; }
  if (id.startsWith("subMuteBtn_"))  { const g = id.slice(11); return { actionType: "gm_mute", actionId: g, label: `${g.toUpperCase()} Mute`, kind: "btn", mode: "toggle", el }; }
  if (id.startsWith("subBlindBtn_")) { const g = id.slice(12); return { actionType: "gm_blinder", actionId: g, label: `${g.toUpperCase()} Blinder`, kind: "btn", mode: "momentary", el }; }

  // 2b. Live Flash & Momentary Impact buttons
  if (el.classList.contains("flash-btn") && el.dataset.flash) {
    const fk = el.dataset.flash;
    return { actionType: "flash", actionId: fk, label: (el.textContent || "").trim().slice(0, 28) || ("Flash " + fk), kind: "btn", mode: "momentary", el };
  }
  if (el.classList.contains("impact-btn") && el.dataset.impact) {
    const ik = el.dataset.impact;
    return { actionType: "impact", actionId: ik, label: (el.textContent || "").trim().slice(0, 28) || ("Impact " + ik), kind: "btn", mode: "momentary", el };
  }
  if (el.classList.contains("cam-preset") && el.dataset.cam) {
    const ck = el.dataset.cam;
    return { actionType: "pin", actionId: "cam:" + ck, label: "Kamera " + ((el.textContent || ck).trim().slice(0, 18)), kind: "btn", mode: "toggle", el };
  }

  // 3. Custom Board Tile (Button, Temp Fader, or Fader Widget)
  if (el.classList.contains("custom-tile")) {
    const pk = el.dataset.pinKey || "";
    const lbl = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28) || "Custom Tile";
    if (el.classList.contains("is-temp-tile") && el.dataset.tempBtn) {
      return { actionType: "cue_temp", actionId: el.dataset.tempBtn, label: lbl, kind: "fader", mode: "toggle", el };
    }
    if (pk.startsWith("cuebtn:")) {
      const cid = pk.slice(7);
      const fnd = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(cid) : null;
      let tileExecMode = "";
      if (el.dataset.itemId && typeof state !== "undefined" && state && Array.isArray(state.customPages)) {
        for (let pi = 0; pi < state.customPages.length && !tileExecMode; pi++) {
          const items = (state.customPages[pi] && Array.isArray(state.customPages[pi].items)) ? state.customPages[pi].items : [];
          const hit = items.find((it) => it && it.id === el.dataset.itemId);
          if (hit && hit.execMode && ["toggle", "flash", "timed_flash", "swop", "preload"].includes(hit.execMode)) {
            tileExecMode = hit.execMode;
          }
        }
      }
      const effMode = tileExecMode || ((fnd && fnd.btn && typeof normalizeCuePressMode === "function") ? normalizeCuePressMode(fnd.btn.pressMode) : "toggle");
      const isMomCue = el.classList.contains("is-swop-pad") || el.classList.contains("is-flash-pad") || el.classList.contains("is-timed-flash-pad") ||
        ["swop", "flash", "timed_flash"].includes(effMode);
      return { actionType: "cue", actionId: cid, label: lbl, kind: "btn", mode: isMomCue ? "momentary" : "toggle", execMode: tileExecMode, el };
    }
    if (pk.startsWith("macro:")) {
      return { actionType: "macro", actionId: pk.slice(6), label: lbl, kind: "btn", mode: "toggle", el };
    }
    if (pk.startsWith("flash:")) {
      return { actionType: "flash", actionId: pk.slice(6), label: lbl, kind: "btn", mode: "momentary", el };
    }
    if (pk.startsWith("impact:")) {
      return { actionType: "impact", actionId: pk.slice(7), label: lbl, kind: "btn", mode: "momentary", el };
    }
    if (pk && !pk.startsWith("widget:")) {
      return { actionType: "pin", actionId: pk, label: lbl, kind: "btn", mode: "toggle", el };
    }
  }

  // 4. Cue Pad & Cue Temp Cards in Tab Cue (data-cuebtn-id)
  if (el.classList.contains("cue-pad-card") && el.dataset.cuebtnId) {
    const fnd = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(el.dataset.cuebtnId) : null;
    const lbl = (fnd && fnd.btn && fnd.btn.name) || (el.textContent || "").trim().slice(0, 28) || "Cue";
    const pMode = (fnd && fnd.btn && typeof normalizeCuePressMode === "function") ? normalizeCuePressMode(fnd.btn.pressMode) : "toggle";
    const isMomCue = (pMode === "swop" || pMode === "flash" || pMode === "timed_flash");
    return { actionType: "cue", actionId: el.dataset.cuebtnId, label: lbl, kind: "btn", mode: isMomCue ? "momentary" : "toggle", el };
  }
  if (el.classList.contains("cue-temp-card") && el.dataset.cuebtnId) {
    const fnd = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(el.dataset.cuebtnId) : null;
    const lbl = ((fnd && fnd.btn && fnd.btn.name) || "Cue") + " Temp";
    return { actionType: "cue_temp", actionId: el.dataset.cuebtnId, label: lbl.slice(0, 28), kind: "fader", mode: "toggle", el };
  }

  return null;
}

function findMidiMappingConflict(signal, target) {
  const mm = ensureMidiMapState();
  if (!mm || !signal) return null;
  const tType = target ? target.actionType : "";
  const tId = target ? String(target.actionId || "") : "";

  for (let i = 0; i < mm.entries.length; i++) {
    const en = mm.entries[i];
    if (!en) continue;
    const isSameTarget = (en.actionType === tType && String(en.actionId || "") === tId);
    if (isSameTarget) continue;

    if (signal.msgType === "kbd" && en.msgType === "kbd" && en.keyCode === signal.keyCode) {
      return { kind: "midi_entry", entry: en, label: en.label || `${en.actionType}:${en.actionId}` };
    }
    if (signal.msgType !== "kbd" && en.msgType === signal.msgType && en.num === signal.num) {
      const chOverlap = (en.channel === -1 || signal.channel === -1 || en.channel === signal.channel);
      if (chOverlap) {
        return { kind: "midi_entry", entry: en, label: en.label || `${en.actionType}:${en.actionId}` };
      }
    }
  }

  // Cek bentrok dengan Keyboard Custom Board (state.customPages) & Wake Key bila signal berupa tombol Keyboard
  if (signal.msgType === "kbd" && signal.keyCode && typeof state !== "undefined" && state) {
    if (state.customKbd && state.customKbd.wakeKeyCode === signal.keyCode) {
      return { kind: "wake_key", entry: null, label: "Wake Key Keyboard" };
    }
    const pages = Array.isArray(state.customPages) ? state.customPages : [];
    for (let p = 0; p < pages.length; p++) {
      const items = (pages[p] && Array.isArray(pages[p].items)) ? pages[p].items : [];
      for (let k = 0; k < items.length; k++) {
        const it = items[k];
        if (it && it.hotkeyCode === signal.keyCode) {
          return { kind: "custom_item", entry: it, pageName: pages[p].name, label: `${it.label || "Tombol"} (${pages[p].name})` };
        }
      }
    }
  }
  return null;
}

function commitMidiMapping(signal, target, takeoverConflict = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Mapping MIDI/Keyboard")) return null;
  const mm = ensureMidiMapState();
  if (!mm || !signal || !target) return null;

  if (typeof pushUndo === "function") pushUndo();

  // Lepas konflik jika Ambil Alih dipilih
  if (takeoverConflict) {
    if (takeoverConflict.kind === "midi_entry" && takeoverConflict.entry) {
      const cIdx = mm.entries.indexOf(takeoverConflict.entry);
      if (cIdx >= 0) mm.entries.splice(cIdx, 1);
    } else if (takeoverConflict.kind === "custom_item" && takeoverConflict.entry) {
      takeoverConflict.entry.hotkeyCode = "";
      takeoverConflict.entry.hotkeyLabel = "";
    } else if (takeoverConflict.kind === "wake_key" && state.customKbd) {
      state.customKbd.wakeKeyCode = "";
      state.customKbd.wakeKeyLabel = "";
    }
  }

  // Hapus mapping lama untuk target yang sama (1 kontrol -> 1 binding per kategori sinyal, atau ganti total)
  const existingIdx = mm.entries.findIndex((en) =>
    en && en.actionType === target.actionType && String(en.actionId || "") === String(target.actionId || "")
  );
  const newEntry = {
    id: "mm_" + Date.now() + "_" + Math.floor(Math.random() * 999),
    msgType: signal.msgType,
    channel: signal.msgType === "kbd" ? -1 : clamp(Number(signal.channel ?? -1), -1, 15),
    num: signal.msgType === "kbd" ? 0 : clamp(Math.round(Number(signal.num) || 0), 0, 127),
    keyCode: signal.msgType === "kbd" ? String(signal.keyCode || "").slice(0, 32) : "",
    keyLabel: signal.msgType === "kbd" ? String(signal.keyLabel || "").slice(0, 12) : "",
    actionType: target.actionType,
    actionId: String(target.actionId || "").slice(0, 80),
    mode: target.mode === "momentary" ? "momentary" : "toggle",
    execMode: (target.execMode && ["toggle", "flash", "timed_flash", "swop", "preload"].includes(target.execMode)) ? target.execMode : "",
    label: String(target.label || target.actionType).slice(0, 36)
  };
  if (existingIdx >= 0) {
    mm.entries[existingIdx] = newEntry;
  } else {
    if (mm.entries.length >= MIDI_MAX_ENTRIES) mm.entries.shift();
    mm.entries.push(newEntry);
  }

  midiRuntime.pendingConflict = null;
  midiRuntime.lastSignalText = formatMidiEntryShortBadge(newEntry);
  rebuildMidiLookupTables();
  refreshMidiMapBadges();
  syncMidiMapOverlayBarUI();
  if (typeof renderCustomBoard === "function" && takeoverConflict && takeoverConflict.kind === "custom_item") {
    renderCustomBoard();
  }
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") {
    showToast(`🎹 Terikat: [${formatMidiEntryShortBadge(newEntry)}] → ${newEntry.label}`, "ok");
  }
  return newEntry;
}

function captureMidiLearnSignal(signal) {
  if (!midiRuntime.mappingMode || !midiRuntime.learnTarget) return { ok: false, reason: "no_target" };
  if (typeof lockMode !== "undefined" && lockMode !== "off") return { ok: false, reason: "locked" };

  const target = midiRuntime.learnTarget;
  const conflict = findMidiMappingConflict(signal, target);
  if (conflict) {
    midiRuntime.pendingConflict = {
      signal,
      target,
      conflict
    };
    syncMidiMapOverlayBarUI();
    return { ok: false, reason: "conflict", conflict };
  }
  const entry = commitMidiMapping(signal, target, null);
  return { ok: !!entry, entry };
}

function confirmMidiConflictTakeover() {
  const pc = midiRuntime.pendingConflict;
  if (!pc) return null;
  return commitMidiMapping(pc.signal, pc.target, pc.conflict);
}

function clearCurrentMidiLearnTarget() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Mapping")) return false;
  const mm = ensureMidiMapState();
  const target = midiRuntime.learnTarget;
  if (!mm || !target) return false;
  const idx = mm.entries.findIndex((en) =>
    en && en.actionType === target.actionType && String(en.actionId || "") === String(target.actionId || "")
  );
  if (idx < 0) return false;
  if (typeof pushUndo === "function") pushUndo();
  mm.entries.splice(idx, 1);
  midiRuntime.pendingConflict = null;
  rebuildMidiLookupTables();
  refreshMidiMapBadges();
  syncMidiMapOverlayBarUI();
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`🗑 Mapping "${target.label}" dihapus.`, "info");
  return true;
}

function selectMidiLearnTarget(targetObj) {
  if (!midiRuntime.mappingMode) return false;
  if (typeof lockMode !== "undefined" && lockMode !== "off") return false;
  if (midiRuntime.learnTarget && midiRuntime.learnTarget.el && midiRuntime.learnTarget.el.classList) {
    midiRuntime.learnTarget.el.classList.remove("is-midi-learning");
  }
  midiRuntime.learnTarget = targetObj || null;
  midiRuntime.pendingConflict = null;
  if (targetObj && targetObj.el && targetObj.el.classList) {
    targetObj.el.classList.add("is-midi-learning");
  }
  syncMidiMapOverlayBarUI();
  return true;
}

function refreshMidiMapBadges() {
  if (typeof document === "undefined" || !document.querySelectorAll) return;
  const mm = ensureMidiMapState();
  const active = !!midiRuntime.mappingMode;
  const targets = document.querySelectorAll(_MIDI_MAPPABLE_SELECTOR);
  targets.forEach((el) => {
    if (!active) {
      el.removeAttribute("data-midi-badge");
      el.classList.remove("is-midi-mappable", "is-midi-mapped", "is-midi-learning");
      return;
    }
    const info = resolveMidiTargetFromElement(el);
    if (!info) return;
    el.classList.add("is-midi-mappable");
    const found = mm ? findMidiMappingEntryForTarget(info.actionType, info.actionId) : null;
    if (found) {
      el.classList.add("is-midi-mapped");
      el.setAttribute("data-midi-badge", formatMidiEntryShortBadge(found));
    } else {
      el.classList.remove("is-midi-mapped");
      el.removeAttribute("data-midi-badge");
    }
  });
}

function syncMidiMapOverlayBarUI() {
  const bar = $("#midiMapOverlayBar");
  if (!bar) return;
  bar.classList.toggle("hidden", !midiRuntime.mappingMode);
  if (!midiRuntime.mappingMode) return;

  const txtEl = $("#midiMapOverlayTxt");
  const curEl = $("#midiMapOverlayBadge");
  const delBtn = $("#btnMidiMapClearTarget");
  const confBox = $("#midiMapConflictRow");
  const confMsg = $("#midiMapConflictMsg");
  const modeBtn = $("#btnMidiMapToggleMode");
  const tgt = midiRuntime.learnTarget;

  if (!tgt) {
    if (txtEl) txtEl.textContent = "🎹 MAP MODE: Ketuk kontrol mana saja (Tile, Cue, Group Master, Master Dimmer, Blackout)...";
    if (curEl) { curEl.textContent = ""; curEl.classList.add("hidden"); }
    if (delBtn) delBtn.classList.add("hidden");
    if (modeBtn) modeBtn.classList.add("hidden");
    if (confBox) confBox.classList.add("hidden");
    return;
  }

  const existing = findMidiMappingEntryForTarget(tgt.actionType, tgt.actionId);
  if (txtEl) {
    txtEl.textContent = `🎯 Target: ${tgt.label} — Tekan Pad / Geser Fader MIDI atau tekan tombol Keyboard...`;
  }
  if (curEl) {
    if (existing) {
      curEl.textContent = formatMidiEntryShortBadge(existing);
      curEl.classList.remove("hidden");
    } else {
      curEl.classList.add("hidden");
    }
  }
  if (delBtn) delBtn.classList.toggle("hidden", !existing);
  if (modeBtn) {
    const showMode = tgt.kind === "btn";
    modeBtn.classList.toggle("hidden", !showMode);
    if (showMode) {
      const m = existing ? existing.mode : tgt.mode;
      modeBtn.textContent = m === "momentary" ? "Mode: Tahan" : "Mode: Toggle";
    }
  }
  if (confBox) {
    const pc = midiRuntime.pendingConflict;
    confBox.classList.toggle("hidden", !pc);
    if (pc && confMsg) {
      const sigTxt = formatMidiEntryShortBadge(pc.signal);
      confMsg.textContent = `⚠ [${sigTxt}] sudah dipakai oleh "${pc.conflict.label}".`;
    }
  }
}

function setOneClickMappingMode(on, silent = false) {
  const want = !!on;
  if (want && typeof guardLiveLocked === "function" && guardLiveLocked("Mode Mapping MIDI/Keyboard")) {
    return false;
  }
  midiRuntime.mappingMode = want;
  if (!want) {
    if (midiRuntime.learnTarget && midiRuntime.learnTarget.el && midiRuntime.learnTarget.el.classList) {
      midiRuntime.learnTarget.el.classList.remove("is-midi-learning");
    }
    midiRuntime.learnTarget = null;
    midiRuntime.pendingConflict = null;
  } else {
    if (typeof setCustomPickMode === "function" && typeof customPickMode !== "undefined" && customPickMode) {
      setCustomPickMode(false);
    }
    if (typeof customEditMode !== "undefined" && customEditMode) {
      customEditMode = false;
      if (typeof renderCustomBoard === "function") renderCustomBoard();
    }
  }

  if (typeof document !== "undefined" && document.body) {
    document.body.classList.toggle("is-map-mode", want);
  }
  refreshMidiMapBadges();
  syncMidiMapOverlayBarUI();
  syncMidiStatusUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (!silent && typeof showToast === "function") {
    showToast(want ? "🎹 One-Click Mapping Mode AKTIF — Ketuk kontrol lalu tekan MIDI/Keyboard." : "🎹 One-Click Mapping Mode selesai.", want ? "ok" : "info");
  }
  return true;
}

// ============================================================================
// KEYBOARD BRIDGE FOR ONE-CLICK MAPPING MODE & GLOBAL MAPPED SHORTCUTS
// ============================================================================

function handleMidiMapModeKeyDown(e) {
  if (!midiRuntime.mappingMode) return false;
  if (typeof lockMode !== "undefined" && lockMode !== "off") {
    setOneClickMappingMode(false, true);
    return false;
  }
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    setOneClickMappingMode(false, false);
    return true;
  }
  if (!midiRuntime.learnTarget) return false;
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return true;
  const code = typeof normalizeKbdCode === "function" ? normalizeKbdCode(e) : (e.code || e.key || "");
  if (!code) return true;
  const label = typeof formatKbdShortLabel === "function" ? formatKbdShortLabel(code, e.key) : code;
  captureMidiLearnSignal({ msgType: "kbd", channel: -1, num: 0, keyCode: code, keyLabel: label });
  return true;
}

function hasMidiKbdBinding(code) {
  if (!code || (typeof lockMode !== "undefined" && lockMode === "full")) return false;
  const mm = ensureMidiMapState();
  if (!mm || !mm.enabled) return false;
  const idx = _midiKbdMap.get(code);
  return idx !== undefined && idx >= 0 && !!mm.entries[idx];
}

function executeMidiKbdKeyDown(code) {
  if (!code || (typeof lockMode !== "undefined" && lockMode === "full")) return false;
  const mm = ensureMidiMapState();
  if (!mm || !mm.enabled) return false;
  const idx = _midiKbdMap.get(code);
  if (idx === undefined || idx < 0) return false;
  const en = mm.entries[idx];
  if (!en) return false;
  if (en.mode === "momentary") midiRuntime.activeHeldEntries.add(idx);
  return executeMidiActionDown(en);
}

function executeMidiKbdKeyUp(code) {
  if (!code || (typeof lockMode !== "undefined" && lockMode === "full")) return false;
  const mm = ensureMidiMapState();
  if (!mm || !mm.enabled) return false;
  const idx = _midiKbdMap.get(code);
  if (idx === undefined || idx < 0) return false;
  const en = mm.entries[idx];
  if (!en) return false;
  midiRuntime.activeHeldEntries.delete(idx);
  return executeMidiActionUp(en);
}

function _bindMidiUiAndMappingEvents() {
  if (_midiMapEventsBound || typeof document === "undefined") return;
  _midiMapEventsBound = true;

  const btnMap = $("#btnCustomMidiMapMode");
  if (btnMap) btnMap.onclick = () => setOneClickMappingMode(!midiRuntime.mappingMode);

  const btnDone = $("#btnMidiMapDone");
  if (btnDone) btnDone.onclick = () => setOneClickMappingMode(false);

  const btnClear = $("#btnMidiMapClearTarget");
  if (btnClear) btnClear.onclick = () => clearCurrentMidiLearnTarget();

  const btnTake = $("#btnMidiMapTakeover");
  if (btnTake) btnTake.onclick = () => confirmMidiConflictTakeover();

  const btnMode = $("#btnMidiMapToggleMode");
  if (btnMode) {
    btnMode.onclick = () => {
      const tgt = midiRuntime.learnTarget;
      if (!tgt || tgt.kind !== "btn") return;
      tgt.mode = tgt.mode === "momentary" ? "toggle" : "momentary";
      const existing = findMidiMappingEntryForTarget(tgt.actionType, tgt.actionId);
      if (existing) {
        if (typeof pushUndo === "function") pushUndo();
        existing.mode = tgt.mode;
        if (typeof persist === "function") persist();
      }
      syncMidiMapOverlayBarUI();
    };
  }

  const chkPu = $("#chkMidiSoftTakeover");
  if (chkPu) {
    chkPu.onchange = () => {
      const mm = ensureMidiMapState();
      if (!mm) return;
      mm.softTakeover = !!chkPu.checked;
      _midiPickupLatched.fill(0);
      if (typeof persist === "function") persist();
    };
  }

  const chkLed = $("#chkMidiLedFb");
  if (chkLed) {
    chkLed.onchange = () => {
      const mm = ensureMidiMapState();
      if (!mm) return;
      mm.ledFeedback = !!chkLed.checked;
      _midiLedLastSent.fill(-1);
      if (typeof persist === "function") persist();
    };
  }

  const btnRec = $("#btnMidiReconnect");
  if (btnRec) btnRec.onclick = () => initMidiEngine(true);

  // Capture-phase 1-Tap interceptor saat One-Click Mapping Mode aktif:
  // Pilih target langsung di pointerdown (0ms & aman di Android WebView) + cegah click/Flash/Fader terpicu!
  const interceptMapTap = (e, selectNow) => {
    if (!midiRuntime.mappingMode) return;
    if (e.target && e.target.closest && (e.target.closest("#midiMapOverlayBar") || e.target.closest("#activeHoldStatusStrip") || e.target.closest(".tab-btn"))) {
      return;
    }
    const tgt = resolveMidiTargetFromElement(e.target);
    if (!tgt) return;
    e.preventDefault();
    e.stopPropagation();
    if (selectNow) selectMidiLearnTarget(tgt);
  };
  document.addEventListener("pointerdown", (e) => interceptMapTap(e, true), true);
  document.addEventListener("click", (e) => interceptMapTap(e, !midiRuntime.learnTarget || midiRuntime.learnTarget.el !== (e.target && e.target.closest && e.target.closest(_MIDI_MAPPABLE_SELECTOR))), true);
}
