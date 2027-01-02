"use strict";
/* ============================================================================
   Zaskia3D — 19-pixel-mapper.js (v14.0.0 Fase 3 · Avolites Titan Core)
   2D Spatial Pixel Mapper Engine (7 Pure Deterministic Generators, Dual Layer
   Add/Over/Mask, Live Recipe A/B, Precomputed Float32Array UV LUT, Hardware
   Ballast/Strobe Safety, Cue/Blind Sandbox & 2D Live Preview Backdrop)
   Zero-Allocation 60fps Hot-Loop · Classic Global Script (No ES Modules)
   ============================================================================ */

const PIXELMAP_GENERATORS = [
  { id: "sweep",     icon: "〰", name: "Sapuan",   short: "SWP" },
  { id: "ripple",    icon: "◎", name: "Ripple",   short: "RPL" },
  { id: "radar",     icon: "📡", name: "Radar",    short: "RDR" },
  { id: "spiral",    icon: "🌀", name: "Spiral",   short: "SPR" },
  { id: "matrix",    icon: "🌧", name: "Matrix",   short: "MTX" },
  { id: "plasma",    icon: "🔥", name: "Plasma",   short: "PLS" },
  { id: "fireworks", icon: "🎆", name: "Kembang",  short: "FWK" }
];
const _PM_VALID_GENS = new Set(["sweep", "ripple", "radar", "spiral", "matrix", "plasma", "fireworks"]);
const _PM_VALID_BLENDS = new Set(["add", "over", "mask"]);
const _PM_VALID_BEAM_MODES = new Set(["dim_col", "dim_only", "skip"]);
const _PM_VALID_COLOR_MODES = new Set(["static", "recipeA", "recipeB", "recipeAB", "rainbow"]);
const _PM_VALID_DIRS = new Set(["fwd", "rev", "bounce"]);
const _PM_TWO_PI = Math.PI * 2;

function makeDefaultPixelMapLayer(overrides = null) {
  const base = {
    enabled: true,
    gen: "sweep",
    target: "all",
    colorMode: "rainbow",
    colA: "#00e5ff",
    colB: "#ff2ea6",
    intensity: 100,
    period: 3.0,
    beats: 4,
    angle: 0,
    scale: 35,
    soft: 45,
    cx: 50,
    cy: 50,
    dir: "fwd",
    arms: 3
  };
  if (overrides && typeof overrides === "object") Object.assign(base, overrides);
  return base;
}

const PIXELMAP_BUILTIN_PRESETS = [
  {
    id: "pm_rainbow_sweep",
    name: "🌈 Rainbow Sweep",
    cat: "sweep",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "sweep", target: "all", colorMode: "rainbow", period: 3.2, beats: 4, angle: 15, scale: 36, soft: 55, dir: "fwd" }),
      makeDefaultPixelMapLayer({ enabled: false, gen: "ripple", target: "all", colorMode: "static", colA: "#ffffff", colB: "#00e5ff", intensity: 70, period: 2.0, beats: 2, scale: 45, soft: 40 })
    ]
  },
  {
    id: "pm_recipe_wave",
    name: "🌊 Recipe A+B Wave",
    cat: "sweep",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "sweep", target: "all", colorMode: "recipeAB", period: 3.0, beats: 4, angle: 0, scale: 42, soft: 60, dir: "bounce" }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "ripple", target: "par_strobe", colorMode: "recipeB", intensity: 55, period: 4.0, beats: 4, scale: 35, soft: 50, cx: 50, cy: 50, dir: "fwd" })
    ]
  },
  {
    id: "pm_titan_ripple",
    name: "💥 Titan Shockwave",
    cat: "ripple",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "ripple", target: "all", colorMode: "recipeAB", period: 2.4, beats: 2, scale: 42, soft: 38, cx: 50, cy: 50, dir: "fwd" }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "sweep", target: "strobe", colorMode: "static", colA: "#ffffff", colB: "#38bdf8", intensity: 75, period: 1.8, beats: 2, angle: 90, scale: 22, soft: 25, dir: "bounce" })
    ]
  },
  {
    id: "pm_cyber_radar",
    name: "📡 Cyber Radar",
    cat: "radar",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "radar", target: "all", colorMode: "static", colA: "#00e5ff", colB: "#ff2ea6", period: 2.6, beats: 4, angle: 0, scale: 48, soft: 55, cx: 50, cy: 50, dir: "fwd" }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "ripple", target: "par", colorMode: "recipeA", intensity: 45, period: 3.6, beats: 4, scale: 30, soft: 60, cx: 50, cy: 50, dir: "rev" })
    ]
  },
  {
    id: "pm_neon_spiral",
    name: "🌀 Neon Pinwheel",
    cat: "spiral",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "spiral", target: "all", colorMode: "rainbow", period: 3.4, beats: 4, scale: 46, soft: 50, cx: 50, cy: 50, dir: "fwd", arms: 3 }),
      makeDefaultPixelMapLayer({ enabled: false, gen: "ripple", target: "all", colorMode: "recipeA", intensity: 60, period: 2.5, beats: 2 })
    ]
  },
  {
    id: "pm_digital_matrix",
    name: "🌧 Digital Matrix",
    cat: "matrix",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_only",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "matrix", target: "all", colorMode: "static", colA: "#00ff7f", colB: "#ccffee", period: 2.2, beats: 2, angle: 0, scale: 52, soft: 58, dir: "fwd", arms: 2 }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "matrix", target: "strobe", colorMode: "static", colA: "#00e5ff", colB: "#ffffff", intensity: 65, period: 1.5, beats: 1, angle: 0, scale: 68, soft: 35, dir: "fwd", arms: 3 })
    ]
  },
  {
    id: "pm_stage_inferno",
    name: "🔥 Stage Inferno",
    cat: "plasma",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "plasma", target: "all", colorMode: "static", colA: "#ff2200", colB: "#ffbb00", period: 3.6, beats: 4, angle: 0, scale: 48, soft: 40, dir: "fwd" }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "matrix", target: "par_strobe", colorMode: "static", colA: "#ff8800", colB: "#fff0b3", intensity: 50, period: 2.4, beats: 2, angle: 180, scale: 55, soft: 42, dir: "fwd", arms: 2 })
    ]
  },
  {
    id: "pm_festival_fireworks",
    name: "🎆 Festival Fireworks",
    cat: "fireworks",
    builtin: true,
    blendMode: "add",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "fireworks", target: "all", colorMode: "rainbow", period: 2.8, beats: 4, scale: 55, soft: 48, dir: "fwd", arms: 4 }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "plasma", target: "par", colorMode: "recipeA", intensity: 30, period: 5.0, beats: 8, scale: 35, soft: 65, dir: "fwd" })
    ]
  },
  {
    id: "pm_plasma_radar_mask",
    name: "🎭 Plasma × Radar Mask",
    cat: "plasma",
    builtin: true,
    blendMode: "mask",
    beamMode: "dim_col",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "plasma", target: "all", colorMode: "recipeAB", period: 3.8, beats: 4, angle: 20, scale: 50, soft: 55, dir: "fwd" }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "radar", target: "all", colorMode: "static", colA: "#ffffff", colB: "#ffffff", intensity: 100, period: 2.4, beats: 4, scale: 58, soft: 45, cx: 50, cy: 50, dir: "fwd" })
    ]
  },
  {
    id: "pm_club_dual_split",
    name: "⚡ Club Wash + Strobe",
    cat: "sweep",
    builtin: true,
    blendMode: "over",
    beamMode: "skip",
    layers: [
      makeDefaultPixelMapLayer({ enabled: true, gen: "plasma", target: "par", colorMode: "recipeAB", period: 3.2, beats: 4, angle: 0, scale: 45, soft: 60, dir: "fwd" }),
      makeDefaultPixelMapLayer({ enabled: true, gen: "sweep", target: "strobe", colorMode: "static", colA: "#ffffff", colB: "#00e5ff", intensity: 100, period: 1.2, beats: 1, angle: 0, scale: 26, soft: 25, dir: "bounce" })
    ]
  }
];

function clonePixelMapLayer(src) {
  const s = (src && typeof src === "object") ? src : {};
  return {
    enabled: s.enabled !== undefined ? !!s.enabled : true,
    gen: typeof s.gen === "string" ? s.gen : "sweep",
    target: typeof s.target === "string" ? s.target : "all",
    colorMode: typeof s.colorMode === "string" ? s.colorMode : "rainbow",
    colA: typeof s.colA === "string" ? s.colA : "#00e5ff",
    colB: typeof s.colB === "string" ? s.colB : "#ff2ea6",
    intensity: Number.isFinite(Number(s.intensity)) ? Number(s.intensity) : 100,
    period: Number.isFinite(Number(s.period)) ? Number(s.period) : 3.0,
    beats: Number.isFinite(Number(s.beats)) ? Number(s.beats) : 4,
    angle: Number.isFinite(Number(s.angle)) ? Number(s.angle) : 0,
    scale: Number.isFinite(Number(s.scale)) ? Number(s.scale) : 35,
    soft: Number.isFinite(Number(s.soft)) ? Number(s.soft) : 45,
    cx: Number.isFinite(Number(s.cx)) ? Number(s.cx) : 50,
    cy: Number.isFinite(Number(s.cy)) ? Number(s.cy) : 50,
    dir: typeof s.dir === "string" ? s.dir : "fwd",
    arms: Number.isFinite(Number(s.arms)) ? Number(s.arms) : 3
  };
}

function clonePixelMapObj(src) {
  const s = (src && typeof src === "object") ? src : PIXELMAP_BUILTIN_PRESETS[0];
  const rawL = Array.isArray(s.layers) ? s.layers : [];
  const l0 = clonePixelMapLayer(rawL[0] || PIXELMAP_BUILTIN_PRESETS[0].layers[0]);
  const l1 = clonePixelMapLayer(rawL[1] || Object.assign(makeDefaultPixelMapLayer(), { enabled: false }));
  return {
    id: typeof s.id === "string" ? s.id : "pm_custom",
    name: typeof s.name === "string" ? s.name : "Pixel FX",
    cat: typeof s.cat === "string" ? s.cat : "custom",
    builtin: !!s.builtin,
    blendMode: typeof s.blendMode === "string" ? s.blendMode : "add",
    beamMode: typeof s.beamMode === "string" ? s.beamMode : "dim_col",
    layers: [l0, l1]
  };
}

function makeDefaultPixelMap() {
  return clonePixelMapObj(PIXELMAP_BUILTIN_PRESETS[0]);
}

function sanitizePixelMapLayer(raw, fallbackIdx = 0, validGroups = null) {
  const r = (raw && typeof raw === "object") ? raw : {};
  const def = makeDefaultPixelMapLayer({ enabled: fallbackIdx === 0 });
  const cHex = (v, fb) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim())) ? v.trim().toLowerCase() : fb;
  const groups = Array.isArray(validGroups) ? validGroups : (typeof state !== "undefined" && state && Array.isArray(state.customGroups) ? state.customGroups : []);
  const hasGroupList = Array.isArray(validGroups) || (typeof state !== "undefined" && state && Array.isArray(state.customGroups));
  let tgt = typeof r.target === "string" ? r.target.trim().slice(0, 60) : def.target;
  if (!["all", "beam", "par", "strobe", "par_strobe", "selected"].includes(tgt)) {
    if (tgt.startsWith("grp:")) {
      const gid = tgt.slice(4);
      if (hasGroupList && !groups.some((g) => g && g.id === gid)) tgt = "all";
    } else {
      tgt = "all";
    }
  }
  return {
    enabled: r.enabled !== undefined ? !!r.enabled : (fallbackIdx === 0),
    gen: _PM_VALID_GENS.has(r.gen) ? r.gen : def.gen,
    target: tgt,
    colorMode: _PM_VALID_COLOR_MODES.has(r.colorMode) ? r.colorMode : def.colorMode,
    colA: cHex(r.colA, def.colA),
    colB: cHex(r.colB, def.colB),
    intensity: Math.round(clamp(safeNum(r.intensity, 0, 100, def.intensity), 0, 100)),
    period: Number(clamp(safeNum(r.period, 0.25, 20, def.period), 0.25, 20).toFixed(2)),
    beats: Number(clamp(safeNum(r.beats, 0.5, 32, def.beats), 0.5, 32).toFixed(2)),
    angle: Math.round(clamp(safeNum(r.angle, 0, 360, def.angle), 0, 360)),
    scale: Math.round(clamp(safeNum(r.scale, 10, 100, def.scale), 10, 100)),
    soft: Math.round(clamp(safeNum(r.soft, 0, 100, def.soft), 0, 100)),
    cx: Math.round(clamp(safeNum(r.cx, 0, 100, def.cx), 0, 100)),
    cy: Math.round(clamp(safeNum(r.cy, 0, 100, def.cy), 0, 100)),
    dir: _PM_VALID_DIRS.has(r.dir) ? r.dir : def.dir,
    arms: Math.round(clamp(safeNum(r.arms, 1, 6, def.arms), 1, 6))
  };
}

function sanitizePixelMapObj(raw, validGroups = null) {
  if (!raw || typeof raw !== "object") return makeDefaultPixelMap();
  const rawL = Array.isArray(raw.layers) ? raw.layers : [];
  const l0 = sanitizePixelMapLayer(rawL[0], 0, validGroups);
  const l1 = sanitizePixelMapLayer(rawL[1], 1, validGroups);
  // Ensure at least Layer 1 is enabled if both were corrupted to false
  if (!l0.enabled && !l1.enabled) l0.enabled = true;
  return {
    id: (typeof raw.id === "string" && raw.id.trim()) ? raw.id.trim().slice(0, 48) : ("pm_" + Date.now()),
    name: (typeof raw.name === "string" && raw.name.trim()) ? raw.name.trim().slice(0, 36) : "Pixel FX",
    cat: (typeof raw.cat === "string" && raw.cat.trim()) ? raw.cat.trim().slice(0, 20) : l0.gen,
    builtin: !!raw.builtin,
    blendMode: _PM_VALID_BLENDS.has(raw.blendMode) ? raw.blendMode : "add",
    beamMode: _PM_VALID_BEAM_MODES.has(raw.beamMode) ? raw.beamMode : "dim_col",
    layers: [l0, l1]
  };
}

/* ============================================================================
   1. PRECOMPUTED UV COORDINATE LUT (Float32Array · O(1) ZERO-ALLOCATION)
   ============================================================================ */
const _PM_MAX = typeof MAX_FIXTURES !== "undefined" ? MAX_FIXTURES : 128;
const _pxMapU = new Float32Array(_PM_MAX);
const _pxMapV = new Float32Array(_PM_MAX);
const _pxMapU_Live = new Float32Array(_PM_MAX);
const _pxMapV_Live = new Float32Array(_PM_MAX);
const _pxMapPrevX = new Float32Array(_PM_MAX);
const _pxMapPrevY = new Float32Array(_PM_MAX);
const _pxMapPrevZ = new Float32Array(_PM_MAX);
const _pxMapPrevX_Live = new Float32Array(_PM_MAX);
const _pxMapPrevY_Live = new Float32Array(_PM_MAX);
const _pxMapPrevZ_Live = new Float32Array(_PM_MAX);

let _pxMapUvDirty = true;
let _pxMapUvLiveDirty = true;
let _pxMapUvCount = 0;
let _pxMapUvLiveCount = 0;
let _pxMapLastProj = "";
let _pxMapLastStageW = 0;
let _pxMapLastStageD = 0;
let _pxMapLastStageH = 0;
let _pxMapLastProjLive = "";
let _pxMapLastStageWLive = 0;
let _pxMapLastStageDLive = 0;
let _pxMapLastStageHLive = 0;
const _pmUvScratch = { u: 0.5, v: 0.5 };

function markPixelMapUvDirty() {
  _pxMapUvDirty = true;
  _pxMapUvLiveDirty = true;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
}

function _rebuildPixelMapUvLutInto(fxArr, l2dProj, manualPos, st, outU, outV, prevX, prevY, prevZ) {
  const n = Math.min(Array.isArray(fxArr) ? fxArr.length : 0, _PM_MAX);
  if (n <= 0) return 0;

  const stW = (st && Number.isFinite(st.width)) ? st.width : 10;
  const stD = (st && Number.isFinite(st.depth)) ? st.depth : 8;
  const stH = (st && Number.isFinite(st.trussH)) ? st.trussH : 5.5;

  let minX = -stW * 0.5, maxX = stW * 0.5;
  let minY = 0, maxY = Math.max(3.5, stH);
  let minZ = -stD * 0.5, maxZ = stD * 0.5;

  for (let i = 0; i < n; i++) {
    const f = fxArr[i];
    if (!f) continue;
    const fx = Number(f.x) || 0;
    const fy = Number(f.y) || 0;
    const fz = Number(f.z) || 0;
    prevX[i] = fx;
    prevY[i] = fy;
    prevZ[i] = fz;
    if (fx < minX) minX = fx;
    if (fx > maxX) maxX = fx;
    if (fy < minY) minY = fy;
    if (fy > maxY) maxY = fy;
    if (fz < minZ) minZ = fz;
    if (fz > maxZ) maxZ = fz;
  }

  const spanX = Math.max(1.5, maxX - minX);
  const spanY = Math.max(1.2, maxY - minY);
  const spanZ = Math.max(1.5, maxZ - minZ);
  const mp = (manualPos && typeof manualPos === "object") ? manualPos : null;
  const isTop = l2dProj === "top";

  for (let i = 0; i < n; i++) {
    const f = fxArr[i];
    if (!f) {
      outU[i] = 0.5;
      outV[i] = 0.5;
      continue;
    }
    const mEntry = mp ? mp[i] : null;
    if (mEntry && Number.isFinite(mEntry.u) && Number.isFinite(mEntry.v)) {
      outU[i] = clamp(mEntry.u, 0, 1);
      outV[i] = clamp(mEntry.v, 0, 1);
    } else if (isTop) {
      const u = (prevX[i] - minX) / spanX;
      const v = (prevZ[i] - minZ) / spanZ;
      const yBias = ((prevY[i] - minY) / spanY - 0.5) * 0.04;
      outU[i] = clamp(u, 0, 1);
      outV[i] = clamp(v + yBias, 0, 1);
    } else {
      // Front stage projection: X left->right, Y top (truss)->bottom (floor), gentle Z depth tie-break
      const u = (prevX[i] - minX) / spanX;
      const v = 1 - (prevY[i] - minY) / spanY;
      const zBias = ((prevZ[i] - minZ) / spanZ - 0.5) * 0.16;
      outU[i] = clamp(u, 0, 1);
      outV[i] = clamp(v + zBias, 0.02, 0.98);
    }
  }
  return n;
}

function ensurePixelMapUvLut(isLiveBase = false) {
  const useLiveBlind = !!(
    isLiveBase &&
    typeof faderBlind !== "undefined" && faderBlind &&
    typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx)
  );
  const fxArr = useLiveBlind ? blindBaseFx : ((typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : null);
  const n = Math.min(fxArr ? fxArr.length : 0, _PM_MAX);
  const l2d = (typeof state !== "undefined" && state && state.layout2d) ? state.layout2d : null;
  const proj = useLiveBlind
    ? ((typeof blindBaseLayoutProj !== "undefined" && blindBaseLayoutProj === "top")
        ? "top"
        : ((typeof blindBaseLayoutProj !== "undefined" && blindBaseLayoutProj === "front")
            ? "front"
            : ((l2d && l2d.proj === "top") ? "top" : "front")))
    : ((l2d && l2d.proj === "top") ? "top" : "front");
  const st = (typeof state !== "undefined" && state && state.stage) ? state.stage : null;
  const stW = (st && st.width) || 10;
  const stD = (st && st.depth) || 8;
  const stH = (st && st.trussH) || 5.5;

  if (useLiveBlind) {
    let dirty = _pxMapUvLiveDirty || _pxMapUvLiveCount !== n || _pxMapLastProjLive !== proj ||
      _pxMapLastStageWLive !== stW || _pxMapLastStageDLive !== stD || _pxMapLastStageHLive !== stH;
    if (!dirty) {
      for (let i = 0; i < n; i++) {
        const f = fxArr[i];
        if (f && (_pxMapPrevX_Live[i] !== f.x || _pxMapPrevY_Live[i] !== f.y || _pxMapPrevZ_Live[i] !== f.z)) {
          dirty = true;
          break;
        }
      }
    }
    if (dirty) {
      const mp = (typeof blindBaseLayoutManualPos !== "undefined" && blindBaseLayoutManualPos) ? blindBaseLayoutManualPos : (l2d ? l2d.manualPos : null);
      _pxMapUvLiveCount = _rebuildPixelMapUvLutInto(fxArr, proj, mp, st, _pxMapU_Live, _pxMapV_Live, _pxMapPrevX_Live, _pxMapPrevY_Live, _pxMapPrevZ_Live);
      _pxMapUvLiveDirty = false;
      _pxMapLastProjLive = proj;
      _pxMapLastStageWLive = stW;
      _pxMapLastStageDLive = stD;
      _pxMapLastStageHLive = stH;
    }
    return _pxMapUvLiveCount;
  }

  let dirty = _pxMapUvDirty || _pxMapUvCount !== n || _pxMapLastProj !== proj ||
    _pxMapLastStageW !== stW || _pxMapLastStageD !== stD || _pxMapLastStageH !== stH;
  if (!dirty) {
    for (let i = 0; i < n; i++) {
      const f = fxArr[i];
      if (f && (_pxMapPrevX[i] !== f.x || _pxMapPrevY[i] !== f.y || _pxMapPrevZ[i] !== f.z)) {
        dirty = true;
        break;
      }
    }
  }
  if (dirty) {
    const mp = l2d ? l2d.manualPos : null;
    _pxMapUvCount = _rebuildPixelMapUvLutInto(fxArr, proj, mp, st, _pxMapU, _pxMapV, _pxMapPrevX, _pxMapPrevY, _pxMapPrevZ);
    _pxMapUvDirty = false;
    _pxMapLastProj = proj;
    _pxMapLastStageW = stW;
    _pxMapLastStageD = stD;
    _pxMapLastStageH = stH;
  }
  return _pxMapUvCount;
}

function getPixelMapUvForFixture(i, isLiveBase = false, out = _pmUvScratch) {
  const cnt = ensurePixelMapUvLut(isLiveBase);
  if (i < 0 || i >= cnt) {
    out.u = 0.5;
    out.v = 0.5;
    return out;
  }
  const useLiveBlind = !!(
    isLiveBase &&
    typeof faderBlind !== "undefined" && faderBlind &&
    typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx)
  );
  out.u = useLiveBlind ? _pxMapU_Live[i] : _pxMapU[i];
  out.v = useLiveBlind ? _pxMapV_Live[i] : _pxMapV[i];
  return out;
}

/* ============================================================================
   2. PURE DETERMINISTIC 7 GENERATORS & DUAL-LAYER EVALUATOR (0-ALLOCATION)
   ============================================================================ */
const _pmSampleScratch = { intensity: 0, colorT: 0 };
const _pmLay1Rgb = [0, 0, 0];
const _pmLay2Rgb = [0, 0, 0];
const _pmColTmpA = [0, 0, 0];
const _pmColTmpB = [0, 0, 0];
const _pmEvalOut = { valid: false, alpha: 0, r: 0, g: 0, b: 0 };
const _pmTargetListScratch = [];

function _pmFrac(x) {
  const f = x - Math.floor(x);
  return f < 0 ? f + 1 : f;
}

function _pmHash01(seed) {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return s - Math.floor(s);
}

function _pmSmoothstep(edge0, edge1, x) {
  const denom = edge1 - edge0;
  if (denom <= 1e-6) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

function _pmHslToBuf(hRaw, outBuf) {
  const h = _pmFrac(hRaw) * 6;
  const i = Math.floor(h);
  const f = h - i;
  const q = 1 - f;
  let r = 0, g = 0, b = 0;
  if (i === 0)      { r = 1; g = f; b = 0; }
  else if (i === 1) { r = q; g = 1; b = 0; }
  else if (i === 2) { r = 0; g = 1; b = f; }
  else if (i === 3) { r = 0; g = q; b = 1; }
  else if (i === 4) { r = f; g = 0; b = 1; }
  else              { r = 1; g = 0; b = q; }
  outBuf[0] = Math.round(r * 255);
  outBuf[1] = Math.round(g * 255);
  outBuf[2] = Math.round(b * 255);
}

function _pmResolveLayerColorToBuf(lay, colorT, tCyc, isLiveBase, outBuf) {
  const cm = lay.colorMode || "rainbow";
  if (cm === "rainbow") {
    _pmHslToBuf(colorT + tCyc * 0.28, outBuf);
    return;
  }
  if (cm === "recipeA" || cm === "recipeB" || cm === "recipeAB") {
    if (typeof getRecipeRgbwCached === "function") {
      const rc = getRecipeRgbwCached(isLiveBase);
      if (cm === "recipeA") {
        outBuf[0] = rc.rA; outBuf[1] = rc.gA; outBuf[2] = rc.bA;
        return;
      }
      if (cm === "recipeB") {
        outBuf[0] = rc.rB; outBuf[1] = rc.gB; outBuf[2] = rc.bB;
        return;
      }
      const mix = clamp(colorT, 0, 1);
      outBuf[0] = Math.round(rc.rA + (rc.rB - rc.rA) * mix);
      outBuf[1] = Math.round(rc.gA + (rc.gB - rc.gA) * mix);
      outBuf[2] = Math.round(rc.bA + (rc.bB - rc.bA) * mix);
      return;
    }
  }
  // Static 2-tone color (colA -> colB by colorT)
  if (typeof parseHexRgbToBuf === "function") {
    parseHexRgbToBuf(lay.colA || "#00e5ff", _pmColTmpA, 0);
    parseHexRgbToBuf(lay.colB || lay.colA || "#ff2ea6", _pmColTmpB, 0);
  } else {
    _pmColTmpA[0] = 0; _pmColTmpA[1] = 229; _pmColTmpA[2] = 255;
    _pmColTmpB[0] = 255; _pmColTmpB[1] = 46; _pmColTmpB[2] = 166;
  }
  const mix = clamp(colorT, 0, 1);
  outBuf[0] = Math.round(_pmColTmpA[0] + (_pmColTmpB[0] - _pmColTmpA[0]) * mix);
  outBuf[1] = Math.round(_pmColTmpA[1] + (_pmColTmpB[1] - _pmColTmpA[1]) * mix);
  outBuf[2] = Math.round(_pmColTmpA[2] + (_pmColTmpB[2] - _pmColTmpA[2]) * mix);
}

function getPixelMapLayerPeriodSec(lay) {
  if (!lay) return 3.0;
  if (typeof state !== "undefined" && state && state.bpmSync) {
    const bpm = clamp(Number(state.bpm) || 120, 40, 240);
    return Math.max(0.15, (Number(lay.beats) || 4) * (60 / bpm));
  }
  return Math.max(0.25, Number(lay.period) || 3.0);
}

function getPixelMapEffectivePeriodSec(pmCfg = null) {
  const cfg = pmCfg || (typeof state !== "undefined" && state ? state.pixelMap : null);
  if (!cfg || !Array.isArray(cfg.layers)) return 3.0;
  const l0 = cfg.layers[0];
  const l1 = cfg.layers[1];
  if (l0 && l0.enabled) return getPixelMapLayerPeriodSec(l0);
  if (l1 && l1.enabled) return getPixelMapLayerPeriodSec(l1);
  return 3.0;
}

// Pure deterministic 7-generator evaluator: writes { intensity: 0..1, colorT: 0..1 } into `out`.
// ZERO allocations, 100% deterministic for any (u, v, tCyc, lay).
function _evalPixelLayerSample(u, v, tCyc, lay, out) {
  const gen = lay.gen || "sweep";
  const sc = clamp((Number(lay.scale ?? 35) || 35) * 0.01, 0.1, 1.0);
  const rawSf = Number(lay.soft ?? 45);
  const sf = clamp((Number.isFinite(rawSf) ? rawSf : 45) * 0.01, 0, 1.0);
  const angRad = (Number(lay.angle ?? 0) || 0) * (Math.PI / 180);
  const dir = lay.dir || "fwd";
  const rawCx = Number(lay.cx ?? 50);
  const rawCy = Number(lay.cy ?? 50);
  const cx = clamp((Number.isFinite(rawCx) ? rawCx : 50) * 0.01, 0, 1);
  const cy = clamp((Number.isFinite(rawCy) ? rawCy : 50) * 0.01, 0, 1);
  const arms = clamp(Math.round(Number(lay.arms ?? 3) || 3), 1, 6);

  // Directed cycle phase
  let dirCyc;
  if (dir === "rev") {
    dirCyc = -tCyc;
  } else if (dir === "bounce") {
    const b = _pmFrac(tCyc * 0.5) * 2;
    dirCyc = b <= 1 ? b : (2 - b);
  } else {
    dirCyc = tCyc;
  }

  let val = 0;
  let colT = 0;

  if (gen === "sweep") {
    // 1. SWEEP — Oriented wave bar with soft edge & seamless wrap or bounce
    const ca = Math.cos(angRad);
    const sa = Math.sin(angRad);
    const proj = 0.5 + ((u - 0.5) * ca + (v - 0.5) * sa) / 1.25;
    const width = 0.07 + sc * 0.44;
    const feather = 0.02 + sf * 0.32;
    let dist;
    if (dir === "bounce") {
      const pos = dirCyc; // 0..1..0
      dist = Math.abs(proj - pos);
    } else {
      const pos = _pmFrac(dirCyc);
      let d = Math.abs(_pmFrac(proj) - pos);
      if (d > 0.5) d = 1 - d;
      dist = d;
    }
    const halfW = width * 0.5;
    val = 1 - _pmSmoothstep(Math.max(0, halfW - feather * 0.35), halfW + feather, dist);
    colT = clamp(proj, 0, 1);
  } else if (gen === "ripple") {
    // 2. RIPPLE — Concentric rings expanding/contracting from (cx, cy)
    const dx = u - cx;
    const dy = v - cy;
    const r = Math.sqrt(dx * dx + dy * dy) / 0.85;
    const freq = 1.1 + sc * 3.6;
    const phase = dir === "bounce"
      ? (r * freq - dirCyc * 1.6)
      : (r * freq - dirCyc);
    const rawWave = 0.5 + 0.5 * Math.cos(phase * _PM_TWO_PI);
    const sharpExp = 0.65 + (1 - sf) * 4.2;
    val = Math.pow(clamp(rawWave, 0, 1), sharpExp);
    colT = _pmFrac(r * 1.15 - dirCyc * 0.35);
  } else if (gen === "radar") {
    // 3. RADAR — Rotating angular beam with smooth exponential tail
    const dx = u - cx;
    const dy = v - cy;
    const r = Math.sqrt(dx * dx + dy * dy);
    const ang01 = _pmFrac((Math.atan2(dy, dx) / _PM_TWO_PI) + 1);
    const head = dir === "bounce"
      ? _pmFrac((angRad / _PM_TWO_PI) + (dirCyc - 0.5) * 0.65)
      : _pmFrac(dirCyc + angRad / _PM_TWO_PI);
    let delta = dir === "rev" ? _pmFrac(ang01 - head) : _pmFrac(head - ang01);
    const tail = 0.14 + sc * 0.68;
    if (delta <= tail) {
      const k = 1 - (delta / tail);
      const decayExp = 0.55 + (1 - sf) * 2.4;
      val = Math.pow(clamp(k, 0, 1), decayExp);
      // Slight bright leading edge highlight
      if (delta < 0.04) val = Math.min(1, val + (1 - delta / 0.04) * 0.2);
      colT = clamp(delta / tail, 0, 1);
    } else if (delta > 0.96 && sf > 0.1) {
      // Soft anti-aliased leading edge
      val = ((delta - 0.96) / 0.04) * sf;
      colT = 0;
    } else {
      val = 0;
      colT = 1;
    }
    // Smooth core response right on top of radar center
    if (r < 0.05) {
      val = Math.max(val, (1 - r / 0.05) * 0.65);
    }
  } else if (gen === "spiral") {
    // 4. SPIRAL — Multi-arm pinwheel / vortex with twist
    const dx = u - cx;
    const dy = v - cy;
    const r = Math.sqrt(dx * dx + dy * dy);
    const ang01 = (Math.atan2(dy, dx) / _PM_TWO_PI) + 0.5;
    const twist = 0.55 + sc * 3.1;
    const spin = dir === "bounce" ? (dirCyc * 2 - 1) : dirCyc;
    const spiralPhase = arms * ang01 + r * twist - spin;
    const rawWave = 0.5 + 0.5 * Math.cos(spiralPhase * _PM_TWO_PI);
    const sharpExp = 0.6 + (1 - sf) * 3.6;
    val = Math.pow(clamp(rawWave, 0, 1), sharpExp);
    colT = _pmFrac(ang01 + r * 0.75 - spin * 0.25);
  } else if (gen === "matrix") {
    // 5. MATRIX — Deterministic falling digital rain (0 particle arrays!)
    const ca = Math.cos(angRad);
    const sa = Math.sin(angRad);
    const ru = 0.5 + (u - 0.5) * ca - (v - 0.5) * sa;
    const rv = 0.5 + (u - 0.5) * sa + (v - 0.5) * ca;
    const cols = Math.round(5 + sc * 13); // 5..18 columns
    const colIdx = Math.floor(ru * cols);
    const colLocalX = (ru * cols) - colIdx;
    const colMask = 1 - _pmSmoothstep(0.32, 0.52, Math.abs(colLocalX - 0.5));
    const tailLen = 0.22 + sf * 0.52;
    const drops = clamp(arms, 1, 4);
    let best = 0;
    let bestHeadProx = 0;
    const tFlow = dir === "rev" ? -tCyc : (dir === "bounce" ? (dirCyc * 1.4) : tCyc);
    for (let dIdx = 0; dIdx < drops; dIdx++) {
      const seedBase = colIdx * 19.37 + dIdx * 73.91;
      const offset = _pmHash01(seedBase + 1.3);
      const speedMul = 0.68 + 0.64 * _pmHash01(seedBase + 7.7);
      const headY = _pmFrac(tFlow * speedMul + offset);
      // Trail extends behind headY (upward in rv for fwd)
      const distBehind = dir === "rev" ? _pmFrac(rv - headY) : _pmFrac(headY - rv);
      if (distBehind < tailLen) {
        const k = 1 - (distBehind / tailLen);
        const dropVal = Math.pow(k, 1.35) * (0.45 + 0.55 * colMask);
        if (dropVal > best) {
          best = dropVal;
          bestHeadProx = k;
        }
      }
    }
    val = clamp(best, 0, 1);
    colT = clamp(bestHeadProx * bestHeadProx, 0, 1); // hot bright tip -> colB, tail -> colA
  } else if (gen === "plasma") {
    // 6. PLASMA — Smooth organic wave interference / rising fire
    const ca = Math.cos(angRad);
    const sa = Math.sin(angRad);
    const ru = 0.5 + (u - 0.5) * ca - (v - 0.5) * sa;
    const rv = 0.5 + (u - 0.5) * sa + (v - 0.5) * ca;
    const freq = 2.6 + sc * 7.4;
    const tAng = dirCyc * _PM_TWO_PI;
    const w1 = Math.sin(ru * freq + tAng);
    const w2 = Math.sin(rv * freq * 1.15 + tAng * 1.35); // positive +tAng makes flames rise (v decreases upward)
    const w3 = Math.sin((ru * 0.8 + rv * 0.9) * freq * 0.85 - tAng * 0.9);
    const distC = Math.sqrt((ru - 0.5) * (ru - 0.5) + (rv - 0.5) * (rv - 0.5));
    const w4 = Math.cos(distC * freq * 1.35 - tAng * 1.1);
    const raw = 0.5 + 0.5 * ((w1 + w2 + w3 + w4) * 0.25);
    // Contrast curve: low soft -> punchy dark valleys & bright fire tongues; high soft -> lush full wash
    const gamma = 0.65 + (1 - sf) * 2.1;
    let shaped = Math.pow(clamp(raw, 0, 1), gamma);
    // Subtle vertical fire gradient when soft < 0.45 (hotter near bottom, flickering tips on top)
    if (sf < 0.45) {
      const fireAmt = (0.45 - sf) / 0.45;
      const baseHeat = clamp(1.18 - rv * 0.55, 0.35, 1.15);
      shaped = clamp(shaped * (1 - fireAmt + fireAmt * baseHeat), 0, 1);
    }
    val = shaped;
    colT = clamp(raw, 0, 1);
  } else if (gen === "fireworks") {
    // 7. FIREWORKS — Deterministic multi-burst radial explosions with sparkles (0 arrays!)
    const bursts = clamp(arms, 2, 5);
    const maxRad = 0.28 + sc * 0.52;
    const ringThick = 0.045 + sf * 0.14;
    let bestVal = 0;
    let bestCol = 0;
    const baseT = dir === "rev" ? (1000 - tCyc) : (dir === "bounce" ? dirCyc * 2 : tCyc);
    for (let b = 0; b < bursts; b++) {
      const slotT = baseT + (b / bursts);
      const cycIdx = Math.floor(slotT);
      const age = slotT - cycIdx; // 0..1
      const bSeed = cycIdx * 37.13 + b * 113.7;
      const bx = 0.16 + 0.68 * _pmHash01(bSeed + 2.1);
      const by = 0.14 + 0.62 * _pmHash01(bSeed + 5.9);
      const bCol = _pmHash01(bSeed + 11.4);

      const dx = u - bx;
      // Slight gentle gravity droop on falling sparks
      const dy = v - (by + age * age * 0.12);
      const dist = Math.sqrt(dx * dx + dy * dy);
      const rad = Math.pow(age, 0.68) * maxRad;

      const envIn = _pmSmoothstep(0, 0.07, age);
      const envOut = Math.pow(Math.max(0, 1 - age), 1.35);
      const env = envIn * envOut;

      // Radial sparkle spokes
      const spokeCount = 6 + (b % 3) * 2;
      const ang = Math.atan2(dy, dx);
      const spokes = 0.58 + 0.42 * Math.cos(ang * spokeCount + bCol * _PM_TWO_PI);

      // Expanding shell ring
      const ringDist = Math.abs(dist - rad);
      let burstVal = (1 - _pmSmoothstep(0, ringThick, ringDist)) * spokes * env * 1.25;

      // Hot core flash on initial detonation
      if (age < 0.22) {
        const core = (1 - _pmSmoothstep(0, 0.13, dist)) * (1 - age / 0.22);
        if (core > burstVal) burstVal = core;
      }

      if (burstVal > bestVal) {
        bestVal = burstVal;
        bestCol = _pmFrac(bCol + age * 0.22);
      }
    }
    val = clamp(bestVal, 0, 1);
    colT = bestCol;
  }

  out.intensity = Number.isFinite(val) ? clamp(val, 0, 1) : 0;
  out.colorT = Number.isFinite(colT) ? clamp(colT, 0, 1) : 0;
  return out;
}

// Fast O(1) target check without allocating arrays or Sets
function _pmFixtureMatchesTarget(i, f, targetStr, slotTargetSet = null, isLiveBase = false) {
  if (!f) return false;
  if (slotTargetSet && !slotTargetSet.has(i)) return false;
  const tgt = targetStr || "all";
  if (tgt === "all") return true;
  if (tgt === "beam") return f.type === "beam";
  if (tgt === "par") return f.type === "par";
  if (tgt === "strobe") return f.type === "strobe";
  if (tgt === "par_strobe" || tgt === "both") return f.type === "par" || f.type === "strobe";
  if (tgt === "selected") {
    const selSrc = (isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseSelSet !== "undefined" && blindBaseSelSet)
      ? blindBaseSelSet
      : ((typeof sel !== "undefined" && sel) ? sel : null);
    return !!(selSrc && selSrc.has(i));
  }
  if (tgt.startsWith("grp:")) {
    const gid = tgt.slice(4);
    const grps = (typeof state !== "undefined" && state && Array.isArray(state.customGroups)) ? state.customGroups : null;
    if (!grps) return false;
    for (let g = 0; g < grps.length; g++) {
      const grp = grps[g];
      if (grp && grp.id === gid && Array.isArray(grp.indices)) {
        return grp.indices.indexOf(i) >= 0;
      }
    }
    return false;
  }
  return true;
}

function isFixtureTargetedByPixelMap(i, f, pmCfg, isLiveBase = false) {
  if (!pmCfg || !f || !Array.isArray(pmCfg.layers)) return false;
  if (f.type === "beam" && pmCfg.beamMode === "skip") return false;
  const l0 = pmCfg.layers[0];
  const l1 = pmCfg.layers[1];
  if (l0 && l0.enabled && _pmFixtureMatchesTarget(i, f, l0.target, null, isLiveBase)) return true;
  if (l1 && l1.enabled && _pmFixtureMatchesTarget(i, f, l1.target, null, isLiveBase)) return true;
  return false;
}

function resolvePixelMapTargetIndices(pmCfg = null, isLiveBase = false) {
  const cfg = pmCfg || (typeof state !== "undefined" && state ? state.pixelMap : null);
  const fxArr = (isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx))
    ? blindBaseFx
    : ((typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : []);
  _pmTargetListScratch.length = 0;
  if (!cfg || !Array.isArray(cfg.layers) || !fxArr.length) return _pmTargetListScratch;
  const l0 = cfg.layers[0];
  const l1 = cfg.layers[1];
  const skipBeam = cfg.beamMode === "skip";
  for (let i = 0; i < fxArr.length; i++) {
    const f = fxArr[i];
    if (!f) continue;
    if (skipBeam && f.type === "beam") continue;
    const prof = typeof getFixtureProfile === "function" ? getFixtureProfile(f) : null;
    if (prof && prof.isRawDirect) continue;
    const hit0 = !!(l0 && l0.enabled && _pmFixtureMatchesTarget(i, f, l0.target, null, isLiveBase));
    const hit1 = !!(l1 && l1.enabled && _pmFixtureMatchesTarget(i, f, l1.target, null, isLiveBase));
    if (hit0 || hit1) _pmTargetListScratch.push(i);
  }
  return _pmTargetListScratch;
}

// Evaluates Dual-Layer Pixel Mapper at arbitrary (u, v) coordinate into `out` (0 allocations!).
// `fxIdx` & `f` optional (pass -1 / null for 2D canvas backdrop preview where all enabled layers draw).
function evalPixelMapAtUV(u, v, relTimeSec, pmCfg, fxIdx = -1, f = null, slotTargetSet = null, isLiveBase = false, out = _pmEvalOut) {
  out.valid = false;
  out.alpha = 0;
  out.r = 0;
  out.g = 0;
  out.b = 0;
  if (!pmCfg || !Array.isArray(pmCfg.layers)) return out;

  const l0 = pmCfg.layers[0];
  const l1 = pmCfg.layers[1];
  const hit0 = !!(l0 && l0.enabled && (fxIdx < 0 || _pmFixtureMatchesTarget(fxIdx, f, l0.target, slotTargetSet, isLiveBase)));
  const hit1 = !!(l1 && l1.enabled && (fxIdx < 0 || _pmFixtureMatchesTarget(fxIdx, f, l1.target, slotTargetSet, isLiveBase)));
  if (!hit0 && !hit1) return out;

  let a1 = 0, r1 = 0, g1 = 0, b1 = 0;
  if (hit0) {
    const p0 = getPixelMapLayerPeriodSec(l0);
    const tCyc0 = relTimeSec / p0;
    _evalPixelLayerSample(u, v, tCyc0, l0, _pmSampleScratch);
    const rawInt0 = Number(l0.intensity ?? 100);
    const int0 = Number.isFinite(rawInt0) ? clamp(rawInt0, 0, 100) : 100;
    a1 = clamp(_pmSampleScratch.intensity * (int0 * 0.01), 0, 1);
    _pmResolveLayerColorToBuf(l0, _pmSampleScratch.colorT, tCyc0, isLiveBase, _pmLay1Rgb);
    r1 = _pmLay1Rgb[0]; g1 = _pmLay1Rgb[1]; b1 = _pmLay1Rgb[2];
  }

  let a2 = 0, r2 = 0, g2 = 0, b2 = 0;
  if (hit1) {
    const p1 = getPixelMapLayerPeriodSec(l1);
    const tCyc1 = relTimeSec / p1;
    _evalPixelLayerSample(u, v, tCyc1, l1, _pmSampleScratch);
    const rawInt1 = Number(l1.intensity ?? 100);
    const int1 = Number.isFinite(rawInt1) ? clamp(rawInt1, 0, 100) : 100;
    a2 = clamp(_pmSampleScratch.intensity * (int1 * 0.01), 0, 1);
    _pmResolveLayerColorToBuf(l1, _pmSampleScratch.colorT, tCyc1, isLiveBase, _pmLay2Rgb);
    r2 = _pmLay2Rgb[0]; g2 = _pmLay2Rgb[1]; b2 = _pmLay2Rgb[2];
  }

  let accA = 0, accR = 0, accG = 0, accB = 0;
  if (hit0 && !hit1) {
    accA = a1; accR = r1; accG = g1; accB = b1;
  } else if (!hit0 && hit1) {
    accA = a2; accR = r2; accG = g2; accB = b2;
  } else {
    const blend = pmCfg.blendMode || "add";
    if (blend === "mask") {
      // Multiply Mask: Layer 2 spatial alpha gates Layer 1 & gently tints color
      accA = clamp(a1 * a2, 0, 1);
      accR = Math.round(r1 * (0.35 + 0.65 * (r2 / 255)));
      accG = Math.round(g1 * (0.35 + 0.65 * (g2 / 255)));
      accB = Math.round(b1 * (0.35 + 0.65 * (b2 / 255)));
    } else if (blend === "over") {
      // LTP Alpha Over: Layer 2 covers Layer 1 proportionally to a2
      accA = clamp(a1 * (1 - a2) + a2, 0, 1);
      const denom = accA > 0.004 ? accA : 1;
      const w1 = a1 * (1 - a2);
      accR = Math.round(clamp((r1 * w1 + r2 * a2) / denom, 0, 255));
      accG = Math.round(clamp((g1 * w1 + g2 * a2) / denom, 0, 255));
      accB = Math.round(clamp((b1 * w1 + b2 * a2) / denom, 0, 255));
    } else {
      // Optical Additive / Screen: bright, punchy stage light mixing
      accA = clamp(a1 + a2 - a1 * a2, 0, 1);
      const pR = Math.min(255, r1 * a1 + r2 * a2);
      const pG = Math.min(255, g1 * a1 + g2 * a2);
      const pB = Math.min(255, b1 * a1 + b2 * a2);
      if (accA > 0.004) {
        accR = Math.round(clamp(pR / accA, 0, 255));
        accG = Math.round(clamp(pG / accA, 0, 255));
        accB = Math.round(clamp(pB / accA, 0, 255));
      } else {
        accR = r1; accG = g1; accB = b1;
      }
    }
  }

  out.valid = true;
  out.alpha = Number.isFinite(accA) ? clamp(accA, 0, 1) : 0;
  out.r = Number.isFinite(accR) ? clamp(accR, 0, 255) : 0;
  out.g = Number.isFinite(accG) ? clamp(accG, 0, 255) : 0;
  out.b = Number.isFinite(accB) ? clamp(accB, 0, 255) : 0;
  return out;
}

function evalPixelMapForFixture(i, f, relTimeSec, pmCfg, slotTargetSet = null, isLiveBase = false, out = _pmEvalOut) {
  const cnt = ensurePixelMapUvLut(isLiveBase);
  if (i < 0 || i >= cnt || !f || !pmCfg) {
    out.valid = false;
    out.alpha = 0;
    return out;
  }
  const useLiveBlind = !!(
    isLiveBase &&
    typeof faderBlind !== "undefined" && faderBlind &&
    typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx)
  );
  const u = useLiveBlind ? _pxMapU_Live[i] : _pxMapU[i];
  const v = useLiveBlind ? _pxMapV_Live[i] : _pxMapV[i];
  return evalPixelMapAtUV(u, v, relTimeSec, pmCfg, i, f, slotTargetSet, isLiveBase, out);
}

/* ============================================================================
   3. LAYER APPLICATION TO DMX PIPELINE (HARDWARE SAFETY + 0-ALLOCATION)
   ============================================================================ */
function applyPixelMapToOutput(
  i, f, prof, out, dimMul, relTimeSec, pmCfg,
  ampC, ampD,
  slotTargetSet = null, isTemp = false, mechSnap = true, isHtp = false, isLiveBase = false
) {
  if (!pmCfg || !f) return dimMul;
  if (prof && prof.isRawDirect) return dimMul;
  if (f.type === "beam" && pmCfg.beamMode === "skip") return dimMul;

  const cAmp = clamp(ampC, 0, 1);
  const dAmp = clamp(ampD, 0, 1);
  if (cAmp <= 0.002 && dAmp <= 0.002) return dimMul;

  const ev = evalPixelMapForFixture(i, f, relTimeSec, pmCfg, slotTargetSet, isLiveBase, _pmEvalOut);
  if (!ev.valid) return dimMul;

  const isDischargeBeam = !!(f.type === "beam" && prof && prof.lockDim255 === true);

  // 1. DIMMER (Ballast-safe threshold for discharge beams, smooth proportional for LED Par/Strobe/LED Beam)
  if (dAmp > 0.002) {
    const curEffDim = out.dim * dimMul;
    const baseCeil = curEffDim >= 5 ? curEffDim : 255;
    let targetDim;
    if (isDischargeBeam) {
      // Ballast-safe gate: prevents wild chatter around DMX 15 during soft tails, Soft Fade Envelope, low FX Size, or Temp Fader
      const gateOn = (ev.alpha >= 0.32) && (dAmp >= 0.25);
      targetDim = gateOn ? 255 : 0;
    } else {
      targetDim = baseCeil * ev.alpha;
    }

    if (isHtp) {
      const htpCand = isDischargeBeam ? (targetDim > 0 && dAmp >= 0.25 ? 255 : 0) : (targetDim * dAmp);
      if (htpCand > curEffDim) {
        out.dim = htpCand;
        dimMul = 1;
      }
    } else if (curEffDim < 5) {
      out.dim = isDischargeBeam ? targetDim : (curEffDim + (targetDim - curEffDim) * dAmp);
      dimMul = 1;
    } else {
      if (isDischargeBeam) {
        out.dim = dAmp >= 0.5 ? targetDim : curEffDim;
        dimMul = 1;
      } else {
        out.dim = curEffDim + (targetDim - curEffDim) * dAmp;
        dimMul = 1;
      }
    }
  }

  // 2. COLOR (Smart mechanical color wheel protection for Beam; Hardware macro=0 lock for LED Strobe/Bar)
  if (cAmp > 0.002) {
    if (f.type === "beam") {
      if (pmCfg.beamMode !== "dim_only") {
        const useWheel = !(prof && prof.useColorWheel === false);
        if (useWheel) {
          // Mechanical wheel protection: only spin wheel when lit (>=0.28) and quantize RGB to 4-bit buckets
          // so continuous rainbow/plasma gradients don't chatter stepper motors!
          if (ev.alpha >= 0.28 && ((!isTemp && cAmp >= 0.12) || (isTemp && mechSnap && cAmp >= 0.12))) {
            const qr = ev.r & 0xF0;
            const qg = ev.g & 0xF0;
            const qb = ev.b & 0xF0;
            if (typeof rgbToBeamColDmxSmart === "function") {
              out.col = rgbToBeamColDmxSmart(qr, qg, qb, prof);
            } else if (typeof rgbToNearestBeamWheelDmx === "function") {
              out.col = rgbToNearestBeamWheelDmx(qr, qg, qb, prof);
            }
          }
        } else if (cAmp >= 0.08 && ev.alpha >= 0.05) {
          if (typeof rgbToBeamColDmxSmart === "function") {
            out.col = rgbToBeamColDmxSmart(ev.r, ev.g, ev.b, prof);
          }
        }
      }
    } else if (f.type === "strobe") {
      // Hardware safety: ALWAYS keep macro = 0 on LED Strobe/Bar so factory auto-programs never trigger
      out.macro = 0;
      out.r = out.r + (ev.r - out.r) * cAmp;
      out.g = out.g + (ev.g - out.g) * cAmp;
      out.b = out.b + (ev.b - out.b) * cAmp;
      out.w = 0;
    } else {
      // LED Par RGBW
      out.r = out.r + (ev.r - out.r) * cAmp;
      out.g = out.g + (ev.g - out.g) * cAmp;
      out.b = out.b + (ev.b - out.b) * cAmp;
      const wTarget = typeof computeRecipeWhiteChannel === "function" ? computeRecipeWhiteChannel(ev.r, ev.g, ev.b) : 0;
      out.w = out.w + (wTarget - out.w) * cAmp;
    }
  } else if (f.type === "strobe") {
    out.macro = 0;
  }

  if (typeof _fxLayerMeta !== "undefined" && _fxLayerMeta) {
    _fxLayerMeta.hit = true;
    _fxLayerMeta.refPeriod = getPixelMapEffectivePeriodSec(pmCfg);
  }
  return dimMul;
}

/* ============================================================================
   4. LIGHTWEIGHT 2D CANVAS LIVE PREVIEW BACKDROP (~24fps · 0-ALLOCATION)
   ============================================================================ */
const _PM_PREV_W = 36;
const _PM_PREV_H = 20;
let _pmPreviewCvs = null;
let _pmPreviewCtx = null;
let _pmPreviewImg = null;
let _pmPreviewData = null;
let _pmLastBackdropMs = 0;
let _pmLastBackdropIsLive = false;
const _pmPreviewSampleOut = { valid: false, alpha: 0, r: 0, g: 0, b: 0 };

function _ensurePixelMapPreviewBuffers() {
  if (_pmPreviewData) return true;
  if (typeof document === "undefined") return false;
  try {
    _pmPreviewCvs = document.createElement("canvas");
    _pmPreviewCvs.width = _PM_PREV_W;
    _pmPreviewCvs.height = _PM_PREV_H;
    _pmPreviewCtx = _pmPreviewCvs.getContext("2d");
    if (!_pmPreviewCtx) return false;
    _pmPreviewImg = _pmPreviewCtx.createImageData(_PM_PREV_W, _PM_PREV_H);
    _pmPreviewData = _pmPreviewImg.data;
    return true;
  } catch (_) {
    return false;
  }
}

function drawPixelMapBackdrop2D(ctx, w, h, fxTime, nowMs = 0, isLiveBase = false) {
  if (!ctx || w <= 20 || h <= 40) return;
  if (!_ensurePixelMapPreviewBuffers()) return;

  const pmCfg = (isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBasePixelMap !== "undefined" && blindBasePixelMap)
    ? blindBasePixelMap
    : ((typeof state !== "undefined" && state && state.pixelMap) ? state.pixelMap : makeDefaultPixelMap());
  const isRun = isLiveBase
    ? (typeof blindBasePixelMapRunning !== "undefined" ? !!blindBasePixelMapRunning : false)
    : (typeof pixelMapRunning !== "undefined" && !!pixelMapRunning);

  const tNow = nowMs || (typeof performance !== "undefined" ? performance.now() : 0);
  const drawH = Math.max(40, h - 34);

  // Re-evaluate pixel grid at most ~24fps (42ms) to keep Android WebView ice-cold
  if (_pmLastBackdropMs === 0 || _pmLastBackdropIsLive !== !!isLiveBase || (tNow - _pmLastBackdropMs) >= 42) {
    _pmLastBackdropMs = tNow;
    _pmLastBackdropIsLive = !!isLiveBase;
    const orig = isLiveBase
      ? (typeof blindBasePixelMapOrigin === "number" ? blindBasePixelMapOrigin : 0)
      : ((typeof fxKindOriginSec !== "undefined" && fxKindOriginSec && Number.isFinite(fxKindOriginSec.pixelMap))
          ? fxKindOriginSec.pixelMap
          : 0);
    const relT = typeof getFxRelativeTimeSec === "function" ? getFxRelativeTimeSec(fxTime, orig) : fxTime;
    const data = _pmPreviewData;
    const alphaBoost = isRun ? 0.82 : 0.42;
    let pIdx = 0;
    for (let py = 0; py < _PM_PREV_H; py++) {
      const v = (py + 0.5) / _PM_PREV_H;
      for (let px = 0; px < _PM_PREV_W; px++) {
        const u = (px + 0.5) / _PM_PREV_W;
        evalPixelMapAtUV(u, v, relT, pmCfg, -1, null, null, isLiveBase, _pmPreviewSampleOut);
        const a = _pmPreviewSampleOut.valid ? (_pmPreviewSampleOut.alpha * alphaBoost) : 0;
        data[pIdx]     = _pmPreviewSampleOut.r;
        data[pIdx + 1] = _pmPreviewSampleOut.g;
        data[pIdx + 2] = _pmPreviewSampleOut.b;
        data[pIdx + 3] = Math.round(clamp(a, 0, 1) * 255);
        pIdx += 4;
      }
    }
    _pmPreviewCtx.putImageData(_pmPreviewImg, 0, 0);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(_pmPreviewCvs, 0, 0, _PM_PREV_W, _PM_PREV_H, 0, 0, w, drawH);

  // Subtle interactive aim reticle for active editing layer (fallback to enabled layer if active tab is disabled)
  const prefLay = pmCfg.layers && pmCfg.layers[_pmActiveLayerIdx === 1 ? 1 : 0];
  const lay = (prefLay && prefLay.enabled)
    ? prefLay
    : ((pmCfg.layers && pmCfg.layers[0] && pmCfg.layers[0].enabled) ? pmCfg.layers[0] : (pmCfg.layers && pmCfg.layers[1]));
  if (lay && lay.enabled) {
    if (lay.gen === "ripple" || lay.gen === "radar" || lay.gen === "spiral") {
      const rx = clamp((lay.cx ?? 50) * 0.01, 0.02, 0.98) * w;
      const ry = clamp((lay.cy ?? 50) * 0.01, 0.04, 0.96) * drawH;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, _PM_TWO_PI);
      ctx.moveTo(rx - 11, ry); ctx.lineTo(rx + 11, ry);
      ctx.moveTo(rx, ry - 11); ctx.lineTo(rx, ry + 11);
      ctx.stroke();
    } else if (lay.gen === "sweep") {
      const rad = (lay.angle || 0) * (Math.PI / 180);
      const mx = w * 0.5, my = drawH * 0.5;
      const len = Math.min(w, drawH) * 0.22;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(mx - Math.cos(rad) * len, my - Math.sin(rad) * len);
      ctx.lineTo(mx + Math.cos(rad) * len, my + Math.sin(rad) * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

// Handles touch/drag directly on the 2D canvas when in Pixel FX mode (aims cx/cy or angle!)
function handleLayout2dPixelTouch(localX, localY, cssW, cssH, isStart = false) {
  if (typeof liveLocked !== "undefined" && liveLocked) {
    if (isStart && typeof guardLiveLocked === "function") guardLiveLocked("Edit Arah/Pusat Pixel Map");
    return false;
  }
  if (typeof faderBlind !== "undefined" && faderBlind && typeof faderBlindView !== "undefined" && faderBlindView === "live") {
    if (isStart && typeof showToast === "function") showToast("👁 Sedang melihat Panggung Live — pindah ke 🕶 Lihat Blind untuk mengedit Pixel Map.", "info");
    return false;
  }
  if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
  const prefLay = state.pixelMap.layers && state.pixelMap.layers[_pmActiveLayerIdx === 1 ? 1 : 0];
  const lay = (prefLay && prefLay.enabled)
    ? prefLay
    : ((state.pixelMap.layers && state.pixelMap.layers[0] && state.pixelMap.layers[0].enabled) ? state.pixelMap.layers[0] : (state.pixelMap.layers && state.pixelMap.layers[1]));
  if (!lay) return;
  const drawH = Math.max(40, cssH - 34);
  const u = clamp(localX / Math.max(1, cssW), 0.02, 0.98);
  const v = clamp(localY / drawH, 0.02, 0.98);
  if (isStart) _recordPixelMapUndoPoint();

  if (lay.gen === "sweep" || lay.gen === "matrix" || lay.gen === "plasma") {
    const deg = Math.round(((Math.atan2(v - 0.5, u - 0.5) * 180 / Math.PI) + 360) % 360);
    lay.angle = deg;
  } else {
    lay.cx = Math.round(u * 100);
    lay.cy = Math.round(v * 100);
  }
  _syncActiveCustomPixelMapInPlace();
  _pmLastBackdropMs = 0;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncPixelMapLayerControlsUI();
}

/* ============================================================================
   5. PRESET MANAGEMENT, SAVE TO CUE & RIG RECONCILIATION
   ============================================================================ */
let _pmActiveLayerIdx = 0;
const _pmSliderRefs = {};

function getAllPixelMapPresets() {
  const custom = (typeof state !== "undefined" && state && Array.isArray(state.customPixelMaps)) ? state.customPixelMaps : [];
  return PIXELMAP_BUILTIN_PRESETS.concat(custom);
}

function findPixelMapPresetById(id) {
  if (!id) return null;
  for (let i = 0; i < PIXELMAP_BUILTIN_PRESETS.length; i++) {
    if (PIXELMAP_BUILTIN_PRESETS[i].id === id) return PIXELMAP_BUILTIN_PRESETS[i];
  }
  const custom = (typeof state !== "undefined" && state && Array.isArray(state.customPixelMaps)) ? state.customPixelMaps : [];
  for (let i = 0; i < custom.length; i++) {
    if (custom[i] && custom[i].id === id) return custom[i];
  }
  return null;
}

function _recordPixelMapUndoPoint() {
  if (typeof faderBlind !== "undefined" && faderBlind && typeof pushBlindUndo === "function") {
    pushBlindUndo();
  } else if (typeof pushUndo === "function") {
    pushUndo();
  }
}

function _syncActiveCustomPixelMapInPlace() {
  if (!state.pixelMap || state.pixelMap.builtin || !Array.isArray(state.customPixelMaps)) return;
  const idx = state.customPixelMaps.findIndex((x) => x && x.id === state.pixelMap.id);
  if (idx >= 0) state.customPixelMaps[idx] = clonePixelMapObj(state.pixelMap);
}

function loadPixelMapPresetById(presetId, autoToggleIfSame = false) {
  const preset = findPixelMapPresetById(presetId);
  if (!preset) {
    if (typeof showToast === "function") showToast("Preset Pixel Map tidak ditemukan.", "warn");
    return false;
  }
  const isSame = !!(state.pixelMap && state.pixelMap.id === preset.id);
  const isRunNow = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
  if (autoToggleIfSame && isSame && isRunNow) {
    if (typeof requestFxStop === "function") requestFxStop("pixelMap", false);
    if (typeof syncPixelMapUI === "function") syncPixelMapUI();
    return true;
  }
  _recordPixelMapUndoPoint();
  state.pixelMap = sanitizePixelMapObj(clonePixelMapObj(preset));
  _pmActiveLayerIdx = 0;
  _pmLastBackdropMs = 0;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (autoToggleIfSame && typeof requestFxStart === "function") {
    requestFxStart("pixelMap", false);
  }
  syncPixelMapUI();
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof drawLayout2D === "function") {
    drawLayout2D(activeNowSec, performance.now(), true);
  }
  if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
  return true;
}

function cyclePixelMapPreset(delta = 1) {
  const all = getAllPixelMapPresets();
  if (!all.length) return;
  const curId = state.pixelMap ? state.pixelMap.id : "";
  const idx = all.findIndex((p) => p && p.id === curId);
  const nextIdx = (idx < 0 ? 0 : (idx + delta + all.length) % all.length);
  loadPixelMapPresetById(all[nextIdx].id, false);
}

function saveCurrentPixelMapToCustom() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Simpan Preset Pixel Map")) return null;
  if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
  if (!Array.isArray(state.customPixelMaps)) state.customPixelMaps = [];

  const cur = sanitizePixelMapObj(clonePixelMapObj(state.pixelMap));
  if (cur.builtin) {
    const rawName = (typeof prompt === "function") ? prompt("Nama Preset Pixel Map kustom:", cur.name.replace(/^[^\w]+/, "").trim() + " Custom") : null;
    if (rawName === null) return null;
    cur.id = "pm_cust_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    cur.name = (String(rawName).trim() || "Pixel Custom").slice(0, 36);
    cur.builtin = false;
    _recordPixelMapUndoPoint();
    state.customPixelMaps.unshift(clonePixelMapObj(cur));
    if (state.customPixelMaps.length > 32) state.customPixelMaps.length = 32;
    state.pixelMap = cur;
  } else {
    _recordPixelMapUndoPoint();
    const idx = state.customPixelMaps.findIndex((x) => x && x.id === cur.id);
    if (idx >= 0) state.customPixelMaps[idx] = clonePixelMapObj(cur);
    else state.customPixelMaps.unshift(clonePixelMapObj(cur));
    state.pixelMap = cur;
  }
  syncPixelMapUI();
  if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`💾 Preset Pixel "${cur.name}" disimpan!`, "ok");
  return cur;
}

function deleteCustomPixelMapById(presetId) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Preset Pixel Map")) return false;
  if (!Array.isArray(state.customPixelMaps)) return false;
  const idx = state.customPixelMaps.findIndex((x) => x && x.id === presetId);
  if (idx < 0) return false;
  _recordPixelMapUndoPoint();
  const removed = state.customPixelMaps.splice(idx, 1)[0];
  if (state.pixelMap && state.pixelMap.id === presetId) {
    state.pixelMap = makeDefaultPixelMap();
  }
  syncPixelMapUI();
  if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
  if (typeof showToast === "function") showToast(`🗑 Preset "${removed.name}" dihapus.`, "info");
  return true;
}

function saveCurrentPixelMapAsCue(pressMode = "toggle") {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Simpan Pixel Map ke Cue")) return null;
  const bk = typeof getActiveCueBank === "function" ? getActiveCueBank() : null;
  if (!bk) return null;
  if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
  const pm = sanitizePixelMapObj(clonePixelMapObj(state.pixelMap));

  // Derive Cue target from active layers & rewrite layer target "selected" -> "all"
  // so the saved Cue stays locked to its baked `sel:...` target even after user changes selection!
  const l0 = pm.layers[0];
  const l1 = pm.layers[1];
  const hasSelTarget = !!((l0 && l0.enabled && l0.target === "selected") || (l1 && l1.enabled && l1.target === "selected"));
  let cueTarget = "all";
  if (l0 && l0.enabled && !(l1 && l1.enabled)) {
    const t0 = l0.target || "all";
    if (t0 === "selected" && typeof sel !== "undefined" && sel.size) {
      cueTarget = "sel:" + Array.from(sel).sort((a, b) => a - b).join(",");
    } else if (["all", "beam", "par", "strobe", "par_strobe"].includes(t0) || t0.startsWith("grp:")) {
      cueTarget = t0;
    }
  } else if (hasSelTarget && typeof sel !== "undefined" && sel.size) {
    cueTarget = "sel:" + Array.from(sel).sort((a, b) => a - b).join(",");
  } else if (pm.beamMode === "skip") {
    cueTarget = "par_strobe";
  }
  const savedPm = clonePixelMapObj(pm);
  if (Array.isArray(savedPm.layers)) {
    for (let li = 0; li < savedPm.layers.length; li++) {
      if (savedPm.layers[li] && savedPm.layers[li].target === "selected") {
        savedPm.layers[li].target = "all";
      }
    }
  }

  const baseSnap = typeof snapAll === "function" ? snapAll(false) : state.fx.map(makeFixtureState);
  const newBtn = {
    id: "cb_pm_" + Date.now() + "_" + Math.floor(Math.random() * 999),
    name: ("🎨 " + pm.name.replace(/^[^\w]+/, "").trim()).slice(0, 36) || "🎨 Pixel FX Cue",
    color: "cyan",
    target: cueTarget,
    pressMode: typeof normalizeCuePressMode === "function" ? normalizeCuePressMode(pressMode) : "toggle",
    priority: "ltp",
    offOnOverwrite: true,
    stomp: "",
    releaseMaskBits: typeof ATTR_BIT_ALL !== "undefined" ? ATTR_BIT_ALL : 31,
    haloColor: "cyan",
    iconKey: "",
    recipeCol: "",
    pixelMapPure: true,
    loop: true,
    trigger: "timer",
    beats: Math.round(clamp((l0 && l0.beats) || 4, 1, 8)),
    curve: "smooth",
    mib: false,
    snapAt: 0.5,
    timecodeSec: null,
    aiTag: "",
    mask: {
      pos: false,
      col: true,
      dim: true,
      gobo: false,
      fx: true
    },
    dynamicFx: {
      patActive: false, pp: null,
      parPatActive: false, ppPar: null,
      strobePatActive: false, ppStrobe: null,
      chaseActive: false, chase: null,
      phaserActive: false, phaser: null,
      pixelMapActive: true,
      pixelMap: savedPm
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
    showToast(`🍰 Pixel FX "${pm.name}" disimpan ke Tab Cue (siap Toggle / Temp Fader / Timed Flash / Pin Custom)!`, "ok");
  }
  return newBtn;
}

function reconcilePixelMapTargetsAfterRigChange() {
  markPixelMapUvDirty();
  if (state.pixelMap) state.pixelMap = sanitizePixelMapObj(state.pixelMap);
  if (Array.isArray(state.customPixelMaps)) {
    state.customPixelMaps = state.customPixelMaps.slice(0, 32).map((p) => sanitizePixelMapObj(p));
  }
  if (typeof pixelMapRunning !== "undefined" && pixelMapRunning) {
    const tg = resolvePixelMapTargetIndices(state.pixelMap, false);
    if (!tg.length && typeof requestFxStop === "function") {
      requestFxStop("pixelMap", true);
    }
  }
  syncPixelMapUI();
}

/* ============================================================================
   6. 2D LAYOUT MODE SWITCHER & ERGONOMIC 6-INCH UI CONTROLLER
   ============================================================================ */
function setLayout2dSubMode(mode, open2dIfClosed = false) {
  const next = mode === "pixel" ? "pixel" : "order";
  if (typeof cancelLayout2dGesture === "function") cancelLayout2dGesture();
  if (typeof layout2dSubMode !== "undefined") layout2dSubMode = next;
  if (next === "pixel" && typeof layout2dMoveMode !== "undefined") layout2dMoveMode = false;
  if (open2dIfClosed && typeof layout2dActive !== "undefined" && !layout2dActive && typeof toggleLayout2dMode === "function") {
    toggleLayout2dMode(true);
  }
  _pmLastBackdropMs = 0;
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  syncPixelMapUI();
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof drawLayout2D === "function") {
    drawLayout2D(activeNowSec, performance.now(), true);
  }
}

function _setPmSliderTrack(key, val, minVal, maxVal, outText) {
  const ref = _pmSliderRefs[key];
  if (!ref) return;
  const ratio = clamp((val - minVal) / Math.max(0.0001, maxVal - minVal), 0, 1);
  if (typeof setHorizontalTrackVisual === "function" && ref.track) {
    setHorizontalTrackVisual(ref.track, Math.round(ratio * 1000), 1000);
  } else {
    if (ref.fill) ref.fill.style.width = `calc((100% - 20px) * ${ratio.toFixed(4)})`;
    if (ref.cap) ref.cap.style.left = `calc(10px + (100% - 20px) * ${ratio.toFixed(4)})`;
  }
  if (ref.out) ref.out.textContent = outText;
}

function _bindPmTouchSlider(key, trackId, outId, getRange, onChangeVal) {
  const track = $(trackId);
  const out = $(outId);
  if (!track) return;
  const fill = track.querySelector(".hfader-fill");
  const cap = track.querySelector(".hfader-cap");
  _pmSliderRefs[key] = { track, fill, cap, out };

  if (typeof bindHorizontalFaderTrack === "function") {
    let undoPushed = false;
    let blockedLock = false;
    bindHorizontalFaderTrack(
      track,
      1000,
      false,
      () => {
        undoPushed = false;
        blockedLock = !!(typeof guardLiveLocked === "function" && guardLiveLocked("Edit Parameter Pixel Map"));
      },
      (rawPos) => {
        if (blockedLock || (typeof liveLocked !== "undefined" && liveLocked)) return;
        if (!undoPushed) {
          undoPushed = true;
          _recordPixelMapUndoPoint();
        }
        const r = getRange();
        const norm = clamp(rawPos / 1000, 0, 1);
        let v = r.min + norm * (r.max - r.min);
        if (r.step > 0) v = Math.round(v / r.step) * r.step;
        v = clamp(Number(v.toFixed(3)), r.min, r.max);
        onChangeVal(v);
        if (typeof markDmxDirty === "function") markDmxDirty();
      },
      () => {
        if (!blockedLock && undoPushed && !(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") {
          persist();
        }
        undoPushed = false;
        blockedLock = false;
      },
      { noTapJump: true }
    );
    return;
  }

  // Fallback jika 12b-ui-fader.js belum termuat (headless/parsial)
  let activePtr = -1;
  let startX = 0, startY = 0, locked = false, undoDone = false;

  const applyFromClientX = (clientX) => {
    const rect = track.getBoundingClientRect();
    const usable = Math.max(10, rect.width - 20);
    if (rect.width <= 4) return;
    const norm = clamp((clientX - rect.left - 10) / usable, 0, 1);
    const r = getRange();
    let v = r.min + norm * (r.max - r.min);
    if (r.step > 0) v = Math.round(v / r.step) * r.step;
    v = clamp(Number(v.toFixed(3)), r.min, r.max);
    onChangeVal(v);
  };

  track.addEventListener("pointerdown", (e) => {
    if (activePtr !== -1) return;
    if (typeof customPickMode !== "undefined" && customPickMode) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Parameter Pixel Map")) return;
    activePtr = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    locked = (e.pointerType === "mouse");
    undoDone = false;
    if (locked) {
      e.preventDefault();
      track.classList.add("is-dragging");
      try { track.setPointerCapture(e.pointerId); } catch (_) {}
      _recordPixelMapUndoPoint();
      undoDone = true;
      applyFromClientX(e.clientX);
    }
  });
  track.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activePtr) return;
    if (!locked) {
      const dx = Math.abs(e.clientX - startX);
      const dy = Math.abs(e.clientY - startY);
      if (dy > 10 && dy > dx * 1.2) { activePtr = -1; return; }
      if (dx >= 6) {
        locked = true;
        track.classList.add("is-dragging");
        try { track.setPointerCapture(e.pointerId); } catch (_) {}
        if (!undoDone) { _recordPixelMapUndoPoint(); undoDone = true; }
      } else return;
    }
    e.preventDefault();
    applyFromClientX(e.clientX);
  });
  const endPtr = (e) => {
    if (e.pointerId !== activePtr) return;
    const wasLocked = locked;
    activePtr = -1;
    locked = false;
    track.classList.remove("is-dragging");
    if (wasLocked) {
      try { track.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
    }
  };
  track.addEventListener("pointerup", endPtr);
  track.addEventListener("pointercancel", endPtr);
  track.addEventListener("lostpointercapture", endPtr);
}

function syncPixelMapTargetSelectOptions() {
  const selEl = $("#pmLayerTargetSel");
  if (!selEl) return;
  const pm = state.pixelMap || makeDefaultPixelMap();
  const lay = pm.layers[_pmActiveLayerIdx === 1 ? 1 : 0] || pm.layers[0];
  const curTgt = lay ? lay.target : "all";
  let html = `<option value="all">Semua Lampu</option>` +
    `<option value="par_strobe">Par + Strobe</option>` +
    `<option value="par">Par LED Saja</option>` +
    `<option value="strobe">Strobe / Bar</option>` +
    `<option value="beam">Beam Saja</option>` +
    `<option value="selected">Lampu Dipilih</option>`;
  const grps = Array.isArray(state.customGroups) ? state.customGroups : [];
  for (let i = 0; i < grps.length; i++) {
    const g = grps[i];
    if (!g) continue;
    const nm = String(g.name || "Grup").replace(/[<>&"]/g, "");
    html += `<option value="grp:${g.id}">Grup: ${nm}</option>`;
  }
  if (selEl._lastHtml !== html) {
    selEl.innerHTML = html;
    selEl._lastHtml = html;
  }
  selEl.value = curTgt;
}

function renderPixelMapPresetGrid() {
  const grid = $("#pmPresetGrid");
  if (!grid) return;
  const all = getAllPixelMapPresets();
  const curId = state.pixelMap ? state.pixelMap.id : "";
  const isRun = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (!p) continue;
    const isSel = p.id === curId;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-xs ph-preset-chip" + (isSel ? " is-selected" : "") + (isSel && isRun ? " is-running" : "");
    b.setAttribute("data-pin-key", "pixelmap:" + p.id);
    b.setAttribute("data-pin-label", p.name);
    const l2On = !!(p.layers && p.layers[1] && p.layers[1].enabled);
    const tagTxt = l2On ? ("2L·" + (p.blendMode || "add").slice(0, 3).toUpperCase()) : "1L";
    const nmSpan = document.createElement("span");
    nmSpan.className = "truncate";
    nmSpan.textContent = p.name;
    const tagSpan = document.createElement("span");
    tagSpan.className = "ph-tag";
    tagSpan.textContent = tagTxt;
    b.append(nmSpan, tagSpan);
    b.onclick = () => loadPixelMapPresetById(p.id, true);
    frag.appendChild(b);
  }
  grid.appendChild(frag);
}

function syncPixelMapLayerControlsUI() {
  if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
  const pm = state.pixelMap;
  const lIdx = _pmActiveLayerIdx === 1 ? 1 : 0;
  const lay = pm.layers[lIdx] || pm.layers[0];
  if (!lay) return;

  // Layer tabs & L2 enable toggle
  const btnL1 = $("#btnPmTabL1");
  const btnL2 = $("#btnPmTabL2");
  const btnL2En = $("#btnPmL2Enable");
  if (btnL1) {
    btnL1.setAttribute("aria-pressed", String(lIdx === 0));
    btnL1.textContent = `Layer 1 ${pm.layers[0] && pm.layers[0].enabled ? "●" : "○"}`;
  }
  if (btnL2) {
    btnL2.setAttribute("aria-pressed", String(lIdx === 1));
    btnL2.textContent = `Layer 2 ${pm.layers[1] && pm.layers[1].enabled ? "●" : "○"}`;
  }
  if (btnL2En) {
    const l2On = !!(pm.layers[1] && pm.layers[1].enabled);
    btnL2En.setAttribute("aria-pressed", String(l2On));
    btnL2En.textContent = l2On ? "✓ Layer 2 Aktif" : "+ Aktifkan Layer 2";
  }

  // Blend mode & Beam mode pills
  $$("#pmBlendRow [data-pm-blend]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-pm-blend") === pm.blendMode));
  });
  $$("#pmBeamModeRow [data-pm-beam]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-pm-beam") === pm.beamMode));
  });

  // Generator chips
  $$("#pmGenGrid [data-pm-gen]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-pm-gen") === lay.gen));
  });

  // Color source chips + static pickers visibility
  $$("#pmColorModeRow [data-pm-cm]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-pm-cm") === lay.colorMode));
  });
  const staticRow = $("#pmStaticColorRow");
  if (staticRow) staticRow.classList.toggle("hidden", lay.colorMode !== "static");
  const inpA = $("#pmColA");
  const inpB = $("#pmColB");
  if (inpA && inpA.value !== lay.colA) inpA.value = lay.colA;
  if (inpB && inpB.value !== lay.colB) inpB.value = lay.colB;

  // Direction pills
  $$("#pmDirRow [data-pm-dir]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-pm-dir") === lay.dir));
  });

  syncPixelMapTargetSelectOptions();

  // Sliders
  const isBpm = !!(state && state.bpmSync);
  const spdLbl = $("#pmSpdLabel");
  if (spdLbl) spdLbl.textContent = isBpm ? "Beat" : "Durasi";
  if (isBpm) {
    _setPmSliderTrack("speed", lay.beats, 0.5, 16, `${lay.beats}B`);
  } else {
    _setPmSliderTrack("speed", lay.period, 0.4, 12, `${lay.period.toFixed(1)}s`);
  }
  _setPmSliderTrack("intensity", lay.intensity, 0, 100, `${lay.intensity}%`);
  _setPmSliderTrack("scale", lay.scale, 10, 100, `${lay.scale}%`);
  _setPmSliderTrack("soft", lay.soft, 0, 100, `${lay.soft}%`);
  _setPmSliderTrack("angle", lay.angle, 0, 360, `${lay.angle}°`);
  _setPmSliderTrack("cx", lay.cx, 0, 100, `${lay.cx}%`);
  _setPmSliderTrack("cy", lay.cy, 0, 100, `${lay.cy}%`);
  _setPmSliderTrack("arms", lay.arms, 1, 6, `${lay.arms}×`);

  // Show only geometry sliders relevant to selected generator (zero clutter!)
  const isRadial = (lay.gen === "ripple" || lay.gen === "radar" || lay.gen === "spiral");
  const usesAngle = (lay.gen === "sweep" || lay.gen === "radar" || lay.gen === "matrix" || lay.gen === "plasma");
  const usesArms = (lay.gen === "spiral" || lay.gen === "matrix" || lay.gen === "fireworks");
  const rowAng = $("#pmRowAngle");
  const rowCx = $("#pmRowCx");
  const rowCy = $("#pmRowCy");
  const rowArms = $("#pmRowArms");
  if (rowAng) rowAng.classList.toggle("hidden", !usesAngle);
  if (rowCx) rowCx.classList.toggle("hidden", !isRadial);
  if (rowCy) rowCy.classList.toggle("hidden", !isRadial);
  if (rowArms) rowArms.classList.toggle("hidden", !usesArms);
}

function syncPixelMapUI() {
  if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
  const pm = state.pixelMap;
  const isRun = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
  const isOne = !!(typeof fxOneShot !== "undefined" && fxOneShot && fxOneShot.pixelMap);

  const nmEl = $("#pmActiveName");
  if (nmEl) nmEl.textContent = pm.name || "Pixel FX";

  const dotEl = $("#fxDotPixelMap");
  if (dotEl) dotEl.classList.toggle("hidden", !isRun);

  const tgCount = resolvePixelMapTargetIndices(pm, false).length;
  const infoEl = $("#pmTargetInfo");
  if (infoEl) {
    const l2On = !!(pm.layers[1] && pm.layers[1].enabled);
    const bmTxt = pm.beamMode === "skip" ? " · Beam Skip" : (pm.beamMode === "dim_only" ? " · Beam Dim" : "");
    infoEl.textContent = `${isRun ? "AKTIF" : "Siap"} (${tgCount} unit · ${l2On ? "2 Layer " + pm.blendMode.toUpperCase() : "1 Layer"}${bmTxt})`;
  }

  const btnTog = $("#btnPmToggle");
  if (btnTog) {
    btnTog.setAttribute("aria-pressed", String(isRun));
    btnTog.textContent = isRun ? "■ Stop Pixel FX" : "▶ Jalankan Pixel FX";
  }
  const btn1x = $("#btnPmOneShot");
  if (btn1x) btn1x.setAttribute("aria-pressed", String(isOne));

  const btnDel = $("#btnPmDelete");
  if (btnDel) btnDel.classList.toggle("hidden", !!pm.builtin);

  // Sync compact 2D Bar controls for Pixel Mode
  const btnL2dPmPlay = $("#btnL2dPmPlay");
  if (btnL2dPmPlay) {
    btnL2dPmPlay.setAttribute("aria-pressed", String(isRun));
    btnL2dPmPlay.classList.toggle("is-toggle-cyan", isRun);
    btnL2dPmPlay.textContent = isRun ? "■ Stop" : "▶ Play";
  }
  const lblL2dPmName = $("#btnL2dPmPreset");
  if (lblL2dPmName) {
    lblL2dPmName.textContent = (pm.name || "Pixel FX").slice(0, 18) + " ▸";
  }

  renderPixelMapPresetGrid();
  syncPixelMapLayerControlsUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
}

function bindPixelMapUIEvents() {
  const on = (selStr, ev, fn) => {
    const el = $(selStr);
    if (el) el.addEventListener(ev, fn);
  };

  // Mode Switch inside #layout2dBar
  on("#btnL2dModeOrder", "click", () => setLayout2dSubMode("order"));
  on("#btnL2dModePixel", "click", () => setLayout2dSubMode("pixel"));

  // Quick Pixel Controls inside #layout2dBar
  on("#btnL2dPmPlay", "click", () => {
    const isRun = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
    if (isRun) requestFxStop("pixelMap", false);
    else requestFxStart("pixelMap", false);
    syncPixelMapUI();
    if (typeof drawLayout2D === "function") drawLayout2D(activeNowSec, performance.now(), true);
  });
  on("#btnL2dPmPreset", "click", () => cyclePixelMapPreset(1));
  on("#btnL2dPmCue", "click", () => saveCurrentPixelMapAsCue("toggle"));
  on("#btnL2dPmEdit", "click", () => {
    if (typeof switchTab === "function") switchTab("fx");
    const card = $("#pixelMapCardRoot");
    if (card) {
      if (typeof setCardCollapsed === "function") setCardCollapsed(card, false, false);
      try { card.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (_) {}
    }
  });

  // Card Header Buttons
  on("#btnPmToggle", "click", () => {
    const isRun = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
    if (isRun) requestFxStop("pixelMap", false);
    else requestFxStart("pixelMap", false);
    syncPixelMapUI();
  });
  on("#btnPmOneShot", "click", () => {
    requestFxStart("pixelMap", true);
    syncPixelMapUI();
  });
  on("#btnPmOpen2D", "click", () => setLayout2dSubMode("pixel", true));
  on("#btnPmToCue", "click", () => saveCurrentPixelMapAsCue("toggle"));
  on("#btnPmSave", "click", () => saveCurrentPixelMapToCustom());
  on("#btnPmDelete", "click", () => {
    if (state.pixelMap && !state.pixelMap.builtin) deleteCustomPixelMapById(state.pixelMap.id);
  });

  // Layer Switcher & Layer 2 Toggle
  on("#btnPmTabL1", "click", () => { _pmActiveLayerIdx = 0; syncPixelMapLayerControlsUI(); });
  on("#btnPmTabL2", "click", () => { _pmActiveLayerIdx = 1; syncPixelMapLayerControlsUI(); });
  on("#btnPmL2Enable", "click", () => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Layer 2 Pixel Map")) return;
    if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
    _recordPixelMapUndoPoint();
    const l2 = state.pixelMap.layers[1];
    l2.enabled = !l2.enabled;
    if (l2.enabled) _pmActiveLayerIdx = 1;
    _syncActiveCustomPixelMapInPlace();
    _pmLastBackdropMs = 0;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncPixelMapUI();
    if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
  });

  // Blend Mode & Beam Safety Mode
  $$("#pmBlendRow [data-pm-blend]").forEach((b) => {
    b.addEventListener("click", () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Blend Pixel Map")) return;
      if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
      _recordPixelMapUndoPoint();
      state.pixelMap.blendMode = b.getAttribute("data-pm-blend") || "add";
      _syncActiveCustomPixelMapInPlace();
      _pmLastBackdropMs = 0;
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncPixelMapUI();
      if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
    });
  });
  $$("#pmBeamModeRow [data-pm-beam]").forEach((b) => {
    b.addEventListener("click", () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Mode Beam Pixel Map")) return;
      if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
      _recordPixelMapUndoPoint();
      state.pixelMap.beamMode = b.getAttribute("data-pm-beam") || "dim_col";
      _syncActiveCustomPixelMapInPlace();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncPixelMapUI();
      if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
    });
  });

  // Layer Generator, Color Source, Direction, Target, Color Pickers
  const editActiveLayer = (mutFn, doUndo = true, doPersist = true) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Parameter Pixel Map")) {
      syncPixelMapLayerControlsUI();
      return false;
    }
    if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
    const lay = state.pixelMap.layers[_pmActiveLayerIdx === 1 ? 1 : 0];
    if (!lay) return false;
    if (doUndo) _recordPixelMapUndoPoint();
    mutFn(lay);
    _syncActiveCustomPixelMapInPlace();
    _pmLastBackdropMs = 0;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncPixelMapLayerControlsUI();
    if (doPersist && !(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
    return true;
  };

  $$("#pmGenGrid [data-pm-gen]").forEach((b) => {
    b.addEventListener("click", () => {
      const g = b.getAttribute("data-pm-gen");
      if (_PM_VALID_GENS.has(g)) editActiveLayer((l) => { l.gen = g; });
    });
  });
  $$("#pmColorModeRow [data-pm-cm]").forEach((b) => {
    b.addEventListener("click", () => {
      const cm = b.getAttribute("data-pm-cm");
      if (_PM_VALID_COLOR_MODES.has(cm)) editActiveLayer((l) => { l.colorMode = cm; });
    });
  });
  $$("#pmDirRow [data-pm-dir]").forEach((b) => {
    b.addEventListener("click", () => {
      const d = b.getAttribute("data-pm-dir");
      if (_PM_VALID_DIRS.has(d)) editActiveLayer((l) => { l.dir = d; });
    });
  });
  on("#pmLayerTargetSel", "change", (e) => {
    editActiveLayer((l) => { l.target = e.target.value || "all"; });
    syncPixelMapUI();
  });
  let _pmColUndoArmed = false;
  const armColUndo = () => { _pmColUndoArmed = true; };
  on("#pmColA", "pointerdown", armColUndo);
  on("#pmColB", "pointerdown", armColUndo);
  on("#pmColA", "input", (e) => {
    const doUndo = _pmColUndoArmed;
    _pmColUndoArmed = false;
    editActiveLayer((l) => { l.colA = e.target.value; }, doUndo, false);
  });
  on("#pmColA", "change", () => {
    _pmColUndoArmed = false;
    if (typeof liveLocked !== "undefined" && liveLocked) { syncPixelMapLayerControlsUI(); return; }
    if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
  });
  on("#pmColB", "input", (e) => {
    const doUndo = _pmColUndoArmed;
    _pmColUndoArmed = false;
    editActiveLayer((l) => { l.colB = e.target.value; }, doUndo, false);
  });
  on("#pmColB", "change", () => {
    _pmColUndoArmed = false;
    if (typeof liveLocked !== "undefined" && liveLocked) { syncPixelMapLayerControlsUI(); return; }
    if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
  });

  // Scroll-Safe Ergonomic Sliders
  _bindPmTouchSlider("speed", "#pmSpdTrack", "#pmSpdOut",
    () => (state && state.bpmSync ? { min: 0.5, max: 16, step: 0.5 } : { min: 0.4, max: 12, step: 0.2 }),
    (v) => editActiveLayer((l) => { if (state && state.bpmSync) l.beats = v; else l.period = v; }, false, false)
  );
  _bindPmTouchSlider("intensity", "#pmIntTrack", "#pmIntOut",
    () => ({ min: 0, max: 100, step: 1 }),
    (v) => editActiveLayer((l) => { l.intensity = Math.round(v); }, false, false)
  );
  _bindPmTouchSlider("scale", "#pmScaleTrack", "#pmScaleOut",
    () => ({ min: 10, max: 100, step: 1 }),
    (v) => editActiveLayer((l) => { l.scale = Math.round(v); }, false, false)
  );
  _bindPmTouchSlider("soft", "#pmSoftTrack", "#pmSoftOut",
    () => ({ min: 0, max: 100, step: 1 }),
    (v) => editActiveLayer((l) => { l.soft = Math.round(v); }, false, false)
  );
  _bindPmTouchSlider("angle", "#pmAngTrack", "#pmAngOut",
    () => ({ min: 0, max: 360, step: 5 }),
    (v) => editActiveLayer((l) => { l.angle = Math.round(v); }, false, false)
  );
  _bindPmTouchSlider("cx", "#pmCxTrack", "#pmCxOut",
    () => ({ min: 0, max: 100, step: 1 }),
    (v) => editActiveLayer((l) => { l.cx = Math.round(v); }, false, false)
  );
  _bindPmTouchSlider("cy", "#pmCyTrack", "#pmCyOut",
    () => ({ min: 0, max: 100, step: 1 }),
    (v) => editActiveLayer((l) => { l.cy = Math.round(v); }, false, false)
  );
  _bindPmTouchSlider("arms", "#pmArmsTrack", "#pmArmsOut",
    () => ({ min: 1, max: 6, step: 1 }),
    (v) => editActiveLayer((l) => { l.arms = Math.round(v); }, false, false)
  );
}

function initPixelMapUI() {
  if (!state.pixelMap) state.pixelMap = makeDefaultPixelMap();
  else state.pixelMap = sanitizePixelMapObj(state.pixelMap);
  markPixelMapUvDirty();
  bindPixelMapUIEvents();
  syncPixelMapUI();
}
