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
  v8:        ["Angka 8 tegak",           (p) => [Math.sin(2 * p) * 0.6, Math.sin(p)]],
  // --- 20 Pola Populer Beam Baru (v7.5.0 · Total 60 Pola Beam) ---
  koploswing:["★ Koplo Kendang Swing",   (p) => { const u = phase01(p); const s = Math.sin(p) + 0.35 * Math.sin(3 * p); return [clamp(s * 0.85, -1, 1), -0.25 + 0.55 * Math.abs(Math.sin(2 * p)), u % 0.5 < 0.28 ? 1 : 0.42]; }],
  sawerfan:  ["★ Dangdut Sawer Fan",     (p) => [Math.sin(p) * (0.45 + 0.55 * Math.abs(Math.cos(p * 0.5))), 0.15 + 0.55 * Math.cos(p)]],
  dblcross:  ["★ Double Cross Pulse",    (p) => { const x = tri(p), y = tri(2 * p); const hit = 1 - Math.min(1, Math.abs(x) * 1.4); return [x, y * 0.75, 0.38 + 0.62 * hit]; }],
  skyfount:  ["★ Sky Fountain",          (p) => { const u = phase01(p); if (u < 0.35) { const t = u / 0.35; return [0, 0.8 - 1.7 * t, 0.4 + 0.6 * t]; } const t = (u - 0.35) / 0.65; return [Math.sin(t * Math.PI) * 0.95, -0.9 + 1.7 * (t * t), 1 - 0.55 * t]; }],
  lowsweep:  ["★ Stage Sweeper Low",     (p) => [Math.sin(p), 0.58 + 0.20 * Math.cos(2 * p)]],
  diamond4:  ["★ Diamond Lock 4",        (p) => { const k = Math.floor(phase01(p + 1e-6) * 4) % 4; return [[0, -0.85], [0.95, 0], [0, 0.85], [-0.95, 0]][k]; }],
  infwings:  ["★ Infinity Wings",        (p) => [Math.cos(p), 0.52 * Math.sin(2 * p)]],
  lasercage: ["★ Laser Cage",            (p) => { const k = Math.floor(phase01(p) * 8) % 8; const pts = [[-0.9,-0.8],[-0.9,0.8],[-0.3,0.8],[-0.3,-0.8],[0.3,-0.8],[0.3,0.8],[0.9,0.8],[0.9,-0.8]]; return pts[k]; }],
  penddrop:  ["★ Pendulum Drop",         (p) => { const s = Math.sin(p); return [Math.sign(s) * Math.pow(Math.abs(s), 0.65), -0.45 + 0.95 * (1 - Math.abs(s))]; }],
  vortex:    ["★ Vortex Spin",           (p) => { const r = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p)); return [r * Math.cos(3 * p), r * Math.sin(3 * p)]; }],
  crowdwave: ["★ Crowd Wave",            (p) => [0.35 * Math.sin(p), 0.32 + 0.58 * Math.sin(p)]],
  xclap:     ["★ X-Clap Snap",           (p) => { const u = phase01(p); const open = u < 0.45 ? 1 : -0.85; return [open, u < 0.45 ? -0.35 : 0.45, u < 0.22 || (u >= 0.45 && u < 0.67) ? 1 : 0.3]; }],
  horizscan: ["★ Horizon Scan",          (p) => [Math.sin(p) * 0.95, 0.18 * Math.sin(2 * p)]],
  vertsaw:   ["★ Vertical Saw",          (p) => { const u = phase01(p); if (u < 0.25) return [0, 0.9 - (u / 0.25) * 1.8, 1]; const t = (u - 0.25) / 0.75; return [0, -0.9 + t * 1.8, clamp(1 - t * 0.85, 0.1, 1)]; }],
  catwalk:   ["★ Catwalk Chase",         (p) => [0.18 * Math.sin(2 * p), -0.65 + 1.45 * (0.5 + 0.5 * Math.sin(p))]],
  trussbnc:  ["★ Truss Bounce",          (p) => [0.45 * tri(p), -0.85 + 1.7 * Math.abs(Math.sin(2 * p))]],
  figsflow:  ["★ Figure-S Flow",         (p) => [0.75 * Math.sin(p) * Math.cos(p * 0.5), 0.75 * Math.cos(p)]],
  sniper:    ["★ Random Sniper",         (p) => { const k = Math.floor(phase01(p) * 8); const sub = (phase01(p) * 8) % 1; return [hash01(k * 7.3) * 1.8 - 0.9, hash01(k * 13.7 + 19) * 1.6 - 0.8, sub < 0.72 ? 1 : 0.18]; }],
  crownarch: ["★ Crown Arch",            (p) => { const x = tri(p); return [x, -0.75 + 0.85 * (1 - x * x) + 0.25 * Math.cos(3 * p)]; }],
  finaleexp: ["★ Finale Explosion",      (p) => [Math.sin(p) * 0.98, Math.cos(2 * p) * 0.92, 0.45 + 0.55 * Math.abs(Math.sin(2 * p))]]
};

const BEAM_PAT_GROUPS = {
  pop:  ["ballyhoo", "flyout", "dropslam", "cancan", "crowdscan", "fansweep", "koploswing", "sawerfan", "dblcross", "skyfount", "infwings", "crowdwave", "xclap", "finaleexp"],
  hype: ["flyout", "dropslam", "beatkick", "snap2", "snap4", "cancan", "koploswing", "dblcross", "lasercage", "xclap", "vertsaw", "trussbnc", "sniper", "finaleexp", "crossx", "bnc", "rnj"],
  slow: ["tiltwave", "skysearch", "fansweep", "lowsweep", "horizscan", "catwalk", "figsflow", "crownarch", "penddrop", "vwing", "circle", "eight", "sweep", "nod", "rand", "pen", "wav"],
  geo:  ["circle", "eight", "v8", "fig8tilt", "helix", "diamond4", "vortex", "tria", "sq", "dia", "spi", "ros3", "ros2", "l32", "l34", "hrt", "zig", "stp", "plz", "dg1", "dg2", "str", "sawerfan", "skyfount", "infwings"]
};

/* ============================================================================
   2B. 20 POPULAR PAR LED PATTERNS (WASH / DANGDUT-PARTY / COLOR EFFECTS)
   ============================================================================ */
function lerpRgb(c1, c2, t) {
  const k = clamp(t, 0, 1);
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k)
  ];
}

const PAR_PATTERNS_DEF = {
  // Halus / Wash
  warm_breath:   { name: "Warm Breathing",        cat: "wash"  },
  sunset_fade:   { name: "Sunset Fade",           cat: "wash"  },
  ocean_wave:    { name: "Ocean Wave",            cat: "wash"  },
  pastel_dream:  { name: "Pastel Dream",          cat: "wash"  },
  fire_flicker:  { name: "Fire Flicker",          cat: "wash"  },
  gold_shimmer:  { name: "Gold Shimmer",          cat: "wash"  },
  center_pulse:  { name: "Center Spotlight Pulse",cat: "wash"  },
  // Dangdut / Party
  koplo_bounce:  { name: "Koplo Dual-Bounce",     cat: "party" },
  odd_even_pun:  { name: "Odd-Even Punch",        cat: "party" },
  wings_in:      { name: "Wings Wash In",         cat: "party" },
  wings_out:     { name: "Wings Wash Out",        cat: "party" },
  knight_scan:   { name: "Knight Rider Scan",     cat: "party" },
  bass_pump:     { name: "Bass Dimmer Pump",      cat: "party" },
  party_slam:    { name: "Party Color Slam",      cat: "party" },
  // Efek Warna
  rainbow_run:   { name: "Dangdut Rainbow Run",   cat: "color" },
  police_flash:  { name: "Police Dual Flash",     cat: "color" },
  sparkle_twin:  { name: "Sparkle Twinkle",       cat: "color" },
  tri_carousel:  { name: "Tri-Color Carousel",    cat: "color" },
  curtain_wipe:  { name: "Curtain Wipe L→R",      cat: "color" },
  neon_cyber:    { name: "Neon Cyber Swap",       cat: "color" }
};

function getParEffectivePeriodSec(cfg = null) {
  const c = cfg || (state && state.ppPar) || { period: 4, beats: 4 };
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.25, (c.beats || 4) * beatSec);
  }
  return Math.max(0.4, c.period || 4);
}

function computeMatricksRank(rank, totalCount, cfg) {
  const n = Math.max(1, totalCount);
  let r = clamp(rank, 0, n - 1);
  if (cfg && cfg.shuffle && n > 1) {
    const seed = Math.max(1, Number(cfg.shuffleSeed) || 1);
    const order = [];
    for (let k = 0; k < n; k++) order.push({ k, h: hash01(k * 17.31 + seed * 91.73) });
    order.sort((a, b) => a.h - b.h);
    r = order.findIndex((o) => o.k === r);
    if (r < 0) r = 0;
  }
  const blk = (cfg && [1, 2, 4].includes(Number(cfg.block))) ? Number(cfg.block) : 1;
  let effN = n;
  if (blk > 1) {
    r = Math.floor(r / blk);
    effN = Math.max(1, Math.ceil(n / blk));
  }
  const grp = (cfg && [2, 3, 4].includes(Number(cfg.group))) ? Number(cfg.group) : 0;
  if (grp >= 2) {
    r = r % grp;
    effN = Math.min(effN, grp);
  }
  if (cfg && cfg.mirror && effN > 1) {
    r = Math.min(r, effN - 1 - r);
    effN = Math.max(1, Math.ceil(effN / 2));
  }
  return { phaseRank: r, phaseDenom: Math.max(1, effN) };
}

function computeDirectedCyclePos(rawCycles, dirMode, revFallback = false) {
  const m = ["fwd", "rev", "bounce"].includes(dirMode) ? dirMode : (revFallback ? "rev" : "fwd");
  if (m === "rev") return -rawCycles;
  if (m === "bounce") {
    const t = ((rawCycles % 2) + 2) % 2;
    return t <= 1 ? t : (2 - t);
  }
  return rawCycles;
}

function evalParPatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null) {
  const c = cfg || (state && state.ppPar) || { type: "warm_breath", intensity: 100, period: 4, beats: 4, spread: 25, rev: false, dirMode: "fwd", colA: "#ff7a14", colB: "#00e5ff" };
  const mt = computeMatricksRank(rank, totalCount, c);
  const n = mt.phaseDenom;
  const effRank = mt.phaseRank;
  const period = getParEffectivePeriodSec(c);
  const cyc = computeDirectedCyclePos(tmSec / period, c.dirMode, !!c.rev);
  const spreadOff = ((c.spread || 0) / 100) * (effRank / n);
  const u = phase01(2 * Math.PI * (cyc + spreadOff));
  const uSync = phase01(2 * Math.PI * cyc);
  rank = effRank;
  const intScale = clamp((c.intensity ?? 100) / 100, 0.1, 1);
  const cA = hexToRgb(c.colA || "#ff7a14");
  const cB = hexToRgb(c.colB || "#00e5ff");
  const tp = c.type || "warm_breath";

  let r = cA[0], g = cA[1], b = cA[2], w = 0, dimMul = 1;

  if (tp === "warm_breath") {
    const br = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2));
    r = 255; g = 185; b = 85; w = Math.round(180 * br); dimMul = br;
  } else if (tp === "sunset_fade") {
    const stops = [[255, 110, 15], [255, 25, 45], [155, 25, 235], [20, 75, 255]];
    const pos = u * stops.length;
    const i0 = Math.floor(pos) % stops.length;
    const i1 = (i0 + 1) % stops.length;
    [r, g, b] = lerpRgb(stops[i0], stops[i1], pos - Math.floor(pos));
  } else if (tp === "ocean_wave") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    [r, g, b] = lerpRgb([15, 65, 255], [0, 235, 255], k);
    dimMul = 0.45 + 0.55 * k;
  } else if (tp === "pastel_dream") {
    const stops = [[255, 130, 200], [180, 120, 255], [110, 230, 255], [255, 210, 150]];
    const pos = u * stops.length;
    const i0 = Math.floor(pos) % stops.length;
    const i1 = (i0 + 1) % stops.length;
    [r, g, b] = lerpRgb(stops[i0], stops[i1], pos - Math.floor(pos));
    w = 70;
  } else if (tp === "fire_flicker") {
    const tick = Math.floor(tmSec * (8 / Math.max(0.4, period * 0.5)));
    const fl = 0.45 + 0.55 * hash01(tick * 19.7 + rank * 13.1);
    [r, g, b] = lerpRgb([255, 30, 0], [255, 175, 10], fl);
    dimMul = 0.5 + 0.5 * fl;
  } else if (tp === "gold_shimmer") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 + rank * 1.7);
    [r, g, b] = lerpRgb([255, 185, 20], [255, 245, 210], k);
    w = Math.round(160 * k);
    dimMul = 0.6 + 0.4 * k;
  } else if (tp === "center_pulse") {
    const centerDist = n > 1 ? Math.abs((rank / (n - 1)) * 2 - 1) : 0;
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(uSync * Math.PI * 2));
    const isCenter = centerDist <= 0.45;
    [r, g, b] = isCenter ? cA : cB;
    dimMul = isCenter ? (0.75 + 0.25 * pulse) : (0.25 + 0.45 * (1 - pulse));
  } else if (tp === "koplo_bounce") {
    const half = uSync < 0.5;
    const useA = (rank % 2 === 0) ? half : !half;
    [r, g, b] = useA ? cA : cB;
    const beatEnv = 0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(uSync * Math.PI * 4)), 2);
    dimMul = beatEnv;
  } else if (tp === "odd_even_pun") {
    const step = Math.floor(uSync * 2) % 2;
    const on = (rank % 2 === step);
    [r, g, b] = on ? cA : cB;
    dimMul = on ? 1.0 : 0.08;
  } else if (tp === "wings_in" || tp === "wings_out") {
    const halfN = Math.max(1, Math.ceil(n / 2));
    const symR = Math.min(rank, n - 1 - rank);
    const rawSlot = Math.floor(uSync * halfN) % halfN;
    const slot = tp === "wings_in" ? rawSlot : (halfN - 1 - rawSlot);
    const on = symR === slot;
    [r, g, b] = on ? cA : cB;
    dimMul = on ? 1.0 : 0.12;
  } else if (tp === "knight_scan") {
    const triPos = (uSync < 0.5 ? (uSync * 2) : (2 - uSync * 2)) * Math.max(0, n - 1);
    const dist = Math.abs(rank - triPos);
    const glow = clamp(1 - dist * 0.72, 0.06, 1);
    [r, g, b] = lerpRgb(cB, cA, glow);
    dimMul = glow;
  } else if (tp === "bass_pump") {
    const sub = (uSync * 2) % 1;
    const env = sub < 0.2 ? (sub / 0.2) : Math.max(0.1, 1 - (sub - 0.2) / 0.65);
    [r, g, b] = (Math.floor(uSync * 2) % 2 === 0) ? cA : cB;
    dimMul = env;
  } else if (tp === "party_slam") {
    const tick = Math.floor(tmSec / Math.max(0.15, period / 4));
    const hue = hash01(tick * 31.7 + rank * 3.1);
    [r, g, b] = hslToRgb255(hue, 1, 0.5);
    dimMul = 1;
  } else if (tp === "rainbow_run") {
    [r, g, b] = hslToRgb255(u, 1, 0.5);
  } else if (tp === "police_flash") {
    const left = rank < n / 2;
    const phaseStep = Math.floor(uSync * 4) % 4;
    const on = left ? (phaseStep === 0 || phaseStep === 1) : (phaseStep === 2 || phaseStep === 3);
    const dbl = ((uSync * 8) % 1) < 0.55;
    r = left ? 255 : 15; g = 10; b = left ? 20 : 255;
    dimMul = (on && dbl) ? 1.0 : 0.04;
  } else if (tp === "sparkle_twin") {
    const tick = Math.floor(tmSec / Math.max(0.1, period / 8));
    const p1 = Math.floor(hash01(tick * 27.3) * n);
    const isHit = rank === p1;
    [r, g, b] = isHit ? [255, 255, 255] : cA;
    w = isHit ? 255 : 0;
    dimMul = isHit ? 1.0 : 0.28;
  } else if (tp === "tri_carousel") {
    const triCols = [[255, 30, 30], [255, 220, 0], [25, 110, 255]];
    const idx = (rank + Math.floor(uSync * 3)) % 3;
    [r, g, b] = triCols[idx];
  } else if (tp === "curtain_wipe") {
    const prog = uSync * (n + 1);
    const useA = rank < prog;
    [r, g, b] = useA ? cA : cB;
    dimMul = 0.85;
  } else if (tp === "neon_cyber") {
    const cyCols = [[0, 235, 255], [255, 25, 180], [145, 35, 255]];
    const idx = (Math.floor(uSync * 6) + rank) % 3;
    [r, g, b] = cyCols[idx];
  }

  return { dimMul: clamp(dimMul * intScale, 0, 1), r, g, b, w };
}

/* ============================================================================
   2C. 20 POPULAR STROBE PATTERNS (HYPE / CHASE-SPARKLE / RGB-BLINDER · MACRO=0!)
   ============================================================================ */
const STROBE_PATTERNS_DEF = {
  // Hype / Drop
  drop_mgun:    { name: "Drop Machinegun",      cat: "hype"  },
  buildup_rise: { name: "Build-Up Riser",       cat: "hype"  },
  oddeven_can:  { name: "Odd-Even Cannon",      cat: "hype"  },
  qbeat_hit:    { name: "Quarter Beat Hit",     cat: "hype"  },
  sync_koplo:   { name: "Syncopated Koplo",     cat: "hype"  },
  halfbar_stut: { name: "Half-Bar Stutter",     cat: "hype"  },
  heartbeat2:   { name: "Heartbeat Double",     cat: "hype"  },
  // Chase / Sparkle
  wings_out:    { name: "Wings Burst Out",      cat: "chase" },
  wings_in:     { name: "Wings Burst In",       cat: "chase" },
  bolt_lr:      { name: "Running Bolt L→R",     cat: "chase" },
  bolt_rl:      { name: "Running Bolt R→L",     cat: "chase" },
  pingpong:     { name: "Ping-Pong Bolt",       cat: "chase" },
  cam_flash:    { name: "Random Camera Flash",  cat: "chase" },
  thunder:      { name: "Thunder Lightning",    cat: "chase" },
  chaos_spark:  { name: "Full Chaos Sparkle",   cat: "chase" },
  // RGB / Blinder
  blinder_warm: { name: "Blinder Warm Glow",    cat: "rgb"   },
  rgb_alt:      { name: "RGB Strobe Alternator",cat: "rgb"   },
  police_split: { name: "Police Strobe Split",  cat: "rgb"   },
  cyan_pink:    { name: "Cyan-Pink Club Hit",   cat: "rgb"   },
  rainbow_run:  { name: "Rainbow Flash Run",    cat: "rgb"   }
};

function getStrobeEffectivePeriodSec(cfg = null) {
  const c = cfg || (state && state.ppStrobe) || { period: 2, beats: 2 };
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.18, (c.beats || 2) * beatSec);
  }
  return Math.max(0.25, c.period || 2);
}

function evalStrobePatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null) {
  const c = cfg || (state && state.ppStrobe) || { type: "drop_mgun", intensity: 100, period: 2, beats: 2, spread: 25, rev: false, dirMode: "fwd", colA: "#ffffff", colB: "#00e5ff" };
  const mt = computeMatricksRank(rank, totalCount, c);
  const n = mt.phaseDenom;
  const effRank = mt.phaseRank;
  const period = getStrobeEffectivePeriodSec(c);
  const cyc = computeDirectedCyclePos(tmSec / period, c.dirMode, !!c.rev);
  const spreadOff = ((c.spread || 0) / 100) * (effRank / n);
  const u = phase01(2 * Math.PI * (cyc + (tpUsesPerUnitSpread(c.type) ? 0 : spreadOff)));
  rank = effRank;
  const intScale = clamp((c.intensity ?? 100) / 100, 0.1, 1);
  const cA = hexToRgb(c.colA || "#ffffff");
  const cB = hexToRgb(c.colB || "#00e5ff");
  const tp = c.type || "drop_mgun";

  let r = cA[0], g = cA[1], b = cA[2], w = 0, dimMul = 0, strobe = 0;
  const isWhiteA = (cA[0] > 235 && cA[1] > 235 && cA[2] > 235);

  if (tp === "drop_mgun") {
    const sub = (u * 8) % 1;
    dimMul = sub < 0.42 ? 1 : 0;
    w = isWhiteA ? 255 : 0;
    strobe = 200;
  } else if (tp === "buildup_rise") {
    const freq = 2 + u * u * 16;
    const on = ((u * freq) % 1) < 0.45;
    dimMul = on ? (0.4 + 0.6 * u) : 0;
    w = isWhiteA ? 255 : 0;
    strobe = Math.round(40 + u * 200);
  } else if (tp === "oddeven_can") {
    const step = Math.floor(u * 4) % 2;
    const on = (rank % 2 === step) && (((u * 4) % 1) < 0.55);
    [r, g, b] = step === 0 ? cA : cB;
    w = (step === 0 && isWhiteA) ? 255 : 0;
    dimMul = on ? 1 : 0;
  } else if (tp === "qbeat_hit") {
    dimMul = u < 0.18 ? 1 : 0;
    r = 255; g = 255; b = 255; w = 255;
  } else if (tp === "sync_koplo") {
    const hit1 = u < 0.12;
    const hit2 = u >= 0.36 && u < 0.48;
    const hit3 = u >= 0.72 && u < 0.85;
    const on = hit1 || hit2 || hit3;
    [r, g, b] = hit2 ? cB : cA;
    w = (!hit2 && isWhiteA) ? 255 : 0;
    dimMul = on ? 1 : 0;
  } else if (tp === "halfbar_stut") {
    const on = u < 0.48 && (((u * 12) % 1) < 0.45);
    r = 255; g = 255; b = 255; w = 255;
    dimMul = on ? 1 : 0;
    strobe = on ? 220 : 0;
  } else if (tp === "heartbeat2") {
    const on = (u < 0.10) || (u >= 0.18 && u < 0.28);
    [r, g, b] = cA;
    w = isWhiteA ? 255 : 0;
    dimMul = on ? 1 : 0;
  } else if (tp === "wings_out" || tp === "wings_in") {
    const halfN = Math.max(1, Math.ceil(n / 2));
    const symR = Math.min(rank, n - 1 - rank);
    const rawSlot = Math.floor(u * halfN) % halfN;
    const slot = tp === "wings_in" ? rawSlot : (halfN - 1 - rawSlot);
    dimMul = symR === slot ? 1 : 0;
    w = isWhiteA ? 255 : 0;
  } else if (tp === "bolt_lr" || tp === "bolt_rl") {
    const slot = Math.floor(u * n) % n;
    const target = tp === "bolt_lr" ? slot : (n - 1 - slot);
    dimMul = rank === target ? 1 : 0;
    w = isWhiteA ? 255 : 0;
  } else if (tp === "pingpong") {
    const span = Math.max(1, n * 2 - 2);
    const k = Math.floor(u * span) % span;
    const target = k < n ? k : (span - k);
    dimMul = rank === target ? 1 : 0;
    w = isWhiteA ? 255 : 0;
  } else if (tp === "cam_flash") {
    const tick = Math.floor(tmSec / Math.max(0.06, period / 14));
    const pick = Math.floor(hash01(tick * 43.7) * n);
    const on = rank === pick && hash01(tick * 17.3) > 0.32;
    r = 255; g = 255; b = 255; w = 255;
    dimMul = on ? 1 : 0;
  } else if (tp === "thunder") {
    const tick = Math.floor(tmSec / Math.max(0.08, period / 12));
    const burst = hash01(tick * 91.1) > 0.72;
    r = 210; g = 235; b = 255; w = 255;
    dimMul = burst ? (0.65 + 0.35 * hash01(tick + rank * 11)) : 0;
  } else if (tp === "chaos_spark") {
    const tick = Math.floor(tmSec / Math.max(0.05, period / 18));
    const on = hash01(tick * 59.3 + rank * 23.7) > 0.55;
    [r, g, b] = hash01(tick + rank) > 0.5 ? cA : cB;
    w = 0;
    dimMul = on ? 1 : 0;
    strobe = on ? 185 : 0;
  } else if (tp === "blinder_warm") {
    const fade = u < 0.25 ? 1 : clamp(1 - (u - 0.25) / 0.75, 0.08, 1);
    r = 255; g = 195; b = 105; w = 180;
    dimMul = fade;
  } else if (tp === "rgb_alt") {
    const step = Math.floor(u * 3) % 3;
    const cols = [[255, 15, 15], [15, 255, 35], [20, 80, 255]];
    [r, g, b] = cols[step];
    w = 0; // W wajib 0 saat warna RGB!
    dimMul = ((u * 6) % 1) < 0.55 ? 1 : 0;
  } else if (tp === "police_split") {
    const left = rank < n / 2;
    const half = u < 0.5;
    const on = (left ? half : !half) && (((u * 8) % 1) < 0.5);
    r = left ? 255 : 0; g = 0; b = left ? 0 : 255; w = 0;
    dimMul = on ? 1 : 0;
  } else if (tp === "cyan_pink") {
    const step = Math.floor(u * 4) % 2;
    const isCyan = (rank + step) % 2 === 0;
    [r, g, b] = isCyan ? [0, 235, 255] : [255, 30, 175];
    w = 0;
    dimMul = ((u * 8) % 1) < 0.5 ? 1 : 0;
  } else if (tp === "rainbow_run") {
    const slot = Math.floor(u * n) % n;
    [r, g, b] = hslToRgb255((u + rank / n) % 1, 1, 0.5);
    w = 0;
    dimMul = rank === slot ? 1 : 0.08;
  }

  // SELALU macro: 0 agar Strobe tidak pernah terkunci simbol/huruf acak!
  return { dimMul: clamp(dimMul * intScale, 0, 1), r, g, b, w, strobe, macro: 0 };
}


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

function tpUsesPerUnitSpread(tp) {
  return tp === "wings_out" || tp === "wings_in" || tp === "bolt_lr" || tp === "bolt_rl" || tp === "pingpong" || tp === "oddeven_can" || tp === "rainbow_run" || tp === "police_split" || tp === "cyan_pink";
}

function resolvePatternTargetsForType(typeKey, targetMode = "all") {
  const sortByX = (a, b) => (state.fx[a].x - state.fx[b].x) || (a - b);
  const allOfType = state.fx
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => f.type === typeKey && !(getFixtureProfile(f) && getFixtureProfile(f).isRawDirect))
    .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
    .map((o) => o.i);
  if (!allOfType.length) return [];
  const t = String(targetMode || "all");
  if (t === "selected") {
    const chosen = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === typeKey && !(getFixtureProfile(state.fx[i]) && getFixtureProfile(state.fx[i]).isRawDirect)).sort(sortByX);
    return chosen.length ? chosen : allOfType;
  }
  if (t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    if (grp) {
      const matched = grp.indices.filter((i) => state.fx[i] && state.fx[i].type === typeKey && !(getFixtureProfile(state.fx[i]) && getFixtureProfile(state.fx[i]).isRawDirect)).sort(sortByX);
      return matched;
    }
    return [];
  }
  return allOfType;
}

function getParPatternTargetIndices() {
  return resolvePatternTargetsForType("par", (state.ppPar && state.ppPar.target) || "all");
}

function getStrobePatternTargetIndices() {
  return resolvePatternTargetsForType("strobe", (state.ppStrobe && state.ppStrobe.target) || "all");
}

function evalBeamFxForFixture(fxIdx, rank, totalCount, tmSec) {
  return evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, state.pp);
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
      .filter((i) => state.fx[i] && !(getFixtureProfile(state.fx[i]) && getFixtureProfile(state.fx[i]).isRawDirect))
      .sort((a, b) => state.fx[a].x - state.fx[b].x || a - b);
  }
  return state.fx
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => {
      if (getFixtureProfile(f) && getFixtureProfile(f).isRawDirect) return false;
      if (t === "all") return true;
      if (t === "both") return f.type === "par" || f.type === "strobe";
      return f.type === t;
    })
    .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
    .map((o) => o.i);
}

function evalChaseWavePulse(dist01, widthNorm, waveform) {
  if (dist01 >= widthNorm) return 0;
  const t = dist01 / Math.max(0.01, widthNorm);
  if (waveform === "smooth") return Math.sin(t * Math.PI);
  if (waveform === "meteor") return Math.pow(1 - t, 1.85);
  if (waveform === "ramp")   return Math.pow(t, 1.45);
  return 1;
}

function evalChaseForFixture(fxIdx, tmSec, forceActive = false) {
  if (!forceActive && !chaseRunning) return null;
  return evalCustomChaseForFixture(fxIdx, tmSec, state.chase, !forceActive);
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
  const pivotAbs = f.type === "beam" ? 0.295 : (f.type === "par" ? 0.20 : 0.09);
  const hy = f.y + (standing ? pivotAbs : -pivotAbs);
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

  const panRange = f.panRange || 540;
  const tiltRange = f.tiltRange || 270;
  const maxPanRad = (panRange / 2) * DEG2RAD;
  const maxTiltRad = (tiltRange / 2) * DEG2RAD;

  const tBase = Math.acos(clamp(-ly, -1, 1));
  if (tBase < 1e-4) { f.tilt = 127.5; return; }
  if (tBase > Math.PI - 1e-4) {
    const clampedT = clamp(Math.PI, -maxTiltRad, maxTiltRad);
    f.tilt = clamp(((clampedT * RAD2DEG) / tiltRange + 0.5) * 255, 0, 255);
    return;
  }

  // Base Sorotan Kepala (headYaw): yoke visual = pan + headYaw -> pan fisik = arah target - headYaw
  const headYawRad = (f.type === "beam" ? (f.headYaw || 0) : 0) * DEG2RAD;
  const rawP = Math.atan2(-lx, -lz) - headYawRad;
  const pBase = Math.atan2(Math.sin(rawP), Math.cos(rawP));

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
  const f = state.fx[fxIdx];
  const mirrorOn = !!ppCfg.mirror && totalCount > 1;
  const mt = computeMatricksRank(rank, totalCount, ppCfg);
  const cyc = computeDirectedCyclePos(tmSec / period, ppCfg.dirMode, !!ppCfg.rev);
  let phase = 2 * Math.PI * (cyc + ((ppCfg.spread || 0) / 100) * (mt.phaseRank / mt.phaseDenom));
  if ((ppCfg.type === "cancan" || ppCfg.type === "helix") && mt.phaseRank % 2 === 1) phase += Math.PI;
  const res = def[1](phase);
  let a = res[0];
  let b = res[1];
  const dimMul = res.length >= 3 ? clamp(res[2], 0, 1) : 1;

  // 2D Pattern Rotation (Avolites style: putar sumbu 0-360°)
  const rotDeg = Number(ppCfg.rotate) || 0;
  if (rotDeg !== 0) {
    const rad = rotDeg * DEG2RAD;
    const cr = Math.cos(rad), sr = Math.sin(rad);
    const ra = a * cr - b * sr;
    const rb = a * sr + b * cr;
    a = ra; b = rb;
  }

  if (mirrorOn && f) {
    const isRightSide = Math.abs(f.x) > 0.05 ? (f.x > 0.05) : (rank >= totalCount / 2);
    if (isRightSide) a = -a;
  }

  const panSz = Number.isFinite(Number(ppCfg.panSize)) ? Number(ppCfg.panSize) : (ppCfg.size || 40);
  const tiltSz = Number.isFinite(Number(ppCfg.tiltSize)) ? Number(ppCfg.tiltSize) : (ppCfg.size || 40);
  return { panOff: a * panSz * 0.5, tiltOff: b * tiltSz, dimMul };
}

function evalCustomChaseForFixture(fxIdx, tmSec, chCfg, allowMicStep = false) {
  const f = state.fx[fxIdx];
  if (!f || !chCfg) return null;
  const t = chCfg.target || "beam";
  let list;
  if (typeof t === "string" && t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    list = grp ? grp.indices.filter((idx) => state.fx[idx] && !(getFixtureProfile(state.fx[idx]) && getFixtureProfile(state.fx[idx]).isRawDirect)).sort((a, b) => state.fx[a].x - state.fx[b].x || a - b) : [];
  } else {
    list = state.fx
      .map((x, idx) => ({ f: x, i: idx }))
      .filter(({ f: x }) => !(getFixtureProfile(x) && getFixtureProfile(x).isRawDirect) && (t === "all" ? true : (t === "both" ? (x.type === "par" || x.type === "strobe") : x.type === t)))
      .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
      .map((o) => o.i);
  }
  const rawRank = list.indexOf(fxIdx);
  if (rawRank < 0) return null;

  const mt = computeMatricksRank(rawRank, list.length, {
    block: chCfg.block || 1,
    shuffle: !!chCfg.shuffle,
    shuffleSeed: chCfg.shuffleSeed || 1,
    mirror: false,
    group: 0
  });
  const rank = mt.phaseRank;
  const n = mt.phaseDenom;

  const beatSec = 60 / clamp(state.bpm, 40, 240);
  const period = state.bpmSync ? Math.max(0.125, (chCfg.beats || 2) * beatSec) : Math.max(0.2, chCfg.period || 2);
  let u;
  if (allowMicStep && micBeat.active && micBeat.action === "chase") {
    const dmPre = chCfg.dimMode || "none";
    const micSteps = dmPre === "odd_even" ? 2 : ((dmPre === "wings_in" || dmPre === "wings_out") ? Math.max(1, Math.ceil(n / 2)) : Math.max(1, n));
    u = ((micBeat.manualChaseStep % micSteps) + 0.01) / micSteps;
  } else {
    const cyc = computeDirectedCyclePos(tmSec / period, chCfg.dirMode || "fwd", false);
    u = phase01(2 * Math.PI * cyc);
  }

  // 1. Dimmer Chase Pro (Waveform: snap/smooth/meteor/ramp + Width + Floor)
  const wf = ["snap", "smooth", "meteor", "ramp"].includes(chCfg.waveform) ? chCfg.waveform : "snap";
  const wNorm = clamp((chCfg.width ?? 35) / 100, 0.15, 0.85);
  const flRaw = clamp((chCfg.floor ?? 0) / 100, 0, 0.6);
  const flEff = flRaw > 0 ? flRaw : (wf === "snap" ? 0.03 : 0);

  let dimMul = 1;
  const dm = chCfg.dimMode || "none";
  if (dm === "chase_lr" || dm === "chase_rl") {
    const effR = dm === "chase_lr" ? rank : (n - 1 - rank);
    if (wf === "snap" && (chCfg.width === undefined || chCfg.width <= 36) && n > 1 && Math.abs(wNorm - 0.35) < 0.02) {
      const slot = Math.floor((u + 1e-6) * n) % n;
      dimMul = effR === slot ? 1 : flEff;
    } else {
      const pos = effR / Math.max(1, n);
      const d = ((u - pos) % 1 + 1) % 1;
      const wv = evalChaseWavePulse(d, Math.max(wNorm, 1 / Math.max(1, n)), wf);
      dimMul = flEff + (1 - flEff) * wv;
    }
  } else if (dm === "wings_in" || dm === "wings_out") {
    const half = Math.max(1, Math.ceil(n / 2));
    const symRank = Math.min(rank, n - 1 - rank);
    const effR = dm === "wings_in" ? symRank : (half - 1 - symRank);
    if (wf === "snap" && Math.abs(wNorm - 0.35) < 0.02) {
      const slot = Math.floor((u + 1e-6) * half) % half;
      dimMul = effR === slot ? 1 : flEff;
    } else {
      const pos = effR / half;
      const d = ((u - pos) % 1 + 1) % 1;
      const wv = evalChaseWavePulse(d, Math.max(wNorm, 1 / half), wf);
      dimMul = flEff + (1 - flEff) * wv;
    }
  } else if (dm === "odd_even") {
    const phaseOdd = (rank % 2 === 0) ? u : ((u + 0.5) % 1);
    const wv = wf === "snap"
      ? (phaseOdd < clamp(wNorm, 0.2, 0.5) ? 1 : 0)
      : evalChaseWavePulse(phaseOdd, 0.5, wf);
    dimMul = flEff + (1 - flEff) * wv;
  } else if (dm === "sparkle") {
    const tick = Math.floor(tmSec / Math.max(0.08, period / 4));
    const p1 = Math.floor(hash01(tick * 37.13) * n);
    const p2 = n >= 6 ? Math.floor(hash01(tick * 91.7 + 11) * n) : -1;
    const hit = (rank === p1 || rank === p2) ? 1 : 0;
    dimMul = flRaw + (1 - flRaw) * hit;
  }

  // 2. Color Chase Pro (2 / 3 / 4 Custom Colors + Rainbow · W=0 pada Strobe!)
  let rgbw = null, beamCol = null;
  const cm = chCfg.colMode || "none";
  if (cm === "swap2" || cm === "swap3" || cm === "swap4") {
    const pal = cm === "swap2"
      ? [chCfg.colA || "#ffffff", chCfg.colB || "#00e5ff"]
      : (cm === "swap3"
          ? [chCfg.colA || "#ffffff", chCfg.colB || "#00e5ff", chCfg.colC || "#ffb347"]
          : [chCfg.colA || "#ffffff", chCfg.colB || "#00e5ff", chCfg.colC || "#ffb347", chCfg.colD || "#ff2ea6"]);
    const step = Math.floor((u + 1e-6) * pal.length) % pal.length;
    const cHex = pal[(rank + step) % pal.length];
    const [r, g, b] = hexToRgb(cHex);
    rgbw = [r, g, b, 0];
    if (f.type === "beam") beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
  } else if (cm === "rainbow") {
    const [r, g, b] = hslToRgb255((u + rank / Math.max(1, n)) % 1, 1, 0.5);
    rgbw = [r, g, b, 0];
    if (f.type === "beam") beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
  }
  return { dimMul, rgbw, beamCol };
}

/* ============================================================================
   4B. FX MASTER SOFT START/STOP ENVELOPE, ONE-SHOT 1x, STOP ALL & 2D PATH PREVIEW
   ============================================================================ */
function requestFxStart(kind, isOneShot = false) {
  const softSec = Number((state.fxMaster && state.fxMaster.softSec) || 0);
  if (kind === "beam") {
    const tg = resolvePatternTargetsForType("beam", (state.pp && state.pp.target) || "all");
    if (!tg.length) { showToast("Tidak ada Beam yang cocok dengan target Pola.", "warn"); return false; }
    patTargets = tg;
    fxStopping.beam = false;
    if (softSec <= 0.02) fxSoftEnv.beam = 1;
    fxOneShot.beam = isOneShot ? { elapsedSec: 0, periodSec: getEffectivePeriodSec() } : null;
  } else if (kind === "par") {
    const tg = getParPatternTargetIndices();
    if (!tg.length) { showToast("Tidak ada Par LED yang cocok dengan target Pola.", "warn"); return false; }
    parPatTargets = tg;
    parPatActive = true;
    fxStopping.par = false;
    if (softSec <= 0.02) fxSoftEnv.par = 1;
    fxOneShot.par = isOneShot ? { elapsedSec: 0, periodSec: getParEffectivePeriodSec() } : null;
  } else if (kind === "strobe") {
    const tg = getStrobePatternTargetIndices();
    if (!tg.length) { showToast("Tidak ada Strobe yang cocok dengan target Pola.", "warn"); return false; }
    strobePatTargets = tg;
    strobePatActive = true;
    fxStopping.strobe = false;
    if (softSec <= 0.02) fxSoftEnv.strobe = 1;
    fxOneShot.strobe = isOneShot ? { elapsedSec: 0, periodSec: getStrobeEffectivePeriodSec() } : null;
  } else if (kind === "chase") {
    if (!getChaseTargetIndices().length) { showToast("Tidak ada lampu yang cocok dengan target Chase.", "warn"); return false; }
    chaseRunning = true;
    fxStopping.chase = false;
    if (softSec <= 0.02) fxSoftEnv.chase = 1;
  }
  syncPatternUI();
  syncChaseUI();
  return true;
}

function requestFxStop(kind, instant = false) {
  const softSec = Number((state.fxMaster && state.fxMaster.softSec) || 0);
  const doInstant = instant || softSec <= 0.02;
  if (kind === "beam") {
    fxOneShot.beam = null;
    if (doInstant) { patTargets = null; fxStopping.beam = false; fxSoftEnv.beam = 0; }
    else if (patTargets && patTargets.length) { fxStopping.beam = true; }
  } else if (kind === "par") {
    fxOneShot.par = null;
    if (doInstant) { parPatActive = false; parPatTargets = null; fxStopping.par = false; fxSoftEnv.par = 0; }
    else if (parPatActive) { fxStopping.par = true; }
  } else if (kind === "strobe") {
    fxOneShot.strobe = null;
    if (doInstant) { strobePatActive = false; strobePatTargets = null; fxStopping.strobe = false; fxSoftEnv.strobe = 0; }
    else if (strobePatActive) { fxStopping.strobe = true; }
  } else if (kind === "chase") {
    if (doInstant) { chaseRunning = false; fxStopping.chase = false; fxSoftEnv.chase = 0; }
    else if (chaseRunning) { fxStopping.chase = true; }
  }
  syncPatternUI();
  syncChaseUI();
}

function stopAllFxAndChase(instant = false) {
  requestFxStop("beam", instant);
  requestFxStop("par", instant);
  requestFxStop("strobe", instant);
  requestFxStop("chase", instant);
}

function tickFxEnvelopesAndOneShot(tmSec, dtSec) {
  const softSec = Number((state.fxMaster && state.fxMaster.softSec) || 0);
  const rate = softSec > 0.02 ? (dtSec / softSec) : 100;
  let uiChanged = false;

  // Check One-Shot 1x completion
  ["beam", "par", "strobe"].forEach((k) => {
    const os = fxOneShot[k];
    if (os) {
      if (!fxFrozen) os.elapsedSec += dtSec * fxSpeedMul;
      if (os.elapsedSec >= os.periodSec) {
        fxOneShot[k] = null;
        requestFxStop(k, false);
        uiChanged = true;
      }
    }
  });

  // Update Soft Start/Stop Envelopes
  const isAct = {
    beam: !!(patTargets && patTargets.length),
    par: !!parPatActive,
    strobe: !!strobePatActive,
    chase: !!chaseRunning
  };
  ["beam", "par", "strobe", "chase"].forEach((k) => {
    if (isAct[k] && !fxStopping[k]) {
      fxSoftEnv[k] = Math.min(1, fxSoftEnv[k] + rate);
    } else if (fxSoftEnv[k] > 0) {
      fxSoftEnv[k] = Math.max(0, fxSoftEnv[k] - rate);
      if (fxSoftEnv[k] <= 0.005 && fxStopping[k]) {
        fxSoftEnv[k] = 0;
        fxStopping[k] = false;
        if (k === "beam") patTargets = null;
        else if (k === "par") { parPatActive = false; parPatTargets = null; }
        else if (k === "strobe") { strobePatActive = false; strobePatTargets = null; }
        else if (k === "chase") chaseRunning = false;
        uiChanged = true;
      }
    }
  });

  if (uiChanged) {
    syncPatternUI();
    syncChaseUI();
  }
}

function drawFxMiniPath2D(tmSec) {
  if (activeTab !== "fx") return;
  const nowMs = activeNowMs || performance.now();
  if ((nowMs - fxLast2dDrawMs) < 50) return;
  fxLast2dDrawMs = nowMs;
  const cv = $("#fxMiniPreviewCanvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0e0b16";
  ctx.fillRect(0, 0, W, H);

  const fxT = getFxTimeSec(tmSec);
  const tp = fxActiveTab || "beam";
  const sizeMaster = clamp(((state.fxMaster && state.fxMaster.sizeMul) ?? 100) / 100, 0, 1);

  if (tp === "beam") {
    // Center crosshair
    ctx.strokeStyle = "rgba(155,146,173,0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2, 4); ctx.lineTo(W / 2, H - 4);
    ctx.moveTo(4, H / 2); ctx.lineTo(W - 4, H / 2);
    ctx.stroke();

    // Draw pattern path curve (64 samples with rotation & Pan/Tilt aspect ratio)
    const pp = state.pp;
    const def = PATTERNS_DEF[pp.type] || PATTERNS_DEF.ballyhoo;
    const rotRad = ((Number(pp.rotate) || 0) * Math.PI) / 180;
    const cr = Math.cos(rotRad), sr = Math.sin(rotRad);
    const pSz = Number.isFinite(Number(pp.panSize)) ? Number(pp.panSize) : (pp.size || 42);
    const tSz = Number.isFinite(Number(pp.tiltSize)) ? Number(pp.tiltSize) : (pp.size || 42);
    const maxSz = Math.max(10, pSz, tSz);
    const sx = (pSz / maxSz) * (W * 0.38) * Math.max(0.15, sizeMaster);
    const sy = (tSz / maxSz) * (H * 0.38) * Math.max(0.15, sizeMaster);

    ctx.strokeStyle = "rgba(56,189,248,0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let s = 0; s <= 64; s++) {
      const ph = (s / 64) * Math.PI * 2;
      const res = def[1](ph);
      let a = res[0], b = res[1];
      if (rotRad) { const ra = a * cr - b * sr; const rb = a * sr + b * cr; a = ra; b = rb; }
      const px = W / 2 + a * sx;
      const py = H / 2 + b * sy;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Draw live Beam dots
    const beams = (patTargets && patTargets.length) ? patTargets : resolvePatternTargetsForType("beam", pp.target || "all");
    const n = Math.max(1, Math.min(beams.length || 4, 8));
    for (let r = 0; r < n; r++) {
      const fi = beams[r] !== undefined ? beams[r] : 0;
      const ev = evalCustomPatternForFixture(fi, r, n, fxT, pp);
      const nx = clamp(ev.panOff / Math.max(1, maxSz * 0.5), -1, 1);
      const ny = clamp(ev.tiltOff / Math.max(1, maxSz), -1, 1);
      const px = W / 2 + nx * (W * 0.38) * Math.max(0.15, sizeMaster);
      const py = H / 2 + ny * (H * 0.38) * Math.max(0.15, sizeMaster);
      ctx.fillStyle = r === 0 ? "#ffb347" : (r === n - 1 ? "#38bdf8" : "#34d399");
      ctx.globalAlpha = clamp(0.25 + 0.75 * ev.dimMul, 0.25, 1);
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Par LED or Strobe live color/dimmer mini bars
    const isPar = tp === "par";
    const tg = isPar ? getParPatternTargetIndices() : getStrobePatternTargetIndices();
    const n = Math.max(2, Math.min(tg.length || 4, 8));
    const pad = 5;
    const gap = 3;
    const bw = Math.max(4, (W - pad * 2 - gap * (n - 1)) / n);
    for (let r = 0; r < n; r++) {
      const fi = tg[r] !== undefined ? tg[r] : 0;
      const ev = isPar
        ? evalParPatternForFixture(fi, r, n, fxT, state.ppPar)
        : evalStrobePatternForFixture(fi, r, n, fxT, state.ppStrobe);
      const bri = clamp((ev ? ev.dimMul : 0) * sizeMaster, 0, 1);
      const bh = Math.max(3, Math.round(bri * (H - 12)));
      const x = pad + r * (bw + gap);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x, 6, bw, H - 12);
      ctx.fillStyle = ev ? `rgb(${ev.r},${ev.g},${ev.b})` : "#ffffff";
      ctx.globalAlpha = clamp(0.2 + 0.8 * bri, 0.2, 1);
      ctx.fillRect(x, H - 6 - bh, bw, bh);
    }
    ctx.globalAlpha = 1;
  }
}


/* ============================================================================
   4C. TAB FADER PRO HELPERS: FAN/ALIGN FACTOR & FLIP HEAD 180° KINEMATICS (v7.7.0)
   ============================================================================ */
function computeFanAlignFactor(mode, rank, totalCount) {
  const n = Math.max(1, totalCount);
  if (n <= 1 || !mode || mode === "off") return 1;
  const u = rank / (n - 1);          // 0 .. 1 (left -> right)
  const norm = u * 2 - 1;            // -1 .. +1
  if (mode === "out")  return norm;  // < > : center stays, outer spreads symmetrically
  if (mode === "in")   return -norm; // > < : opposite / cross fan
  if (mode === "ramp") return u;     // /   : linear ramp left -> right
  if (mode === "arch") return 1 - Math.abs(norm); // ^ : center moves full, outer stays
  return 1;
}

function flipBeamHead180(f) {
  if (!f || f.type !== "beam") return false;
  const panRange = Math.max(180, Number(f.panRange) || 540);
  const tiltRange = Math.max(90, Number(f.tiltRange) || 270);
  const halfPan = panRange * 0.5;
  const halfTilt = tiltRange * 0.5;

  const panDeg = ((clamp(f.pan, 0, 255) / 255) - 0.5) * panRange;
  const tiltDeg = ((clamp(f.tilt, 0, 255) / 255) - 0.5) * tiltRange;

  const candA = panDeg + 180;
  const candB = panDeg - 180;
  const validA = Math.abs(candA) <= halfPan + 0.01;
  const validB = Math.abs(candB) <= halfPan + 0.01;

  let nextPanDeg = panDeg;
  if (validA && validB) {
    nextPanDeg = Math.abs(candA) < Math.abs(candB) ? candA : candB;
  } else if (validA) {
    nextPanDeg = candA;
  } else if (validB) {
    nextPanDeg = candB;
  } else {
    // Fallback jika rentang Pan sangat kecil (< 360°)
    nextPanDeg = panDeg >= 0 ? (panDeg - 180) : (panDeg + 180);
  }

  const nextTiltDeg = clamp(-tiltDeg, -halfTilt, halfTilt);
  const rawPan = clamp(((nextPanDeg / panRange) + 0.5) * 255, 0, 255);
  const rawTilt = clamp(((nextTiltDeg / tiltRange) + 0.5) * 255, 0, 255);
  const lim = applyPanTiltLimiter(f, rawPan, rawTilt);
  f.pan = Number(lim.pan.toFixed(2));
  f.tilt = Number(lim.tilt.toFixed(2));
  return true;
}
