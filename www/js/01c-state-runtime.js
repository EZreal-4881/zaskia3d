"use strict";
/* ============================================================================
   Zaskia3D — 01c-state-runtime.js: Runtime Buffers, Cue Bitmasks, AI/Mic State, FX Clock, Live Snapshots, Undo/Redo & Telemetry
   ============================================================================ */
// Runtime (non-persisted) state — single source of truth, zero duplicates
let sel = new Set([0]);
let blackout = false;
let masterDim = 100;
let aimMode = false;
let aimSurfaceMode = "auto";
let aimLastHitInfo = { valid: false, surface: "", label: "", x: 0, y: 0, z: 0 };
let activeTab = "live";
let activeProfTab = "beam";
let activeProfEditId = "builtin_redsun_271";
let patTargets = null;
let parPatActive = false;
let parPatTargets = null;
let strobePatActive = false;
let strobePatTargets = null;
let fxActiveTab = "beam";
let fxSubCat = { beam: "pop", par: "all", strobe: "all" };
let chaseRunning = false;
let phaserRunning = false;
let phaserTargets = null;
let pixelMapRunning = false;
let fxSoftEnv = { beam: 0, par: 0, strobe: 0, chase: 0, phaser: 0, pixelMap: 0 };
let fxStopping = { beam: false, par: false, strobe: false, chase: false, phaser: false, pixelMap: false };
let fxOneShot = { beam: null, par: null, strobe: null, phaser: null, pixelMap: null };
let fxKindOriginSec = { par: 0, strobe: 0, chase: 0, phaser: 0, pixelMap: 0, chaseByType: { beam: 0, par: 0, strobe: 0 }, phaserByType: { beam: 0, par: 0, strobe: 0 }, pixelMapByType: { beam: 0, par: 0, strobe: 0 } };
let activeComboFx = null; // { id, prevSnap } | null
let activeSingleFx = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }; // per-tipe: { id, prevSnap } | null
let fxOverlayCueSlots = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }; // per-jenis: WeakSet<CueSlot> | null
let fxPendingRestore = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }; // tunda pemulihan config sampai Soft Stop selesai
let fxLast2dDrawMs = 0;
let liveLocked = false;
let lockMode = "off"; // "off" | "partial" | "full" (v15.0: liveLocked selalu === (lockMode !== "off"))
let groupBlinderActive = {}; // { [gmKey]: boolean } runtime-only momentary Group Blinder
let groupMixerExpanded = {}; // { [gmKey]: boolean } UI-only expand FX sub-bar per grup
let ptLimitEditScope = "global"; // "global" | "selected" | "beam" | "par" | "strobe" | "grp:<id>"
let cueSlotLiveExpandedId = ""; // btnId kartu Cue yg sedang membuka tray Speed/Size/Phase/Dir
let cueSubTab = "main";
let mibSettingsDirty = false;
let matricksBounceFlip = false;
let liveMatricksPaneOpen = false;
let liveRecipePaneOpen = false;
let liveRecipeEditSlot = "A";
let layout2dActive = false;
let layout2dMoveMode = false;
let layout2dSubMode = "order"; // "order" | "pixel"
let parkMibState = { active: false, t0Ms: 0, padMs: 180, holdPtByFx: {} };
let pause3D = false;
let stage3dDaylight = false; // Latar panggung 3D persisten: false = Gelap Malam, true = Siang Terang (anti-silau matahari)
let stageMode = "normal"; // "normal" | "monitor" | "edit"
let monitorAutoOrbit = false;
let monitorLabelsOn = false;
let monitorCleanView = false;
let edit3dTab = "truss"; // "truss" | "stage" | "props" | "lamps"
let edit3dDrawerFolded = false;
let edit3dSelectedTrussIdx = 0;
let edit3dLightingMode = "work"; // "dark" | "work" | "daylight"
let edit3dWorklight = true;
let edit3dSnap = true;
let edit3dGestureMode = "orbit"; // "orbit" | "xz" | "y"
let edit3dCamPreset = "3d"; // "foh" | "top" | "side" | "3d"
let edit3dMirrorAutoInvertPan = true;
let edit3dArrangeTarget = "sel"; // "sel" | "beam" | "par" | "strobe" | "all" | "grp:<id>"
let edit3dBackupSnapshot = null;
let edit3dUndoStack = [];
const EDIT3D_MAX_UNDO = 25;
let fxSpeedMul = 1;
let masterSpeedCross = {
  speedMul: 1,
  crossPct: null, // null = AUTO (asli 100%), 0..100 = Mixer Cross (0% patah/snap <-> 100% halus)
  targets: { beam: true, par: true, strobe: true }
};
let subSpeedDrawerTab = null; // null | "sub" | "speed" (sinkron Tab Live & Custom)
let fxFrozen = false;
let fxPhaseBaseSec = 0;
let fxFrozenAtSec = 0;
let fxAccumSec = 0;
let fxTypeAccumSec = { beam: 0, par: 0, strobe: 0, all: 0 };
let fxClockLastSec = -1;
let fxLastAppliedBpm = 120;
let fxLastAppliedBpmSync = false;

// Tab Fader Pro (v7.7.0 / v14.0.0 Fase 2) runtime state (non-persisted)
let faderHighlight = false;
const LOWLIGHT_PRESETS = {
  blue:   { label: "Biru",  r: 24,  g: 70,  b: 255, w: 0  },
  warm:   { label: "Warm",  r: 255, g: 145, b: 40,  w: 30 },
  cyan:   { label: "Cyan",  r: 0,   g: 190, b: 255, w: 0  },
  purple: { label: "Ungu",  r: 145, g: 30,  b: 255, w: 0  },
  off:    { label: "Padam", r: 0,   g: 0,   b: 0,   w: 0  }
};
let faderBlind = false;
let faderBlindMode = "live";      // "live" | "freeze"
let faderBlindView = "blind";     // "blind" | "live"
let faderBlindFadeSec = 1.0;      // Crossfade duration (sec) on Blind Commit
let faderRelMode = false;
let faderFanMode = "off";         // "off" | "mirror" | "pull_ends" | "arrow" | "linear"
let faderFanParts = 1;            // 1 | 2 | 3 | 4 (Avolites Titan Sub-Group Fan Parts)
let faderAlignAttr = "pos";       // "pos" | "dim" | "zoom" | "col"
let faderViewMode = "rows";       // "rows" | "console" | "dimbank"
let faderAttrBank = "all";     // "all" | "dim" | "pos" | "col" | "beam" | "other"
let faderDeckTab = "pos";      // "pos" | "col" | "pal"
let faderColorSub = "swatch";  // "swatch" | "hsi"
let faderXyFine = false;
let faderDragSnap = null;
let faderPrecTarget = null;    // { mode: "channel"|"dimbank", key?: string, fxIdx?: number, label: string }
let rigCalTest = { active: false, mode: "front" }; // Non-destructive 3D<->Fisik calibration test (Layer 4.95)

// Test Raw 16CH isolated state (Single-Gate Switch: NEVER mixes with Live Engine!)
let testRaw = {
  active: false,
  targetMode: "0", // fixture index string or "all_beam" / "all_par" / "all_strobe"
  scanFootprint: 0, // 0 = ikut profil lampu target, atau 1..32 untuk scan manual
  customScanMode: false,
  mappedOffs: {},   // { [chNum]: "dim"|"pan"|"__custom__"|... } Live Profile Mapper
  customNames: {},
  customBo: {},
  customBoManual: {},
  mappedSampleSig: "",
  values: new Array(32).fill(0)
};

// Momentary Flash state with minimum 140ms hold so quick taps always fire UDP!
let flashState = { blinder: false, strobe: false, beamhit: false };
let flashHoldUntilMs = { blinder: 0, strobe: 0, beamhit: 0 };

// Smooth Palette / Look transition engine
let smoothTrans = null;

// Safe Lamp / Motor Reset 5-second pulse override
let safeCmdOverride = { active: false, key: "", value: 0, untilMs: 0, label: "" };

// Auto-Busk runtime state
let autoBusk = { active: false, mood: "asik", beats: 16, lastStepMs: 0, stepIdx: 0 };

// Momentary Show Impact state (BO Hold, Build-Up, Drop Hit — 140ms min hold persis Flash!)
let liveImpact = { bohold: false, buildup: false, drophit: false };
let liveImpactHoldUntilMs = { bohold: 0, buildup: 0, drophit: 0 };
let liveImpactStartMs = { bohold: 0, buildup: 0, drophit: 0 };

// Non-Destructive Live Overrides (Klik 1 ON, Klik 2 OFF & balik otomatis tanpa mereset Fader/Cue!)
let liveOverride = {
  look: null,   // "mc" | "foto" | "slow" | "mid" | "hype" | "park" | null
  lookT0Sec: 0,
  color: null,  // { kind: "grid"|"pair"|"split", key: string, cols: { [fxIdx]: { name, rgb, w } } } | null
  optics: { gobo: null, prism: null, spin: false, frost: null, strobe: null }
};
let liveBuskBlend = null; // { t0Ms, durMs, fromArr }
let groupSubDim = { beam: 100, par: 100, strobe: 100 };
let liveDeckTab = "col";    // "col" | "opt" | "mot"
let liveColorSub = "grid";  // "grid" | "split" | "contrast"
let liveAutoTab = "busk";   // "busk" | "mic"
let lookRecMode = false;

// Tab DMX Pro & App Permissions Hub (v7.9.0) runtime state
let dmxPark = {};               // { [ch1Based]: 0..255 } — non-persisted live channel park
let dmxParkEditCh = 0;
let dmxIdentify = { active: false, fxIdx: -1, untilMs: 0 };
let dmxPatchSelectedFx = 0;
let dmxNetTab = "artnet";       // "artnet" | "esp32"
let dmxPatchTab = "map";        // "map" | "mon" | "tbl"
let dmxProfTab = "editor";      // "editor" | "io"
let dmxMonUniv = 0;             // 0..3 (Universe selector for >512Ch)
let dmxMonShowLabels = true;
let indHealthTab = "health";    // "health" | "perms"
let appPermsCache = null;
let rigEditTab = "info";       // "info" | "pos" | "cal" (Tab Rig Pro v8.0.0)

// Synthesized Cue Runner (Non-Destructive Tombol Cue Mandiri + Bank Sequence + Dynamic FX + MIB + GO/Beat/Timer)
let cueRunner = null; // Primary/latest active slot (backward-compatible mirror of cueSlots)
let cueSlots = [];    // v7.5.0: Multi-slot parallel Cue runner (Beam / Par / Strobe can run simultaneously!)
let cueReleaseTransitions = []; // Non-destructive smooth release transitions when a Cue turns OFF
let mixerPreviewSnap = null;    // Temporary 3D preview when viewing a step in Mixer Guide Modal
let cueViewEditMode = false;
let cueDraftSteps = [];
let lastTimecodeSec = -1;

// Fase 2 grandMA3: Otak Playback & Executor (Priority · Off-on-Overwritten · Attribute Filters · Swop · Temp Fader · Stomp)
const ATTR_BIT_DIM  = 1;  // Dimmer / RingDim
const ATTR_BIT_POS  = 2;  // Pan / Tilt / PTSpeed
const ATTR_BIT_COL  = 4;  // Color Wheel / RGBW / RingCol
const ATTR_BIT_BEAM = 8;  // Beam / Optics (Gobo, Prism, Prot, Zoom, Focus, Frost, Shutter/Strobe, Macro)
const ATTR_BIT_FX   = 16; // Dynamic FX / Phasers / Stomp
const ATTR_BIT_ALL  = 31;

const STOMP_BIT_MOTION = 1; // Stomp Gerak Pan/Tilt FX
const STOMP_BIT_COLOR  = 2; // Stomp Warna FX
const STOMP_BIT_DIM    = 4; // Stomp Dimmer FX
const STOMP_BIT_ALL    = 7;

const CUE_PRIORITY_RANK = { ltp: 1, htp: 2, high: 3, super: 4 };
let cueSlotSeqCounter = 0;
let cueTempValues = {};             // { [btnId]: 0..100 } runtime Temp Fader levels
let playbackAttrFilterBits = ATTR_BIT_ALL; // Quick Playback Attribute Filter bitmask (31 = semua ON)
let playbackStompBits = 0;          // Global Instant Stomp bitmask (0 = OFF)
let cueExecToolsOpen = false;       // Lipatan Filter & Stomp di Tab Cue (0px saat dilipat)

const BEAT_FRACTION_OPTIONS = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 16];
function normalizeBeatFraction(v, fallback = 2) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return clamp(Math.round(n * 4) / 4, 0.25, 32);
}
function normalizeCuePlayDir(v) {
  return (v === "rev" || v === "bounce") ? v : "fwd";
}
function normalizeCuePriority(v) {
  return (v === "htp" || v === "high" || v === "super") ? v : "ltp";
}
function getCuePriorityRank(v) {
  return CUE_PRIORITY_RANK[v] || 1;
}
function normalizeCuePressMode(v) {
  return (v === "flash" || v === "timed_flash" || v === "swop" || v === "temp" || v === "preload") ? v : "toggle";
}
function normalizeReleaseMaskBits(v) {
  if (v === undefined || v === null || v === "") return ATTR_BIT_ALL;
  const n = Number(v);
  return Number.isFinite(n) ? (Math.round(n) & ATTR_BIT_ALL) : ATTR_BIT_ALL;
}

// Katalog warna Halo & Ikon Panggung bersama (didefinisikan di 01c sebelum 01d/05/12f/13 agar bebas TDZ!)
const CUSTOM_TILE_COLORS = [
  { key: "default", hex: "#312844", label: "Default" },
  { key: "amber",   hex: "#f59e0b", label: "Amber"   },
  { key: "cyan",    hex: "#38bdf8", label: "Cyan"    },
  { key: "emerald", hex: "#10b981", label: "Hijau"   },
  { key: "rose",    hex: "#f43f5e", label: "Merah"   },
  { key: "violet",  hex: "#a855f7", label: "Ungu"    },
  { key: "blue",    hex: "#3b82f6", label: "Biru"    },
  { key: "pink",    hex: "#ec4899", label: "Pink"    },
  { key: "gold",    hex: "#facc15", label: "Emas"    },
  { key: "white",   hex: "#f8fafc", label: "Putih"   }
];

const STAGE_TILE_ICONS = [
  { key: "",       glyph: "",   label: "Polos"  },
  { key: "beam",   glyph: "⚡", label: "Beam"   },
  { key: "strobe", glyph: "✦",  label: "Strobe" },
  { key: "wash",   glyph: "🌈", label: "Wash"   },
  { key: "spot",   glyph: "◎",  label: "Spot"   },
  { key: "fan",    glyph: "❖",  label: "Fan"    },
  { key: "wave",   glyph: "〰", label: "Wave"   },
  { key: "crowd",  glyph: "👥", label: "Crowd"  },
  { key: "mc",     glyph: "🎤", label: "MC"     },
  { key: "drop",   glyph: "🔥", label: "Drop"   },
  { key: "slow",   glyph: "🌙", label: "Slow"   },
  { key: "sun",    glyph: "☀",  label: "Full"   },
  { key: "star",   glyph: "★",  label: "Hero"   },
  { key: "target", glyph: "🎯", label: "Aim"    },
  { key: "music",  glyph: "🎵", label: "Beat"   },
  { key: "lock",   glyph: "🛡", label: "Preload"}
];

function normalizeHaloColor(v) {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (!s || s === "default" || s === "none") return "";
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  const hit = CUSTOM_TILE_COLORS.find((c) => c.key === s && c.key !== "default");
  return hit ? hit.key : "";
}

function resolveHaloColorHex(v) {
  const norm = normalizeHaloColor(v);
  if (!norm) return "";
  if (norm.startsWith("#")) return norm;
  const hit = CUSTOM_TILE_COLORS.find((c) => c.key === norm);
  return hit ? hit.hex : "";
}

function normalizeStageIconKey(v) {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (!s) return "";
  const hit = STAGE_TILE_ICONS.find((ic) => ic.key === s);
  return hit ? hit.key : "";
}

function getStageIconGlyph(iconKey) {
  if (!iconKey) return "";
  const hit = STAGE_TILE_ICONS.find((ic) => ic.key === iconKey);
  return hit ? hit.glyph : "";
}
function normalizeCueStompMode(v) {
  return (v === "motion" || v === "color" || v === "dim" || v === "coldim" || v === "all") ? v : "";
}
function stompModeToBits(mode) {
  if (mode === "all") return STOMP_BIT_ALL;
  if (mode === "motion") return STOMP_BIT_MOTION;
  if (mode === "color") return STOMP_BIT_COLOR;
  if (mode === "dim") return STOMP_BIT_DIM;
  if (mode === "coldim") return STOMP_BIT_COLOR | STOMP_BIT_DIM;
  return 0;
}
function attrMaskObjToBits(mk) {
  if (!mk || typeof mk !== "object") return ATTR_BIT_ALL;
  let b = 0;
  if (mk.dim !== false) b |= ATTR_BIT_DIM;
  if (mk.pos !== false) b |= ATTR_BIT_POS;
  if (mk.col !== false) b |= ATTR_BIT_COL;
  if (mk.gobo !== false) b |= ATTR_BIT_BEAM;
  if (mk.fx !== false) b |= ATTR_BIT_FX;
  return b;
}
function attrBitsToMaskObj(bits) {
  const b = Number.isFinite(Number(bits)) ? (Number(bits) & ATTR_BIT_ALL) : ATTR_BIT_ALL;
  return {
    dim: !!(b & ATTR_BIT_DIM),
    pos: !!(b & ATTR_BIT_POS),
    col: !!(b & ATTR_BIT_COL),
    gobo: !!(b & ATTR_BIT_BEAM),
    fx: !!(b & ATTR_BIT_FX)
  };
}
function resolveEffectiveAttrBits(mk, filterBits = ATTR_BIT_ALL) {
  return attrMaskObjToBits(mk) & (Number.isFinite(Number(filterBits)) ? (Number(filterBits) & ATTR_BIT_ALL) : ATTR_BIT_ALL);
}
function formatAttrBitsShort(bits) {
  const b = Number(bits) & ATTR_BIT_ALL;
  if (b === ATTR_BIT_ALL) return "ALL";
  if (b === 0) return "OFF";
  const parts = [];
  if (b & ATTR_BIT_DIM) parts.push("DIM");
  if (b & ATTR_BIT_POS) parts.push("PT");
  if (b & ATTR_BIT_COL) parts.push("COL");
  if (b & ATTR_BIT_BEAM) parts.push("OPT");
  if (b & ATTR_BIT_FX) parts.push("FX");
  return parts.join("+");
}
function formatStompBitsShort(bits) {
  const b = Number(bits) & STOMP_BIT_ALL;
  if (b === 0) return "";
  if (b === STOMP_BIT_ALL) return "ALL";
  const parts = [];
  if (b & STOMP_BIT_MOTION) parts.push("PT");
  if (b & STOMP_BIT_COLOR) parts.push("COL");
  if (b & STOMP_BIT_DIM) parts.push("DIM");
  return parts.join("+");
}

// Custom Tab Runtime State
let customPickMode = false;
let customEditMode = false;
const GEMINI_KEY_STORAGE = "zaskia3d_gemini_key";
const OPENROUTER_KEY_STORAGE = "zaskia3d_openrouter_key";
const GEMINI_MODELS_CACHE_KEY = "zaskia3d_gemini_models_cache";
const OPENROUTER_MODELS_CACHE_KEY = "zaskia3d_openrouter_models_cache";

// Persistent AudioContext bridge for internal MP3/WAV player (createMediaElementSource is 1x per element lifetime!)
const appPlayerAudioBridge = {
  ctx: null,
  src: null,
  gainNode: null,
  eqFilters: null,
  analyser: null,
  connected: false
};

// AI Auto-Director Runtime State (v6.7: Offline DSP + Flywheel Beat + Debounce/Hysteresis + Hybrid Online)
let aiDir = {
  active: false,
  isAppPlayer: false,
  isPhoneSpeaker: false,
  ctx: null,
  stream: null,
  gainNode: null,
  eqFilters: null,
  analyser: null,
  freqBuf: null,
  timeBuf: null,
  prevMag: null,
  phase: "standby",
  manualPhase: null, // null = AUTO | "intro"|"build"|"drop"|"break"|"mc"|"standby"
  calStartMs: 0,
  calLastSampleMs: 0,
  calEnergySamples: [],
  calVocalSamples: [],
  lastEnergyRatio: 1.0,
  lastOnsetDensity: 0,
  frameCacheMs: -1,
  frameBeams: [],
  frameParDark: false,
  phaseEnteredMs: 0,
  phaseLockedUntilMs: 0,
  patternLockedUntilMs: 0,
  lastAudioMs: 0,
  highEnergyUntilMs: 0,
  mcDominantSinceMs: 0,
  silentSinceMs: 0,
  dropCandSinceMs: 0,
  dropBeatHits: 0,
  buildCandSinceMs: 0,
  dropCalmSinceMs: 0,
  musicConfirmSinceMs: 0,
  wakeBeatCount: 0,
  lastWakeBeatMs: 0,
  calibratingUntilMs: 0,
  calNoiseSum: 0,
  calVocalRatioSum: 0,
  calSamples: 0,
  bass: 0, mid: 0, high: 0, flux: 0,
  spectralFlatness: 0.35,
  spectralCentroidHz: 1100,
  midEnvHistory: [],
  shortEnergy: 0.05,
  longEnergy: 0.08,
  rollingBassAvg: 0.08,
  rollingBassPeak: 0.25,
  onsetTimes: [],
  clippingUntilMs: 0,
  lastBeatMs: 0,
  nextBeatPredMs: 0,
  beatPeriodMs: 500,
  missedBeats: 0,
  beatIntervals: [],
  estBpm: 120,
  beatInBar: 1,
  barInPhrase: 1,
  totalBars: 0,
  fatigueScore: 0,
  lastAccentBar: -10,
  accentTiltUntilMs: 0,
  lastColorChangeBar: -10,
  currentPattern: "ballyhoo",
  currentPaletteIdx: 0,
  currentPaletteKey: "",
  currentGoboKey: "",
  currentSplit: "inout",
  currentCueBtnId: null,
  currentItemKey: "",
  choiceStartedMs: 0,
  rewardedCurrent: false,
  pendingSwitch: null,
  frozenOutput: null,
  crossfadeFrom: null,
  crossfadeT0Ms: 0,
  crossfadeDurMs: 550,
  lastOutputCache: [],
  dropFlashUntilMs: 0,
  hybridBusy: false,
  hybridLastCallMs: 0,
  hybridLastTrack: "",
  hybridHint: null,
  lastUiMs: 0
};

// Live Mic Beat / Sound-to-Light 3-Band runtime state
let stlActiveBandTab = "bass";
let micBeat = {
  active: false,
  action: "chase",
  sens: 65,
  cooldownMs: 240,
  divider: 1,
  bassIso: true,
  autoGain: true,
  autoBpm: false,
  silentHold: true,
  lastTriggerMs: 0,
  hitCount: 0,
  beatFlashUntilMs: 0,
  pumpLevel: 0,
  pumpEverHit: false,
  hasChaseBand: true,
  hasPumpBand: false,
  hasBeatDrive: true,
  manualChaseStep: 0,
  rollingAvg: 0.08,
  rollingPeak: 0.25,
  isSilent: false,
  beatIntervals: [],
  estBpm: 0,
  ctx: null,
  hpFilter: null,
  lpFilter: null,
  analyser: null,
  stream: null,
  buf: null
};

// Fase 4 v14.0: Scene Master runtime state (strictly separate from faderBlind!)
let sceneMaster = {
  armed: false,
  xfade: 0,
  committing: false,
  commitStartMs: 0,
  commitFromXfade: 0,
  commitDurMs: 0,
  armedAtMs: 0,
  drawerOpen: false
};

// Music Auto-Show playback runtime state
let autoShowPlaying = false;
let autoShowActiveSegIdx = -1;
let audioDecodedFile = null;

let undoStack = [];
let redoStack = [];
const MAX_UNDO = 40;
let audioEl = null;
let audioObjectUrl = null;
let play = null;
let lastCueIdx = -1;
let dmxTxtCache = "";
let tapTimes = [];
let lastUiTick = 0;
let lastDmxSignature = "";
let activeNowMs = 0;
let activeNowSec = 0;
let prevFrameSec = 0;
let motorState = [];

function isFlashActive(key) {
  return !!flashState[key] || activeNowMs < (flashHoldUntilMs[key] || 0);
}

function isLiveImpactActive(key) {
  return !!liveImpact[key] || activeNowMs < (liveImpactHoldUntilMs[key] || 0);
}

function isMasterTargetTypeEnabled(typeKey) {
  if (!masterSpeedCross || !masterSpeedCross.targets) return true;
  if (typeKey === "beam" || typeKey === "par" || typeKey === "strobe") {
    return !!masterSpeedCross.targets[typeKey];
  }
  return !!(masterSpeedCross.targets.beam || masterSpeedCross.targets.par || masterSpeedCross.targets.strobe);
}

function isMasterTargetAllEnabled() {
  const t = masterSpeedCross && masterSpeedCross.targets;
  return !!(t && t.beam && t.par && t.strobe);
}

function getMasterSpeedMul() {
  return clamp(Number((masterSpeedCross && masterSpeedCross.speedMul) ?? fxSpeedMul) || 1, 0.25, 4);
}

function getMasterSpeedForType(typeKey) {
  return isMasterTargetTypeEnabled(typeKey) ? getMasterSpeedMul() : 1;
}

function getMasterCrossPct() {
  if (!masterSpeedCross || masterSpeedCross.crossPct === null || masterSpeedCross.crossPct === undefined) return null;
  return clamp(Math.round(Number(masterSpeedCross.crossPct) || 0), 0, 100);
}

function getMasterCrossForType(typeKey) {
  return isMasterTargetTypeEnabled(typeKey) ? getMasterCrossPct() : null;
}

function speedMulToSliderPos(mul) {
  const m = clamp(Number(mul) || 1, 0.25, 4);
  return Math.round(clamp(50 + 25 * Math.log2(m), 0, 100));
}

function sliderPosToSpeedMul(pos) {
  const p = clamp(Number(pos) || 50, 0, 100);
  if (Math.abs(p - 50) <= 1) return 1;
  return Math.round(Math.pow(2, (p - 50) / 25) * 100) / 100;
}

function getMasterSpeedForTargetIndices(indices) {
  if (!Array.isArray(indices) || !indices.length) return getMasterSpeedForType("all");
  for (let k = 0; k < indices.length; k++) {
    const f = state.fx[indices[k]];
    if (f && isMasterTargetTypeEnabled(f.type)) return getMasterSpeedMul();
  }
  return 1;
}

function getFxRelativeTimeSec(fxTime, originSec) {
  const t = Number(fxTime) || 0;
  const o = Number.isFinite(originSec) ? originSec : 0;
  return Math.max(0, t - o);
}

function resetFxPhaseToBeat1(nowSec = activeNowSec) {
  const cur = Number.isFinite(nowSec) ? nowSec : 0;
  fxAccumSec = 0;
  fxTypeAccumSec.beam = 0;
  fxTypeAccumSec.par = 0;
  fxTypeAccumSec.strobe = 0;
  fxTypeAccumSec.all = 0;
  fxClockLastSec = cur;
  fxPhaseBaseSec = cur;
  fxFrozenAtSec = cur;
  fxLastAppliedBpm = clamp(Number(state.bpm) || 120, 40, 240);
  fxLastAppliedBpmSync = !!state.bpmSync;
  fxKindOriginSec.par = 0;
  fxKindOriginSec.strobe = 0;
  fxKindOriginSec.chase = 0;
  fxKindOriginSec.phaser = 0;
  fxKindOriginSec.pixelMap = 0;
  if (fxKindOriginSec.chaseByType) {
    fxKindOriginSec.chaseByType.beam = 0;
    fxKindOriginSec.chaseByType.par = 0;
    fxKindOriginSec.chaseByType.strobe = 0;
  }
  if (fxKindOriginSec.phaserByType) {
    fxKindOriginSec.phaserByType.beam = 0;
    fxKindOriginSec.phaserByType.par = 0;
    fxKindOriginSec.phaserByType.strobe = 0;
  }
  if (fxKindOriginSec.pixelMapByType) {
    fxKindOriginSec.pixelMapByType.beam = 0;
    fxKindOriginSec.pixelMapByType.par = 0;
    fxKindOriginSec.pixelMapByType.strobe = 0;
  }
  if (Array.isArray(cueSlots)) {
    for (let i = 0; i < cueSlots.length; i++) {
      if (cueSlots[i]) {
        cueSlots[i].fxOriginSec = 0;
        if (cueSlots[i].fxOriginByType) {
          cueSlots[i].fxOriginByType.beam = 0;
          cueSlots[i].fxOriginByType.par = 0;
          cueSlots[i].fxOriginByType.strobe = 0;
        }
      }
    }
  }
}

function nudgeFxPhaseSec(deltaFxSec) {
  const d = Number(deltaFxSec) || 0;
  fxTypeAccumSec.beam = Math.max(0, fxTypeAccumSec.beam + d);
  fxTypeAccumSec.par = Math.max(0, fxTypeAccumSec.par + d);
  fxTypeAccumSec.strobe = Math.max(0, fxTypeAccumSec.strobe + d);
  fxTypeAccumSec.all = Math.max(0, fxTypeAccumSec.all + d);
  fxAccumSec = fxTypeAccumSec.all;
  if (fxKindOriginSec.par > fxTypeAccumSec.par) fxKindOriginSec.par = fxTypeAccumSec.par;
  if (fxKindOriginSec.strobe > fxTypeAccumSec.strobe) fxKindOriginSec.strobe = fxTypeAccumSec.strobe;
  if (fxKindOriginSec.chase > fxAccumSec) fxKindOriginSec.chase = fxAccumSec;
  if (fxKindOriginSec.phaser > fxAccumSec) fxKindOriginSec.phaser = fxAccumSec;
  if (fxKindOriginSec.pixelMap > fxAccumSec) fxKindOriginSec.pixelMap = fxAccumSec;
  if (fxKindOriginSec.chaseByType) {
    if (fxKindOriginSec.chaseByType.beam > fxTypeAccumSec.beam) fxKindOriginSec.chaseByType.beam = fxTypeAccumSec.beam;
    if (fxKindOriginSec.chaseByType.par > fxTypeAccumSec.par) fxKindOriginSec.chaseByType.par = fxTypeAccumSec.par;
    if (fxKindOriginSec.chaseByType.strobe > fxTypeAccumSec.strobe) fxKindOriginSec.chaseByType.strobe = fxTypeAccumSec.strobe;
  }
  if (fxKindOriginSec.phaserByType) {
    if (fxKindOriginSec.phaserByType.beam > fxTypeAccumSec.beam) fxKindOriginSec.phaserByType.beam = fxTypeAccumSec.beam;
    if (fxKindOriginSec.phaserByType.par > fxTypeAccumSec.par) fxKindOriginSec.phaserByType.par = fxTypeAccumSec.par;
    if (fxKindOriginSec.phaserByType.strobe > fxTypeAccumSec.strobe) fxKindOriginSec.phaserByType.strobe = fxTypeAccumSec.strobe;
  }
  if (fxKindOriginSec.pixelMapByType) {
    if (fxKindOriginSec.pixelMapByType.beam > fxTypeAccumSec.beam) fxKindOriginSec.pixelMapByType.beam = fxTypeAccumSec.beam;
    if (fxKindOriginSec.pixelMapByType.par > fxTypeAccumSec.par) fxKindOriginSec.pixelMapByType.par = fxTypeAccumSec.par;
    if (fxKindOriginSec.pixelMapByType.strobe > fxTypeAccumSec.strobe) fxKindOriginSec.pixelMapByType.strobe = fxTypeAccumSec.strobe;
  }
  if (Array.isArray(cueSlots)) {
    for (let i = 0; i < cueSlots.length; i++) {
      const sl = cueSlots[i];
      if (!sl) continue;
      if (Number.isFinite(sl.fxOriginSec) && sl.fxOriginSec > fxAccumSec) sl.fxOriginSec = fxAccumSec;
      if (sl.fxOriginByType) {
        if (sl.fxOriginByType.beam > fxTypeAccumSec.beam) sl.fxOriginByType.beam = fxTypeAccumSec.beam;
        if (sl.fxOriginByType.par > fxTypeAccumSec.par) sl.fxOriginByType.par = fxTypeAccumSec.par;
        if (sl.fxOriginByType.strobe > fxTypeAccumSec.strobe) sl.fxOriginByType.strobe = fxTypeAccumSec.strobe;
      }
    }
  }
}

function getFxTimeSec(tmSec) {
  const curSec = Number.isFinite(tmSec) ? tmSec : activeNowSec;
  const curBpm = clamp(Number(state.bpm) || 120, 40, 240);
  const curSync = !!state.bpmSync;
  if (fxClockLastSec < 0) {
    fxClockLastSec = curSec;
    fxLastAppliedBpm = curBpm;
    fxLastAppliedBpmSync = curSync;
  }
  const dt = curSec - fxClockLastSec;
  if (dt > 0) {
    if (!fxFrozen && dt < 5) {
      const m = getMasterSpeedMul();
      const t = masterSpeedCross && masterSpeedCross.targets;
      fxTypeAccumSec.beam   += dt * ((!t || t.beam)   ? m : 1);
      fxTypeAccumSec.par    += dt * ((!t || t.par)    ? m : 1);
      fxTypeAccumSec.strobe += dt * ((!t || t.strobe) ? m : 1);
      fxTypeAccumSec.all    += dt * ((!t || t.beam || t.par || t.strobe) ? m : 1);
      fxAccumSec = fxTypeAccumSec.all;
    }
    fxClockLastSec = curSec;
  } else if (dt < -1) {
    fxClockLastSec = curSec;
  }
  // Jaga fase FX & Chase tetap mulus tanpa lompat saat BPM berubah ketika Sync BPM aktif
  if (curSync && fxLastAppliedBpmSync && curBpm !== fxLastAppliedBpm && fxLastAppliedBpm > 0) {
    const ratio = fxLastAppliedBpm / curBpm;
    fxTypeAccumSec.beam *= ratio;
    fxTypeAccumSec.par *= ratio;
    fxTypeAccumSec.strobe *= ratio;
    fxTypeAccumSec.all *= ratio;
    fxAccumSec = fxTypeAccumSec.all;
    fxKindOriginSec.par *= ratio;
    fxKindOriginSec.strobe *= ratio;
    fxKindOriginSec.chase *= ratio;
    if (fxKindOriginSec.chaseByType) {
      fxKindOriginSec.chaseByType.beam *= ratio;
      fxKindOriginSec.chaseByType.par *= ratio;
      fxKindOriginSec.chaseByType.strobe *= ratio;
    }
    if (Array.isArray(cueSlots)) {
      for (let i = 0; i < cueSlots.length; i++) {
        const sl = cueSlots[i];
        if (!sl) continue;
        if (Number.isFinite(sl.fxOriginSec)) sl.fxOriginSec *= ratio;
        if (sl.fxOriginByType) {
          sl.fxOriginByType.beam *= ratio;
          sl.fxOriginByType.par *= ratio;
          sl.fxOriginByType.strobe *= ratio;
        }
      }
    }
  }
  fxLastAppliedBpm = curBpm;
  fxLastAppliedBpmSync = curSync;
  return Math.max(0, fxAccumSec);
}

function getFxTimeSecForType(tmSec, typeKey) {
  getFxTimeSec(tmSec);
  if (typeKey === "beam") return Math.max(0, fxTypeAccumSec.beam);
  if (typeKey === "par") return Math.max(0, fxTypeAccumSec.par);
  if (typeKey === "strobe") return Math.max(0, fxTypeAccumSec.strobe);
  return Math.max(0, fxTypeAccumSec.all);
}

function getActiveIdx() {
  if (!sel.size) sel.add(0);
  const first = sel.values().next().value;
  return clamp(first, 0, state.fx.length - 1);
}

function snapAll(includeFx = false, sampleSec = activeNowSec, overrideBeamTargets = null, overrideChase = false, overrideParFx = false, overrideStrobeFx = false) {
  const bTargets = overrideBeamTargets !== null ? overrideBeamTargets : patTargets;
  const fxTime = includeFx ? sampleSec : getFxTimeSec(sampleSec);
  const pars = overrideParFx
    ? (Array.isArray(overrideParFx) ? overrideParFx : (typeof getParPatternTargetIndices === "function" ? getParPatternTargetIndices() : getParIndicesSorted()))
    : ((includeFx && parPatActive) ? (parPatTargets && parPatTargets.length ? parPatTargets : getParIndicesSorted()) : []);
  const strobes = overrideStrobeFx
    ? (Array.isArray(overrideStrobeFx) ? overrideStrobeFx : (typeof getStrobePatternTargetIndices === "function" ? getStrobePatternTargetIndices() : getStrobeIndicesSorted()))
    : ((includeFx && strobePatActive) ? (strobePatTargets && strobePatTargets.length ? strobePatTargets : getStrobeIndicesSorted()) : []);
  return state.fx.map((f, i) => {
    const s = makeFixtureState(f);
    if (includeFx) {
      let fxModulatedDim = false;
      if (f.type === "beam" && bTargets && bTargets.length) {
        const rank = bTargets.indexOf(i);
        if (rank >= 0) {
          const ev = evalBeamFxForFixture(i, rank, bTargets.length, fxTime);
          const lim = applyPanTiltLimiter(f, clamp(f.pan + ev.panOff, 0, 255), clamp(f.tilt + ev.tiltOff, 0, 255), i);
          s.pan = Number(lim.pan.toFixed(2));
          s.tilt = Number(lim.tilt.toFixed(2));
          s.dim = Math.round(clamp(f.dim * ev.dimMul, 0, 255));
        }
      }
      if (f.type === "par" && pars.length && typeof evalParPatternForFixture === "function") {
        const rank = pars.indexOf(i);
        if (rank >= 0) {
          const ep = evalParPatternForFixture(i, rank, pars.length, fxTime, state.ppPar);
          if (ep) {
            s.dim = Math.round(clamp(Math.max(f.dim, 230) * ep.dimMul, 0, 255));
            s.r = ep.r; s.g = ep.g; s.b = ep.b; s.w = ep.w;
            fxModulatedDim = true;
          }
        }
      }
      if (f.type === "strobe" && strobes.length && typeof evalStrobePatternForFixture === "function") {
        const rank = strobes.indexOf(i);
        if (rank >= 0) {
          const es = evalStrobePatternForFixture(i, rank, strobes.length, fxTime, state.ppStrobe);
          if (es) {
            s.dim = Math.round(clamp(Math.max(f.dim, 240) * es.dimMul, 0, 255));
            s.r = es.r; s.g = es.g; s.b = es.b; s.w = es.w;
            s.strobe = es.strobe;
            s.macro = 0;
            fxModulatedDim = true;
          }
        }
      }
      if (chaseRunning || overrideChase) {
        const ch = evalChaseForFixture(i, fxTime, overrideChase);
        if (ch) {
          const chaseHasAction = !!(state.chase && (state.chase.dimMode !== "none" || state.chase.colMode !== "none"));
          if (!fxModulatedDim && s.dim < 5 && chaseHasAction) {
            s.dim = Math.round(clamp(235 * ch.dimMul, 0, 255));
          } else {
            s.dim = Math.round(clamp(s.dim * ch.dimMul, 0, 255));
          }
          if (f.type === "beam" && ch.beamCol !== null) {
            s.col = ch.beamCol;
          } else if (f.type !== "beam" && ch.rgbw) {
            s.r = ch.rgbw[0];
            s.g = ch.rgbw[1];
            s.b = ch.rgbw[2];
            s.w = f.type === "par" ? ch.rgbw[3] : 0;
          } else if (!fxModulatedDim && f.type !== "beam" && !ch.rgbw && chaseHasAction && (s.r + s.g + s.b + s.w) < 10) {
            s.r = 255;
            s.g = 255;
            s.b = 255;
            s.w = f.type === "par" ? 180 : 255;
            if (f.type === "strobe") s.macro = 0;
          }
        }
      }
      if (phaserRunning && state.phaser && typeof applyPhaserToOutput === "function" && typeof resolvePhaserTargetIndices === "function") {
        const phList = (Array.isArray(phaserTargets) && phaserTargets.length) ? phaserTargets : resolvePhaserTargetIndices(state.phaser, false);
        const phRank = phList.indexOf(i);
        if (phRank >= 0) {
          const prof = getFixtureProfile(f);
          const dm = applyPhaserToOutput(i, f, prof, s, 1, fxTime, state.phaser, phRank, phList.length, 1, 1, 1, 1, false, true, false, false);
          s.dim = Math.round(clamp(s.dim * dm, 0, 255));
          if (f.type === "beam") {
            const lim = applyPanTiltLimiter(f, s.pan, s.tilt, i);
            s.pan = Number(lim.pan.toFixed(2));
            s.tilt = Number(lim.tilt.toFixed(2));
          }
        }
      }
      if (pixelMapRunning && state.pixelMap && typeof applyPixelMapToOutput === "function") {
        const prof = getFixtureProfile(f);
        const dmPm = applyPixelMapToOutput(i, f, prof, s, 1, fxTime, state.pixelMap, 1, 1, null, false, true, false, false);
        s.dim = Math.round(clamp(s.dim * dmPm, 0, 255));
      }
    }
    return s;
  });
}

/* ============================================================================
   UNDO / REDO ENGINE
   ============================================================================ */
function captureUndoSnapshot(fxOverride = null, extraOverrides = null) {
  const ex = (extraOverrides && typeof extraOverrides === "object") ? extraOverrides : null;
  const smSafe = (!Array.isArray(fxOverride) && typeof getSceneMasterSafePersistOverlay === "function")
    ? getSceneMasterSafePersistOverlay()
    : null;
  const ssSafe = (typeof getSuperSceneSafePersistOverlay === "function") ? getSuperSceneSafePersistOverlay() : null;
  return JSON.stringify({
    stage: state.stage,
    stagePresets: state.stagePresets,
    fx: Array.isArray(fxOverride) ? fxOverride : ((smSafe && Array.isArray(smSafe.fx) && smSafe.fx.length === state.fx.length) ? smSafe.fx : state.fx),
    cues: state.cues,
    profileBank: state.profileBank,
    customGroups: state.customGroups,
    cueBanks: state.cueBanks,
    activeCueBankId: state.activeCueBankId,
    customPages: state.customPages,
    activeCustomPageId: state.activeCustomPageId,
    palettes: state.palettes,
    patterns: state.patterns,
    pp: (smSafe && smSafe.pp) ? smSafe.pp : ((ssSafe && ssSafe.pp) ? ssSafe.pp : state.pp),
    ppPar: (smSafe && smSafe.ppPar) ? smSafe.ppPar : ((ssSafe && ssSafe.ppPar) ? ssSafe.ppPar : state.ppPar),
    ppStrobe: (smSafe && smSafe.ppStrobe) ? smSafe.ppStrobe : ((ssSafe && ssSafe.ppStrobe) ? ssSafe.ppStrobe : state.ppStrobe),
    fxMaster: (smSafe && smSafe.fxMaster) ? smSafe.fxMaster : state.fxMaster,
    chase: (smSafe && smSafe.chase) ? smSafe.chase : state.chase,
    phaser: (ex && ex.phaser !== undefined) ? ex.phaser : ((smSafe && smSafe.phaser !== undefined) ? smSafe.phaser : ((ssSafe && ssSafe.phaser !== undefined) ? ssSafe.phaser : state.phaser)),
    customPhasers: (ex && ex.customPhasers) ? ex.customPhasers : ((smSafe && Array.isArray(smSafe.customPhasers)) ? smSafe.customPhasers : state.customPhasers),
    pixelMap: (ex && ex.pixelMap !== undefined) ? ex.pixelMap : ((smSafe && smSafe.pixelMap !== undefined) ? smSafe.pixelMap : ((ssSafe && ssSafe.pixelMap !== undefined) ? ssSafe.pixelMap : state.pixelMap)),
    customPixelMaps: (ex && ex.customPixelMaps) ? ex.customPixelMaps : ((smSafe && Array.isArray(smSafe.customPixelMaps)) ? smSafe.customPixelMaps : state.customPixelMaps),
    matricks: state.matricks,
    colorRecipes: (ex && ex.colorRecipes) ? ex.colorRecipes : ((smSafe && smSafe.colorRecipes) ? smSafe.colorRecipes : ((ssSafe && ssSafe.colorRecipes) ? ssSafe.colorRecipes : state.colorRecipes)),
    layout2d: (ex && ex.layout2d) ? ex.layout2d : ((smSafe && smSafe.layout2d) ? smSafe.layout2d : state.layout2d),
    ptLimit: state.ptLimit,
    maxCh: state.maxCh,
    bpm: state.bpm,
    bpmSync: state.bpmSync,
    mirrorPan: state.mirrorPan,
    aimY: state.aimY,
    tapAimY: state.tapAimY,
    buskFadeSec: state.buskFadeSec,
    customLooks: state.customLooks,
    autoBuskFilter: state.autoBuskFilter,
    rigTemplates: state.rigTemplates,
    customKbd: JSON.parse(JSON.stringify(state.customKbd || { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 })),
    mibCfg: state.mibCfg,
    groupMasters: (smSafe && smSafe.groupMasters) ? smSafe.groupMasters : ((ssSafe && ssSafe.groupMasters) ? ssSafe.groupMasters : state.groupMasters),
    lowlightCfg: state.lowlightCfg,
    sceneMaster: state.sceneMaster,
    stlMultiBand: state.stlMultiBand,
    macros: state.macros,
    setList: state.setList,
    midiMap: state.midiMap,
    superScenes: state.superScenes,
    activeSuperSceneId: state.activeSuperSceneId
  });
}

function pushUndo(forceMain = false, fxOverride = null, extraOverrides = null) {
  if (!forceMain && typeof faderBlind !== "undefined" && faderBlind && typeof pushBlindUndo === "function") {
    pushBlindUndo();
    return;
  }
  const snap = captureUndoSnapshot(fxOverride, extraOverrides);
  if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
  undoStack.push(snap);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack = [];
  syncUndoButtons();
}

function restoreUndoSnapshot(jsonStr) {
  const prevFxSig = state.fx.map((f) => f.type).join(",");
  const prevStSig = JSON.stringify(state.stage);
  const data = JSON.parse(jsonStr);

  stopPlayback(false, false);
  if (typeof stopSuperScene === "function") stopSuperScene(false, true);
  if (typeof cancelAllLiveMacros === "function") cancelAllLiveMacros(true);
  if (typeof resetSceneMasterRuntimeState === "function" && sceneMaster && sceneMaster.armed) resetSceneMasterRuntimeState();
  if (typeof resetBlindRuntimeState === "function" && typeof faderBlind !== "undefined" && faderBlind) resetBlindRuntimeState();
  smoothTrans = null;
  liveBuskBlend = null;
  if (typeof rigCalTest !== "undefined") rigCalTest.active = false;
  activeComboFx = null;
  activeSingleFx = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null };
  fxOverlayCueSlots = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null };
  fxPendingRestore = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null };
  cueDraftSteps = [];
  if (typeof renderCueDraftUI === "function") renderCueDraftUI();
  if (typeof clearEditStepPreview === "function") clearEditStepPreview();
  if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
  Object.assign(state, data);
  if (!state.customKbd || typeof state.customKbd !== "object") {
    state.customKbd = { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 };
  }
  if (!state.mibCfg || typeof state.mibCfg !== "object") state.mibCfg = makeDefaultMibCfg();
  if (!state.groupMasters || typeof state.groupMasters !== "object") state.groupMasters = makeDefaultGroupMasters();
  if (!state.lowlightCfg || typeof state.lowlightCfg !== "object") state.lowlightCfg = makeDefaultLowlightCfg();
  if (!state.sceneMaster || typeof state.sceneMaster !== "object") state.sceneMaster = makeDefaultSceneMaster();
  if (!state.stlMultiBand || typeof state.stlMultiBand !== "object") state.stlMultiBand = makeDefaultStlMultiBand();
  if (!Array.isArray(state.macros)) state.macros = [];
  if (!state.setList || typeof state.setList !== "object") state.setList = makeDefaultSetList();
  if (!Array.isArray(state.setList.songs)) state.setList.songs = [];
  if (!state.midiMap || typeof state.midiMap !== "object") state.midiMap = makeDefaultMidiMap();
  if (!Array.isArray(state.midiMap.entries)) state.midiMap.entries = [];
  if (!Array.isArray(state.superScenes) || !state.superScenes.length) state.superScenes = makeDefaultSuperScenes();
  if (!state.superScenes.some((s) => s && s.id === state.activeSuperSceneId)) state.activeSuperSceneId = state.superScenes[0].id;
  if (typeof rebuildMidiLookupTables === "function") rebuildMidiLookupTables();
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  else if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  if (typeof sanitizePtLimitObj === "function") state.ptLimit = sanitizePtLimitObj(state.ptLimit, state.customGroups, state.fx.length);
  if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  else state.matricks = Object.assign(makeDefaultMatricks(), state.matricks);
  if (!state.colorRecipes || typeof state.colorRecipes !== "object") state.colorRecipes = makeDefaultColorRecipes();
  if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
  if (typeof sanitizePhaserObj === "function") {
    state.phaser = sanitizePhaserObj(state.phaser);
    state.customPhasers = Array.isArray(state.customPhasers) ? state.customPhasers.slice(0, 32).map((p) => sanitizePhaserObj(p)) : [];
  }
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (typeof sanitizePixelMapObj === "function") {
    state.pixelMap = sanitizePixelMapObj(state.pixelMap);
    state.customPixelMaps = Array.isArray(state.customPixelMaps) ? state.customPixelMaps.slice(0, 32).map((p) => sanitizePixelMapObj(p)) : [];
  }
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (!Array.isArray(state.layout2d.order)) state.layout2d.order = [];
  state.layout2d.order = Array.from(new Set(state.layout2d.order.filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length)));
  if (!state.layout2d.manualPos || typeof state.layout2d.manualPos !== "object") state.layout2d.manualPos = {};
  if (typeof cancelLayout2dGesture === "function") cancelLayout2dGesture();
  if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
  if (typeof _refreshLiveRecipeOverrideIfActive === "function") _refreshLiveRecipeOverrideIfActive();
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  mibSettingsDirty = false;
  ensureProfileBankIntegrity();
  sel = new Set(Array.from(sel).filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length));
  if (!sel.size && state.fx.length > 0) sel.add(0);
  if (patTargets) {
    patTargets = patTargets.filter((i) => state.fx[i] && state.fx[i].type === "beam");
    if (!patTargets.length) patTargets = null;
  }
  if (parPatTargets) {
    parPatTargets = parPatTargets.filter((i) => state.fx[i] && state.fx[i].type === "par");
    if (!parPatTargets.length) { parPatTargets = null; parPatActive = false; }
  }
  if (strobePatTargets) {
    strobePatTargets = strobePatTargets.filter((i) => state.fx[i] && state.fx[i].type === "strobe");
    if (!strobePatTargets.length) { strobePatTargets = null; strobePatActive = false; }
  }

  const nextFxSig = state.fx.map((f) => f.type).join(",");
  const nextStSig = JSON.stringify(state.stage);
  if (nextStSig !== prevStSig) rebuildStageEnvironment();
  if (nextFxSig !== prevFxSig) {
    liveOverride.color = null;
    liveBuskBlend = null;
    renderedFaderMode = "";
    rebuild3D();
  }

  syncMasterBarUI();
  syncSelectionUI();
  syncFadersAndRig();
  syncPatternUI();
  syncChaseUI();
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  else if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  else if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  renderPalettes();
  // Sinkronkan ulang slot Cue aktif & level Temp Fader setelah Undo/Redo agar tidak menunjuk tombol usang
  if (Array.isArray(cueSlots) && cueSlots.length && typeof findCueButtonAnywhere === "function") {
    cueSlots = cueSlots.filter((sl) => {
      if (!sl) return false;
      const fnd = findCueButtonAnywhere(sl.btnId);
      if (!fnd || !fnd.btn) return false;
      sl.curBtn = fnd.btn;
      sl.stepIdx = clamp(sl.stepIdx || 0, 0, Math.max(0, (fnd.btn.steps ? fnd.btn.steps.length : 1) - 1));
      return true;
    });
    if (typeof syncPrimaryCueRunnerRef === "function") syncPrimaryCueRunnerRef();
    if (typeof syncCueRunnerBadges === "function") syncCueRunnerBadges();
  }
  if (cueTempValues && typeof findCueButtonAnywhere === "function") {
    Object.keys(cueTempValues).forEach((bid) => {
      if (!findCueButtonAnywhere(bid)) delete cueTempValues[bid];
    });
  }
  renderCueList();
  if (typeof syncCueMibUI === "function") syncCueMibUI(true);
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  renderCustomBoard();
  if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
  syncLiveOverrideUI();
  if (typeof syncMasterSpeedCrossUI === "function") syncMasterSpeedCrossUI();
  if (typeof syncLiveMatricksUI === "function") syncLiveMatricksUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof aimLastHitInfo === "object" && aimLastHitInfo) aimLastHitInfo.valid = false;
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof syncSceneMasterUI === "function") syncSceneMasterUI();
  if (typeof loadMicConfigIntoRuntime === "function") loadMicConfigIntoRuntime();
  if (typeof syncMicBeatUI === "function") syncMicBeatUI();
  if (typeof syncSetListNavBarUI === "function") syncSetListNavBarUI();
  if (typeof syncMidiStatusUI === "function") syncMidiStatusUI();
  if (typeof refreshMidiMapBadges === "function") refreshMidiMapBadges();
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  if ($("#macroMgrModal") && !$("#macroMgrModal").classList.contains("hidden") && typeof renderMacroMgrModal === "function") renderMacroMgrModal();
  if ($("#setListModal") && !$("#setListModal").classList.contains("hidden") && typeof renderSetListModal === "function") renderSetListModal();
  if (typeof refreshRunningFxTargetsForLayoutOrder === "function") refreshRunningFxTargetsForLayoutOrder();
  renderTestRawUI();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  renderDMX(true);
  if (typeof sendFailsafeConfigToEsp32 === "function") sendFailsafeConfigToEsp32();
  persist(true);
  syncUndoButtons();
}

function doUndo() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Undo")) return;
  if (typeof faderBlind !== "undefined" && faderBlind && typeof doBlindUndo === "function") {
    doBlindUndo();
    return;
  }
  if (!undoStack.length) return;
  redoStack.push(captureUndoSnapshot());
  restoreUndoSnapshot(undoStack.pop());
  showToast("Perubahan diurungkan (Undo).");
}

function doRedo() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Redo")) return;
  if (typeof faderBlind !== "undefined" && faderBlind && typeof doBlindRedo === "function") {
    doBlindRedo();
    return;
  }
  if (!redoStack.length) return;
  undoStack.push(captureUndoSnapshot());
  restoreUndoSnapshot(redoStack.pop());
  showToast("Perubahan dikembalikan (Redo).");
}

function syncUndoButtons() {
  const bu = $("#btnUndo");
  const br = $("#btnRedo");
  const locked = !!(typeof liveLocked !== "undefined" && liveLocked);
  const useBlind = !!(typeof faderBlind !== "undefined" && faderBlind && typeof blindUndoStack !== "undefined" && typeof blindRedoStack !== "undefined");
  const undoDisabled = locked || (useBlind ? blindUndoStack.length : undoStack.length) === 0;
  const redoDisabled = locked || (useBlind ? blindRedoStack.length : redoStack.length) === 0;
  if (bu) bu.disabled = undoDisabled;
  if (br) br.disabled = redoDisabled;
  const bbu = $("#btnBlindUndo");
  const bbr = $("#btnBlindRedo");
  if (bbu) bbu.disabled = locked || !useBlind || blindUndoStack.length === 0;
  if (bbr) bbr.disabled = locked || !useBlind || blindRedoStack.length === 0;
}

const _fxIdxCache = {
  fxRef: null,
  len: -1,
  types: [],
  xs: [],
  beam: [],
  par: [],
  strobe: []
};
function _ensureFxIdxCache() {
  const fx = (state && Array.isArray(state.fx)) ? state.fx : [];
  const n = fx.length;
  let dirty = (_fxIdxCache.fxRef !== fx || _fxIdxCache.len !== n);
  if (!dirty) {
    for (let i = 0; i < n; i++) {
      const f = fx[i];
      if (!f || _fxIdxCache.types[i] !== f.type || _fxIdxCache.xs[i] !== f.x) {
        dirty = true;
        break;
      }
    }
  }
  if (!dirty) return _fxIdxCache;
  _fxIdxCache.fxRef = fx;
  _fxIdxCache.len = n;
  _fxIdxCache.types.length = n;
  _fxIdxCache.xs.length = n;
  const bArr = [], pArr = [], sArr = [];
  for (let i = 0; i < n; i++) {
    const f = fx[i];
    const t = f ? f.type : "";
    const x = f ? f.x : 0;
    _fxIdxCache.types[i] = t;
    _fxIdxCache.xs[i] = x;
    if (t === "beam") bArr.push(i);
    else if (t === "par") pArr.push(i);
    else if (t === "strobe") sArr.push(i);
  }
  const cmp = (a, b) => (fx[a].x - fx[b].x) || (a - b);
  bArr.sort(cmp);
  pArr.sort(cmp);
  sArr.sort(cmp);
  _fxIdxCache.beam = bArr;
  _fxIdxCache.par = pArr;
  _fxIdxCache.strobe = sArr;
  return _fxIdxCache;
}

function getBeamIndicesSorted() { return _ensureFxIdxCache().beam; }
function getParIndicesSorted() { return _ensureFxIdxCache().par; }
function getStrobeIndicesSorted() { return _ensureFxIdxCache().strobe; }


const CARD_COLLAPSE_KEY = "zaskia3d_cards_v65";
let lastBeamNudgeFireMs = 0;
let artNetLastOkMs = 0;
let artNetFailCount = 0;
let batteryLevelPct = null;
let batteryCharging = false;
const systemEventLogs = [];

function pushSystemLog(msg, level = "", code = "") {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const ts = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const text = String(msg || "");
  let lvl = String(level || "").toLowerCase();
  if (!lvl) {
    if (/gagal|error|putus|brownout|timeout|ditolak/i.test(text)) lvl = "err";
    else if (/peringatan|warn|idle|lemah|bentrok/i.test(text)) lvl = "warn";
    else lvl = "info";
  }
  systemEventLogs.unshift({ ts, msg: text, level: lvl, code: String(code || "").trim() });
  if (systemEventLogs.length > 80) systemEventLogs.length = 80;
  if (typeof syncIndLogErrBadge === "function") syncIndLogErrBadge();
  if (activeTab === "indikator" && indHealthTab === "log" && typeof renderIndikatorLogs === "function") {
    renderIndikatorLogs();
  }
}

const esp32Monitor = {
  enabled: false, // Default OFF (0% beban ekstra saat Live; paket terkirim tetap aktif!)
  busy: false,
  lastPollMs: 0,
  lastReplyMs: 0,
  lastErr: "",
  rttMs: 0,
  status: null
};

const aiTelemetry = {
  lastStatus: "idle", // "idle" | "ok" | "timeout" | "error" | "fallback"
  lastProvider: "offline",
  lastModel: "",
  lastFeature: "",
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
};
