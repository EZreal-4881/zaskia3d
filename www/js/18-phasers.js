// ============================================================================
// 18-phasers.js — Fase 4 grandMA3: Next-Gen FX Engine (Phasers Multi-Step)
// Classic non-module script (global scope, zero-allocation 60fps loop, 0px Live overhead)
// ============================================================================

const PHASER_MAX_STEPS = 4;
const PHASER_MIN_STEPS = 2;

const PHASER_OPT_SNAP_LABELS = [
  "Tetap",
  "Clear / Open",
  "Prisma",
  "Prisma Spin",
  "Strobe Pulse"
];

function makeDefaultPhaserStep(overrides = null) {
  const base = {
    width: 50,         // 10..200 (normalized across all steps)
    transition: 80,    // 0 (snap) .. 100 (full smooth curve)
    accel: -60,        // -100 .. +100 (cubic spline departure slope)
    decel: 70,         // -100 .. +100 (cubic spline arrival braking)
    dim: 100,          // 0 .. 100 (%)
    pan: 0,            // Rel: -127..127 DMX | Abs: 0..255
    tilt: 0,           // Rel: -127..127 DMX (+ = raise via applyTiltRaiseDelta) | Abs: 0..255
    colMode: "recipeA",// "hex" | "recipeA" | "recipeB"
    colHex: "#ffffff",
    zoom: 0,           // 0 .. 100 (%) -> continuous DMX 0..255
    optSnap: 0         // 0=keep, 1=open, 2=prism, 3=prism+spin, 4=strobe-pulse (discrete mechanical snap!)
  };
  return (overrides && typeof overrides === "object") ? Object.assign(base, overrides) : base;
}

const PHASER_BUILTIN_PRESETS = [
  {
    id: "ph_flyout",
    name: "🚀 Ballyhoo Flyout",
    cat: "beam",
    target: "beam",
    attrs: { dim: true, pt: true, col: false, opt: false },
    ptMode: "rel",
    period: 3.2,
    beats: 4,
    speedMul: 1,
    spread: 120,
    dirMode: "fwd",
    wings: 2,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 45, transition: 85, accel: -70, decel: 85, dim: 100, pan: 24, tilt: 40, colMode: "recipeA", colHex: "#ffffff", zoom: 0, optSnap: 0 },
      { width: 55, transition: 85, accel: -60, decel: 80, dim: 0,   pan: -24, tilt: -38, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 }
    ]
  },
  {
    id: "ph_whip_ab",
    name: "🎨 Color-Dim Whip A/B",
    cat: "all",
    target: "all",
    attrs: { dim: true, pt: false, col: true, opt: false },
    ptMode: "rel",
    period: 2.0,
    beats: 2,
    speedMul: 1,
    spread: 180,
    dirMode: "fwd",
    wings: 0,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 32, transition: 80, accel: 95, decel: 95, dim: 100, pan: 0, tilt: 0, colMode: "recipeA", colHex: "#ff7a14", zoom: 0, optSnap: 0 },
      { width: 68, transition: 75, accel: 85, decel: 90, dim: 20,  pan: 0, tilt: 0, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 }
    ]
  },
  {
    id: "ph_circle_zoom",
    name: "🌀 Circle + Zoom Pulse",
    cat: "beam",
    target: "beam",
    attrs: { dim: false, pt: true, col: false, opt: true },
    ptMode: "rel",
    period: 4.0,
    beats: 4,
    speedMul: 1,
    spread: 90,
    dirMode: "fwd",
    wings: 0,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 25, transition: 100, accel: -100, decel: 100, dim: 100, pan: 36,  tilt: 0,   colMode: "recipeA", colHex: "#ffffff", zoom: 0,  optSnap: 0 },
      { width: 25, transition: 100, accel: -100, decel: 100, dim: 100, pan: 0,   tilt: 32,  colMode: "recipeA", colHex: "#ffffff", zoom: 85, optSnap: 0 },
      { width: 25, transition: 100, accel: -100, decel: 100, dim: 100, pan: -36, tilt: 0,   colMode: "recipeB", colHex: "#00e5ff", zoom: 0,  optSnap: 0 },
      { width: 25, transition: 100, accel: -100, decel: 100, dim: 100, pan: 0,   tilt: -32, colMode: "recipeB", colHex: "#00e5ff", zoom: 85, optSnap: 0 }
    ]
  },
  {
    id: "ph_tilt_strobe",
    name: "⚡ Tilt-Snap Strobe",
    cat: "beam",
    target: "beam",
    attrs: { dim: true, pt: true, col: false, opt: true },
    ptMode: "rel",
    period: 2.0,
    beats: 2,
    speedMul: 1,
    spread: 180,
    dirMode: "fwd",
    wings: 0,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 35, transition: 15, accel: 90, decel: -60, dim: 100, pan: 0, tilt: 42,  colMode: "recipeA", colHex: "#ffffff", zoom: 0, optSnap: 4 },
      { width: 65, transition: 25, accel: 60, decel: 80,  dim: 0,   pan: 0, tilt: -34, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 1 }
    ]
  },
  {
    id: "ph_breathe_ab",
    name: "🌊 Breathe Dimmer A/B",
    cat: "all",
    target: "all",
    attrs: { dim: true, pt: false, col: true, opt: false },
    ptMode: "rel",
    period: 4.5,
    beats: 4,
    speedMul: 1,
    spread: 90,
    dirMode: "fwd",
    wings: 2,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 50, transition: 100, accel: -100, decel: 100, dim: 100, pan: 0, tilt: 0, colMode: "recipeA", colHex: "#ffb347", zoom: 0, optSnap: 0 },
      { width: 50, transition: 100, accel: -100, decel: 100, dim: 22,  pan: 0, tilt: 0, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 }
    ]
  },
  {
    id: "ph_cross_fan",
    name: "✖ Beam Cross-Fan",
    cat: "beam",
    target: "beam",
    attrs: { dim: true, pt: true, col: true, opt: false },
    ptMode: "rel",
    period: 3.6,
    beats: 4,
    speedMul: 1,
    spread: 120,
    dirMode: "fwd",
    wings: 2,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 34, transition: 85, accel: -60, decel: 75, dim: 100, pan: 48,  tilt: 26,  colMode: "recipeA", colHex: "#ff7a14", zoom: 0, optSnap: 0 },
      { width: 33, transition: 85, accel: -60, decel: 75, dim: 75,  pan: -48, tilt: 12,  colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 },
      { width: 33, transition: 85, accel: -60, decel: 75, dim: 15,  pan: 0,   tilt: -30, colMode: "recipeA", colHex: "#ffffff", zoom: 0, optSnap: 0 }
    ]
  },
  {
    id: "ph_par_whip",
    name: "🌈 Par Wave Whip",
    cat: "par",
    target: "par",
    attrs: { dim: true, pt: false, col: true, opt: false },
    ptMode: "rel",
    period: 2.4,
    beats: 2,
    speedMul: 1,
    spread: 240,
    dirMode: "fwd",
    wings: 0,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 25, transition: 75, accel: 90, decel: 90, dim: 100, pan: 0, tilt: 0, colMode: "recipeA", colHex: "#ff2ea6", zoom: 0, optSnap: 0 },
      { width: 35, transition: 75, accel: 60, decel: 85, dim: 65,  pan: 0, tilt: 0, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 },
      { width: 40, transition: 75, accel: -40, decel: 80, dim: 10, pan: 0, tilt: 0, colMode: "hex",     colHex: "#1d4ed8", zoom: 0, optSnap: 0 }
    ]
  },
  {
    id: "ph_blinder_decay",
    name: "💥 Blinder Impact Decay",
    cat: "all",
    target: "all",
    attrs: { dim: true, pt: false, col: true, opt: false },
    ptMode: "rel",
    period: 2.0,
    beats: 2,
    speedMul: 1,
    spread: 0,
    dirMode: "fwd",
    wings: 0,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 18, transition: 95, accel: 100, decel: 100, dim: 100, pan: 0, tilt: 0, colMode: "hex",     colHex: "#fff5dc", zoom: 0, optSnap: 0 },
      { width: 82, transition: 10, accel: 0,   decel: 0,   dim: 0,   pan: 0, tilt: 0, colMode: "recipeA", colHex: "#ff7a14", zoom: 0, optSnap: 0 }
    ]
  },
  {
    id: "ph_prism_burst",
    name: "💎 Prism Burst Sweep",
    cat: "beam",
    target: "beam",
    attrs: { dim: true, pt: true, col: true, opt: true },
    ptMode: "rel",
    period: 3.6,
    beats: 4,
    speedMul: 1,
    spread: 180,
    dirMode: "fwd",
    wings: 2,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 35, transition: 65, accel: 50,  decel: 85, dim: 100, pan: 30,  tilt: 38,  colMode: "recipeA", colHex: "#00e5ff", zoom: 20, optSnap: 3 },
      { width: 30, transition: 65, accel: -50, decel: 75, dim: 85,  pan: -30, tilt: 16,  colMode: "recipeB", colHex: "#ff2ea6", zoom: 75, optSnap: 2 },
      { width: 35, transition: 65, accel: -60, decel: 80, dim: 5,   pan: 0,   tilt: -35, colMode: "recipeA", colHex: "#ffffff", zoom: 0,  optSnap: 1 }
    ]
  },
  {
    id: "ph_strobe_kick",
    name: "🥁 Strobe 4-Step Kick",
    cat: "strobe",
    target: "strobe",
    attrs: { dim: true, pt: false, col: true, opt: false },
    ptMode: "rel",
    period: 1.6,
    beats: 2,
    speedMul: 1,
    spread: 180,
    dirMode: "fwd",
    wings: 0,
    block: 1,
    group: 0,
    shuffle: false,
    shuffleSeed: 1,
    steps: [
      { width: 18, transition: 25, accel: 95, decel: 70, dim: 100, pan: 0, tilt: 0, colMode: "recipeA", colHex: "#ffffff", zoom: 0, optSnap: 0 },
      { width: 32, transition: 25, accel: 40, decel: 70, dim: 0,   pan: 0, tilt: 0, colMode: "recipeA", colHex: "#ffffff", zoom: 0, optSnap: 0 },
      { width: 18, transition: 25, accel: 95, decel: 70, dim: 100, pan: 0, tilt: 0, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 },
      { width: 32, transition: 25, accel: 40, decel: 70, dim: 0,   pan: 0, tilt: 0, colMode: "recipeB", colHex: "#00e5ff", zoom: 0, optSnap: 0 }
    ]
  }
];

// Wrap siklus (satuan CYCLE, bukan radian seperti phase01 di 02-patterns.js)
function _phWrap01(c) { return ((c % 1) + 1) % 1; }

function clonePhaserStep(st) {
  const s = (st && typeof st === "object") ? st : {};
  return {
    width: Number(s.width ?? 50),
    transition: Number(s.transition ?? 80),
    accel: Number(s.accel ?? 0),
    decel: Number(s.decel ?? 0),
    dim: Number(s.dim ?? 100),
    pan: Number(s.pan ?? 0),
    tilt: Number(s.tilt ?? 0),
    colMode: s.colMode || "recipeA",
    colHex: s.colHex || "#ffffff",
    zoom: Number(s.zoom ?? 0),
    optSnap: Number(s.optSnap ?? 0)
  };
}

function clonePhaserObj(src) {
  const p = (src && typeof src === "object") ? src : PHASER_BUILTIN_PRESETS[0];
  const at = (p.attrs && typeof p.attrs === "object") ? p.attrs : {};
  const rawSteps = (Array.isArray(p.steps) && p.steps.length >= PHASER_MIN_STEPS)
    ? p.steps.slice(0, PHASER_MAX_STEPS)
    : PHASER_BUILTIN_PRESETS[0].steps;
  return {
    id: String(p.id || "ph_custom"),
    name: String(p.name || "Phaser Kustom"),
    target: String(p.target || "all"),
    attrs: {
      dim: at.dim !== undefined ? !!at.dim : true,
      pt: !!at.pt,
      col: !!at.col,
      opt: !!at.opt
    },
    ptMode: p.ptMode === "abs" ? "abs" : "rel",
    period: Number(p.period ?? 3.2),
    beats: Number(p.beats ?? 4),
    speedMul: Number(p.speedMul ?? 1),
    spread: Number(p.spread ?? 120),
    dirMode: ["fwd", "rev", "bounce"].includes(p.dirMode) ? p.dirMode : "fwd",
    wings: [0, 2, 4].includes(Number(p.wings)) ? Number(p.wings) : 0,
    block: [1, 2, 4].includes(Number(p.block)) ? Number(p.block) : 1,
    group: [0, 2, 3, 4].includes(Number(p.group)) ? Number(p.group) : 0,
    shuffle: !!p.shuffle,
    shuffleSeed: Math.max(1, Math.round(Number(p.shuffleSeed) || 1)),
    steps: rawSteps.map(clonePhaserStep)
  };
}

function makeDefaultPhaser() {
  return clonePhaserObj(PHASER_BUILTIN_PRESETS[0]);
}

function sanitizePhaserStep(raw, ptMode = "rel", fallbackIdx = 0) {
  const s = (raw && typeof raw === "object") ? raw : {};
  const isAbs = ptMode === "abs";
  const colMode = (s.colMode === "hex" || s.colMode === "recipeA" || s.colMode === "recipeB")
    ? s.colMode
    : (fallbackIdx % 2 === 0 ? "recipeA" : "recipeB");
  const hex = (typeof s.colHex === "string" && /^#[0-9a-fA-F]{6}$/.test(s.colHex)) ? s.colHex.toLowerCase() : "#ffffff";
  return {
    width: Math.round(safeNum(s.width, 10, 200, 50)),
    transition: Math.round(safeNum(s.transition, 0, 100, 80)),
    accel: Math.round(safeNum(s.accel, -100, 100, 0)),
    decel: Math.round(safeNum(s.decel, -100, 100, 0)),
    dim: Math.round(safeNum(s.dim, 0, 100, fallbackIdx === 0 ? 100 : 0)),
    pan: Math.round(safeNum(s.pan, isAbs ? 0 : -127, isAbs ? 255 : 127, isAbs ? 128 : 0)),
    tilt: Math.round(safeNum(s.tilt, isAbs ? 0 : -127, isAbs ? 255 : 127, isAbs ? 128 : 0)),
    colMode,
    colHex: hex,
    zoom: Math.round(safeNum(s.zoom, 0, 100, 0)),
    optSnap: clamp(Math.round(Number(s.optSnap) || 0), 0, 4)
  };
}

function sanitizePhaserObj(raw, validGroups = null) {
  const def = makeDefaultPhaser();
  if (!raw || typeof raw !== "object") return def;
  const ptMode = raw.ptMode === "abs" ? "abs" : "rel";
  const rawTgt = typeof raw.target === "string" ? raw.target.trim().slice(0, 60) : "all";
  let cleanTgt = "all";
  if (["all", "beam", "par", "strobe", "both", "selected"].includes(rawTgt)) {
    cleanTgt = rawTgt;
  } else if (rawTgt.startsWith("grp:")) {
    const gid = rawTgt.slice(4);
    const grpList = Array.isArray(validGroups) ? validGroups : ((typeof state !== "undefined" && state && Array.isArray(state.customGroups)) ? state.customGroups : null);
    cleanTgt = (!grpList || grpList.some((g) => g && g.id === gid)) ? rawTgt : "all";
  }
  const at = (raw.attrs && typeof raw.attrs === "object") ? raw.attrs : {};
  let dimOn = at.dim !== undefined ? !!at.dim : true;
  let ptOn = !!at.pt;
  let colOn = !!at.col;
  let optOn = !!at.opt;
  if (!dimOn && !ptOn && !colOn && !optOn) dimOn = true;

  const rawSteps = Array.isArray(raw.steps) ? raw.steps.slice(0, PHASER_MAX_STEPS) : [];
  const steps = [];
  for (let k = 0; k < rawSteps.length; k++) {
    steps.push(sanitizePhaserStep(rawSteps[k], ptMode, k));
  }
  while (steps.length < PHASER_MIN_STEPS) {
    steps.push(sanitizePhaserStep(null, ptMode, steps.length));
  }
  return {
    id: (typeof raw.id === "string" && raw.id.trim()) ? raw.id.trim().slice(0, 44) : def.id,
    name: (typeof raw.name === "string" && raw.name.trim()) ? raw.name.trim().slice(0, 36) : def.name,
    target: cleanTgt,
    attrs: { dim: dimOn, pt: ptOn, col: colOn, opt: optOn },
    ptMode,
    period: Number(safeNum(raw.period, 0.25, 20, def.period).toFixed(2)),
    beats: Number(safeNum(raw.beats, 0.5, 32, def.beats).toFixed(2)),
    speedMul: Number(safeNum(raw.speedMul, 0.25, 4, 1).toFixed(2)),
    spread: Math.round(safeNum(raw.spread, 0, 360, def.spread)),
    dirMode: ["fwd", "rev", "bounce"].includes(raw.dirMode) ? raw.dirMode : "fwd",
    wings: [0, 2, 4].includes(Number(raw.wings)) ? Number(raw.wings) : 0,
    block: [1, 2, 4].includes(Number(raw.block)) ? Number(raw.block) : 1,
    group: [0, 2, 3, 4].includes(Number(raw.group)) ? Number(raw.group) : 0,
    shuffle: !!raw.shuffle,
    shuffleSeed: Math.max(1, Math.round(safeNum(raw.shuffleSeed, 1, 999999, 1))),
    steps
  };
}

// ============================================================================
// ZERO-ALLOCATION PRE-ALLOCATED SCRATCH & TARGET CACHES (60 FPS SAFE)
// ============================================================================

// Re-entrancy safe: NEVER shares _matricksScratch from 02-patterns.js!
const _phaserMatricksOut = {
  phaseRank: 0, phaseDenom: 1, phaseNorm: 0, sweepNorm: 0,
  delayMs: 0, wingIdx: 0, wingFlip: false, panSign: 1, wings: 0
};

const _phaserCurveOut = {
  stepIdx: 0,
  nextIdx: 1,
  localP: 0,
  blend: 0,
  snapToNext: false
};

const _phaserEvalOut = {
  valid: false,
  dimNorm: 1,
  panVal: 0,
  tiltVal: 0,
  r: 255,
  g: 255,
  b: 255,
  w: 0,
  beamColDmx: 0,
  zoomDmx: 0,
  optSnap: 0,
  stepIdx: 0,
  blend: 0,
  periodSec: 3.2
};

const _phColABuf = [255, 255, 255];
const _phColBBuf = [0, 229, 255];

// Pre-allocated target caches: slot 0 = live/default, slot 1 = live_base (Blind isolation)
const _phaserTargetCaches = [
  { fxRef: null, fxLen: -1, target: "", extraIds: [], extraLen: -1, l2dSig: "", types: [], profIds: [], xs: [], list: [] },
  { fxRef: null, fxLen: -1, target: "", extraIds: [], extraLen: -1, l2dSig: "", types: [], profIds: [], xs: [], list: [] }
];
const _phaserSlotListScratch = [];

// Pre-allocated Canvas 2D curve visualizer state & buffers (0 allocations on redraw)
let _phaserActiveStepIdx = 0;
let _phaserLastCanvasDrawMs = 0;
let _phaserViewMode = "curve"; // "curve" | "xy"
let _phaserXyDragIdx = -1;
let _phaserXyDragUndoDone = false;
const _PH_CURVE_SAMPLES = 96;
const _phCurveDimY = new Float32Array(_PH_CURVE_SAMPLES + 1);
const _phCurveTiltY = new Float32Array(_PH_CURVE_SAMPLES + 1);
const _phCurveStepAt = new Uint8Array(_PH_CURVE_SAMPLES + 1);
const _phStepBounds = new Float32Array(PHASER_MAX_STEPS + 1);
const _phStepRgbKey = new Int32Array(PHASER_MAX_STEPS);
const _phStepRgbCss = ["rgb(255,255,255)", "rgb(0,229,255)", "rgb(255,179,71)", "rgb(255,46,166)"];
const _PH_STEP_LABELS = ["S1", "S2", "S3", "S4"];

// Pre-allocated Visual XY Move Path Editor buffers (0 allocations in 60fps render loop!)
const _PH_XY_SAMPLES = 96;
const _phXyPanBuf = new Float32Array(_PH_XY_SAMPLES + 1);
const _phXyTiltBuf = new Float32Array(_PH_XY_SAMPLES + 1);
const _phXyStepPxX = new Float32Array(PHASER_MAX_STEPS);
const _phXyStepPxY = new Float32Array(PHASER_MAX_STEPS);
const _phXyBoundsScratch = { enabled: false, panMin: 0, panMax: 255, tiltMin: 0, tiltMax: 255 };
const _phXyRefScratch = { pan: 127.5, tilt: 108, panDir: 1, tiltDir: -1, fx: null };
const _PH_XY_WP_LABELS = ["1", "2", "3", "4"];
const _PH_DASH_33 = [3, 3];
const _PH_DASH_43 = [4, 3];
const _PH_DASH_NONE = [];
let _phXyLastCoordKey = -1;

function invalidatePhaserTargetCaches() {
  _phaserTargetCaches[0].fxRef = null;
  _phaserTargetCaches[0].fxLen = -1;
  _phaserTargetCaches[1].fxRef = null;
  _phaserTargetCaches[1].fxLen = -1;
}

// ============================================================================
// AUTHENTIC grandMA3 PHASER CURVE MATH (WIDTH + TRANSITION + ACCEL/DECEL CUBIC SPLINE)
// ============================================================================

// Monotonic cubic Hermite spline on x in [0, 1] with departure tangent m0 (Accel)
// and arrival tangent m1 (Decel). Guaranteed strictly bounded in [0, 1] with 0 overshoot!
function evalPhaserHermite(x, accelPct, decelPct) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const a = clamp(Number(accelPct) || 0, -100, 100) * 0.01;
  const d = clamp(Number(decelPct) || 0, -100, 100) * 0.01;
  // Accel: -100% -> m0=0 (slow ease-in), 0% -> m0=1 (linear), +100% -> m0=3 (fast whip kick)
  const m0 = a >= 0 ? (1 + 2 * a) : (1 + a);
  // Decel: +100% -> m1=0 (soft brake), 0% -> m1=1 (linear), -100% -> m1=3 (hard slam)
  const m1 = d >= 0 ? (1 - d) : (1 - 2 * d);
  const x2 = x * x;
  const x3 = x2 * x;
  const y = (m0 + m1 - 2) * x3 + (3 - 2 * m0 - m1) * x2 + m0 * x;
  return y < 0 ? 0 : (y > 1 ? 1 : y);
}

// Evaluates step index & spline blend at normalized cycle phase phi in [0, 1).
// Writes result into pre-allocated `out` object (0 allocations!).
function evalPhaserCurveAtPhase(phCfg, phiRaw, masterCrossPct = null, out = _phaserCurveOut) {
  const steps = phCfg && phCfg.steps;
  const count = steps ? Math.min(PHASER_MAX_STEPS, steps.length) : 0;
  if (count < PHASER_MIN_STEPS) {
    out.stepIdx = 0; out.nextIdx = 0; out.localP = 0; out.blend = 0; out.snapToNext = false;
    return out;
  }
  const phi = _phWrap01(phiRaw);
  let totalW = 0;
  for (let k = 0; k < count; k++) {
    const w = steps[k] ? Number(steps[k].width) : 50;
    totalW += (w > 1 ? w : 10);
  }
  if (totalW <= 0) totalW = count * 50;

  let acc = 0;
  let stepIdx = count - 1;
  let stepStart = 0;
  let stepSpan = 1 / count;
  for (let k = 0; k < count; k++) {
    const w = steps[k] ? Number(steps[k].width) : 50;
    const span = (w > 1 ? w : 10) / totalW;
    const end = (k === count - 1) ? 1 : (acc + span);
    if (phi < end || k === count - 1) {
      stepIdx = k;
      stepStart = acc;
      stepSpan = Math.max(0.0001, end - acc);
      break;
    }
    acc = end;
  }

  const nextIdx = (stepIdx + 1) % count;
  const localP = clamp((phi - stepStart) / stepSpan, 0, 1);
  const st = steps[stepIdx];
  const rawT = clamp(Number(st.transition ?? 80) * 0.01, 0, 1);

  // Master Cross modulation (v12.7.0): <50% sharpens toward snap; >50% smooths toward 100%
  let effT = rawT;
  if (masterCrossPct !== null && Number.isFinite(masterCrossPct)) {
    const mc = clamp(masterCrossPct, 0, 100);
    if (mc < 50) effT = rawT * (mc * 0.02);
    else effT = rawT + (1 - rawT) * ((mc - 50) * 0.02);
  }

  let blend = 0;
  if (effT <= 0.005) {
    blend = 0; // Pure grandMA3 snap at step edge!
  } else {
    const holdFrac = 1 - effT;
    if (localP <= holdFrac) {
      blend = 0;
    } else {
      const uTrans = (localP - holdFrac) / effT;
      blend = evalPhaserHermite(uTrans, st.accel, st.decel);
    }
  }

  out.stepIdx = stepIdx;
  out.nextIdx = nextIdx;
  out.localP = localP;
  out.blend = blend;
  out.snapToNext = blend >= 0.5;
  return out;
}

// ============================================================================
// MIXED-RIG TILT OFFSET HELPER (HONORS standing vs hanging + applyTiltRaiseDelta)
// ============================================================================

function applyPhaserTiltOffset(f, baseTilt, tiltDeltaDmx) {
  const cur = clamp(Number(baseTilt) || 0, 0, 255);
  const delta = Number(tiltDeltaDmx) || 0;
  if (Math.abs(delta) <= 0.0001) return cur;
  if (delta > 0) {
    // Positive delta = RAISE beam UP -> delegate directly to authoritative applyTiltRaiseDelta!
    if (typeof applyTiltRaiseDelta === "function") {
      return applyTiltRaiseDelta(f, cur, delta);
    }
    if (!f || f.mount !== "standing") {
      return cur <= 127.5 ? clamp(cur - delta, 0, 255) : clamp(cur + delta, 0, 255);
    }
    return cur <= 127.5 ? Math.min(127.5, cur + delta) : Math.max(127.5, cur - delta);
  }
  // Negative delta = LOWER beam DOWN -> exact mirror direction of applyTiltRaiseDelta
  const d = -delta;
  if (!f || f.mount !== "standing") {
    // Hanging: 127.5 is straight down; lowering moves toward 127.5 (and through if large sweep)
    return cur <= 127.5 ? clamp(cur + d, 0, 255) : clamp(cur - d, 0, 255);
  }
  // Standing: 127.5 is straight up; lowering moves away from 127.5 toward floor/audience
  return cur <= 127.5 ? clamp(cur - d, 0, 255) : clamp(cur + d, 0, 255);
}

// ============================================================================
// TARGET RESOLUTION (FASE 1 MATRICKS + FASE 3 2D LAYOUT SWIPE-ORDER)
// ============================================================================

function getPhaserEffectivePeriodSec(phCfg = null) {
  const p = phCfg || (state && state.phaser) || makeDefaultPhaser();
  const beatSec = 60 / clamp((state && state.bpm) || 120, 40, 240);
  const base = (state && state.bpmSync)
    ? Math.max(0.25, (Number(p.beats) || 4) * beatSec)
    : Math.max(0.25, Number(p.period) || 3.2);
  const spd = clamp(Number(p.speedMul) || 1, 0.25, 4);
  return Math.max(0.125, base / spd);
}

function resolvePhaserTargetIndices(phCfg = null, isLiveBase = false) {
  const p = phCfg || (state && state.phaser);
  const t = (p && p.target) || "all";
  const fx = (typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : [];
  const fxLen = fx.length;
  const cache = _phaserTargetCaches[isLiveBase ? 1 : 0];

  const l2dSig = typeof getLayoutOrderSignature === "function" ? getLayoutOrderSignature(isLiveBase) : "";

  const selSrc = (isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseSelSet !== "undefined" && blindBaseSelSet)
    ? blindBaseSelSet
    : ((typeof sel !== "undefined" && sel) ? sel : null);

  let extraMatched = true;
  let matchedGrp = null;
  if (t === "selected") {
    const selSize = selSrc ? selSrc.size : 0;
    if (cache.extraLen !== selSize) {
      extraMatched = false;
    } else if (selSize > 0) {
      let k = 0;
      selSrc.forEach((idx) => {
        if (cache.extraIds[k++] !== idx) extraMatched = false;
      });
    }
  } else if (typeof t === "string" && t.startsWith("grp:")) {
    const gid = t.slice(4);
    const grps = state.customGroups;
    if (Array.isArray(grps)) {
      for (let g = 0; g < grps.length; g++) {
        if (grps[g] && grps[g].id === gid) { matchedGrp = grps[g]; break; }
      }
    }
    const gIdx = (matchedGrp && Array.isArray(matchedGrp.indices)) ? matchedGrp.indices : null;
    const gLen = gIdx ? gIdx.length : 0;
    if (cache.extraLen !== gLen) {
      extraMatched = false;
    } else if (gLen > 0) {
      for (let k = 0; k < gLen; k++) {
        if (cache.extraIds[k] !== gIdx[k]) { extraMatched = false; break; }
      }
    }
  } else if (cache.extraLen !== 0) {
    extraMatched = false;
  }

  if (extraMatched && cache.fxRef === fx && cache.fxLen === fxLen && cache.target === t && cache.l2dSig === l2dSig) {
    let ok = true;
    for (let i = 0; i < fxLen; i++) {
      const f = fx[i];
      if (!f || cache.types[i] !== f.type || cache.profIds[i] !== f.profileId || cache.xs[i] !== f.x) {
        ok = false;
        break;
      }
    }
    if (ok) return cache.list;
  }

  let list = [];
  if (t === "selected") {
    if (selSrc && selSrc.size) {
      selSrc.forEach((idx) => {
        const x = fx[idx];
        if (!x || (getFixtureProfile(x) && getFixtureProfile(x).isRawDirect)) return;
        list.push(idx);
      });
    }
    if (!list.length) {
      for (let idx = 0; idx < fxLen; idx++) {
        const x = fx[idx];
        if (!x || (getFixtureProfile(x) && getFixtureProfile(x).isRawDirect)) continue;
        list.push(idx);
      }
    }
    list.sort((a, b) => (fx[a].x - fx[b].x) || (a - b));
  } else if (typeof t === "string" && t.startsWith("grp:")) {
    if (matchedGrp && Array.isArray(matchedGrp.indices)) {
      for (let k = 0; k < matchedGrp.indices.length; k++) {
        const idx = matchedGrp.indices[k];
        const x = fx[idx];
        if (!x || (getFixtureProfile(x) && getFixtureProfile(x).isRawDirect)) continue;
        list.push(idx);
      }
      list.sort((a, b) => (fx[a].x - fx[b].x) || (a - b));
    }
  } else {
    for (let idx = 0; idx < fxLen; idx++) {
      const x = fx[idx];
      if (!x || (getFixtureProfile(x) && getFixtureProfile(x).isRawDirect)) continue;
      if (t === "all" || (t === "both" ? (x.type === "par" || x.type === "strobe") : x.type === t)) {
        list.push(idx);
      }
    }
    list.sort((a, b) => (fx[a].x - fx[b].x) || (a - b));
  }

  // Fase 3: preserve 2D Layout Swipe-Order automatically!
  if (typeof orderFixtureIndicesByLayout === "function") {
    list = orderFixtureIndicesByLayout(list, isLiveBase);
  }

  cache.fxRef = fx;
  cache.fxLen = fxLen;
  cache.target = t;
  cache.l2dSig = l2dSig;
  if (t === "selected") {
    const selSize = selSrc ? selSrc.size : 0;
    cache.extraLen = selSize;
    cache.extraIds.length = selSize;
    let k = 0;
    if (selSize > 0) selSrc.forEach((idx) => { cache.extraIds[k++] = idx; });
  } else if (typeof t === "string" && t.startsWith("grp:")) {
    const gIdx = (matchedGrp && Array.isArray(matchedGrp.indices)) ? matchedGrp.indices : null;
    const gLen = gIdx ? gIdx.length : 0;
    cache.extraLen = gLen;
    cache.extraIds.length = gLen;
    for (let k = 0; k < gLen; k++) cache.extraIds[k] = gIdx[k];
  } else {
    cache.extraLen = 0;
    cache.extraIds.length = 0;
  }
  cache.types.length = fxLen;
  cache.profIds.length = fxLen;
  cache.xs.length = fxLen;
  for (let i = 0; i < fxLen; i++) {
    const f = fx[i];
    cache.types[i] = f ? f.type : "";
    cache.profIds[i] = f ? f.profileId : "";
    cache.xs[i] = f ? f.x : 0;
  }
  cache.list = list;
  return list;
}

// Public MAtricks helper for UI, tests, and diagnostics (delegates directly to Fase 1 evaluateMatricksForFixtures!)
function getPhaserMatricksMap(phCfg = null, isLiveBase = false) {
  const p = phCfg || (state && state.phaser) || makeDefaultPhaser();
  const targets = resolvePhaserTargetIndices(p, isLiveBase);
  if (typeof evaluateMatricksForFixtures === "function") {
    return evaluateMatricksForFixtures(targets, p);
  }
  return { count: targets.length, maxDelayMs: 0, table: null, byFxIdx: {} };
}

// ============================================================================
// CORE ZERO-ALLOCATION PHASER EVALUATOR & LAYER COMPOSITOR
// ============================================================================

function _resolvePhaserStepColorToBuf(step, isLiveBase, outBuf) {
  const mode = step ? step.colMode : "hex";
  const slotNum = mode === "recipeA" ? 1 : (mode === "recipeB" ? 2 : 0);
  if (typeof resolvePatternColorIntoBuf === "function") {
    return resolvePatternColorIntoBuf(step ? step.colHex : "#ffffff", slotNum, isLiveBase, outBuf);
  }
  if (typeof parseHexRgbToBuf === "function") {
    return parseHexRgbToBuf(step ? step.colHex : "#ffffff", outBuf, 0);
  }
  outBuf[0] = 255; outBuf[1] = 255; outBuf[2] = 255;
  return outBuf;
}

function _resolvePhaserStepBeamColDmx(step, prof, isLiveBase) {
  const mode = step ? step.colMode : "hex";
  if (mode === "recipeA" && typeof getRecipeBeamColDmx === "function") {
    return getRecipeBeamColDmx(1, prof, isLiveBase);
  }
  if (mode === "recipeB" && typeof getRecipeBeamColDmx === "function") {
    return getRecipeBeamColDmx(2, prof, isLiveBase);
  }
  _resolvePhaserStepColorToBuf(step, isLiveBase, _phColABuf);
  if (typeof rgbToBeamColDmxSmart === "function") {
    return rgbToBeamColDmxSmart(_phColABuf[0], _phColABuf[1], _phColABuf[2], prof);
  }
  return rgbToNearestBeamWheelDmx(_phColABuf[0], _phColABuf[1], _phColABuf[2], prof);
}

// Evaluates Phaser for a single fixture with explicit rank & totalCount (0 allocations!).
function evalPhaserForFixture(fxIdx, rank, totalCount, relTimeSec, phCfg, isLiveBase = false, out = _phaserEvalOut) {
  out.valid = false;
  if (!phCfg || !Array.isArray(phCfg.steps) || phCfg.steps.length < PHASER_MIN_STEPS) return out;
  const f = state.fx[fxIdx];
  if (!f) return out;
  const prof = getFixtureProfile(f);

  const periodSec = getPhaserEffectivePeriodSec(phCfg);
  const mt = computeMatricksEntry(rank, totalCount, phCfg, _phaserMatricksOut);
  const cyc = computeDirectedCyclePos(relTimeSec / periodSec, phCfg.dirMode, false);
  const spreadCycles = clamp(Number(phCfg.spread) || 0, 0, 360) / 360;
  // Left -> Right flow on fwd: fixture 0 leads fixture 1 by spreadCycles/phaseDenom
  const phi = _phWrap01(cyc - spreadCycles * (mt.phaseRank / mt.phaseDenom));

  const mCross = typeof getMasterCrossForType === "function" ? getMasterCrossForType(f.type) : null;
  const cv = evalPhaserCurveAtPhase(phCfg, phi, mCross, _phaserCurveOut);
  const sA = phCfg.steps[cv.stepIdx];
  const sB = phCfg.steps[cv.nextIdx];
  const u = cv.blend;

  // 1. Dimmer (0..1)
  out.dimNorm = clamp((sA.dim + (sB.dim - sA.dim) * u) * 0.01, 0, 1);

  // 2. Pan / Tilt (with Wings 2/4 symmetry & standing mount orientation compensation)
  let panV = sA.pan + (sB.pan - sA.pan) * u;
  let tiltV = sA.tilt + (sB.tilt - sA.tilt) * u;
  const wingsVal = mt.wings;
  if (phCfg.ptMode === "abs") {
    let panOffCenter = panV - 127.5;
    if (wingsVal >= 2 && totalCount > 1) {
      if (wingsVal === 2 && !phCfg.shuffle && (phCfg.block || 1) === 1 && !(phCfg.group >= 2) && Math.abs(f.x) > 0.05) {
        if (f.x > 0.05) panOffCenter = -panOffCenter;
      } else if (mt.panSign < 0) {
        panOffCenter = -panOffCenter;
      }
    }
    if (f.mount === "standing") panOffCenter = -panOffCenter;
    panV = clamp(127.5 + panOffCenter, 0, 255);
  } else {
    if (wingsVal >= 2 && totalCount > 1) {
      if (wingsVal === 2 && !phCfg.shuffle && (phCfg.block || 1) === 1 && !(phCfg.group >= 2) && Math.abs(f.x) > 0.05) {
        if (f.x > 0.05) panV = -panV;
      } else if (mt.panSign < 0) {
        panV = -panV;
      }
    }
    if (f.mount === "standing") panV = -panV;
  }
  out.panVal = panV;
  out.tiltVal = tiltV;

  // 3. Color (Par/Strobe smooth RGBW; Beam mechanical wheel discrete snap via Redmean cache!)
  if (phCfg.attrs && phCfg.attrs.col) {
    if (f.type === "beam") {
      if (prof && prof.useColorWheel === false) {
        _resolvePhaserStepColorToBuf(sA, isLiveBase, _phColABuf);
        _resolvePhaserStepColorToBuf(sB, isLiveBase, _phColBBuf);
        const rr = _phColABuf[0] + (_phColBBuf[0] - _phColABuf[0]) * u;
        const gg = _phColABuf[1] + (_phColBBuf[1] - _phColABuf[1]) * u;
        const bb = _phColABuf[2] + (_phColBBuf[2] - _phColABuf[2]) * u;
        out.beamColDmx = typeof rgbToBeamColDmxSmart === "function"
          ? rgbToBeamColDmxSmart(rr, gg, bb, prof)
          : rgbToNearestBeamWheelDmx(rr, gg, bb, prof);
      } else {
        // Mechanical Beam Color Wheel: NEVER lerp through intermediate wheel slots!
        const snapStep = cv.snapToNext ? sB : sA;
        out.beamColDmx = _resolvePhaserStepBeamColDmx(snapStep, prof, isLiveBase);
      }
    } else {
      _resolvePhaserStepColorToBuf(sA, isLiveBase, _phColABuf);
      _resolvePhaserStepColorToBuf(sB, isLiveBase, _phColBBuf);
      const rr = _phColABuf[0] + (_phColBBuf[0] - _phColABuf[0]) * u;
      const gg = _phColABuf[1] + (_phColBBuf[1] - _phColABuf[1]) * u;
      const bb = _phColABuf[2] + (_phColBBuf[2] - _phColABuf[2]) * u;
      out.r = rr;
      out.g = gg;
      out.b = bb;
      // GUARD compliance: Strobe LED Bar w:0 on saturated colors
      out.w = f.type === "par"
        ? (typeof computeRecipeWhiteChannel === "function" ? computeRecipeWhiteChannel(rr, gg, bb) : 0)
        : 0;
    }
  }

  // 4. Zoom (continuous) & Mechanical Optics Snap (discrete — NEVER interpolated!)
  out.zoomDmx = clamp((sA.zoom + (sB.zoom - sA.zoom) * u) * 2.55, 0, 255);
  out.optSnap = cv.snapToNext ? (sB.optSnap || 0) : (sA.optSnap || 0);
  out.stepIdx = cv.stepIdx;
  out.blend = u;
  out.periodSec = periodSec;
  out.valid = true;
  return out;
}

// Applies Phaser output into `out` and returns updated `dimMul`.
// Zero-allocation: used by BOTH Layer 1 Live Phaser AND Layer 2/4.3 Cue Phaser!
function applyPhaserToOutput(
  i, f, prof, out, dimMul, relTimeSec, phCfg,
  rank, totalCount,
  ampM, ampC, ampD, ampO,
  isTemp = false, mechSnap = true, isHtp = false, isLiveBase = false
) {
  if (!phCfg || !phCfg.attrs) return dimMul;
  const at = phCfg.attrs;
  const doM = !!(at.pt && f.type === "beam" && ampM > 0.002);
  const cAmp = clamp(ampC, 0, 1);
  const dAmp = clamp(ampD, 0, 1);
  const oAmp = clamp(ampO, 0, 1);
  const doC = !!(at.col && cAmp > 0.002);
  const doD = !!(at.dim && dAmp > 0.002);
  const doO = !!(at.opt && oAmp > 0.002);
  if (!doM && !doC && !doD && !doO) return dimMul;

  const ev = evalPhaserForFixture(i, rank, totalCount, relTimeSec, phCfg, isLiveBase, _phaserEvalOut);
  if (!ev.valid) return dimMul;

  // 1. PAN / TILT (Relative honors standing vs hanging + applyTiltRaiseDelta + Master FX Size up to 150%; Abs clamps blend 0..1!)
  if (doM) {
    if (phCfg.ptMode === "abs") {
      const absAmp = clamp(ampM, 0, 1);
      out.pan = clamp(out.pan + (ev.panVal - out.pan) * absAmp, 0, 255);
      out.tilt = clamp(out.tilt + (ev.tiltVal - out.tilt) * absAmp, 0, 255);
    } else {
      const relAmp = clamp(ampM, 0, 1.5);
      out.pan = clamp(out.pan + ev.panVal * relAmp, 0, 255);
      out.tilt = applyPhaserTiltOffset(f, out.tilt, ev.tiltVal * relAmp);
    }
  }

  // 2. DIMMER (Proportional scaling for Temp Fader & Stomp Dimmer; HTP-aware!)
  if (doD) {
    const curEffectiveDim = out.dim * dimMul;
    const baseCeil = curEffectiveDim >= 5 ? curEffectiveDim : 255;
    const phTargetDim = baseCeil * ev.dimNorm;
    if (isHtp) {
      const htpCandidate = phTargetDim * dAmp;
      if (htpCandidate > curEffectiveDim) {
        out.dim = htpCandidate;
        dimMul = 1;
      }
    } else if (curEffectiveDim < 5) {
      // Dark base lift (just like Par/Chase FX) scaled smoothly by dAmp (Temp Fader 0..100%)
      out.dim = curEffectiveDim + (phTargetDim - curEffectiveDim) * dAmp;
      dimMul = 1;
      // Ensure dark Par/Strobe without Color attr still renders visible light
      if (!doC && f.type !== "beam" && (out.r + out.g + out.b + out.w) < 10) {
        out.r = Math.round(255 * dAmp);
        out.g = Math.round(255 * dAmp);
        out.b = Math.round(255 * dAmp);
        out.w = Math.round((f.type === "par" ? 180 : 0) * dAmp);
        if (f.type === "strobe") out.macro = 0;
      }
    } else {
      // Modulate existing dimmer proportionally: at dAmp=0 -> 1.0 (untouched), at dAmp=1 -> ev.dimNorm
      dimMul *= (1 - dAmp) + dAmp * ev.dimNorm;
    }
    if (typeof _fxLayerMeta !== "undefined" && _fxLayerMeta) {
      _fxLayerMeta.hit = true;
      _fxLayerMeta.refPeriod = ev.periodSec;
    }
  }

  // 3. COLOR (Beam mechanical wheel snap; Par/Strobe continuous RGBW blend!)
  if (doC) {
    if (f.type === "beam") {
      const isWheel = !prof || prof.useColorWheel !== false;
      if (isWheel) {
        // Discrete wheel snap: gated by mechSnap on Temp Fader (or cAmp > 0.08 when non-temp)
        if ((!isTemp && cAmp >= 0.08) || (isTemp && mechSnap && cAmp >= 0.04)) {
          out.col = ev.beamColDmx;
        }
      } else if (cAmp >= 0.08) {
        out.col = ev.beamColDmx;
      }
    } else {
      out.r = out.r + (ev.r - out.r) * cAmp;
      out.g = out.g + (ev.g - out.g) * cAmp;
      out.b = out.b + (ev.b - out.b) * cAmp;
      if (f.type === "par") out.w = out.w + (ev.w - out.w) * cAmp;
      else if (f.type === "strobe") { out.w = 0; out.macro = 0; }
    }
  }

  // 4. ZOOM / OPTICS (Continuous zoom lerp + discrete mechanical prism/strobe snap!)
  if (doO) {
    if (f.type === "beam") {
      out.zoom = clamp((out.zoom || 0) + (ev.zoomDmx - (out.zoom || 0)) * oAmp, 0, 255);
    }
    if (ev.optSnap > 0 && ((!isTemp && oAmp >= 0.08) || (isTemp && mechSnap && oAmp >= 0.04))) {
      if (ev.optSnap === 1) {
        if (f.type === "beam") { out.prism = 0; out.prot = 0; }
        out.strobe = 0;
      } else if (ev.optSnap === 2 && f.type === "beam") {
        out.prism = 125;
        out.prot = 0;
      } else if (ev.optSnap === 3 && f.type === "beam") {
        out.prism = 125;
        out.prot = 140;
      } else if (ev.optSnap === 4) {
        out.strobe = 190;
        if (f.type === "strobe") out.macro = 0;
      }
    }
  }

  return dimMul;
}

// Helper for Cue Slot Phaser evaluation (filters target list by slot's targetSet with 0 allocations!)
function resolvePhaserCueSlotRank(phCfg, slotTargetSet, fxIdx, isLiveBase = false, outRankCount = _rankCountScratch) {
  outRankCount.rank = -1;
  outRankCount.count = 0;
  const fullList = resolvePhaserTargetIndices(phCfg, isLiveBase);
  _phaserSlotListScratch.length = 0;
  for (let k = 0; k < fullList.length; k++) {
    const idx = fullList[k];
    if (slotTargetSet && !slotTargetSet.has(idx)) continue;
    if (idx === fxIdx) outRankCount.rank = _phaserSlotListScratch.length;
    _phaserSlotListScratch.push(idx);
  }
  outRankCount.count = _phaserSlotListScratch.length;
  return outRankCount;
}

// ============================================================================
// PLAYBACK LIFECYCLE, PRESET CRUD, CUE EXPORT & RIG RECONCILIATION
// ============================================================================

function getAllPhaserPresets() {
  const custom = (typeof state !== "undefined" && state && Array.isArray(state.customPhasers)) ? state.customPhasers : [];
  return PHASER_BUILTIN_PRESETS.concat(custom);
}

function findPhaserPresetById(id) {
  if (!id) return null;
  for (let i = 0; i < PHASER_BUILTIN_PRESETS.length; i++) {
    if (PHASER_BUILTIN_PRESETS[i].id === id) return { preset: PHASER_BUILTIN_PRESETS[i], isCustom: false, idx: i };
  }
  const custom = (state && Array.isArray(state.customPhasers)) ? state.customPhasers : [];
  for (let i = 0; i < custom.length; i++) {
    if (custom[i] && custom[i].id === id) return { preset: custom[i], isCustom: true, idx: i };
  }
  return null;
}

function _recordPhaserUndoPoint() {
  if (typeof faderBlind !== "undefined" && faderBlind) {
    if (typeof pushBlindUndo === "function") pushBlindUndo();
  } else if (typeof pushUndo === "function") {
    pushUndo();
  }
}

function loadPhaserPresetById(presetId, autoToggleIfSame = false) {
  const found = findPhaserPresetById(presetId);
  if (!found) {
    if (typeof showToast === "function") showToast("Preset Phaser tidak ditemukan.", "warn");
    return false;
  }
  const isSame = state.phaser && state.phaser.id === found.preset.id;
  if (autoToggleIfSame && isSame && typeof isFxKindActiveNow === "function" && isFxKindActiveNow("phaser")) {
    requestFxStop("phaser", false);
    if (typeof syncPhaserUI === "function") syncPhaserUI();
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
    return true;
  }
  _recordPhaserUndoPoint();
  state.phaser = sanitizePhaserObj(clonePhaserObj(found.preset));
  _phaserActiveStepIdx = 0;
  invalidatePhaserTargetCaches();
  if (autoToggleIfSame) {
    requestFxStart("phaser", false);
  } else if (phaserRunning && !fxStopping.phaser) {
    const tg = resolvePhaserTargetIndices(state.phaser, false);
    if (tg.length) {
      phaserTargets = tg;
    } else {
      requestFxStop("phaser", true);
      if (typeof showToast === "function") showToast("Target preset Phaser ini kosong di rig — Phaser dihentikan.", "warn");
    }
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof persist === "function") persist();
  return true;
}

function createNewCustomPhaser() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Buat Phaser Baru")) return null;
  _recordPhaserUndoPoint();
  if (!Array.isArray(state.customPhasers)) state.customPhasers = [];
  const nextNum = state.customPhasers.length + 1;
  const fresh = makeDefaultPhaser();
  fresh.id = "ph_u_" + Date.now() + "_" + Math.floor(Math.random() * 999);
  fresh.name = "Phaser Kustom " + nextNum;
  fresh.target = "all";
  fresh.attrs = { dim: true, pt: false, col: true, opt: false };
  fresh.steps = [
    makeDefaultPhaserStep({ width: 50, transition: 80, accel: -60, decel: 75, dim: 100, colMode: "recipeA", colHex: "#ff7a14" }),
    makeDefaultPhaserStep({ width: 50, transition: 80, accel: -60, decel: 75, dim: 15,  colMode: "recipeB", colHex: "#00e5ff" })
  ];
  state.customPhasers.push(clonePhaserObj(fresh));
  state.phaser = clonePhaserObj(fresh);
  _phaserActiveStepIdx = 0;
  reconcilePhaserTargetsAfterRigChange();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`✨ Phaser baru "${fresh.name}" dibuat.`, "ok");
  return fresh;
}

function duplicateCurrentPhaser() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Duplikat Phaser")) return null;
  _recordPhaserUndoPoint();
  if (!Array.isArray(state.customPhasers)) state.customPhasers = [];
  const copy = sanitizePhaserObj(clonePhaserObj(state.phaser));
  copy.id = "ph_u_" + Date.now() + "_" + Math.floor(Math.random() * 999);
  const baseName = copy.name.replace(/\s*\(Copy.*\)$/i, "").slice(0, 26);
  copy.name = baseName + " (Copy)";
  state.customPhasers.push(clonePhaserObj(copy));
  state.phaser = clonePhaserObj(copy);
  invalidatePhaserTargetCaches();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`❐ Phaser diduplikasi: "${copy.name}"`, "ok");
  return copy;
}

function saveCurrentPhaserToCustom() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Simpan Phaser Kustom")) return null;
  _recordPhaserUndoPoint();
  if (!Array.isArray(state.customPhasers)) state.customPhasers = [];
  const cur = sanitizePhaserObj(clonePhaserObj(state.phaser));
  const existIdx = state.customPhasers.findIndex((p) => p && p.id === cur.id);
  if (existIdx >= 0) {
    state.customPhasers[existIdx] = clonePhaserObj(cur);
    if (typeof showToast === "function") showToast(`💾 Phaser "${cur.name}" diperbarui.`, "ok");
  } else {
    cur.id = "ph_u_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    if (PHASER_BUILTIN_PRESETS.some((b) => b.name === cur.name)) {
      cur.name = (cur.name + " ★").slice(0, 36);
    }
    state.customPhasers.push(clonePhaserObj(cur));
    state.phaser = clonePhaserObj(cur);
    if (typeof showToast === "function") showToast(`💾 Disimpan ke Phaser Kustom: "${cur.name}"`, "ok");
  }
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof persist === "function") persist();
  return cur;
}

function deleteCustomPhaserById(presetId) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Phaser Kustom")) return false;
  if (!Array.isArray(state.customPhasers)) return false;
  const idx = state.customPhasers.findIndex((p) => p && p.id === presetId);
  if (idx < 0) {
    if (typeof showToast === "function") showToast("Preset bawaan tidak bisa dihapus — gunakan Duplikat untuk kustomisasi.", "warn");
    return false;
  }
  _recordPhaserUndoPoint();
  const removed = state.customPhasers.splice(idx, 1)[0];
  if (state.phaser && state.phaser.id === presetId) {
    state.phaser = makeDefaultPhaser();
    _phaserActiveStepIdx = 0;
  }
  reconcilePhaserTargetsAfterRigChange();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`🗑 Phaser "${removed ? removed.name : ""}" dihapus.`, "info");
  return true;
}

function _syncActiveCustomPhaserInPlace() {
  if (!state || !state.phaser || !Array.isArray(state.customPhasers)) return;
  const idx = state.customPhasers.findIndex((p) => p && p.id === state.phaser.id);
  if (idx >= 0) {
    state.customPhasers[idx] = clonePhaserObj(state.phaser);
  }
}

function saveCurrentPhaserAsCue(pressMode = "toggle") {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Simpan Phaser ke Cue")) return null;
  const bk = typeof getActiveCueBank === "function" ? getActiveCueBank() : null;
  if (!bk) return null;
  const ph = sanitizePhaserObj(clonePhaserObj(state.phaser));
  const tgtMap = { all: "all", beam: "beam", par: "par", strobe: "strobe", both: "par_strobe" };
  let cueTarget = tgtMap[ph.target] || "all";
  if (ph.target === "selected" && typeof sel !== "undefined" && sel.size) {
    cueTarget = "sel:" + Array.from(sel).sort((a, b) => a - b).join(",");
  } else if (ph.target && ph.target.startsWith("grp:")) {
    cueTarget = ph.target;
  }
  const cuePh = clonePhaserObj(ph);
  if (cuePh.target === "selected") cuePh.target = "all";
  const baseSnap = typeof snapAll === "function" ? snapAll(false) : state.fx.map(makeFixtureState);
  const newBtn = {
    id: "cb_ph_" + Date.now() + "_" + Math.floor(Math.random() * 999),
    name: ("✨ " + ph.name.replace(/^[^\w]+/, "").trim()).slice(0, 36) || "✨ Phaser Cue",
    color: "cyan",
    target: cueTarget,
    pressMode: typeof normalizeCuePressMode === "function" ? normalizeCuePressMode(pressMode) : "toggle",
    priority: "ltp",
    offOnOverwrite: true,
    stomp: "",
    recipeCol: "",
    phaserPure: true,
    loop: true,
    trigger: "timer",
    beats: Math.round(clamp(ph.beats || 4, 1, 8)),
    curve: "smooth",
    mib: !!(ph.attrs && ph.attrs.pt),
    snapAt: 0.5,
    timecodeSec: null,
    aiTag: "",
    mask: {
      pos: !!(ph.attrs && ph.attrs.pt),
      col: !!(ph.attrs && ph.attrs.col),
      dim: !!(ph.attrs && ph.attrs.dim),
      gobo: !!(ph.attrs && ph.attrs.opt),
      fx: true
    },
    dynamicFx: {
      patActive: false, pp: null,
      parPatActive: false, ppPar: null,
      strobePatActive: false, ppStrobe: null,
      chaseActive: false, chase: null,
      phaserActive: true,
      phaser: cuePh,
      pixelMapActive: false,
      pixelMap: null
    },
    steps: [{ time: 0.4, hold: 0, recipeCol: "", state: baseSnap }]
  };
  if (typeof pushUndo === "function") {
    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
  }
  bk.buttons.push(newBtn);
  if (typeof renderCueList === "function") renderCueList();
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") {
    showToast(`🍰 Phaser "${ph.name}" disimpan ke Tab Cue (siap Toggle / Swop / Temp Fader & Pin Custom)!`, "ok");
  }
  return newBtn;
}

function reconcilePhaserTargetsAfterRigChange() {
  invalidatePhaserTargetCaches();
  if (typeof phaserRunning !== "undefined" && phaserRunning) {
    const isLiveBase = false;
    const nextTargets = resolvePhaserTargetIndices(state.phaser, isLiveBase);
    if (nextTargets.length) {
      phaserTargets = nextTargets;
    } else {
      if (typeof requestFxStop === "function") requestFxStop("phaser", true);
      else { phaserRunning = false; phaserTargets = null; }
    }
  } else if (Array.isArray(phaserTargets)) {
    phaserTargets = phaserTargets.filter((idx) => idx >= 0 && idx < state.fx.length);
    if (!phaserTargets.length) phaserTargets = null;
  }
  if (typeof syncPhaserUI === "function") syncPhaserUI();
}

// ============================================================================
// ZERO-ALLOCATION MINI CURVE VISUALIZER (CANVAS 2D)
// ============================================================================

function _getPhaserRefFixtureType(phCfg) {
  const t = (phCfg && phCfg.target) || "all";
  if (t === "par" || t === "both") return "par";
  if (t === "strobe") return "strobe";
  if (t === "beam") return "beam";
  const tgs = (typeof phaserRunning !== "undefined" && phaserRunning && Array.isArray(phaserTargets) && phaserTargets.length && phCfg === (state && state.phaser))
    ? phaserTargets
    : resolvePhaserTargetIndices(phCfg, false);
  if (tgs && tgs.length && state && Array.isArray(state.fx)) {
    const f0 = state.fx[tgs[0]];
    if (f0 && (f0.type === "beam" || f0.type === "par" || f0.type === "strobe")) return f0.type;
  }
  return "beam";
}

function _computePhaserCurveSamples(phCfg) {
  const steps = (phCfg && Array.isArray(phCfg.steps)) ? phCfg.steps : [];
  const count = Math.min(PHASER_MAX_STEPS, steps.length);
  if (count < PHASER_MIN_STEPS) return 0;

  let totalW = 0;
  for (let k = 0; k < count; k++) totalW += Math.max(10, Number(steps[k].width) || 50);
  let acc = 0;
  _phStepBounds[0] = 0;
  for (let k = 0; k < count; k++) {
    acc += Math.max(10, Number(steps[k].width) || 50) / totalW;
    _phStepBounds[k + 1] = (k === count - 1) ? 1 : acc;
  }

  const refType = _getPhaserRefFixtureType(phCfg);
  const mCross = typeof getMasterCrossForType === "function" ? getMasterCrossForType(refType) : null;
  const isAbs = phCfg.ptMode === "abs";
  for (let s = 0; s <= _PH_CURVE_SAMPLES; s++) {
    const phi = s === _PH_CURVE_SAMPLES ? 0.9999 : (s / _PH_CURVE_SAMPLES);
    const cv = evalPhaserCurveAtPhase(phCfg, phi, mCross, _phaserCurveOut);
    const sA = steps[cv.stepIdx];
    const sB = steps[cv.nextIdx];
    const u = cv.blend;
    _phCurveStepAt[s] = cv.stepIdx;
    _phCurveDimY[s] = clamp((sA.dim + (sB.dim - sA.dim) * u) * 0.01, 0, 1);
    const rawTilt = sA.tilt + (sB.tilt - sA.tilt) * u;
    _phCurveTiltY[s] = isAbs
      ? clamp(rawTilt / 255, 0, 1)
      : clamp((rawTilt + 127) / 254, 0, 1);
  }
  return count;
}

function drawPhaserCurveCanvas(tmSec = activeNowSec, force = false) {
  if (_phaserViewMode === "xy") {
    drawPhaserXyCanvas(tmSec, force);
    return;
  }
  const cvEl = document.getElementById("phaserCurveCanvas");
  if (!cvEl || !state || !state.phaser) return;
  const nowMs = activeNowMs || performance.now();
  const isRunning = !!(typeof phaserRunning !== "undefined" && phaserRunning);
  if (!force && !isRunning && (nowMs - _phaserLastCanvasDrawMs) < 250) return;
  if (!force && isRunning && (nowMs - _phaserLastCanvasDrawMs) < 42) return;
  _phaserLastCanvasDrawMs = nowMs;

  const ctx = cvEl.getContext("2d");
  if (!ctx) return;
  const w = cvEl.width;
  const h = cvEl.height;
  const ph = state.phaser;
  const count = _computePhaserCurveSamples(ph);
  if (count < PHASER_MIN_STEPS) return;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, w, h);

  const padL = 6, padR = 6, padT = 8, padB = 14;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  // Step region bands + active step highlight + color ribbon at bottom
  for (let k = 0; k < count; k++) {
    const x0 = padL + _phStepBounds[k] * plotW;
    const x1 = padL + _phStepBounds[k + 1] * plotW;
    const sw = x1 - x0;
    if (k === _phaserActiveStepIdx) {
      ctx.fillStyle = "rgba(34, 211, 238, 0.11)";
      ctx.fillRect(x0, padT, sw, plotH);
    }
    // Step divider
    if (k > 0) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, padT);
      ctx.lineTo(x0, padT + plotH);
      ctx.stroke();
    }
    // Color strip per step when Color attr is enabled (0-alloc CSS cache!)
    if (ph.attrs && ph.attrs.col) {
      _resolvePhaserStepColorToBuf(ph.steps[k], false, _phColABuf);
      const rI = Math.round(_phColABuf[0]);
      const gI = Math.round(_phColABuf[1]);
      const bI = Math.round(_phColABuf[2]);
      const rgbKey = (rI << 16) | (gI << 8) | bI;
      if (_phStepRgbKey[k] !== rgbKey) {
        _phStepRgbKey[k] = rgbKey;
        _phStepRgbCss[k] = "rgb(" + rI + "," + gI + "," + bI + ")";
      }
      ctx.fillStyle = _phStepRgbCss[k];
      ctx.fillRect(x0 + 1, h - 5, Math.max(2, sw - 2), 3);
    }
    // Step number label (pre-allocated label array)
    ctx.fillStyle = k === _phaserActiveStepIdx ? "#67e8f9" : "#64748b";
    ctx.font = "bold 9px monospace";
    ctx.fillText(_PH_STEP_LABELS[k], x0 + 3, h - 6);
  }

  // Midline grid
  ctx.strokeStyle = "rgba(148, 163, 184, 0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const midY = padT + plotH * 0.5;
  ctx.moveTo(padL, midY);
  ctx.lineTo(padL + plotW, midY);
  ctx.stroke();

  // Tilt / PT curve (Cyan) if PT active
  if (ph.attrs && ph.attrs.pt) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    for (let s = 0; s <= _PH_CURVE_SAMPLES; s++) {
      const px = padL + (s / _PH_CURVE_SAMPLES) * plotW;
      const py = padT + (1 - _phCurveTiltY[s]) * plotH;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Dimmer curve (Amber) if Dim active (or fallback reference curve)
  if (!ph.attrs || ph.attrs.dim || (!ph.attrs.pt && !ph.attrs.dim)) {
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let s = 0; s <= _PH_CURVE_SAMPLES; s++) {
      const px = padL + (s / _PH_CURVE_SAMPLES) * plotW;
      const py = padT + (1 - _phCurveDimY[s]) * plotH;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Live animated playhead when running (always wrapped to [0, 1) across cycles & rev mode!)
  if (isRunning) {
    const refType = _getPhaserRefFixtureType(ph);
    const tType = typeof getFxTimeSecForType === "function"
      ? getFxTimeSecForType(tmSec, refType)
      : getFxTimeSec(tmSec);
    const orig = (fxKindOriginSec && fxKindOriginSec.phaserByType && Number.isFinite(fxKindOriginSec.phaserByType[refType]))
      ? fxKindOriginSec.phaserByType[refType]
      : ((fxKindOriginSec && Number.isFinite(fxKindOriginSec.phaser)) ? fxKindOriginSec.phaser : 0);
    const rel = getFxRelativeTimeSec(tType, orig);
    const per = getPhaserEffectivePeriodSec(ph);
    const cyc = _phWrap01(computeDirectedCyclePos(rel / per, ph.dirMode, false));
    const phX = padL + cyc * plotW;
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(phX, padT);
    ctx.lineTo(phX, padT + plotH);
    ctx.stroke();

    const sIdx = clamp(Math.round(cyc * _PH_CURVE_SAMPLES), 0, _PH_CURVE_SAMPLES);
    const dotY = (ph.attrs && ph.attrs.dim)
      ? (padT + (1 - _phCurveDimY[sIdx]) * plotH)
      : (padT + (1 - _phCurveTiltY[sIdx]) * plotH);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(phX, dotY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ============================================================================
// VISUAL XY MOVE PATH EDITOR (v15.0.0 FASE 2 — ZERO-ALLOC + FIXTURE LIMITS SAFE ZONE)
// ============================================================================

function _resolvePhaserXyContext(phCfg, outBounds = _phXyBoundsScratch, outRef = _phXyRefScratch) {
  outBounds.enabled = false;
  outBounds.panMin = 0;
  outBounds.panMax = 255;
  outBounds.tiltMin = 0;
  outBounds.tiltMax = 255;
  outRef.pan = 127.5;
  outRef.tilt = 108;
  outRef.panDir = 1;
  outRef.tiltDir = -1;
  outRef.fx = null;

  const fxArr = (typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : null;
  if (!fxArr || !fxArr.length) return outBounds;

  const tgs = resolvePhaserTargetIndices(phCfg, false);
  let beamCount = 0;
  let sumPan = 0;
  let sumTilt = 0;
  let firstBeam = null;
  let anyLim = false;
  let pMin = 0, pMax = 255, tMin = 0, tMax = 255;

  const inspectIdx = (idx) => {
    const f = fxArr[idx];
    if (!f || f.type !== "beam") return;
    if (!firstBeam) firstBeam = f;
    beamCount++;
    const fPan = Number(f.pan);
    const fTilt = Number(f.tilt);
    sumPan += clamp(Number.isFinite(fPan) ? fPan : 127.5, 0, 255);
    sumTilt += clamp(Number.isFinite(fTilt) ? fTilt : 108, 0, 255);
    if (typeof getFixturePanTiltBounds === "function") {
      const b = getFixturePanTiltBounds(f, idx);
      if (b && b.enabled) {
        if (!anyLim) {
          anyLim = true;
          pMin = b.panMin; pMax = b.panMax; tMin = b.tiltMin; tMax = b.tiltMax;
        } else {
          if (b.panMin > pMin) pMin = b.panMin;
          if (b.panMax < pMax) pMax = b.panMax;
          if (b.tiltMin > tMin) tMin = b.tiltMin;
          if (b.tiltMax < tMax) tMax = b.tiltMax;
        }
      }
    }
  };

  for (let k = 0; k < tgs.length; k++) inspectIdx(tgs[k]);
  if (beamCount === 0) {
    for (let i = 0; i < fxArr.length; i++) {
      if (fxArr[i] && fxArr[i].type === "beam") inspectIdx(i);
    }
  }

  if (beamCount > 0) {
    outRef.pan = sumPan / beamCount;
    outRef.tilt = sumTilt / beamCount;
    outRef.fx = firstBeam;
    const isStanding = !!(firstBeam && firstBeam.mount === "standing");
    outRef.panDir = isStanding ? -1 : 1;
    // Analitik persis seperti applyTiltRaiseDelta / applyPhaserTiltOffset — anti-terbalik di batas tilt=0 / 255!
    outRef.tiltDir = isStanding
      ? (outRef.tilt <= 127.5 ? 1 : -1)
      : (outRef.tilt <= 127.5 ? -1 : 1);
  }

  if (anyLim) {
    if (pMin > pMax) { const midP = (pMin + pMax) * 0.5; pMin = midP; pMax = midP; }
    if (tMin > tMax) { const midT = (tMin + tMax) * 0.5; tMin = midT; tMax = midT; }
    outBounds.enabled = true;
    outBounds.panMin = clamp(pMin, 0, 255);
    outBounds.panMax = clamp(pMax, 0, 255);
    outBounds.tiltMin = clamp(tMin, 0, 255);
    outBounds.tiltMax = clamp(tMax, 0, 255);
  }
  return outBounds;
}

function clampPhaserStepToSafeBounds(step, phCfg = null) {
  const ph = phCfg || (state && state.phaser);
  if (!step || !ph) return step;
  const isAbs = ph.ptMode === "abs";
  const b = _resolvePhaserXyContext(ph, _phXyBoundsScratch, _phXyRefScratch);
  const panFlip = _phXyRefScratch.panDir < 0;
  if (isAbs) {
    let p = clamp(Math.round(Number(step.pan) || 0), 0, 255);
    let t = clamp(Math.round(Number(step.tilt) || 0), 0, 255);
    if (b.enabled) {
      if (panFlip) {
        const pLo = clamp(Math.ceil(255 - b.panMax), 0, 255);
        const pHi = clamp(Math.floor(255 - b.panMin), 0, 255);
        p = clamp(p, Math.min(pLo, pHi), Math.max(pLo, pHi));
      } else {
        p = clamp(p, Math.ceil(b.panMin), Math.floor(b.panMax));
      }
      t = clamp(t, Math.ceil(b.tiltMin), Math.floor(b.tiltMax));
    }
    step.pan = p;
    step.tilt = t;
  } else {
    let p = clamp(Math.round(Number(step.pan) || 0), -127, 127);
    let t = clamp(Math.round(Number(step.tilt) || 0), -127, 127);
    if (b.enabled) {
      let pLo, pHi;
      if (panFlip) {
        pLo = clamp(Math.ceil(_phXyRefScratch.pan - b.panMax), -127, 127);
        pHi = clamp(Math.floor(_phXyRefScratch.pan - b.panMin), -127, 127);
      } else {
        pLo = clamp(Math.ceil(b.panMin - _phXyRefScratch.pan), -127, 127);
        pHi = clamp(Math.floor(b.panMax - _phXyRefScratch.pan), -127, 127);
      }
      p = clamp(p, Math.min(pLo, pHi), Math.max(pLo, pHi));
      let tLo, tHi;
      if (_phXyRefScratch.tiltDir < 0) {
        tLo = clamp(Math.ceil(_phXyRefScratch.tilt - b.tiltMax), -127, 127);
        tHi = clamp(Math.floor(_phXyRefScratch.tilt - b.tiltMin), -127, 127);
      } else {
        tLo = clamp(Math.ceil(b.tiltMin - _phXyRefScratch.tilt), -127, 127);
        tHi = clamp(Math.floor(b.tiltMax - _phXyRefScratch.tilt), -127, 127);
      }
      t = clamp(t, Math.min(tLo, tHi), Math.max(tLo, tHi));
    }
    step.pan = p;
    step.tilt = t;
  }
  return step;
}

function _phaserStepToDmxPan(stepPan, isAbs) {
  if (isAbs) {
    return _phXyRefScratch.panDir < 0 ? clamp(255 - stepPan, 0, 255) : clamp(stepPan, 0, 255);
  }
  return clamp(_phXyRefScratch.pan + stepPan * _phXyRefScratch.panDir, 0, 255);
}

function _phaserStepToDmxTilt(stepTilt, isAbs) {
  if (isAbs) return clamp(stepTilt, 0, 255);
  return applyPhaserTiltOffset(_phXyRefScratch.fx, _phXyRefScratch.tilt, stepTilt);
}

function _dmxToPhaserStepPan(dmxPan, isAbs) {
  if (isAbs) {
    const raw = _phXyRefScratch.panDir < 0 ? (255 - dmxPan) : dmxPan;
    return clamp(Math.round(raw), 0, 255);
  }
  const delta = (dmxPan - _phXyRefScratch.pan) * _phXyRefScratch.panDir;
  return clamp(Math.round(delta), -127, 127);
}

function _dmxToPhaserStepTilt(dmxTilt, isAbs) {
  if (isAbs) return clamp(Math.round(dmxTilt), 0, 255);
  const delta = _phXyRefScratch.tiltDir < 0
    ? (_phXyRefScratch.tilt - dmxTilt)
    : (dmxTilt - _phXyRefScratch.tilt);
  return clamp(Math.round(delta), -127, 127);
}

function _computePhaserXySamples(phCfg) {
  const steps = (phCfg && Array.isArray(phCfg.steps)) ? phCfg.steps : [];
  const count = Math.min(PHASER_MAX_STEPS, steps.length);
  if (count < PHASER_MIN_STEPS) return 0;

  _resolvePhaserXyContext(phCfg, _phXyBoundsScratch, _phXyRefScratch);
  const refType = _getPhaserRefFixtureType(phCfg);
  const mCross = typeof getMasterCrossForType === "function" ? getMasterCrossForType(refType) : null;
  const isAbs = phCfg.ptMode === "abs";
  for (let s = 0; s <= _PH_XY_SAMPLES; s++) {
    const phi = s === _PH_XY_SAMPLES ? 0.9999 : (s / _PH_XY_SAMPLES);
    const cv = evalPhaserCurveAtPhase(phCfg, phi, mCross, _phaserCurveOut);
    const sA = steps[cv.stepIdx];
    const sB = steps[cv.nextIdx];
    const u = cv.blend;
    const rawP = sA.pan + (sB.pan - sA.pan) * u;
    const rawT = sA.tilt + (sB.tilt - sA.tilt) * u;
    _phXyPanBuf[s] = _phaserStepToDmxPan(rawP, isAbs);
    _phXyTiltBuf[s] = _phaserStepToDmxTilt(rawT, isAbs);
  }
  return count;
}

function drawPhaserXyCanvas(tmSec = activeNowSec, force = false) {
  const cvEl = document.getElementById("phaserXyCanvas");
  if (!cvEl || !state || !state.phaser) return;
  const nowMs = activeNowMs || performance.now();
  const isRunning = !!(typeof phaserRunning !== "undefined" && phaserRunning);
  if (!force && !isRunning && _phaserXyDragIdx < 0 && (nowMs - _phaserLastCanvasDrawMs) < 250) return;
  if (!force && isRunning && _phaserXyDragIdx < 0 && (nowMs - _phaserLastCanvasDrawMs) < 42) return;
  _phaserLastCanvasDrawMs = nowMs;

  const ctx = cvEl.getContext("2d");
  if (!ctx) return;
  const w = cvEl.width;
  const h = cvEl.height;
  const ph = state.phaser;
  const count = _computePhaserXySamples(ph);
  if (count < PHASER_MIN_STEPS) return;

  const padL = 14, padR = 14, padT = 14, padB = 14;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const toX = (panDmx) => padL + (clamp(panDmx, 0, 255) / 255) * plotW;
  const toY = (tiltDmx) => padT + (clamp(tiltDmx, 0, 255) / 255) * plotH;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, w, h);

  // Subtle 4x4 grid
  ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let g = 0; g <= 4; g++) {
    const gx = padL + (g / 4) * plotW;
    const gy = padT + (g / 4) * plotH;
    ctx.moveTo(gx, padT); ctx.lineTo(gx, padT + plotH);
    ctx.moveTo(padL, gy); ctx.lineTo(padL + plotW, gy);
  }
  ctx.stroke();

  // Reference center crosshair (basePan, baseTilt in Rel mode; 127.5, 127.5 in Abs mode)
  const isAbs = ph.ptMode === "abs";
  const cxRef = toX(isAbs ? 127.5 : _phXyRefScratch.pan);
  const cyRef = toY(isAbs ? 127.5 : _phXyRefScratch.tilt);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.setLineDash(_PH_DASH_33);
  ctx.beginPath();
  ctx.moveTo(cxRef, padT); ctx.lineTo(cxRef, padT + plotH);
  ctx.moveTo(padL, cyRef); ctx.lineTo(padL + plotW, cyRef);
  ctx.stroke();
  ctx.setLineDash(_PH_DASH_NONE);

  // Safe Zone Overlay from Fixture Limits (getFixturePanTiltBounds)
  const safeBadge = document.getElementById("phXySafeBadge");
  if (_phXyBoundsScratch.enabled) {
    const sx0 = toX(_phXyBoundsScratch.panMin);
    const sx1 = toX(_phXyBoundsScratch.panMax);
    const sy0 = toY(_phXyBoundsScratch.tiltMin);
    const sy1 = toY(_phXyBoundsScratch.tiltMax);

    // Shaded forbidden regions outside safe box
    ctx.fillStyle = "rgba(239, 68, 68, 0.18)";
    ctx.fillRect(padL, padT, plotW, Math.max(0, sy0 - padT));
    ctx.fillRect(padL, sy1, plotW, Math.max(0, padT + plotH - sy1));
    ctx.fillRect(padL, sy0, Math.max(0, sx0 - padL), Math.max(0, sy1 - sy0));
    ctx.fillRect(sx1, sy0, Math.max(0, padL + plotW - sx1), Math.max(0, sy1 - sy0));

    // Safe box border
    ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash(_PH_DASH_43);
    ctx.strokeRect(sx0, sy0, Math.max(1, sx1 - sx0), Math.max(1, sy1 - sy0));
    ctx.setLineDash(_PH_DASH_NONE);
    if (safeBadge) safeBadge.classList.remove("hidden");
  } else if (safeBadge) {
    safeBadge.classList.add("hidden");
  }

  // Smooth Hermite closed curve path (0-alloc from Float32Array!)
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (let s = 0; s <= _PH_XY_SAMPLES; s++) {
    const px = toX(_phXyPanBuf[s]);
    const py = toY(_phXyTiltBuf[s]);
    if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Direction arrowheads along the curve (3 checkpoints)
  ctx.fillStyle = "rgba(103, 232, 249, 0.9)";
  for (let a = 1; a <= 3; a++) {
    const idxA = Math.floor((a * _PH_XY_SAMPLES) / 4);
    const idxB = (idxA + 2) % _PH_XY_SAMPLES;
    const x1 = toX(_phXyPanBuf[idxA]);
    const y1 = toY(_phXyTiltBuf[idxA]);
    const x2 = toX(_phXyPanBuf[idxB]);
    const y2 = toY(_phXyTiltBuf[idxB]);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len > 1.5) {
      const ang = Math.atan2(dy, dx);
      const sz = 5;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - sz * Math.cos(ang - 0.55), y2 - sz * Math.sin(ang - 0.55));
      ctx.lineTo(x2 - sz * Math.cos(ang + 0.55), y2 - sz * Math.sin(ang + 0.55));
      ctx.closePath();
      ctx.fill();
    }
  }

  // Waypoint handles (S1..S4)
  for (let k = 0; k < count; k++) {
    const st = ph.steps[k];
    const wx = toX(_phaserStepToDmxPan(st.pan, isAbs));
    const wy = toY(_phaserStepToDmxTilt(st.tilt, isAbs));
    _phXyStepPxX[k] = wx;
    _phXyStepPxY[k] = wy;
    const isAct = (k === _phaserActiveStepIdx);
    if (isAct) {
      ctx.fillStyle = "rgba(34, 211, 238, 0.25)";
      ctx.beginPath();
      ctx.arc(wx, wy, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = isAct ? "#22d3ee" : "#f59e0b";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, isAct ? 8.5 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#090d16";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(_PH_XY_WP_LABELS[k], wx, wy + 0.5);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Real-time Playhead dot when Phaser running
  if (isRunning) {
    const refType = _getPhaserRefFixtureType(ph);
    const tType = typeof getFxTimeSecForType === "function"
      ? getFxTimeSecForType(tmSec, refType)
      : getFxTimeSec(tmSec);
    const orig = (fxKindOriginSec && fxKindOriginSec.phaserByType && Number.isFinite(fxKindOriginSec.phaserByType[refType]))
      ? fxKindOriginSec.phaserByType[refType]
      : ((fxKindOriginSec && Number.isFinite(fxKindOriginSec.phaser)) ? fxKindOriginSec.phaser : 0);
    const rel = getFxRelativeTimeSec(tType, orig);
    const per = getPhaserEffectivePeriodSec(ph);
    const cyc = _phWrap01(computeDirectedCyclePos(rel / per, ph.dirMode, false));
    const sIdx = clamp(Math.round(cyc * _PH_XY_SAMPLES), 0, _PH_XY_SAMPLES);
    const hx = toX(_phXyPanBuf[sIdx]);
    const hy = toY(_phXyTiltBuf[sIdx]);
    ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Axis labels
  ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
  ctx.font = "bold 8.5px monospace";
  ctx.fillText(isAbs ? "PAN 0–255 (ABS)" : "PAN REL", padL + 2, h - 3);
  ctx.fillText("TILT", padL + 2, padT - 3);

  const coordEl = document.getElementById("phXyCoordOut");
  if (coordEl && ph.steps[_phaserActiveStepIdx]) {
    const actS = ph.steps[_phaserActiveStepIdx];
    const pR = Math.round(actS.pan);
    const tR = Math.round(actS.tilt);
    const coordKey = ((_phaserActiveStepIdx & 15) << 20) | ((isAbs ? 1 : 0) << 19) | (((pR + 256) & 511) << 9) | ((tR + 256) & 511);
    if (coordKey !== _phXyLastCoordKey) {
      _phXyLastCoordKey = coordKey;
      const pTxt = isAbs ? String(pR) : ((pR > 0 ? "+" : "") + pR);
      const tTxt = isAbs ? String(tR) : ((tR > 0 ? "+" : "") + tR);
      coordEl.textContent = `S${_phaserActiveStepIdx + 1} · P:${pTxt} T:${tTxt}`;
    }
  }
}

function setPhaserViewMode(mode) {
  _phaserViewMode = (mode === "xy") ? "xy" : "curve";
  const isXy = _phaserViewMode === "xy";
  const cWrap = document.getElementById("phaserCurveWrap");
  const xWrap = document.getElementById("phaserXyWrap");
  const bCurve = document.getElementById("btnPhViewCurve");
  const bXy = document.getElementById("btnPhViewXy");
  const safeBadge = document.getElementById("phXySafeBadge");
  if (cWrap) cWrap.classList.toggle("hidden", isXy);
  if (xWrap) xWrap.classList.toggle("hidden", !isXy);
  if (!isXy && safeBadge) safeBadge.classList.add("hidden");
  if (bCurve) {
    bCurve.setAttribute("aria-pressed", String(!isXy));
    bCurve.classList.toggle("btn-cyan", !isXy);
  }
  if (bXy) {
    bXy.setAttribute("aria-pressed", String(isXy));
    bXy.classList.toggle("btn-cyan", isXy);
  }
  drawPhaserCurveCanvas(activeNowSec, true);
}

function movePhaserXyWaypoint(stepIdx, panVal, tiltVal, opts = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Waypoint XY Phaser")) return false;
  if (!state || !state.phaser || !Array.isArray(state.phaser.steps)) return false;
  const idx = clamp(Math.round(Number(stepIdx) || 0), 0, state.phaser.steps.length - 1);
  const st = state.phaser.steps[idx];
  if (!st) return false;
  const o = (opts && typeof opts === "object") ? opts : {};
  if (o.recordUndo) _recordPhaserUndoPoint();
  _phaserActiveStepIdx = idx;
  const ptWasOff = !!(state.phaser.attrs && !state.phaser.attrs.pt);
  if (state.phaser.attrs) state.phaser.attrs.pt = true;
  st.pan = panVal;
  st.tilt = tiltVal;
  clampPhaserStepToSafeBounds(st, state.phaser);
  _syncActiveCustomPhaserInPlace();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (!o.skipUiSync) {
    if (ptWasOff) {
      const btnPt = document.getElementById("btnPhAttrPt");
      if (btnPt) btnPt.setAttribute("aria-pressed", "true");
    }
    syncPhaserStepControlsUI();
    drawPhaserCurveCanvas(activeNowSec, true);
  }
  if (!o.skipPersist && typeof persist === "function") persist();
  return true;
}

function addPhaserXyWaypoint(panVal = null, tiltVal = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Tambah Waypoint XY Phaser")) return false;
  if (!state || !state.phaser) return false;
  const ph = state.phaser;
  if (ph.steps.length >= PHASER_MAX_STEPS) {
    if (typeof showToast === "function") showToast(`Maksimal ${PHASER_MAX_STEPS} titik waypoint Phaser.`, "warn");
    return false;
  }
  _recordPhaserUndoPoint();
  if (ph.attrs) ph.attrs.pt = true;
  const prev = ph.steps[ph.steps.length - 1];
  const first = ph.steps[0];
  const nextStep = clonePhaserStep(prev);
  const isAbs = ph.ptMode === "abs";
  nextStep.pan = panVal !== null ? Number(panVal) : Math.round((prev.pan + first.pan) * 0.5 + (isAbs ? 18 : 22));
  nextStep.tilt = tiltVal !== null ? Number(tiltVal) : Math.round((prev.tilt + first.tilt) * 0.5 + (isAbs ? -14 : 18));
  clampPhaserStepToSafeBounds(nextStep, ph);
  ph.steps.push(nextStep);
  _phaserActiveStepIdx = ph.steps.length - 1;
  _syncActiveCustomPhaserInPlace();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  syncPhaserUI();
  if (typeof persist === "function") persist();
  return true;
}

function removePhaserXyWaypoint(stepIdx = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Waypoint XY Phaser")) return false;
  if (!state || !state.phaser) return false;
  const ph = state.phaser;
  if (ph.steps.length <= PHASER_MIN_STEPS) {
    if (typeof showToast === "function") showToast(`Minimal ${PHASER_MIN_STEPS} titik waypoint Phaser.`, "warn");
    return false;
  }
  _recordPhaserUndoPoint();
  const idx = stepIdx !== null ? clamp(Math.round(Number(stepIdx)), 0, ph.steps.length - 1) : _phaserActiveStepIdx;
  ph.steps.splice(idx, 1);
  _phaserActiveStepIdx = clamp(_phaserActiveStepIdx, 0, ph.steps.length - 1);
  _syncActiveCustomPhaserInPlace();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  syncPhaserUI();
  if (typeof persist === "function") persist();
  return true;
}

function applyPhaserXyShapeStamp(shapeKey) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Stempel Bentuk XY Phaser")) return false;
  if (!state || !state.phaser) return false;
  const ph = state.phaser;
  const shapes = {
    circle:  { label: "Circle",  trans: 100, accel: -55, decel: 55, pts: [[0, 42], [48, 0], [0, -42], [-48, 0]] },
    fig8:    { label: "Fig-8",   trans: 100, accel: -45, decel: 45, pts: [[-46, 34], [46, -34], [46, 34], [-46, -34]] },
    diamond: { label: "Diamond", trans: 90,  accel: 0,   decel: 0,  pts: [[0, 48], [52, 0], [0, -48], [-52, 0]] },
    zigzag:  { label: "Zigzag",  trans: 80,  accel: 20,  decel: -20, pts: [[-54, 34], [-18, -34], [18, 34], [54, -34]] },
    arc:     { label: "Arc",     trans: 100, accel: -40, decel: 40, pts: [[-54, -20], [0, 44], [54, -20], [0, 12]] }
  };
  const spec = shapes[shapeKey];
  if (!spec) return false;

  _recordPhaserUndoPoint();
  _resolvePhaserXyContext(ph, _phXyBoundsScratch, _phXyRefScratch);
  const isAbs = ph.ptMode === "abs";
  const midDmxP = _phXyBoundsScratch.enabled ? (_phXyBoundsScratch.panMin + _phXyBoundsScratch.panMax) * 0.5 : 128;
  const centerP = isAbs ? _dmxToPhaserStepPan(midDmxP, true) : 0;
  const centerT = isAbs
    ? (_phXyBoundsScratch.enabled ? (_phXyBoundsScratch.tiltMin + _phXyBoundsScratch.tiltMax) * 0.5 : 112)
    : 0;
  const scaleP = (_phXyBoundsScratch.enabled)
    ? Math.min(1, Math.max(0.2, ((_phXyBoundsScratch.panMax - _phXyBoundsScratch.panMin) * 0.42) / 54))
    : 1;
  const scaleT = (_phXyBoundsScratch.enabled)
    ? Math.min(1, Math.max(0.2, ((_phXyBoundsScratch.tiltMax - _phXyBoundsScratch.tiltMin) * 0.42) / 48))
    : 1;

  if (ph.attrs) ph.attrs.pt = true;
  const tmpl = ph.steps[0] || makeDefaultPhaserStep();
  ph.steps = spec.pts.map(([dx, dy], idx) => {
    const base = ph.steps[idx] ? clonePhaserStep(ph.steps[idx]) : clonePhaserStep(tmpl);
    base.width = 50;
    base.transition = spec.trans;
    base.accel = spec.accel;
    base.decel = spec.decel;
    base.pan = Math.round(centerP + dx * scaleP);
    base.tilt = Math.round(centerT + dy * scaleT);
    clampPhaserStepToSafeBounds(base, ph);
    return base;
  });
  _phaserActiveStepIdx = 0;
  _syncActiveCustomPhaserInPlace();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  syncPhaserUI();
  if (typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`🎯 Lintasan XY "${spec.label}" diterapkan (${ph.steps.length} waypoint).`, "ok");
  return true;
}

function _bindPhaserXyCanvasEvents() {
  const cvEl = document.getElementById("phaserXyCanvas");
  if (!cvEl || cvEl.dataset.xyBound === "1") return;
  cvEl.dataset.xyBound = "1";

  const padL = 14, padR = 14, padT = 14, padB = 14;
  const clientToCanvas = (e) => {
    const rect = cvEl.getBoundingClientRect();
    const sx = rect.width > 0 ? (cvEl.width / rect.width) : 1;
    const sy = rect.height > 0 ? (cvEl.height / rect.height) : 1;
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top) * sy
    };
  };

  const applyDragAt = (cx, cy) => {
    if (_phaserXyDragIdx < 0 || !state || !state.phaser) return;
    const plotW = Math.max(1, cvEl.width - padL - padR);
    const plotH = Math.max(1, cvEl.height - padT - padB);
    const dmxP = clamp(((cx - padL) / plotW) * 255, 0, 255);
    const dmxT = clamp(((cy - padT) / plotH) * 255, 0, 255);
    const isAbs = state.phaser.ptMode === "abs";
    const stepP = _dmxToPhaserStepPan(dmxP, isAbs);
    const stepT = _dmxToPhaserStepTilt(dmxT, isAbs);
    const needUndo = !_phaserXyDragUndoDone;
    _phaserXyDragUndoDone = true;
    movePhaserXyWaypoint(_phaserXyDragIdx, stepP, stepT, { recordUndo: needUndo, skipPersist: true });
  };

  cvEl.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
  cvEl.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });

  cvEl.addEventListener("pointerdown", (e) => {
    if (!state || !state.phaser) return;
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Waypoint XY Phaser")) return;
    _resolvePhaserXyContext(state.phaser, _phXyBoundsScratch, _phXyRefScratch);
    const pt = clientToCanvas(e);
    const count = Math.min(PHASER_MAX_STEPS, state.phaser.steps.length);
    let bestIdx = -1;
    let bestDist = 26;
    for (let k = 0; k < count; k++) {
      const d = Math.hypot(pt.x - _phXyStepPxX[k], pt.y - _phXyStepPxY[k]);
      if (d < bestDist) { bestDist = d; bestIdx = k; }
    }
    if (bestIdx < 0) bestIdx = _phaserActiveStepIdx;
    _phaserXyDragIdx = bestIdx;
    _phaserActiveStepIdx = bestIdx;
    _phaserXyDragUndoDone = false;
    try { cvEl.setPointerCapture(e.pointerId); } catch (_) {}
    applyDragAt(pt.x, pt.y);
  });

  cvEl.addEventListener("pointermove", (e) => {
    if (_phaserXyDragIdx < 0) return;
    if (typeof liveLocked !== "undefined" && liveLocked) {
      _phaserXyDragIdx = -1;
      _phaserXyDragUndoDone = false;
      return;
    }
    const pt = clientToCanvas(e);
    applyDragAt(pt.x, pt.y);
  });

  const endDrag = () => {
    if (_phaserXyDragIdx < 0) return;
    _phaserXyDragIdx = -1;
    _phaserXyDragUndoDone = false;
    syncPhaserStepControlsUI();
    drawPhaserXyCanvas(activeNowSec, true);
    if (typeof persist === "function") persist();
  };
  cvEl.addEventListener("pointerup", endDrag);
  cvEl.addEventListener("pointercancel", endDrag);
}

// ============================================================================
// 6-INCH PHONE ERGONOMIC UI RENDERER & TOUCH-SAFE HORIZONTAL FADER BINDINGS
// ============================================================================

const _phSliderRefs = {};

function _setPhaserSliderTrack(key, val, minVal, maxVal, outText) {
  const ref = _phSliderRefs[key];
  if (!ref || !ref.track) return;
  const span = Math.max(0.0001, maxVal - minVal);
  const norm = clamp((val - minVal) / span, 0, 1);
  if (typeof setHorizontalTrackVisual === "function") {
    setHorizontalTrackVisual(ref.track, norm * 1000, 1000);
  }
  if (ref.out) ref.out.textContent = outText;
}

function _bindPhaserTouchSlider(key, trackId, outId, getRange, onChangeVal) {
  const track = document.getElementById(trackId);
  const out = document.getElementById(outId);
  if (!track) return;
  _phSliderRefs[key] = { track, out };
  if (typeof bindHorizontalFaderTrack !== "function") return;
  let undoPushed = false;
  bindHorizontalFaderTrack(
    track,
    1000,
    false,
    () => { undoPushed = false; },
    (rawPos) => {
      if (!undoPushed) {
        undoPushed = true;
        _recordPhaserUndoPoint();
      }
      const rng = getRange();
      const ratio = clamp(rawPos / 1000, 0, 1);
      const rawVal = rng.min + ratio * (rng.max - rng.min);
      const stepped = rng.step ? (Math.round(rawVal / rng.step) * rng.step) : Math.round(rawVal);
      const finalVal = clamp(Number(stepped.toFixed(2)), rng.min, rng.max);
      onChangeVal(finalVal);
      _syncActiveCustomPhaserInPlace();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      syncPhaserStepControlsUI();
      drawPhaserCurveCanvas(activeNowSec, true);
    },
    () => {
      if (undoPushed && typeof persist === "function") persist();
    },
    { noTapJump: true }
  );
}

function syncPhaserTargetSelectOptions() {
  const selEl = document.getElementById("phaserTargetSel");
  if (!selEl || !state) return;
  const cur = (state.phaser && state.phaser.target) || "all";
  let html =
    '<option value="all">Semua Lampu</option>' +
    '<option value="beam">Beam Saja</option>' +
    '<option value="par">Par LED Saja</option>' +
    '<option value="strobe">Strobe Saja</option>' +
    '<option value="both">Par + Strobe</option>' +
    '<option value="selected">Terpilih</option>';
  const grps = Array.isArray(state.customGroups) ? state.customGroups : [];
  for (let i = 0; i < grps.length; i++) {
    const g = grps[i];
    if (!g) continue;
    const safeName = String(g.name || "Grup").replace(/[<>&"]/g, "");
    html += `<option value="grp:${g.id}">Grup: ${safeName}</option>`;
  }
  if (selEl.dataset.optsHtml !== html) {
    selEl.innerHTML = html;
    selEl.dataset.optsHtml = html;
  }
  selEl.value = cur;
}

function renderPhaserPresetGrid() {
  const grid = document.getElementById("phaserPresetGrid");
  if (!grid || !state || !state.phaser) return;
  const all = getAllPhaserPresets();
  const activeId = state.phaser.id;
  const running = !!(typeof phaserRunning !== "undefined" && phaserRunning && !fxStopping.phaser);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (!p) continue;
    const isCustom = i >= PHASER_BUILTIN_PRESETS.length;
    const isSel = p.id === activeId;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-xs ph-preset-chip" + (isSel ? (running ? " is-running" : " is-selected") : "");
    btn.dataset.phaserId = p.id;
    btn.dataset.pinKey = "phaser:" + p.id;
    btn.dataset.pinLabel = p.name;
    btn.setAttribute("aria-pressed", (isSel && running) ? "true" : "false");
    const tags = [];
    if (p.attrs.dim) tags.push("D");
    if (p.attrs.pt) tags.push("PT");
    if (p.attrs.col) tags.push("C");
    if (p.attrs.opt) tags.push("O");
    btn.innerHTML = `<span class="truncate font-semibold">${p.name.replace(/[<>&"]/g, "")}</span><span class="ph-tag">${isCustom ? "★" : ""}${tags.join("·")}</span>`;
    btn.onclick = () => {
      if (typeof customPickMode !== "undefined" && customPickMode) return;
      const wasSame = state.phaser && state.phaser.id === p.id;
      loadPhaserPresetById(p.id, wasSame);
    };
    frag.appendChild(btn);
  }
  grid.innerHTML = "";
  grid.appendChild(frag);
}

function syncPhaserStepControlsUI() {
  if (!state || !state.phaser) return;
  const ph = state.phaser;
  const stepCount = ph.steps.length;
  _phaserActiveStepIdx = clamp(_phaserActiveStepIdx, 0, stepCount - 1);
  const st = ph.steps[_phaserActiveStepIdx];
  const isAbs = ph.ptMode === "abs";

  // Step tab pills
  const bar = document.getElementById("phaserStepBar");
  if (bar) {
    const btns = bar.querySelectorAll(".ph-step-tab");
    btns.forEach((b, idx) => {
      const visible = idx < stepCount;
      b.classList.toggle("hidden", !visible);
      b.setAttribute("aria-pressed", idx === _phaserActiveStepIdx ? "true" : "false");
    });
  }
  const btnAdd = document.getElementById("btnPhaserAddStep");
  const btnRem = document.getElementById("btnPhaserRemStep");
  if (btnAdd) btnAdd.disabled = stepCount >= PHASER_MAX_STEPS;
  if (btnRem) btnRem.disabled = stepCount <= PHASER_MIN_STEPS;

  // Attribute rows visibility
  const rowDim = document.getElementById("phStepDimRow");
  const rowPt = document.getElementById("phStepPtBox");
  const rowCol = document.getElementById("phStepColRow");
  const rowOpt = document.getElementById("phStepOptBox");
  if (rowDim) rowDim.classList.toggle("hidden", !ph.attrs.dim);
  if (rowPt) rowPt.classList.toggle("hidden", !ph.attrs.pt);
  if (rowCol) rowCol.classList.toggle("hidden", !ph.attrs.col);
  if (rowOpt) rowOpt.classList.toggle("hidden", !ph.attrs.opt);

  // Sliders
  _setPhaserSliderTrack("dim", st.dim, 0, 100, st.dim + "%");
  _setPhaserSliderTrack("pan", st.pan, isAbs ? 0 : -127, isAbs ? 255 : 127, (isAbs ? "" : (st.pan > 0 ? "+" : "")) + st.pan);
  _setPhaserSliderTrack("tilt", st.tilt, isAbs ? 0 : -127, isAbs ? 255 : 127, (isAbs ? "" : (st.tilt > 0 ? "+" : "")) + st.tilt);
  _setPhaserSliderTrack("zoom", st.zoom, 0, 100, st.zoom + "%");
  _setPhaserSliderTrack("width", st.width, 10, 200, st.width + "%");
  _setPhaserSliderTrack("trans", st.transition, 0, 100, st.transition + "%");
  _setPhaserSliderTrack("accel", st.accel, -100, 100, (st.accel > 0 ? "+" : "") + st.accel + "%");
  _setPhaserSliderTrack("decel", st.decel, -100, 100, (st.decel > 0 ? "+" : "") + st.decel + "%");

  // Color controls for active step
  const colHexEl = document.getElementById("phStepColHex");
  const recAEl = document.getElementById("btnPhStepRecA");
  const recBEl = document.getElementById("btnPhStepRecB");
  const hexBtnEl = document.getElementById("btnPhStepHex");
  const recColors = (state && state.colorRecipes) ? state.colorRecipes : null;
  if (colHexEl) colHexEl.value = st.colHex || "#ffffff";
  if (recAEl) {
    recAEl.setAttribute("aria-pressed", st.colMode === "recipeA" ? "true" : "false");
    recAEl.style.borderColor = (st.colMode === "recipeA" && recColors) ? recColors.colA : "";
  }
  if (recBEl) {
    recBEl.setAttribute("aria-pressed", st.colMode === "recipeB" ? "true" : "false");
    recBEl.style.borderColor = (st.colMode === "recipeB" && recColors) ? recColors.colB : "";
  }
  if (hexBtnEl) hexBtnEl.setAttribute("aria-pressed", st.colMode === "hex" ? "true" : "false");

  const optSnapEl = document.getElementById("phStepOptSnap");
  if (optSnapEl) optSnapEl.value = String(st.optSnap || 0);

  // Timing & Spread sliders
  const isBpm = !!(state && state.bpmSync);
  const perLbl = document.getElementById("phPeriodLabel");
  if (perLbl) perLbl.textContent = isBpm ? "Beat" : "Siklus";
  if (isBpm) {
    _setPhaserSliderTrack("period", ph.beats, 0.5, 16, ph.beats + " beat");
  } else {
    _setPhaserSliderTrack("period", ph.period, 0.25, 16, ph.period.toFixed(1) + "s");
  }
  _setPhaserSliderTrack("speedMul", ph.speedMul, 0.25, 4, ph.speedMul.toFixed(2) + "×");
  _setPhaserSliderTrack("spread", ph.spread, 0, 360, ph.spread + "°");
  _syncPhaserTimingSummaryUI();
}

function _syncPhaserTimingSummaryUI() {
  if (!state || !state.phaser) return;
  const ph = state.phaser;
  const sumEl = document.getElementById("phaserTimingSummaryTxt");
  if (!sumEl) return;
  const hasMtMod = (ph.dirMode && ph.dirMode !== "fwd") || (ph.block > 1) || (ph.group >= 2) || (ph.wings >= 2) || !!ph.shuffle;
  const perStr = (state && state.bpmSync) ? `${ph.beats} beat` : `${ph.period.toFixed(1)}s`;
  sumEl.textContent = `⏱ Timing · Spread ${ph.spread}° · ${perStr} (${ph.speedMul.toFixed(2)}×)${hasMtMod ? " · MAtricks Aktif" : ""}`;
}

function syncPhaserUI() {
  if (!state) return;
  if (!state.phaser) state.phaser = makeDefaultPhaser();
  const ph = state.phaser;
  const running = !!(typeof phaserRunning !== "undefined" && phaserRunning && !fxStopping.phaser);
  const isOneShot = !!(typeof fxOneShot !== "undefined" && fxOneShot && fxOneShot.phaser);

  const dot = document.getElementById("fxDotPhaser");
  if (dot) dot.classList.toggle("hidden", !running);

  const titleEl = document.getElementById("phaserActiveName");
  if (titleEl) titleEl.textContent = ph.name;

  const infoEl = document.getElementById("phaserTargetInfo");
  if (infoEl) {
    const tgs = (running && Array.isArray(phaserTargets) && phaserTargets.length)
      ? phaserTargets
      : resolvePhaserTargetIndices(ph, false);
    const hasL2d = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false);
    const wTag = ph.wings >= 2 ? ` · W${ph.wings}` : "";
    const lTag = hasL2d ? " · 2D Swipe" : "";
    infoEl.textContent = tgs.length
      ? `${running ? (isOneShot ? "1× Aktif" : "Aktif") : "Siap"} (${tgs.length} unit · ${ph.steps.length} Step${wTag}${lTag})`
      : "Tidak ada lampu cocok target";
  }

  const btnTgl = document.getElementById("btnPhaserToggle");
  if (btnTgl) {
    btnTgl.setAttribute("aria-pressed", running ? "true" : "false");
    btnTgl.textContent = running ? "■ Stop Phaser" : "▶ Jalankan Phaser";
  }
  const btnOs = document.getElementById("btnPhaserOneShot");
  if (btnOs) btnOs.setAttribute("aria-pressed", isOneShot ? "true" : "false");

  const isCustomCur = Array.isArray(state.customPhasers) && state.customPhasers.some((p) => p && p.id === ph.id);
  const btnDel = document.getElementById("btnPhaserDelete");
  if (btnDel) btnDel.classList.toggle("hidden", !isCustomCur);

  // Attribute pills
  const mapAttr = [
    ["btnPhAttrDim", "dim"],
    ["btnPhAttrPt", "pt"],
    ["btnPhAttrCol", "col"],
    ["btnPhAttrOpt", "opt"]
  ];
  mapAttr.forEach(([id, key]) => {
    const b = document.getElementById(id);
    if (b) b.setAttribute("aria-pressed", (ph.attrs && ph.attrs[key]) ? "true" : "false");
  });
  const btnPtMode = document.getElementById("btnPhPtMode");
  if (btnPtMode) {
    const isAbs = ph.ptMode === "abs";
    btnPtMode.textContent = isAbs ? "PT: Abs" : "PT: Rel";
    btnPtMode.setAttribute("aria-pressed", isAbs ? "true" : "false");
  }

  // MAtricks controls
  const dirEl = document.getElementById("phDirSel");
  const blkEl = document.getElementById("phBlockSel");
  const grpEl = document.getElementById("phGroupSel");
  const wgBtn = document.getElementById("btnPhWings");
  const shBtn = document.getElementById("btnPhShuffle");
  const rshBtn = document.getElementById("btnPhReshuffle");
  const rstBtn = document.getElementById("btnPhMatricksReset");
  if (dirEl) dirEl.value = ph.dirMode || "fwd";
  if (blkEl) blkEl.value = String(ph.block || 1);
  if (grpEl) grpEl.value = String(ph.group || 0);
  if (wgBtn) {
    wgBtn.textContent = ph.wings >= 2 ? `⇄ Wings: ${ph.wings}` : "⇄ Wings: Off";
    wgBtn.setAttribute("aria-pressed", ph.wings >= 2 ? "true" : "false");
  }
  if (shBtn) shBtn.setAttribute("aria-pressed", ph.shuffle ? "true" : "false");
  if (rshBtn) rshBtn.classList.toggle("hidden", !ph.shuffle);
  const hasMtMod = (ph.dirMode && ph.dirMode !== "fwd") || (ph.block > 1) || (ph.group >= 2) || (ph.wings >= 2) || !!ph.shuffle;
  if (rstBtn) rstBtn.classList.toggle("hidden", !hasMtMod);

  // Timing summary text
  _syncPhaserTimingSummaryUI();

  syncPhaserTargetSelectOptions();
  renderPhaserPresetGrid();
  syncPhaserStepControlsUI();
  if (typeof activeTab !== "undefined" && activeTab === "fx") {
    drawPhaserCurveCanvas(activeNowSec, true);
  }
}

function bindPhaserUIEvents() {
  const host = document.getElementById("phaserCardRoot");
  if (!host || host.dataset.bound === "1") return;
  host.dataset.bound = "1";

  const on = (id, ev, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(ev, fn);
  };

  on("btnPhViewCurve", "click", () => setPhaserViewMode("curve"));
  on("btnPhViewXy", "click", () => setPhaserViewMode("xy"));
  on("btnPhXyAddWp", "click", () => addPhaserXyWaypoint());
  on("btnPhXyRemWp", "click", () => removePhaserXyWaypoint());
  host.querySelectorAll(".ph-xy-stamp").forEach((btn) => {
    btn.addEventListener("click", () => applyPhaserXyShapeStamp(btn.dataset.shape));
  });
  _bindPhaserXyCanvasEvents();

  on("btnPhaserToggle", "click", () => {
    if (typeof isFxKindActiveNow === "function" && isFxKindActiveNow("phaser")) {
      requestFxStop("phaser", false);
    } else {
      requestFxStart("phaser", false);
    }
    syncPhaserUI();
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  });

  on("btnPhaserOneShot", "click", () => {
    requestFxStart("phaser", true);
    syncPhaserUI();
    if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  });

  on("btnPhaserToCue", "click", () => saveCurrentPhaserAsCue("toggle"));
  on("btnPhaserNew", "click", () => createNewCustomPhaser());
  on("btnPhaserDup", "click", () => duplicateCurrentPhaser());
  on("btnPhaserSave", "click", () => saveCurrentPhaserToCustom());
  on("btnPhaserDelete", "click", () => {
    if (state && state.phaser) deleteCustomPhaserById(state.phaser.id);
  });

  on("phaserTargetSel", "change", (e) => {
    _recordPhaserUndoPoint();
    state.phaser.target = e.target.value || "all";
    _syncActiveCustomPhaserInPlace();
    invalidatePhaserTargetCaches();
    if (phaserRunning && !fxStopping.phaser) {
      const tg = resolvePhaserTargetIndices(state.phaser, false);
      if (tg.length) {
        phaserTargets = tg;
      } else {
        requestFxStop("phaser", true);
        if (typeof showToast === "function") showToast("Target baru tidak memiliki lampu — Phaser dihentikan.", "warn");
      }
    }
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });

  // Attribute toggles
  [
    ["btnPhAttrDim", "dim"],
    ["btnPhAttrPt", "pt"],
    ["btnPhAttrCol", "col"],
    ["btnPhAttrOpt", "opt"]
  ].forEach(([id, key]) => {
    on(id, "click", () => {
      const at = state.phaser.attrs;
      const next = !at[key];
      const otherActive = ["dim", "pt", "col", "opt"].some((k) => k !== key && at[k]);
      if (!next && !otherActive) {
        if (typeof showToast === "function") showToast("Minimal 1 grup atribut harus aktif di Phaser.", "warn");
        return;
      }
      _recordPhaserUndoPoint();
      at[key] = next;
      _syncActiveCustomPhaserInPlace();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      syncPhaserUI();
      if (typeof persist === "function") persist();
    });
  });

  on("btnPhPtMode", "click", () => {
    _recordPhaserUndoPoint();
    const toAbs = state.phaser.ptMode !== "abs";
    state.phaser.ptMode = toAbs ? "abs" : "rel";
    state.phaser.steps.forEach((s) => {
      if (toAbs) {
        s.pan = clamp(Math.round(128 + s.pan), 0, 255);
        s.tilt = clamp(Math.round(128 + s.tilt), 0, 255);
      } else {
        s.pan = clamp(Math.round(s.pan - 128), -127, 127);
        s.tilt = clamp(Math.round(s.tilt - 128), -127, 127);
      }
    });
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });

  // Step tabs + Add/Remove step
  const stepBar = document.getElementById("phaserStepBar");
  if (stepBar) {
    stepBar.querySelectorAll(".ph-step-tab").forEach((b, idx) => {
      b.addEventListener("click", () => {
        if (idx < state.phaser.steps.length) {
          _phaserActiveStepIdx = idx;
          syncPhaserStepControlsUI();
          drawPhaserCurveCanvas(activeNowSec, true);
        }
      });
    });
  }

  on("btnPhaserAddStep", "click", () => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Tambah Step Phaser")) return;
    if (state.phaser.steps.length >= PHASER_MAX_STEPS) return;
    _recordPhaserUndoPoint();
    const prev = state.phaser.steps[state.phaser.steps.length - 1];
    const nextStep = clonePhaserStep(prev);
    nextStep.dim = prev.dim > 50 ? 20 : 100;
    nextStep.tilt = state.phaser.ptMode === "abs" ? (255 - prev.tilt) : (-prev.tilt);
    nextStep.colMode = prev.colMode === "recipeA" ? "recipeB" : "recipeA";
    state.phaser.steps.push(nextStep);
    _phaserActiveStepIdx = state.phaser.steps.length - 1;
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });

  on("btnPhaserRemStep", "click", () => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Step Phaser")) return;
    if (state.phaser.steps.length <= PHASER_MIN_STEPS) return;
    _recordPhaserUndoPoint();
    state.phaser.steps.splice(_phaserActiveStepIdx, 1);
    _phaserActiveStepIdx = clamp(_phaserActiveStepIdx, 0, state.phaser.steps.length - 1);
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });

  // Apply curve params of active step to all steps
  on("btnPhCopyCurveAll", "click", () => {
    _recordPhaserUndoPoint();
    const src = state.phaser.steps[_phaserActiveStepIdx];
    state.phaser.steps.forEach((s) => {
      s.transition = src.transition;
      s.accel = src.accel;
      s.decel = src.decel;
    });
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    drawPhaserCurveCanvas(activeNowSec, true);
    if (typeof persist === "function") persist();
    if (typeof showToast === "function") showToast("Kurva (Trans · Accel · Decel) disamakan ke semua Step.", "info");
  });

  // Step color mode & hex
  on("btnPhStepRecA", "click", () => {
    _recordPhaserUndoPoint();
    state.phaser.steps[_phaserActiveStepIdx].colMode = "recipeA";
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserStepControlsUI();
    drawPhaserCurveCanvas(activeNowSec, true);
    if (typeof persist === "function") persist();
  });
  on("btnPhStepRecB", "click", () => {
    _recordPhaserUndoPoint();
    state.phaser.steps[_phaserActiveStepIdx].colMode = "recipeB";
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserStepControlsUI();
    drawPhaserCurveCanvas(activeNowSec, true);
    if (typeof persist === "function") persist();
  });
  on("btnPhStepHex", "click", () => {
    _recordPhaserUndoPoint();
    state.phaser.steps[_phaserActiveStepIdx].colMode = "hex";
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserStepControlsUI();
    drawPhaserCurveCanvas(activeNowSec, true);
    if (typeof persist === "function") persist();
  });
  let colHexUndoRecorded = false;
  on("phStepColHex", "focus", () => { colHexUndoRecorded = false; });
  on("phStepColHex", "input", (e) => {
    if (!colHexUndoRecorded) {
      colHexUndoRecorded = true;
      _recordPhaserUndoPoint();
    }
    state.phaser.steps[_phaserActiveStepIdx].colHex = e.target.value || "#ffffff";
    state.phaser.steps[_phaserActiveStepIdx].colMode = "hex";
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserStepControlsUI();
    drawPhaserCurveCanvas(activeNowSec, true);
  });
  on("phStepColHex", "change", () => {
    colHexUndoRecorded = false;
    if (typeof persist === "function") persist();
  });
  on("phStepOptSnap", "change", (e) => {
    _recordPhaserUndoPoint();
    state.phaser.steps[_phaserActiveStepIdx].optSnap = clamp(Number(e.target.value) || 0, 0, 4);
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof persist === "function") persist();
  });

  // Phase quick chips
  host.querySelectorAll(".ph-spread-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      _recordPhaserUndoPoint();
      state.phaser.spread = clamp(Number(chip.dataset.deg) || 0, 0, 360);
      _syncActiveCustomPhaserInPlace();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
      syncPhaserUI();
      if (typeof persist === "function") persist();
    });
  });

  // MAtricks controls
  on("phDirSel", "change", (e) => {
    _recordPhaserUndoPoint();
    state.phaser.dirMode = ["fwd", "rev", "bounce"].includes(e.target.value) ? e.target.value : "fwd";
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });
  on("phBlockSel", "change", (e) => {
    _recordPhaserUndoPoint();
    state.phaser.block = [1, 2, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 1;
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });
  on("phGroupSel", "change", (e) => {
    _recordPhaserUndoPoint();
    state.phaser.group = [0, 2, 3, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 0;
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });
  on("btnPhWings", "click", () => {
    _recordPhaserUndoPoint();
    const cur = state.phaser.wings || 0;
    state.phaser.wings = cur === 0 ? 2 : (cur === 2 ? 4 : 0);
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });
  on("btnPhShuffle", "click", () => {
    _recordPhaserUndoPoint();
    state.phaser.shuffle = !state.phaser.shuffle;
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });
  on("btnPhReshuffle", "click", () => {
    _recordPhaserUndoPoint();
    state.phaser.shuffleSeed = ((state.phaser.shuffleSeed || 1) * 1103515245 + 12345) % 999999 + 1;
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });
  on("btnPhMatricksReset", "click", () => {
    _recordPhaserUndoPoint();
    state.phaser.dirMode = "fwd";
    state.phaser.block = 1;
    state.phaser.group = 0;
    state.phaser.wings = 0;
    state.phaser.shuffle = false;
    _syncActiveCustomPhaserInPlace();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
    syncPhaserUI();
    if (typeof persist === "function") persist();
  });

  // Bind ALL Phaser touch-safe horizontal sliders (Android WebView directional lock!)
  _bindPhaserTouchSlider("dim", "phSliderDim", "phSliderDimOut",
    () => ({ min: 0, max: 100, step: 1 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].dim = Math.round(v); }
  );
  _bindPhaserTouchSlider("pan", "phSliderPan", "phSliderPanOut",
    () => (state.phaser.ptMode === "abs" ? { min: 0, max: 255, step: 1 } : { min: -127, max: 127, step: 1 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].pan = Math.round(v); }
  );
  _bindPhaserTouchSlider("tilt", "phSliderTilt", "phSliderTiltOut",
    () => (state.phaser.ptMode === "abs" ? { min: 0, max: 255, step: 1 } : { min: -127, max: 127, step: 1 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].tilt = Math.round(v); }
  );
  _bindPhaserTouchSlider("zoom", "phSliderZoom", "phSliderZoomOut",
    () => ({ min: 0, max: 100, step: 1 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].zoom = Math.round(v); }
  );
  _bindPhaserTouchSlider("width", "phSliderWidth", "phSliderWidthOut",
    () => ({ min: 10, max: 200, step: 5 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].width = Math.round(v); }
  );
  _bindPhaserTouchSlider("trans", "phSliderTrans", "phSliderTransOut",
    () => ({ min: 0, max: 100, step: 5 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].transition = Math.round(v); }
  );
  _bindPhaserTouchSlider("accel", "phSliderAccel", "phSliderAccelOut",
    () => ({ min: -100, max: 100, step: 5 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].accel = Math.round(v); }
  );
  _bindPhaserTouchSlider("decel", "phSliderDecel", "phSliderDecelOut",
    () => ({ min: -100, max: 100, step: 5 }),
    (v) => { state.phaser.steps[_phaserActiveStepIdx].decel = Math.round(v); }
  );
  _bindPhaserTouchSlider("period", "phSliderPeriod", "phSliderPeriodOut",
    () => ((state && state.bpmSync) ? { min: 0.5, max: 16, step: 0.5 } : { min: 0.25, max: 16, step: 0.25 }),
    (v) => {
      if (state && state.bpmSync) state.phaser.beats = Number(v.toFixed(1));
      else state.phaser.period = Number(v.toFixed(2));
    }
  );
  _bindPhaserTouchSlider("speedMul", "phSliderSpeedMul", "phSliderSpeedMulOut",
    () => ({ min: 0.25, max: 4, step: 0.25 }),
    (v) => { state.phaser.speedMul = Number(v.toFixed(2)); }
  );
  _bindPhaserTouchSlider("spread", "phSliderSpread", "phSliderSpreadOut",
    () => ({ min: 0, max: 360, step: 15 }),
    (v) => { state.phaser.spread = Math.round(v); }
  );
}

function initPhaserUI() {
  if (typeof state !== "undefined" && state) {
    if (!state.phaser) state.phaser = makeDefaultPhaser();
    if (!Array.isArray(state.customPhasers)) state.customPhasers = [];
  }
  bindPhaserUIEvents();
  syncPhaserUI();
}

// Inisialisasi awal cold-boot: pastikan state.phaser selalu siap bahkan sebelum window.onload
if (typeof state !== "undefined" && state && !state.phaser) {
  state.phaser = makeDefaultPhaser();
}
