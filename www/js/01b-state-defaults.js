"use strict";
/* ============================================================================
   Zaskia3D — 01b-state-defaults.js: Default Factory Builders (Fixture, Stage, Chase, MAtricks, Recipes, Palettes, AI, MIB) & Core State Object
   ============================================================================ */
/* ============================================================================
   3. APPLICATION STATE & DATA SANITIZATION (V1, V2, V3 & ZASKIA3D V4)
   ============================================================================ */
function makeDefaultFixture(i, overrides = {}) {
  const type = overrides.type && TYPE_META[overrides.type] ? overrides.type : "beam";
  const wheelDefaults = [0, 35, 55, 75];
  const profId = overrides.profileId || defaultProfileIdForType(type);
  const isStrobe = type === "strobe";
  const base = {
    type,
    profileId: profId,
    label: typeof overrides.label === "string" ? overrides.label.trim().slice(0, 18) : "",
    x: clamp(-3 + (i % 4) * 2, -12, 12),
    y: 5.3,
    z: clamp(-3.2 + Math.floor(i / 4) * 2.2, -10, 10),
    addr: 1 + 16 * i,
    mount: "hanging",
    baseYaw: 0,
    headYaw: 0,
    invertPan: false,
    invertTilt: false,
    panRange: 540,
    tiltRange: 270,
    panTrim: 0,
    tiltTrim: 0,
    beamAngle: TYPE_META[type].defaultAngle,
    dim: type === "beam" ? 255 : 230,
    pan: 127.5,
    tilt: 108,
    col: wheelDefaults[i % 4],
    r: isStrobe ? 0 : 255,
    g: isStrobe ? 0 : 255,
    b: isStrobe ? 0 : 255,
    w: type === "par" ? 180 : 0,
    strobe: 0,
    prism: 0,
    prot: 0,
    prism2: 0,
    fx: 0,
    zoom: 0,
    gobo: 0,
    focus: 128,
    ptSpeed: 0,
    reset: 0,
    lamp: 0,
    ringDim: 0,
    ringCol: 0,
    ringFx: 0,
    macro: 0,
    speed: 0,
    aux1: 0,
    rawCh: new Array(32).fill(0)
  };
  const res = Object.assign(base, overrides);
  const rawArr = new Array(32).fill(0);
  if (Array.isArray(res.rawCh)) {
    for (let k = 0; k < Math.min(32, res.rawCh.length); k++) {
      rawArr[k] = Math.round(safeNum(res.rawCh[k], 0, 255, 0));
    }
  }
  res.rawCh = rawArr;
  return res;
}

function makeFixtureState(f) {
  return {
    dim: f.dim,
    pan: f.pan,
    tilt: f.tilt,
    col: f.col,
    r: f.r ?? (f.type === "strobe" ? 0 : 255),
    g: f.g ?? (f.type === "strobe" ? 0 : 255),
    b: f.b ?? (f.type === "strobe" ? 0 : 255),
    w: f.w ?? 0,
    strobe: f.strobe || 0,
    prism: f.prism || 0,
    prot: f.prot || 0,
    prism2: f.prism2 || 0,
    fx: f.fx || 0,
    zoom: f.zoom ?? 0,
    gobo: f.gobo || 0,
    focus: f.focus ?? 128,
    ptSpeed: f.ptSpeed || 0,
    reset: f.reset || 0,
    lamp: f.lamp || 0,
    ringDim: f.ringDim || 0,
    ringCol: f.ringCol || 0,
    ringFx: f.ringFx || 0,
    macro: f.macro || 0,
    speed: f.speed || 0,
    aux1: f.aux1 || 0,
    rawCh: Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : undefined
  };
}

function makeDefaultChase() {
  return {
    target: "beam",
    dimMode: "chase_lr",
    waveform: "snap",
    width: 35,
    floor: 0,
    dirMode: "fwd",
    block: 1,
    wings: 0,
    shuffle: false,
    shuffleSeed: 1,
    colMode: "none",
    colA: "#ffffff",
    colB: "#00e5ff",
    colC: "#ffb347",
    colD: "#ff2ea6",
    useRecipeA: false,
    useRecipeB: false,
    period: 2,
    beats: 2
  };
}

function makeDefaultMatricks() {
  return {
    timingMode: "delay",
    delaySweepSec: 0,
    overlapPct: 100,
    paletteTiming: true,
    wings: 0,
    dirMode: "fwd",
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1
  };
}

function makeDefaultColorRecipes() {
  return {
    colA: "#ff7a14",
    colB: "#00e5ff",
    presetKey: "amber_cyan"
  };
}

function makeDefaultLayout2d() {
  return {
    proj: "front",
    order: [],
    manualPos: {}
  };
}

function normalizeRecipeColSlot(v) {
  return (v === "A" || v === "B" || v === "AB" || v === "BA") ? v : "";
}

function normalizeStepRecipeColSlot(v) {
  return (v === "A" || v === "B" || v === "AB" || v === "BA" || v === "none") ? v : "";
}

function makeDefaultPalettes() {
  return {
    pos: [
      { id: "pos_def_center",   name: "Vokal",    preset: "center"   },
      { id: "pos_def_fan",      name: "Musik",    preset: "fan"      },
      { id: "pos_def_audience", name: "Penonton", preset: "audience" },
      { id: "pos_def_sky",      name: "Langit",   preset: "sky"      }
    ],
    col: [
      { id: "col_def_putih",     name: "Putih",      col: 0,  rgbw: [255, 255, 255, 255] },
      { id: "col_def_warm",      name: "Warm",       col: 85, rgbw: [255, 216, 155, 180] },
      { id: "col_def_birucyan",  name: "Biru+Cyan",  col: 35, rgbw: [0,   200, 255, 0]   },
      { id: "col_def_merahungu", name: "Merah+Ungu", col: 95, rgbw: [190, 30,  255, 0]   }
    ]
  };
}

function makeDefaultTrusses(W = 10, D = 8, H = 5.5, templateKey = "box4") {
  const halfW = W / 2;
  const halfD = D / 2;
  const tx = Number(Math.max(1.2, halfW - 0.35).toFixed(2));
  const tzBack = Number((-(halfD - 0.5)).toFixed(2));
  const tzFront = Number(Math.max(0.5, halfD - 1.5).toFixed(2));
  const topY = Number((H + 0.12).toFixed(2));
  const spanX = Number((tx * 2 + 0.25).toFixed(2));
  const sideLen = Number((Math.abs(tzFront - tzBack) + 0.24).toFixed(2));
  const sideMidZ = Number(((tzBack + tzFront) / 2).toFixed(2));
  const mk = (idx, shape, x, y, z, len, archH = 1.5, yaw = 0, tilt = 0) => ({
    id: `tr_${templateKey}_${idx}`,
    shape, x, y, z, len, archH, yaw, tilt
  });

  if (templateKey === "empty") return [];
  if (templateKey === "arch") {
    return [
      mk(1, "tower",    -tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(2, "tower",     tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(3, "straight",   0, topY, tzBack,  spanX, 0, 0, 0),
      mk(4, "arch",       0, Number(Math.max(2.6, topY - 1.2).toFixed(2)), tzFront, spanX, 1.9, 0, 0),
      mk(5, "straight", -tx, topY, sideMidZ, sideLen, 0, 90, 0),
      mk(6, "straight",  tx, topY, sideMidZ, sideLen, 0, 90, 0)
    ];
  }
  if (templateKey === "circle") {
    const diam = Number(clamp(Math.min(W, D) * 0.52, 2.5, 6.5).toFixed(2));
    return [
      mk(1, "tower",    -tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(2, "tower",     tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(3, "tower",    -tx, 0,    tzFront, topY, 0, 0, 0),
      mk(4, "tower",     tx, 0,    tzFront, topY, 0, 0, 0),
      mk(5, "straight",   0, topY, tzBack,  spanX, 0, 0, 0),
      mk(6, "straight",   0, topY, tzFront, spanX, 0, 0, 0),
      mk(7, "circle",     0, Number((topY - 0.5).toFixed(2)), sideMidZ, diam, 0, 0, 14)
    ];
  }
  if (templateKey === "vwing") {
    return [
      mk(1, "tower",    -tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(2, "tower",     tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(3, "straight",   0, topY, tzBack,  spanX, 0, 0, 0),
      mk(4, "vwing",      0, Number((topY - 0.4).toFixed(2)), sideMidZ, spanX, 1.4, 0, 0),
      mk(5, "tower",    Number((-tx * 0.85).toFixed(2)), 0, tzFront, 2.2, 0, 0, 0),
      mk(6, "tower",    Number(( tx * 0.85).toFixed(2)), 0, tzFront, 2.2, 0, 0, 0)
    ];
  }
  if (templateKey === "tenda") {
    return [
      mk(1, "tower",    -tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(2, "tower",     tx, 0,    tzBack,  topY, 0, 0, 0),
      mk(3, "tower",    -tx, 0,    tzFront, topY, 0, 0, 0),
      mk(4, "tower",     tx, 0,    tzFront, topY, 0, 0, 0),
      mk(5, "straight",   0, topY, tzBack,  spanX, 0, 0, 0),
      mk(6, "straight",   0, topY, sideMidZ, spanX, 0, 0, 0),
      mk(7, "straight",   0, topY, tzFront, spanX, 0, 0, 0)
    ];
  }
  // Default: box4 (Box 4 Tiang Standar)
  return [
    mk(1, "tower",    -tx, 0,    tzBack,  topY, 0, 0, 0),
    mk(2, "tower",     tx, 0,    tzBack,  topY, 0, 0, 0),
    mk(3, "tower",    -tx, 0,    tzFront, topY, 0, 0, 0),
    mk(4, "tower",     tx, 0,    tzFront, topY, 0, 0, 0),
    mk(5, "straight",   0, topY, tzBack,  spanX, 0, 0, 0),
    mk(6, "straight",   0, topY, tzFront, spanX, 0, 0, 0),
    mk(7, "straight", -tx, topY, sideMidZ, sideLen, 0, 90, 0),
    mk(8, "straight",  tx, topY, sideMidZ, sideLen, 0, 90, 0)
  ];
}

function sanitizeTrussItem(raw, idx = 0) {
  const o = (raw && typeof raw === "object") ? raw : {};
  const validShapes = ["straight", "arch", "circle", "vwing", "tower"];
  const shape = validShapes.includes(o.shape) ? o.shape : "straight";
  return {
    id: (typeof o.id === "string" && o.id.trim()) ? o.id.trim().slice(0, 36) : `tr_${Date.now()}_${idx}`,
    shape,
    x: Number(safeNum(o.x, -16, 16, 0).toFixed(2)),
    y: Number(safeNum(o.y, 0, 14, shape === "tower" ? 0 : 5.5).toFixed(2)),
    z: Number(safeNum(o.z, -16, 16, -2).toFixed(2)),
    len: Number(safeNum(o.len, 1.0, 24.0, shape === "circle" ? 4.5 : (shape === "tower" ? 5.5 : 8.0)).toFixed(2)),
    archH: Number(safeNum(o.archH, -3.5, 4.5, shape === "arch" ? 1.8 : (shape === "vwing" ? 1.4 : 0)).toFixed(2)),
    yaw: Math.round(safeNum(o.yaw, -180, 180, 0)),
    tilt: Math.round(safeNum(o.tilt, -45, 45, 0))
  };
}

function makeDefaultStage(overrides = {}) {
  const W = safeNum(overrides.width, 3, 24, 10);
  const D = safeNum(overrides.depth, 3, 20, 8);
  const H = safeNum(overrides.trussH, 2.5, 12, 5.5);
  return Object.assign({
    width: W,
    depth: D,
    trussH: H,
    deckH: 0.0,
    catwalk: false,
    floorStyle: "grid",
    roofType: "none",
    backdrop: "none",
    backdropBri: 35,
    wings: false,
    speakers: false,
    propMode: "none",
    humanCount: 1,
    showHuman: true,
    trussColor: "silver",
    trusses: makeDefaultTrusses(W, D, H, "box4"),
    enclosure: { enabled: false, pad: 3.5, height: 8.5 },
    quality3d: "med",
    labelShowCh: false
  }, overrides);
}

function sanitizeStageData(rawSt) {
  const r = (rawSt && typeof rawSt === "object") ? rawSt : {};
  const width = safeNum(r.width, 3, 24, 10);
  const depth = safeNum(r.depth, 3, 20, 8);
  const trussH = safeNum(r.trussH, 2.5, 12, 5.5);
  const deckH = Number(safeNum(r.deckH, 0, 1.5, 0).toFixed(2));
  const humanCount = [0, 1, 3, 5].includes(Number(r.humanCount))
    ? Number(r.humanCount)
    : (r.showHuman === false ? 0 : 1);
  const rawEnc = (r.enclosure && typeof r.enclosure === "object") ? r.enclosure : {};
  const trusses = Array.isArray(r.trusses)
    ? r.trusses.slice(0, MAX_TRUSSES).map((t, idx) => sanitizeTrussItem(t, idx))
    : makeDefaultTrusses(width, depth, trussH, "box4");
  return {
    width,
    depth,
    trussH,
    deckH,
    catwalk: !!r.catwalk,
    floorStyle: ["grid", "matte", "reflective"].includes(r.floorStyle) ? r.floorStyle : "grid",
    roofType: ["none", "flat", "arch"].includes(r.roofType) ? r.roofType : "none",
    backdrop: ["none", "curtain", "led"].includes(r.backdrop) ? r.backdrop : "none",
    backdropBri: Math.round(safeNum(r.backdropBri, 0, 100, 35)),
    wings: !!r.wings,
    speakers: !!r.speakers,
    propMode: ["none", "dj", "band"].includes(r.propMode) ? r.propMode : "none",
    humanCount,
    showHuman: humanCount > 0,
    trussColor: r.trussColor === "black" ? "black" : "silver",
    trusses,
    enclosure: {
      enabled: !!rawEnc.enabled,
      pad: Number(safeNum(rawEnc.pad, 1.0, 12.0, 3.5).toFixed(1)),
      height: Number(safeNum(rawEnc.height, 4.0, 16.0, Math.max(8.5, trussH + 2.5)).toFixed(1))
    },
    quality3d: ["low", "med", "high"].includes(r.quality3d) ? r.quality3d : "med",
    labelShowCh: !!r.labelShowCh
  };
}

function makeDefaultEq16Gains() {
  return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
}

function makeDefaultAiTuning() {
  return {
    dropBassMin: 0.36,
    dropRatio: 1.35,
    calmRelease: 0.85,
    phaseLockSec: 7,
    patternLockSec: 8,
    standbySec: 5,
    mcHoldSec: 3.5,
    speedScale: 1.0,
    sizeScale: 1.0,
    crossfadeMs: 500,
    slowBalladOverride: true,
    fatigueAutoRest: true
  };
}

function makeDefaultMibCfg() {
  return { enabled: false, scope: "all", mode: "in_park", timeMode: "auto", fixedSec: 1.2, shutterPadMs: 180, includeOptics: true };
}
function makeDefaultGroupMasters() {
  return {
    beam: { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 },
    par: { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 },
    strobe: { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 }
  };
}
function makeDefaultLowlightCfg() {
  return { enabled: true, levelPct: 20, colorKey: "blue" };
}
function makeDefaultSceneMaster() {
  return { fadeSec: null, autoCommit: true, snapAt: 0.5 };
}
function makeDefaultStlMultiBand() {
  return {
    autoGain: true,
    silentHold: true,
    autoBpm: false,
    bands: {
      bass: { enabled: true, sens: 65, cooldownMs: 240, divider: 1, action: "chase", cueId: "" },
      mid:  { enabled: false, sens: 60, cooldownMs: 420, divider: 1, action: "col_cycle", cueId: "" },
      high: { enabled: false, sens: 62, cooldownMs: 320, divider: 1, action: "beam_hit", cueId: "" }
    }
  };
}
function makeDefaultSetList() {
  return { visible: false, activeIdx: -1, songs: [] };
}

function makeDefaultMidiMap() {
  return { enabled: true, softTakeover: false, ledFeedback: true, entries: [] };
}

function makeDefaultSuperScene(id = "ss_main", name = "Super Scene 1") {
  return {
    id,
    name,
    audioName: "",
    bpm: 120,
    durationSec: 60,
    loop: false,
    snapBeat: true,
    tracks: [
      { id: "trk_1", name: "Cue / Scene", muted: false, solo: false, blocks: [] },
      { id: "trk_2", name: "FX / Visual", muted: false, solo: false, blocks: [] },
      { id: "trk_3", name: "Color & Mixer", muted: false, solo: false, blocks: [] },
      { id: "trk_4", name: "Macro / Impact", muted: false, solo: false, blocks: [] }
    ]
  };
}

function makeDefaultSuperScenes() {
  return [makeDefaultSuperScene("ss_main", "Super Scene 1")];
}

const _initProfBank = makeDefaultProfileBank();
let state = {
  stage: makeDefaultStage(),
  stagePresets: [],
  fx: [0, 1, 2, 3].map((i) => makeDefaultFixture(i)),
  cues: [],
  profileBank: _initProfBank,
  profiles: {
    beam: _initProfBank.find((p) => p.id === "builtin_redsun_271"),
    par: _initProfBank.find((p) => p.id === "builtin_par_rgbw8"),
    strobe: _initProfBank.find((p) => p.id === "builtin_strobe_8ch")
  },
  customPresets: [],
  customGroups: [],
  patterns: [],
  pp: { type: "ballyhoo", size: 42, panSize: 42, tiltSize: 42, rotate: 0, period: 4, beats: 4, spread: 25, rev: false, dirMode: "fwd", mirror: true, wings: 2, block: 1, group: 0, shuffle: false, shuffleSeed: 1, target: "all" },
  ppPar: { type: "warm_breath", intensity: 100, period: 4, beats: 4, spread: 25, rev: false, dirMode: "fwd", mirror: false, wings: 0, block: 1, group: 0, shuffle: false, shuffleSeed: 1, target: "all", colA: "#ff7a14", colB: "#00e5ff", useRecipeA: false, useRecipeB: false, waveform: "off", width: 35, floor: 0 },
  ppStrobe: { type: "drop_mgun", intensity: 100, period: 2, beats: 2, spread: 25, rev: false, dirMode: "fwd", mirror: false, wings: 0, block: 1, group: 0, shuffle: false, shuffleSeed: 1, target: "all", colA: "#ffffff", colB: "#00e5ff", useRecipeA: false, useRecipeB: false, waveform: "off", width: 35, floor: 0 },
  fxMaster: { sizeMul: 100, softSec: 0 },
  chase: makeDefaultChase(),
  phaser: null,
  customPhasers: [],
  pixelMap: null,
  customPixelMaps: [],
  matricks: makeDefaultMatricks(),
  colorRecipes: makeDefaultColorRecipes(),
  layout2d: makeDefaultLayout2d(),
  palettes: makeDefaultPalettes(),
  ptLimit: { enabled: false, panMin: 20, panMax: 235, tiltMin: 25, tiltMax: 220, dimMin: 0, dimMax: 100, byGroup: {}, byFixture: {} },
  cueBanks: [{ id: "bank_main", name: "Bank 1 · Utama", buttons: [] }],
  activeCueBankId: "bank_main",
  customPages: [{ id: "page_main", name: "Halaman 1 · Show", items: [] }],
  activeCustomPageId: "page_main",
  customBarFolded: false,
  micConfig: { action: "chase", sens: 65, cooldownMs: 240, divider: 1, bassIso: true, autoGain: true, autoBpm: false, silentHold: true },
  aiDirector: {
    profile: "koplo",
    auth: { motion: true, color: true, dim: true, gobo: true },
    autoFreeze: false,
    autoStandby: true,
    autoBpm: true,
    autoDropFlash: false,
    bypassMc: false,
    sens: 65,
    audioGain: 1.0,
    eq16Gains: makeDefaultEq16Gains(),
    noiseFloor: 0.04,
    vocalBaseRatio: 1.45,
    deviceId: "",
    hybridEnabled: false,
    hybridTrigger: "song",
    hybridApplyProfile: false,
    tuning: makeDefaultAiTuning(),
    rlScores: {}
  },
  aiGen: {
    engine: "offline",
    geminiModel: "auto",
    openrouterModel: "auto",
    timeoutSec: 30,
    modelFilter: "all",
    termuxUrl: "http://127.0.0.1:8080/v1/chat/completions",
    termuxModel: "local-model"
  },
  autoShow: { trackName: "", bpm: 120, segments: [] },
  artnet: { enabled: false, autoStart: false, ip: "192.168.4.1", port: 6454, universe: 0, hz: 35, wakeLock: true, failsafeEnabled: true, failsafeTimeoutSec: 2.5, failsafeMode: 1 },
  esp32Cfg: { txMode: 0, wifiChannel: 6, dmxTiming: 0, wifiMode: 0, apHidden: false, apSsid: "Zaskia lighting", apPass: "zaskialighting", staSsid: "", staPass: "" },
  maxCh: 256,
  bpm: 120,
  bpmSync: false,
  simMotor: true,
  haze: 55,
  mirrorPan: false,
  aimY: 1.6,
  tapAimY: 0,
  transFadeSec: 0,
  buskFadeSec: 0,
  customLooks: {},
  autoBuskFilter: { pat: true, col: true, opt: true, chase: true },
  rigTemplates: [],
  customKbd: { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 },
  mibCfg: makeDefaultMibCfg(),
  groupMasters: makeDefaultGroupMasters(),
  lowlightCfg: makeDefaultLowlightCfg(),
  sceneMaster: makeDefaultSceneMaster(),
  stlMultiBand: makeDefaultStlMultiBand(),
  macros: [],
  setList: makeDefaultSetList(),
  midiMap: makeDefaultMidiMap(),
  superScenes: makeDefaultSuperScenes(),
  activeSuperSceneId: "ss_main"
};
