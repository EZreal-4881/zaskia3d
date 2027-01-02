"use strict";
/* ============================================================================
   Zaskia3D — 04-dmx-layers.js: DMX Channel Mapping, Conflict Detector, Table & 6-Layer Non-Destructive Stack
   ============================================================================ */

/* ============================================================================
   7. PER-TYPE DMX ENGINE (CALIBRATED SHUTTER + FULL 16CH + CONFLICT DETECTOR)
   ============================================================================ */
// GUARD: Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
function mapBeamDimmerDmx(rawDim, fxOrProf = null) {
  const v = clamp(Math.round(rawDim ?? 0), 0, 255);
  const prof = fxOrProf ? getFixtureProfile(fxOrProf) : getProfileById(null, "beam");
  if (prof && prof.lockDim255 === true) {
    return v >= 15 ? 255 : 0;
  }
  return v;
}

function getFixtureChannels(f, fxIdx, srcState, shutterOverrideMode = null) {
  const prof = getFixtureProfile(f);
  const offs = prof.offs;
  const st = srcState || f;
  const rows = [];

  if (prof && prof.isRawDirect) {
    const fp = clamp(Math.round(prof.footprint || 16), 1, 32);
    const arr = Array.isArray(st.rawCh) ? st.rawCh : (Array.isArray(f.rawCh) ? f.rawCh : []);
    const isBo = !!((blackout || (typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold"))) && shutterOverrideMode !== "static");
    for (let c = 1; c <= fp; c++) {
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k: "raw_" + c,
        ch: f.addr + c - 1,
        fn: "Raw Ch " + c,
        v: isBo ? 0 : clamp(Math.round(arr[c - 1] || 0), 0, 255)
      });
    }
    return rows;
  }

  const effDimStatic = Math.round(st.dim ?? f.dim ?? 0);
  const effShutterMode = (shutterOverrideMode === "static" && !(offs.dim > 0) && effDimStatic <= 0) ? "closed" : shutterOverrideMode;
  const effStrobeStatic = (shutterOverrideMode === "static" && effDimStatic <= 0) ? 0 : (st.strobe ?? 0);
  const dmxShutter = mapShutterDmx(f, effStrobeStatic, effShutterMode);
  const isBoLive = !!(shutterOverrideMode !== "static" && !st.isFlashingThis && (blackout || (typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold"))));
  const rgbScale = offs.dim > 0 ? 1 : clamp((st.dim ?? f.dim ?? 255) / 255, 0, 1);

  if (f.type === "beam") {
    const rawP = st.pan ?? f.pan;
    const rawT = st.tilt ?? f.tilt;
    let limPan = rawP, limTilt = rawT;
    if (!st._ptLimited) {
      const lim = applyPanTiltLimiter(f, rawP, rawT, fxIdx);
      limPan = lim.pan;
      limTilt = lim.tilt;
    }
    const pt = computePhysicalDmxPanTilt(f, limPan, limTilt);
    const rawPtSpeed = Math.round(st.ptSpeed ?? 0);
    const effPtSpeed = rawPtSpeed > 0 ? rawPtSpeed : Math.round(prof.ptSpeedDefault || 0);
    const mapVals = {
      pan: pt.panCoarse,
      panFine: pt.panFine,
      tilt: pt.tiltCoarse,
      tiltFine: pt.tiltFine,
      col: Math.round(st.col ?? f.col),
      dim: mapBeamDimmerDmx(st.dim ?? f.dim, prof),
      strobe: dmxShutter,
      gobo: Math.round(st.gobo ?? 0),
      prism: Math.round(st.prism ?? 0),
      prot: Math.round(st.prot ?? 0),
      prism2: Math.round(st.prism2 ?? 0),
      fx: Math.round(st.fx ?? 0),
      zoom: Math.round(st.zoom ?? 0),
      focus: Math.round(st.focus ?? 128),
      ptSpeed: effPtSpeed,
      reset: Math.round(st.reset ?? 0),
      lamp: Math.round(st.lamp ?? 0),
      ringDim: Math.round(st.ringDim ?? 0),
      ringCol: Math.round(st.ringCol ?? 0),
      ringFx: Math.round(st.ringFx ?? 0)
    };
    Object.keys(offs).forEach((k) => {
      const offVal = offs[k];
      if (!offVal || offVal <= 0) return;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k,
        ch: f.addr + offVal - 1,
        fn: CHANNEL_LABELS[k] || k,
        v: clamp(mapVals[k] ?? 0, 0, 255)
      });
    });
  } else if (f.type === "par") {
    const mapVals = {
      dim: Math.round(st.dim ?? f.dim),
      r: Math.round((st.r ?? f.r) * rgbScale),
      g: Math.round((st.g ?? f.g) * rgbScale),
      b: Math.round((st.b ?? f.b) * rgbScale),
      w: Math.round((st.w ?? f.w) * rgbScale),
      strobe: dmxShutter,
      macro: Math.round(st.macro ?? 0),
      speed: Math.round(st.speed ?? 0)
    };
    Object.keys(offs).forEach((k) => {
      const offVal = offs[k];
      if (!offVal || offVal <= 0) return;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k,
        ch: f.addr + offVal - 1,
        fn: CHANNEL_LABELS[k] || k,
        v: clamp(mapVals[k] ?? 0, 0, 255)
      });
    });
  } else {
    const mapVals = {
      dim: Math.round(st.dim ?? f.dim),
      strobe: dmxShutter,
      r: Math.round((st.r ?? f.r) * rgbScale),
      g: Math.round((st.g ?? f.g) * rgbScale),
      b: Math.round((st.b ?? f.b) * rgbScale),
      w: Math.round((st.w ?? 0) * rgbScale),
      macro: Math.round(st.macro ?? 0),
      speed: Math.round(st.speed ?? 0),
      aux1: Math.round(st.aux1 ?? 0)
    };
    Object.keys(offs).forEach((k) => {
      const offVal = offs[k];
      if (!offVal || offVal <= 0) return;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k,
        ch: f.addr + offVal - 1,
        fn: CHANNEL_LABELS[k] || k,
        v: clamp(mapVals[k] ?? 0, 0, 255)
      });
    });
  }

  if (prof && prof.customCh && typeof prof.customCh === "object") {
    const usedOffs = new Set(Object.values(offs || {}).map(Number).filter((v) => v > 0));
    const arr = Array.isArray(st.rawCh) ? st.rawCh : (Array.isArray(f.rawCh) ? f.rawCh : []);
    Object.entries(prof.customCh).forEach(([chKey, entry]) => {
      const chNum = Number(chKey);
      if (!Number.isInteger(chNum) || chNum < 1 || chNum > 32 || usedOffs.has(chNum)) return;
      const rawVal = clamp(Math.round(arr[chNum - 1] || 0), 0, 255);
      const outVal = (isBoLive && entry && entry.bo !== false) ? 0 : rawVal;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k: "cch_" + chNum,
        ch: f.addr + chNum - 1,
        fn: (entry && entry.name) || ("Ch " + chNum),
        v: outVal
      });
    });
  }

  return rows.sort((a, b) => a.ch - b.ch);
}

function getFixtureFootprint(typeOrFx) {
  const prof = getFixtureProfile(typeOrFx);
  const maxOff = Math.max(1, ...Object.values(prof.offs || {}).map((v) => Number(v) || 0));
  const maxCustom = Math.max(0, ...Object.keys(prof.customCh || {}).map((k) => Number(k) || 0));
  return Math.max(prof.footprint || 1, maxOff, maxCustom);
}

function analyzeDmxChannels(srcArr) {
  const entries = [];
  const chCount = new Map();
  let overflowCount = 0;
  let conflictCount = 0;

  state.fx.forEach((f, i) => {
    const st = srcArr ? srcArr[i] : f;
    if (!st) return;
    const rows = getFixtureChannels(f, i, st, "static");
    rows.forEach((r) => {
      entries.push(r);
      chCount.set(r.ch, (chCount.get(r.ch) || 0) + 1);
    });
  });

  entries.forEach((r) => {
    r.conflict = chCount.get(r.ch) > 1;
    r.overflow = r.ch > state.maxCh || r.ch < 1;
    if (r.conflict) conflictCount++;
    if (r.overflow) overflowCount++;
  });

  return { entries, conflictCount, overflowCount };
}

function formatDmxChShort(ch) {
  const c = Math.max(1, Math.round(Number(ch) || 1));
  if (state.maxCh <= 512 && c <= 512) return String(c);
  const u = Math.floor((c - 1) / 512) + 1;
  const loc = ((c - 1) % 512) + 1;
  return `U${u}:${loc}`;
}

function autoPatchDmx(mode = "block16") {
  if (guardLiveLocked("Auto-Patch DMX")) return;
  const isB = typeof faderBlind !== "undefined" && faderBlind;
  const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
  const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
  pushUndo(isB, safeFx, safeEx);
  if (mode === "bygroup") {
    // Pisah Grup Tipe: Beam mulai Ch 1, Par/Raw16 mulai Ch 129 (atau setelah Beam), Strobe mulai Ch 193 (atau setelah Par)
    let curBeam = 1;
    state.fx.forEach((f) => {
      if (f.type !== "beam") return;
      const fp = getFixtureFootprint(f);
      f.addr = clamp(curBeam, 1, state.maxCh);
      curBeam = f.addr + Math.max(16, Math.ceil(fp / 16) * 16);
    });
    let curPar = Math.max(129, Math.ceil((curBeam - 1) / 16) * 16 + 1);
    if (curPar > state.maxCh) curPar = curBeam;
    state.fx.forEach((f) => {
      if (f.type !== "par") return;
      const fp = getFixtureFootprint(f);
      f.addr = clamp(curPar, 1, state.maxCh);
      curPar = f.addr + Math.max(16, Math.ceil(fp / 16) * 16);
    });
    let curStr = Math.max(193, Math.ceil((curPar - 1) / 16) * 16 + 1);
    if (curStr > state.maxCh) curStr = curPar;
    state.fx.forEach((f) => {
      if (f.type !== "strobe") return;
      const fp = getFixtureFootprint(f);
      f.addr = clamp(curStr, 1, state.maxCh);
      curStr = f.addr + Math.max(16, Math.ceil(fp / 16) * 16);
    });
  } else {
    let cursor = 1;
    state.fx.forEach((f) => {
      const fp = getFixtureFootprint(f);
      f.addr = clamp(cursor, 1, state.maxCh);
      if (mode === "block32") {
        cursor = f.addr + Math.max(32, Math.ceil(fp / 32) * 32);
      } else if (mode === "block16") {
        cursor = f.addr + Math.max(16, Math.ceil(fp / 16) * 16);
      } else {
        cursor = f.addr + fp;
      }
    });
  }
  if (isB) {
    state.fx.forEach((f, idx) => {
      if (typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx[idx]) blindBaseFx[idx].addr = f.addr;
      if (typeof blindCueBaseline !== "undefined" && Array.isArray(blindCueBaseline) && blindCueBaseline[idx]) blindCueBaseline[idx].addr = f.addr;
    });
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncFadersAndRig();
  if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
  renderTestRawUI();
  renderDMX(true);
  if (typeof renderDmxPatchMap === "function") renderDmxPatchMap();
  if (typeof renderDipSwitchCalculator === "function") renderDipSwitchCalculator();
  persist(true);
  const msgMap = {
    block16: "Auto-Patch Blok 16 Ch selesai (1, 17, 33, 49...).",
    block32: "Auto-Patch Blok 32 Ch selesai (1, 33, 65... · cocok 20CH Lunar).",
    bygroup: "Auto-Patch Pisah Tipe selesai (Beam 1+ · Par 129+ · Strobe 193+).",
    tight:   "Auto-Patch Rapat selesai sesuai footprint masing-masing lampu."
  };
  showToast(msgMap[mode] || "Auto-Patch selesai.", "ok");
}

let _effFrameMs = -1;
let _effFrameFxTime = -1;
let _effFrameCache = [];
const _fxCrossBuf = [];
const _fxLayerMeta = { hit: false, refPeriod: 2 };
const _kindMaskScratch = { beam: true, par: true, strobe: true, chase: true, phaser: true, pixelMap: true };

// Fase 2 v14.0 + Fase 1 v15.0: Live Mixer Rack O(1) Precomputed Typed-Array LUT (Zero-Allocation 60fps!)
const _GM_MAX = (typeof MAX_FIXTURES === "number" && MAX_FIXTURES > 0) ? MAX_FIXTURES : 128;
const _gmScaleLut   = new Float32Array(_GM_MAX);
const _gmCapLut     = new Float32Array(_GM_MAX);
const _gmMuteLut    = new Uint8Array(_GM_MAX);
const _gmHueLut     = new Float32Array(_GM_MAX);
const _gmSatLut     = new Float32Array(_GM_MAX);
const _gmStrobeLut  = new Uint8Array(_GM_MAX);
const _gmBlinderLut = new Uint8Array(_GM_MAX);
const _gmRgbTmp     = new Int16Array(3);
const _LL_FALLBACK_BLUE = { r: 24, g: 70, b: 255, w: 0 };
let _gmLutDirty = true;
let _gmLutFxLen = -1;
let _gmLutAnyActive  = false;
let _gmLutAnyLimit   = false;
let _gmLutAnyMute    = false;
let _gmLutAnyColor   = false;
let _gmLutAnyStrobe  = false;
let _gmLutAnyBlinder = false;

function markGroupMasterLutDirty() {
  _gmLutDirty = true;
  _effFrameMs = -1;
  _effFrameFxTime = -1;
  if (typeof markDmxDirty === "function") markDmxDirty();
}

function _applyGmEntryToIdx(idx, entry, blinderOn) {
  if (entry && typeof entry === "object") {
    const rawPct = Number(entry.pct ?? 100);
    const pct = Number.isFinite(rawPct) ? clamp(rawPct, 0, 100) : 100;
    if (pct < 100) {
      _gmLutAnyActive = true;
      if (entry.mode === "limit") {
        const cap = 255 * (pct / 100);
        if (cap < _gmCapLut[idx]) _gmCapLut[idx] = cap;
        _gmLutAnyLimit = true;
      } else {
        _gmScaleLut[idx] *= (pct / 100);
      }
    }
    if (entry.mute) {
      _gmMuteLut[idx] = 1;
      _gmLutAnyMute = true;
      _gmLutAnyActive = true;
    }
    const rawHue = Number(entry.hue ?? 0);
    const hue = Number.isFinite(rawHue) ? clamp(rawHue, -180, 180) : 0;
    if (hue !== 0) {
      _gmHueLut[idx] += hue;
      _gmLutAnyColor = true;
    }
    const rawSat = Number(entry.sat ?? 100);
    const sat = Number.isFinite(rawSat) ? clamp(rawSat, 0, 100) : 100;
    if (sat < 100) {
      _gmSatLut[idx] *= (sat / 100);
      _gmLutAnyColor = true;
    }
    const rawStr = Number(entry.strobe ?? 0);
    const str = Number.isFinite(rawStr) ? clamp(Math.round(rawStr), 0, 255) : 0;
    if (str > 0) {
      if (str > _gmStrobeLut[idx]) _gmStrobeLut[idx] = str;
      _gmLutAnyStrobe = true;
    }
  }
  if (blinderOn) {
    _gmBlinderLut[idx] = 1;
    _gmLutAnyBlinder = true;
  }
}

function _ensureGroupMasterLut() {
  const fxList = (state && Array.isArray(state.fx)) ? state.fx : null;
  const n = fxList ? Math.min(fxList.length, _GM_MAX) : 0;
  if (!_gmLutDirty && _gmLutFxLen === n) return;
  _gmLutDirty = false;
  _gmLutFxLen = n;
  _gmLutAnyActive  = false;
  _gmLutAnyLimit   = false;
  _gmLutAnyMute    = false;
  _gmLutAnyColor   = false;
  _gmLutAnyStrobe  = false;
  _gmLutAnyBlinder = false;
  for (let idx = 0; idx < n; idx++) {
    _gmScaleLut[idx]   = 1.0;
    _gmCapLut[idx]     = 255.0;
    _gmMuteLut[idx]    = 0;
    _gmHueLut[idx]     = 0.0;
    _gmSatLut[idx]     = 1.0;
    _gmStrobeLut[idx]  = 0;
    _gmBlinderLut[idx] = 0;
  }
  const gms = (state && state.groupMasters && typeof state.groupMasters === "object") ? state.groupMasters : null;
  const gbl = (typeof groupBlinderActive === "object" && groupBlinderActive) ? groupBlinderActive : null;

  // 1. 3 Tipe Bawaan (beam / par / strobe)
  const bEnt = gms && gms.beam ? gms.beam : (groupSubDim ? { pct: groupSubDim.beam ?? 100, mode: "scale" } : null);
  const pEnt = gms && gms.par ? gms.par : (groupSubDim ? { pct: groupSubDim.par ?? 100, mode: "scale" } : null);
  const sEnt = gms && gms.strobe ? gms.strobe : (groupSubDim ? { pct: groupSubDim.strobe ?? 100, mode: "scale" } : null);
  const bBl = !!(gbl && gbl.beam);
  const pBl = !!(gbl && gbl.par);
  const sBl = !!(gbl && gbl.strobe);

  for (let idx = 0; idx < n; idx++) {
    const f = fxList[idx];
    if (!f) continue;
    if (f.type === "beam") _applyGmEntryToIdx(idx, bEnt, bBl);
    else if (f.type === "par") _applyGmEntryToIdx(idx, pEnt, pBl);
    else if (f.type === "strobe") _applyGmEntryToIdx(idx, sEnt, sBl);
  }

  // 2. Seluruh Custom Groups (state.customGroups)
  const grps = (state && Array.isArray(state.customGroups)) ? state.customGroups : null;
  if (grps && grps.length) {
    for (let g = 0; g < grps.length; g++) {
      const grp = grps[g];
      if (!grp || !grp.id || !Array.isArray(grp.indices)) continue;
      const gKey = "grp:" + grp.id;
      const entry = gms ? gms[gKey] : null;
      const blOn = !!(gbl && gbl[gKey]);
      if (!entry && !blOn) continue;
      const idxs = grp.indices;
      for (let k = 0; k < idxs.length; k++) {
        const fi = idxs[k];
        if (fi >= 0 && fi < n) _applyGmEntryToIdx(fi, entry, blOn);
      }
    }
  }
}

function _applyHueSatToRgbScratch(rIn, gIn, bIn, hueDeg, satFac) {
  const r = clamp(rIn, 0, 255) / 255;
  const g = clamp(gIn, 0, 255) / 255;
  const b = clamp(bIn, 0, 255) / 255;
  const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
  const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
  const d = maxC - minC;
  const v = maxC;
  if (v <= 0.001) {
    _gmRgbTmp[0] = 0; _gmRgbTmp[1] = 0; _gmRgbTmp[2] = 0;
    return;
  }
  const s = maxC > 0 ? (d / maxC) : 0;
  let h = 0;
  if (d > 1e-6) {
    if (maxC === r) h = 60 * (((g - b) / d) % 6);
    else if (maxC === g) h = 60 * (((b - r) / d) + 2);
    else h = 60 * (((r - g) / d) + 4);
    if (h < 0) h += 360;
  }
  let h2 = (h + hueDeg) % 360;
  if (h2 < 0) h2 += 360;
  const s2 = clamp(s * satFac, 0, 1);
  if (s2 <= 0.001) {
    const wv = Math.round(v * 255);
    _gmRgbTmp[0] = wv; _gmRgbTmp[1] = wv; _gmRgbTmp[2] = wv;
    return;
  }
  const c = v * s2;
  const hh = h2 / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const m = v - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hh < 1)      { r1 = c; g1 = x; }
  else if (hh < 2) { r1 = x; g1 = c; }
  else if (hh < 3) { g1 = c; b1 = x; }
  else if (hh < 4) { g1 = x; b1 = c; }
  else if (hh < 5) { r1 = x; b1 = c; }
  else             { r1 = c; b1 = x; }
  _gmRgbTmp[0] = Math.round(clamp((r1 + m) * 255, 0, 255));
  _gmRgbTmp[1] = Math.round(clamp((g1 + m) * 255, 0, 255));
  _gmRgbTmp[2] = Math.round(clamp((b1 + m) * 255, 0, 255));
}

function getFixtureGroupMasterScale(i) {
  _ensureGroupMasterLut();
  return (_gmLutAnyActive && i >= 0 && i < _gmLutFxLen) ? _gmScaleLut[i] : 1.0;
}

function getFixtureGroupMasterCap(i) {
  _ensureGroupMasterLut();
  return (_gmLutAnyLimit && i >= 0 && i < _gmLutFxLen) ? _gmCapLut[i] : 255.0;
}

function getFixtureGroupMasterMute(i) {
  _ensureGroupMasterLut();
  return !!(_gmLutAnyMute && i >= 0 && i < _gmLutFxLen && _gmMuteLut[i]);
}

function getFixtureGroupMasterHue(i) {
  _ensureGroupMasterLut();
  return (_gmLutAnyColor && i >= 0 && i < _gmLutFxLen) ? _gmHueLut[i] : 0.0;
}

function getFixtureGroupMasterSat(i) {
  _ensureGroupMasterLut();
  return (_gmLutAnyColor && i >= 0 && i < _gmLutFxLen) ? _gmSatLut[i] : 1.0;
}

function getFixtureGroupMasterStrobe(i) {
  _ensureGroupMasterLut();
  return (_gmLutAnyStrobe && i >= 0 && i < _gmLutFxLen) ? _gmStrobeLut[i] : 0;
}

function getFixtureGroupMasterBlinder(i) {
  _ensureGroupMasterLut();
  return !!(_gmLutAnyBlinder && i >= 0 && i < _gmLutFxLen && _gmBlinderLut[i]);
}

function resetFxCrossSmoother(fxIdx = -1) {
  if (fxIdx >= 0) {
    if (_fxCrossBuf[fxIdx]) {
      _fxCrossBuf[fxIdx].active = false;
      _fxCrossBuf[fxIdx].lastFrameMs = -1;
    }
    return;
  }
  for (let k = 0; k < _fxCrossBuf.length; k++) {
    if (_fxCrossBuf[k]) {
      _fxCrossBuf[k].active = false;
      _fxCrossBuf[k].lastFrameMs = -1;
    }
  }
}

function _resolveTypeFxTime(fxTime, typeKey) {
  if (typeof fxTypeAccumSec !== "undefined" && fxTypeAccumSec && Math.abs(fxTime - fxTypeAccumSec.all) < 1e-4) {
    if (typeKey === "beam") return Math.max(0, fxTypeAccumSec.beam);
    if (typeKey === "par") return Math.max(0, fxTypeAccumSec.par);
    if (typeKey === "strobe") return Math.max(0, fxTypeAccumSec.strobe);
  }
  return fxTime;
}

function applyFxCrossSmootherForFixture(i, f, out, dimMul, refPeriodSec, allowSmooth) {
  const mCross = (allowSmooth && typeof getMasterCrossForType === "function") ? getMasterCrossForType(f.type) : null;
  if (!allowSmooth || mCross === null || mCross <= 0.5) {
    if (_fxCrossBuf[i]) _fxCrossBuf[i].active = false;
    return dimMul;
  }
  let buf = _fxCrossBuf[i];
  if (!buf) {
    buf = { active: false, lastFrameMs: -1, dim: 0, dimMul: 1, r: 0, g: 0, b: 0, w: 0 };
    _fxCrossBuf[i] = buf;
  }
  const curMs = activeNowMs > 0 ? activeNowMs : 0;
  if (f.type === "beam") {
    // Beam: hanya haluskan dimMul (JANGAN sentuh Pan/Tilt maupun channel mekanis gobo/col/prism/shutter!)
    const tgtDm = clamp(dimMul, 0, 1);
    if (!buf.active) {
      buf.dimMul = tgtDm;
      buf.active = true;
      buf.lastFrameMs = curMs;
    } else if (curMs !== buf.lastFrameMs) {
      const dtSec = buf.lastFrameMs > 0 ? clamp((curMs - buf.lastFrameMs) * 0.001, 0.001, 0.1) : 0.016;
      buf.lastFrameMs = curMs;
      const effSpd = typeof getMasterSpeedForType === "function" ? getMasterSpeedForType("beam") : 1;
      const effPeriod = Math.max(0.15, (refPeriodSec || 2) / Math.max(0.25, effSpd));
      const stepSec = clamp(effPeriod * 0.25, 0.06, 1.8);
      const cNorm = clamp(mCross / 100, 0, 1);
      const tau = stepSec * (0.04 + 0.62 * Math.pow(cNorm, 1.35));
      const alpha = 1 - Math.exp(-dtSec / Math.max(0.005, tau));
      buf.dimMul += (tgtDm - buf.dimMul) * alpha;
      if (tgtDm <= 0.001 && buf.dimMul < 0.004) buf.dimMul = 0;
    }
    return clamp(buf.dimMul, 0, 1);
  }
  // Par LED & Strobe: haluskan dim & RGBW secara adaptif; JANGAN haluskan strobe/macro!
  const tgtDim = clamp(out.dim * dimMul, 0, 255);
  const tgtR = clamp(out.r || 0, 0, 255);
  const tgtG = clamp(out.g || 0, 0, 255);
  const tgtB = clamp(out.b || 0, 0, 255);
  const tgtW = clamp(out.w || 0, 0, 255);
  if (!buf.active) {
    buf.dim = tgtDim;
    buf.r = tgtR;
    buf.g = tgtG;
    buf.b = tgtB;
    buf.w = tgtW;
    buf.active = true;
    buf.lastFrameMs = curMs;
  } else if (curMs !== buf.lastFrameMs) {
    const dtSec = buf.lastFrameMs > 0 ? clamp((curMs - buf.lastFrameMs) * 0.001, 0.001, 0.1) : 0.016;
    buf.lastFrameMs = curMs;
    const effSpd = typeof getMasterSpeedForType === "function" ? getMasterSpeedForType(f.type) : 1;
    const effPeriod = Math.max(0.15, (refPeriodSec || 2) / Math.max(0.25, effSpd));
    const stepSec = clamp(effPeriod * 0.25, 0.06, 1.8);
    const cNorm = clamp(mCross / 100, 0, 1);
    const tau = stepSec * (0.04 + 0.62 * Math.pow(cNorm, 1.35));
    const alpha = 1 - Math.exp(-dtSec / Math.max(0.005, tau));
    buf.dim += (tgtDim - buf.dim) * alpha;
    buf.r   += (tgtR   - buf.r)   * alpha;
    buf.g   += (tgtG   - buf.g)   * alpha;
    buf.b   += (tgtB   - buf.b)   * alpha;
    buf.w   += (tgtW   - buf.w)   * alpha;
    if (tgtDim <= 0.1 && buf.dim < 0.5) buf.dim = 0;
    if (tgtR <= 0.1 && buf.r < 0.5) buf.r = 0;
    if (tgtG <= 0.1 && buf.g < 0.5) buf.g = 0;
    if (tgtB <= 0.1 && buf.b < 0.5) buf.b = 0;
    if (tgtW <= 0.1 && buf.w < 0.5) buf.w = 0;
  }
  out.dim = buf.dim;
  out.r = buf.r;
  out.g = buf.g;
  out.b = buf.b;
  out.w = buf.w;
  return 1;
}

function invalidateEffFrameCache() {
  _effFrameMs = -1;
  _effFrameCache.length = 0;
}

function markDmxDirty() {
  lastDmxSignature = "";
  lastDmxTableSignature = "";
  invalidateEffFrameCache();
  if (typeof invalidateDmxLabelCache === "function") invalidateDmxLabelCache();
  if (activeTab === "dmx") renderDMX(true);
}

let lastDmxTableSignature = "";
function renderDMX(force = false, needTxtOnly = false, skipPatchMap = false) {
  if (typeof invalidateDmxLabelCache === "function" && force) invalidateDmxLabelCache();
  if (activeTab !== "dmx" && !needTxtOnly) {
    lastDmxSignature = "";
    lastDmxTableSignature = "";
    updateHeaderMeta();
    return;
  }

  const srcSelect = $("#dmxSource");
  const val = srcSelect ? srcSelect.value : "live";
  let cueObj = null;
  if (val.startsWith("cb:")) {
    const fBtn = findCueButtonAnywhere(val.slice(3));
    if (fBtn && fBtn.btn.steps && fBtn.btn.steps[0]) {
      cueObj = { name: fBtn.btn.name, state: fBtn.btn.steps[0].state };
    }
  } else if (val !== "live" && state.cues[Number(val)]) {
    cueObj = state.cues[Number(val)];
  }
  const stArr = cueObj ? cueObj.state : state.fx;

  const limS = state.ptLimit || {};
  let sig = `${val}|${state.maxCh}|${state.fx.length}|${limS.enabled ? 1 : 0}:${limS.panMin ?? 20}-${limS.panMax ?? 235}:${limS.tiltMin ?? 25}-${limS.tiltMax ?? 220}|`;
  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const s = stArr[i];
    if (!s) continue;
    const prof = getFixtureProfile(f);
    const hasRawOrCustom = !!(prof && (prof.isRawDirect || Object.keys(prof.customCh || {}).length > 0));
    const rawSig = hasRawOrCustom && Array.isArray(s.rawCh) ? ":" + s.rawCh.join(".") : "";
    sig += `${f.addr}:${f.type}:${f.profileId || ""}:${f.invertPan ? 1 : 0}${f.invertTilt ? 1 : 0}:${f.panTrim || 0},${f.tiltTrim || 0}:${Math.round(s.dim)},${(s.pan||0).toFixed(1)},${(s.tilt||0).toFixed(1)},${Math.round(s.col||0)},${Math.round(s.strobe||0)},${Math.round(s.gobo||0)},${Math.round(s.prism||0)}${rawSig}|`;
  }
  const showTableNow = (activeTab === "dmx" && (typeof dmxPatchTab === "undefined" || dmxPatchTab === "tbl"));
  if (!force && sig === lastDmxSignature && (!showTableNow || sig === lastDmxTableSignature) && !needTxtOnly) return;
  lastDmxSignature = sig;

  const { entries, conflictCount, overflowCount } = analyzeDmxChannels(stArr);

  const alertEl = $("#dmxAlert");
  if (alertEl) {
    if (conflictCount > 0 || overflowCount > 0) {
      const parts = [];
      if (conflictCount > 0) parts.push(`${conflictCount} channel bentrok`);
      if (overflowCount > 0) parts.push(`${overflowCount} channel melebihi ${state.maxCh} Ch`);
      alertEl.textContent = "⚠️ Peringatan DMX: " + parts.join(" & ") + ". Gunakan Auto-Patch di atas.";
      alertEl.style.background = "var(--bad-bg)";
      alertEl.style.color = "var(--bad)";
      alertEl.classList.remove("hidden");
    } else {
      alertEl.textContent = `✓ Semua channel DMX rapi (${entries.length} channel aktif dalam batas ${state.maxCh} Ch).`;
      alertEl.style.background = "var(--ok-bg)";
      alertEl.style.color = "var(--ok)";
      alertEl.classList.remove("hidden");
    }
  }

  const topB = $("#dmxTopBadge");
  if (topB) {
    const pCnt = Object.keys(dmxPark || {}).length;
    if (conflictCount > 0 || overflowCount > 0) {
      topB.textContent = `⚠ ${conflictCount + overflowCount} Masalah`;
      topB.className = "ind-status-pill is-bad";
    } else if (pCnt > 0) {
      topB.textContent = `🅿 ${pCnt} Parked`;
      topB.className = "ind-status-pill is-warn";
    } else {
      topB.textContent = "✓ Rapi";
      topB.className = "ind-status-pill is-ok";
    }
  }

  if (showTableNow || needTxtOnly) {
    let txt = `Zaskia3D by Ipnu — ${cueObj ? cueObj.name : "Sekarang (Live)"}\n`;
    if (showTableNow) {
      const wrap = $("#dmxTableWrap");
      if (wrap) {
        const table = document.createElement("table");
        table.className = "dmx-table";

        const thead = document.createElement("thead");
        const trH = document.createElement("tr");
        const cols = ["Lampu", "Ch", "Fungsi", "Nilai", "Status"];
        for (let ci = 0; ci < cols.length; ci++) {
          const th = document.createElement("th");
          th.textContent = cols[ci];
          trH.appendChild(th);
        }
        thead.appendChild(trH);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");
        const frag = document.createDocumentFragment();
        for (let ei = 0; ei < entries.length; ei++) {
          const r = entries[ei];
          const tr = document.createElement("tr");
          if (r.conflict || r.overflow) tr.className = "row-bad";

          const tdL = document.createElement("td");
          tdL.textContent = `L${r.l} (${TYPE_META[r.type].short})`;
          const tdC = document.createElement("td");
          tdC.textContent = formatDmxChShort(r.ch);
          const tdF = document.createElement("td");
          tdF.textContent = r.fn;
          const tdV = document.createElement("td");
          tdV.textContent = String(r.v);
          const tdS = document.createElement("td");
          tdS.textContent = r.overflow ? `>${state.maxCh}` : r.conflict ? "Bentrok" : "OK";

          tr.append(tdL, tdC, tdF, tdV, tdS);
          frag.appendChild(tr);
          txt += `Lampu ${r.l} (${TYPE_META[r.type].label}) ch${r.ch} ${r.fn} = ${r.v}\n`;
        }
        tbody.appendChild(frag);
        table.appendChild(tbody);
        wrap.innerHTML = "";
        wrap.appendChild(table);
        lastDmxTableSignature = sig;
      }
    } else {
      for (let ei = 0; ei < entries.length; ei++) {
        const r = entries[ei];
        txt += `Lampu ${r.l} (${TYPE_META[r.type].label}) ch${r.ch} ${r.fn} = ${r.v}\n`;
      }
    }
    dmxTxtCache = txt;
  }

  if (!skipPatchMap && typeof renderDmxPatchMap === "function" && activeTab === "dmx" && dmxPatchTab === "map") renderDmxPatchMap();
  updateHeaderMeta();
}


/* ============================================================================
   7B. UNIFIED NON-DESTRUCTIVE LIVE LAYER STACK (FADER -> CUE -> COLOR -> LOOK -> FLASH)
   ============================================================================ */

const _aimScratch = {
  type: "beam", x: 0, y: 0, z: 0, mount: "hanging", baseYaw: 0, headYaw: 0,
  panRange: 540, tiltRange: 270, pan: 127.5, tilt: 108
};
function calcAimScratch(f, tx, ty, tz) {
  _aimScratch.type = f.type;
  _aimScratch.x = f.x;
  _aimScratch.y = f.y;
  _aimScratch.z = f.z;
  _aimScratch.mount = f.mount;
  _aimScratch.baseYaw = f.baseYaw;
  _aimScratch.headYaw = f.headYaw;
  _aimScratch.panRange = f.panRange;
  _aimScratch.tiltRange = f.tiltRange;
  _aimScratch.pan = f.pan;
  _aimScratch.tilt = f.tilt;
  aimFixtureAtPoint(_aimScratch, tx, ty, tz);
  return _aimScratch;
}

function evalLookOverrideForFixture(fxIdx, f, lookKey, fxTime, mScale = 1, cScale = 1, dScale = 1) {
  const prof = getFixtureProfile(f);

  // Safe Park tetap khusus Beam sesuai kesepakatan (tidak mengubah Par/Strobe)
  if (lookKey === "park" && f.type !== "beam") return null;

  // Hormati sakelar "Ikut Look & AI" per profil (termasuk untuk Custom Look; Safe Park tetap memarkir Beam)
  if (lookKey !== "park" && prof && prof.followLookAi === false) return null;

  // Cek apakah slot Look ini sudah direkam custom oleh operator (v7.8.0)
  const customRec = (state.customLooks && state.customLooks[lookKey] && Array.isArray(state.customLooks[lookKey].state))
    ? state.customLooks[lookKey].state[fxIdx]
    : null;
  if (customRec) {
    return Object.assign({}, customRec, { dimMul: 1 });
  }

  if (lookKey === "park") {
    return { pan: 127.5, tilt: 127.5, dim: 0, col: 0, strobe: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, zoom: 0, fx: 0, ringDim: 0, ringCol: 0, ringFx: 0, dimMul: 1 };
  }

  if (f.type === "par") {
    if (lookKey === "mc") return { dim: 215, r: 255, g: 225, b: 175, w: 200, strobe: 0, dimMul: 1 };
    if (lookKey === "foto") return { dim: 255, r: 255, g: 245, b: 220, w: 255, strobe: 0, dimMul: 1 };
    if (lookKey === "slow") return { dim: 175, r: 24, g: 95, b: 255, w: 0, strobe: 0, dimMul: 1 };
    if (lookKey === "mid") {
      const alt = (fxIdx % 2 === 0);
      return { dim: 225, r: alt ? 255 : 0, g: alt ? 135 : 210, b: alt ? 20 : 255, w: 30, strobe: 0, dimMul: 1 };
    }
    if (lookKey === "hype") {
      const ch = evalCustomChaseForFixture(fxIdx, fxTime, { target: "par", dimMode: "odd_even", colMode: "swap2", colA: "#ff1e3c", colB: "#00e5ff", period: 1.0, beats: 1 });
      const rgbw = (cScale > 0.2 && ch && ch.rgbw) ? ch.rgbw : [255, 30, 60, 0];
      const rawDm = ch ? (0.4 + 0.6 * ch.dimMul) : 1;
      return { dim: 255, r: rgbw[0], g: rgbw[1], b: rgbw[2], w: 0, strobe: 0, dimMul: (1 - dScale) + dScale * rawDm };
    }
    return null;
  }

  if (f.type === "strobe") {
    if (lookKey === "mc" || lookKey === "foto" || lookKey === "slow") {
      return { dim: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0, macro: 0, speed: 0, dimMul: 1 };
    }
    if (lookKey === "mid") {
      return { dim: 150, r: 0, g: 200, b: 255, w: 0, strobe: 0, macro: 0, speed: 0, dimMul: 1 };
    }
    if (lookKey === "hype") {
      const ch = evalCustomChaseForFixture(fxIdx, fxTime, { target: "strobe", dimMode: "sparkle", colMode: "none", period: 0.8, beats: 1 });
      const rawDm = ch ? (0.35 + 0.65 * ch.dimMul) : 1;
      return { dim: 255, r: 255, g: 255, b: 255, w: 255, strobe: dScale > 0.2 ? 160 : 0, macro: 0, speed: 0, dimMul: (1 - dScale) + dScale * rawDm };
    }
    return null;
  }

  // Beam: Semantic color per-fixture profile!
  const beams = getBeamIndicesSorted();
  const r = beams.indexOf(fxIdx);
  if (r < 0) return null;
  const halfW = state.stage.width / 2;
  const halfD = state.stage.depth / 2;
  const findCol = (nm, fb) => mapColorNameToFixtureDmx(nm, prof, fb);
  const norm = beams.length > 1 ? (r / (beams.length - 1)) * 2 - 1 : 0;
  const calcAim = (tx, ty, tz) => {
    const pt = calcAimScratch(f, tx, ty, tz);
    return { pan: pt.pan, tilt: pt.tilt };
  };

  if (lookKey === "mc") {
    const pt = calcAim(0, state.aimY, halfD * 0.15);
    return { ...pt, dim: 235, col: findCol("putih", 0), strobe: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, zoom: 60, fx: 0, ringDim: 0, ringCol: 0, ringFx: 0, dimMul: 1 };
  }
  if (lookKey === "foto") {
    const pt = calcAim(norm * halfW * 0.45, state.aimY, halfD * 0.2);
    return { ...pt, dim: 255, col: findCol("warm", 85), strobe: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, zoom: 90, fx: 0, ringDim: 0, ringCol: 0, ringFx: 0, dimMul: 1 };
  }
  if (lookKey === "slow") {
    const pt = calcAim(norm * halfW * 0.65, state.aimY, halfD * 0.35);
    const ev = evalCustomPatternForFixture(fxIdx, r, beams.length, fxTime, { type: "tiltwave", size: 28, period: 6.5, beats: 8, spread: 35, rev: false, mirror: true });
    return {
      pan: clamp(pt.pan + ev.panOff * mScale, 0, 255), tilt: clamp(pt.tilt + ev.tiltOff * mScale, 0, 255),
      dim: 200, col: r % 2 === 0 ? findCol("biru", 75) : findCol("cyan", 35),
      strobe: 0, gobo: 85, prism: 45, prot: 25, prism2: 0, zoom: 0, fx: 0,
      ringDim: (prof.offs && prof.offs.ringDim > 0) ? 140 : 0, ringCol: 170, ringFx: 0, dimMul: (1 - dScale) + dScale * ev.dimMul
    };
  }
  if (lookKey === "mid") {
    const pt = calcAim(norm * halfW * 0.85, state.aimY, halfD * 0.35);
    const ev = evalCustomPatternForFixture(fxIdx, r, beams.length, fxTime, { type: "ballyhoo", size: 44, period: 4.0, beats: 4, spread: 30, rev: false, mirror: true });
    return {
      pan: clamp(pt.pan + ev.panOff * mScale, 0, 255), tilt: clamp(pt.tilt + ev.tiltOff * mScale, 0, 255),
      dim: 240, col: (r === 0 || r === beams.length - 1) ? findCol("putih", 0) : findCol("kuning", 55),
      strobe: 0, gobo: 40, prism: 125, prot: 65, prism2: 0, zoom: 0, fx: 0,
      ringDim: (prof.offs && prof.offs.ringDim > 0) ? 200 : 0, ringCol: 40, ringFx: 0, dimMul: (1 - dScale) + dScale * ev.dimMul
    };
  }
  if (lookKey === "hype") {
    const pt = calcAim(f.x * 0.45, Math.max(1.2, state.aimY), halfD + 1.2);
    const ev = evalCustomPatternForFixture(fxIdx, r, beams.length, fxTime, { type: "flyout", size: 56, period: 2.0, beats: 2, spread: 25, rev: false, mirror: true });
    const ch = evalCustomChaseForFixture(fxIdx, fxTime, { target: "beam", dimMode: "wings_out", colMode: "none", period: 1.4, beats: 2 });
    const rawDm = ev.dimMul * (ch ? ch.dimMul : 1);
    return {
      pan: clamp(pt.pan + ev.panOff * mScale, 0, 255), tilt: clamp(pt.tilt + ev.tiltOff * mScale, 0, 255),
      dim: 255, col: r % 2 === 0 ? findCol("putih", 0) : findCol("merah", 15),
      strobe: 0, gobo: 130, prism: 210, prot: 140, prism2: 0, zoom: 0, fx: 0,
      ringDim: (prof.offs && prof.offs.ringDim > 0) ? 255 : 0, ringCol: 0, ringFx: (prof.offs && prof.offs.ringFx > 0) ? 140 : 0,
      dimMul: (1 - dScale) + dScale * rawDm
    };
  }
  return null;
}

function evalLookOverrideForBeam(fxIdx, f, lookKey, fxTime) {
  return evalLookOverrideForFixture(fxIdx, f, lookKey, fxTime);
}

/**
 * Resolves the final non-destructive live output for fixture i (shared by 3D & DMX).
 * NEVER mutates state.fx sliders!
 */
function resolveCueTargetIndices(targetStr) {
  const t = String(targetStr || "all").trim();
  const n = state.fx.length;
  if (!t || t === "all") return state.fx.map((_, idx) => idx);
  if (t === "beam") return getBeamIndicesSorted();
  if (t === "par") return getParIndicesSorted();
  if (t === "strobe") return getStrobeIndicesSorted();
  if (t === "par_strobe") {
    return state.fx
      .map((fx, idx) => ({ fx, idx }))
      .filter(({ fx }) => fx.type === "par" || fx.type === "strobe")
      .sort((a, b) => a.fx.x - b.fx.x || a.idx - b.idx)
      .map((o) => o.idx);
  }
  if (t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    if (grp) return grp.indices.filter((idx) => idx >= 0 && idx < n);
    return [];
  }
  if (t.startsWith("sel:")) {
    return t.slice(4).split(",").map((x) => Math.round(Number(x))).filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < n);
  }
  return state.fx.map((_, idx) => idx);
}

function getCueTargetShortLabel(targetStr) {
  const t = String(targetStr || "all").trim();
  if (!t || t === "all") return "Semua";
  if (t === "beam") return "Beam";
  if (t === "par") return "Par";
  if (t === "strobe") return "Strobe";
  if (t === "par_strobe") return "Par+Str";
  if (t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    return grp ? ("★" + grp.name.slice(0, 9)) : "Grup";
  }
  if (t.startsWith("sel:")) {
    const cnt = resolveCueTargetIndices(t).length;
    return `${cnt} Unit`;
  }
  return "Semua";
}

// Zero-allocation scratch buffers for Fase 2 grandMA3 Playback Engine (Priority · Swop · Temp · Stomp)
const _normCueBuf = [];
const _superCueBuf = [];
const _rawChPool = [];
const _rankCountScratch = { rank: -1, count: 0 };

function getSlotEffectiveAttrBits(sl) {
  if (!sl || !sl.curBtn) return ATTR_BIT_ALL;
  const fBits = (sl.playAttrBits !== undefined && sl.playAttrBits !== null) ? sl.playAttrBits : ATTR_BIT_ALL;
  return resolveEffectiveAttrBits(sl.curBtn.mask, fBits);
}

function getSlotStompBits(sl) {
  if (!sl || !sl.curBtn || !sl.curBtn.stomp) return 0;
  return stompModeToBits(sl.curBtn.stomp);
}

function _compareSlotPriorityOrder(a, b) {
  const ra = getCuePriorityRank(a && a.curBtn ? a.curBtn.priority : "ltp");
  const rb = getCuePriorityRank(b && b.curBtn ? b.curBtn.priority : "ltp");
  if (ra !== rb) return ra - rb;
  const ma = (a && a.isSwop) ? 2 : ((a && a.isFlash) ? 1 : 0);
  const mb = (b && b.isSwop) ? 2 : ((b && b.isFlash) ? 1 : 0);
  if (ma !== mb) return ma - mb;
  return ((a && a.slotSeq) || 0) - ((b && b.slotSeq) || 0);
}

function _insertSlotSorted(buf, sl) {
  let pos = buf.length;
  buf.push(sl);
  while (pos > 0 && _compareSlotPriorityOrder(buf[pos - 1], sl) > 0) {
    buf[pos] = buf[pos - 1];
    pos--;
  }
  buf[pos] = sl;
}

function _getFilteredRankCount(sortedArr, targetSet, fxIdx, skipRaw, isLiveBase = false) {
  let count = 0;
  let rank = -1;
  const ord = (typeof getActiveLayoutOrder === "function" && typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(isLiveBase))
    ? getActiveLayoutOrder(isLiveBase)
    : null;
  if (ord && ord.length >= 2) {
    // First pass: fixtures present in active 2D Layout swipe order
    for (let k = 0; k < ord.length; k++) {
      const idx = ord[k];
      if (sortedArr.indexOf(idx) < 0) continue;
      if (targetSet && !targetSet.has(idx)) continue;
      if (skipRaw) {
        const pf = getFixtureProfile(state.fx[idx]);
        if (pf && pf.isRawDirect) continue;
      }
      if (idx === fxIdx) rank = count;
      count++;
    }
    // Second pass: remaining fixtures in sortedArr not in swipe order
    for (let k = 0; k < sortedArr.length; k++) {
      const idx = sortedArr[k];
      if (ord.indexOf(idx) >= 0) continue;
      if (targetSet && !targetSet.has(idx)) continue;
      if (skipRaw) {
        const pf = getFixtureProfile(state.fx[idx]);
        if (pf && pf.isRawDirect) continue;
      }
      if (idx === fxIdx) rank = count;
      count++;
    }
  } else {
    for (let k = 0; k < sortedArr.length; k++) {
      const idx = sortedArr[k];
      if (targetSet && !targetSet.has(idx)) continue;
      if (skipRaw) {
        const pf = getFixtureProfile(state.fx[idx]);
        if (pf && pf.isRawDirect) continue;
      }
      if (idx === fxIdx) rank = count;
      count++;
    }
  }
  _rankCountScratch.rank = rank;
  _rankCountScratch.count = count;
  return _rankCountScratch;
}

function findActiveCueSlotForFixture(fxIdx) {
  let best = null;
  for (let s = 0; s < cueSlots.length; s++) {
    const sl = cueSlots[s];
    if (sl && sl.curBtn && sl.targetSet && sl.targetSet.has(fxIdx)) {
      if (!best || _compareSlotPriorityOrder(best, sl) <= 0) best = sl;
    }
  }
  return best;
}

function getActiveCueSlotsForFixture(fxIdx) {
  const matched = [];
  for (let s = 0; s < cueSlots.length; s++) {
    const sl = cueSlots[s];
    if (sl && sl.curBtn && sl.targetSet && sl.targetSet.has(fxIdx)) _insertSlotSorted(matched, sl);
  }
  return matched;
}

function applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, kindMask, mScale = 1, cScale = 1, dScale = 1, isLiveBase = false) {
  const fxSizeMotion = clamp(((state.fxMaster && state.fxMaster.sizeMul) ?? 100) / 100, 0, 1.5);
  const fxSizeMaster = fxSizeMotion > 1 ? 1 : fxSizeMotion;
  let fxModulatedDim = false;

  if (kindMask.beam && f.type === "beam" && !aiHasMotion && patTargets && patTargets.length) {
    const rank = patTargets.indexOf(i);
    if (rank >= 0) {
      const envB = (state.fxMaster && state.fxMaster.softSec > 0.02) ? clamp(fxSoftEnv.beam, 0, 1) : 1;
      const ampBM = fxSizeMotion * envB;
      const ampB = fxSizeMaster * envB;
      if ((ampBM > 0.002 && mScale > 0.002) || (ampB > 0.002 && dScale > 0.002)) {
        const tBeam = _resolveTypeFxTime(fxTime, "beam");
        const ev = evalBeamFxForFixture(i, rank, patTargets.length, tBeam);
        if (ampBM > 0.002 && mScale > 0.002) {
          out.pan = clamp(out.pan + ev.panOff * ampBM * mScale, 0, 255);
          out.tilt = clamp(out.tilt + ev.tiltOff * ampBM * mScale, 0, 255);
        }
        const dimAmpB = ampB * dScale;
        if (dimAmpB > 0.002) {
          dimMul *= (1 - dimAmpB) + dimAmpB * ev.dimMul;
          if (ev.dimMul < 0.999) {
            _fxLayerMeta.hit = true;
            _fxLayerMeta.refPeriod = typeof getEffectivePeriodSec === "function" ? getEffectivePeriodSec() : 4;
          }
        }
      }
    }
  }
  if (kindMask.par && f.type === "par" && !aiControlsParStr && parPatActive && typeof evalParPatternForFixture === "function") {
    const pars = (parPatTargets && parPatTargets.length) ? parPatTargets : getParPatternTargetIndices(isLiveBase);
    const rank = pars.indexOf(i);
    if (rank >= 0) {
      const envP = (state.fxMaster && state.fxMaster.softSec > 0.02) ? clamp(fxSoftEnv.par, 0, 1) : 1;
      const ampP = clamp(envP * fxSizeMaster, 0, 1);
      if (ampP > 0.002 && (dScale > 0.002 || cScale > 0.002)) {
        const tPar = _resolveTypeFxTime(fxTime, "par");
        const ep = evalParPatternForFixture(i, rank, pars.length, getFxRelativeTimeSec(tPar, fxKindOriginSec.par), state.ppPar, isLiveBase);
        if (ep) {
          const ampPD = ampP * dScale;
          const ampPC = ampP * cScale;
          if (ampPD > 0.002) {
            const targetDim = Math.max(out.dim, 235) * ep.dimMul;
            out.dim = out.dim + (targetDim - out.dim) * ampPD;
            fxModulatedDim = true;
            dimMul = dimMul + (1 - dimMul) * ampPD;
          }
          if (ampPC > 0.002) {
            out.r = out.r + (ep.r - out.r) * ampPC;
            out.g = out.g + (ep.g - out.g) * ampPC;
            out.b = out.b + (ep.b - out.b) * ampPC;
            out.w = out.w + (ep.w - out.w) * ampPC;
          }
          _fxLayerMeta.hit = true;
          _fxLayerMeta.refPeriod = typeof getParEffectivePeriodSec === "function" ? getParEffectivePeriodSec(state.ppPar) : 4;
        }
      }
    }
  }
  if (kindMask.strobe && f.type === "strobe" && !aiControlsParStr && strobePatActive && typeof evalStrobePatternForFixture === "function") {
    const strs = (strobePatTargets && strobePatTargets.length) ? strobePatTargets : getStrobePatternTargetIndices(isLiveBase);
    const rank = strs.indexOf(i);
    if (rank >= 0) {
      const envS = (state.fxMaster && state.fxMaster.softSec > 0.02) ? clamp(fxSoftEnv.strobe, 0, 1) : 1;
      const ampS = clamp(envS * fxSizeMaster, 0, 1);
      if (ampS > 0.002 && (dScale > 0.002 || cScale > 0.002)) {
        const tStr = _resolveTypeFxTime(fxTime, "strobe");
        const es = evalStrobePatternForFixture(i, rank, strs.length, getFxRelativeTimeSec(tStr, fxKindOriginSec.strobe), state.ppStrobe, isLiveBase);
        if (es) {
          const ampSD = ampS * dScale;
          const ampSC = ampS * cScale;
          if (ampSD > 0.002) {
            const targetDim = Math.max(out.dim, 245) * es.dimMul;
            out.dim = out.dim + (targetDim - out.dim) * ampSD;
            out.strobe = ampSD > 0.25 ? es.strobe : out.strobe;
            out.macro = 0;
            fxModulatedDim = true;
            dimMul = dimMul + (1 - dimMul) * ampSD;
          }
          if (ampSC > 0.002) {
            out.r = out.r + (es.r - out.r) * ampSC;
            out.g = out.g + (es.g - out.g) * ampSC;
            out.b = out.b + (es.b - out.b) * ampSC;
            out.w = out.w + (es.w - out.w) * ampSC;
          }
          _fxLayerMeta.hit = true;
          _fxLayerMeta.refPeriod = typeof getStrobeEffectivePeriodSec === "function" ? getStrobeEffectivePeriodSec(state.ppStrobe) : 2;
        }
      }
    }
  }
  if (kindMask.chase && chaseRunning && !aiHasDim) {
    const tCh = _resolveTypeFxTime(fxTime, f.type);
    const chOrig = (fxKindOriginSec.chaseByType && Number.isFinite(fxKindOriginSec.chaseByType[f.type])) ? fxKindOriginSec.chaseByType[f.type] : fxKindOriginSec.chase;
    const ch = evalChaseForFixture(i, getFxRelativeTimeSec(tCh, chOrig), false, isLiveBase);
    if (ch) {
      const envC = (state.fxMaster && state.fxMaster.softSec > 0.02) ? clamp(fxSoftEnv.chase, 0, 1) : 1;
      const effAmp = clamp(envC * fxSizeMaster, 0, 1);
      const effAmpD = effAmp * dScale;
      const effAmpC = effAmp * cScale;
      if (effAmpD > 0.002 || effAmpC > 0.002) {
        const chaseHasAction = !!(state.chase && (state.chase.dimMode !== "none" || state.chase.colMode !== "none"));
        if (effAmpD > 0.002) {
          if (!fxModulatedDim && out.dim < 5 && chaseHasAction) {
            const chaseTargetDim = 235 * ch.dimMul;
            out.dim = out.dim + (chaseTargetDim - out.dim) * effAmpD;
            dimMul = dimMul + (1 - dimMul) * effAmpD;
          } else {
            dimMul *= (1 - effAmpD) + effAmpD * ch.dimMul;
          }
        }
        if (effAmpC > 0.2) {
          if (f.type === "beam" && ch.beamCol !== null) out.col = ch.beamCol;
          else if (f.type !== "beam" && ch.rgbw) {
            out.r = out.r + (ch.rgbw[0] - out.r) * effAmpC;
            out.g = out.g + (ch.rgbw[1] - out.g) * effAmpC;
            out.b = out.b + (ch.rgbw[2] - out.b) * effAmpC;
            if (f.type === "par") out.w = out.w + (ch.rgbw[3] - out.w) * effAmpC;
            else if (f.type === "strobe") out.w = 0;
          }
        }
        if (effAmpD > 0.002 && !fxModulatedDim && f.type !== "beam" && !ch.rgbw && chaseHasAction && (out.r + out.g + out.b + out.w) < 10) {
          out.r = Math.round(255 * effAmpD);
          out.g = Math.round(255 * effAmpD);
          out.b = Math.round(255 * effAmpD);
          out.w = Math.round((f.type === "par" ? 180 : 255) * effAmpD);
          if (f.type === "strobe") out.macro = 0;
        }
        if (chaseHasAction) {
          _fxLayerMeta.hit = true;
          _fxLayerMeta.refPeriod = typeof getChasePeriodSec === "function" ? getChasePeriodSec() : 2;
        }
      }
    }
  }
  // Fase 4 grandMA3: Live Multi-Step Phaser Engine (0-alloc, honors MAtricks + 2D Swipe-Order + Blind isolation + Partial Stomp)
  if (kindMask.phaser && typeof applyPhaserToOutput === "function" && typeof resolvePhaserTargetIndices === "function") {
    const phActive = isLiveBase
      ? (typeof blindBasePhaserRunning !== "undefined" ? !!blindBasePhaserRunning : false)
      : (typeof phaserRunning !== "undefined" && !!phaserRunning);
    const phCfg = isLiveBase
      ? ((typeof blindBasePhaser !== "undefined" && blindBasePhaser) ? blindBasePhaser : state.phaser)
      : state.phaser;
    if (phActive && phCfg && phCfg.attrs) {
      const phList = isLiveBase
        ? ((typeof blindBasePhaserTargets !== "undefined" && Array.isArray(blindBasePhaserTargets) && blindBasePhaserTargets.length)
            ? blindBasePhaserTargets
            : resolvePhaserTargetIndices(phCfg, true))
        : ((typeof phaserTargets !== "undefined" && Array.isArray(phaserTargets) && phaserTargets.length)
            ? phaserTargets
            : resolvePhaserTargetIndices(phCfg, false));
      const rank = phList ? phList.indexOf(i) : -1;
      if (rank >= 0) {
        const rawEnvPh = isLiveBase
          ? (typeof blindBasePhaserSoftEnv === "number" ? blindBasePhaserSoftEnv : 1)
          : (fxSoftEnv.phaser ?? 1);
        const envPh = (state.fxMaster && state.fxMaster.softSec > 0.02) ? clamp(rawEnvPh, 0, 1) : 1;
        const ampPhM = envPh * fxSizeMotion;
        const ampPh = clamp(envPh * fxSizeMaster, 0, 1);
        if (ampPhM > 0.002 || ampPh > 0.002) {
          const phM = aiHasMotion ? 0 : (ampPhM * mScale);
          const phC = (f.type !== "beam" && aiControlsParStr) ? 0 : (ampPh * cScale);
          const phD = aiHasDim ? 0 : (ampPh * dScale);
          const phO = (mScale <= 0.002 && cScale <= 0.002 && dScale <= 0.002) ? 0 : ampPh;
          if (phM > 0.002 || phC > 0.002 || phD > 0.002 || phO > 0.002) {
            const tPh = _resolveTypeFxTime(fxTime, f.type);
            const origMap = isLiveBase
              ? (typeof blindBasePhaserOriginByType !== "undefined" ? blindBasePhaserOriginByType : null)
              : fxKindOriginSec.phaserByType;
            const origFallback = isLiveBase
              ? (typeof blindBasePhaserOrigin === "number" ? blindBasePhaserOrigin : 0)
              : (fxKindOriginSec.phaser || 0);
            const phOrig = (origMap && Number.isFinite(origMap[f.type])) ? origMap[f.type] : origFallback;
            const relPh = getFxRelativeTimeSec(tPh, phOrig);
            const prof = getFixtureProfile(f);
            dimMul = applyPhaserToOutput(i, f, prof, out, dimMul, relPh, phCfg, rank, phList.length, phM, phC, phD, phO, false, true, false, isLiveBase);
          }
        }
      }
    }
  }
  // Fase 3 Avolites Titan Core: Live 2D Spatial Pixel Mapper (0-alloc, honors UV LUT, Master FX Size, Soft Env, Partial Stomp & Blind isolation)
  if (kindMask.pixelMap && typeof applyPixelMapToOutput === "function") {
    const pmActive = isLiveBase
      ? (typeof blindBasePixelMapRunning !== "undefined" ? !!blindBasePixelMapRunning : false)
      : (typeof pixelMapRunning !== "undefined" && !!pixelMapRunning);
    const pmCfg = isLiveBase
      ? ((typeof blindBasePixelMap !== "undefined" && blindBasePixelMap) ? blindBasePixelMap : state.pixelMap)
      : state.pixelMap;
    if (pmActive && pmCfg) {
      const rawEnvPm = isLiveBase
        ? (typeof blindBasePixelMapSoftEnv === "number" ? blindBasePixelMapSoftEnv : 1)
        : (fxSoftEnv.pixelMap ?? 1);
      const envPm = (state.fxMaster && state.fxMaster.softSec > 0.02) ? clamp(rawEnvPm, 0, 1) : 1;
      const ampPm = clamp(envPm * fxSizeMaster, 0, 1);
      if (ampPm > 0.002) {
        const pmC = (f.type !== "beam" && aiControlsParStr) ? 0 : (ampPm * cScale);
        const pmD = aiHasDim ? 0 : (ampPm * dScale);
        if (pmC > 0.002 || pmD > 0.002) {
          const tPm = _resolveTypeFxTime(fxTime, f.type);
          const origMap = isLiveBase
            ? (typeof blindBasePixelMapOriginByType !== "undefined" ? blindBasePixelMapOriginByType : null)
            : fxKindOriginSec.pixelMapByType;
          const origFallback = isLiveBase
            ? (typeof blindBasePixelMapOrigin === "number" ? blindBasePixelMapOrigin : 0)
            : (fxKindOriginSec.pixelMap || 0);
          const pmOrig = (origMap && Number.isFinite(origMap[f.type])) ? origMap[f.type] : origFallback;
          const relPm = getFxRelativeTimeSec(tPm, pmOrig);
          const prof = getFixtureProfile(f);
          dimMul = applyPixelMapToOutput(i, f, prof, out, dimMul, relPm, pmCfg, pmC, pmD, null, false, true, false, isLiveBase);
        }
      }
    }
  }
  return dimMul;
}

// Helper terpadu penerapan 1 slot Cue (LTP / HTP / High / Super / Flash / Swop / Temp Fader / Attribute Filter / Stomp)
// Zero-allocation di loop DMX 60fps
function _applyCueSlotToOutput(i, f, prof, hasRawOrCustom, fxTime, out, dimMul, sl, mScale, cScale, dScale, ovBeam, ovPar, ovStrobe, ovChase, mibOutFlag, isLiveBase = false, isBlindPreview = false, ovPhaser = false, ovPixelMap = false) {
  const slBtn = sl.curBtn;
  if (!sl.curOutput || !sl.curOutput[i]) return dimMul;
  const isTemp = !!sl.isTemp;
  const t = isTemp ? clamp(sl.tempLevel ?? 0, 0, 1) : 1;
  if (isTemp && t <= 0.001) return dimMul;

  const cs = sl.curOutput[i];
  const effBits = getSlotEffectiveAttrBits(sl);
  const prio = normalizeCuePriority(slBtn && slBtn.priority);
  const isHtp = prio === "htp";
  const slMibDark = !isTemp && !!(sl.mibDarkMask && sl.mibDarkMask[i]);
  const isPurePhaserCue = !!(slBtn && slBtn.phaserPure && slBtn.dynamicFx && slBtn.dynamicFx.phaserActive && slBtn.dynamicFx.phaser) ||
    !!(slBtn && slBtn.pixelMapPure && slBtn.dynamicFx && slBtn.dynamicFx.pixelMapActive && slBtn.dynamicFx.pixelMap);
  const rawSnapAt = (slBtn && Number.isFinite(Number(slBtn.snapAt))) ? Number(slBtn.snapAt) : 0.5;
  // Titik snap mekanis natural untuk Temp Fader (deadzone anti-kesenggol 0..7% + hysteresis balik 4% agar tidak cetek di tengah 50%!)
  let mechSnap = true;
  if (isTemp) {
    const engageTh = rawSnapAt >= 0.95 ? 0.92 : 0.08;
    const releaseTh = rawSnapAt >= 0.95 ? 0.88 : 0.04;
    if (sl.tempMechEngaged) {
      if (t < releaseTh) sl.tempMechEngaged = false;
    } else if (t >= engageTh) {
      sl.tempMechEngaged = true;
    }
    mechSnap = !!sl.tempMechEngaged;
  }

  // 1. DIMMER (LTP / HTP / Temp Fader) — Pure Phaser Cue skips static snapshot so Relative Phaser tracks live base!
  if (isPurePhaserCue && slMibDark && (effBits & ATTR_BIT_DIM)) {
    mibOutFlag.dark = true;
    out.dim = 0;
    dimMul = 0;
    out.ringDim = 0;
  } else if (!isPurePhaserCue && (effBits & ATTR_BIT_DIM)) {
    if (slMibDark) {
      mibOutFlag.dark = true;
      out.dim = 0;
      dimMul = 0;
      out.ringDim = 0;
    } else if (isTemp) {
      const curD = out.dim * dimMul;
      if (isHtp) {
        const htpD = cs.dim * t;
        if (htpD > curD) { out.dim = htpD; dimMul = 1; }
        if (f.type === "beam" && cs.ringDim !== undefined) {
          out.ringDim = Math.max(out.ringDim || 0, (cs.ringDim || 0) * t);
        }
      } else {
        out.dim = curD + (cs.dim - curD) * t;
        dimMul = 1;
        if (f.type === "beam" && cs.ringDim !== undefined) {
          out.ringDim = (out.ringDim || 0) + ((cs.ringDim || 0) - (out.ringDim || 0)) * t;
        }
      }
    } else if (isHtp) {
      const curD = out.dim * dimMul;
      if (cs.dim >= curD) {
        out.dim = cs.dim;
        dimMul = 1;
      }
      if (f.type === "beam" && cs.ringDim !== undefined) {
        out.ringDim = Math.max(out.ringDim || 0, cs.ringDim || 0);
      }
      mibOutFlag.dark = false;
    } else {
      const wasMibDark = !!mibOutFlag.dark;
      mibOutFlag.dark = false;
      out.dim = cs.dim;
      if (wasMibDark || sl.isFlash || sl.isSwop || prio === "super" || prio === "high" || (effBits & ATTR_BIT_FX)) dimMul = 1;
      if (f.type === "beam" && cs.ringDim !== undefined && (effBits & ATTR_BIT_BEAM)) {
        out.ringDim = cs.ringDim ?? 0;
      }
    }
  }

  // 2. PAN / TILT (continuous lerp for Temp Fader, discrete ptSpeed snap)
  if (!isPurePhaserCue && (effBits & ATTR_BIT_POS) && f.type === "beam") {
    if (isTemp) {
      out.pan = out.pan + (cs.pan - out.pan) * t;
      out.tilt = out.tilt + (cs.tilt - out.tilt) * t;
      if (mechSnap && cs.ptSpeed !== undefined) out.ptSpeed = cs.ptSpeed;
    } else {
      out.pan = cs.pan;
      out.tilt = cs.tilt;
      out.ptSpeed = cs.ptSpeed ?? out.ptSpeed;
    }
  }

  // 3. COLOR (Beam Wheel = discrete mechanical snap on Temp; Par/Strobe RGBW = continuous lerp; Fase 3 Dynamic Recipe A/B)
  if (!isPurePhaserCue && (effBits & ATTR_BIT_COL)) {
    const curStep = (slBtn && Array.isArray(slBtn.steps)) ? slBtn.steps[sl.stepIdx || 0] : null;
    let recSlot = 0;
    if (typeof resolveCueRecipeSlotForFixture === "function" && ((slBtn && slBtn.recipeCol) || (curStep && curStep.recipeCol))) {
      const tArr = Array.isArray(sl.targetIndices) ? sl.targetIndices : null;
      const rIdx = tArr ? tArr.indexOf(i) : i;
      let hasBeamT = false, hasWashT = false;
      if (tArr && (slBtn.recipeCol === "AB" || slBtn.recipeCol === "BA" || (curStep && (curStep.recipeCol === "AB" || curStep.recipeCol === "BA")))) {
        for (let tk = 0; tk < tArr.length; tk++) {
          const tf = state.fx[tArr[tk]];
          if (!tf) continue;
          if (tf.type === "beam") hasBeamT = true; else hasWashT = true;
          if (hasBeamT && hasWashT) break;
        }
      }
      recSlot = resolveCueRecipeSlotForFixture(slBtn, curStep, i, f, rIdx >= 0 ? rIdx : 0, hasBeamT && hasWashT);
    }
    const useLiveRecNow = recSlot > 0 && (isTemp || isBlindPreview || (sl.progress ?? 1) >= 0.999);

    if (f.type === "beam") {
      const tgtCol = (useLiveRecNow && typeof getRecipeBeamColDmx === "function")
        ? getRecipeBeamColDmx(recSlot, prof, isLiveBase)
        : cs.col;
      if (isTemp) {
        if ((prof && prof.useColorWheel) || out.col <= 15 || tgtCol <= 15) {
          if (mechSnap) out.col = tgtCol;
        } else {
          out.col = (out.col + (((tgtCol - out.col + 384) % 256) - 128) * t + 256) % 256;
        }
        if (mechSnap && cs.ringCol !== undefined) out.ringCol = cs.ringCol;
      } else {
        out.col = tgtCol;
        if ((effBits & ATTR_BIT_BEAM) && cs.ringCol !== undefined) out.ringCol = cs.ringCol ?? 0;
      }
    } else {
      let tgtR = cs.r ?? 0, tgtG = cs.g ?? 0, tgtB = cs.b ?? 0, tgtW = cs.w ?? 0;
      if (useLiveRecNow && typeof getRecipeRgbwCached === "function") {
        const rc = getRecipeRgbwCached(isLiveBase);
        if (recSlot === 2) { tgtR = rc.rB; tgtG = rc.gB; tgtB = rc.bB; tgtW = f.type === "strobe" ? 0 : rc.wB; }
        else { tgtR = rc.rA; tgtG = rc.gA; tgtB = rc.bA; tgtW = f.type === "strobe" ? 0 : rc.wA; }
      }
      if (isTemp) {
        out.r = out.r + (tgtR - out.r) * t;
        out.g = out.g + (tgtG - out.g) * t;
        out.b = out.b + (tgtB - out.b) * t;
        out.w = out.w + (tgtW - out.w) * t;
      } else {
        out.r = tgtR; out.g = tgtG; out.b = tgtB; out.w = tgtW;
      }
    }
  }

  // 4. BEAM / OPTICS (Gobo, Prism, Prot, Zoom, Focus, Frost, Shutter/Strobe, Macro)
  if (!isPurePhaserCue && (effBits & ATTR_BIT_BEAM)) {
    if (f.type === "beam") {
      if (isTemp) {
        out.zoom = (out.zoom || 0) + ((cs.zoom ?? out.zoom) - (out.zoom || 0)) * t;
        out.focus = (out.focus ?? 128) + ((cs.focus ?? out.focus) - (out.focus ?? 128)) * t;
        if (mechSnap) {
          out.gobo = cs.gobo ?? 0; out.prism = cs.prism ?? 0; out.prot = cs.prot ?? 0;
          out.prism2 = cs.prism2 ?? 0; out.fx = cs.fx ?? 0;
          out.strobe = cs.strobe ?? 0;
          if (!(effBits & ATTR_BIT_COL)) out.ringCol = cs.ringCol ?? 0;
          out.ringFx = cs.ringFx ?? 0;
        }
      } else {
        out.gobo = cs.gobo ?? 0; out.prism = cs.prism ?? 0; out.prot = cs.prot ?? 0; out.prism2 = cs.prism2 ?? 0;
        out.zoom = cs.zoom ?? out.zoom; out.focus = cs.focus ?? out.focus; out.fx = cs.fx ?? 0;
        out.strobe = cs.strobe ?? 0;
        if (!(effBits & ATTR_BIT_DIM)) out.ringDim = cs.ringDim ?? out.ringDim;
        else if (!isHtp) out.ringDim = cs.ringDim ?? 0;
        out.ringCol = cs.ringCol ?? 0; out.ringFx = cs.ringFx ?? 0;
      }
    } else {
      if (isTemp) {
        if (mechSnap) {
          out.strobe = cs.strobe ?? 0;
          out.macro = cs.macro ?? 0;
          out.speed = cs.speed ?? 0;
          out.aux1 = cs.aux1 ?? 0;
        }
      } else {
        out.strobe = cs.strobe ?? 0;
        out.macro = cs.macro ?? 0;
        out.speed = cs.speed ?? 0;
        out.aux1 = cs.aux1 ?? 0;
      }
    }
  } else if (!isTemp && (effBits & ATTR_BIT_DIM) && (sl.isFlash || sl.isSwop) && (cs.strobe ?? 0) > 0) {
    out.strobe = cs.strobe;
  }

  // Raw / Custom channels (per-fixture reusable pool: zero-alloc & anti-aliasing di _effFrameCache!)
  if (hasRawOrCustom && Array.isArray(cs.rawCh)) {
    if (isTemp) {
      const baseRaw = Array.isArray(out.rawCh) ? out.rawCh : (Array.isArray(f.rawCh) ? f.rawCh : null);
      const len = Math.min(32, Math.max(cs.rawCh.length, baseRaw ? baseRaw.length : 0));
      let buf = _rawChPool[i];
      if (!buf) buf = (_rawChPool[i] = new Array(len));
      for (let c = 0; c < len; c++) {
        const va = baseRaw ? (baseRaw[c] || 0) : 0;
        const vb = cs.rawCh[c] || 0;
        buf[c] = Math.round(va + (vb - va) * t);
      }
      buf.length = len;
      out.rawCh = buf;
    } else {
      out.rawCh = cs.rawCh;
    }
  }

  // 5. DYNAMIC FX RECIPE EMBEDDED IN CUE (scales proportionally with Temp Fader t, Master FX Size 0-150%, Per-Slot Live Speed/Size/Phase, Stomp & Preload Dimmer mask!)
  if ((effBits & ATTR_BIT_FX) && slBtn && slBtn.dynamicFx) {
    const dfx = slBtn.dynamicFx;
    const tType = _resolveTypeFxTime(fxTime, f.type);
    const fxSizeMotion = clamp(((state.fxMaster && state.fxMaster.sizeMul) ?? 100) / 100, 0, 1.5);
    const fxSizeBlend = fxSizeMotion > 1 ? 1 : fxSizeMotion;
    const slotSize = clamp(sl.sizeMul ?? 1, 0, 1);
    const slotSpd = clamp(sl.speedMul ?? 1, 0.25, 4.0);
    const slotSpeedMod = !!sl.fxSpeedUsed || Math.abs(slotSpd - 1) > 0.001;
    const slotPhaseDeg = Number(sl.phaseOffsetDeg) || 0;
    const slotPhaseNorm = slotPhaseDeg !== 0 ? ((((slotPhaseDeg % 360) + 360) % 360) / 360) : 0;
    const hasSlotTimeMod = slotSpeedMod || slotPhaseNorm > 0.0001;
    const fxM = (effBits & ATTR_BIT_POS) ? (t * mScale * fxSizeMotion * slotSize) : 0;
    const fxC = (effBits & ATTR_BIT_COL) ? (t * cScale * fxSizeBlend * slotSize) : 0;
    const fxD = (effBits & ATTR_BIT_DIM) ? (t * dScale * fxSizeBlend * slotSize) : 0;

    const slotOrigType = (sl.fxOriginByType && Number.isFinite(sl.fxOriginByType[f.type])) ? sl.fxOriginByType[f.type] : sl.fxOriginSec;
    const baseSlotRel = getFxRelativeTimeSec(tType, slotOrigType);
    let slotFxTime = baseSlotRel;
    if (slotSpeedMod) {
      const aIn = (sl.fxSpeedAnchorInByType && Number.isFinite(sl.fxSpeedAnchorInByType[f.type]))
        ? sl.fxSpeedAnchorInByType[f.type]
        : slotOrigType;
      const aOut = (sl.fxSpeedAnchorOutByType && Number.isFinite(sl.fxSpeedAnchorOutByType[f.type]))
        ? sl.fxSpeedAnchorOutByType[f.type]
        : 0;
      slotFxTime = Math.max(0, aOut + (tType - aIn) * slotSpd);
    }

    if (dfx.patActive && dfx.pp && f.type === "beam" && !(ovBeam && patTargets && patTargets.includes(i))) {
      const rc = _getFilteredRankCount(getBeamIndicesSorted(), sl.targetSet, i, false, isLiveBase);
      if (rc.rank >= 0 && (fxM > 0.002 || fxD > 0.002 || slMibDark)) {
        const beamPer = state.bpmSync ? Math.max(0.06, (dfx.pp.beats || 4) * (60 / clamp(state.bpm, 40, 240))) : Math.max(0.5, dfx.pp.period || 4);
        const beamEvalT = hasSlotTimeMod ? (slotOrigType + slotFxTime + slotPhaseNorm * beamPer) : tType;
        const ev = evalCustomPatternForFixture(i, rc.rank, rc.count, beamEvalT, dfx.pp);
        const ptScale = (sl.mibPtEase && sl.mibPtEase[i] !== undefined) ? clamp(sl.mibPtEase[i], 0, 1) : 1;
        if (fxM > 0.002) {
          out.pan = clamp(out.pan + ev.panOff * ptScale * fxM, 0, 255);
          out.tilt = clamp(out.tilt + ev.tiltOff * ptScale * fxM, 0, 255);
        }
        if (slMibDark) {
          out.dim = 0; dimMul = 0; out.ringDim = 0;
        } else if (fxD > 0.002) {
          dimMul *= (1 - fxD) + fxD * ev.dimMul;
          if (ev.dimMul < 0.999) {
            _fxLayerMeta.hit = true;
            _fxLayerMeta.refPeriod = beamPer;
          }
        }
      }
    }
    if (!sl.mibGateActive && dfx.parPatActive && dfx.ppPar && f.type === "par" && typeof evalParPatternForFixture === "function" && !(ovPar && parPatActive && ((parPatTargets && parPatTargets.includes(i)) || (!parPatTargets && f.type === "par")))) {
      const rc = _getFilteredRankCount(getParIndicesSorted(), sl.targetSet, i, true, isLiveBase);
      if (rc.rank >= 0 && (fxD > 0.002 || fxC > 0.002)) {
        const parPer = typeof getParEffectivePeriodSec === "function" ? getParEffectivePeriodSec(dfx.ppPar) : 4;
        const parEvalT = slotPhaseNorm > 0 ? (slotFxTime + slotPhaseNorm * parPer) : slotFxTime;
        const ep = evalParPatternForFixture(i, rc.rank, rc.count, parEvalT, dfx.ppPar, isLiveBase);
        if (ep) {
          if (fxD > 0.002) {
            if (isTemp || fxD < 0.999) {
              const targetDim = Math.max(out.dim, 235) * ep.dimMul;
              out.dim = out.dim + (targetDim - out.dim) * fxD;
              dimMul = dimMul + (1 - dimMul) * fxD;
            } else {
              out.dim = Math.max(out.dim, 235);
              dimMul *= ep.dimMul;
            }
          }
          if (fxC > 0.002) {
            out.r = out.r + (ep.r - out.r) * fxC;
            out.g = out.g + (ep.g - out.g) * fxC;
            out.b = out.b + (ep.b - out.b) * fxC;
            out.w = out.w + (ep.w - out.w) * fxC;
          }
          _fxLayerMeta.hit = true;
          _fxLayerMeta.refPeriod = parPer;
        }
      }
    }
    if (!sl.mibGateActive && dfx.strobePatActive && dfx.ppStrobe && f.type === "strobe" && typeof evalStrobePatternForFixture === "function" && !(ovStrobe && strobePatActive && ((strobePatTargets && strobePatTargets.includes(i)) || (!strobePatTargets && f.type === "strobe")))) {
      const rc = _getFilteredRankCount(getStrobeIndicesSorted(), sl.targetSet, i, true, isLiveBase);
      if (rc.rank >= 0 && (fxD > 0.002 || fxC > 0.002)) {
        const strPer = typeof getStrobeEffectivePeriodSec === "function" ? getStrobeEffectivePeriodSec(dfx.ppStrobe) : 2;
        const strEvalT = slotPhaseNorm > 0 ? (slotFxTime + slotPhaseNorm * strPer) : slotFxTime;
        const es = evalStrobePatternForFixture(i, rc.rank, rc.count, strEvalT, dfx.ppStrobe, isLiveBase);
        if (es) {
          if (fxD > 0.002) {
            if (isTemp || fxD < 0.999) {
              const targetDim = Math.max(out.dim, 245) * es.dimMul;
              out.dim = out.dim + (targetDim - out.dim) * fxD;
              dimMul = dimMul + (1 - dimMul) * fxD;
              if (mechSnap) out.strobe = es.strobe;
            } else {
              out.dim = Math.max(out.dim, 245);
              dimMul *= es.dimMul;
              out.strobe = es.strobe;
            }
            out.macro = 0;
          }
          if (fxC > 0.002) {
            out.r = out.r + (es.r - out.r) * fxC;
            out.g = out.g + (es.g - out.g) * fxC;
            out.b = out.b + (es.b - out.b) * fxC;
            out.w = out.w + (es.w - out.w) * fxC;
          }
          _fxLayerMeta.hit = true;
          _fxLayerMeta.refPeriod = strPer;
        }
      }
    }
    if (!sl.mibGateActive && dfx.chaseActive && dfx.chase && !(ovChase && chaseRunning && evalChaseForFixture(i, tType, false, isLiveBase))) {
      if (fxD > 0.002 || fxC > 0.002) {
        const chPer = state.bpmSync ? Math.max(0.06, (dfx.chase.beats || 2) * (60 / clamp(state.bpm, 40, 240))) : Math.max(0.2, dfx.chase.period || 2);
        const chEvalT = slotPhaseNorm > 0 ? (slotFxTime + slotPhaseNorm * chPer) : slotFxTime;
        const ch = evalCustomChaseForFixture(i, chEvalT, dfx.chase, false, isLiveBase);
        if (ch) {
          if (fxD > 0.002) {
            dimMul *= (1 - fxD) + fxD * ch.dimMul;
          }
          if (fxC > 0.002) {
            if (f.type === "beam" && ch.beamCol !== null) {
              if (!isTemp || mechSnap) out.col = ch.beamCol;
            } else if (f.type !== "beam" && ch.rgbw) {
              out.r = out.r + (ch.rgbw[0] - out.r) * fxC;
              out.g = out.g + (ch.rgbw[1] - out.g) * fxC;
              out.b = out.b + (ch.rgbw[2] - out.b) * fxC;
              if (f.type === "par") out.w = out.w + (ch.rgbw[3] - out.w) * fxC;
              else if (f.type === "strobe") out.w = 0;
            }
          }
          if (dfx.chase.dimMode !== "none" || dfx.chase.colMode !== "none") {
            _fxLayerMeta.hit = true;
            _fxLayerMeta.refPeriod = chPer;
          }
        }
      }
    }
    // Fase 4 grandMA3: Embedded Phaser in Cue (honors 5-Bit Attribute Filter, Priority, Temp Fader 0-100%, Partial Stomp, MIB, Recipe A/B & 2D Layout Swipe-Order!)
    const livePhRunNow = isLiveBase
      ? (typeof blindBasePhaserRunning !== "undefined" ? !!blindBasePhaserRunning : false)
      : (typeof phaserRunning !== "undefined" && !!phaserRunning);
    const livePhTgtNow = isLiveBase
      ? (typeof blindBasePhaserTargets !== "undefined" ? blindBasePhaserTargets : null)
      : (typeof phaserTargets !== "undefined" ? phaserTargets : null);
    if (dfx.phaserActive && dfx.phaser && typeof applyPhaserToOutput === "function" && typeof resolvePhaserCueSlotRank === "function" && !(ovPhaser && livePhRunNow && livePhTgtNow && livePhTgtNow.includes(i))) {
      // Hormati mibGateActive pada fixture non-Beam (Par/Strobe) agar menyala serempak bersama Beam pasca-MIB!
      if (!isTemp && sl.mibGateActive && f.type !== "beam") {
        // Tunggu MIB Beam selesai sebelum mengangkat Par/Strobe di Cue Phaser campuran
      } else {
        const rc = resolvePhaserCueSlotRank(dfx.phaser, sl.targetSet, i, isLiveBase, _rankCountScratch);
        if (rc.rank >= 0) {
          const ptScale = (sl.mibPtEase && sl.mibPtEase[i] !== undefined) ? clamp(sl.mibPtEase[i], 0, 1) : 1;
          const phM = (effBits & ATTR_BIT_POS) ? (fxM * ptScale) : 0;
          const phC = (effBits & ATTR_BIT_COL) ? fxC : 0;
          const phD = slMibDark ? 0 : ((effBits & ATTR_BIT_DIM) ? fxD : 0);
          const optStompScale = (mScale <= 0.002 && cScale <= 0.002 && dScale <= 0.002) ? 0 : 1;
          const phO = (effBits & ATTR_BIT_BEAM) ? (t * optStompScale * fxSizeBlend * slotSize) : 0;
          if (phM > 0.002 || phC > 0.002 || phD > 0.002 || phO > 0.002) {
            const phPer = typeof getPhaserEffectivePeriodSec === "function" ? getPhaserEffectivePeriodSec(dfx.phaser) : 4;
            const phEvalT = slotPhaseNorm > 0 ? (slotFxTime + slotPhaseNorm * phPer) : slotFxTime;
            dimMul = applyPhaserToOutput(i, f, prof, out, dimMul, phEvalT, dfx.phaser, rc.rank, rc.count, phM, phC, phD, phO, isTemp, mechSnap, isHtp, isLiveBase);
          }
        }
      }
    }
    // Fase 3 Avolites Titan Core: Embedded 2D Pixel Mapper in Cue (honors 5-Bit Filter, Priority, Temp Fader, Stomp, MIB & Recipe A/B)
    const livePmRunNow = isLiveBase
      ? (typeof blindBasePixelMapRunning !== "undefined" ? !!blindBasePixelMapRunning : false)
      : (typeof pixelMapRunning !== "undefined" && !!pixelMapRunning);
    const livePmCfgNow = isLiveBase
      ? ((typeof blindBasePixelMap !== "undefined" && blindBasePixelMap) ? blindBasePixelMap : state.pixelMap)
      : state.pixelMap;
    const livePmTargetsThisFx = !!(ovPixelMap && livePmRunNow &&
      (typeof isFixtureTargetedByPixelMap === "function" ? isFixtureTargetedByPixelMap(i, f, livePmCfgNow, isLiveBase) : true));
    if (!sl.mibGateActive && dfx.pixelMapActive && dfx.pixelMap && typeof applyPixelMapToOutput === "function" && !livePmTargetsThisFx) {
      const pmC = (effBits & ATTR_BIT_COL) ? fxC : 0;
      const pmD = slMibDark ? 0 : ((effBits & ATTR_BIT_DIM) ? fxD : 0);
      if (pmC > 0.002 || pmD > 0.002) {
        const pmPer = typeof getPixelMapEffectivePeriodSec === "function" ? getPixelMapEffectivePeriodSec(dfx.pixelMap) : 4;
        const pmEvalT = slotPhaseNorm > 0 ? (slotFxTime + slotPhaseNorm * pmPer) : slotFxTime;
        dimMul = applyPixelMapToOutput(i, f, prof, out, dimMul, pmEvalT, dfx.pixelMap, pmC, pmD, sl.targetSet, isTemp, mechSnap, isHtp, isLiveBase);
      }
    }
  }

  if (slMibDark) {
    mibOutFlag.dark = true;
    out.dim = 0;
    dimMul = 0;
    out.ringDim = 0;
  }
  return dimMul;
}
const _mibFlagScratch = { dark: false };

// GUARD: 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
function computeEffectiveFixtureOutput(i, f, fxTime, ignoreMaster = false, skipBuskBlend = false, ignoreTempLayers = false, blindModeOpt = null) {
  const isBlindPreview = blindModeOpt === "blind_preview";
  const isLiveBase = blindModeOpt === "live_base";
  const isBlindIsolateBase = isBlindPreview && (typeof faderBlindMode === "undefined" || faderBlindMode !== "freeze");
  const skipEditorOverlays = ignoreTempLayers || isLiveBase;
  const skipStageTempFx = ignoreTempLayers || isBlindPreview;
  const useFrameCache = !ignoreMaster && !skipBuskBlend && !ignoreTempLayers && !blindModeOpt && activeNowMs > 0;
  if (useFrameCache) {
    if (_effFrameMs !== activeNowMs || _effFrameFxTime !== fxTime) {
      _effFrameMs = activeNowMs;
      _effFrameFxTime = fxTime;
      _effFrameCache.length = 0;
    } else if (_effFrameCache[i] !== undefined) {
      return _effFrameCache[i];
    }
  }
  const prof = getFixtureProfile(f);
  const hasRawOrCustom = !!(prof && (prof.isRawDirect || (prof.customCh && Object.keys(prof.customCh).length > 0)));
  const masterFactor = (ignoreMaster || isBlindPreview) ? 1 : (blackout ? 0 : (masterDim / 100));
  const wheelWhiteDmx = (prof && prof.wheel && prof.wheel[0]) ? prof.wheel[0].dmx : 0;

  // LAYER 1: Base Fader state
  let out = {
    dim: f.dim, pan: f.pan, tilt: f.tilt, col: f.col,
    r: f.r ?? (f.type === "strobe" ? 0 : 255), g: f.g ?? (f.type === "strobe" ? 0 : 255), b: f.b ?? (f.type === "strobe" ? 0 : 255), w: f.w ?? 0,
    strobe: f.strobe || 0, gobo: f.gobo || 0, prism: f.prism || 0, prot: f.prot || 0, prism2: f.prism2 || 0,
    fx: f.fx || 0, zoom: f.zoom || 0, focus: f.focus ?? 128,
    ptSpeed: f.ptSpeed || 0, reset: f.reset || 0, lamp: f.lamp || 0,
    ringDim: f.ringDim || 0, ringCol: f.ringCol || 0, ringFx: f.ringFx || 0,
    macro: f.macro || 0, speed: f.speed || 0, aux1: f.aux1 || 0,
    rawCh: (hasRawOrCustom && Array.isArray(f.rawCh)) ? f.rawCh : null
  };
  let dimMul = 1;
  _mibFlagScratch.dark = false;

  // Fase 2: Kumpulkan semua slot Cue aktif untuk lampu i secara zero-allocation & deterministik
  // Pisahkan Normal Band (LTP / HTP / High) vs Super/Swop Band (di atas Live Busking, tetap di bawah Safety Layer!)
  const lookBlocksThisFx = !isBlindIsolateBase && !!(liveOverride.look && !(liveOverride.look === "park" && f.type !== "beam"));
  _normCueBuf.length = 0;
  _superCueBuf.length = 0;
  let maxSwopRank = 0;
  let isSwopTargetHere = false;
  let highestDimCueRankHere = 0;
  let cueReplacesFx = false;

  if (!isBlindIsolateBase && cueSlots && cueSlots.length) {
    for (let s = 0; s < cueSlots.length; s++) {
      const sl = cueSlots[s];
      if (!sl || !sl.curBtn) continue;
      if (skipStageTempFx && (sl.isSwop || sl.isFlash)) continue;
      if (isBlindPreview && sl.isTemp) continue;
      if (sl.isTemp && (sl.tempLevel ?? 0) <= 0.001) continue;
      const slRank = getCuePriorityRank(sl.curBtn.priority);
      const hitsHere = !!(sl.targetSet && sl.targetSet.has(i));
      if (sl.isSwop && !skipStageTempFx) {
        // Swop berada di Super Band: minimal menaklukkan seluruh Normal Band (LTP/HTP/High = rank 3);
        // hanya Cue Super ber-dimmer (rank 4) yang kebal kecuali Swop itu sendiri berprioritas Super!
        const swopPower = slRank >= 4 ? slRank : 3;
        if (swopPower > maxSwopRank) maxSwopRank = swopPower;
        if (hitsHere) isSwopTargetHere = true;
      }
      if (!hitsHere) continue;
      const effSlBits = getSlotEffectiveAttrBits(sl);
      if ((effSlBits & ATTR_BIT_DIM) !== 0 && slRank > highestDimCueRankHere) {
        highestDimCueRankHere = slRank;
      }
      const isSuperBand = (slRank >= 4) || !!sl.isSwop;
      if (isSuperBand) {
        _insertSlotSorted(_superCueBuf, sl);
      } else if (!lookBlocksThisFx) {
        _insertSlotSorted(_normCueBuf, sl);
      }
      const slStompBits = getSlotStompBits(sl);
      const slDfx = sl.curBtn.dynamicFx;
      const slHasDfx = !!(slDfx && (slDfx.patActive || slDfx.parPatActive || slDfx.strobePatActive || slDfx.chaseActive || slDfx.phaserActive || slDfx.pixelMapActive));
      const isPurePartialStomp = slStompBits > 0 && slStompBits !== STOMP_BIT_ALL && !slHasDfx;
      if (!sl.isTemp && !isPurePartialStomp && (effSlBits & ATTR_BIT_FX) !== 0 && (isSuperBand || !lookBlocksThisFx)) {
        cueReplacesFx = true;
      }
    }
  }
  const hasAnyNormCue = _normCueBuf.length > 0;
  const hasAnySuperCue = _superCueBuf.length > 0;
  const isSwopDark = !skipStageTempFx && !isBlindIsolateBase && maxSwopRank > 0 && !isSwopTargetHere && highestDimCueRankHere <= maxSwopRank;

  // Global Instant Stomp scale (terisolasi dari Blind Preview)
  const gStompBits = (!isBlindIsolateBase && typeof playbackStompBits === "number") ? (playbackStompBits & STOMP_BIT_ALL) : 0;
  const gStompM = (gStompBits & STOMP_BIT_MOTION) ? 0 : 1;
  const gStompC = (gStompBits & STOMP_BIT_COLOR) ? 0 : 1;
  const gStompD = (gStompBits & STOMP_BIT_DIM) ? 0 : 1;

  // Akumulasi Stomp dari semua slot Cue aktif di atas Layer 1 Base FX
  let baseMScale = gStompM;
  let baseCScale = gStompC;
  let baseDScale = gStompD;
  for (let s = 0; s < _normCueBuf.length; s++) {
    const sl = _normCueBuf[s];
    const sb = getSlotStompBits(sl);
    if (!sb) continue;
    const w = sl.isTemp ? clamp(sl.tempLevel ?? 0, 0, 1) : 1;
    if (sb & STOMP_BIT_MOTION) baseMScale *= (1 - w);
    if (sb & STOMP_BIT_COLOR) baseCScale *= (1 - w);
    if (sb & STOMP_BIT_DIM) baseDScale *= (1 - w);
  }
  for (let s = 0; s < _superCueBuf.length; s++) {
    const sl = _superCueBuf[s];
    const sb = getSlotStompBits(sl);
    if (!sb) continue;
    const w = sl.isTemp ? clamp(sl.tempLevel ?? 0, 0, 1) : 1;
    if (sb & STOMP_BIT_MOTION) baseMScale *= (1 - w);
    if (sb & STOMP_BIT_COLOR) baseCScale *= (1 - w);
    if (sb & STOMP_BIT_DIM) baseDScale *= (1 - w);
  }

  // LAYER 1.5: AI Auto-Director (100% Offline, Non-Destruktif, Hormati 4 Izin Co-Pilot!)
  const aiAppliesHere = !isBlindIsolateBase && aiDir.active && !lookBlocksThisFx && !hasAnyNormCue && !hasAnySuperCue && (!prof || prof.followLookAi !== false);
  const aiHasMotion = aiAppliesHere && state.aiDirector.auth.motion;
  const aiHasDim = aiAppliesHere && state.aiDirector.auth.dim;
  const aiControlsParStr = aiAppliesHere && (state.aiDirector.auth.dim || state.aiDirector.auth.color);

  // Base 3-Type Pattern FX (Beam 60 + Par LED 20 + Strobe 20) + Base Chase Pro
  // Mendukung FX Size Master (0-100%), Soft Start/Stop Envelope, Stomp Selektif, & LTP Overlay di atas Cue!
  const isKindOverlayingCue = (k) => {
    const ovSet = (k === "phaser" && isLiveBase && typeof blindBasePhaserOverlay !== "undefined")
      ? blindBasePhaserOverlay
      : ((k === "pixelMap" && isLiveBase && typeof blindBasePixelMapOverlay !== "undefined")
          ? blindBasePixelMapOverlay
          : ((typeof fxOverlayCueSlots !== "undefined" && fxOverlayCueSlots) ? fxOverlayCueSlots[k] : null));
    if (!hasAnyNormCue || !ovSet) return false;
    for (let s = 0; s < _normCueBuf.length; s++) {
      const sl = _normCueBuf[s];
      if (sl.isFlash || sl.isSwop || !ovSet.has(sl)) return false;
    }
    return true;
  };
  const ovBeam = isKindOverlayingCue("beam");
  const ovPar = isKindOverlayingCue("par");
  const ovStrobe = isKindOverlayingCue("strobe");
  const ovChase = isKindOverlayingCue("chase");
  const ovPhaser = isKindOverlayingCue("phaser");
  const ovPixelMap = isKindOverlayingCue("pixelMap");

  _fxLayerMeta.hit = false;
  _fxLayerMeta.refPeriod = 2;

  const previewBlindSandboxedFx = isBlindIsolateBase && !(typeof blindCueTarget !== "undefined" && blindCueTarget) &&
    ((typeof phaserRunning !== "undefined" && phaserRunning) || (typeof pixelMapRunning !== "undefined" && pixelMapRunning));
  if ((!isBlindIsolateBase && !lookBlocksThisFx && !cueReplacesFx) || previewBlindSandboxedFx) {
    _kindMaskScratch.beam = !isBlindIsolateBase && !ovBeam;
    _kindMaskScratch.par = !isBlindIsolateBase && !ovPar;
    _kindMaskScratch.strobe = !isBlindIsolateBase && !ovStrobe;
    _kindMaskScratch.chase = !isBlindIsolateBase && !ovChase;
    _kindMaskScratch.phaser = isBlindIsolateBase ? true : !ovPhaser;
    _kindMaskScratch.pixelMap = isBlindIsolateBase ? true : !ovPixelMap;
    dimMul = applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, _kindMaskScratch, baseMScale, baseCScale, baseDScale, isLiveBase);
  }

  // Apply AI Auto-Director Layer (underneath User Cue / Look Instan / Color Override / Flash; hormati Stomp selektif!)
  if (aiAppliesHere) {
    const aiOut = evalAiDirectorForFixture(i, f, _resolveTypeFxTime(fxTime, f.type), baseMScale, baseCScale, baseDScale);
    if (aiOut) {
      const auth = state.aiDirector.auth;
      if (auth.motion && f.type === "beam") {
        out.pan = aiOut.pan;
        out.tilt = aiOut.tilt;
      }
      if (auth.dim) {
        out.dim = aiOut.dim;
        out.strobe = baseDScale > 0.2 ? aiOut.strobe : 0;
        dimMul = aiOut.dimMul;
        if (f.type === "strobe" && aiOut.macro !== undefined) out.macro = aiOut.macro;
      }
      if (auth.color && baseCScale > 0.2) {
        if (f.type === "beam") out.col = aiOut.col;
        else { out.r = aiOut.r; out.g = aiOut.g; out.b = aiOut.b; out.w = aiOut.w; }
      }
      if (auth.gobo && f.type === "beam") {
        out.gobo = aiOut.gobo;
        out.prism = aiOut.prism;
        out.prot = aiOut.prot;
        out.zoom = aiOut.zoom;
        if (aiOut.ringDim !== undefined) out.ringDim = aiOut.ringDim;
        if (aiOut.ringCol !== undefined) out.ringCol = aiOut.ringCol;
        if (aiOut.ringFx !== undefined) out.ringFx = aiOut.ringFx;
      }
    }
  }

  // LAYER 2: Active Multi-Slot Cue (Priority: LTP < HTP < High; Attribute Filters · Temp Fader · Stomp)
  let normCueAttrMask = 0;
  if (hasAnyNormCue) {
    for (let sIdx = 0; sIdx < _normCueBuf.length; sIdx++) {
      const sl = _normCueBuf[sIdx];
      normCueAttrMask |= getSlotEffectiveAttrBits(sl);
      let slM = gStompM, slC = gStompC, slD = gStompD;
      for (let hi = sIdx + 1; hi < _normCueBuf.length; hi++) {
        const up = _normCueBuf[hi];
        const sb = getSlotStompBits(up);
        if (!sb) continue;
        const w = up.isTemp ? clamp(up.tempLevel ?? 0, 0, 1) : 1;
        if (sb & STOMP_BIT_MOTION) slM *= (1 - w);
        if (sb & STOMP_BIT_COLOR) slC *= (1 - w);
        if (sb & STOMP_BIT_DIM) slD *= (1 - w);
      }
      for (let hi = 0; hi < _superCueBuf.length; hi++) {
        const up = _superCueBuf[hi];
        const sb = getSlotStompBits(up);
        if (!sb) continue;
        const w = up.isTemp ? clamp(up.tempLevel ?? 0, 0, 1) : 1;
        if (sb & STOMP_BIT_MOTION) slM *= (1 - w);
        if (sb & STOMP_BIT_COLOR) slC *= (1 - w);
        if (sb & STOMP_BIT_DIM) slD *= (1 - w);
      }
      dimMul = _applyCueSlotToOutput(i, f, prof, hasRawOrCustom, fxTime, out, dimMul, sl, slM, slC, slD, ovBeam, ovPar, ovStrobe, ovChase, _mibFlagScratch, isLiveBase, isBlindPreview, ovPhaser, ovPixelMap);
    }
  }
  if (!isBlindIsolateBase && !isBlindPreview && !lookBlocksThisFx && cueReleaseTransitions.length) {
    // Smooth Release: blend gracefully from released Cue back to Layer 1 / underlying Cue (+ MAtricks Delay/Overlap; wall-clock safe even during FREEZE!)
    const nowMs = activeNowMs || performance.now();
    for (let rIdx = cueReleaseTransitions.length - 1; rIdx >= 0; rIdx--) {
      const rel = cueReleaseTransitions[rIdx];
      if (!rel || rel.isSuperBand || !rel.fromByFx || !rel.fromByFx[i]) continue;
      let rBits = (typeof rel.relAttrBits === "number") ? (rel.relAttrBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
      if (hasAnyNormCue && !rel.isTimedFlashRelease) {
        // Izinkan sisa atribut yang TIDAK dikuasai Cue aktif (misal Dimmer saat Preload aktif) tetap fade-out halus!
        rBits = rBits & (~normCueAttrMask) & ATTR_BIT_ALL;
        if (!rBits) continue;
      }
      const dMs = (rel.delaysByFx && rel.delaysByFx[i]) ? rel.delaysByFx[i] : 0;
      const durLoc = (rel.fadeDurByFx && rel.fadeDurByFx[i] > 0) ? rel.fadeDurByFx[i] : (rel.durMs || 0);
      const localElapsed = (nowMs - rel.t0Ms) - dMs;
      const p = localElapsed < 0 ? 0 : (durLoc <= 20 ? 1 : clamp(localElapsed / Math.max(1, durLoc), 0, 1));
      if (p < 1) {
        const ease = p * p * (3 - 2 * p);
        const a = rel.fromByFx[i];
        if (rBits & ATTR_BIT_DIM) {
          out.dim = a.dim + (out.dim * dimMul - a.dim) * ease;
          dimMul = 1;
        }
        if (f.type === "beam") {
          if (rBits & ATTR_BIT_POS) {
            out.pan = a.pan + (out.pan - a.pan) * ease;
            out.tilt = a.tilt + (out.tilt - a.tilt) * ease;
          }
          if (p < 0.45) {
            if (rBits & ATTR_BIT_COL) out.col = a.col;
            if (rBits & ATTR_BIT_BEAM) { out.gobo = a.gobo; out.prism = a.prism; out.prot = a.prot; out.strobe = a.strobe ?? out.strobe; }
          }
        } else {
          if (rBits & ATTR_BIT_COL) {
            out.r = a.r + (out.r - a.r) * ease;
            out.g = a.g + (out.g - a.g) * ease;
            out.b = a.b + (out.b - a.b) * ease;
            out.w = a.w + (out.w - a.w) * ease;
          }
          if (p < 0.45 && (rBits & ATTR_BIT_BEAM) && a.strobe !== undefined) out.strobe = a.strobe;
        }
      }
      break;
    }
  }

  // LTP Overlay: FX / Chase / Phaser / Pixel Mapper / Kombo yang ditekan saat Cue berjalan tampil di atas Cue tsb (hormati Global & Super Stomp)
  if (!lookBlocksThisFx && (ovBeam || ovPar || ovStrobe || ovChase || ovPhaser || ovPixelMap)) {
    let ovM = gStompM, ovC = gStompC, ovD = gStompD;
    for (let hi = 0; hi < _superCueBuf.length; hi++) {
      const up = _superCueBuf[hi];
      const sb = getSlotStompBits(up);
      if (!sb) continue;
      const w = up.isTemp ? clamp(up.tempLevel ?? 0, 0, 1) : 1;
      if (sb & STOMP_BIT_MOTION) ovM *= (1 - w);
      if (sb & STOMP_BIT_COLOR) ovC *= (1 - w);
      if (sb & STOMP_BIT_DIM) ovD *= (1 - w);
    }
    _kindMaskScratch.beam = ovBeam;
    _kindMaskScratch.par = ovPar;
    _kindMaskScratch.strobe = ovStrobe;
    _kindMaskScratch.chase = ovChase;
    _kindMaskScratch.phaser = ovPhaser;
    _kindMaskScratch.pixelMap = ovPixelMap;
    dimMul = applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, _kindMaskScratch, ovM, ovC, ovD, isLiveBase);
  }
  if (_mibFlagScratch.dark) {
    out.dim = 0;
    dimMul = 0;
    out.ringDim = 0;
  }

  // Master Cross Temporal Smoother (hanya Live, terisolasi 100% dari Blind/Preview, 0-alloc, anti-bocor saat stop)
  if (!isBlindPreview && !isLiveBase && !ignoreTempLayers && !skipBuskBlend) {
    dimMul = applyFxCrossSmootherForFixture(i, f, out, dimMul, _fxLayerMeta.refPeriod, _fxLayerMeta.hit && !_mibFlagScratch.dark && !lookBlocksThisFx);
  }

  // LAYER 3: Look Instan Non-Destructive Override (Beam + Par + Strobe; Safe Park tetap khusus Beam; hormati Global & Super/Swop Stomp)
  if (!isBlindIsolateBase && liveOverride.look) {
    let lkM = gStompM, lkC = gStompC, lkD = gStompD;
    for (let hi = 0; hi < _superCueBuf.length; hi++) {
      const up = _superCueBuf[hi];
      const sb = getSlotStompBits(up);
      if (!sb) continue;
      const w = up.isTemp ? clamp(up.tempLevel ?? 0, 0, 1) : 1;
      if (sb & STOMP_BIT_MOTION) lkM *= (1 - w);
      if (sb & STOMP_BIT_COLOR) lkC *= (1 - w);
      if (sb & STOMP_BIT_DIM) lkD *= (1 - w);
    }
    const lk = evalLookOverrideForFixture(i, f, liveOverride.look, _resolveTypeFxTime(fxTime, f.type), lkM, lkC, lkD);
    if (lk) {
      if (f.type === "beam") {
        out.pan = lk.pan; out.tilt = lk.tilt; out.dim = lk.dim; out.col = lk.col;
        out.strobe = lk.strobe; out.gobo = lk.gobo; out.prism = lk.prism;
        out.prot = lk.prot; out.prism2 = lk.prism2 || 0; out.zoom = lk.zoom; out.fx = lk.fx;
        if (lk.ringDim !== undefined) out.ringDim = lk.ringDim;
        if (lk.ringCol !== undefined) out.ringCol = lk.ringCol;
        if (lk.ringFx !== undefined) out.ringFx = lk.ringFx;
      } else {
        out.dim = lk.dim; out.r = lk.r; out.g = lk.g; out.b = lk.b; out.w = lk.w;
        out.strobe = lk.strobe;
        if (lk.macro !== undefined) out.macro = lk.macro;
        if (lk.speed !== undefined) out.speed = lk.speed;
      }
      if (hasRawOrCustom && Array.isArray(lk.rawCh)) out.rawCh = lk.rawCh;
      dimMul = lk.dimMul;
    }
    if (liveOverride.look === "park" && f.type === "beam" && typeof parkMibState !== "undefined" && parkMibState.active) {
      const nowP = activeNowMs || performance.now();
      if ((nowP - parkMibState.t0Ms) < parkMibState.padMs) {
        if (parkMibState.holdPtByFx && parkMibState.holdPtByFx[i]) {
          out.pan = parkMibState.holdPtByFx[i].pan;
          out.tilt = parkMibState.holdPtByFx[i].tilt;
          out.dim = 0;
          out.ringDim = 0;
          dimMul = 0;
        }
      } else {
        parkMibState.active = false;
      }
    }
  }

  // LAYER 4: Semantic Color Override (Pasangan Warna Kontras / Split Warna / Recipe A/B lintas merek & grup)
  if (!isBlindIsolateBase && liveOverride.color && liveOverride.color.cols && liveOverride.color.cols[i] !== undefined) {
    if (!(liveOverride.look === "park" && f.type === "beam")) {
      const entry = liveOverride.color.cols[i];
      if (entry && typeof entry === "object") {
        if (entry.recipeSlot > 0 && typeof getRecipeRgbwCached === "function") {
          if (f.type === "beam" && typeof getRecipeBeamColDmx === "function") {
            out.col = getRecipeBeamColDmx(entry.recipeSlot, prof, isLiveBase);
          } else {
            const rc = getRecipeRgbwCached(isLiveBase);
            if (entry.recipeSlot === 2) { out.r = rc.rB; out.g = rc.gB; out.b = rc.bB; out.w = f.type === "strobe" ? 0 : rc.wB; }
            else { out.r = rc.rA; out.g = rc.gA; out.b = rc.bA; out.w = f.type === "strobe" ? 0 : rc.wA; }
          }
        } else if (f.type === "beam") {
          out.col = entry.name
            ? mapColorNameToFixtureDmx(entry.name, prof, entry.dmx ?? 0)
            : (Array.isArray(entry.rgb) ? (typeof rgbToBeamColDmxSmart === "function" ? rgbToBeamColDmxSmart(entry.rgb[0], entry.rgb[1], entry.rgb[2], prof) : rgbToNearestBeamWheelDmx(entry.rgb[0], entry.rgb[1], entry.rgb[2], prof)) : (entry.dmx ?? 0));
        } else if (Array.isArray(entry.rgb)) {
          out.r = entry.rgb[0]; out.g = entry.rgb[1]; out.b = entry.rgb[2];
          out.w = entry.w ?? 0;
        }
      } else if (f.type === "beam") {
        out.col = entry;
      }
    }
  }

  // LAYER 4b: Mic Beat Dimmer Pump (mendukung 3-Band Independen Bass/Mid/High via O(1) flag)
  if (!isBlindIsolateBase && micBeat.active && (micBeat.hasPumpBand !== undefined ? micBeat.hasPumpBand : micBeat.action === "pump") && !micBeat.isSilent && micBeat.pumpEverHit && !(liveOverride.look === "park" && f.type === "beam")) {
    dimMul = clamp(dimMul * (0.28 + 0.72 * micBeat.pumpLevel), 0, 1);
  }

  // LAYER 4.2: Live Optics Override Non-Destruktif (Gobo · Prisma · Spin · Frost · Strobe Rate)
  if (!isBlindIsolateBase && liveOverride.optics && !(liveOverride.look === "park" && f.type === "beam")) {
    const opt = liveOverride.optics;
    if (f.type === "beam") {
      if (opt.gobo !== null && opt.gobo !== undefined) out.gobo = opt.gobo;
      if (opt.prism !== null && opt.prism !== undefined) {
        out.prism = opt.prism;
        if (opt.prism === 0 && !opt.spin) out.prot = 0;
      }
      if (opt.spin) {
        if ((out.prism || 0) < 10 && (opt.prism === null || opt.prism === undefined)) out.prism = 125;
        out.prot = Math.max(out.prot || 0, 130);
      }
      if (opt.frost !== null && opt.frost !== undefined) out.zoom = opt.frost;
    }
    if (opt.strobe !== null && opt.strobe !== undefined) {
      out.strobe = opt.strobe;
    }
  }

  // Smooth Busk Fade Blend + MAtricks Delay Sweep / Overlap (Look Instan / Warna Live / Optik / Palette / Selective Blind Commit)
  if (!skipBuskBlend && !isBlindIsolateBase && !isBlindPreview && typeof liveBuskBlend !== "undefined" && liveBuskBlend && liveBuskBlend.fromArr) {
    const nowB = activeNowMs || performance.now();
    const elapsedB = nowB - liveBuskBlend.t0Ms;
    const durB = liveBuskBlend.durMs || 0;
    const totalB = Math.max(1, (liveBuskBlend.totalMs || (durB + (liveBuskBlend.maxDelayMs || 0))));
    if (elapsedB >= totalB) {
      liveBuskBlend = null;
    } else if (liveBuskBlend.fromArr[i]) {
      const dMs = (liveBuskBlend.delaysByFx && liveBuskBlend.delaysByFx[i]) ? liveBuskBlend.delaysByFx[i] : 0;
      const fxDurB = (liveBuskBlend.fadeDurByFx && liveBuskBlend.fadeDurByFx[i] > 0) ? liveBuskBlend.fadeDurByFx[i] : durB;
      const localEl = elapsedB - dMs;
      const pB = localEl < 0 ? 0 : (fxDurB <= 20 ? 1 : clamp(localEl / fxDurB, 0, 1));
      if (pB < 1) {
        const easeB = pB * pB * (3 - 2 * pB);
        const a = liveBuskBlend.fromArr[i];
        const isKillStrobe = !!(liveOverride && liveOverride.optics && liveOverride.optics.strobe === 0);
        if (liveBuskBlend.colorOnly) {
          if (f.type === "beam") {
            if ((prof && prof.useColorWheel === false) && a.col > 15 && out.col > 15) {
              out.col = (a.col + (((out.col - a.col + 384) % 256) - 128) * easeB + 256) % 256;
            } else if (pB < 0.45) {
              out.col = a.col;
            }
          } else {
            out.r = a.r + (out.r - a.r) * easeB;
            out.g = a.g + (out.g - a.g) * easeB;
            out.b = a.b + (out.b - a.b) * easeB;
            out.w = a.w + (out.w - a.w) * easeB;
          }
        } else if (liveBuskBlend.opticsOnly) {
          if (f.type === "beam") {
            out.zoom = (a.zoom || 0) + ((out.zoom || 0) - (a.zoom || 0)) * easeB;
            if (pB < 0.45) {
              out.gobo = a.gobo; out.prism = a.prism; out.prot = a.prot;
              if (!isKillStrobe && a.strobe !== undefined) out.strobe = a.strobe;
            }
          } else if (pB < 0.45 && !isKillStrobe && a.strobe !== undefined) {
            out.strobe = a.strobe;
          }
        } else {
          out.dim = a.dim + (out.dim * dimMul - a.dim) * easeB;
          dimMul = 1;
          if (f.type === "beam") {
            out.pan = a.pan + (out.pan - a.pan) * easeB;
            out.tilt = a.tilt + (out.tilt - a.tilt) * easeB;
            out.zoom = (a.zoom || 0) + ((out.zoom || 0) - (a.zoom || 0)) * easeB;
            if (pB < 0.45) {
              out.col = a.col; out.gobo = a.gobo; out.prism = a.prism; out.prot = a.prot;
              if (!isKillStrobe && a.strobe !== undefined) out.strobe = a.strobe;
            }
          } else {
            out.r = a.r + (out.r - a.r) * easeB;
            out.g = a.g + (out.g - a.g) * easeB;
            out.b = a.b + (out.b - a.b) * easeB;
            out.w = a.w + (out.w - a.w) * easeB;
            if (pB < 0.45 && !isKillStrobe && a.strobe !== undefined) out.strobe = a.strobe;
          }
        }
      }
    }
  }

  // LAYER 4.3: Super Priority Cue & Active Swop Solo Executor (di atas Live Busking Look/Color/Optics, TETAP di bawah Safety Layer!)
  let superCueAttrMask = 0;
  if (hasAnySuperCue) {
    for (let sIdx = 0; sIdx < _superCueBuf.length; sIdx++) {
      const sl = _superCueBuf[sIdx];
      superCueAttrMask |= getSlotEffectiveAttrBits(sl);
      let slM = gStompM, slC = gStompC, slD = gStompD;
      for (let hi = sIdx + 1; hi < _superCueBuf.length; hi++) {
        const up = _superCueBuf[hi];
        const sb = getSlotStompBits(up);
        if (!sb) continue;
        const w = up.isTemp ? clamp(up.tempLevel ?? 0, 0, 1) : 1;
        if (sb & STOMP_BIT_MOTION) slM *= (1 - w);
        if (sb & STOMP_BIT_COLOR) slC *= (1 - w);
        if (sb & STOMP_BIT_DIM) slD *= (1 - w);
      }
      dimMul = _applyCueSlotToOutput(i, f, prof, hasRawOrCustom, fxTime, out, dimMul, sl, slM, slC, slD, false, false, false, false, _mibFlagScratch, isLiveBase, isBlindPreview);
    }
  }
  // Smooth Release untuk Super-Priority Cue / Super Timed Flash (tetap mulus di atas Quick Look & simetris dgn Layer 2!)
  if (!isBlindIsolateBase && !isBlindPreview && cueReleaseTransitions.length) {
    const nowMsS = activeNowMs || performance.now();
    for (let rIdx = cueReleaseTransitions.length - 1; rIdx >= 0; rIdx--) {
      const rel = cueReleaseTransitions[rIdx];
      if (!rel || !rel.isSuperBand || !rel.fromByFx || !rel.fromByFx[i]) continue;
      let rBits = (typeof rel.relAttrBits === "number") ? (rel.relAttrBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
      if (hasAnySuperCue && !rel.isTimedFlashRelease) {
        rBits = rBits & (~superCueAttrMask) & ATTR_BIT_ALL;
        if (!rBits) continue;
      }
      const dMs = (rel.delaysByFx && rel.delaysByFx[i]) ? rel.delaysByFx[i] : 0;
      const durLoc = (rel.fadeDurByFx && rel.fadeDurByFx[i] > 0) ? rel.fadeDurByFx[i] : (rel.durMs || 0);
      const localElapsed = (nowMsS - rel.t0Ms) - dMs;
      const p = localElapsed < 0 ? 0 : (durLoc <= 20 ? 1 : clamp(localElapsed / Math.max(1, durLoc), 0, 1));
      if (p < 1) {
        const ease = p * p * (3 - 2 * p);
        const a = rel.fromByFx[i];
        if (rBits & ATTR_BIT_DIM) {
          out.dim = a.dim + (out.dim * dimMul - a.dim) * ease;
          dimMul = 1;
        }
        if (f.type === "beam") {
          if (rBits & ATTR_BIT_POS) {
            out.pan = a.pan + (out.pan - a.pan) * ease;
            out.tilt = a.tilt + (out.tilt - a.tilt) * ease;
          }
          if (p < 0.45) {
            if (rBits & ATTR_BIT_COL) out.col = a.col;
            if (rBits & ATTR_BIT_BEAM) { out.gobo = a.gobo; out.prism = a.prism; out.prot = a.prot; out.strobe = a.strobe ?? out.strobe; }
          }
        } else {
          if (rBits & ATTR_BIT_COL) {
            out.r = a.r + (out.r - a.r) * ease;
            out.g = a.g + (out.g - a.g) * ease;
            out.b = a.b + (out.b - a.b) * ease;
            out.w = a.w + (out.w - a.w) * ease;
          }
          if (p < 0.45 && (rBits & ATTR_BIT_BEAM) && a.strobe !== undefined) out.strobe = a.strobe;
        }
      }
      break;
    }
  }

  // LAYER 4.5: Temporary 3D Preview (Mixer Guide "👁 Lihat di 3D" & Edit Cue "👁 Intip Step")
  // Diletakkan di atas Look & Color Override agar wujud step selalu tampil 100% akurat!
  if (!skipEditorOverlays && mixerPreviewSnap && mixerPreviewSnap.state && mixerPreviewSnap.state[i] && (!mixerPreviewSnap.targetSet || mixerPreviewSnap.targetSet.has(i))) {
    const ms = mixerPreviewSnap.state[i];
    const mk = mixerPreviewSnap.mask || null;
    if (!mk || mk.dim) {
      out.dim = ms.dim ?? out.dim;
      out.strobe = ms.strobe ?? 0;
      dimMul = 1;
    }
    if (f.type === "beam") {
      if (!mk || mk.pos) {
        out.pan = ms.pan ?? out.pan;
        out.tilt = ms.tilt ?? out.tilt;
        out.ptSpeed = ms.ptSpeed ?? out.ptSpeed;
      }
      if (!mk || mk.col) {
        out.col = ms.col ?? out.col;
      }
      if (!mk || mk.gobo) {
        out.gobo = ms.gobo ?? 0; out.prism = ms.prism ?? 0; out.prot = ms.prot ?? 0; out.prism2 = ms.prism2 ?? 0;
        out.zoom = ms.zoom ?? 0; out.focus = ms.focus ?? 128; out.fx = ms.fx ?? 0;
        out.ringDim = ms.ringDim ?? 0; out.ringCol = ms.ringCol ?? 0; out.ringFx = ms.ringFx ?? 0;
      }
    } else {
      if (!mk || mk.col) {
        out.r = ms.r ?? 0; out.g = ms.g ?? 0; out.b = ms.b ?? 0; out.w = ms.w ?? 0;
      }
      if (!mk || mk.gobo) {
        out.macro = ms.macro ?? 0; out.speed = ms.speed ?? 0; out.aux1 = ms.aux1 ?? 0;
      }
    }
    if (hasRawOrCustom && Array.isArray(ms.rawCh)) out.rawCh = ms.rawCh;
  }

  // LAYER 4.75 (v15.0): Fixture Limits — Dimmer Floor & Ceiling (DIEVALUASI SEBELUM Highlight/Lowlight, Blackout, BO Hold, mapBeamDimmerDmx & DMX Park!)
  // Beam Discharge (lockDim255 === true): Floor otomatis diabaikan agar tidak memaksa ballast loncat ke 255, sementara Ceiling 0% tetap memadamkan aman!
  let _limDimCeilDmx = 255;
  if (!ignoreMaster && !isBlindPreview && !mixerPreviewSnap && !_mibFlagScratch.dark && typeof hasFixtureDimLimit === "function" && hasFixtureDimLimit(i)) {
    const isDischargeLim = !!(f.type === "beam" && prof && prof.lockDim255);
    const limFloorDmx = isDischargeLim ? 0 : getFixtureDimLimitMinDmx(i);
    _limDimCeilDmx = getFixtureDimLimitMaxDmx(i);
    let preLimDim = clamp(out.dim * dimMul, 0, 255);
    if (preLimDim < limFloorDmx) preLimDim = limFloorDmx;
    if (preLimDim > _limDimCeilDmx) preLimDim = _limDimCeilDmx;
    out.dim = preLimDim;
    dimMul = 1;
  }

  // LAYER 4.8: Programmer Highlight + Lowlight (HL/LL · Non-Destruktif · Discharge Beam lockDim255 Guard!)
  let isHlNonSelDark = false;
  if (!skipEditorOverlays && typeof faderHighlight !== "undefined" && faderHighlight && !mixerPreviewSnap) {
    if (sel && sel.has(i)) {
      out.dim = 255;
      dimMul = 1;
      out.strobe = 0;
      if (f.type === "beam") {
        out.col = wheelWhiteDmx;
        out.gobo = 0; out.prism = 0; out.prot = 0; out.prism2 = 0; out.fx = 0;
      } else {
        out.r = 255; out.g = 255; out.b = 255; out.w = 255;
        if (f.type === "strobe") out.macro = 0;
      }
    } else {
      const llCfg = (state && state.lowlightCfg) ? state.lowlightCfg : null;
      const llKey = (llCfg && llCfg.colorKey) ? llCfg.colorKey : "blue";
      const llPct = llCfg ? clamp(Number(llCfg.levelPct ?? 20), 0, 50) : 20;
      const llEnabled = !!(llCfg && llCfg.enabled && llKey !== "off" && llPct > 0);
      const isDischargeBeam = !!(f.type === "beam" && prof && prof.lockDim255);

      if (!llEnabled || isDischargeBeam) {
        // Hardware Guard: Beam discharge (lockDim255 === true) TIDAK bisa diredupkan 20% fisik (>=15 = 255),
        // sehingga wajib dipadamkan ke 0 agar tidak bocor menyala terang 100% saat Lowlight!
        isHlNonSelDark = true;
        out.dim = 0;
        dimMul = 0;
        out.strobe = 0;
        out.ringDim = 0;
        out.ringCol = 0;
        out.ringFx = 0;
      } else {
        const llPre = (typeof LOWLIGHT_PRESETS !== "undefined" && LOWLIGHT_PRESETS[llKey])
          ? LOWLIGHT_PRESETS[llKey]
          : _LL_FALLBACK_BLUE;
        out.dim = Math.round(clamp(255 * (llPct / 100), 1, 255));
        dimMul = 1;
        out.strobe = 0;
        if (f.type === "beam") {
          // Moving Head LED non-lockDim255: redupkan halus dengan slot warna Lowlight aman
          out.col = rgbToNearestBeamWheelDmx(llPre.r, llPre.g, llPre.b, prof);
          out.gobo = 0; out.prism = 0; out.prot = 0; out.prism2 = 0; out.fx = 0;
          out.ringDim = 0; out.ringCol = 0; out.ringFx = 0;
        } else {
          out.r = llPre.r;
          out.g = llPre.g;
          out.b = llPre.b;
          out.w = llPre.w;
          if (f.type === "strobe") out.macro = 0;
        }
      }
    }
  }

  // LAYER 4.9: Patch Map Unit Identify Blink (2 detik kedip putih untuk cek fisik alamat lampu)
  if (!skipEditorOverlays && typeof dmxIdentify !== "undefined" && dmxIdentify && dmxIdentify.active) {
    const nowId = activeNowMs || performance.now();
    if (nowId < dmxIdentify.untilMs) {
      if (i === dmxIdentify.fxIdx) {
        const blinkOn = Math.floor(nowId / 180) % 2 === 0;
        out.dim = blinkOn ? 255 : 0;
        dimMul = 1;
        out.strobe = 0;
        if (f.type === "beam") { out.col = wheelWhiteDmx; out.gobo = 0; out.prism = 0; }
        else { out.r = 255; out.g = 255; out.b = 255; out.w = 255; if (f.type === "strobe") out.macro = 0; }
      }
    } else {
      dmxIdentify.active = false;
      dmxIdentify.fxIdx = -1;
    }
  }

  // LAYER 4.95: Non-Destructive Rig Calibration Quick Test (Tes Depan / Kanan / Atas di Tab Rig)
  if (!skipEditorOverlays && !isBlindPreview && typeof rigCalTest !== "undefined" && rigCalTest && rigCalTest.active && activeTab === "rig" && rigEditTab === "cal" && stageMode !== "edit" && f.type === "beam" && sel && sel.has(i)) {
    out.dim = 255;
    dimMul = 1;
    out.strobe = 0;
    out.col = wheelWhiteDmx;
    out.gobo = 0; out.prism = 0; out.prot = 0; out.prism2 = 0; out.fx = 0;
    if (rigCalTest.mode === "right") {
      out.pan = (f.mount === "standing") ? 102.5 : 152.5;
      out.tilt = 80;
    } else if (rigCalTest.mode === "up") {
      out.pan = 127.5;
      out.tilt = typeof applyTiltRaiseDelta === "function" ? applyTiltRaiseDelta(f, 80, 28) : 52;
    } else {
      out.pan = 127.5;
      out.tilt = 80;
    }
  }

  // LAYER 5: Safe Lamp / Motor Reset 5-sec Pulse
  if (!isBlindPreview && f.type === "beam" && safeCmdOverride.active) {
    if (safeCmdOverride.key === "reset") out.reset = safeCmdOverride.value;
    if (safeCmdOverride.key === "lamp") out.lamp = safeCmdOverride.value;
  }

  // LAYER 5.5: Momentary Show Impact (BO Hold · Build-Up · Drop Hit)
  const isBoHold = !skipStageTempFx && typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold");
  const isBuildUp = !skipStageTempFx && typeof isLiveImpactActive === "function" && isLiveImpactActive("buildup");
  const isDropHit = !skipStageTempFx && typeof isLiveImpactActive === "function" && isLiveImpactActive("drophit");

  if (isBuildUp && !isBoHold) {
    const bProg = clamp(((activeNowMs || performance.now()) - (liveImpactStartMs.buildup || activeNowMs)) / 3200, 0, 1);
    out.dim = Math.max(out.dim, Math.round(180 + 75 * bProg));
    out.strobe = Math.max(out.strobe || 0, Math.round(65 + 185 * bProg));
    dimMul = 1;
    if (f.type === "beam") out.tilt = typeof applyTiltRaiseDelta === "function" ? applyTiltRaiseDelta(f, out.tilt, 22 * bProg) : clamp(out.tilt - 22 * bProg, 0, 255);
    else if (f.type === "strobe") {
      if ((out.r + out.g + out.b + out.w) < 30) { out.r = 255; out.g = 255; out.b = 255; out.w = 255; }
      out.macro = 0;
    }
  } else if (isDropHit && !isBoHold) {
    out.dim = 255;
    dimMul = 1;
    if (f.type === "beam") {
      const tmpAim = calcAimScratch(f, f.x * 0.4, Math.max(1.2, state.aimY), (state.stage.depth / 2) + 1.4);
      out.pan = tmpAim.pan;
      out.tilt = tmpAim.tilt;
      out.prism = 210;
      out.prot = 145;
      out.strobe = 0;
    } else if (f.type === "strobe") {
      if ((out.r + out.g + out.b + out.w) < 30) { out.r = 255; out.g = 255; out.b = 255; out.w = 255; }
      out.strobe = 185;
      out.macro = 0;
    }
  }

  // LAYER 6: Momentary Flash / Bump (Highest Priority — Pierces Blackout & BO Hold!)
  const isBlinder = !skipStageTempFx && isFlashActive("blinder");
  const isStrobeFlash = !skipStageTempFx && isFlashActive("strobe");
  const isAiDropFlash = !skipStageTempFx && !!(aiAppliesHere && f.type === "beam" && state.aiDirector && state.aiDirector.auth && state.aiDirector.auth.dim !== false && activeNowMs < (aiDir.dropFlashUntilMs || 0));
  const isBeamHit = !skipStageTempFx && isFlashActive("beamhit") && f.type === "beam";
  const isFlashingThis = isBlinder || isStrobeFlash || isBeamHit;
  const isBoLive = !ignoreMaster && !isBlindPreview && !isFlashingThis && (blackout || isBoHold);
  const hasDimCh = !!(prof && prof.offs && prof.offs.dim > 0);

  // Live Mixer Rack (Scale/Limit + Mute + Hue/Sat + Group Strobe + Group Blinder) via Zero-Allocation O(1) LUT
  // - Seluruh modifier non-destruktif tunduk di bawah Safety Layer (Blackout, BO Hold, DMX Park & mapBeamDimmerDmx).
  // - Group Blinder mengikuti standar aman Layer 6 Flash (full white 255 + shutter open, dijepit gmCap & Dimmer Ceiling).
  _ensureGroupMasterLut();
  const gmValid = i >= 0 && i < _gmLutFxLen;
  const gmBlinder = !ignoreMaster && !isBlindPreview && !isBoLive && !isFlashingThis && _gmLutAnyBlinder && gmValid && _gmBlinderLut[i] === 1;
  const gmMute = !ignoreMaster && !isBlindPreview && !isFlashingThis && !gmBlinder && _gmLutAnyMute && gmValid && _gmMuteLut[i] === 1;
  const bypassGroupScale = ignoreMaster || isBlindPreview || isFlashingThis || gmBlinder || isDropHit || hasAnySuperCue;
  const bypassGroupLimit = ignoreMaster || isBlindPreview;
  const gmScale = (!bypassGroupScale && _gmLutAnyActive && gmValid) ? _gmScaleLut[i] : 1;
  const gmCap = (!bypassGroupLimit && _gmLutAnyLimit && gmValid) ? _gmCapLut[i] : 255;

  if (isAiDropFlash && !blackout && !isBoHold) {
    out.dim = 255;
    out.strobe = 0;
  }

  const isHlActiveNow = !skipEditorOverlays && typeof faderHighlight !== "undefined" && faderHighlight && !mixerPreviewSnap;
  const isIdentifyThis = !skipEditorOverlays && typeof dmxIdentify !== "undefined" && dmxIdentify && dmxIdentify.active && i === dmxIdentify.fxIdx;
  const effCeilCap = (!ignoreMaster && !isBlindPreview && !isFlashingThis && !isHlActiveNow && !isIdentifyThis && _limDimCeilDmx < 254.999)
    ? Math.min(gmCap, _limDimCeilDmx)
    : gmCap;

  // Non-destructive Group Hue Shift / Saturation & Group Strobe (tidak mutasi state.fx / Recipe!)
  if (!ignoreMaster && !isBlindPreview && !isFlashingThis && !gmBlinder && !isBoLive && !gmMute && !isSwopDark && !isHlNonSelDark && gmValid) {
    if (_gmLutAnyColor) {
      const gmHue = _gmHueLut[i];
      const gmSat = _gmSatLut[i];
      if (Math.abs(gmHue) > 0.5 || gmSat < 0.995) {
        if (f.type === "beam") {
          const curSlot = resolveBeamWheelSlot(out.col || 0, prof);
          const sRgb = (curSlot && curSlot.rgb) ? curSlot.rgb : [255, 255, 255];
          _applyHueSatToRgbScratch(sRgb[0], sRgb[1], sRgb[2], gmHue, gmSat);
          out.col = typeof rgbToBeamColDmxSmart === "function"
            ? rgbToBeamColDmxSmart(_gmRgbTmp[0], _gmRgbTmp[1], _gmRgbTmp[2], prof)
            : rgbToNearestBeamWheelDmx(_gmRgbTmp[0], _gmRgbTmp[1], _gmRgbTmp[2], prof);
        } else {
          _applyHueSatToRgbScratch(out.r ?? 0, out.g ?? 0, out.b ?? 0, gmHue, gmSat);
          out.r = _gmRgbTmp[0];
          out.g = _gmRgbTmp[1];
          out.b = _gmRgbTmp[2];
          if (f.type === "strobe") out.macro = 0;
        }
      }
    }
    if (_gmLutAnyStrobe && _gmStrobeLut[i] > 0) {
      out.strobe = _gmStrobeLut[i];
      if (f.type === "strobe") out.macro = 0;
    }
  }

  let finalDim;
  if (isFlashingThis) finalDim = Math.round(clamp(Math.min(255, gmCap), 0, 255));
  else if (isBoHold || (!ignoreMaster && !isBlindPreview && blackout)) finalDim = 0;
  else if (gmBlinder) finalDim = Math.round(clamp(Math.min(255, effCeilCap), 0, 255));
  else if (gmMute) finalDim = 0;
  else if (isDropHit) finalDim = Math.round(clamp(Math.min(255 * masterFactor, effCeilCap), 0, 255));
  else if (isSwopDark) finalDim = 0;
  else finalDim = Math.round(clamp(Math.min(out.dim * dimMul * masterFactor * gmScale, effCeilCap), 0, 255));

  let shutterOverride = null;
  if (isStrobeFlash) shutterOverride = finalDim > 0 ? "fast" : "closed";
  else if (isBlinder || isBeamHit || gmBlinder) shutterOverride = finalDim > 0 ? "open" : "closed";
  else if (isBoLive || gmMute || (!hasDimCh && finalDim <= 0) || (f.type === "beam" && finalDim <= 0 && (_mibFlagScratch.dark || isSwopDark || isHlNonSelDark || liveOverride.look === "park"))) shutterOverride = "closed";

  const lim = applyPanTiltLimiter(f, out.pan, out.tilt, i);

  const forceWhite = isBlinder || isStrobeFlash || gmBlinder;
  const isNonBeamDark = f.type !== "beam" && (isBoLive || gmMute || isSwopDark);
  const ringDark = !isFlashingThis && !gmBlinder && (isSwopDark || gmMute || (!isBlindPreview && (blackout || isBoHold)) || masterFactor <= 0 || gmScale <= 0 || effCeilCap <= 0 || isHlNonSelDark);
  const finalRingDim = ringDark ? 0 : Math.round(clamp(Math.min((out.ringDim || 0) * masterFactor * gmScale, effCeilCap), 0, 255));
  const finalStrobe = (finalDim <= 0 || gmBlinder) ? 0 : Math.round(out.strobe || 0);

  const _res = {
    dim: finalDim,
    pan: lim.pan,
    tilt: lim.tilt,
    col: forceWhite ? wheelWhiteDmx : Math.round(out.col || 0),
    r: forceWhite ? 255 : (isNonBeamDark ? 0 : Math.round(out.r ?? 255)),
    g: forceWhite ? 255 : (isNonBeamDark ? 0 : Math.round(out.g ?? 255)),
    b: forceWhite ? 255 : (isNonBeamDark ? 0 : Math.round(out.b ?? 255)),
    w: forceWhite ? ((f.type === "par" || f.type === "strobe") ? 255 : 0) : (isNonBeamDark ? 0 : Math.round(out.w ?? 0)),
    strobe: finalStrobe,
    gobo: forceWhite ? 0 : Math.round(out.gobo || 0),
    prism: forceWhite ? 0 : Math.round(out.prism || 0),
    prot: forceWhite ? 0 : Math.round(out.prot || 0),
    prism2: forceWhite ? 0 : Math.round(out.prism2 || 0),
    fx: forceWhite ? 0 : Math.round(out.fx || 0),
    zoom: Math.round(out.zoom || 0),
    focus: Math.round(out.focus ?? 128),
    ptSpeed: Math.round(out.ptSpeed || 0),
    reset: Math.round(out.reset || 0),
    lamp: Math.round(out.lamp || 0),
    ringDim: finalRingDim,
    ringCol: ringDark ? 0 : Math.round(out.ringCol || 0),
    ringFx: ringDark ? 0 : Math.round(out.ringFx || 0),
    macro: (forceWhite || isNonBeamDark) ? 0 : Math.round(out.macro || 0),
    speed: Math.round(out.speed || 0),
    aux1: Math.round(out.aux1 || 0),
    rawCh: Array.isArray(out.rawCh) ? out.rawCh : (Array.isArray(f.rawCh) ? f.rawCh : undefined),
    shutterOverride,
    isBlinder,
    isStrobeFlash,
    isBeamHit,
    isFlashingThis,
    _ptLimited: true
  };
  if (useFrameCache) _effFrameCache[i] = _res;
  return _res;
}

