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
  curtain_wipe:    { name: "Curtain Wipe L→R",      cat: "color"   },
  neon_cyber:      { name: "Neon Cyber Swap",       cat: "color"   },
  // Standby (MC / Jeda Tenang)
  mc_warm:         { name: "MC Warm Steady",        cat: "standby" },
  stage_white:     { name: "Stage Clean White",     cat: "standby" },
  color_hold:      { name: "Custom Color Hold",     cat: "standby" },
  static_split:    { name: "Static Split A/B",      cat: "standby" },
  ambient_glow:    { name: "Ambient Slow Glow",     cat: "standby" },
  // Populer (10)
  aurora_borealis: { name: "Aurora Borealis",       cat: "wash"    },
  meteor_tail:     { name: "Meteor Color Tail",     cat: "color"   },
  split_lr_swap:   { name: "Split Kiri–Kanan Swap", cat: "party"   },
  dual_wave:       { name: "Dual Color Smooth Wave",cat: "wash"    },
  wash_white_hit:  { name: "Color Wash + White Hit",cat: "color"   },
  candle_amber:    { name: "Candle Amber Glow",     cat: "wash"    },
  club_rgb3:       { name: "Club 3-Step RGB Chase", cat: "color"   },
  outer_inner_swap:{ name: "Luar–Dalam Swap",       cat: "party"   },
  fade_black_ab:   { name: "Fade to Black A/B",     cat: "wash"    },
  uv_magenta:      { name: "UV Magenta Pulse",      cat: "color"   },
  // Dangdut (10)
  kendang_accent:  { name: "Kendang Accent",        cat: "party"   },
  step_stack:      { name: "Step Stack L→R",        cat: "party"   },
  gold_sparkle:    { name: "Gold Sparkle Wash",     cat: "party"   },
  slow_interlude:  { name: "Slow Interlude",        cat: "wash"    },
  tri_tone_shift:  { name: "Tri-Tone Shift",        cat: "color"   },
  buildup_roll:    { name: "Build-Up Roll",         cat: "party"   },
  duet_crossfade:  { name: "Duet Soft Crossfade",   cat: "wash"    },
  neon_snap4:      { name: "Neon Snap 4-Col",       cat: "color"   },
  reff_4beat:      { name: "Reff 4-Beat Slam",      cat: "party"   },
  crimson_gold:    { name: "Crimson Gold Fade",     cat: "wash"    }
};

function getParEffectivePeriodSec(cfg = null) {
  const c = cfg || (state && state.ppPar) || { period: 4, beats: 4 };
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.06, (c.beats || 4) * beatSec);
  }
  return Math.max(0.4, c.period || 4);
}

/* ============================================================================
   2A. MATRICKS PRO ENGINE (grandMA3-Style · Single Reusable Zero-Alloc Core)
   Reusable across Beam/Par/Strobe FX, Chase, Delay Sweep, and future Phases
   (Recipes, 2D Layout View swipe-order, Phasers).
   ============================================================================ */
const _matricksTableCache = new Map();
const _MATRICKS_CACHE_MAX = 96;
const _matricksScratch = {
  phaseRank: 0,
  phaseDenom: 1,
  phaseNorm: 0,
  sweepNorm: 0,
  delayMs: 0,
  wingIdx: 0,
  wingFlip: false,
  panSign: 1,
  wings: 0
};
const _chaseTargetCache = { fxRef: null, fxLen: -1, target: "", grpSig: "", types: [], profIds: [], xs: [], list: [] };

function resolveMatricksWings(cfg) {
  if (!cfg || typeof cfg !== "object") return 0;
  const w = Number(cfg.wings);
  if (w === 0 || w === 2 || w === 4) return w;
  return cfg.mirror ? 2 : 0;
}

function _buildMatricksShufflePerm(n, seed) {
  const perm = new Uint16Array(n);
  for (let i = 0; i < n; i++) perm[i] = i;
  if (n <= 1) return perm;
  let s = (((seed * 2654435761) ^ (n * 2246822519) ^ 0x9e3779b9) >>> 0) || 1;
  const nextU32 = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = nextU32() % (i + 1);
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  // Guarantee non-identity permutation for n >= 2 so Shuffle is always visibly active
  let isIdent = true;
  for (let i = 0; i < n; i++) {
    if (perm[i] !== i) { isIdent = false; break; }
  }
  if (isIdent) {
    const swapIdx = 1 + (Math.abs(seed) % (n - 1));
    const tmp = perm[0];
    perm[0] = perm[swapIdx];
    perm[swapIdx] = tmp;
  }
  return perm;
}

function getMatricksTable(totalCount, dirMode = "fwd", block = 1, group = 0, wings = 0, shuffle = false, shuffleSeed = 1, delaySweepSec = 0) {
  const n = Math.max(1, Math.floor(Number(totalCount) || 1));
  const dir = dirMode === "rev" ? "rev" : "fwd";
  const blk = (block === 2 || block === 4) ? block : 1;
  const grp = (group === 2 || group === 3 || group === 4) ? group : 0;
  const wg = (wings === 2 || wings === 4) ? wings : 0;
  const shuf = !!(shuffle && n > 1);
  const seed = shuf ? Math.max(1, Math.round(Number(shuffleSeed) || 1)) : 0;
  const dlyMs = Math.max(0, Math.round(clamp(Number(delaySweepSec) || 0, 0, 10) * 1000));

  const key = `${n}|${dir}|${blk}|${grp}|${wg}|${seed}|${dlyMs}`;
  const hit = _matricksTableCache.get(key);
  if (hit) return hit;

  const shufPerm = shuf ? _buildMatricksShufflePerm(n, seed) : null;
  const phaseRank = new Uint16Array(n);
  const phaseNorm = new Float32Array(n);
  const sweepNorm = new Float32Array(n);
  const delayMs = new Float32Array(n);
  const wingIdx = new Uint8Array(n);
  const panSign = new Int8Array(n);
  const shuffledOrder = new Uint16Array(n);

  let effN = blk > 1 ? Math.max(1, Math.ceil(n / blk)) : n;
  if (grp >= 2) effN = Math.min(effN, grp);

  let phaseDenom = Math.max(1, effN);
  if (wg === 2 && effN > 1) {
    phaseDenom = Math.max(1, Math.ceil(effN / 2));
  } else if (wg === 4 && effN > 1) {
    if (effN <= 2) phaseDenom = 1;
    else phaseDenom = Math.max(1, Math.ceil(Math.ceil(effN / 2) / 2));
  }

  for (let k = 0; k < n; k++) {
    let r = shufPerm ? shufPerm[k] : k;
    shuffledOrder[k] = r;
    if (blk > 1) r = Math.floor(r / blk);
    if (grp >= 2) r = r % grp;

    let pRank = r;
    let wIdx = 0;
    let wFlip = false;
    if (wg === 2 && effN > 1) {
      const mid = effN / 2;
      if (r < mid) {
        wIdx = 0;
        wFlip = false;
        pRank = r;
      } else {
        wIdx = 1;
        wFlip = true;
        pRank = effN - 1 - r;
      }
    } else if (wg === 4 && effN > 1) {
      if (effN <= 2) {
        wIdx = r === 0 ? 0 : 1;
        wFlip = r > 0;
        pRank = 0;
      } else {
        const halfSplit = Math.ceil(effN / 2);
        const isSecondHalf = r >= halfSplit;
        const localR = isSecondHalf ? (r - halfSplit) : r;
        const localLen = isSecondHalf ? (effN - halfSplit) : halfSplit;
        const localMid = localLen / 2;
        if (localR < localMid) {
          wIdx = isSecondHalf ? 2 : 0;
          wFlip = false;
          pRank = localR;
        } else {
          wIdx = isSecondHalf ? 3 : 1;
          wFlip = true;
          pRank = localLen - 1 - localR;
        }
      }
    }

    phaseRank[k] = pRank;
    phaseNorm[k] = phaseDenom > 0 ? (pRank / phaseDenom) : 0;
    let sNorm = 0;
    if (phaseDenom > 1) {
      const rawNorm = clamp(pRank / (phaseDenom - 1), 0, 1);
      if (wg >= 2) {
        // Wings active: fwd = center-out (tengah-ke-luar), rev = outer-in (luar-ke-tengah)
        sNorm = dir === "rev" ? rawNorm : (1 - rawNorm);
      } else {
        sNorm = dir === "rev" ? (1 - rawNorm) : rawNorm;
      }
    }
    sweepNorm[k] = sNorm;
    delayMs[k] = sNorm * dlyMs;
    wingIdx[k] = wIdx;
    panSign[k] = wFlip ? -1 : 1;
  }

  const entry = {
    n,
    phaseDenom,
    wings: wg,
    maxDelayMs: phaseDenom > 1 ? dlyMs : 0,
    phaseRank,
    phaseNorm,
    sweepNorm,
    delayMs,
    wingIdx,
    panSign,
    shuffledOrder
  };
  if (_matricksTableCache.size >= _MATRICKS_CACHE_MAX) {
    const oldestKey = _matricksTableCache.keys().next().value;
    if (oldestKey !== undefined) _matricksTableCache.delete(oldestKey);
  }
  _matricksTableCache.set(key, entry);
  return entry;
}

function computeMatricksEntry(rank, totalCount, cfg, out = _matricksScratch) {
  const n = Math.max(1, Math.floor(Number(totalCount) || 1));
  const r = clamp(Math.floor(Number(rank) || 0), 0, n - 1);
  const c = cfg || null;
  const dir = c ? (c.dirMode === "rev" || (!c.dirMode && c.rev) ? "rev" : "fwd") : "fwd";
  const blk = c ? Number(c.block) : 1;
  const grp = c ? Number(c.group) : 0;
  const wg = resolveMatricksWings(c);
  const shuf = !!(c && c.shuffle);
  const seed = c ? Number(c.shuffleSeed) || 1 : 1;
  const dlySec = c ? Number(c.delaySweepSec) || 0 : 0;

  const tbl = getMatricksTable(n, dir, blk, grp, wg, shuf, seed, dlySec);
  out.phaseRank = tbl.phaseRank[r];
  out.phaseDenom = tbl.phaseDenom;
  out.phaseNorm = tbl.phaseNorm[r];
  out.sweepNorm = tbl.sweepNorm[r];
  out.delayMs = tbl.delayMs[r];
  out.wingIdx = tbl.wingIdx[r];
  out.wingFlip = tbl.panSign[r] < 0;
  out.panSign = tbl.panSign[r];
  out.wings = tbl.wings;
  return out;
}

function computeMatricksRank(rank, totalCount, cfg) {
  return computeMatricksEntry(rank, totalCount, cfg, _matricksScratch);
}

// Reusable public API for Recipes, 2D Layout View swipe-order, Phasers, and Delay Sweep
function evaluateMatricksForFixtures(fixtureIndices, cfg = null) {
  const list = Array.isArray(fixtureIndices) ? fixtureIndices : [];
  const n = list.length;
  if (!n) return { count: 0, maxDelayMs: 0, table: null, byFxIdx: {} };
  const c = cfg || {};
  const dir = c.dirMode === "rev" || (!c.dirMode && c.rev) ? "rev" : "fwd";
  const tbl = getMatricksTable(n, dir, Number(c.block) || 1, Number(c.group) || 0, resolveMatricksWings(c), !!c.shuffle, Number(c.shuffleSeed) || 1, Number(c.delaySweepSec) || 0);
  const byFxIdx = {};
  for (let k = 0; k < n; k++) {
    const fi = list[k];
    byFxIdx[fi] = {
      orderIdx: k,
      phaseRank: tbl.phaseRank[k],
      phaseDenom: tbl.phaseDenom,
      phaseNorm: tbl.phaseNorm[k],
      sweepNorm: tbl.sweepNorm[k],
      delayMs: tbl.delayMs[k],
      wingIdx: tbl.wingIdx[k],
      wingFlip: tbl.panSign[k] < 0,
      panSign: tbl.panSign[k]
    };
  }
  return { count: n, maxDelayMs: tbl.maxDelayMs, table: tbl, byFxIdx };
}

function getActiveDelaySweepSec() {
  if (typeof faderBlind !== "undefined" && faderBlind) return 0;
  const mt = (typeof state !== "undefined" && state && state.matricks) ? state.matricks : null;
  if (!mt) return 0;
  if (mt.timingMode === "overlap") return 0;
  const v = Number(mt.delaySweepSec) || 0;
  return v > 0.02 ? clamp(v, 0, 4) : 0;
}

function getActiveMatricksOverlapPct() {
  if (typeof faderBlind !== "undefined" && faderBlind) return 100;
  const mt = (typeof state !== "undefined" && state && state.matricks) ? state.matricks : null;
  if (!mt || mt.timingMode !== "overlap") return 100;
  return Math.round(clamp(Number(mt.overlapPct ?? 100), 0, 100));
}

function hasActiveMatricksTiming() {
  if (typeof faderBlind !== "undefined" && faderBlind) return false;
  const mt = (typeof state !== "undefined" && state && state.matricks) ? state.matricks : null;
  if (!mt) return false;
  if (mt.timingMode === "overlap") return getActiveMatricksOverlapPct() < 100;
  return getActiveDelaySweepSec() > 0.02;
}

function getActiveSweepMatricksCfg(consumeBounce = false) {
  const mt = (typeof state !== "undefined" && state && state.matricks) ? state.matricks : makeDefaultMatricks();
  let effDir = mt.dirMode || "fwd";
  if (effDir === "bounce") {
    effDir = (typeof matricksBounceFlip !== "undefined" && matricksBounceFlip) ? "rev" : "fwd";
    if (consumeBounce && typeof matricksBounceFlip !== "undefined") {
      matricksBounceFlip = !matricksBounceFlip;
    }
  }
  return {
    timingMode: mt.timingMode === "overlap" ? "overlap" : "delay",
    dirMode: effDir,
    block: mt.block || 1,
    group: mt.group || 0,
    wings: resolveMatricksWings(mt),
    shuffle: !!mt.shuffle,
    shuffleSeed: mt.shuffleSeed || 1,
    delaySweepSec: getActiveDelaySweepSec(),
    overlapPct: getActiveMatricksOverlapPct(),
    paletteTiming: mt.paletteTiming !== false
  };
}

function fillMatricksDelaysByFixture(fixtureIndices, cfg = null, outDelaysArr = null, opts = null) {
  const fxLen = (typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx.length : 0;
  const delays = (outDelaysArr && outDelaysArr.length === fxLen) ? outDelaysArr : new Float32Array(fxLen);
  delays.fill(0);
  const c = cfg || getActiveSweepMatricksCfg(false);
  const isOverlap = c && c.timingMode === "overlap";
  const overlapPct = isOverlap ? clamp(Number(c.overlapPct ?? 100), 0, 100) : 100;
  const dlySec = isOverlap ? 0 : clamp(Number(c.delaySweepSec) || 0, 0, 10);
  const rawOptFadeSec = (opts && Number.isFinite(Number(opts.fadeSec)))
    ? Math.max(0, Number(opts.fadeSec))
    : ((opts && Number.isFinite(Number(opts.fadeMs))) ? Math.max(0, Number(opts.fadeMs) / 1000) : null);
  const defaultFadeMs = Math.round((rawOptFadeSec !== null ? rawOptFadeSec : Math.max(0, Number((state && state.buskFadeSec) || 0))) * 1000);

  if (!fxLen) return { delaysByFx: delays, maxDelayMs: 0, perFxFadeMs: defaultFadeMs, fadeDurByFx: null, timingMode: isOverlap ? "overlap" : "delay" };
  if (isOverlap) {
    if (overlapPct >= 99.5) return { delaysByFx: delays, maxDelayMs: 0, perFxFadeMs: defaultFadeMs, fadeDurByFx: null, timingMode: "overlap" };
  } else if (dlySec <= 0.02) {
    return { delaysByFx: delays, maxDelayMs: 0, perFxFadeMs: defaultFadeMs, fadeDurByFx: null, timingMode: "delay" };
  }

  let list = Array.isArray(fixtureIndices) && fixtureIndices.length ? fixtureIndices : null;
  const preserveOrder = !!(opts && opts.preserveOrder);
  if (!list) {
    list = [];
    for (let i = 0; i < fxLen; i++) list.push(i);
    list.sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
  }
  if (list.length <= 1) return { delaysByFx: delays, maxDelayMs: 0, perFxFadeMs: defaultFadeMs, fadeDurByFx: null, timingMode: isOverlap ? "overlap" : "delay" };

  const dir = c.dirMode === "rev" ? "rev" : "fwd";
  const blk = Number(c.block) || 1;
  const grp = Number(c.group) || 0;
  const wg = resolveMatricksWings(c);
  const shuf = !!c.shuffle;
  const seed = Number(c.shuffleSeed) || 1;

  // Avolites Titan Fixture Overlap (%):
  // Total transition span T = refSpanMs. With M = phaseDenom distinct steps and ov = overlapPct/100:
  //   perFxFade = T / (1 + (M - 1) * (1 - ov))
  //   stepOffset = perFxFade * (1 - ov)
  //   maxDelay = (M - 1) * stepOffset, so maxDelay + perFxFade === T (proportional, never truncated!)
  //   100% -> 0ms delay (serentak), 50% -> half-fade stagger, 0% -> full sequential domino!
  const ovFrac = overlapPct / 100;
  const overlapRefMs = isOverlap
    ? (defaultFadeMs > 20 ? defaultFadeMs : Math.round(((state && state.buskFadeSec > 0.02) ? state.buskFadeSec : 0.8) * 1000))
    : 0;

  const applyTableGroup = (subList, tbl, fadeDurArr) => {
    let grpMaxD = 0;
    let grpPerFade = defaultFadeMs;
    if (isOverlap) {
      const mSteps = Math.max(1, tbl.phaseDenom || 1);
      if (mSteps <= 1) {
        grpPerFade = overlapRefMs;
        for (let k = 0; k < subList.length; k++) {
          const fi = subList[k];
          if (fi >= 0 && fi < fxLen) {
            delays[fi] = 0;
            if (fadeDurArr) fadeDurArr[fi] = grpPerFade;
          }
        }
        return { maxD: 0, perFade: grpPerFade };
      }
      const denom = 1 + (mSteps - 1) * (1 - ovFrac);
      grpPerFade = overlapRefMs / Math.max(1, denom);
      const grpSpanD = Math.max(0, overlapRefMs - grpPerFade);
      for (let k = 0; k < subList.length; k++) {
        const fi = subList[k];
        if (fi >= 0 && fi < fxLen) {
          const d = tbl.sweepNorm[k] * grpSpanD;
          delays[fi] = d;
          if (fadeDurArr) fadeDurArr[fi] = grpPerFade;
          if (d > grpMaxD) grpMaxD = d;
        }
      }
      return { maxD: grpMaxD, perFade: grpPerFade };
    }
    for (let k = 0; k < subList.length; k++) {
      const fi = subList[k];
      if (fi >= 0 && fi < fxLen) {
        const d = tbl.delayMs[k];
        delays[fi] = d;
        if (d > grpMaxD) grpMaxD = d;
      }
    }
    return { maxD: grpMaxD, perFade: defaultFadeMs };
  };

  // When spatial (not shuffled) and targeting multiple fixture types without custom swipe order,
  // compute sweep/overlap per fixture type so Beam/Par/Strobe rows align horizontally on stage.
  let maxD = 0;
  if (!preserveOrder && !shuf && typeof state !== "undefined" && state && Array.isArray(state.fx)) {
    const byType = { beam: [], par: [], strobe: [] };
    let typeCount = 0;
    for (let k = 0; k < list.length; k++) {
      const fi = list[k];
      const f = state.fx[fi];
      if (!f || !byType[f.type]) continue;
      if (byType[f.type].length === 0) typeCount++;
      byType[f.type].push(fi);
    }
    if (typeCount > 1) {
      const fadeDurByFx = isOverlap ? new Float32Array(fxLen) : null;
      if (fadeDurByFx) fadeDurByFx.fill(overlapRefMs);
      let minPerFade = overlapRefMs;
      const keys = ["beam", "par", "strobe"];
      for (let t = 0; t < keys.length; t++) {
        const sub = byType[keys[t]];
        if (sub.length <= 1) continue;
        sub.sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
        const tbl = getMatricksTable(sub.length, dir, blk, grp, wg, false, 1, isOverlap ? 0 : dlySec);
        const r = applyTableGroup(sub, tbl, fadeDurByFx);
        if (r.maxD > maxD) maxD = r.maxD;
        if (isOverlap && r.perFade < minPerFade) minPerFade = r.perFade;
      }
      return {
        delaysByFx: delays,
        maxDelayMs: maxD,
        perFxFadeMs: isOverlap ? minPerFade : defaultFadeMs,
        fadeDurByFx,
        timingMode: isOverlap ? "overlap" : "delay"
      };
    }
  }

  const tbl = getMatricksTable(list.length, dir, blk, grp, wg, shuf, seed, isOverlap ? 0 : dlySec);
  const res = applyTableGroup(list, tbl, null);
  return {
    delaysByFx: delays,
    maxDelayMs: res.maxD,
    perFxFadeMs: res.perFade,
    fadeDurByFx: null,
    timingMode: isOverlap ? "overlap" : "delay"
  };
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

function applyColorPatternWaveMod(dimMul, cyc, spreadOff, cfg, typeKey = null) {
  let wf = (cfg && ["snap", "smooth", "meteor", "ramp"].includes(cfg.waveform)) ? cfg.waveform : "off";
  const mCross = (typeKey && typeof getMasterCrossForType === "function") ? getMasterCrossForType(typeKey) : null;
  if (mCross !== null && mCross <= 1 && wf !== "off") wf = "snap";
  const flRaw = clamp(((cfg && cfg.floor) ?? 0) / 100, 0, 0.6);
  let out = clamp(dimMul, 0, 1);
  if (wf !== "off") {
    const wNorm = clamp(((cfg && cfg.width) ?? 35) / 100, 0.15, 0.85);
    const d = phase01(2 * Math.PI * (cyc - spreadOff));
    out *= evalChaseWavePulse(d, wNorm, wf);
  }
  if (flRaw > 0) {
    out = flRaw + (1 - flRaw) * out;
  }
  return clamp(out, 0, 1);
}

const _patColABuf = [255, 122, 20];
const _patColBBuf = [0, 229, 255];
const _parRetObj = { dimMul: 1, r: 255, g: 255, b: 255, w: 0 };
const _strRetObj = { dimMul: 0, r: 255, g: 255, b: 255, w: 0, strobe: 0, macro: 0 };
const _chaseRgbBuf = [255, 255, 255];
const _chaseRgbwOut = [255, 255, 255, 0];
const _chaseRetObj = { dimMul: 1, rgbw: null, beamCol: null };

function evalParPatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null, isLiveBase = false) {
  const c = cfg || (state && state.ppPar) || { type: "warm_breath", intensity: 100, period: 4, beats: 4, spread: 25, rev: false, dirMode: "fwd", colA: "#ff7a14", colB: "#00e5ff" };
  const mt = computeMatricksRank(rank, totalCount, c);
  const n = mt.phaseDenom;
  const effRank = mt.phaseRank;
  const period = getParEffectivePeriodSec(c);
  const cyc = computeDirectedCyclePos(tmSec / period, c.dirMode, !!c.rev);
  const spreadOff = ((c.spread || 0) / 100) * (effRank / n);
  let u = phase01(2 * Math.PI * (cyc + spreadOff));
  let uSync = phase01(2 * Math.PI * cyc);
  rank = effRank;
  const intScale = clamp((c.intensity ?? 100) / 100, 0.1, 1);
  const useRecA = !!c.useRecipeA;
  const useRecB = !!c.useRecipeB;
  const anyRec = useRecA || useRecB;
  const cA = typeof resolvePatternColorIntoBuf === "function"
    ? resolvePatternColorIntoBuf(c.colA || "#ff7a14", useRecA ? 1 : 0, isLiveBase, _patColABuf)
    : hexToRgb(c.colA || "#ff7a14");
  const cB = typeof resolvePatternColorIntoBuf === "function"
    ? resolvePatternColorIntoBuf(c.colB || "#00e5ff", useRecB ? 2 : 0, isLiveBase, _patColBBuf)
    : hexToRgb(c.colB || "#00e5ff");
  const tp = c.type || "warm_breath";
  const mCross = typeof getMasterCrossForType === "function" ? getMasterCrossForType("par") : null;
  if (mCross !== null && mCross <= 1) {
    const defPar = PAR_PATTERNS_DEF[tp];
    if (defPar && (defPar.cat === "wash" || tp === "rainbow_flow" || tp === "knight_scan")) {
      u = Math.floor(u * 4) / 4;
      uSync = Math.floor(uSync * 4) / 4;
    }
  }

  let r = cA[0], g = cA[1], b = cA[2], w = 0, dimMul = 1;
  const isWhiteA = (cA[0] > 235 && cA[1] > 235 && cA[2] > 235);
  const isWhiteB = (cB[0] > 235 && cB[1] > 235 && cB[2] > 235);

  if (tp === "warm_breath") {
    const br = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2));
    if (anyRec) {
      r = cA[0]; g = cA[1]; b = cA[2];
      w = isWhiteA ? Math.round(200 * br) : 0;
    } else {
      r = 255; g = 185; b = 85; w = Math.round(180 * br);
    }
    dimMul = br;
  } else if (tp === "sunset_fade") {
    if (anyRec) {
      const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
      r = Math.round(cA[0] + (cB[0] - cA[0]) * k);
      g = Math.round(cA[1] + (cB[1] - cA[1]) * k);
      b = Math.round(cA[2] + (cB[2] - cA[2]) * k);
    } else {
      const stops = [[255, 110, 15], [255, 25, 45], [155, 25, 235], [20, 75, 255]];
      const pos = u * stops.length;
      const i0 = Math.floor(pos) % stops.length;
      const i1 = (i0 + 1) % stops.length;
      [r, g, b] = lerpRgb(stops[i0], stops[i1], pos - Math.floor(pos));
    }
  } else if (tp === "ocean_wave") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    if (anyRec) {
      r = Math.round(cA[0] + (cB[0] - cA[0]) * k);
      g = Math.round(cA[1] + (cB[1] - cA[1]) * k);
      b = Math.round(cA[2] + (cB[2] - cA[2]) * k);
    } else {
      [r, g, b] = lerpRgb([15, 65, 255], [0, 235, 255], k);
    }
    dimMul = 0.45 + 0.55 * k;
  } else if (tp === "pastel_dream") {
    if (anyRec) {
      const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
      r = Math.round(cA[0] + (cB[0] - cA[0]) * k);
      g = Math.round(cA[1] + (cB[1] - cA[1]) * k);
      b = Math.round(cA[2] + (cB[2] - cA[2]) * k);
      w = 70;
    } else {
      const stops = [[255, 130, 200], [180, 120, 255], [110, 230, 255], [255, 210, 150]];
      const pos = u * stops.length;
      const i0 = Math.floor(pos) % stops.length;
      const i1 = (i0 + 1) % stops.length;
      [r, g, b] = lerpRgb(stops[i0], stops[i1], pos - Math.floor(pos));
      w = 70;
    }
  } else if (tp === "fire_flicker") {
    const tick = Math.floor(tmSec * (8 / Math.max(0.4, period * 0.5)));
    const fl = 0.45 + 0.55 * hash01(tick * 19.7 + rank * 13.1);
    if (anyRec) {
      r = Math.round(cA[0] + (cB[0] - cA[0]) * fl);
      g = Math.round(cA[1] + (cB[1] - cA[1]) * fl);
      b = Math.round(cA[2] + (cB[2] - cA[2]) * fl);
    } else {
      [r, g, b] = lerpRgb([255, 30, 0], [255, 175, 10], fl);
    }
    dimMul = 0.5 + 0.5 * fl;
  } else if (tp === "gold_shimmer") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 + rank * 1.7);
    if (anyRec) {
      r = Math.round(cA[0] + (cB[0] - cA[0]) * k);
      g = Math.round(cA[1] + (cB[1] - cA[1]) * k);
      b = Math.round(cA[2] + (cB[2] - cA[2]) * k);
      w = (isWhiteA || isWhiteB) ? Math.round(140 * k) : 0;
    } else {
      [r, g, b] = lerpRgb([255, 185, 20], [255, 245, 210], k);
      w = Math.round(160 * k);
    }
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
  } else if (tp === "mc_warm") {
    r = 255; g = 205; b = 130; w = 210; dimMul = 0.85;
  } else if (tp === "stage_white") {
    r = 255; g = 255; b = 255; w = 255; dimMul = 0.90;
  } else if (tp === "color_hold") {
    [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = 1.0;
  } else if (tp === "static_split") {
    const isOuter = n <= 1 ? false : (n === 2 ? rank === 1 : (rank === 0 || rank === n - 1));
    [r, g, b] = isOuter ? cB : cA;
    w = (isOuter ? isWhiteB : isWhiteA) ? 255 : 0;
    dimMul = isOuter ? 0.65 : 0.85;
  } else if (tp === "ambient_glow") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    [r, g, b] = lerpRgb(cA, cB, k);
    w = Math.round(((isWhiteA ? (1 - k) : 0) + (isWhiteB ? k : 0)) * 200);
    dimMul = 0.72 + 0.20 * k;
  } else if (tp === "aurora_borealis") {
    const stops = [[20, 235, 140], [0, 210, 255], [155, 45, 255]];
    const pos = u * stops.length;
    const i0 = Math.floor(pos) % stops.length;
    const i1 = (i0 + 1) % stops.length;
    [r, g, b] = lerpRgb(stops[i0], stops[i1], pos - Math.floor(pos));
    dimMul = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2));
  } else if (tp === "meteor_tail") {
    const pos = n > 1 ? rank / n : 0;
    const d = ((uSync - pos) % 1 + 1) % 1;
    const tail = Math.pow(1 - d, 2.0);
    [r, g, b] = lerpRgb(cB, cA, tail);
    dimMul = 0.12 + 0.88 * tail;
  } else if (tp === "split_lr_swap") {
    const half = uSync < 0.5;
    const useA = n <= 1 ? half : ((rank < n / 2) ? half : !half);
    [r, g, b] = useA ? cA : cB;
    dimMul = 0.72 + 0.28 * Math.pow(Math.sin(uSync * Math.PI * 2), 2);
  } else if (tp === "dual_wave") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    [r, g, b] = lerpRgb(cA, cB, k);
    dimMul = 0.75 + 0.25 * k;
  } else if (tp === "wash_white_hit") {
    if (u < 0.14) { r = 255; g = 255; b = 255; w = 255; dimMul = 1.0; }
    else { [r, g, b] = cA; w = 0; dimMul = 0.72; }
  } else if (tp === "candle_amber") {
    const fl = 0.5 + 0.30 * Math.sin(u * Math.PI * 2 + rank * 1.9) + 0.20 * Math.sin(u * Math.PI * 6 + rank * 3.1);
    [r, g, b] = lerpRgb([255, 95, 12], [255, 195, 75], fl);
    w = Math.round(90 * fl);
    dimMul = 0.58 + 0.34 * fl;
  } else if (tp === "club_rgb3") {
    const cols = [[255, 20, 20], [20, 235, 65], [25, 95, 255]];
    const idx = (rank + Math.floor(uSync * 3)) % 3;
    [r, g, b] = cols[idx];
    dimMul = ((uSync * 3) % 1) < 0.78 ? 1.0 : 0.22;
  } else if (tp === "outer_inner_swap") {
    const half = uSync < 0.5;
    if (n <= 1) {
      [r, g, b] = half ? cA : cB;
      dimMul = ((uSync * 2) % 1) < 0.72 ? 1.0 : 0.14;
    } else {
      const isOuter = n === 2 ? rank === 0 : (rank === 0 || rank === n - 1);
      const on = half ? isOuter : !isOuter;
      [r, g, b] = isOuter ? cA : cB;
      dimMul = on ? 1.0 : 0.14;
    }
  } else if (tp === "fade_black_ab") {
    if (u < 0.5) { [r, g, b] = cA; dimMul = Math.sin((u * 2) * Math.PI); }
    else { [r, g, b] = cB; dimMul = Math.sin(((u - 0.5) * 2) * Math.PI); }
  } else if (tp === "uv_magenta") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    [r, g, b] = lerpRgb([95, 10, 255], [255, 25, 195], k);
    dimMul = 0.45 + 0.55 * k;
  } else if (tp === "kendang_accent") {
    const isTak = (u < 0.14) || (u >= 0.24 && u < 0.38);
    const isDut = (u >= 0.50 && u < 0.86);
    if (isTak) { [r, g, b] = cB; dimMul = 1.0; }
    else if (isDut) { [r, g, b] = cA; dimMul = 1.0; }
    else { [r, g, b] = cA; dimMul = 0.15; }
  } else if (tp === "step_stack") {
    const totalSlots = n + 2;
    const step = Math.floor(uSync * totalSlots) % totalSlots;
    if (step < n) {
      if (rank <= step) { [r, g, b] = rank === step ? cA : cB; dimMul = 1.0; }
      else { [r, g, b] = cB; dimMul = 0.06; }
    } else if (step === n) {
      r = 255; g = 255; b = 255; w = 220; dimMul = 1.0;
    } else {
      [r, g, b] = cA; dimMul = 0.12;
    }
  } else if (tp === "gold_sparkle") {
    const tick = Math.floor(tmSec / Math.max(0.08, period / 10));
    const isHit = n <= 1 ? (hash01(tick * 31.7) > 0.62) : (rank === Math.floor(hash01(tick * 31.7) * n));
    if (isHit) { r = 255; g = 255; b = 255; w = 255; dimMul = 1.0; }
    else { r = 255; g = 185; b = 20; w = 90; dimMul = 0.65; }
  } else if (tp === "slow_interlude") {
    const stops = [[20, 85, 255], [110, 45, 255], [0, 210, 255]];
    const pos = u * stops.length;
    const i0 = Math.floor(pos) % stops.length;
    const i1 = (i0 + 1) % stops.length;
    [r, g, b] = lerpRgb(stops[i0], stops[i1], pos - Math.floor(pos));
    dimMul = 0.58 + 0.34 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2));
  } else if (tp === "tri_tone_shift") {
    const cols = [[255, 25, 35], [255, 215, 0], [0, 225, 255]];
    const idx = (rank + Math.floor(uSync * 6)) % 3;
    [r, g, b] = cols[idx];
    dimMul = 0.92;
  } else if (tp === "buildup_roll") {
    if (u < 0.72) {
      const env = Math.pow(Math.sin((u / 0.72) * Math.PI * 2), 2);
      [r, g, b] = cA; dimMul = 0.45 + 0.55 * env;
    } else {
      const rp = (u - 0.72) / 0.28;
      const step = Math.floor(rp * 8);
      const on = ((rp * 8) % 1) < 0.55;
      [r, g, b] = step % 2 === 0 ? cA : cB;
      dimMul = on ? 1.0 : 0.14;
    }
  } else if (tp === "duet_crossfade") {
    const wave = 0.5 + 0.5 * Math.sin(uSync * Math.PI * 2);
    if (n <= 1) {
      [r, g, b] = lerpRgb(cA, cB, wave);
      dimMul = 0.72 + 0.25 * wave;
    } else {
      const left = rank < n / 2;
      [r, g, b] = left ? cA : cB;
      dimMul = left ? (0.28 + 0.72 * wave) : (0.28 + 0.72 * (1 - wave));
    }
  } else if (tp === "neon_snap4") {
    const cols = [[255, 25, 185], [255, 225, 0], [0, 235, 255], [255, 30, 30]];
    const idx = (Math.floor(u * 4) + rank) % 4;
    [r, g, b] = cols[idx];
    dimMul = 1.0;
  } else if (tp === "reff_4beat") {
    const beat = Math.floor(uSync * 4) % 4;
    const sub = (uSync * 4) % 1;
    if (beat === 0 && sub < 0.22) {
      r = 255; g = 255; b = 255; w = 255; dimMul = 1.0;
    } else {
      const useA = ((rank + beat) % 2 === 0);
      [r, g, b] = useA ? cA : cB;
      dimMul = sub < 0.65 ? 1.0 : 0.16;
    }
  } else if (tp === "crimson_gold") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    [r, g, b] = lerpRgb([195, 12, 28], [255, 190, 35], k);
    w = Math.round(75 * k);
    dimMul = 0.55 + 0.40 * k;
  }

  dimMul = applyColorPatternWaveMod(dimMul, cyc, spreadOff, c, "par");
  _parRetObj.dimMul = clamp(dimMul * intScale, 0, 1);
  _parRetObj.r = r; _parRetObj.g = g; _parRetObj.b = b; _parRetObj.w = w;
  return _parRetObj;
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
  cyan_pink:       { name: "Cyan-Pink Club Hit",      cat: "rgb"     },
  rainbow_run:     { name: "Rainbow Flash Run",       cat: "rgb"     },
  // Standby (MC / Jeda Tenang)
  st_soft_fill:    { name: "MC Soft Fill",            cat: "standby" },
  st_white_amb:    { name: "Stage White Ambient",     cat: "standby" },
  st_solid_wash:   { name: "Solid Color Wash",        cat: "standby" },
  st_dual_tint:    { name: "Dual Tint A/B",           cat: "standby" },
  st_breath_glow:  { name: "Gentle Breath Glow",      cat: "standby" },
  // Populer (10)
  double_tap:      { name: "Double-Tap Flash",        cat: "hype"    },
  triple_burst:    { name: "Triple Burst Hit",        cat: "hype"    },
  white_decay:     { name: "White Blinder Decay",     cat: "rgb"     },
  split_lr_str:    { name: "Split Kiri–Kanan Strobe", cat: "chase"   },
  outer_inner_str: { name: "Luar–Dalam Burst",        cat: "chase"   },
  dual_comet:      { name: "Dual Comet Crossing",     cat: "chase"   },
  col_white_alt:   { name: "Warna ↔ Putih Strobe",    cat: "rgb"     },
  offbeat_hit:     { name: "Off-Beat Upbeat Hit",     cat: "hype"    },
  rand_pair:       { name: "Random Pair Flash",       cat: "chase"   },
  red_amber_alert: { name: "Red–Amber Club Alert",    cat: "rgb"     },
  // Dangdut (10)
  kendang_sync3:   { name: "Kendang Sync 3-Hit",      cat: "dangdut" },
  endbar_roll:     { name: "End-Bar Double Roll",     cat: "dangdut" },
  gold_white_spark:{ name: "Gold–White Spark",        cat: "dangdut" },
  break_stop:      { name: "Break Stop Hit",          cat: "dangdut" },
  wings_swap_ab:   { name: "Wings Swap A/B",          cat: "dangdut" },
  backbeat_24:     { name: "Backbeat 2 & 4",          cat: "dangdut" },
  neon_flash_run:  { name: "Neon Flash Run",          cat: "dangdut" },
  stage4_rise:     { name: "4-Stage Speed Rise",      cat: "dangdut" },
  zigzag_chase:    { name: "Zig-Zag Chase",           cat: "dangdut" },
  reff_allout:     { name: "Reff All-Out Hit",        cat: "dangdut" }
};

function getStrobeEffectivePeriodSec(cfg = null) {
  const c = cfg || (state && state.ppStrobe) || { period: 2, beats: 2 };
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.06, (c.beats || 2) * beatSec);
  }
  return Math.max(0.25, c.period || 2);
}

// GUARD: Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
function evalStrobePatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null, isLiveBase = false) {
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
  const useRecA = !!c.useRecipeA;
  const useRecB = !!c.useRecipeB;
  const cA = typeof resolvePatternColorIntoBuf === "function"
    ? resolvePatternColorIntoBuf(c.colA || "#ffffff", useRecA ? 1 : 0, isLiveBase, _patColABuf)
    : hexToRgb(c.colA || "#ffffff");
  const cB = typeof resolvePatternColorIntoBuf === "function"
    ? resolvePatternColorIntoBuf(c.colB || "#00e5ff", useRecB ? 2 : 0, isLiveBase, _patColBBuf)
    : hexToRgb(c.colB || "#00e5ff");
  const tp = c.type || "drop_mgun";

  let r = cA[0], g = cA[1], b = cA[2], w = 0, dimMul = 0, strobe = 0;
  const isWhiteA = (cA[0] > 235 && cA[1] > 235 && cA[2] > 235);
  const isWhiteB = (cB[0] > 235 && cB[1] > 235 && cB[2] > 235);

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
  } else if (tp === "st_soft_fill") {
    r = 255; g = 195; b = 115; w = 150; dimMul = 0.45;
  } else if (tp === "st_white_amb") {
    r = 255; g = 255; b = 255; w = 220; dimMul = 0.50;
  } else if (tp === "st_solid_wash") {
    [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = 0.65;
  } else if (tp === "st_dual_tint") {
    const useA = (rank % 2 === 0);
    [r, g, b] = useA ? cA : cB;
    w = (useA ? isWhiteA : isWhiteB) ? 255 : 0;
    dimMul = 0.55;
  } else if (tp === "st_breath_glow") {
    const k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
    [r, g, b] = lerpRgb(cA, cB, k);
    w = Math.round(((isWhiteA ? (1 - k) : 0) + (isWhiteB ? k : 0)) * 200);
    dimMul = 0.35 + 0.30 * k;
  } else if (tp === "double_tap") {
    const on = (u < 0.08) || (u >= 0.14 && u < 0.22);
    r = 255; g = 255; b = 255; w = 255; dimMul = on ? 1 : 0;
  } else if (tp === "triple_burst") {
    const sub = (u * 2) % 1;
    const on = (sub < 0.10) || (sub >= 0.16 && sub < 0.26) || (sub >= 0.32 && sub < 0.42);
    [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = on ? 1 : 0;
  } else if (tp === "white_decay") {
    r = 255; g = 255; b = 255; w = 255;
    dimMul = u < 0.16 ? 1 : clamp(Math.pow(1 - (u - 0.16) / 0.84, 1.8), 0.04, 1);
  } else if (tp === "split_lr_str") {
    const left = n <= 1 ? true : (rank < n / 2);
    const half = u < 0.5;
    const hitSide = n <= 1 ? true : (left ? half : !half);
    const useA = n <= 1 ? half : left;
    [r, g, b] = useA ? cA : cB;
    w = (useA ? isWhiteA : isWhiteB) ? 255 : 0;
    dimMul = (hitSide && ((u * 8) % 1) < 0.48) ? 1 : 0;
  } else if (tp === "outer_inner_str") {
    const isOuter = n <= 1 ? true : (n === 2 ? rank === 0 : (rank === 0 || rank === n - 1));
    const half = u < 0.5;
    const hitGroup = n <= 1 ? true : (half ? isOuter : !isOuter);
    const useA = n <= 1 ? half : isOuter;
    [r, g, b] = useA ? cA : cB;
    w = (useA ? isWhiteA : isWhiteB) ? 255 : 0;
    dimMul = (hitGroup && ((u * 8) % 1) < 0.48) ? 1 : 0;
  } else if (tp === "dual_comet") {
    const slotA = Math.floor(u * n) % n;
    const slotB = n - 1 - slotA;
    const hitA = rank === slotA;
    const hitB = rank === slotB;
    const pulse = n <= 2 ? (((u * 4) % 1) < 0.48) : true;
    if (hitA && hitB) { r = 255; g = 255; b = 255; w = 255; dimMul = pulse ? 1 : 0; }
    else if (hitA) { [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = pulse ? 1 : 0; }
    else if (hitB) { [r, g, b] = cB; w = isWhiteB ? 255 : 0; dimMul = pulse ? 1 : 0; }
    else { [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = 0; }
  } else if (tp === "col_white_alt") {
    const step = Math.floor(u * 4) % 2;
    const on = ((u * 4) % 1) < 0.42;
    if (step === 0) { [r, g, b] = cA; w = isWhiteA ? 255 : 0; }
    else { r = 255; g = 255; b = 255; w = 255; }
    dimMul = on ? 1 : 0;
  } else if (tp === "offbeat_hit") {
    const sub = (u * 2) % 1;
    const on = (sub >= 0.45 && sub < 0.65);
    [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = on ? 1 : 0;
  } else if (tp === "rand_pair") {
    const tick = Math.floor(tmSec / Math.max(0.06, period / 12));
    const p1 = Math.floor(hash01(tick * 41.3) * n);
    const p2 = n > 1 ? (p1 + 1 + Math.floor(hash01(tick * 83.7 + 7) * (n - 1))) % n : p1;
    const gate = n <= 2 ? 0.48 : 0.25;
    const on = (rank === p1 || rank === p2) && hash01(tick * 19.1) > gate;
    [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = on ? 1 : 0;
  } else if (tp === "red_amber_alert") {
    const step = Math.floor(u * 6) % 2;
    const on = ((u * 6) % 1) < 0.48;
    [r, g, b] = step === 0 ? [255, 18, 18] : [255, 130, 0];
    w = 0; dimMul = on ? 1 : 0;
  } else if (tp === "kendang_sync3") {
    const h1 = u < 0.14;
    const h2 = u >= 0.32 && u < 0.42;
    const h3 = u >= 0.52 && u < 0.62;
    const on = h1 || h2 || h3;
    [r, g, b] = h1 ? cA : cB;
    w = (h1 ? isWhiteA : isWhiteB) ? 255 : 0;
    dimMul = on ? (h1 ? 1.0 : 0.85) : 0;
  } else if (tp === "endbar_roll") {
    if (u < 0.72) {
      [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = u < 0.10 ? 1 : 0;
    } else {
      const rollOn = ((((u - 0.72) / 0.28) * 6) % 1) < 0.48;
      r = 255; g = 255; b = 255; w = 255; dimMul = rollOn ? 1 : 0;
    }
  } else if (tp === "gold_white_spark") {
    const tick = Math.floor(tmSec / Math.max(0.06, period / 14));
    if (n <= 1) {
      const h = hash01(tick * 37.9);
      if (h > 0.72) { r = 255; g = 255; b = 255; w = 255; dimMul = 1; }
      else if (h > 0.42) { r = 255; g = 195; b = 15; w = 0; dimMul = 0.95; }
      else { r = 255; g = 185; b = 20; w = 0; dimMul = 0; }
    } else {
      const p1 = Math.floor(hash01(tick * 37.9) * n);
      const p2 = (p1 + 1 + Math.floor(hash01(tick * 73.1 + 5) * (n - 1))) % n;
      const gateOn = n > 2 || hash01(tick * 19.7) > 0.28;
      if (gateOn && rank === p1) { r = 255; g = 255; b = 255; w = 255; dimMul = 1; }
      else if (gateOn && rank === p2) { r = 255; g = 195; b = 15; w = 0; dimMul = 0.95; }
      else { r = 255; g = 185; b = 20; w = 0; dimMul = 0; }
    }
  } else if (tp === "break_stop") {
    const on = u < 0.12;
    r = 255; g = 255; b = 255; w = 255; dimMul = on ? 1 : 0;
  } else if (tp === "wings_swap_ab") {
    const halfN = Math.max(1, Math.ceil(n / 2));
    const symR = Math.min(rank, n - 1 - rank);
    const firstHalf = u < 0.5;
    const locU = firstHalf ? (u * 2) : ((u - 0.5) * 2);
    const rawSlot = Math.floor(locU * halfN) % halfN;
    const slot = firstHalf ? (halfN - 1 - rawSlot) : rawSlot;
    const pulse = halfN <= 1 ? (((locU * 4) % 1) < 0.48) : true;
    [r, g, b] = firstHalf ? cA : cB;
    w = (firstHalf ? isWhiteA : isWhiteB) ? 255 : 0;
    dimMul = (symR === slot && pulse) ? 1 : 0;
  } else if (tp === "backbeat_24") {
    const on = (u >= 0.25 && u < 0.37) || (u >= 0.75 && u < 0.87);
    [r, g, b] = cA; w = isWhiteA ? 255 : 0; dimMul = on ? 1 : 0;
  } else if (tp === "neon_flash_run") {
    const cols = [[0, 235, 255], [255, 25, 180], [255, 220, 0]];
    const slot = Math.floor(u * n) % n;
    const pulse = n <= 1 ? (((u * 6) % 1) < 0.48) : true;
    [r, g, b] = cols[(Math.floor(u * 6) + rank) % 3];
    w = 0; dimMul = (rank === slot && pulse) ? 1 : 0;
  } else if (tp === "stage4_rise") {
    const q = Math.min(3, Math.floor(u * 4));
    const locU = u * 4 - q;
    const reps = [1, 2, 4, 8][q];
    const on = ((locU * reps) % 1) < 0.45;
    if (q === 3) { r = 255; g = 255; b = 255; w = 255; }
    else { [r, g, b] = cA; w = isWhiteA ? 255 : 0; }
    dimMul = on ? 1 : 0;
  } else if (tp === "zigzag_chase") {
    const halfEven = Math.ceil(n / 2);
    const slot = Math.floor(u * n) % n;
    const target = slot < halfEven ? (slot * 2) : ((slot - halfEven) * 2 + 1);
    const pulse = n <= 1 ? (((u * 4) % 1) < 0.48) : true;
    [r, g, b] = slot < halfEven ? cA : cB;
    w = (slot < halfEven ? isWhiteA : isWhiteB) ? 255 : 0;
    dimMul = (rank === target && pulse) ? 1 : 0;
  } else if (tp === "reff_allout") {
    if (u >= 0.75) {
      const on = ((((u - 0.75) / 0.25) * 2) % 1) < 0.65;
      r = 255; g = 255; b = 255; w = 255; dimMul = on ? 1 : 0;
    } else {
      const step = Math.floor(u * 8) % 2;
      const on = (n <= 1 || rank % 2 === step) && (((u * 8) % 1) < 0.55);
      [r, g, b] = step === 0 ? cA : cB;
      w = (step === 0 ? isWhiteA : isWhiteB) ? 255 : 0;
      dimMul = on ? 1 : 0;
    }
  }

  dimMul = applyColorPatternWaveMod(dimMul, cyc, spreadOff, c, "strobe");
  // SELALU macro: 0 agar Strobe tidak pernah terkunci simbol/huruf acak!
  _strRetObj.dimMul = clamp(dimMul * intScale, 0, 1);
  _strRetObj.r = r; _strRetObj.g = g; _strRetObj.b = b; _strRetObj.w = w;
  _strRetObj.strobe = strobe; _strRetObj.macro = 0;
  return _strRetObj;
}


/* ============================================================================
   4. KINEMATICS, 40 PATTERNS, FIXED CHASE (BEAM/PAR/STROBE) & STROBE MOD
   ============================================================================ */
function getEffectivePeriodSec() {
  if (state.bpmSync) {
    const beatSec = 60 / clamp(state.bpm, 40, 240);
    return Math.max(0.06, (state.pp.beats || 4) * beatSec);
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
    return Math.max(0.06, (state.chase.beats || 2) * beatSec);
  }
  return Math.max(0.2, state.chase.period || 2);
}

function tpUsesPerUnitSpread(tp) {
  return tp === "wings_out" || tp === "wings_in" || tp === "bolt_lr" || tp === "bolt_rl" || tp === "pingpong" || tp === "oddeven_can" || tp === "rainbow_run" || tp === "police_split" || tp === "cyan_pink" || tp === "split_lr_str" || tp === "outer_inner_str" || tp === "dual_comet" || tp === "wings_swap_ab" || tp === "neon_flash_run" || tp === "zigzag_chase" || tp === "reff_allout";
}

function resolvePatternTargetsForType(typeKey, targetMode = "all", isLiveBase = false) {
  const sortByX = (a, b) => (state.fx[a].x - state.fx[b].x) || (a - b);
  const applyOrder = (arr) => (typeof orderFixtureIndicesByLayout === "function" ? orderFixtureIndicesByLayout(arr, isLiveBase) : arr);
  const allOfType = state.fx
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => f.type === typeKey && !(getFixtureProfile(f) && getFixtureProfile(f).isRawDirect))
    .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
    .map((o) => o.i);
  if (!allOfType.length) return [];
  const t = String(targetMode || "all");
  if (t === "selected") {
    const chosen = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === typeKey && !(getFixtureProfile(state.fx[i]) && getFixtureProfile(state.fx[i]).isRawDirect)).sort(sortByX);
    return applyOrder(chosen.length ? chosen : allOfType);
  }
  if (t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    if (grp) {
      const matched = grp.indices.filter((i) => state.fx[i] && state.fx[i].type === typeKey && !(getFixtureProfile(state.fx[i]) && getFixtureProfile(state.fx[i]).isRawDirect)).sort(sortByX);
      return applyOrder(matched);
    }
    return [];
  }
  return applyOrder(allOfType);
}

function getParPatternTargetIndices(isLiveBase = false) {
  return resolvePatternTargetsForType("par", (state.ppPar && state.ppPar.target) || "all", isLiveBase);
}

function getStrobePatternTargetIndices(isLiveBase = false) {
  return resolvePatternTargetsForType("strobe", (state.ppStrobe && state.ppStrobe.target) || "all", isLiveBase);
}

function evalBeamFxForFixture(fxIdx, rank, totalCount, tmSec) {
  return evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, state.pp);
}

/**
 * FIXED: Chase sekarang mendukung Beam Saja, Semua Lampu, Par+Strobe, Par Saja, dan Strobe Saja!
 */
function getChaseTargetIndices(isLiveBase = false) {
  const t = state.chase.target;
  const applyOrder = (arr) => (typeof orderFixtureIndicesByLayout === "function" ? orderFixtureIndicesByLayout(arr, isLiveBase) : arr);
  if (typeof t === "string" && t.startsWith("grp:")) {
    const gid = t.slice(4);
    const grp = (state.customGroups || []).find((g) => g.id === gid);
    if (!grp) return [];
    return applyOrder(grp.indices
      .filter((i) => state.fx[i] && !(getFixtureProfile(state.fx[i]) && getFixtureProfile(state.fx[i]).isRawDirect))
      .sort((a, b) => state.fx[a].x - state.fx[b].x || a - b));
  }
  return applyOrder(state.fx
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => {
      if (getFixtureProfile(f) && getFixtureProfile(f).isRawDirect) return false;
      if (t === "all") return true;
      if (t === "both") return f.type === "par" || f.type === "strobe";
      return f.type === t;
    })
    .sort((a, b) => a.f.x - b.f.x || a.i - b.i)
    .map((o) => o.i));
}

function evalChaseWavePulse(dist01, widthNorm, waveform) {
  if (dist01 >= widthNorm) return 0;
  const t = dist01 / Math.max(0.01, widthNorm);
  if (waveform === "smooth") return Math.sin(t * Math.PI);
  if (waveform === "meteor") return Math.pow(1 - t, 1.85);
  if (waveform === "ramp")   return Math.pow(t, 1.45);
  return 1;
}

function evalChaseForFixture(fxIdx, tmSec, forceActive = false, isLiveBase = false) {
  if (!forceActive && !chaseRunning) return null;
  return evalCustomChaseForFixture(fxIdx, tmSec, state.chase, !forceActive, isLiveBase);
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

  const panRange = Math.max(180, Number(f.panRange) || 540);
  const tiltRange = Math.max(90, Number(f.tiltRange) || 270);
  const maxPanRad = (panRange / 2) * DEG2RAD;
  const maxTiltRad = (tiltRange / 2) * DEG2RAD;
  const curPanRad = ((clamp(Number(f.pan ?? 127.5), 0, 255) / 255) - 0.5) * panRange * DEG2RAD;
  const curTiltRad = ((clamp(Number(f.tilt ?? 108), 0, 255) / 255) - 0.5) * tiltRange * DEG2RAD;

  const ptBnd = typeof getFixturePanTiltBounds === "function" ? getFixturePanTiltBounds(f, -1) : null;
  const useLim = !!(ptBnd ? ptBnd.enabled : (f.type === "beam" && typeof state !== "undefined" && state.ptLimit && state.ptLimit.enabled));
  const limPMin = useLim ? (ptBnd ? ptBnd.panMin : Math.min(state.ptLimit.panMin, state.ptLimit.panMax)) : 0;
  const limPMax = useLim ? (ptBnd ? ptBnd.panMax : Math.max(state.ptLimit.panMin, state.ptLimit.panMax)) : 255;
  const limTMin = useLim ? (ptBnd ? ptBnd.tiltMin : Math.min(state.ptLimit.tiltMin, state.ptLimit.tiltMax)) : 0;
  const limTMax = useLim ? (ptBnd ? ptBnd.tiltMax : Math.max(state.ptLimit.tiltMin, state.ptLimit.tiltMax)) : 255;
  const panToDmx = (rad) => ((rad * RAD2DEG) / panRange + 0.5) * 255;
  const tiltToDmx = (rad) => ((rad * RAD2DEG) / tiltRange + 0.5) * 255;
  const inPtLimit = (pDmx, tDmx) => !useLim || (pDmx >= limPMin - 1e-3 && pDmx <= limPMax + 1e-3 && tDmx >= limTMin - 1e-3 && tDmx <= limTMax + 1e-3);

  const tBase = Math.acos(clamp(-ly, -1, 1));
  if (tBase < 1e-4) {
    f.pan = clamp(Number(f.pan ?? 127.5), limPMin, limPMax);
    f.tilt = clamp(127.5, limTMin, limTMax);
    return;
  }
  if (tBase > Math.PI - 1e-4) {
    const tNeg = tiltToDmx(-maxTiltRad);
    const tPos = tiltToDmx(maxTiltRad);
    const preferPos = curTiltRad > 0;
    const tPick = inPtLimit(clamp(f.pan ?? 127.5, limPMin, limPMax), preferPos ? tPos : tNeg)
      ? (preferPos ? tPos : tNeg)
      : (inPtLimit(clamp(f.pan ?? 127.5, limPMin, limPMax), preferPos ? tNeg : tPos) ? (preferPos ? tNeg : tPos) : (preferPos ? tPos : tNeg));
    f.pan = clamp(Number(f.pan ?? 127.5), limPMin, limPMax);
    f.tilt = clamp(tPick, limTMin, limTMax);
    return;
  }

  // Base Sorotan Kepala (headYaw): selalu searah baseYaw (+90° = Kanan) di mode Truss maupun Lantai
  const headYawEff = typeof getBeamHeadYawRad === "function"
    ? getBeamHeadYawRad(f)
    : ((f.type === "beam" ? (f.headYaw || 0) : 0) * (standing ? -1 : 1) * DEG2RAD);
  const rawP = Math.atan2(-lx, -lz) - headYawEff;
  const pBase = Math.atan2(Math.sin(rawP), Math.cos(rawP));

  const candidates = [
    [pBase, tBase],
    [pBase - 2 * Math.PI, tBase],
    [pBase + 2 * Math.PI, tBase],
    [pBase + Math.PI, -tBase],
    [pBase - Math.PI, -tBase]
  ];

  // Skor anti-lompatan flip 180°: prioritaskan cabang kanonik ct <= 0 (seragam antar-lampu) + jarak terdekat ke curPan
  const scoreCand = (cp, ct) => Math.abs(cp - curPanRad) + 0.15 * Math.abs(cp) + (ct > 1e-4 ? 4.0 : 0);

  let bestTier1 = null, bestScore1 = Infinity;
  let bestTier2 = null, bestScore2 = Infinity;
  for (let c = 0; c < candidates.length; c++) {
    const cp = candidates[c][0], ct = candidates[c][1];
    if (Math.abs(cp) > maxPanRad + 1e-4 || Math.abs(ct) > maxTiltRad + 1e-4) continue;
    const pDmx = panToDmx(cp), tDmx = tiltToDmx(ct);
    const sc = scoreCand(cp, ct);
    if (inPtLimit(pDmx, tDmx)) {
      if (sc < bestScore1) { bestScore1 = sc; bestTier1 = [pDmx, tDmx]; }
    } else if (sc < bestScore2) {
      bestScore2 = sc;
      bestTier2 = [pDmx, tDmx];
    }
  }

  if (bestTier1) {
    f.pan = clamp(bestTier1[0], 0, 255);
    f.tilt = clamp(bestTier1[1], 0, 255);
    return;
  }

  // Fallback jika target di dead-zone (tBase > maxTiltRad) atau semua kandidat terpotong ptLimit:
  // cari pasangan (cp, ct) dalam rentang yang meminimalkan error sudut 3D terhadap target (lx, ly, lz)
  const clampedT = clamp(tBase, -maxTiltRad, maxTiltRad);
  const fbCands = [
    [pBase, clampedT],
    [pBase - 2 * Math.PI, clampedT],
    [pBase + 2 * Math.PI, clampedT],
    [pBase + Math.PI, -clampedT],
    [pBase - Math.PI, -clampedT]
  ];
  let bestFbP = bestTier2 ? bestTier2[0] : panToDmx(clamp(pBase, -maxPanRad, maxPanRad));
  let bestFbT = bestTier2 ? bestTier2[1] : tiltToDmx(clampedT);
  let bestFbCost = Infinity;
  for (let c = 0; c < fbCands.length; c++) {
    const cpClamped = clamp(fbCands[c][0], -maxPanRad, maxPanRad);
    const ctClamped = clamp(fbCands[c][1], -maxTiltRad, maxTiltRad);
    const pDmx = clamp(panToDmx(cpClamped), limPMin, limPMax);
    const tDmx = clamp(tiltToDmx(ctClamped), limTMin, limTMax);
    const pAct = ((pDmx / 255) - 0.5) * panRange * DEG2RAD + headYawEff;
    const tAct = ((tDmx / 255) - 0.5) * tiltRange * DEG2RAD;
    const ax = -Math.sin(tAct) * Math.sin(pAct);
    const ay = -Math.cos(tAct);
    const az = -Math.sin(tAct) * Math.cos(pAct);
    const angErr = Math.acos(clamp(ax * lx + ay * ly + az * lz, -1, 1));
    const cost = angErr * 100 + Math.abs((((pDmx / 255) - 0.5) * panRange * DEG2RAD) - curPanRad) * 0.2;
    if (cost < bestFbCost) {
      bestFbCost = cost;
      bestFbP = pDmx;
      bestFbT = tDmx;
    }
  }
  f.pan = clamp(bestFbP, 0, 255);
  f.tilt = clamp(bestFbT, 0, 255);
}

function evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, ppCfg) {
  const def = PATTERNS_DEF[ppCfg.type] || PATTERNS_DEF.ballyhoo;
  const beatSec = 60 / clamp(state.bpm, 40, 240);
  const period = state.bpmSync ? Math.max(0.25, (ppCfg.beats || 4) * beatSec) : Math.max(0.5, ppCfg.period || 4);
  const f = state.fx[fxIdx];
  const mt = computeMatricksRank(rank, totalCount, ppCfg);
  const wingsVal = mt.wings;
  const panSign = mt.panSign;
  let cyc = computeDirectedCyclePos(tmSec / period, ppCfg.dirMode, !!ppCfg.rev);
  // Master Cross untuk Beam Pan/Tilt: bentuk fase (tanpa low-pass) sehingga amplitudo gerak 100% utuh!
  const mCrossBeam = typeof getMasterCrossForType === "function" ? getMasterCrossForType("beam") : null;
  if (mCrossBeam !== null && mCrossBeam < 25) {
    const s4 = cyc * 4;
    const k4 = Math.floor(s4);
    const f4 = s4 - k4;
    const w4 = clamp(mCrossBeam / 25, 0, 1);
    const shaped = w4 <= 0.02 ? 0 : (f4 >= w4 ? 1 : ((f4 / w4) * (f4 / w4) * (3 - 2 * (f4 / w4))));
    cyc = (k4 + shaped) * 0.25;
  }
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

  if (wingsVal >= 2 && totalCount > 1) {
    if (wingsVal === 2 && !ppCfg.shuffle && (ppCfg.block || 1) === 1 && !(ppCfg.group >= 2) && f && Math.abs(f.x) > 0.05) {
      if (f.x > 0.05) a = -a;
    } else if (panSign < 0) {
      a = -a;
    }
  }
  // Kompensasi orientasi mount "standing" (rotasi Z 180°) agar +panOff selalu searah ruang dunia pada rig campuran truss+lantai
  if (f && f.mount === "standing") a = -a;

  const panSz = Number.isFinite(Number(ppCfg.panSize)) ? Number(ppCfg.panSize) : (ppCfg.size || 40);
  const tiltSz = Number.isFinite(Number(ppCfg.tiltSize)) ? Number(ppCfg.tiltSize) : (ppCfg.size || 40);
  return { panOff: a * panSz * 0.5, tiltOff: b * tiltSz, dimMul };
}

function _getChaseTargetListCached(targetStr, isLiveBase = false) {
  const t = targetStr || "beam";
  const fx = state.fx;
  const fxLen = fx.length;
  let grpSig = "";
  if (typeof t === "string" && t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    grpSig = grp ? grp.indices.join(",") : "";
  }
  const l2dSig = typeof getLayoutOrderSignature === "function" ? getLayoutOrderSignature(isLiveBase) : "";
  const fullSig = grpSig + "|" + (isLiveBase ? "1" : "0") + "|" + l2dSig;
  if (_chaseTargetCache.fxRef === fx && _chaseTargetCache.fxLen === fxLen && _chaseTargetCache.target === t && _chaseTargetCache.grpSig === fullSig) {
    let ok = true;
    for (let i = 0; i < fxLen; i++) {
      const f = fx[i];
      if (!f || _chaseTargetCache.types[i] !== f.type || _chaseTargetCache.profIds[i] !== f.profileId || _chaseTargetCache.xs[i] !== f.x) {
        ok = false;
        break;
      }
    }
    if (ok) return _chaseTargetCache.list;
  }
  let list;
  if (typeof t === "string" && t.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === t.slice(4));
    list = grp ? grp.indices.filter((idx) => fx[idx] && !(getFixtureProfile(fx[idx]) && getFixtureProfile(fx[idx]).isRawDirect)).sort((a, b) => fx[a].x - fx[b].x || a - b) : [];
  } else {
    list = [];
    for (let idx = 0; idx < fxLen; idx++) {
      const x = fx[idx];
      if (!x || (getFixtureProfile(x) && getFixtureProfile(x).isRawDirect)) continue;
      if (t === "all" || (t === "both" ? (x.type === "par" || x.type === "strobe") : x.type === t)) {
        list.push(idx);
      }
    }
    list.sort((a, b) => fx[a].x - fx[b].x || a - b);
  }
  if (typeof orderFixtureIndicesByLayout === "function") {
    list = orderFixtureIndicesByLayout(list, isLiveBase);
  }
  _chaseTargetCache.fxRef = fx;
  _chaseTargetCache.fxLen = fxLen;
  _chaseTargetCache.target = t;
  _chaseTargetCache.grpSig = fullSig;
  _chaseTargetCache.types.length = fxLen;
  _chaseTargetCache.profIds.length = fxLen;
  _chaseTargetCache.xs.length = fxLen;
  for (let i = 0; i < fxLen; i++) {
    const f = fx[i];
    _chaseTargetCache.types[i] = f ? f.type : "";
    _chaseTargetCache.profIds[i] = f ? f.profileId : "";
    _chaseTargetCache.xs[i] = f ? f.x : 0;
  }
  _chaseTargetCache.list = list;
  return list;
}

function evalCustomChaseForFixture(fxIdx, tmSec, chCfg, allowMicStep = false, isLiveBase = false) {
  const f = state.fx[fxIdx];
  if (!f || !chCfg) return null;
  const list = _getChaseTargetListCached(chCfg.target || "beam", isLiveBase);
  const rawRank = list.indexOf(fxIdx);
  if (rawRank < 0) return null;

  const mt = computeMatricksRank(rawRank, list.length, chCfg);
  const rank = mt.phaseRank;
  const n = mt.phaseDenom;

  const beatSec = 60 / clamp(state.bpm, 40, 240);
  const period = state.bpmSync ? Math.max(0.125, (chCfg.beats || 2) * beatSec) : Math.max(0.2, chCfg.period || 2);
  let u;
  if (allowMicStep && micBeat.active && (micBeat.hasChaseBand !== undefined ? micBeat.hasChaseBand : micBeat.action === "chase")) {
    const dmPre = chCfg.dimMode || "none";
    const micSteps = dmPre === "odd_even" ? 2 : ((dmPre === "wings_in" || dmPre === "wings_out") ? Math.max(1, Math.ceil(n / 2)) : Math.max(1, n));
    u = ((micBeat.manualChaseStep % micSteps) + 0.01) / micSteps;
  } else {
    const cyc = computeDirectedCyclePos(tmSec / period, chCfg.dirMode || "fwd", false);
    u = phase01(2 * Math.PI * cyc);
  }

  // 1. Dimmer Chase Pro (Waveform: snap/smooth/meteor/ramp + Width + Floor)
  const mCrossCh = typeof getMasterCrossForType === "function" ? getMasterCrossForType(f.type) : null;
  let wf = ["snap", "smooth", "meteor", "ramp"].includes(chCfg.waveform) ? chCfg.waveform : "snap";
  if (mCrossCh !== null && mCrossCh <= 1) wf = "snap";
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

  // 2. Color Chase Pro (2 / 3 / 4 Custom Colors + Recipe A/B + Rainbow · W=0 pada Strobe!)
  let rgbw = null, beamCol = null;
  const cm = chCfg.colMode || "none";
  if (cm === "swap2" || cm === "swap3" || cm === "swap4") {
    const palLen = cm === "swap2" ? 2 : (cm === "swap3" ? 3 : 4);
    const step = Math.floor((u + 1e-6) * palLen) % palLen;
    const slotIdx = (rank + step) % palLen;
    let recSlot = 0;
    let cHex = "#ffffff";
    if (slotIdx === 0) {
      if (chCfg.useRecipeA) recSlot = 1;
      else cHex = chCfg.colA || "#ffffff";
    } else if (slotIdx === 1) {
      if (chCfg.useRecipeB) recSlot = 2;
      else cHex = chCfg.colB || "#00e5ff";
    } else if (slotIdx === 2) {
      cHex = chCfg.colC || "#ffb347";
    } else {
      cHex = chCfg.colD || "#ff2ea6";
    }
    if (typeof resolvePatternColorIntoBuf === "function") {
      resolvePatternColorIntoBuf(cHex, recSlot, isLiveBase, _chaseRgbBuf);
    } else {
      const tmp = hexToRgb(cHex);
      _chaseRgbBuf[0] = tmp[0]; _chaseRgbBuf[1] = tmp[1]; _chaseRgbBuf[2] = tmp[2];
    }
    const r = _chaseRgbBuf[0], g = _chaseRgbBuf[1], b = _chaseRgbBuf[2];
    const wCh = (f.type === "par" && recSlot > 0 && typeof computeRecipeWhiteChannel === "function") ? computeRecipeWhiteChannel(r, g, b) : 0;
    _chaseRgbwOut[0] = r; _chaseRgbwOut[1] = g; _chaseRgbwOut[2] = b; _chaseRgbwOut[3] = wCh;
    rgbw = _chaseRgbwOut;
    if (f.type === "beam") {
      if (recSlot > 0 && typeof getRecipeBeamColDmx === "function") beamCol = getRecipeBeamColDmx(recSlot, f, isLiveBase);
      else if (typeof rgbToBeamColDmxSmart === "function") beamCol = rgbToBeamColDmxSmart(r, g, b, f);
      else beamCol = rgbToNearestBeamWheelDmx(r, g, b, f);
    }
  } else if (cm === "rainbow") {
    let hue = (u + rank / Math.max(1, n)) % 1;
    if (mCrossCh !== null && mCrossCh <= 1) hue = Math.floor(hue * 6) / 6;
    const [r, g, b] = hslToRgb255(hue, 1, 0.5);
    _chaseRgbwOut[0] = r; _chaseRgbwOut[1] = g; _chaseRgbwOut[2] = b; _chaseRgbwOut[3] = 0;
    rgbw = _chaseRgbwOut;
    if (f.type === "beam") {
      beamCol = typeof rgbToBeamColDmxSmart === "function" ? rgbToBeamColDmxSmart(r, g, b, f) : rgbToNearestBeamWheelDmx(r, g, b, f);
    }
  }
  _chaseRetObj.dimMul = dimMul;
  _chaseRetObj.rgbw = rgbw;
  _chaseRetObj.beamCol = beamCol;
  return _chaseRetObj;
}

/* ============================================================================
   4B. FX MASTER SOFT START/STOP ENVELOPE, ONE-SHOT 1x, STOP ALL & 2D PATH PREVIEW
   ============================================================================ */
let _inSavedFxTransition = false;
const FX_STATE_KEY_MAP = { beam: "pp", par: "ppPar", strobe: "ppStrobe", chase: "chase", phaser: "phaser", pixelMap: "pixelMap" };

function isFxKindActiveNow(kind) {
  if (kind === "beam") return !!(patTargets && patTargets.length && !fxStopping.beam);
  if (kind === "par") return !!(parPatActive && !fxStopping.par);
  if (kind === "strobe") return !!(strobePatActive && !fxStopping.strobe);
  if (kind === "chase") return !!(chaseRunning && !fxStopping.chase);
  if (kind === "phaser") return !!(typeof phaserRunning !== "undefined" && phaserRunning && !fxStopping.phaser);
  if (kind === "pixelMap") return !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
  return false;
}

function isFxKindRenderedNow(kind) {
  if (kind === "beam") return !!(patTargets && patTargets.length);
  if (kind === "par") return !!parPatActive;
  if (kind === "strobe") return !!strobePatActive;
  if (kind === "chase") return !!chaseRunning;
  if (kind === "phaser") return !!(typeof phaserRunning !== "undefined" && phaserRunning);
  if (kind === "pixelMap") return !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning);
  return false;
}

function captureCueOverlayForKind(kind) {
  if (typeof cueSlots !== "undefined" && Array.isArray(cueSlots) && cueSlots.length > 0) {
    fxOverlayCueSlots[kind] = new WeakSet(cueSlots);
  } else {
    fxOverlayCueSlots[kind] = null;
  }
}

function clearActiveComboIfConflicts(kind) {
  if (!activeComboFx) return;
  const comboPat = (state.patterns || []).find((x) => x && x.id === activeComboFx.id);
  const kindProp = kind === "beam" ? "beamOn" : (kind === "par" ? "parOn" : (kind === "strobe" ? "strobeOn" : "chaseOn"));
  if (!comboPat || comboPat[kindProp]) activeComboFx = null;
}

function isSavedFxPresetActive(patId) {
  if (!patId) return false;
  if (activeComboFx && activeComboFx.id === patId) {
    const comboPat = (state.patterns || []).find((x) => x && x.id === patId);
    const stillOn = comboPat
      ? ((comboPat.beamOn && isFxKindActiveNow("beam")) ||
         (comboPat.parOn && isFxKindActiveNow("par")) ||
         (comboPat.strobeOn && isFxKindActiveNow("strobe")) ||
         (comboPat.chaseOn && isFxKindActiveNow("chase")))
      : (isFxKindActiveNow("beam") || isFxKindActiveNow("par") || isFxKindActiveNow("strobe") || isFxKindActiveNow("chase"));
    if (stillOn) return true;
    activeComboFx = null;
    return false;
  }
  for (const k of ["beam", "par", "strobe", "chase"]) {
    if (activeSingleFx[k] && activeSingleFx[k].id === patId) {
      if (isFxKindActiveNow(k)) return true;
      activeSingleFx[k] = null;
      return false;
    }
  }
  return false;
}

function captureFullFxSnapshot() {
  const cloneCfg = (k) => JSON.parse(JSON.stringify(fxPendingRestore[k] || state[FX_STATE_KEY_MAP[k]]));
  return {
    beamOn: isFxKindActiveNow("beam"),
    parOn: isFxKindActiveNow("par"),
    strobeOn: isFxKindActiveNow("strobe"),
    chaseOn: isFxKindActiveNow("chase"),
    pp: cloneCfg("beam"),
    ppPar: cloneCfg("par"),
    ppStrobe: cloneCfg("strobe"),
    chase: cloneCfg("chase"),
    prevOverlay: {
      beam: fxOverlayCueSlots.beam,
      par: fxOverlayCueSlots.par,
      strobe: fxOverlayCueSlots.strobe,
      chase: fxOverlayCueSlots.chase
    }
  };
}

function captureSingleFxSnapshot(fk) {
  return {
    wasOn: isFxKindActiveNow(fk),
    cfg: JSON.parse(JSON.stringify(fxPendingRestore[fk] || state[FX_STATE_KEY_MAP[fk]])),
    prevOverlay: fxOverlayCueSlots[fk]
  };
}

function applyOrDeferCfgRestore(kind, cfgObj, willRun) {
  if (!cfgObj) return;
  const stateKey = FX_STATE_KEY_MAP[kind];
  const softSec = Number((state.fxMaster && state.fxMaster.softSec) || 0);
  if (willRun || softSec <= 0.02 || !isFxKindRenderedNow(kind)) {
    Object.assign(state[stateKey], cfgObj);
    fxPendingRestore[kind] = null;
  } else {
    fxPendingRestore[kind] = cfgObj;
  }
}

function restoreFullFxSnapshot(snap, skipKinds = null) {
  if (!snap) return;
  const prevInTrans = _inSavedFxTransition;
  _inSavedFxTransition = true;
  try {
    const nowSec = performance.now() * 0.001;
    getFxTimeSec(nowSec);
    const items = [
      ["beam", !!snap.beamOn, snap.pp],
      ["par", !!snap.parOn, snap.ppPar],
      ["strobe", !!snap.strobeOn, snap.ppStrobe],
      ["chase", !!snap.chaseOn, snap.chase]
    ];
    for (const [k, willRun, cfgObj] of items) {
      if (skipKinds && skipKinds[k]) continue;
      applyOrDeferCfgRestore(k, cfgObj, willRun);
      if (willRun) {
        if (requestFxStart(k, false, null)) {
          fxOverlayCueSlots[k] = (snap.prevOverlay && snap.prevOverlay[k]) || null;
        } else {
          fxOverlayCueSlots[k] = null;
        }
      } else {
        requestFxStop(k, false);
      }
    }
  } finally {
    _inSavedFxTransition = prevInTrans;
  }
}

function toggleSavedFxPreset(p, autoStart = true) {
  if (!p) return;
  if (p.fxKind === "combo") {
    if (isSavedFxPresetActive(p.id)) {
      const snap = activeComboFx ? activeComboFx.prevSnap : null;
      activeComboFx = null;
      const skipKinds = {
        beam: !p.beamOn && !!(activeSingleFx.beam || isFxKindActiveNow("beam")),
        par: !p.parOn && !!(activeSingleFx.par || isFxKindActiveNow("par")),
        strobe: !p.strobeOn && !!(activeSingleFx.strobe || isFxKindActiveNow("strobe")),
        chase: !p.chaseOn && !!(activeSingleFx.chase || isFxKindActiveNow("chase"))
      };
      restoreFullFxSnapshot(snap, skipKinds);
      persist();
      syncPatternUI();
      syncChaseUI();
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      showToast(`⏹ Kombo "${p.name}" dimatikan.`, "info");
      return;
    }
    const prevSnap = activeComboFx ? activeComboFx.prevSnap : captureFullFxSnapshot();
    activeSingleFx = { beam: null, par: null, strobe: null, chase: null };
    if (typeof notifyAiOperatorOverride === "function") notifyAiOperatorOverride("patpreset:" + p.id);
    let startedAny = false;
    _inSavedFxTransition = true;
    try {
      const nowSec = performance.now() * 0.001;
      getFxTimeSec(nowSec);
      const pairs = [
        ["beam", !!p.beamOn, p.pp],
        ["par", !!p.parOn, p.ppPar],
        ["strobe", !!p.strobeOn, p.ppStrobe],
        ["chase", !!p.chaseOn, p.chase]
      ];
      for (const [k, onFlag, cfgObj] of pairs) {
        if (onFlag) {
          fxPendingRestore[k] = null;
          if (cfgObj) {
            const dstCfg = state[FX_STATE_KEY_MAP[k]];
            if (k === "par" || k === "strobe") {
              Object.assign(dstCfg, { waveform: "off", width: 35, floor: 0, useRecipeA: false, useRecipeB: false }, cfgObj);
            } else if (k === "chase") {
              Object.assign(dstCfg, { useRecipeA: false, useRecipeB: false }, cfgObj);
            } else {
              Object.assign(dstCfg, cfgObj);
            }
            const wNorm = resolveMatricksWings(cfgObj);
            dstCfg.wings = wNorm;
            if (k !== "chase") dstCfg.mirror = wNorm >= 2;
          }
          if (requestFxStart(k, false, null)) {
            startedAny = true;
            captureCueOverlayForKind(k);
          }
        } else {
          requestFxStop(k, false);
        }
      }
    } finally {
      _inSavedFxTransition = false;
    }
    if (startedAny) {
      activeComboFx = { id: p.id, prevSnap };
      persist();
      syncPatternUI();
      syncChaseUI();
      showToast(`⭐ Kombo "${p.name}" aktif!`, "ok");
    } else {
      activeComboFx = null;
      restoreFullFxSnapshot(prevSnap);
      syncPatternUI();
      syncChaseUI();
    }
    return;
  }

  const fk = (p.fxKind === "par" || p.fxKind === "strobe" || p.fxKind === "chase") ? p.fxKind : "beam";
  const lblKind = fk === "chase" ? "Chase" : "Pola";
  if (isSavedFxPresetActive(p.id)) {
    const snap = activeSingleFx[fk] ? activeSingleFx[fk].prevSnap : null;
    activeSingleFx[fk] = null;
    _inSavedFxTransition = true;
    try {
      const willRun = !!(snap && snap.wasOn);
      applyOrDeferCfgRestore(fk, snap && snap.cfg, willRun);
      if (willRun) {
        if (requestFxStart(fk, false)) {
          fxOverlayCueSlots[fk] = (snap && snap.prevOverlay) || null;
        } else {
          fxOverlayCueSlots[fk] = null;
        }
      } else {
        requestFxStop(fk, false);
      }
    } finally {
      _inSavedFxTransition = false;
    }
    persist();
    syncPatternUI();
    syncChaseUI();
    if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
    showToast(`⏹ ${lblKind} "${p.name}" dimatikan.`, "info");
    return;
  }

  const prevSnap = activeSingleFx[fk] ? activeSingleFx[fk].prevSnap : captureSingleFxSnapshot(fk);
  const beforeCfg = JSON.parse(JSON.stringify(state[FX_STATE_KEY_MAP[fk]]));
  if (fk !== "chase") fxActiveTab = fk;
  if (fk === "chase") {
    const srcCh = (p.chase && typeof p.chase === "object") ? p.chase : {};
    Object.assign(state.chase, makeDefaultChase(), srcCh);
  } else if (fk === "par") {
    const wPar = resolveMatricksWings(p);
    Object.assign(state.ppPar, {
      type: p.type, intensity: p.intensity ?? 100, period: p.period, beats: p.beats || 4,
      spread: p.spread, rev: p.dirMode === "rev" || !!p.rev, dirMode: p.dirMode || (p.rev ? "rev" : "fwd"),
      mirror: wPar >= 2, wings: wPar, block: p.block || 1, group: p.group || 0,
      shuffle: !!p.shuffle, shuffleSeed: p.shuffleSeed || 1, target: p.target || "all",
      colA: p.colA || state.ppPar.colA, colB: p.colB || state.ppPar.colB,
      useRecipeA: !!p.useRecipeA, useRecipeB: !!p.useRecipeB,
      waveform: ["off", "snap", "smooth", "meteor", "ramp"].includes(p.waveform) ? p.waveform : "off",
      width: clamp(Math.round(Number(p.width ?? 35)), 15, 85),
      floor: clamp(Math.round(Number(p.floor ?? 0)), 0, 60)
    });
  } else if (fk === "strobe") {
    const wStr = resolveMatricksWings(p);
    Object.assign(state.ppStrobe, {
      type: p.type, intensity: p.intensity ?? 100, period: p.period, beats: p.beats || 2,
      spread: p.spread, rev: p.dirMode === "rev" || !!p.rev, dirMode: p.dirMode || (p.rev ? "rev" : "fwd"),
      mirror: wStr >= 2, wings: wStr, block: p.block || 1, group: p.group || 0,
      shuffle: !!p.shuffle, shuffleSeed: p.shuffleSeed || 1, target: p.target || "all",
      colA: p.colA || state.ppStrobe.colA, colB: p.colB || state.ppStrobe.colB,
      useRecipeA: !!p.useRecipeA, useRecipeB: !!p.useRecipeB,
      waveform: ["off", "snap", "smooth", "meteor", "ramp"].includes(p.waveform) ? p.waveform : "off",
      width: clamp(Math.round(Number(p.width ?? 35)), 15, 85),
      floor: clamp(Math.round(Number(p.floor ?? 0)), 0, 60)
    });
  } else {
    const pSz = p.size ?? 42;
    const wBeam = resolveMatricksWings(p);
    Object.assign(state.pp, {
      type: p.type, size: pSz, panSize: p.panSize ?? pSz, tiltSize: p.tiltSize ?? pSz,
      rotate: p.rotate || 0, period: p.period, beats: p.beats || 4,
      spread: p.spread, rev: p.dirMode === "rev" || !!p.rev, dirMode: p.dirMode || (p.rev ? "rev" : "fwd"),
      mirror: wBeam >= 2, wings: wBeam, block: p.block || 1, group: p.group || 0,
      shuffle: !!p.shuffle, shuffleSeed: p.shuffleSeed || 1, target: p.target || "all"
    });
  }

  if (autoStart) {
    if (typeof notifyAiOperatorOverride === "function") notifyAiOperatorOverride("patpreset:" + p.id);
    let ok = false;
    _inSavedFxTransition = true;
    try {
      ok = requestFxStart(fk, false);
    } finally {
      _inSavedFxTransition = false;
    }
    if (ok) {
      fxPendingRestore[fk] = null;
      clearActiveComboIfConflicts(fk);
      captureCueOverlayForKind(fk);
      activeSingleFx[fk] = { id: p.id, prevSnap };
      showToast(`▶ ${lblKind} "${p.name}" aktif!`, "ok");
      persist();
    } else {
      Object.assign(state[FX_STATE_KEY_MAP[fk]], beforeCfg);
    }
  } else {
    clearActiveComboIfConflicts(fk);
    activeSingleFx[fk] = null;
    if (fk === "par" && parPatActive && !fxStopping.par) {
      const tg = resolvePatternTargetsForType("par", state.ppPar.target || "all");
      if (tg.length) parPatTargets = tg;
    } else if (fk === "strobe" && strobePatActive && !fxStopping.strobe) {
      const tg = resolvePatternTargetsForType("strobe", state.ppStrobe.target || "all");
      if (tg.length) strobePatTargets = tg;
    } else if (fk === "beam" && patTargets && patTargets.length && !fxStopping.beam) {
      const tg = resolvePatternTargetsForType("beam", state.pp.target || "all");
      if (tg.length) patTargets = tg;
    }
    showToast(`${lblKind} "${p.name}" diterapkan.`);
    persist();
  }
  syncPatternUI();
  syncChaseUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
}

function requestFxStart(kind, isOneShot = false, originSecOverride = null) {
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
    fxKindOriginSec.par = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(performance.now() * 0.001, "par");
    if (softSec <= 0.02) fxSoftEnv.par = 1;
    fxOneShot.par = isOneShot ? { elapsedSec: 0, periodSec: getParEffectivePeriodSec() } : null;
  } else if (kind === "strobe") {
    const tg = getStrobePatternTargetIndices();
    if (!tg.length) { showToast("Tidak ada Strobe yang cocok dengan target Pola.", "warn"); return false; }
    strobePatTargets = tg;
    strobePatActive = true;
    fxStopping.strobe = false;
    fxKindOriginSec.strobe = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(performance.now() * 0.001, "strobe");
    if (softSec <= 0.02) fxSoftEnv.strobe = 1;
    fxOneShot.strobe = isOneShot ? { elapsedSec: 0, periodSec: getStrobeEffectivePeriodSec() } : null;
  } else if (kind === "chase") {
    if (!getChaseTargetIndices().length) { showToast("Tidak ada lampu yang cocok dengan target Chase.", "warn"); return false; }
    chaseRunning = true;
    fxStopping.chase = false;
    const nowS = performance.now() * 0.001;
    fxKindOriginSec.chase = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSec(nowS);
    if (!fxKindOriginSec.chaseByType) fxKindOriginSec.chaseByType = { beam: 0, par: 0, strobe: 0 };
    fxKindOriginSec.chaseByType.beam = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "beam");
    fxKindOriginSec.chaseByType.par = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "par");
    fxKindOriginSec.chaseByType.strobe = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "strobe");
    if (softSec <= 0.02) fxSoftEnv.chase = 1;
  } else if (kind === "phaser") {
    if (!state.phaser && typeof makeDefaultPhaser === "function") state.phaser = makeDefaultPhaser();
    const tg = typeof resolvePhaserTargetIndices === "function" ? resolvePhaserTargetIndices(state.phaser, false) : [];
    if (!tg.length) {
      if (phaserRunning) requestFxStop("phaser", true);
      showToast("Tidak ada lampu yang cocok dengan target Phaser.", "warn");
      return false;
    }
    phaserTargets = tg;
    phaserRunning = true;
    fxStopping.phaser = false;
    const nowS = performance.now() * 0.001;
    fxKindOriginSec.phaser = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSec(nowS);
    if (!fxKindOriginSec.phaserByType) fxKindOriginSec.phaserByType = { beam: 0, par: 0, strobe: 0 };
    fxKindOriginSec.phaserByType.beam = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "beam");
    fxKindOriginSec.phaserByType.par = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "par");
    fxKindOriginSec.phaserByType.strobe = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "strobe");
    if (softSec <= 0.02) fxSoftEnv.phaser = 1;
    fxOneShot.phaser = isOneShot && typeof getPhaserEffectivePeriodSec === "function"
      ? { elapsedSec: 0, periodSec: getPhaserEffectivePeriodSec(state.phaser) }
      : null;
  } else if (kind === "pixelMap") {
    if (!state.pixelMap && typeof makeDefaultPixelMap === "function") state.pixelMap = makeDefaultPixelMap();
    const tg = typeof resolvePixelMapTargetIndices === "function" ? resolvePixelMapTargetIndices(state.pixelMap, false) : [];
    if (!tg.length) { showToast("Tidak ada lampu yang cocok dengan target Pixel Mapper.", "warn"); return false; }
    if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
    pixelMapRunning = true;
    fxStopping.pixelMap = false;
    const nowS = performance.now() * 0.001;
    fxKindOriginSec.pixelMap = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSec(nowS);
    if (!fxKindOriginSec.pixelMapByType) fxKindOriginSec.pixelMapByType = { beam: 0, par: 0, strobe: 0 };
    fxKindOriginSec.pixelMapByType.beam = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "beam");
    fxKindOriginSec.pixelMapByType.par = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "par");
    fxKindOriginSec.pixelMapByType.strobe = Number.isFinite(originSecOverride) ? originSecOverride : getFxTimeSecForType(nowS, "strobe");
    if (softSec <= 0.02) fxSoftEnv.pixelMap = 1;
    fxOneShot.pixelMap = isOneShot && typeof getPixelMapEffectivePeriodSec === "function"
      ? { elapsedSec: 0, periodSec: getPixelMapEffectivePeriodSec(state.pixelMap) }
      : null;
  } else {
    return false;
  }
  fxPendingRestore[kind] = null;
  if (!_inSavedFxTransition) {
    clearActiveComboIfConflicts(kind);
    if (kind === "beam" || kind === "par" || kind === "strobe" || kind === "chase" || kind === "phaser" || kind === "pixelMap") activeSingleFx[kind] = null;
    captureCueOverlayForKind(kind);
    syncPatternUI();
    syncChaseUI();
    if (typeof syncPhaserUI === "function") syncPhaserUI();
    if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  }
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
  } else if (kind === "phaser") {
    fxOneShot.phaser = null;
    if (doInstant) { phaserRunning = false; phaserTargets = null; fxStopping.phaser = false; fxSoftEnv.phaser = 0; }
    else if (phaserRunning) { fxStopping.phaser = true; }
  } else if (kind === "pixelMap") {
    fxOneShot.pixelMap = null;
    if (doInstant) { pixelMapRunning = false; fxStopping.pixelMap = false; fxSoftEnv.pixelMap = 0; }
    else if (pixelMapRunning) { fxStopping.pixelMap = true; }
  }
  if (doInstant || !isFxKindRenderedNow(kind)) {
    fxOverlayCueSlots[kind] = null;
  }
  if (!_inSavedFxTransition) {
    if (kind === "beam" || kind === "par" || kind === "strobe" || kind === "chase" || kind === "phaser" || kind === "pixelMap") activeSingleFx[kind] = null;
    if (activeComboFx) {
      const allOff = !isFxKindActiveNow("beam") && !isFxKindActiveNow("par") && !isFxKindActiveNow("strobe") && !isFxKindActiveNow("chase") && !isFxKindActiveNow("phaser") && !isFxKindActiveNow("pixelMap");
      const comboPat = (state.patterns || []).find((x) => x && x.id === activeComboFx.id);
      const kindProp = kind === "beam" ? "beamOn" : (kind === "par" ? "parOn" : (kind === "strobe" ? "strobeOn" : "chaseOn"));
      if (allOff || (comboPat && comboPat[kindProp])) {
        activeComboFx = null;
      }
    }
    syncPatternUI();
    syncChaseUI();
    if (typeof syncPhaserUI === "function") syncPhaserUI();
    if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  }
}

function stopAllFxAndChase(instant = false) {
  activeComboFx = null;
  activeSingleFx = { beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null };
  const prevInTrans = _inSavedFxTransition;
  _inSavedFxTransition = true;
  try {
    requestFxStop("beam", instant);
    requestFxStop("par", instant);
    requestFxStop("strobe", instant);
    requestFxStop("chase", instant);
    requestFxStop("phaser", instant);
    requestFxStop("pixelMap", instant);
  } finally {
    _inSavedFxTransition = prevInTrans;
  }
  syncPatternUI();
  syncChaseUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
}

function tickFxEnvelopesAndOneShot(tmSec, dtSec) {
  const softSec = Number((state.fxMaster && state.fxMaster.softSec) || 0);
  const rate = softSec > 0.02 ? (dtSec / softSec) : 100;
  let uiChanged = false;
  let restoredAny = false;

  // Check One-Shot 1x completion
  ["beam", "par", "strobe", "phaser", "pixelMap"].forEach((k) => {
    const os = fxOneShot[k];
    if (os) {
      const spdK = (k === "phaser" || k === "pixelMap")
        ? (typeof getMasterSpeedForTargetIndices === "function"
            ? getMasterSpeedForTargetIndices(k === "phaser" ? phaserTargets : (typeof resolvePixelMapTargetIndices === "function" ? resolvePixelMapTargetIndices(state.pixelMap, false) : null))
            : (typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : fxSpeedMul))
        : (typeof getMasterSpeedForType === "function" ? getMasterSpeedForType(k) : fxSpeedMul);
      if (!fxFrozen) os.elapsedSec += dtSec * spdK;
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
    chase: !!chaseRunning,
    phaser: !!(typeof phaserRunning !== "undefined" && phaserRunning),
    pixelMap: !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning)
  };
  ["beam", "par", "strobe", "chase", "phaser", "pixelMap"].forEach((k) => {
    if (isAct[k] && !fxStopping[k]) {
      fxSoftEnv[k] = Math.min(1, fxSoftEnv[k] + rate);
    } else if (fxSoftEnv[k] > 0 || fxStopping[k]) {
      fxSoftEnv[k] = Math.max(0, fxSoftEnv[k] - rate);
      if (fxSoftEnv[k] <= 0.005 && fxStopping[k]) {
        fxSoftEnv[k] = 0;
        fxStopping[k] = false;
        if (k === "beam") patTargets = null;
        else if (k === "par") { parPatActive = false; parPatTargets = null; }
        else if (k === "strobe") { strobePatActive = false; strobePatTargets = null; }
        else if (k === "chase") chaseRunning = false;
        else if (k === "phaser") { phaserRunning = false; phaserTargets = null; }
        else if (k === "pixelMap") { pixelMapRunning = false; }
        fxOverlayCueSlots[k] = null;
        if (fxPendingRestore[k]) {
          Object.assign(state[FX_STATE_KEY_MAP[k]], fxPendingRestore[k]);
          fxPendingRestore[k] = null;
          restoredAny = true;
        }
        uiChanged = true;
      }
    }
  });

  if (restoredAny) persist();
  if (uiChanged) {
    syncPatternUI();
    syncChaseUI();
    if (typeof syncPhaserUI === "function") syncPhaserUI();
    if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  }
}

let fxLast2dStaticSig = "";
function drawFxMiniPath2D(tmSec) {
  if (activeTab !== "fx") return;
  const nowMs = activeNowMs || performance.now();
  const tp = fxActiveTab || "beam";
  const isRunning = tp === "beam"
    ? !!(patTargets && patTargets.length && !fxStopping.beam)
    : (tp === "par" ? !!(parPatActive && !fxStopping.par) : !!(strobePatActive && !fxStopping.strobe));
  const minInterval = isRunning ? 66 : 250;
  if ((nowMs - fxLast2dDrawMs) < minInterval) return;

  const sizeMaster = clamp(((state.fxMaster && state.fxMaster.sizeMul) ?? 100) / 100, 0, 1.5);
  if (!isRunning) {
    const cfg = tp === "beam" ? state.pp : (tp === "par" ? state.ppPar : state.ppStrobe);
    const sig = tp + "|" + sizeMaster + "|" + (cfg ? `${cfg.type}|${cfg.size}|${cfg.panSize}|${cfg.tiltSize}|${cfg.rotate}|${cfg.spread}|${cfg.dirMode}|${resolveMatricksWings(cfg)}|${cfg.block}|${cfg.group}|${cfg.shuffle ? cfg.shuffleSeed : 0}|${cfg.target}|${cfg.colA}|${cfg.colB}|${cfg.colC}` : "") + "|" + state.fx.length;
    if (sig === fxLast2dStaticSig) return;
    fxLast2dStaticSig = sig;
  } else {
    fxLast2dStaticSig = "";
  }
  fxLast2dDrawMs = nowMs;
  const cv = $("#fxMiniPreviewCanvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0e0b16";
  ctx.fillRect(0, 0, W, H);

  const fxT = typeof getFxTimeSecForType === "function" ? getFxTimeSecForType(tmSec, tp) : getFxTimeSec(tmSec);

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
    const fxTKind = isRunning
      ? getFxRelativeTimeSec(fxT, isPar ? fxKindOriginSec.par : fxKindOriginSec.strobe)
      : fxT;
    const tg = isPar ? getParPatternTargetIndices() : getStrobePatternTargetIndices();
    const n = Math.max(2, Math.min(tg.length || 4, 8));
    const pad = 5;
    const gap = 3;
    const bw = Math.max(4, (W - pad * 2 - gap * (n - 1)) / n);
    for (let r = 0; r < n; r++) {
      const fi = tg[r] !== undefined ? tg[r] : 0;
      const ev = isPar
        ? evalParPatternForFixture(fi, r, n, fxTKind, state.ppPar)
        : evalStrobePatternForFixture(fi, r, n, fxTKind, state.ppStrobe);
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
   4C. TAB FADER PRO HELPERS: AVOLITES FAN ENGINE PRO (CURVES + PARTS) & FLIP 180° (v14.0.0)
   ============================================================================ */
function computeFanAlignFactor(mode, rank, totalCount, parts = 1) {
  const n = Math.max(1, Math.round(Number(totalCount) || 1));
  if (n <= 1 || !mode || mode === "off") return 1;
  const r = clamp(Math.round(Number(rank) || 0), 0, n - 1);
  const p = clamp(Math.round(Number(parts) || 1), 1, Math.min(4, n));

  // Sub-group partition (Avolites Titan Parts 1..4) — zero allocation!
  let localRank = r;
  let localCount = n;
  if (p > 1) {
    const baseSize = Math.floor(n / p);
    const rem = n % p;
    const splitIdx = rem * (baseSize + 1);
    if (r < splitIdx) {
      const sz = baseSize + 1;
      localRank = r % sz;
      localCount = sz;
    } else {
      const off = r - splitIdx;
      localRank = off % baseSize;
      localCount = baseSize;
    }
  }
  if (localCount <= 1) return 1;

  const u = localRank / (localCount - 1); // 0 .. 1 dalam sub-grup
  const norm = u * 2 - 1;                 // -1 .. +1 simetris dari tengah

  // Kurva Avolites Titan (+ alias mundur kompatibel v7.7: out/in/ramp/arch)
  if (mode === "mirror" || mode === "out") return norm;            // Mekar simetris dari tengah (-1..0..+1)
  if (mode === "in") return -norm;                                 // Alias mundur: silang ke dalam
  if (mode === "pull_ends") return Math.abs(norm);                 // Ujung bergerak penuh (1), tengah jangkar (0)
  if (mode === "arrow" || mode === "arch") {
    if (localCount === 2) return 1;                                // Hindari faktor 0 mati pada part 2 unit
    return 1 - Math.abs(norm);                                     // Bentuk V / Panah simetris (tengah 1, ujung 0)
  }
  if (mode === "linear" || mode === "ramp") return u;              // Gradasi miring ujung-ke-ujung (0..1)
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
  const nextTiltDeg = -tiltDeg;
  if (Math.abs(nextTiltDeg) > halfTilt + 0.01) return false;

  const rawTilt = clamp(((nextTiltDeg / tiltRange) + 0.5) * 255, 0, 255);
  const ptBnd = typeof getFixturePanTiltBounds === "function" ? getFixturePanTiltBounds(f, -1) : null;
  const useLim = !!(ptBnd ? ptBnd.enabled : (typeof state !== "undefined" && state.ptLimit && state.ptLimit.enabled));
  const limPMin = useLim ? (ptBnd ? ptBnd.panMin : Math.min(state.ptLimit.panMin, state.ptLimit.panMax)) : 0;
  const limPMax = useLim ? (ptBnd ? ptBnd.panMax : Math.max(state.ptLimit.panMin, state.ptLimit.panMax)) : 255;
  const limTMin = useLim ? (ptBnd ? ptBnd.tiltMin : Math.min(state.ptLimit.tiltMin, state.ptLimit.tiltMax)) : 0;
  const limTMax = useLim ? (ptBnd ? ptBnd.tiltMax : Math.max(state.ptLimit.tiltMin, state.ptLimit.tiltMax)) : 255;
  if (useLim && (rawTilt < limTMin - 0.05 || rawTilt > limTMax + 0.05)) return false;

  const cands = [panDeg + 180, panDeg - 180]
    .filter((deg) => Math.abs(deg) <= halfPan + 0.01)
    .map((deg) => ({ deg, dmx: clamp(((deg / panRange) + 0.5) * 255, 0, 255) }))
    .filter((c) => !useLim || (c.dmx >= limPMin - 0.05 && c.dmx <= limPMax + 0.05));

  if (!cands.length) return false;
  cands.sort((a, b) => Math.abs(a.deg) - Math.abs(b.deg));

  f.pan = Number(cands[0].dmx.toFixed(2));
  f.tilt = Number(rawTilt.toFixed(2));
  return true;
}
