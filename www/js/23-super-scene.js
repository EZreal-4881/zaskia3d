// ============================================================================
// Zaskia3D v15.0.0 Fase 3 — 23-super-scene.js
// Super Scene Multi-Track Show Timeline + Audio Waveform Sync (DNA Daslight 5)
// - Menggantikan state.autoShow lama secara non-destruktif & auto-migrasi 1-arah
// - Single-Clock Master Timebase (sinkron audioEl.currentTime / monotonic fallback)
// - Ownership Tracking Terisolasi (Cue manual, Autoload, Park, Blind, Scene Master,
//   Blackout, BO Hold, & Layer 6 Flash TIDAK PERNAH dirusak)
// - Anti-Spam Scrubbing mutlak untuk blok one-shot (macro)
// - Audio Waveform RAM-only Float32Array (0 byte masuk ke state/localStorage!)
// - Zero-Allocation 60fps Hot-Loop di tickSuperScene(nowMs)
// ============================================================================

const SS_MAX_SCENES = 16;
const SS_MAX_TRACKS = 8;
const SS_MAX_BLOCKS_PER_TRACK = 120;
const SS_MIN_BLOCK_DUR = 0.25;
const SS_WAVE_BINS = 2048;
const SS_GUTTER_PX = 68;
const SS_RULER_H = 44;
const SS_TRACK_H = 38;
const SS_MAX_ACTIVE_BUF = 96;
const SS_MAX_MIXER_BUF = 32;

const SS_BLOCK_KIND_META = {
  cue:      { label: "Cue",      icon: "🎬", color: "#3b82f6" },
  fx:       { label: "FX",       icon: "🌀", color: "#06b6d4" },
  phaser:   { label: "Phaser",   icon: "📈", color: "#a855f7" },
  pixelmap: { label: "PixelMap", icon: "🎨", color: "#ec4899" },
  recipe:   { label: "Recipe",   icon: "🌈", color: "#10b981" },
  mixer:    { label: "Mixer",    icon: "🎚", color: "#f59e0b" },
  look:     { label: "Look",     icon: "✨", color: "#eab308" },
  macro:    { label: "Macro",    icon: "⚡", color: "#f43f5e" }
};

// Runtime state (TIDAK disimpan ke state/localStorage)
const superSceneRt = {
  playing: false,
  playheadSec: 0,
  prevPlayheadSec: 0,
  lastClockMs: 0,
  clockMode: "internal", // "audio" | "internal"
  firstForwardTick: false,
  zoomPxPerSec: 12,
  scrollLeftSec: 0,
  selectedTrackId: "",
  selectedBlockId: "",
  followPlayhead: true,
  scrubbing: false,
  lastCanvasDrawMs: 0,
  lastReadoutTenth: -1,
  lastStatusSecInt: -1,
  eventsBound: false
};

// RAM-only Audio Waveform Typed Arrays (0 byte ke state/localStorage!)
const _ssWaveMin = new Float32Array(SS_WAVE_BINS);
const _ssWaveMax = new Float32Array(SS_WAVE_BINS);
let _ssWaveReady = false;
let _ssWaveDurationSec = 0;
let _ssWaveTrackName = "";
let _ssWaveDecoding = false;
let _ssWaveReqSeq = 0;

// Pre-allocated Zero-Allocation Buffers untuk tickSuperScene(nowMs) 60fps
const _ssOwnedCueIds = new Set();
const _ssWantCueIds = new Array(SS_MAX_ACTIVE_BUF);
let _ssWantCueLen = 0;
const _ssDropCueBuf = new Array(SS_MAX_ACTIVE_BUF);
let _ssDropCueLen = 0;

const _SS_FX_KINDS = ["beam", "par", "strobe", "chase", "phaser", "pixelMap"];
const _ssWantFxBlock = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null };
const _ssActiveFxBlockId = { beam: "", par: "", strobe: "", chase: "", phaser: "", pixelMap: "" };
const _ssOwnedFx = { beam: false, par: false, strobe: false, chase: false, phaser: false, pixelMap: false };
const _ssFxBase = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null };

let _ssWantRecipeBlock = null;
let _ssActiveRecipeBlockId = "";
let _ssOwnedRecipe = false;
const _ssRecipeBase = { colA: "#ff7a14", colB: "#00e5ff", presetKey: "sunset" };

let _ssWantLookBlock = null;
let _ssActiveLookBlockId = "";
let _ssOwnedLook = false;
let _ssLookBase = null;
let _ssActiveLookKey = "";

const _ssOwnedMixerKeys = new Set();
const _ssMixerBase = Object.create(null);
const _ssActiveMixerBlockId = Object.create(null);
const _ssWantMixerKeys = new Array(SS_MAX_MIXER_BUF);
const _ssWantMixerBlocks = new Array(SS_MAX_MIXER_BUF);
let _ssWantMixerLen = 0;
const _ssDropMixerBuf = new Array(SS_MAX_MIXER_BUF);
let _ssDropMixerLen = 0;

// Anti-spam edge-triggered macro tracker (0 allocation per frame)
const _ssFiredMacroIds = new Set();

// Gesture state untuk kanvas sentuh layar 6 inci
const _ssGesture = {
  active: false,
  pointerId: -1,
  mode: "", // "scrub" | "move" | "trimL" | "trimR" | "pan"
  blockId: "",
  trackId: "",
  startClientX: 0,
  startClientY: 0,
  origStartSec: 0,
  origDurSec: 0,
  origScrollSec: 0,
  undoPushed: false,
  moved: false
};

// ============================================================================
// 1. STATE ACCESSORS & HELPERS
// ============================================================================

function getActiveSuperScene() {
  if (!state || typeof state !== "object") return null;
  if (!Array.isArray(state.superScenes) || !state.superScenes.length) {
    state.superScenes = typeof makeDefaultSuperScenes === "function"
      ? makeDefaultSuperScenes()
      : [{
          id: "ss_main", name: "Super Scene 1", audioName: "", bpm: 120,
          durationSec: 60, loop: false, snapBeat: true,
          tracks: [{ id: "trk_1", name: "Cue / Scene", muted: false, solo: false, blocks: [] }]
        }];
  }
  let sc = state.superScenes.find((s) => s && s.id === state.activeSuperSceneId);
  if (!sc) {
    sc = state.superScenes[0];
    state.activeSuperSceneId = sc.id;
  }
  if (!Array.isArray(sc.tracks) || !sc.tracks.length) {
    sc.tracks = [{ id: "trk_1", name: "Cue / Scene", muted: false, solo: false, blocks: [] }];
  }
  return sc;
}

function isSuperScenePlaying() {
  return !!superSceneRt.playing;
}

function isCueOwnedBySuperScene(btnId) {
  return !!(btnId && _ssOwnedCueIds.has(btnId));
}

function hasSuperSceneOwnedState() {
  return _ssHasAnyOwned();
}

function _ssIsStagingActive() {
  return !!((typeof faderBlind !== "undefined" && faderBlind) ||
    (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed));
}

function _ssResolveValidMixerGroupKey(rawKey) {
  if (!rawKey || typeof rawKey !== "string") return "";
  if (rawKey === "beam" || rawKey === "par" || rawKey === "strobe") return rawKey;
  const groups = (state && Array.isArray(state.customGroups)) ? state.customGroups : null;
  if (!groups || !groups.length) return "";
  if (rawKey.startsWith("grp:")) {
    const gid = rawKey.slice(4);
    for (let i = 0; i < groups.length; i++) {
      if (groups[i] && groups[i].id === gid) return rawKey;
    }
    return "";
  }
  for (let i = 0; i < groups.length; i++) {
    if (groups[i] && groups[i].id === rawKey) return "grp:" + rawKey;
  }
  return "";
}

// Pre-allocated zero-allocation callbacks untuk _evaluateSuperSceneAt() 60fps
function _ssCollectDropCue(cid) {
  for (let q = 0; q < _ssWantCueLen; q++) {
    if (_ssWantCueIds[q] === cid) return;
  }
  if (_ssDropCueLen < SS_MAX_ACTIVE_BUF) _ssDropCueBuf[_ssDropCueLen++] = cid;
}

function _ssCollectDropMixer(gk) {
  for (let m = 0; m < _ssWantMixerLen; m++) {
    if (_ssWantMixerKeys[m] === gk) return;
  }
  if (_ssDropMixerLen < SS_MAX_MIXER_BUF) _ssDropMixerBuf[_ssDropMixerLen++] = gk;
}

function getSuperScenePlayheadSec() {
  return superSceneRt.playheadSec || 0;
}

function getSuperSceneNormProgress() {
  const sc = getActiveSuperScene();
  const dur = (sc && sc.durationSec > 0) ? sc.durationSec : 60;
  return clamp((superSceneRt.playheadSec || 0) / dur, 0, 1);
}

function _ssFindBlockAndTrack(sc, blockId) {
  if (!sc || !blockId || !Array.isArray(sc.tracks)) return null;
  for (let ti = 0; ti < sc.tracks.length; ti++) {
    const tr = sc.tracks[ti];
    if (!tr || !Array.isArray(tr.blocks)) continue;
    for (let bi = 0; bi < tr.blocks.length; bi++) {
      if (tr.blocks[bi] && tr.blocks[bi].id === blockId) {
        return { track: tr, trackIdx: ti, block: tr.blocks[bi], blockIdx: bi };
      }
    }
  }
  return null;
}

function _ssFormatTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  const whole = Math.floor(rem);
  const tenth = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${tenth}`;
}

function _ssFormatTimeShort(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const whole = Math.floor(s - mins * 60);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}`;
}

function snapSuperSceneTime(sec, sc = null) {
  const sceneObj = sc || getActiveSuperScene();
  const clean = Math.max(0, Number(sec) || 0);
  if (!sceneObj || !sceneObj.snapBeat) return Number(clean.toFixed(2));
  const bpm = clamp(Number(sceneObj.bpm || (state && state.bpm) || 120), 40, 240);
  const beatSec = 60 / bpm;
  // Snap ke ½ ketukan (1/8 note) agar presisi tapi tetap nyaman di layar 6 inci
  const grid = beatSec * 0.5;
  return Number((Math.round(clean / grid) * grid).toFixed(2));
}

function isSuperSceneBlockOrphan(block) {
  if (!block || typeof block !== "object") return true;
  const kind = block.kind;
  const ref = block.refId || "";
  if (kind === "cue") {
    return !ref || !(typeof findCueButtonAnywhere === "function" && findCueButtonAnywhere(ref));
  }
  if (kind === "macro") {
    return !ref || !(typeof findLiveMacroById === "function" && findLiveMacroById(ref));
  }
  if (kind === "phaser") {
    return !ref || !(typeof findPhaserPresetById === "function" && findPhaserPresetById(ref));
  }
  if (kind === "pixelmap") {
    return !ref || !(typeof findPixelMapPresetById === "function" && findPixelMapPresetById(ref));
  }
  if (kind === "look") {
    return !ref || !(typeof LOOK_LABELS === "object" && LOOK_LABELS && Object.prototype.hasOwnProperty.call(LOOK_LABELS, ref));
  }
  if (kind === "mixer") {
    const rawGk = (block.params && block.params.groupKey) || ref || "";
    return !_ssResolveValidMixerGroupKey(rawGk);
  }
  if (kind === "fx") {
    const fk = (block.params && block.params.fxKind) || "beam";
    if (fk === "chase") return false;
    const pk = ref || (block.params && block.params.patternKey) || "";
    if (fk === "beam") return !pk || !(typeof PATTERNS_DEF === "object" && PATTERNS_DEF && PATTERNS_DEF[pk]);
    if (fk === "par") return !pk || !(typeof PAR_PATTERNS_DEF === "object" && PAR_PATTERNS_DEF && PAR_PATTERNS_DEF[pk]);
    if (fk === "strobe") return !pk || !(typeof STROBE_PATTERNS_DEF === "object" && STROBE_PATTERNS_DEF && STROBE_PATTERNS_DEF[pk]);
    return false;
  }
  return false;
}

function _ssResolveBlockDisplayLabel(block) {
  if (!block) return "";
  if (block.label) return block.label;
  const k = block.kind;
  const ref = block.refId || "";
  if (k === "cue" && typeof findCueButtonAnywhere === "function") {
    const f = findCueButtonAnywhere(ref);
    if (f && f.btn && f.btn.name) return f.btn.name;
  }
  if (k === "macro" && typeof findLiveMacroById === "function") {
    const m = findLiveMacroById(ref);
    if (m && m.name) return m.name;
  }
  if (k === "phaser" && typeof findPhaserPresetById === "function") {
    const p = findPhaserPresetById(ref);
    if (p && p.preset && p.preset.name) return p.preset.name;
  }
  if (k === "pixelmap" && typeof findPixelMapPresetById === "function") {
    const pm = findPixelMapPresetById(ref);
    if (pm && pm.name) return pm.name;
  }
  if (k === "look" && typeof LOOK_LABELS === "object" && LOOK_LABELS && LOOK_LABELS[ref]) {
    return LOOK_LABELS[ref];
  }
  if (k === "fx") {
    const fk = (block.params && block.params.fxKind) || "beam";
    if (fk === "chase") return "Chase";
    if (fk === "beam" && typeof PATTERNS_DEF === "object" && PATTERNS_DEF[ref]) return PATTERNS_DEF[ref][0];
    if (fk === "par" && typeof PAR_PATTERNS_DEF === "object" && PAR_PATTERNS_DEF[ref]) return PAR_PATTERNS_DEF[ref].name;
    if (fk === "strobe" && typeof STROBE_PATTERNS_DEF === "object" && STROBE_PATTERNS_DEF[ref]) return STROBE_PATTERNS_DEF[ref].name;
  }
  if (k === "recipe") {
    const pk = (block.params && block.params.presetKey) || ref;
    if (typeof RECIPE_COLOR_PRESETS !== "undefined" && Array.isArray(RECIPE_COLOR_PRESETS)) {
      const rp = RECIPE_COLOR_PRESETS.find((x) => x.key === pk);
      if (rp) return rp.label;
    }
    return "Recipe Warna";
  }
  if (k === "mixer") {
    const rawGk = (block.params && block.params.groupKey) || ref || "beam";
    const gk = _ssResolveValidMixerGroupKey(rawGk) || rawGk;
    if (gk.startsWith("grp:")) {
      const gid = gk.slice(4);
      const grp = (state && Array.isArray(state.customGroups)) ? state.customGroups.find((g) => g && g.id === gid) : null;
      return "Mix " + (grp && grp.name ? grp.name : gid);
    }
    return "Mix " + gk.toUpperCase();
  }
  return (SS_BLOCK_KIND_META[k] && SS_BLOCK_KIND_META[k].label) || k;
}

// ============================================================================
// 2. RAM-ONLY AUDIO WAVEFORM CACHE (ZERO localStorage BLOAT)
// ============================================================================

function getSuperSceneWaveformInfo() {
  return {
    ready: _ssWaveReady,
    decoding: _ssWaveDecoding,
    bins: SS_WAVE_BINS,
    durationSec: _ssWaveDurationSec,
    name: _ssWaveTrackName,
    min: _ssWaveMin,
    max: _ssWaveMax
  };
}

function buildSuperSceneWaveformFromPcm(pcmFloat32, durationSec, trackName = "") {
  if (!pcmFloat32 || !pcmFloat32.length) {
    _ssWaveReady = false;
    _ssWaveDurationSec = 0;
    return false;
  }
  const total = pcmFloat32.length;
  const bins = SS_WAVE_BINS;
  const step = total / bins;
  for (let b = 0; b < bins; b++) {
    const s0 = Math.floor(b * step);
    const s1 = Math.min(total, Math.max(s0 + 1, Math.floor((b + 1) * step)));
    let mn = 0;
    let mx = 0;
    // Subsample stride agar file audio 5-10 menit selesai < 15ms di HP Android
    const span = s1 - s0;
    const stride = span > 256 ? Math.floor(span / 128) : 1;
    for (let i = s0; i < s1; i += stride) {
      const v = pcmFloat32[i];
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    _ssWaveMin[b] = clamp(mn, -1, 0);
    _ssWaveMax[b] = clamp(mx, 0, 1);
  }
  _ssWaveReady = true;
  _ssWaveDecoding = false;
  _ssWaveDurationSec = Number.isFinite(Number(durationSec)) && durationSec > 0 ? Number(durationSec) : 0;
  _ssWaveTrackName = typeof trackName === "string" ? trackName.slice(0, 80) : "";

  const sc = getActiveSuperScene();
  if (sc) {
    if (_ssWaveTrackName) sc.audioName = _ssWaveTrackName;
    if (_ssWaveDurationSec > 4) {
      sc.durationSec = Math.max(sc.durationSec, Math.ceil(_ssWaveDurationSec));
    }
  }
  drawSuperSceneTimeline(true);
  return true;
}

async function decodeAudioFileWaveformLazy(file) {
  if (!file || typeof file.arrayBuffer !== "function") return false;
  const AudioCtx = (typeof window !== "undefined") ? (window.AudioContext || window.webkitAudioContext) : null;
  if (!AudioCtx) return false;
  const reqId = ++_ssWaveReqSeq;
  _ssWaveDecoding = true;
  _ssWaveReady = false;
  _ssWaveTrackName = file.name || "";
  let ctx = null;
  try {
    const ab = await file.arrayBuffer();
    if (reqId !== _ssWaveReqSeq) return false;
    ctx = new AudioCtx();
    const audioBuf = await ctx.decodeAudioData(ab.slice(0));
    if (reqId !== _ssWaveReqSeq) return false;
    const chData = audioBuf.getChannelData(0);
    buildSuperSceneWaveformFromPcm(chData, audioBuf.duration, file.name || "");
    return true;
  } catch (err) {
    if (reqId === _ssWaveReqSeq) {
      _ssWaveDecoding = false;
      _ssWaveReady = false;
    }
    return false;
  } finally {
    if (ctx) { try { ctx.close(); } catch (e) {} }
  }
}

// ============================================================================
// 3. SAFE PERSIST OVERLAY & ISOLATED OWNERSHIP RELEASE
// ============================================================================

function getSuperSceneSafePersistOverlay() {
  const hasAny = _ssOwnedRecipe || _ssOwnedMixerKeys.size > 0 ||
    _ssOwnedFx.beam || _ssOwnedFx.par || _ssOwnedFx.strobe || _ssOwnedFx.phaser || _ssOwnedFx.pixelMap;
  if (!hasAny) return null;
  const out = {};
  if (_ssOwnedRecipe) {
    out.colorRecipes = { colA: _ssRecipeBase.colA, colB: _ssRecipeBase.colB, presetKey: _ssRecipeBase.presetKey };
  }
  if (_ssOwnedMixerKeys.size > 0 && state && state.groupMasters) {
    const gmCopy = {};
    const keys = Object.keys(state.groupMasters);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      gmCopy[k] = _ssMixerBase[k] ? Object.assign({}, _ssMixerBase[k]) : Object.assign({}, state.groupMasters[k]);
    }
    out.groupMasters = gmCopy;
  }
  if (_ssOwnedFx.beam && _ssFxBase.beam && state && state.pp) {
    out.pp = Object.assign({}, state.pp, { type: _ssFxBase.beam.prevType });
  }
  if (_ssOwnedFx.par && _ssFxBase.par && state && state.ppPar) {
    out.ppPar = Object.assign({}, state.ppPar, { type: _ssFxBase.par.prevType });
  }
  if (_ssOwnedFx.strobe && _ssFxBase.strobe && state && state.ppStrobe) {
    out.ppStrobe = Object.assign({}, state.ppStrobe, { type: _ssFxBase.strobe.prevType });
  }
  if (_ssOwnedFx.phaser && _ssFxBase.phaser) {
    out.phaser = _ssFxBase.phaser.prevObj;
  }
  if (_ssOwnedFx.pixelMap && _ssFxBase.pixelMap) {
    out.pixelMap = _ssFxBase.pixelMap.prevObj;
  }
  return out;
}

function _ssReleaseFxKind(kind, instant) {
  if (!_ssOwnedFx[kind]) return;
  const base = _ssFxBase[kind];
  _ssOwnedFx[kind] = false;
  _ssActiveFxBlockId[kind] = "";
  _ssFxBase[kind] = null;

  if (base) {
    if (kind === "beam" && state && state.pp && base.prevType) state.pp.type = base.prevType;
    else if (kind === "par" && state && state.ppPar && base.prevType) state.ppPar.type = base.prevType;
    else if (kind === "strobe" && state && state.ppStrobe && base.prevType) state.ppStrobe.type = base.prevType;
    else if (kind === "phaser") {
      if (state) state.phaser = base.prevObj;
      if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
    } else if (kind === "pixelMap") {
      if (state) state.pixelMap = base.prevObj;
      if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
    }
    if (!base.wasRunning) {
      if (typeof requestFxStop === "function") requestFxStop(kind, !!instant);
    } else if (typeof requestFxStart === "function") {
      requestFxStart(kind, false);
    }
  } else if (typeof requestFxStop === "function") {
    requestFxStop(kind, !!instant);
  }
}

function _ssReleaseRecipe(instant) {
  if (!_ssOwnedRecipe) return;
  _ssOwnedRecipe = false;
  _ssActiveRecipeBlockId = "";
  if (typeof setLiveRecipeColors === "function") {
    setLiveRecipeColors(_ssRecipeBase.colA, _ssRecipeBase.colB, {
      presetKey: _ssRecipeBase.presetKey,
      skipUndo: true,
      skipPersist: true,
      triggerFade: !instant
    });
  } else if (state && state.colorRecipes) {
    state.colorRecipes.colA = _ssRecipeBase.colA;
    state.colorRecipes.colB = _ssRecipeBase.colB;
    state.colorRecipes.presetKey = _ssRecipeBase.presetKey;
  }
}

function _ssReleaseLook() {
  if (!_ssOwnedLook) return;
  const prevBase = _ssLookBase;
  const ownKey = _ssActiveLookKey;
  _ssOwnedLook = false;
  _ssActiveLookBlockId = "";
  _ssLookBase = null;
  _ssActiveLookKey = "";
  // Hanya lepaskan jika liveOverride.look masih milik Super Scene (jangan timpa pilihan manual baru!)
  if (typeof liveOverride !== "undefined" && liveOverride && liveOverride.look === ownKey) {
    if (prevBase && typeof applyQuickLook === "function") {
      if (liveOverride.look !== prevBase) applyQuickLook(prevBase);
    } else if (typeof clearLiveLookOverride === "function") {
      clearLiveLookOverride(false, true, true);
    } else {
      liveOverride.look = prevBase;
    }
  }
}

function _ssReleaseSingleMixerKey(gk) {
  if (!_ssOwnedMixerKeys.has(gk)) return;
  _ssOwnedMixerKeys.delete(gk);
  delete _ssActiveMixerBlockId[gk];
  const base = _ssMixerBase[gk];
  delete _ssMixerBase[gk];
  if (base) {
    if (typeof setGroupMaster === "function") setGroupMaster(gk, base.pct, base.mode, true);
    if (typeof setGroupMasterFx === "function") {
      setGroupMasterFx(gk, { mute: base.mute, hue: base.hue, sat: base.sat, strobe: base.strobe }, true);
    }
  }
}

function _ssHasAnyOwned() {
  return _ssOwnedCueIds.size > 0 ||
    _ssOwnedMixerKeys.size > 0 ||
    _ssOwnedRecipe || _ssOwnedLook ||
    _ssOwnedFx.beam || _ssOwnedFx.par || _ssOwnedFx.strobe ||
    _ssOwnedFx.chase || _ssOwnedFx.phaser || _ssOwnedFx.pixelMap;
}

function _ssInvalidateActiveBlockId(blockId) {
  if (!blockId) return;
  for (let i = 0; i < _SS_FX_KINDS.length; i++) {
    const fk = _SS_FX_KINDS[i];
    if (_ssActiveFxBlockId[fk] === blockId) _ssActiveFxBlockId[fk] = "";
  }
  if (_ssActiveRecipeBlockId === blockId) _ssActiveRecipeBlockId = "";
  if (_ssActiveLookBlockId === blockId) _ssActiveLookBlockId = "";
  _ssOwnedMixerKeys.forEach((gk) => {
    if (_ssActiveMixerBlockId[gk] === blockId) _ssActiveMixerBlockId[gk] = "";
  });
}

function _ssReevalIfActiveNow(sc) {
  if (!sc) return;
  if (superSceneRt.playing || _ssHasAnyOwned()) {
    _evaluateSuperSceneAt(sc, superSceneRt.playheadSec, superSceneRt.playheadSec, (typeof activeNowMs !== "undefined" && activeNowMs) || performance.now(), false, true);
  }
}

function _ssReleaseAllOwned(instant = false) {
  // 1. Cue milik Super Scene saja (JANGAN pernah sentuh _manualCueIds / _autoloadOwnersByTarget!)
  if (_ssOwnedCueIds.size > 0) {
    _ssDropCueLen = 0;
    _ssOwnedCueIds.forEach((cid) => {
      if (_ssDropCueLen < SS_MAX_ACTIVE_BUF) _ssDropCueBuf[_ssDropCueLen++] = cid;
    });
    _ssOwnedCueIds.clear();
    for (let i = 0; i < _ssDropCueLen; i++) {
      const cid = _ssDropCueBuf[i];
      _ssDropCueBuf[i] = null;
      if (typeof stopCueSlotByBtnId === "function") {
        stopCueSlotByBtnId(cid, !instant, false, { fromSuperScene: true });
      }
    }
  }
  // 2. FX / Phaser / PixelMap
  for (let k = 0; k < _SS_FX_KINDS.length; k++) {
    _ssReleaseFxKind(_SS_FX_KINDS[k], instant);
  }
  // 3. Recipe baseline
  _ssReleaseRecipe(instant);
  // 4. Look baseline
  _ssReleaseLook();
  // 5. Mixer Rack baselines
  if (_ssOwnedMixerKeys.size > 0) {
    _ssDropMixerLen = 0;
    _ssOwnedMixerKeys.forEach((gk) => {
      if (_ssDropMixerLen < SS_MAX_MIXER_BUF) _ssDropMixerBuf[_ssDropMixerLen++] = gk;
    });
    for (let i = 0; i < _ssDropMixerLen; i++) {
      const gk = _ssDropMixerBuf[i];
      _ssDropMixerBuf[i] = null;
      _ssReleaseSingleMixerKey(gk);
    }
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
}

// ============================================================================
// 4. SINGLE-CLOCK TRANSPORT & DETERMINISTIC EVALUATOR (ZERO-ALLOC 60FPS)
// ============================================================================

function _ssSyncMacroFiredSetForScrub(sc, targetSec) {
  _ssFiredMacroIds.clear();
  if (!sc || !Array.isArray(sc.tracks)) return;
  for (let ti = 0; ti < sc.tracks.length; ti++) {
    const tr = sc.tracks[ti];
    if (!tr || !Array.isArray(tr.blocks)) continue;
    for (let bi = 0; bi < tr.blocks.length; bi++) {
      const b = tr.blocks[bi];
      if (b && b.kind === "macro" && b.startSec < targetSec) {
        _ssFiredMacroIds.add(b.id);
      }
    }
  }
}

function _ssApplyFxBlock(kind, blk) {
  if (!blk) return;
  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  let phFound = null;
  let pmPreset = null;
  let validPatKey = "";
  if (kind === "beam") {
    const pk = blk.refId || (blk.params && blk.params.patternKey) || "";
    if (!pk || !(typeof PATTERNS_DEF === "object" && PATTERNS_DEF && PATTERNS_DEF[pk])) {
      _ssActiveFxBlockId.beam = blk.id;
      return;
    }
    validPatKey = pk;
  } else if (kind === "par") {
    const pk = blk.refId || (blk.params && blk.params.patternKey) || "";
    if (!pk || !(typeof PAR_PATTERNS_DEF === "object" && PAR_PATTERNS_DEF && PAR_PATTERNS_DEF[pk])) {
      _ssActiveFxBlockId.par = blk.id;
      return;
    }
    validPatKey = pk;
  } else if (kind === "strobe") {
    const pk = blk.refId || (blk.params && blk.params.patternKey) || "";
    if (!pk || !(typeof STROBE_PATTERNS_DEF === "object" && STROBE_PATTERNS_DEF && STROBE_PATTERNS_DEF[pk])) {
      _ssActiveFxBlockId.strobe = blk.id;
      return;
    }
    validPatKey = pk;
  } else if (kind === "phaser") {
    phFound = (typeof findPhaserPresetById === "function") ? findPhaserPresetById(blk.refId) : null;
    if (!phFound || !phFound.preset) {
      _ssActiveFxBlockId.phaser = blk.id;
      return;
    }
  } else if (kind === "pixelMap") {
    pmPreset = (typeof findPixelMapPresetById === "function") ? findPixelMapPresetById(blk.refId) : null;
    if (!pmPreset) {
      _ssActiveFxBlockId.pixelMap = blk.id;
      return;
    }
  }
  if (!_ssOwnedFx[kind]) {
    const wasRun = typeof isFxKindActiveNow === "function" ? isFxKindActiveNow(kind) : false;
    if (kind === "beam") {
      _ssFxBase.beam = { wasRunning: wasRun, prevType: (state && state.pp) ? state.pp.type : "ballyhoo" };
    } else if (kind === "par") {
      _ssFxBase.par = { wasRunning: wasRun, prevType: (state && state.ppPar) ? state.ppPar.type : "warm_breath" };
    } else if (kind === "strobe") {
      _ssFxBase.strobe = { wasRunning: wasRun, prevType: (state && state.ppStrobe) ? state.ppStrobe.type : "drop_mgun" };
    } else if (kind === "chase") {
      _ssFxBase.chase = { wasRunning: wasRun };
    } else if (kind === "phaser") {
      _ssFxBase.phaser = {
        wasRunning: wasRun,
        prevObj: (state && state.phaser && typeof clonePhaserObj === "function") ? clonePhaserObj(state.phaser) : (state ? state.phaser : null)
      };
    } else if (kind === "pixelMap") {
      _ssFxBase.pixelMap = {
        wasRunning: wasRun,
        prevObj: (state && state.pixelMap && typeof clonePixelMapObj === "function") ? clonePixelMapObj(state.pixelMap) : (state ? state.pixelMap : null)
      };
    }
    _ssOwnedFx[kind] = true;
  }

  if (kind === "beam") {
    if (state && state.pp) state.pp.type = validPatKey;
    if (typeof requestFxStart === "function") requestFxStart("beam", false);
  } else if (kind === "par") {
    if (state && state.ppPar) state.ppPar.type = validPatKey;
    if (typeof requestFxStart === "function") requestFxStart("par", false);
  } else if (kind === "strobe") {
    if (state && state.ppStrobe) state.ppStrobe.type = validPatKey;
    if (typeof requestFxStart === "function") requestFxStart("strobe", false);
  } else if (kind === "chase") {
    if (typeof requestFxStart === "function") requestFxStart("chase", false);
  } else if (kind === "phaser") {
    if (!isBlind) {
      if (state && typeof clonePhaserObj === "function" && typeof sanitizePhaserObj === "function") {
        state.phaser = sanitizePhaserObj(clonePhaserObj(phFound.preset));
        if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
      }
      if (typeof requestFxStart === "function") requestFxStart("phaser", false);
    }
  } else if (kind === "pixelMap") {
    if (!isBlind) {
      if (state && typeof clonePixelMapObj === "function" && typeof sanitizePixelMapObj === "function") {
        state.pixelMap = sanitizePixelMapObj(clonePixelMapObj(pmPreset));
        if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
      }
      if (typeof requestFxStart === "function") requestFxStart("pixelMap", false);
    }
  }
  _ssActiveFxBlockId[kind] = blk.id;
}

function _ssApplyRecipeBlock(blk, instant) {
  if (!blk) return;
  if (!_ssOwnedRecipe) {
    const cur = (state && state.colorRecipes) ? state.colorRecipes : { colA: "#ff7a14", colB: "#00e5ff", presetKey: "sunset" };
    _ssRecipeBase.colA = cur.colA || "#ff7a14";
    _ssRecipeBase.colB = cur.colB || "#00e5ff";
    _ssRecipeBase.presetKey = cur.presetKey || "custom";
    _ssOwnedRecipe = true;
  }
  const p = blk.params || {};
  let nextA = p.colA || null;
  let nextB = p.colB || null;
  const pKey = p.presetKey || blk.refId || "";
  if (pKey && pKey !== "custom" && typeof RECIPE_COLOR_PRESETS !== "undefined" && Array.isArray(RECIPE_COLOR_PRESETS)) {
    const found = RECIPE_COLOR_PRESETS.find((x) => x.key === pKey);
    if (found) {
      if (!nextA) nextA = found.colA;
      if (!nextB) nextB = found.colB;
    }
  }
  if (typeof setLiveRecipeColors === "function") {
    setLiveRecipeColors(nextA || _ssRecipeBase.colA, nextB || _ssRecipeBase.colB, {
      presetKey: pKey || "custom",
      skipUndo: true,
      skipPersist: true,
      triggerFade: !instant
    });
  }
  _ssActiveRecipeBlockId = blk.id;
}

function _ssApplyLookBlock(blk) {
  if (!blk) return;
  if (!blk.refId || typeof LOOK_LABELS !== "object" || !LOOK_LABELS || !Object.prototype.hasOwnProperty.call(LOOK_LABELS, blk.refId)) {
    _ssActiveLookBlockId = blk.id;
    return;
  }
  if (!_ssOwnedLook) {
    _ssLookBase = (typeof liveOverride !== "undefined" && liveOverride) ? liveOverride.look : null;
    _ssOwnedLook = true;
  }
  if (typeof lookRecMode !== "undefined") lookRecMode = false;
  if (typeof liveOverride !== "undefined" && liveOverride && liveOverride.look !== blk.refId) {
    if (typeof applyQuickLook === "function") applyQuickLook(blk.refId);
    else liveOverride.look = blk.refId;
  }
  _ssActiveLookKey = blk.refId;
  _ssActiveLookBlockId = blk.id;
}

function _ssApplyMixerBlock(rawGk, blk) {
  const gk = _ssResolveValidMixerGroupKey(rawGk);
  if (!gk || !blk) return;
  if (!_ssOwnedMixerKeys.has(gk)) {
    const cur = typeof getGroupMasterEntry === "function" ? getGroupMasterEntry(gk) : null;
    _ssMixerBase[gk] = cur
      ? { pct: cur.pct, mode: cur.mode || "scale", mute: !!cur.mute, hue: cur.hue || 0, sat: cur.sat ?? 100, strobe: cur.strobe || 0 }
      : { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 };
    _ssOwnedMixerKeys.add(gk);
  }
  const p = blk.params || {};
  const base = _ssMixerBase[gk];
  const pct = p.pct !== undefined ? p.pct : base.pct;
  const hue = p.hue !== undefined ? p.hue : base.hue;
  const sat = p.sat !== undefined ? p.sat : base.sat;
  const strobe = p.strobe !== undefined ? p.strobe : base.strobe;
  const mute = p.mute !== undefined ? !!p.mute : base.mute;
  if (typeof setGroupMaster === "function") setGroupMaster(gk, pct, null, true);
  if (typeof setGroupMasterFx === "function") setGroupMasterFx(gk, { hue, sat, strobe, mute }, true);
  _ssActiveMixerBlockId[gk] = blk.id;
}

// Inti Evaluasi Deterministik — 0 alokasi di kondisi steady-state 60fps!
function _evaluateSuperSceneAt(sc, prevSec, curSec, nowMs, allowEdgeMacros, isScrubbing) {
  // Blind / Scene Master Staging Isolation: jangan pernah memutasi workspace staging (state.colorRecipes/pp/groupMasters/cueSlots)!
  if ((typeof faderBlind !== "undefined" && faderBlind) || (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed)) return;
  if (!sc || !Array.isArray(sc.tracks)) return;
  const tracks = sc.tracks;
  const trCount = tracks.length;

  // Cek apakah ada track Solo (plain loop, 0 allocations)
  let anySolo = false;
  for (let ti = 0; ti < trCount; ti++) {
    const tr = tracks[ti];
    if (tr && tr.solo) { anySolo = true; break; }
  }

  // Reset scratch buffers (0 allocations)
  _ssWantCueLen = 0;
  _ssWantFxBlock.beam = null;
  _ssWantFxBlock.par = null;
  _ssWantFxBlock.strobe = null;
  _ssWantFxBlock.chase = null;
  _ssWantFxBlock.phaser = null;
  _ssWantFxBlock.pixelMap = null;
  _ssWantRecipeBlock = null;
  _ssWantLookBlock = null;
  _ssWantMixerLen = 0;

  let anyMutation = false;

  for (let ti = 0; ti < trCount; ti++) {
    const tr = tracks[ti];
    if (!tr || tr.muted || (anySolo && !tr.solo)) continue;
    const blocks = tr.blocks;
    if (!Array.isArray(blocks) || !blocks.length) continue;

    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi];
      if (!b) continue;
      const k = b.kind;

      // One-Shot Edge-Triggered Macro (WAJIB DISUPRESI SAAT SCRUBBING!)
      if (k === "macro") {
        if (allowEdgeMacros && !isScrubbing && b.refId) {
          const crossed = (prevSec < b.startSec && curSec >= b.startSec) ||
            (superSceneRt.firstForwardTick && b.startSec <= curSec && b.startSec >= prevSec);
          if (crossed && !_ssFiredMacroIds.has(b.id)) {
            _ssFiredMacroIds.add(b.id);
            if (typeof findLiveMacroById === "function" && findLiveMacroById(b.refId) && typeof runLiveMacro === "function") {
              runLiveMacro(b.refId);
              anyMutation = true;
            }
          }
        }
        continue;
      }

      // Continuous block window: [startSec, startSec + durSec) — NaN-safe!
      if (!(curSec >= b.startSec && curSec < (b.startSec + b.durSec))) continue;

      if (k === "cue") {
        if (b.refId && _ssWantCueLen < SS_MAX_ACTIVE_BUF) {
          let dup = false;
          for (let q = 0; q < _ssWantCueLen; q++) {
            if (_ssWantCueIds[q] === b.refId) { dup = true; break; }
          }
          if (!dup) _ssWantCueIds[_ssWantCueLen++] = b.refId;
        }
      } else if (k === "fx") {
        const fk = (b.params && b.params.fxKind) || "beam";
        if (fk === "beam" || fk === "par" || fk === "strobe" || fk === "chase") {
          _ssWantFxBlock[fk] = b;
        }
      } else if (k === "phaser") {
        _ssWantFxBlock.phaser = b;
      } else if (k === "pixelmap") {
        _ssWantFxBlock.pixelMap = b;
      } else if (k === "recipe") {
        _ssWantRecipeBlock = b;
      } else if (k === "look") {
        _ssWantLookBlock = b;
      } else if (k === "mixer") {
        const gk = _ssResolveValidMixerGroupKey((b.params && b.params.groupKey) || b.refId || "beam");
        if (!gk) continue;
        let foundIdx = -1;
        for (let m = 0; m < _ssWantMixerLen; m++) {
          if (_ssWantMixerKeys[m] === gk) { foundIdx = m; break; }
        }
        if (foundIdx >= 0) {
          _ssWantMixerBlocks[foundIdx] = b;
        } else if (_ssWantMixerLen < SS_MAX_MIXER_BUF) {
          _ssWantMixerKeys[_ssWantMixerLen] = gk;
          _ssWantMixerBlocks[_ssWantMixerLen] = b;
          _ssWantMixerLen++;
        }
      }
    }
  }

  // --- A. Reconcile Cue Ownership (Terisolasi & 0-Alloc!) ---
  if (_ssOwnedCueIds.size > 0) {
    _ssDropCueLen = 0;
    _ssOwnedCueIds.forEach(_ssCollectDropCue);
    for (let d = 0; d < _ssDropCueLen; d++) {
      const cid = _ssDropCueBuf[d];
      _ssDropCueBuf[d] = null;
      _ssOwnedCueIds.delete(cid);
      if (typeof stopCueSlotByBtnId === "function") {
        stopCueSlotByBtnId(cid, !isScrubbing, false, { fromSuperScene: true });
      }
      anyMutation = true;
    }
  }
  for (let q = 0; q < _ssWantCueLen; q++) {
    const cid = _ssWantCueIds[q];
    _ssWantCueIds[q] = null;
    if (_ssOwnedCueIds.has(cid)) continue;
    // Orphan safety: lewati jika Cue target sudah dihapus operator
    if (typeof findCueButtonAnywhere !== "function" || !findCueButtonAnywhere(cid)) continue;
    // Jika Cue sudah dinyalakan manual operator, JANGAN klaim kepemilikan agar tidak pernah dimatikan Super Scene!
    const isManual = (typeof _manualCueIds !== "undefined" && _manualCueIds && _manualCueIds.has(cid));
    if (isManual) continue;
    if (typeof isCueBtnRunning === "function" && !isCueBtnRunning(cid)) {
      if (typeof startCueButton === "function") {
        const started = startCueButton(cid, "button", 0, 0, nowMs, { fromSuperScene: true });
        if (started) {
          _ssOwnedCueIds.add(cid);
          anyMutation = true;
        }
      }
    }
  }

  // --- B. Reconcile FX / Phaser / PixelMap ---
  for (let fi = 0; fi < _SS_FX_KINDS.length; fi++) {
    const fk = _SS_FX_KINDS[fi];
    const wantBlk = _ssWantFxBlock[fk];
    if (wantBlk) {
      if (_ssActiveFxBlockId[fk] !== wantBlk.id) {
        _ssApplyFxBlock(fk, wantBlk);
        anyMutation = true;
      }
    } else if (_ssOwnedFx[fk]) {
      _ssReleaseFxKind(fk, isScrubbing);
      anyMutation = true;
    }
  }

  // --- C. Reconcile Color Recipe ---
  if (_ssWantRecipeBlock) {
    if (_ssActiveRecipeBlockId !== _ssWantRecipeBlock.id) {
      _ssApplyRecipeBlock(_ssWantRecipeBlock, isScrubbing);
      anyMutation = true;
    }
  } else if (_ssOwnedRecipe) {
    _ssReleaseRecipe(isScrubbing);
    anyMutation = true;
  }

  // --- D. Reconcile Quick Look ---
  if (_ssWantLookBlock) {
    if (_ssActiveLookBlockId !== _ssWantLookBlock.id) {
      _ssApplyLookBlock(_ssWantLookBlock);
      anyMutation = true;
    }
  } else if (_ssOwnedLook) {
    _ssReleaseLook();
    anyMutation = true;
  }

  // --- E. Reconcile Group Mixer Overrides (0-Alloc!) ---
  if (_ssOwnedMixerKeys.size > 0) {
    _ssDropMixerLen = 0;
    _ssOwnedMixerKeys.forEach(_ssCollectDropMixer);
    for (let d = 0; d < _ssDropMixerLen; d++) {
      const gk = _ssDropMixerBuf[d];
      _ssDropMixerBuf[d] = null;
      _ssReleaseSingleMixerKey(gk);
      anyMutation = true;
    }
  }
  for (let m = 0; m < _ssWantMixerLen; m++) {
    const gk = _ssWantMixerKeys[m];
    const blk = _ssWantMixerBlocks[m];
    _ssWantMixerKeys[m] = null;
    _ssWantMixerBlocks[m] = null;
    if (_ssActiveMixerBlockId[gk] !== blk.id) {
      _ssApplyMixerBlock(gk, blk);
      anyMutation = true;
    }
  }

  if (anyMutation) {
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
  }
}

function playSuperScene(fromStart = false) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const sc = getActiveSuperScene();
  if (!sc) return false;
  if (fromStart) {
    superSceneRt.playheadSec = 0;
    superSceneRt.prevPlayheadSec = 0;
    _ssFiredMacroIds.clear();
  }
  const hasAudio = !!(typeof audioEl !== "undefined" && audioEl && audioEl.src);
  if (hasAudio) {
    superSceneRt.clockMode = "audio";
    const maxAudioT = (Number.isFinite(audioEl.duration) && audioEl.duration > 0) ? audioEl.duration : sc.durationSec;
    try {
      audioEl.currentTime = clamp(superSceneRt.playheadSec, 0, maxAudioT);
      if (typeof appPlayerAudioBridge !== "undefined" && appPlayerAudioBridge && appPlayerAudioBridge.ctx && appPlayerAudioBridge.ctx.state === "suspended") {
        appPlayerAudioBridge.ctx.resume();
      }
      const p = audioEl.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => { superSceneRt.clockMode = "internal"; });
      }
    } catch (e) {
      superSceneRt.clockMode = "internal";
    }
    const btnP = $("#btnAudioPlay");
    if (btnP) { btnP.textContent = "⏸ Jeda"; btnP.setAttribute("aria-pressed", "true"); }
  } else {
    superSceneRt.clockMode = "internal";
  }

  superSceneRt.playing = true;
  superSceneRt.lastClockMs = (typeof activeNowMs !== "undefined" && activeNowMs) ? activeNowMs : performance.now();
  superSceneRt.prevPlayheadSec = superSceneRt.playheadSec;
  if (fromStart) {
    _ssSyncMacroFiredSetForScrub(sc, superSceneRt.playheadSec);
  }
  // Evaluasi segera: _ssFiredMacroIds menjaga agar macro yang sudah terpicu sebelum Pause
  // TIDAK pernah double-fire saat Resume, sementara macro tepat di posisi scrub/start tetap terpicu 1×!
  superSceneRt.firstForwardTick = true;
  _evaluateSuperSceneAt(sc, superSceneRt.playheadSec, superSceneRt.playheadSec, superSceneRt.lastClockMs, true, false);
  superSceneRt.firstForwardTick = false;

  syncSuperSceneUI(true);
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return true;
}

function pauseSuperScene() {
  if (!superSceneRt.playing) return false;
  superSceneRt.playing = false;
  if (superSceneRt.clockMode === "audio" && typeof audioEl !== "undefined" && audioEl && !audioEl.paused) {
    try { audioEl.pause(); } catch (e) {}
    const btnP = $("#btnAudioPlay");
    if (btnP) { btnP.textContent = "▶ Putar"; btnP.setAttribute("aria-pressed", "false"); }
  }
  syncSuperSceneUI(true);
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  return true;
}

function toggleSuperScenePlay() {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  if (superSceneRt.playing) return pauseSuperScene();
  return playSuperScene(false);
}

function stopSuperScene(syncUi = true, instant = false) {
  if (syncUi && !instant && _ssHasAnyOwned() &&
      ((typeof faderBlind !== "undefined" && faderBlind) || (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed))) {
    pauseSuperScene();
    if (typeof showToast === "function") {
      showToast("⏸ Super Scene dijeda — Commit/Batalkan Blind atau Scene Master dulu sebelum Stop penuh agar staging tidak tertimpa.", "warn");
    }
    return false;
  }
  superSceneRt.playing = false;
  superSceneRt.playheadSec = 0;
  superSceneRt.prevPlayheadSec = 0;
  superSceneRt.firstForwardTick = false;
  superSceneRt.lastStatusSecInt = -1;
  _ssFiredMacroIds.clear();

  if (superSceneRt.clockMode === "audio" && typeof audioEl !== "undefined" && audioEl && audioEl.src) {
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch (e) {}
    const btnP = $("#btnAudioPlay");
    if (btnP) { btnP.textContent = "▶ Putar"; btnP.setAttribute("aria-pressed", "false"); }
  }
  _ssReleaseAllOwned(!!instant);
  if (syncUi) {
    syncSuperSceneUI(true);
    if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  }
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return true;
}

function scrubSuperSceneTo(sec, opts = null) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const sc = getActiveSuperScene();
  if (!sc) return false;
  const dur = Math.max(1, sc.durationSec || 60);
  const targetSec = clamp(Number(sec) || 0, 0, dur);
  const prevScrub = superSceneRt.scrubbing;
  superSceneRt.scrubbing = true;
  superSceneRt.playheadSec = targetSec;
  superSceneRt.prevPlayheadSec = targetSec;
  superSceneRt.lastClockMs = (typeof activeNowMs !== "undefined" && activeNowMs) ? activeNowMs : performance.now();

  if (typeof audioEl !== "undefined" && audioEl && audioEl.src && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
    try {
      audioEl.currentTime = clamp(targetSec, 0, audioEl.duration);
    } catch (e) {}
  }

  // ANTI-SPAM SCRUBBING: 0 macro ditembak saat scrub; reset fired set sesuai posisi baru!
  _ssSyncMacroFiredSetForScrub(sc, targetSec);
  _evaluateSuperSceneAt(sc, targetSec, targetSec, superSceneRt.lastClockMs, false, true);
  superSceneRt.scrubbing = prevScrub;

  if (!(opts && opts.skipUi)) {
    _ssSyncTransportReadoutOnly();
    drawSuperSceneTimeline(true);
  }
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return true;
}

function scrubSuperSceneNorm(norm01) {
  const sc = getActiveSuperScene();
  if (!sc) return false;
  const n = clamp(Number(norm01) || 0, 0, 1);
  return scrubSuperSceneTo(n * Math.max(1, sc.durationSec || 60));
}

// HOT-LOOP 60FPS — dipanggil dari animateLoop(nowMs) & runBackgroundDmxStep()
function tickSuperScene(nowMs) {
  if (!superSceneRt.playing) return;
  const sc = getActiveSuperScene();
  if (!sc) { stopSuperScene(true, true); return; }

  const dur = Math.max(1, sc.durationSec || 60);
  const prevSec = superSceneRt.playheadSec;
  let curSec = prevSec;

  if (superSceneRt.clockMode === "audio" && typeof audioEl !== "undefined" && audioEl && audioEl.src && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
    curSec = audioEl.currentTime;
  } else {
    const dtMs = superSceneRt.lastClockMs > 0 ? clamp(nowMs - superSceneRt.lastClockMs, 0, 250) : 16;
    curSec = prevSec + dtMs * 0.001;
  }
  superSceneRt.lastClockMs = nowMs;

  if (curSec >= dur) {
    // Jika Blind atau Scene Master ARMED aktif, tahan playhead di ujung durasi tanpa memanggil stopSuperScene()
    // agar _ssReleaseAllOwned() tidak memutasi workspace staging (state.colorRecipes/phaser/pixelMap/groupMasters)!
    if ((typeof faderBlind !== "undefined" && faderBlind) || (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed)) {
      superSceneRt.playheadSec = dur;
      superSceneRt.prevPlayheadSec = dur;
      return;
    }
    // Cek macro tepat di ujung durasi sebelum wrap/stop
    _evaluateSuperSceneAt(sc, prevSec, dur, nowMs, true, false);
    if (sc.loop) {
      const wrapped = curSec % dur;
      _ssFiredMacroIds.clear();
      superSceneRt.playheadSec = wrapped;
      superSceneRt.prevPlayheadSec = 0;
      superSceneRt.firstForwardTick = true;
      if (superSceneRt.clockMode === "audio" && typeof audioEl !== "undefined" && audioEl && audioEl.src) {
        try { audioEl.currentTime = wrapped; } catch (e) {}
      }
      _evaluateSuperSceneAt(sc, 0, wrapped, nowMs, true, false);
      superSceneRt.firstForwardTick = false;
    } else {
      stopSuperScene(true, false);
      return;
    }
  } else {
    // Deteksi lompatan mundur eksternal (misal user geser audioSeek bar) -> anti-spam macro!
    if (curSec < prevSec - 0.12) {
      _ssSyncMacroFiredSetForScrub(sc, curSec);
      superSceneRt.playheadSec = curSec;
      superSceneRt.prevPlayheadSec = curSec;
      _evaluateSuperSceneAt(sc, curSec, curSec, nowMs, false, true);
    } else {
      superSceneRt.playheadSec = curSec;
      _evaluateSuperSceneAt(sc, prevSec, curSec, nowMs, true, false);
      superSceneRt.prevPlayheadSec = curSec;
      superSceneRt.firstForwardTick = false;
    }
  }

  // Throttled UI updates (0 DOM churn tiap frame!)
  const tenth = Math.floor(superSceneRt.playheadSec * 10);
  if (tenth !== superSceneRt.lastReadoutTenth) {
    superSceneRt.lastReadoutTenth = tenth;
    _ssSyncTransportReadoutOnly();
  }
  const secInt = Math.floor(superSceneRt.playheadSec);
  if (secInt !== superSceneRt.lastStatusSecInt) {
    superSceneRt.lastStatusSecInt = secInt;
    if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  }
  if ((typeof activeTab === "undefined" || activeTab === "cue") && (nowMs - superSceneRt.lastCanvasDrawMs >= 50)) {
    superSceneRt.lastCanvasDrawMs = nowMs;
    if (superSceneRt.followPlayhead && !_ssGesture.active) {
      const cv = $("#ssTimelineCanvas");
      if (cv) {
        const viewW = Math.max(120, (cv.clientWidth || 320) - SS_GUTTER_PX);
        const visSec = viewW / Math.max(4, superSceneRt.zoomPxPerSec);
        if (superSceneRt.playheadSec < superSceneRt.scrollLeftSec || superSceneRt.playheadSec > superSceneRt.scrollLeftSec + visSec * 0.88) {
          superSceneRt.scrollLeftSec = Math.max(0, superSceneRt.playheadSec - visSec * 0.15);
        }
      }
    }
    drawSuperSceneTimeline(false);
  }
}

// ============================================================================
// 5. AUTO-ISI TRACK DARI ANALISA AUDIO (PENGGANTI LEGACY AUTO-SHOW)
// ============================================================================

function populateSuperSceneFromAudioAnalysis(estBpm, segments, trackName = "", durationSec = 0) {
  const sc = getActiveSuperScene();
  if (!sc || !Array.isArray(segments) || !segments.length) return false;
  if (_ssHasAnyOwned() && _ssIsStagingActive()) {
    if (typeof showToast === "function") showToast("Commit/Batalkan Blind atau Scene Master dulu sebelum Auto-Isi Super Scene.", "warn");
    return false;
  }
  if (typeof pushUndo === "function") pushUndo();
  if (superSceneRt.playing || _ssHasAnyOwned()) stopSuperScene(false, true);

  sc.bpm = Math.round(clamp(Number(estBpm) || 120, 40, 240));
  if (trackName) sc.audioName = String(trackName).slice(0, 80);

  // Pastikan minimal 4 track terstruktur tersedia
  const ensureTrack = (idx, fallbackName) => {
    while (sc.tracks.length <= idx) {
      sc.tracks.push({ id: "trk_" + Date.now().toString(36) + "_" + sc.tracks.length, name: fallbackName, muted: false, solo: false, blocks: [] });
    }
    return sc.tracks[idx];
  };
  const trCue = ensureTrack(0, "Cue / Scene");
  const trFx  = ensureTrack(1, "FX / Visual");
  const trCol = ensureTrack(2, "Color & Mixer");
  const trMac = ensureTrack(3, "Macro / Impact");

  trFx.blocks = [];
  trCol.blocks = [];
  trMac.blocks = [];

  const toHex2 = (n) => clamp(Math.round(Number(n) || 0), 0, 255).toString(16).padStart(2, "0");
  const bk = typeof getActiveCueBank === "function" ? getActiveCueBank() : null;
  const cueBtns = (bk && Array.isArray(bk.buttons)) ? bk.buttons : [];
  const pmPresets = typeof getAllPixelMapPresets === "function" ? getAllPixelMapPresets() : [];
  const phPresets = typeof getAllPhaserPresets === "function" ? getAllPhaserPresets() : [];

  let maxEnd = durationSec > 0 ? durationSec : 30;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg) continue;
    const t0 = Number(Math.max(0, Number(seg.tSec) || 0).toFixed(2));
    const nextT = (i + 1 < segments.length)
      ? Math.max(t0 + 1, Number(segments[i + 1].tSec) || (t0 + 8))
      : Math.max(t0 + 8, durationSec || (t0 + 12));
    const dur = Number(Math.max(SS_MIN_BLOCK_DUR, nextT - t0).toFixed(2));
    if (t0 + dur > maxEnd) maxEnd = t0 + dur;

    const lblLow = String(seg.label || "").toLowerCase();
    const isDrop = lblLow.includes("drop") || lblLow.includes("reff");
    const isBuild = lblLow.includes("build");

    // Track 1: Link ke Cue bertag AI yang cocok jika operator punya
    if (cueBtns.length > 0 && trCue.blocks.length < 32) {
      const wantTag = isDrop ? "drop" : (isBuild ? "build" : (lblLow.includes("intro") ? "intro" : "calm"));
      const matchedCue = cueBtns.find((c) => c && c.aiTag === wantTag);
      if (matchedCue) {
        trCue.blocks.push({
          id: "ssb_a_c_" + (i + 1),
          kind: "cue",
          refId: matchedCue.id,
          label: matchedCue.name || seg.label,
          startSec: t0,
          durSec: dur,
          color: SS_BLOCK_KIND_META.cue.color,
          params: {}
        });
      }
    }

    // Track 2: FX Gerakan / Phaser / PixelMap
    if (isDrop && pmPresets.length && (i % 3 === 0)) {
      const pm = pmPresets[i % pmPresets.length];
      trFx.blocks.push({
        id: "ssb_a_pm_" + (i + 1),
        kind: "pixelmap",
        refId: pm.id,
        label: seg.label || pm.name,
        startSec: t0,
        durSec: dur,
        color: SS_BLOCK_KIND_META.pixelmap.color,
        params: {}
      });
    } else if (isBuild && phPresets.length) {
      const ph = phPresets[i % phPresets.length];
      trFx.blocks.push({
        id: "ssb_a_ph_" + (i + 1),
        kind: "phaser",
        refId: ph.id,
        label: seg.label || ph.name,
        startSec: t0,
        durSec: dur,
        color: SS_BLOCK_KIND_META.phaser.color,
        params: {}
      });
    } else if (seg.pat && seg.pat !== "none") {
      trFx.blocks.push({
        id: "ssb_a_fx_" + (i + 1),
        kind: "fx",
        refId: seg.pat,
        label: seg.label || seg.pat,
        startSec: t0,
        durSec: dur,
        color: SS_BLOCK_KIND_META.fx.color,
        params: { fxKind: "beam", patternKey: seg.pat, speedMul: Number(seg.speed) || 1 }
      });
    }

    // Track 3: Color Recipe dari warna wheel segmen
    const slot = typeof resolveBeamWheelSlot === "function" ? resolveBeamWheelSlot(seg.col ?? 0) : null;
    const rgb = (slot && Array.isArray(slot.rgb)) ? slot.rgb : [255, 160, 40];
    const hexA = "#" + toHex2(rgb[0]) + toHex2(rgb[1]) + toHex2(rgb[2]);
    const hexB = isDrop ? "#00e5ff" : (isBuild ? "#f43f5e" : "#a855f7");
    trCol.blocks.push({
      id: "ssb_a_rc_" + (i + 1),
      kind: "recipe",
      refId: "custom",
      label: (slot && slot.name) ? slot.name : seg.label,
      startSec: t0,
      durSec: dur,
      color: hexA,
      params: { presetKey: "custom", colA: hexA, colB: hexB }
    });

    // Track 4: Strobe / Chase accent saat Drop
    if (seg.strobe || (isDrop && seg.chase)) {
      trMac.blocks.push({
        id: "ssb_a_mx_" + (i + 1),
        kind: "mixer",
        refId: "beam",
        label: seg.strobe ? "Strobe Hit" : "Drop Accent",
        startSec: t0,
        durSec: Math.min(dur, 4),
        color: SS_BLOCK_KIND_META.mixer.color,
        params: { groupKey: "beam", strobe: seg.strobe ? 140 : 0, pct: 100 }
      });
    }
  }

  sc.durationSec = Math.max(16, Math.ceil(maxEnd + 2));
  superSceneRt.playheadSec = 0;
  superSceneRt.scrollLeftSec = 0;
  superSceneRt.selectedBlockId = "";
  if (typeof persist === "function") persist(true);
  syncSuperSceneUI(true);
  return true;
}

// ============================================================================
// 6. CRUD SUPER SCENE, TRACK & BLOK (DILINDUNGI guardLiveLocked)
// ============================================================================

function createSuperScene(name = "") {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Buat Super Scene")) return null;
  if (_ssHasAnyOwned() && _ssIsStagingActive()) {
    if (typeof showToast === "function") showToast("Commit/Batalkan Blind atau Scene Master dulu sebelum membuat Super Scene baru.", "warn");
    return null;
  }
  if (!Array.isArray(state.superScenes)) state.superScenes = [];
  if (state.superScenes.length >= SS_MAX_SCENES) {
    if (typeof showToast === "function") showToast(`Maksimal ${SS_MAX_SCENES} Super Scene.`, "warn");
    return null;
  }
  if (typeof pushUndo === "function") pushUndo();
  if (superSceneRt.playing || _ssHasAnyOwned()) stopSuperScene(false, true);
  const id = "ss_" + Date.now().toString(36) + "_" + (state.superScenes.length + 1);
  const cleanName = (typeof name === "string" && name.trim()) ? name.trim().slice(0, 32) : ("Super Scene " + (state.superScenes.length + 1));
  const sc = typeof makeDefaultSuperScene === "function" ? makeDefaultSuperScene(id, cleanName) : {
    id, name: cleanName, audioName: "", bpm: state.bpm || 120, durationSec: 60, loop: false, snapBeat: true,
    tracks: [{ id: "trk_1", name: "Cue / Scene", muted: false, solo: false, blocks: [] }]
  };
  sc.bpm = state.bpm || 120;
  state.superScenes.push(sc);
  state.activeSuperSceneId = sc.id;
  superSceneRt.selectedBlockId = "";
  superSceneRt.selectedTrackId = sc.tracks[0].id;
  if (typeof persist === "function") persist();
  syncSuperSceneUI(true);
  if (typeof showToast === "function") showToast(`🎬 "${sc.name}" dibuat!`, "ok");
  return sc;
}

function renameActiveSuperScene() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Nama Super Scene")) return false;
  const sc = getActiveSuperScene();
  if (!sc) return false;
  const next = (typeof prompt === "function") ? prompt("Nama baru Super Scene:", sc.name) : null;
  if (!next || !next.trim()) return false;
  if (typeof pushUndo === "function") pushUndo();
  sc.name = next.trim().slice(0, 32);
  if (typeof persist === "function") persist();
  syncSuperSceneUI(false);
  return true;
}

function deleteActiveSuperScene() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Super Scene")) return false;
  if (_ssHasAnyOwned() && _ssIsStagingActive()) {
    if (typeof showToast === "function") showToast("Commit/Batalkan Blind atau Scene Master dulu sebelum menghapus Super Scene.", "warn");
    return false;
  }
  if (!Array.isArray(state.superScenes) || state.superScenes.length <= 1) {
    if (typeof showToast === "function") showToast("Minimal 1 Super Scene harus ada.", "warn");
    return false;
  }
  const sc = getActiveSuperScene();
  if (!sc) return false;
  if (typeof pushUndo === "function") pushUndo();
  if (superSceneRt.playing || _ssHasAnyOwned()) stopSuperScene(false, true);
  state.superScenes = state.superScenes.filter((s) => s && s.id !== sc.id);
  state.activeSuperSceneId = state.superScenes[0].id;
  superSceneRt.selectedBlockId = "";
  if (typeof persist === "function") persist();
  syncSuperSceneUI(true);
  if (typeof showToast === "function") showToast(`🗑 "${sc.name}" dihapus.`, "info");
  return true;
}

function addSuperSceneTrack(name = "") {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Tambah Track Super Scene")) return null;
  const sc = getActiveSuperScene();
  if (!sc) return null;
  if (sc.tracks.length >= SS_MAX_TRACKS) {
    if (typeof showToast === "function") showToast(`Maksimal ${SS_MAX_TRACKS} Track per Super Scene.`, "warn");
    return null;
  }
  if (typeof pushUndo === "function") pushUndo();
  const tr = {
    id: "trk_" + Date.now().toString(36) + "_" + (sc.tracks.length + 1),
    name: (typeof name === "string" && name.trim()) ? name.trim().slice(0, 24) : ("Track " + (sc.tracks.length + 1)),
    muted: false,
    solo: false,
    blocks: []
  };
  sc.tracks.push(tr);
  superSceneRt.selectedTrackId = tr.id;
  if (typeof persist === "function") persist();
  syncSuperSceneUI(true);
  return tr;
}

function toggleSuperSceneTrackMute(trackId) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const sc = getActiveSuperScene();
  if (!sc) return false;
  const tr = sc.tracks.find((t) => t && t.id === trackId);
  if (!tr) return false;
  tr.muted = !tr.muted;
  _ssReevalIfActiveNow(sc);
  if (typeof persist === "function") persist();
  drawSuperSceneTimeline(true);
  return true;
}

function toggleSuperSceneTrackSolo(trackId) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const sc = getActiveSuperScene();
  if (!sc) return false;
  const tr = sc.tracks.find((t) => t && t.id === trackId);
  if (!tr) return false;
  tr.solo = !tr.solo;
  _ssReevalIfActiveNow(sc);
  if (typeof persist === "function") persist();
  drawSuperSceneTimeline(true);
  return true;
}

function _ssDefaultRefForKind(kind) {
  if (kind === "cue") {
    const bk = typeof getActiveCueBank === "function" ? getActiveCueBank() : null;
    if (bk && bk.buttons && bk.buttons.length) return { refId: bk.buttons[0].id, label: bk.buttons[0].name || "Cue 1", params: {} };
    return { refId: "", label: "Pilih Cue", params: {} };
  }
  if (kind === "fx") {
    return { refId: "ballyhoo", label: "Ballyhoo", params: { fxKind: "beam", patternKey: "ballyhoo", speedMul: 1 } };
  }
  if (kind === "phaser") {
    const list = typeof getAllPhaserPresets === "function" ? getAllPhaserPresets() : [];
    if (list.length) return { refId: list[0].id, label: list[0].name || "Phaser", params: {} };
    return { refId: "", label: "Phaser", params: {} };
  }
  if (kind === "pixelmap") {
    const list = typeof getAllPixelMapPresets === "function" ? getAllPixelMapPresets() : [];
    if (list.length) return { refId: list[0].id, label: list[0].name || "PixelMap", params: {} };
    return { refId: "", label: "PixelMap", params: {} };
  }
  if (kind === "macro") {
    const list = (state && Array.isArray(state.macros)) ? state.macros : [];
    if (list.length) return { refId: list[0].id, label: list[0].name || "Macro", params: {} };
    return { refId: "", label: "Pilih Macro", params: {} };
  }
  if (kind === "recipe") {
    const rp = (typeof RECIPE_COLOR_PRESETS !== "undefined" && RECIPE_COLOR_PRESETS.length) ? RECIPE_COLOR_PRESETS[0] : { key: "custom", label: "Recipe", colA: "#ff7a14", colB: "#00e5ff" };
    return { refId: rp.key, label: rp.label, params: { presetKey: rp.key, colA: rp.colA, colB: rp.colB } };
  }
  if (kind === "mixer") {
    return { refId: "beam", label: "Mix BEAM", params: { groupKey: "beam", pct: 100, hue: 0, sat: 100, strobe: 0, mute: false } };
  }
  if (kind === "look") {
    return { refId: "hype", label: "Hype", params: {} };
  }
  return { refId: "", label: "Blok", params: {} };
}

function addSuperSceneBlock(kind = "cue", opts = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Tambah Blok Super Scene")) return null;
  const sc = getActiveSuperScene();
  if (!sc) return null;
  const o = (opts && typeof opts === "object") ? opts : {};
  const cleanKind = SS_BLOCK_KIND_META[kind] ? kind : "cue";
  let tr = (o.trackId && sc.tracks.find((t) => t && t.id === o.trackId)) ||
           (superSceneRt.selectedTrackId && sc.tracks.find((t) => t && t.id === superSceneRt.selectedTrackId)) ||
           sc.tracks[0];
  if (!tr) return null;
  if (tr.blocks.length >= SS_MAX_BLOCKS_PER_TRACK) {
    if (typeof showToast === "function") showToast(`Maksimal ${SS_MAX_BLOCKS_PER_TRACK} blok per track.`, "warn");
    return null;
  }
  if (typeof pushUndo === "function") pushUndo();
  const def = _ssDefaultRefForKind(cleanKind);
  const startRaw = Number.isFinite(Number(o.startSec)) ? Number(o.startSec) : superSceneRt.playheadSec;
  const startSec = o.noSnap ? Number(Math.max(0, startRaw).toFixed(2)) : snapSuperSceneTime(startRaw, sc);
  const durSec = Number(clamp(Number(o.durSec ?? (cleanKind === "macro" ? 1.0 : 4.0)), SS_MIN_BLOCK_DUR, 3600).toFixed(2));
  const blk = {
    id: "ssb_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
    kind: cleanKind,
    refId: typeof o.refId === "string" ? o.refId : def.refId,
    label: typeof o.label === "string" && o.label.trim() ? o.label.trim().slice(0, 32) : def.label,
    startSec,
    durSec,
    color: (typeof o.color === "string" && o.color) ? o.color : SS_BLOCK_KIND_META[cleanKind].color,
    params: (o.params && typeof o.params === "object") ? Object.assign({}, def.params, o.params) : def.params
  };
  tr.blocks.push(blk);
  tr.blocks.sort((a, b) => a.startSec - b.startSec);
  if (blk.startSec + blk.durSec > sc.durationSec) {
    sc.durationSec = Math.ceil(blk.startSec + blk.durSec + 4);
  }
  superSceneRt.selectedTrackId = tr.id;
  superSceneRt.selectedBlockId = blk.id;
  if (typeof persist === "function") persist();
  syncSuperSceneUI(true);
  return blk;
}

function moveSuperSceneBlock(blockId, newStartSec, opts = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Geser Blok Super Scene")) return false;
  const sc = getActiveSuperScene();
  const found = _ssFindBlockAndTrack(sc, blockId);
  if (!found) return false;
  const o = opts || {};
  if (!o.skipUndo && typeof pushUndo === "function") pushUndo();
  const cleanStart = o.noSnap
    ? Number(Math.max(0, Number(newStartSec) || 0).toFixed(2))
    : snapSuperSceneTime(Math.max(0, Number(newStartSec) || 0), sc);
  found.block.startSec = cleanStart;
  if (cleanStart + found.block.durSec > sc.durationSec) {
    sc.durationSec = Math.ceil(cleanStart + found.block.durSec + 4);
  }
  if (!o.skipSort) found.track.blocks.sort((a, b) => a.startSec - b.startSec);
  if (!o.skipPersist && typeof persist === "function") persist();
  if (!o.skipUi) syncSuperSceneUI(true);
  return true;
}

function trimSuperSceneBlock(blockId, newStartSec, newDurSec, opts = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Trim Blok Super Scene")) return false;
  const sc = getActiveSuperScene();
  const found = _ssFindBlockAndTrack(sc, blockId);
  if (!found) return false;
  const o = opts || {};
  if (!o.skipUndo && typeof pushUndo === "function") pushUndo();
  const cleanStart = o.noSnap
    ? Number(Math.max(0, Number(newStartSec) || 0).toFixed(2))
    : snapSuperSceneTime(Math.max(0, Number(newStartSec) || 0), sc);
  const cleanDur = Number(clamp(Number(newDurSec) || SS_MIN_BLOCK_DUR, SS_MIN_BLOCK_DUR, 3600).toFixed(2));
  found.block.startSec = cleanStart;
  found.block.durSec = cleanDur;
  if (cleanStart + cleanDur > sc.durationSec) {
    sc.durationSec = Math.ceil(cleanStart + cleanDur + 4);
  }
  if (!o.skipSort) found.track.blocks.sort((a, b) => a.startSec - b.startSec);
  if (!o.skipPersist && typeof persist === "function") persist();
  if (!o.skipUi) syncSuperSceneUI(true);
  return true;
}

function duplicateSelectedSuperSceneBlock() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Duplikat Blok Super Scene")) return null;
  const sc = getActiveSuperScene();
  const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
  if (!found) return null;
  const b = found.block;
  return addSuperSceneBlock(b.kind, {
    trackId: found.track.id,
    refId: b.refId,
    label: b.label,
    startSec: b.startSec + b.durSec,
    durSec: b.durSec,
    color: b.color,
    params: Object.assign({}, b.params || {})
  });
}

function deleteSelectedSuperSceneBlock() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Blok Super Scene")) return false;
  const sc = getActiveSuperScene();
  const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
  if (!found) return false;
  if (typeof pushUndo === "function") pushUndo();
  found.track.blocks.splice(found.blockIdx, 1);
  superSceneRt.selectedBlockId = "";
  _ssReevalIfActiveNow(sc);
  if (typeof persist === "function") persist();
  syncSuperSceneUI(true);
  return true;
}

// ============================================================================
// 7. KANVAS MULTI-TRACK TIMELINE & GESTUR SENTUH LAYAR 6 INCI
// ============================================================================

function _ssSyncTransportReadoutOnly() {
  const sc = getActiveSuperScene();
  const dur = (sc && sc.durationSec > 0) ? sc.durationSec : 60;
  const rd = $("#ssTimeReadout");
  if (rd) rd.textContent = _ssFormatTime(superSceneRt.playheadSec);
  const trk = $("#ssScrubTrack");
  if (trk && typeof setHorizontalTrackVisual === "function") {
    setHorizontalTrackVisual(trk, Math.round(clamp(superSceneRt.playheadSec / dur, 0, 1) * 1000), 1000);
  }
}

function drawSuperSceneTimeline(force = false) {
  const cv = $("#ssTimelineCanvas");
  if (!cv || typeof cv.getContext !== "function") return;
  const sc = getActiveSuperScene();
  if (!sc) return;

  const trackCount = sc.tracks.length;
  const desiredH = SS_RULER_H + Math.max(2, trackCount) * SS_TRACK_H + 6;
  const cssW = Math.max(260, cv.clientWidth || 340);
  const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(desiredH * dpr);

  if (cv.width !== targetW || cv.height !== targetH) {
    cv.width = targetW;
    cv.height = targetH;
    cv.style.height = desiredH + "px";
  }

  const ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.scale(dpr, dpr);

  const pxPerSec = Math.max(4, superSceneRt.zoomPxPerSec);
  const scrollSec = Math.max(0, superSceneRt.scrollLeftSec);
  const timelineW = cssW - SS_GUTTER_PX;
  const dur = Math.max(8, sc.durationSec || 60);
  const bpm = clamp(Number(sc.bpm || (state && state.bpm) || 120), 40, 240);
  const beatSec = 60 / bpm;

  // Background
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, cssW, desiredH);

  // Top Ruler & Waveform Band
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(SS_GUTTER_PX, 0, timelineW, SS_RULER_H);
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, SS_GUTTER_PX, SS_RULER_H);

  ctx.strokeStyle = "rgba(148,163,184,0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, SS_RULER_H + 0.5);
  ctx.lineTo(cssW, SS_RULER_H + 0.5);
  ctx.moveTo(SS_GUTTER_PX + 0.5, 0);
  ctx.lineTo(SS_GUTTER_PX + 0.5, desiredH);
  ctx.stroke();

  // Gutter header text
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 9px ui-monospace, monospace";
  ctx.textBaseline = "middle";
  ctx.fillText(_ssWaveReady ? "🎵 WAVE" : "⏱ GRID", 6, 14);
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(bpm + " BPM", 6, 30);

  // Clip timeline viewport
  ctx.save();
  ctx.beginPath();
  ctx.rect(SS_GUTTER_PX, 0, timelineW, desiredH);
  ctx.clip();

  // 1. Beat Grid Lines + Ruler Time Labels
  const visEndSec = scrollSec + timelineW / pxPerSec;
  const secStep = pxPerSec >= 24 ? 2 : (pxPerSec >= 10 ? 5 : 10);
  const firstBeat = Math.floor(scrollSec / beatSec);
  const lastBeat = Math.ceil(visEndSec / beatSec);
  const drawEveryBeats = (beatSec * pxPerSec < 8) ? 4 : 1;

  for (let bIdx = firstBeat; bIdx <= lastBeat; bIdx += drawEveryBeats) {
    const t = bIdx * beatSec;
    if (t < 0 || t > dur + 4) continue;
    const x = SS_GUTTER_PX + (t - scrollSec) * pxPerSec;
    const isBar = (bIdx % 4 === 0);
    ctx.strokeStyle = isBar ? "rgba(148,163,184,0.2)" : "rgba(148,163,184,0.07)";
    ctx.beginPath();
    ctx.moveTo(x + 0.5, SS_RULER_H);
    ctx.lineTo(x + 0.5, desiredH);
    ctx.stroke();
  }

  ctx.fillStyle = "#94a3b8";
  ctx.font = "9px ui-monospace, monospace";
  ctx.textBaseline = "top";
  const firstTick = Math.floor(scrollSec / secStep) * secStep;
  for (let t = firstTick; t <= visEndSec + secStep; t += secStep) {
    if (t < 0) continue;
    const x = SS_GUTTER_PX + (t - scrollSec) * pxPerSec;
    ctx.fillStyle = "rgba(148,163,184,0.35)";
    ctx.fillRect(x, 0, 1, 8);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(_ssFormatTimeShort(t), x + 3, 2);
  }

  // 2. Audio Waveform (RAM-only Float32Array, 0 allocations!)
  if (_ssWaveReady && _ssWaveDurationSec > 0) {
    const midY = 27;
    const halfH = 13;
    ctx.fillStyle = "rgba(34, 211, 238, 0.55)";
    const pixStart = Math.max(0, Math.floor((0 - scrollSec) * pxPerSec));
    const pixEnd = Math.min(timelineW, Math.ceil((_ssWaveDurationSec - scrollSec) * pxPerSec));
    for (let px = pixStart; px < pixEnd; px++) {
      const t = scrollSec + px / pxPerSec;
      const bin = Math.floor((t / _ssWaveDurationSec) * SS_WAVE_BINS);
      if (bin < 0 || bin >= SS_WAVE_BINS) continue;
      const yTop = midY - _ssWaveMax[bin] * halfH;
      const yBot = midY - _ssWaveMin[bin] * halfH;
      ctx.fillRect(SS_GUTTER_PX + px, yTop, 1, Math.max(1, yBot - yTop));
    }
  } else {
    ctx.fillStyle = "rgba(100,116,139,0.28)";
    ctx.fillRect(SS_GUTTER_PX + 4, 27, timelineW - 8, 1);
  }

  // 3. Track Lanes & Blocks
  let anySolo = false;
  for (let ti = 0; ti < trackCount; ti++) {
    if (sc.tracks[ti] && sc.tracks[ti].solo) { anySolo = true; break; }
  }

  for (let ti = 0; ti < trackCount; ti++) {
    const tr = sc.tracks[ti];
    const y0 = SS_RULER_H + ti * SS_TRACK_H;
    const isSelTrack = tr.id === superSceneRt.selectedTrackId;
    const isSilenced = tr.muted || (anySolo && !tr.solo);

    ctx.fillStyle = isSelTrack ? "rgba(56,189,248,0.08)" : (ti % 2 === 0 ? "rgba(15,23,42,0.55)" : "rgba(15,23,42,0.32)");
    ctx.fillRect(SS_GUTTER_PX, y0, timelineW, SS_TRACK_H);
    ctx.strokeStyle = "rgba(148,163,184,0.12)";
    ctx.beginPath();
    ctx.moveTo(SS_GUTTER_PX, y0 + SS_TRACK_H + 0.5);
    ctx.lineTo(cssW, y0 + SS_TRACK_H + 0.5);
    ctx.stroke();

    const blocks = tr.blocks || [];
    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi];
      if (!b) continue;
      const bx = SS_GUTTER_PX + (b.startSec - scrollSec) * pxPerSec;
      const bw = Math.max(b.kind === "macro" ? 18 : 14, b.durSec * pxPerSec);
      if (bx + bw < SS_GUTTER_PX - 4 || bx > cssW + 4) continue;

      const by = y0 + 4;
      const bh = SS_TRACK_H - 8;
      const meta = SS_BLOCK_KIND_META[b.kind] || SS_BLOCK_KIND_META.cue;
      const isSelected = b.id === superSceneRt.selectedBlockId;
      const isOrphan = isSuperSceneBlockOrphan(b);
      const isActiveNow = superSceneRt.playing && !isSilenced && b.kind !== "macro" &&
        superSceneRt.playheadSec >= b.startSec && superSceneRt.playheadSec < (b.startSec + b.durSec);

      ctx.save();
      ctx.globalAlpha = isSilenced ? 0.35 : 0.92;
      ctx.fillStyle = b.color || meta.color;
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.fill();

      // Active glow / selected border / orphan warning
      if (isActiveNow) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      } else if (isSelected) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
        // Handle trim kiri & kanan ramah jempol
        ctx.fillStyle = "#fde047";
        ctx.fillRect(bx, by, 4, bh);
        ctx.fillRect(bx + bw - 4, by, 4, bh);
      } else if (isOrphan) {
        ctx.setLineDash([3, 2]);
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
        ctx.setLineDash([]);
      }

      // Label blok
      ctx.globalAlpha = isSilenced ? 0.5 : 1;
      ctx.fillStyle = "#0b1120";
      ctx.fillRect(bx + 1, by + 1, Math.min(bw - 2, 16), bh - 2);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 9.5px Inter, system-ui, sans-serif";
      ctx.textBaseline = "middle";
      const lbl = (isOrphan ? "⚠ " : "") + _ssResolveBlockDisplayLabel(b);
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 2, by, Math.max(0, bw - 4), bh);
      ctx.clip();
      ctx.fillText(meta.icon + " " + lbl, bx + 4, by + bh * 0.5 + 0.5);
      ctx.restore();
      ctx.restore();
    }
  }

  // 4. Playhead merah vertikal + segitiga handle atas
  const phX = SS_GUTTER_PX + (superSceneRt.playheadSec - scrollSec) * pxPerSec;
  if (phX >= SS_GUTTER_PX - 10 && phX <= cssW + 10) {
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(phX, 0);
    ctx.lineTo(phX, desiredH);
    ctx.stroke();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(phX - 6, 0);
    ctx.lineTo(phX + 6, 0);
    ctx.lineTo(phX, 11);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore(); // end timeline viewport clip

  // 5. Left Track Gutters (Track name + M Mute / S Solo buttons)
  for (let ti = 0; ti < trackCount; ti++) {
    const tr = sc.tracks[ti];
    const y0 = SS_RULER_H + ti * SS_TRACK_H;
    const isSelTrack = tr.id === superSceneRt.selectedTrackId;
    ctx.fillStyle = isSelTrack ? "#1e293b" : "#111827";
    ctx.fillRect(0, y0, SS_GUTTER_PX, SS_TRACK_H);
    ctx.strokeStyle = "rgba(148,163,184,0.16)";
    ctx.beginPath();
    ctx.moveTo(0, y0 + SS_TRACK_H + 0.5);
    ctx.lineTo(SS_GUTTER_PX, y0 + SS_TRACK_H + 0.5);
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 9px Inter, system-ui, sans-serif";
    ctx.textBaseline = "top";
    ctx.fillText(String(tr.name || ("Track " + (ti + 1))).slice(0, 10), 4, y0 + 3);

    // Tombol M (Mute) & S (Solo)
    const mX = 4, mY = y0 + 18, btnW = 24, btnH = 15;
    ctx.fillStyle = tr.muted ? "#f59e0b" : "rgba(148,163,184,0.18)";
    ctx.fillRect(mX, mY, btnW, btnH);
    ctx.fillStyle = tr.muted ? "#090d16" : "#cbd5e1";
    ctx.font = "bold 9px ui-monospace, monospace";
    ctx.textBaseline = "middle";
    ctx.fillText("M", mX + 8, mY + btnH * 0.5 + 0.5);

    const sX = 33;
    ctx.fillStyle = tr.solo ? "#06b6d4" : "rgba(148,163,184,0.18)";
    ctx.fillRect(sX, mY, btnW, btnH);
    ctx.fillStyle = tr.solo ? "#090d16" : "#cbd5e1";
    ctx.fillText("S", sX + 8, mY + btnH * 0.5 + 0.5);
  }

  ctx.restore();
}

function _ssCanvasCoordsFromEvent(cv, e) {
  const rect = cv.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left),
    y: (e.clientY - rect.top),
    w: Math.max(1, rect.width)
  };
}

function _ssHandleCanvasPointerDown(e) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return;
  if (_ssGesture.active) return;
  const cv = $("#ssTimelineCanvas");
  const sc = getActiveSuperScene();
  if (!cv || !sc) return;

  const pt = _ssCanvasCoordsFromEvent(cv, e);
  const pxPerSec = Math.max(4, superSceneRt.zoomPxPerSec);
  const scrollSec = Math.max(0, superSceneRt.scrollLeftSec);

  // 1. Tap di Gutter Kiri -> Mute / Solo / Select Track
  if (pt.x < SS_GUTTER_PX) {
    if (pt.y >= SS_RULER_H) {
      const ti = Math.floor((pt.y - SS_RULER_H) / SS_TRACK_H);
      const tr = sc.tracks[ti];
      if (tr) {
        const localY = (pt.y - SS_RULER_H) - ti * SS_TRACK_H;
        superSceneRt.selectedTrackId = tr.id;
        if (localY >= 16 && pt.x >= 2 && pt.x <= 30) {
          toggleSuperSceneTrackMute(tr.id);
        } else if (localY >= 16 && pt.x >= 31 && pt.x <= 62) {
          toggleSuperSceneTrackSolo(tr.id);
        } else {
          drawSuperSceneTimeline(true);
        }
      }
    }
    return;
  }

  // 2. Tap / Drag di Ruler + Waveform (Atas) -> Scrub Playhead (bebas di Partial Lock!)
  if (pt.y < SS_RULER_H) {
    e.preventDefault();
    const tSec = scrollSec + (pt.x - SS_GUTTER_PX) / pxPerSec;
    _ssGesture.active = true;
    _ssGesture.pointerId = e.pointerId ?? 1;
    _ssGesture.mode = "scrub";
    _ssGesture.startClientX = e.clientX;
    _ssGesture.moved = true;
    try { if (cv.setPointerCapture && e.pointerId !== undefined) cv.setPointerCapture(e.pointerId); } catch (_) {}
    scrubSuperSceneTo(tSec);
    return;
  }

  // 3. Tap / Drag di Area Track Lanes
  const ti = Math.floor((pt.y - SS_RULER_H) / SS_TRACK_H);
  const tr = sc.tracks[ti];
  if (!tr) return;
  superSceneRt.selectedTrackId = tr.id;

  // Hit-test blok di track ini
  let hitBlock = null;
  let hitBx = 0;
  let hitBw = 0;
  const blocks = tr.blocks || [];
  for (let bi = blocks.length - 1; bi >= 0; bi--) {
    const b = blocks[bi];
    if (!b) continue;
    const bx = SS_GUTTER_PX + (b.startSec - scrollSec) * pxPerSec;
    const bw = Math.max(b.kind === "macro" ? 18 : 14, b.durSec * pxPerSec);
    if (pt.x >= bx - 6 && pt.x <= bx + bw + 6) {
      hitBlock = b;
      hitBx = bx;
      hitBw = bw;
      break;
    }
  }

  e.preventDefault();
  try { if (cv.setPointerCapture && e.pointerId !== undefined) cv.setPointerCapture(e.pointerId); } catch (_) {}

  if (hitBlock) {
    const wasSelected = superSceneRt.selectedBlockId === hitBlock.id;
    superSceneRt.selectedBlockId = hitBlock.id;
    renderSuperSceneInspector();
    drawSuperSceneTimeline(true);

    // Partial Lock membolehkan pilih/inspeksi blok, tapi memblokir drag/trim struktur
    if (typeof liveLocked !== "undefined" && liveLocked) {
      return;
    }

    let mode = "move";
    if (wasSelected && hitBw >= 22) {
      if (pt.x <= hitBx + 12) mode = "trimL";
      else if (pt.x >= hitBx + hitBw - 12) mode = "trimR";
    }
    _ssGesture.active = true;
    _ssGesture.pointerId = e.pointerId ?? 1;
    _ssGesture.mode = mode;
    _ssGesture.blockId = hitBlock.id;
    _ssGesture.trackId = tr.id;
    _ssGesture.startClientX = e.clientX;
    _ssGesture.startClientY = e.clientY;
    _ssGesture.origStartSec = hitBlock.startSec;
    _ssGesture.origDurSec = hitBlock.durSec;
    _ssGesture.undoPushed = false;
    _ssGesture.moved = false;
  } else {
    // Drag area kosong -> Pan horizontal timeline
    superSceneRt.selectedBlockId = "";
    renderSuperSceneInspector();
    drawSuperSceneTimeline(true);
    _ssGesture.active = true;
    _ssGesture.pointerId = e.pointerId ?? 1;
    _ssGesture.mode = "pan";
    _ssGesture.startClientX = e.clientX;
    _ssGesture.origScrollSec = scrollSec;
    _ssGesture.moved = false;
  }
}

function _ssHandleCanvasPointerMove(e) {
  if (!_ssGesture.active) return;
  if (e && e.pointerId !== undefined && _ssGesture.pointerId !== -1 && e.pointerId !== _ssGesture.pointerId) return;
  const cv = $("#ssTimelineCanvas");
  const sc = getActiveSuperScene();
  if (!cv || !sc) return;
  e.preventDefault();

  const pxPerSec = Math.max(4, superSceneRt.zoomPxPerSec);
  const dx = e.clientX - _ssGesture.startClientX;

  if (_ssGesture.mode === "scrub") {
    const pt = _ssCanvasCoordsFromEvent(cv, e);
    const tSec = Math.max(0, superSceneRt.scrollLeftSec + (pt.x - SS_GUTTER_PX) / pxPerSec);
    scrubSuperSceneTo(tSec);
    return;
  }

  if (_ssGesture.mode === "pan") {
    const nextScroll = Math.max(0, _ssGesture.origScrollSec - dx / pxPerSec);
    superSceneRt.scrollLeftSec = nextScroll;
    _ssGesture.moved = true;
    drawSuperSceneTimeline(false);
    return;
  }

  if (Math.abs(dx) < 3 && !_ssGesture.moved) return;
  _ssGesture.moved = true;
  if (!_ssGesture.undoPushed) {
    if (typeof pushUndo === "function") pushUndo();
    _ssGesture.undoPushed = true;
  }

  const dtSec = dx / pxPerSec;
  if (_ssGesture.mode === "move") {
    moveSuperSceneBlock(_ssGesture.blockId, _ssGesture.origStartSec + dtSec, { skipUndo: true, skipSort: true, skipPersist: true, skipUi: true });
  } else if (_ssGesture.mode === "trimR") {
    const rawEnd = _ssGesture.origStartSec + _ssGesture.origDurSec + dtSec;
    const snappedEnd = snapSuperSceneTime(Math.max(_ssGesture.origStartSec + SS_MIN_BLOCK_DUR, rawEnd), sc);
    trimSuperSceneBlock(_ssGesture.blockId, _ssGesture.origStartSec, Math.max(SS_MIN_BLOCK_DUR, snappedEnd - _ssGesture.origStartSec), { skipUndo: true, skipSort: true, skipPersist: true, skipUi: true, noSnap: true });
  } else if (_ssGesture.mode === "trimL") {
    const origEnd = _ssGesture.origStartSec + _ssGesture.origDurSec;
    const nextStart = Math.min(origEnd - SS_MIN_BLOCK_DUR, snapSuperSceneTime(Math.max(0, _ssGesture.origStartSec + dtSec), sc));
    trimSuperSceneBlock(_ssGesture.blockId, nextStart, Math.max(SS_MIN_BLOCK_DUR, origEnd - nextStart), { skipUndo: true, skipSort: true, skipPersist: true, skipUi: true, noSnap: true });
  }
  drawSuperSceneTimeline(false);
}

function _ssEndCanvasGesture(e) {
  if (!_ssGesture.active) return;
  if (e && e.type !== "blur" && e.pointerId !== undefined && _ssGesture.pointerId !== -1 && e.pointerId !== _ssGesture.pointerId) return;
  const mode = _ssGesture.mode;
  const moved = _ssGesture.moved;
  const blockId = _ssGesture.blockId;
  _ssGesture.active = false;
  _ssGesture.pointerId = -1;
  _ssGesture.mode = "";

  if ((mode === "move" || mode === "trimL" || mode === "trimR") && moved) {
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, blockId);
    if (found) found.track.blocks.sort((a, b) => a.startSec - b.startSec);
    _ssReevalIfActiveNow(sc);
    if (typeof persist === "function") persist();
    renderSuperSceneInspector();
    drawSuperSceneTimeline(true);
  }
}

// ============================================================================
// 8. MINI INSPECTOR BAR & FULL UI SYNC
// ============================================================================

function _ssPopulateTargetOptions(selEl, block) {
  if (!selEl || !block) return;
  selEl.innerHTML = "";
  const k = block.kind;
  const addOpt = (val, text) => selEl.add(new Option(text, String(val)));

  if (k === "cue") {
    const banks = (state && Array.isArray(state.cueBanks)) ? state.cueBanks : [];
    let cnt = 0;
    banks.forEach((bk) => {
      (bk.buttons || []).forEach((btn) => {
        addOpt(btn.id, `${btn.name} (${bk.name.slice(0, 10)})`);
        cnt++;
      });
    });
    if (!cnt) addOpt("", "— Belum ada Cue —");
  } else if (k === "fx") {
    const fk = (block.params && block.params.fxKind) || "beam";
    if (fk === "chase") {
      addOpt("chase", "Chase Aktif");
    } else if (fk === "beam" && typeof PATTERNS_DEF === "object") {
      Object.entries(PATTERNS_DEF).forEach(([pk, v]) => addOpt(pk, v[0]));
    } else if (fk === "par" && typeof PAR_PATTERNS_DEF === "object") {
      Object.entries(PAR_PATTERNS_DEF).forEach(([pk, v]) => addOpt(pk, v.name));
    } else if (fk === "strobe" && typeof STROBE_PATTERNS_DEF === "object") {
      Object.entries(STROBE_PATTERNS_DEF).forEach(([pk, v]) => addOpt(pk, v.name));
    }
  } else if (k === "phaser") {
    const list = typeof getAllPhaserPresets === "function" ? getAllPhaserPresets() : [];
    list.forEach((p) => addOpt(p.id, p.name));
  } else if (k === "pixelmap") {
    const list = typeof getAllPixelMapPresets === "function" ? getAllPixelMapPresets() : [];
    list.forEach((p) => addOpt(p.id, p.name));
  } else if (k === "macro") {
    const list = (state && Array.isArray(state.macros)) ? state.macros : [];
    if (!list.length) addOpt("", "— Belum ada Macro —");
    list.forEach((m) => addOpt(m.id, m.name));
  } else if (k === "recipe") {
    if (typeof RECIPE_COLOR_PRESETS !== "undefined" && Array.isArray(RECIPE_COLOR_PRESETS)) {
      RECIPE_COLOR_PRESETS.forEach((rp) => addOpt(rp.key, rp.label));
    }
    addOpt("custom", "Warna Kustom");
  } else if (k === "mixer") {
    addOpt("beam", "Group: BEAM");
    addOpt("par", "Group: PAR LED");
    addOpt("strobe", "Group: STROBE");
    ((state && state.customGroups) || []).forEach((g) => addOpt("grp:" + g.id, "Group: " + g.name));
  } else if (k === "look") {
    if (typeof LOOK_LABELS === "object" && LOOK_LABELS) {
      Object.entries(LOOK_LABELS).forEach(([lk, lbl]) => addOpt(lk, lbl));
    }
  }

  const rawCurVal = k === "mixer"
    ? ((block.params && block.params.groupKey) || block.refId || "beam")
    : (k === "recipe" ? ((block.params && block.params.presetKey) || block.refId || "custom") : (block.refId || ""));
  const curVal = k === "mixer" ? (_ssResolveValidMixerGroupKey(rawCurVal) || rawCurVal) : rawCurVal;
  if (curVal && !Array.from(selEl.options).some((o) => o.value === curVal)) {
    addOpt(curVal, "⚠ (Target Terhapus) " + curVal.slice(0, 14));
  }
  selEl.value = curVal;
}

function renderSuperSceneInspector() {
  const bar = $("#ssInspectorBar");
  if (!bar) return;
  const sc = getActiveSuperScene();
  const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
  if (!found) {
    bar.classList.add("hidden");
    return;
  }
  const b = found.block;
  bar.classList.remove("hidden");
  const isLocked = typeof liveLocked !== "undefined" && liveLocked;

  const kindSel = $("#ssInspKind");
  const tgtSel = $("#ssInspTarget");
  const fxSubWrap = $("#ssInspFxKindWrap");
  const fxSubSel = $("#ssInspFxKind");
  const mixWrap = $("#ssInspMixerWrap");
  const mixPctInp = $("#ssInspMixerPct");
  const mixStrInp = $("#ssInspMixerStrobe");
  const startInp = $("#ssInspStart");
  const durInp = $("#ssInspDur");
  const lblInp = $("#ssInspLabel");
  const orphanTag = $("#ssInspOrphanBadge");

  if (kindSel) { kindSel.value = b.kind; kindSel.disabled = isLocked; }
  if (fxSubWrap) fxSubWrap.classList.toggle("hidden", b.kind !== "fx");
  if (fxSubSel && b.kind === "fx") {
    fxSubSel.value = (b.params && b.params.fxKind) || "beam";
    fxSubSel.disabled = isLocked;
  }
  if (mixWrap) mixWrap.classList.toggle("hidden", b.kind !== "mixer");
  if (b.kind === "mixer") {
    if (mixPctInp) { mixPctInp.value = String((b.params && b.params.pct) ?? 100); mixPctInp.disabled = isLocked; }
    if (mixStrInp) { mixStrInp.value = String((b.params && b.params.strobe) ?? 0); mixStrInp.disabled = isLocked; }
  }
  if (tgtSel) {
    _ssPopulateTargetOptions(tgtSel, b);
    tgtSel.disabled = isLocked;
  }
  if (startInp) { startInp.value = String(b.startSec); startInp.disabled = isLocked; }
  if (durInp) { durInp.value = String(b.durSec); durInp.disabled = isLocked; }
  if (lblInp) { lblInp.value = b.label || ""; lblInp.disabled = isLocked; }
  if (orphanTag) orphanTag.classList.toggle("hidden", !isSuperSceneBlockOrphan(b));
}

function syncSuperSceneUI(forceCanvas = true) {
  const sc = getActiveSuperScene();
  if (!sc) return;
  const isLocked = typeof liveLocked !== "undefined" && liveLocked;

  const selSc = $("#ssSceneSelect");
  if (selSc) {
    selSc.innerHTML = "";
    (state.superScenes || []).forEach((item) => {
      if (item) selSc.add(new Option(item.name, item.id));
    });
    selSc.value = sc.id;
  }

  const btnPlay = $("#btnSsPlay");
  if (btnPlay) {
    btnPlay.textContent = superSceneRt.playing ? "⏸" : "▶";
    btnPlay.classList.toggle("is-active", superSceneRt.playing);
    btnPlay.setAttribute("aria-pressed", String(superSceneRt.playing));
  }
  const btnLoop = $("#btnSsLoop");
  if (btnLoop) {
    btnLoop.classList.toggle("is-active", !!sc.loop);
    btnLoop.setAttribute("aria-pressed", String(!!sc.loop));
  }
  const btnSnap = $("#btnSsSnap");
  if (btnSnap) {
    btnSnap.classList.toggle("is-active", !!sc.snapBeat);
    btnSnap.setAttribute("aria-pressed", String(!!sc.snapBeat));
  }

  const statusEl = $("#autoShowStatus");
  if (statusEl) {
    const totalBlocks = sc.tracks.reduce((sum, t) => sum + ((t && t.blocks) ? t.blocks.length : 0), 0);
    const audioTag = sc.audioName ? `🎵 ${sc.audioName}` : "Mode Internal Clock (opsional MP3/WAV)";
    statusEl.textContent = `${audioTag} · ${sc.bpm} BPM · ${sc.tracks.length} Track · ${totalBlocks} Blok`;
  }

  const btnSyncShow = $("#btnAudioSyncShow");
  if (btnSyncShow) {
    btnSyncShow.disabled = !(typeof audioEl !== "undefined" && audioEl && audioEl.src);
  }

  // Disable tombol edit struktur saat Partial / Full Lock
  ["#btnSsAddScene", "#btnSsRenScene", "#btnSsDelScene", "#btnSsAddTrack", "#btnSsAddBlock", "#btnSsInspDup", "#btnSsInspDel"].forEach((s) => {
    const el = $(s);
    if (el) el.disabled = isLocked;
  });

  _ssSyncTransportReadoutOnly();
  renderSuperSceneInspector();
  if (forceCanvas) drawSuperSceneTimeline(true);
}

// ============================================================================
// 9. EVENT BINDING & LIFECYCLE INIT
// ============================================================================

function initSuperSceneUI() {
  getActiveSuperScene();
  if (superSceneRt.eventsBound) {
    syncSuperSceneUI(true);
    return;
  }
  superSceneRt.eventsBound = true;

  const btnPlay = $("#btnSsPlay");
  if (btnPlay) btnPlay.onclick = () => toggleSuperScenePlay();

  const btnStop = $("#btnSsStop");
  if (btnStop) btnStop.onclick = () => {
    if (typeof lockMode !== "undefined" && lockMode === "full") return;
    stopSuperScene(true, false);
  };

  const btnLoop = $("#btnSsLoop");
  if (btnLoop) btnLoop.onclick = () => {
    if (typeof lockMode !== "undefined" && lockMode === "full") return;
    const sc = getActiveSuperScene();
    if (!sc) return;
    sc.loop = !sc.loop;
    if (typeof persist === "function") persist();
    syncSuperSceneUI(false);
  };

  const btnSnap = $("#btnSsSnap");
  if (btnSnap) btnSnap.onclick = () => {
    if (typeof lockMode !== "undefined" && lockMode === "full") return;
    const sc = getActiveSuperScene();
    if (!sc) return;
    sc.snapBeat = !sc.snapBeat;
    if (typeof persist === "function") persist();
    syncSuperSceneUI(true);
  };

  const btnZoomIn = $("#btnSsZoomIn");
  if (btnZoomIn) btnZoomIn.onclick = () => {
    superSceneRt.zoomPxPerSec = clamp(superSceneRt.zoomPxPerSec * 1.35, 4, 64);
    drawSuperSceneTimeline(true);
  };

  const btnZoomOut = $("#btnSsZoomOut");
  if (btnZoomOut) btnZoomOut.onclick = () => {
    superSceneRt.zoomPxPerSec = clamp(superSceneRt.zoomPxPerSec / 1.35, 4, 64);
    drawSuperSceneTimeline(true);
  };

  const selSc = $("#ssSceneSelect");
  if (selSc) selSc.onchange = (e) => {
    if (typeof lockMode !== "undefined" && lockMode === "full") { syncSuperSceneUI(false); return; }
    if (_ssHasAnyOwned() && _ssIsStagingActive()) {
      if (typeof showToast === "function") showToast("Commit/Batalkan Blind atau Scene Master dulu sebelum ganti Super Scene.", "warn");
      syncSuperSceneUI(false);
      return;
    }
    if (superSceneRt.playing || _ssHasAnyOwned()) stopSuperScene(false, true);
    state.activeSuperSceneId = e.target.value;
    superSceneRt.selectedBlockId = "";
    superSceneRt.scrollLeftSec = 0;
    if (typeof persist === "function") persist();
    syncSuperSceneUI(true);
  };

  const btnAddSc = $("#btnSsAddScene");
  if (btnAddSc) btnAddSc.onclick = () => createSuperScene();
  const btnRenSc = $("#btnSsRenScene");
  if (btnRenSc) btnRenSc.onclick = () => renameActiveSuperScene();
  const btnDelSc = $("#btnSsDelScene");
  if (btnDelSc) btnDelSc.onclick = () => deleteActiveSuperScene();
  const btnAddTr = $("#btnSsAddTrack");
  if (btnAddTr) btnAddTr.onclick = () => addSuperSceneTrack();

  const btnAddBlk = $("#btnSsAddBlock");
  if (btnAddBlk) btnAddBlk.onclick = () => {
    const kindSel = $("#ssAddBlockKind");
    const kind = kindSel ? kindSel.value : "cue";
    addSuperSceneBlock(kind);
  };

  // Horizontal scrub bar (juga target One-Click MIDI CC super_scrub!)
  const scrubTrack = $("#ssScrubTrack");
  if (scrubTrack && typeof bindHorizontalFaderTrack === "function") {
    bindHorizontalFaderTrack(
      scrubTrack, 1000, false,
      () => {},
      (v) => scrubSuperSceneNorm(v / 1000),
      () => {}
    );
  }

  // Inspector controls
  const inspKind = $("#ssInspKind");
  if (inspKind) inspKind.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Blok Super Scene")) { renderSuperSceneInspector(); return; }
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (!found) return;
    if (typeof pushUndo === "function") pushUndo();
    const nk = e.target.value;
    const def = _ssDefaultRefForKind(nk);
    _ssInvalidateActiveBlockId(found.block.id);
    found.block.kind = nk;
    found.block.refId = def.refId;
    found.block.label = def.label;
    found.block.color = (SS_BLOCK_KIND_META[nk] && SS_BLOCK_KIND_META[nk].color) || "#38bdf8";
    found.block.params = def.params;
    _ssReevalIfActiveNow(sc);
    if (typeof persist === "function") persist();
    syncSuperSceneUI(true);
  };

  const inspFxKind = $("#ssInspFxKind");
  if (inspFxKind) inspFxKind.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Blok FX")) { renderSuperSceneInspector(); return; }
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (!found || found.block.kind !== "fx") return;
    if (typeof pushUndo === "function") pushUndo();
    const fk = e.target.value;
    _ssInvalidateActiveBlockId(found.block.id);
    found.block.params = Object.assign({}, found.block.params || {}, { fxKind: fk });
    if (fk === "chase") found.block.refId = "chase";
    else if (fk === "beam") found.block.refId = "ballyhoo";
    else if (fk === "par") found.block.refId = "warm_breath";
    else if (fk === "strobe") found.block.refId = "drop_mgun";
    _ssReevalIfActiveNow(sc);
    if (typeof persist === "function") persist();
    syncSuperSceneUI(true);
  };

  const inspTarget = $("#ssInspTarget");
  if (inspTarget) inspTarget.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Target Blok")) { renderSuperSceneInspector(); return; }
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (!found) return;
    if (typeof pushUndo === "function") pushUndo();
    const val = e.target.value;
    const b = found.block;
    _ssInvalidateActiveBlockId(b.id);
    if (b.kind === "mixer") {
      b.refId = val;
      b.params = Object.assign({}, b.params || {}, { groupKey: val });
    } else if (b.kind === "recipe") {
      b.refId = val;
      const rp = (typeof RECIPE_COLOR_PRESETS !== "undefined") ? RECIPE_COLOR_PRESETS.find((x) => x.key === val) : null;
      b.params = Object.assign({}, b.params || {}, {
        presetKey: val,
        colA: rp ? rp.colA : ((b.params && b.params.colA) || "#ff7a14"),
        colB: rp ? rp.colB : ((b.params && b.params.colB) || "#00e5ff")
      });
    } else {
      b.refId = val;
      if (b.kind === "fx") b.params = Object.assign({}, b.params || {}, { patternKey: val });
    }
    const optTxt = e.target.options[e.target.selectedIndex] ? e.target.options[e.target.selectedIndex].textContent : "";
    if (optTxt && !optTxt.startsWith("⚠")) b.label = optTxt.slice(0, 28);
    _ssReevalIfActiveNow(sc);
    if (typeof persist === "function") persist();
    syncSuperSceneUI(true);
  };

  const inspStart = $("#ssInspStart");
  if (inspStart) inspStart.onchange = (e) => {
    if (moveSuperSceneBlock(superSceneRt.selectedBlockId, Number(e.target.value), { noSnap: true })) {
      _ssReevalIfActiveNow(getActiveSuperScene());
    }
  };
  const inspDur = $("#ssInspDur");
  if (inspDur) inspDur.onchange = (e) => {
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (found && trimSuperSceneBlock(found.block.id, found.block.startSec, Number(e.target.value), { noSnap: true })) {
      _ssReevalIfActiveNow(sc);
    }
  };
  const inspLbl = $("#ssInspLabel");
  if (inspLbl) inspLbl.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Label Blok")) { renderSuperSceneInspector(); return; }
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (!found) return;
    if (typeof pushUndo === "function") pushUndo();
    found.block.label = e.target.value.trim().slice(0, 32);
    if (typeof persist === "function") persist();
    drawSuperSceneTimeline(true);
  };

  const inspMixPct = $("#ssInspMixerPct");
  if (inspMixPct) inspMixPct.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Mixer Blok")) { renderSuperSceneInspector(); return; }
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (!found || found.block.kind !== "mixer") return;
    if (typeof pushUndo === "function") pushUndo();
    _ssInvalidateActiveBlockId(found.block.id);
    found.block.params = Object.assign({}, found.block.params || {}, { pct: Math.round(clamp(Number(e.target.value) || 0, 0, 100)) });
    _ssReevalIfActiveNow(sc);
    if (typeof persist === "function") persist();
  };
  const inspMixStr = $("#ssInspMixerStrobe");
  if (inspMixStr) inspMixStr.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Strobe Blok")) { renderSuperSceneInspector(); return; }
    const sc = getActiveSuperScene();
    const found = _ssFindBlockAndTrack(sc, superSceneRt.selectedBlockId);
    if (!found || found.block.kind !== "mixer") return;
    if (typeof pushUndo === "function") pushUndo();
    _ssInvalidateActiveBlockId(found.block.id);
    found.block.params = Object.assign({}, found.block.params || {}, { strobe: Math.round(clamp(Number(e.target.value) || 0, 0, 255)) });
    _ssReevalIfActiveNow(sc);
    if (typeof persist === "function") persist();
  };

  const btnDup = $("#btnSsInspDup");
  if (btnDup) btnDup.onclick = () => duplicateSelectedSuperSceneBlock();
  const btnDel = $("#btnSsInspDel");
  if (btnDel) btnDel.onclick = () => deleteSelectedSuperSceneBlock();

  // Pointer/touch canvas bindings dengan { passive: false } + cleanup saat cancel/blur
  const cv = $("#ssTimelineCanvas");
  if (cv && typeof cv.addEventListener === "function") {
    cv.addEventListener("pointerdown", _ssHandleCanvasPointerDown, { passive: false });
    cv.addEventListener("pointermove", _ssHandleCanvasPointerMove, { passive: false });
    cv.addEventListener("touchmove", (e) => {
      if (_ssGesture.active && e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener("pointerup", _ssEndCanvasGesture);
    cv.addEventListener("pointercancel", _ssEndCanvasGesture);
    cv.addEventListener("lostpointercapture", _ssEndCanvasGesture);
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("blur", _ssEndCanvasGesture);
  }

  syncSuperSceneUI(true);
}
