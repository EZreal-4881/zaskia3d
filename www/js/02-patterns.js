"use strict";
/* ============================================================================
   Zaskia3D — 02-patterns.js: 40 Movement Patterns, Chase Engine, Kinematics & Aim Math
   ============================================================================ */

/* ============================================================================
   2. 40 MOVEMENT PATTERNS (30 ORIGINAL + 10 POPULAR CONCERT PATTERNS)
   ============================================================================ */
const tri = (x) => (2 / Math.PI) * Math.asin(Math.sin(x));
const hash01 = (k) => {
  const x = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const phase01 = (p) => (((p / (2 * Math.PI)) % 1) + 1) % 1;

const PATTERNS_DEF = {
  // --- 10 Pola Konser Populer Baru (Zaskia3D) ---
  ballyhoo:  ["★ Ballyhoo (Konser)",     (p) => [0.75 * Math.sin(p) + 0.25 * Math.cos(2 * p), 0.65 * Math.sin(1.5 * p + 0.6) + 0.35 * Math.cos(3 * p)]],
  crowdscan: ["★ Crowd Scan (Penonton)", (p) => [Math.sin(p), 0.55 + 0.30 * Math.sin(2 * p)]],
  skysearch: ["★ Sky Searchlight",       (p) => [0.85 * Math.sin(p), -0.65 + 0.28 * Math.cos(2 * p)]],
  fansweep:  ["★ Fan Sweep (Kipas)",     (p) => [Math.sin(p), -0.25 + 0.45 * Math.cos(p)]],
  crossx:    ["★ Cross X-Sweep",         (p) => [tri(p), tri(p) * (phase01(p) < 0.5 ? 1 : -1)]],
  tiltwave:  ["★ Tilt Wave (Ombak)",     (p) => [0.15 * Math.sin(p), Math.sin(p)]],
  vwing:     ["★ V-Wing Pulse",          (p) => { const s = Math.sin(p); return [s, Math.abs(s) * 1.4 - 0.7, 0.35 + 0.65 * Math.abs(s)]; }],
  fig8tilt:  ["★ Figure-8 Rebah",        (p) => [Math.sin(p), 0.55 * Math.sin(2 * p)]],
  beatkick:  ["★ Beat Kick (Bass)",      (p) => { const u = phase01(p); const kick = u < 0.22 ? (u / 0.22) : Math.max(0, 1 - (u - 0.22) / 0.45); return [0.25 * Math.sin(p), -0.7 + 1.5 * kick, 0.25 + 0.75 * kick]; }],
  helix:     ["★ Symmetry Helix",        (p) => [Math.cos(p) * (0.5 + 0.5 * Math.sin(2 * p)), Math.sin(p)]],
  // --- 30 Pola Original ---
  flyout:    ["Fly-Out (Dimmer Sync)",   (p) => {
    const u = phase01(p);
    if (u < 0.68) {
      const t = u / 0.68;
      const fade = Math.min(clamp(t / 0.08, 0, 1), clamp((1 - t) / 0.08, 0, 1));
      return [0, -1 + 2 * t, fade];
    }
    const r = (u - 0.68) / 0.32;
    return [0, 1 - 2 * r, 0];
  }],
  dropslam:  ["Drop Slam (Sawtooth)",    (p) => {
    const u = phase01(p);
    if (u < 0.18) { const t = u / 0.18; return [0, 1 - 2 * (t * t)]; }
    const t = (u - 0.18) / 0.82;
    return [0, -1 + 2 * t];
  }],
  snap2:     ["2-Point Snap",            (p) => { const s = phase01(p + 1e-6) < 0.5 ? -1 : 1; return [s, s * 0.65]; }],
  snap4:     ["4-Point Snap",            (p) => { const k = Math.floor(phase01(p + 1e-6) * 4) % 4; return [[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7]][k]; }],
  cancan:    ["Can-Can (Ganjil-Genap)",  (p) => { const s = Math.sin(p); return [0, s, s >= 0 ? (0.35 + 0.65 * s) : 0.12]; }],
  circle:    ["Lingkaran",               (p) => [Math.cos(p), Math.sin(p)]],
  eight:     ["Angka 8",                 (p) => [Math.sin(p), Math.sin(2 * p) * 0.6]],
  sweep:     ["Sapu kiri-kanan",         (p) => [Math.sin(p), 0]],
  nod:       ["Goyang atas-bawah",       (p) => [0, Math.sin(p)]],
  rand:      ["Acak halus",              (p) => [0.6 * Math.sin(p) + 0.4 * Math.sin(2 * p + 1), 0.6 * Math.sin(2 * p + 2) + 0.4 * Math.sin(3 * p)]],
  tria:      ["Segitiga",                (p) => [tri(p), 0]],
  sq:        ["Kotak",                   (p) => [clamp(1.5 * Math.cos(p), -1, 1), clamp(1.5 * Math.sin(p), -1, 1)]],
  dia:       ["Belah ketupat",           (p) => [tri(p), tri(p + Math.PI / 2)]],
  spi:       ["Spiral",                  (p) => { const r = 0.5 + 0.5 * Math.sin(p); return [r * Math.cos(4 * p), r * Math.sin(4 * p)]; }],
  ros3:      ["Bunga 3 kelopak",         (p) => { const r = Math.cos(3 * p); return [r * Math.cos(p), r * Math.sin(p)]; }],
  ros2:      ["Bunga 4 kelopak",         (p) => { const r = Math.cos(2 * p); return [r * Math.cos(p), r * Math.sin(p)]; }],
  l32:       ["Lissajous 3:2",           (p) => [Math.sin(3 * p), Math.sin(2 * p)]],
  l34:       ["Lissajous 3:4",           (p) => [Math.sin(3 * p + 0.5), Math.sin(4 * p)]],
  hrt:       ["Hati",                    (p) => [Math.pow(Math.sin(p), 3), (13 * Math.cos(p) - 5 * Math.cos(2 * p) - 2 * Math.cos(3 * p) - Math.cos(4 * p)) / 16]],
  zig:       ["Zigzag",                  (p) => [tri(p), tri(6 * p) * 0.5]],
  wav:       ["Gelombang",               (p) => [Math.sin(p), 0.5 * Math.sin(3 * p)]],
  stp:       ["Loncat bertahap",         (p) => [Math.floor(phase01(p) * 5) / 2 - 1, 0]],
  bnc:       ["Memantul",                (p) => [tri(p), 1 - 2 * Math.abs(Math.sin(2 * p))]],
  plz:       ["Detak",                   (p) => [0, 2 * Math.pow(Math.abs(Math.sin(p / 2)), 6) - 1]],
  pen:       ["Ayunan",                  (p) => [Math.sin(p), 0.5 * Math.abs(Math.sin(p)) - 0.25]],
  dg1:       ["Diagonal naik",           (p) => [Math.sin(p), Math.sin(p)]],
  dg2:       ["Diagonal turun",          (p) => [Math.sin(p), -Math.sin(p)]],
  str:       ["Bintang 5",               (p) => { const r = 0.6 + 0.4 * Math.cos(5 * p); return [r * Math.cos(p), r * Math.sin(p)]; }],
  rnj:       ["Loncat acak",             (p) => { const k = Math.floor(phase01(p) * 6); return [hash01(k) * 2 - 1, hash01(k + 50) * 2 - 1]; }],
  v8:        ["Angka 8 tegak",           (p) => [Math.sin(2 * p) * 0.6, Math.sin(p)]]
};


/* ============================================================================
   4. KINEMATICS, 40 PATTERNS, FIXED CHASE (BEAM/PAR/STROBE) & STROBE MOD
   ============================================================================ */
function getEffectivePeriodSec() {
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.25, (state.pp.beats || 4) * beatSec);
  }
  return Math.max(0.5, state.pp.period || 4);
}

function hexToRgb(hex) {
  const clean = (hex || "#ffffff").replace("#", "");
  const n = parseInt(clean.length === 6 ? clean : "ffffff", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hslToRgb255(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  const hh = h * 6;
  if (hh < 1) { r1 = c; g1 = x; }
  else if (hh < 2) { r1 = x; g1 = c; }
  else if (hh < 3) { g1 = c; b1 = x; }
  else if (hh < 4) { g1 = x; b1 = c; }
  else if (hh < 5) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

function getChasePeriodSec() {
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.125, (state.chase.beats || 2) * beatSec);
  }
  return Math.max(0.2, state.chase.period || 2);
}

function evalBeamFxForFixture(fxIdx, rank, totalCount, tmSec) {
  const def = PATTERNS_DEF[state.pp.type] || PATTERNS_DEF.ballyhoo;
  const period = getEffectivePeriodSec();
  const dir = state.pp.rev ? -1 : 1;
  const f = state.fx[fxIdx];

  const mirrorOn = !!state.pp.mirror && totalCount > 1;
  const phaseRank = mirrorOn ? Math.min(rank, totalCount - 1 - rank) : rank;
  const phaseDenom = mirrorOn ? Math.max(1, Math.ceil(totalCount / 2)) : Math.max(1, totalCount);

  let phase = 2 * Math.PI * (dir * (tmSec / period) + (state.pp.spread / 100) * (phaseRank / phaseDenom));
  if ((state.pp.type === "cancan" || state.pp.type === "helix") && rank % 2 === 1) {
    phase += Math.PI;
  }

  const res = def[1](phase);
  let a = res[0];
  const b = res[1];
  const dimMul = res.length >= 3 ? clamp(res[2], 0, 1) : 1;

  if (mirrorOn && f) {
    const isRightSide = Math.abs(f.x) > 0.05 ? (f.x > 0.05) : (rank >= totalCount / 2);
    if (isRightSide) a = -a;
  }

  return {
    panOff: a * state.pp.size * 0.5,
    tiltOff: b * state.pp.size,
    dimMul
  };
}

/**
 * FIXED: Chase sekarang mendukung Beam Saja, Semua Lampu, Par+Strobe, Par Saja, dan Strobe Saja!
 */
function getChaseTargetIndices() {
  const t = state.chase.target;
  if (typeof t === "string" && t.startsWith("grp:")) {
    const gid = t.slice(4);
    const grp = (state.customGroups || []).find((g) => g.id === gid);
    if (!grp) return [];
    return grp.indices
      .filter((i) => state.fx[i])
      .sort((a, b) => state.fx[a].x - state.fx[b].x || a - b);
  }
  return state.fx
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => {
      if (t === "all") return true;
      if (t === "both") return f.type === "par" || f.type === "strobe";
      return f.type === t;
    })
    .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
    .map((o) => o.i);
}

function evalChaseForFixture(fxIdx, tmSec, forceActive = false) {
  if (!forceActive && !chaseRunning) return null;
  const f = state.fx[fxIdx];
  if (!f) return null;

  const list = getChaseTargetIndices();
  const rank = list.indexOf(fxIdx);
  if (rank < 0) return null;

  const n = list.length;
  const period = getChasePeriodSec();
  let u;
  if (micBeat.active && micBeat.action === "chase" && !forceActive) {
    u = ((micBeat.manualChaseStep % Math.max(1, n)) + 0.01) / Math.max(1, n);
  } else {
    u = phase01(2 * Math.PI * (tmSec / period));
  }

  // 1. Dimmer Chase
  let dimMul = 1;
  const dm = state.chase.dimMode;
  if (dm === "chase_lr") {
    const slot = Math.floor((u + 1e-6) * n) % n;
    dimMul = rank === slot ? 1 : 0.03;
  } else if (dm === "chase_rl") {
    const slot = (n - 1) - (Math.floor((u + 1e-6) * n) % n);
    dimMul = rank === slot ? 1 : 0.03;
  } else if (dm === "wings_in" || dm === "wings_out") {
    const half = Math.max(1, Math.ceil(n / 2));
    const symRank = Math.min(rank, n - 1 - rank);
    const rawSlot = Math.floor((u + 1e-6) * half) % half;
    const slot = dm === "wings_in" ? rawSlot : (half - 1 - rawSlot);
    dimMul = symRank === slot ? 1 : 0.03;
  } else if (dm === "odd_even") {
    const step = Math.floor((u + 1e-6) * 2) % 2;
    dimMul = (rank % 2 === step) ? 1 : 0.03;
  } else if (dm === "sparkle") {
    const tick = Math.floor(tmSec / Math.max(0.08, period / 4));
    const p1 = Math.floor(hash01(tick * 37.13) * n);
    const p2 = n >= 6 ? Math.floor(hash01(tick * 91.7 + 11) * n) : -1;
    dimMul = (rank === p1 || rank === p2) ? 1 : 0.0;
  }

  // 2. Color Chase (RGBW untuk Par/Strobe + Mapping Color Wheel otomatis untuk Beam!)
  let rgbw = null;
  let beamCol = null;
  const cm = state.chase.colMode;
  if (cm === "swap2") {
    const step = Math.floor((u + 1e-6) * 2) % 2;
    const useA = (rank % 2 === step);
    const [r, g, b] = hexToRgb(useA ? state.chase.colA : state.chase.colB);
    rgbw = [r, g, b, 0];
    if (f.type === "beam") beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
  } else if (cm === "rainbow") {
    const hue = (u + rank / Math.max(1, n)) % 1;
    const [r, g, b] = hslToRgb255(hue, 1, 0.5);
    rgbw = [r, g, b, 0];
    if (f.type === "beam") beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
  }

  return { dimMul, rgbw, beamCol };
}

function strobeMod(val, tmSec, idx) {
  if (val < 10) return 1;
  const bpmMul = state.bpmSync ? (state.bpm / 120) : 1;
  if (val < 100) {
    const hz = (1 + ((val - 10) / 89) * 19) * bpmMul;
    return ((tmSec * hz + idx * 0.19) % 1) < 0.42 ? 1 : 0;
  }
  if (val < 180) {
    const hz = (0.5 + ((val - 100) / 79) * 3.5) * bpmMul;
    return 0.5 + 0.5 * Math.sin(2 * Math.PI * (tmSec * hz + idx * 0.13));
  }
  const hz = (2 + ((val - 180) / 75) * 14) * bpmMul;
  return hash01(Math.floor(tmSec * hz) + idx * 97) < 0.48 ? 1 : 0;
}

function fillBaseQuaternion(f, outQuat, tmpQuat) {
  outQuat.setFromAxisAngle(_axisY, (f.baseYaw || 0) * DEG2RAD);
  if (f.mount === "standing") {
    tmpQuat.setFromAxisAngle(_axisZ, Math.PI);
    outQuat.multiply(tmpQuat);
  }
  return outQuat;
}

function aimFixtureAtPoint(f, tx, ty, tz) {
  const yawRad = (f.baseYaw || 0) * DEG2RAD;
  const standing = f.mount === "standing";
  const hx = f.x;
  const hy = f.y + (standing ? 0.16 : -0.16);
  const hz = f.z;
  const vx = tx - hx, vy = ty - hy, vz = tz - hz;
  const len = Math.hypot(vx, vy, vz);
  if (len < 1e-4) return;

  let dx = vx / len, dy = vy / len, dz = vz / len;
  const cy = Math.cos(-yawRad), sy = Math.sin(-yawRad);
  let lx = dx * cy + dz * sy;
  let ly = dy;
  let lz = -dx * sy + dz * cy;
  if (standing) { lx = -lx; ly = -ly; }

  const tBase = Math.acos(clamp(-ly, -1, 1));
  if (Math.sin(tBase) < 1e-4) { f.tilt = 127.5; return; }

  const pBase = Math.atan2(-lx, -lz);
  const panRange = f.panRange || 540;
  const tiltRange = f.tiltRange || 270;
  const maxPanRad = (panRange / 2) * DEG2RAD;
  const maxTiltRad = (tiltRange / 2) * DEG2RAD;

  const candidates = [
    [pBase, tBase],
    [pBase - 2 * Math.PI, tBase],
    [pBase + 2 * Math.PI, tBase],
    [pBase + Math.PI, -tBase],
    [pBase - Math.PI, -tBase]
  ];

  let bestP = pBase, bestT = clamp(tBase, -maxTiltRad, maxTiltRad), bestScore = Infinity;
  for (let c = 0; c < candidates.length; c++) {
    const cp = candidates[c][0], ct = candidates[c][1];
    if (Math.abs(cp) <= maxPanRad + 1e-4 && Math.abs(ct) <= maxTiltRad + 1e-4) {
      const score = Math.abs(cp);
      if (score < bestScore) { bestScore = score; bestP = cp; bestT = ct; }
    }
  }

  f.pan = clamp(((bestP * RAD2DEG) / panRange + 0.5) * 255, 0, 255);
  f.tilt = clamp(((bestT * RAD2DEG) / tiltRange + 0.5) * 255, 0, 255);
}

function evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, ppCfg) {
  const def = PATTERNS_DEF[ppCfg.type] || PATTERNS_DEF.ballyhoo;
  const beatSec = 60 / clamp(state.bpm, 40, 240);
  const period = state.bpmSync ? Math.max(0.25, (ppCfg.beats || 4) * beatSec) : Math.max(0.5, ppCfg.period || 4);
  const dir = ppCfg.rev ? -1 : 1;
  const f = state.fx[fxIdx];
  const mirrorOn = !!ppCfg.mirror && totalCount > 1;
  const phaseRank = mirrorOn ? Math.min(rank, totalCount - 1 - rank) : rank;
  const phaseDenom = mirrorOn ? Math.max(1, Math.ceil(totalCount / 2)) : Math.max(1, totalCount);
  let phase = 2 * Math.PI * (dir * (tmSec / period) + ((ppCfg.spread || 0) / 100) * (phaseRank / phaseDenom));
  if ((ppCfg.type === "cancan" || ppCfg.type === "helix") && rank % 2 === 1) phase += Math.PI;
  const res = def[1](phase);
  let a = res[0];
  const b = res[1];
  const dimMul = res.length >= 3 ? clamp(res[2], 0, 1) : 1;
  if (mirrorOn && f) {
    const isRightSide = Math.abs(f.x) > 0.05 ? (f.x > 0.05) : (rank >= totalCount / 2);
    if (isRightSide) a = -a;
  }
  return { panOff: a * (ppCfg.size || 40) * 0.5, tiltOff: b * (ppCfg.size || 40), dimMul };
}

function evalCustomChaseForFixture(fxIdx, tmSec, chCfg) {
  const f = state.fx[fxIdx];
  if (!f || !chCfg) return null;
  const t = chCfg.target || "beam";
  let list;
  if (typeof t === "string" && t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    list = grp ? grp.indices.filter((idx) => state.fx[idx]).sort((a, b) => state.fx[a].x - state.fx[b].x || a - b) : [];
  } else {
    list = state.fx
      .map((x, idx) => ({ f: x, i: idx }))
      .filter(({ f: x }) => t === "all" ? true : (t === "both" ? (x.type === "par" || x.type === "strobe") : x.type === t))
      .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
      .map((o) => o.i);
  }
  const rank = list.indexOf(fxIdx);
  if (rank < 0) return null;
  const n = list.length;
  const beatSec = 60 / clamp(state.bpm, 40, 240);
  const period = state.bpmSync ? Math.max(0.125, (chCfg.beats || 2) * beatSec) : Math.max(0.2, chCfg.period || 2);
  const u = phase01(2 * Math.PI * (tmSec / period));
  let dimMul = 1;
  const dm = chCfg.dimMode || "none";
  if (dm === "chase_lr") dimMul = rank === (Math.floor((u + 1e-6) * n) % n) ? 1 : 0.03;
  else if (dm === "chase_rl") dimMul = rank === ((n - 1) - (Math.floor((u + 1e-6) * n) % n)) ? 1 : 0.03;
  else if (dm === "wings_in" || dm === "wings_out") {
    const half = Math.max(1, Math.ceil(n / 2));
    const symRank = Math.min(rank, n - 1 - rank);
    const rawSlot = Math.floor((u + 1e-6) * half) % half;
    dimMul = symRank === (dm === "wings_in" ? rawSlot : (half - 1 - rawSlot)) ? 1 : 0.03;
  } else if (dm === "odd_even") dimMul = (rank % 2 === (Math.floor((u + 1e-6) * 2) % 2)) ? 1 : 0.03;
  else if (dm === "sparkle") {
    const tick = Math.floor(tmSec / Math.max(0.08, period / 4));
    dimMul = rank === Math.floor(hash01(tick * 37.13) * n) ? 1 : 0.0;
  }
  let rgbw = null, beamCol = null;
  const cm = chCfg.colMode || "none";
  if (cm === "swap2") {
    const useA = (rank % 2 === (Math.floor((u + 1e-6) * 2) % 2));
    const [r, g, b] = hexToRgb(useA ? (chCfg.colA || "#ffffff") : (chCfg.colB || "#00e5ff"));
    rgbw = [r, g, b, 0];
    if (f.type === "beam") beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
  } else if (cm === "rainbow") {
    const [r, g, b] = hslToRgb255((u + rank / Math.max(1, n)) % 1, 1, 0.5);
    rgbw = [r, g, b, 0];
    if (f.type === "beam") beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
  }
  return { dimMul, rgbw, beamCol };
}

