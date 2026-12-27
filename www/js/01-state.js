"use strict";
/* ============================================================================
   Zaskia3D — 01-state.js: Constants, Profiles, State, Runtime Vars, Undo/Redo, Sanitizer & Storage
   ============================================================================ */

/* ============================================================================
   1. CONSTANTS, FIXTURE PROFILES, BUILT-IN PRESET LIBRARY & SAFE UTILITIES
   ============================================================================ */
const STORAGE_KEY = "previs3d";
const THEME_KEY = "previs3d_theme";
const ACCENT_KEY = "zaskia3d_accent";
const MAX_FIXTURES = 128; // Batas absolut (2048 Ch / blok 16CH); kapasitas aktif dihitung dinamis per state.maxCh

function getBlockSizeForFootprint(fp) {
  return Math.max(16, Math.ceil(Math.max(1, Number(fp) || 16) / 16) * 16);
}

function getFixtureBlockSize(f) {
  const fp = (typeof getFixtureFootprint === "function") ? getFixtureFootprint(f) : 16;
  return getBlockSizeForFootprint(fp);
}

function getUsedBlockChannels(fxList) {
  const arr = Array.isArray(fxList) ? fxList : ((typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : []);
  return arr.reduce((sum, f) => sum + getFixtureBlockSize(f), 0);
}

function getRigCapacitySummary(fxList) {
  const arr = Array.isArray(fxList) ? fxList : ((typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : []);
  const maxCh = (typeof state !== "undefined" && state && Number(state.maxCh)) ? Number(state.maxCh) : 256;
  const used = getUsedBlockChannels(arr);
  const rem = Math.max(0, maxCh - used);
  return { count: arr.length, usedCh: used, maxCh, remCh: rem, remSlots16: Math.floor(rem / 16) };
}

function getFixtureDisplayName(f, idx) {
  const custom = (f && typeof f.label === "string") ? f.label.trim() : "";
  if (custom) return `L${idx + 1}·${custom.slice(0, 12)}`;
  const pShort = (typeof getProfileShortName === "function" && typeof getFixtureProfile === "function")
    ? getProfileShortName(getFixtureProfile(f)).split(" ")[0].slice(0, 7)
    : (TYPE_META[f && f.type] ? TYPE_META[f.type].short : "L");
  return `L${idx + 1}·${pShort}`;
}
const MAX_TRUSSES = 16;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const TYPE_META = {
  beam:   { label: "Beam",    short: "B", defaultAngle: 3.5  },
  par:    { label: "Par LED", short: "P", defaultAngle: 25.0 },
  strobe: { label: "Strobe",  short: "S", defaultAngle: 85.0 }
};

// Standard Redsun Beam 271 / Sharpy Color Wheel slots (editable DMX values)
const DEFAULT_BEAM_WHEEL = [
  { name: "Putih",  dmx: 0,   css: "#ffffff", rgb: [255, 255, 255] },
  { name: "Merah",  dmx: 15,  css: "#ff2626", rgb: [255, 38,  38 ] },
  { name: "Oranye", dmx: 25,  css: "#ff7a14", rgb: [255, 122, 20 ] },
  { name: "Cyan",   dmx: 35,  css: "#00e5ff", rgb: [0,   229, 255] },
  { name: "Hijau",  dmx: 45,  css: "#18e64a", rgb: [24,  230, 74 ] },
  { name: "Kuning", dmx: 55,  css: "#ffe600", rgb: [255, 230, 0  ] },
  { name: "Pink",   dmx: 65,  css: "#ff2ea6", rgb: [255, 46,  166] },
  { name: "Biru",   dmx: 75,  css: "#2962ff", rgb: [41,  98,  255] },
  { name: "Warm",   dmx: 85,  css: "#ffd89b", rgb: [255, 216, 155] },
  { name: "Ungu",   dmx: 95,  css: "#9d2bff", rgb: [157, 43,  255] }
];

const GOBO_SLOTS = [
  { name: "Open",   dmx: 0   },
  { name: "Dot",    dmx: 40  },
  { name: "Ring",   dmx: 85  },
  { name: "Star",   dmx: 130 },
  { name: "Bar",    dmx: 175 },
  { name: "Flower", dmx: 220 }
];

function makeDefaultOffsForType(type) {
  if (type === "par") {
    return { dim: 1, r: 2, g: 3, b: 4, w: 5, strobe: 6, macro: 7, speed: 8 };
  }
  if (type === "strobe") {
    return { dim: 1, strobe: 2, r: 3, g: 4, b: 5, w: 6, macro: 7, speed: 8, aux1: 0 };
  }
  return {
    col: 1, strobe: 2, dim: 3, gobo: 4, prism: 5, prot: 6, prism2: 0, fx: 7,
    zoom: 8, focus: 9, pan: 10, panFine: 11, tilt: 12, tiltFine: 13, ptSpeed: 14,
    reset: 15, lamp: 16, ringDim: 0, ringCol: 0, ringFx: 0
  };
}

function makeDefaultLocateForType(type) {
  if (type === "par") {
    return { dim: 255, r: 255, g: 255, b: 255, w: 180, strobe: 0, macro: 0, speed: 0 };
  }
  if (type === "strobe") {
    // Aman: R/G/B/W & Macro mulai dari 0 agar tidak memicu kanal Mode/Simbol secara tak sengaja
    return { dim: 255, strobe: 0, r: 0, g: 0, b: 0, w: 0, macro: 0, speed: 0, aux1: 0 };
  }
  return {
    dim: 255, pan: 127.5, tilt: 108, col: 0, strobe: 0, gobo: 0, prism: 0, prot: 0,
    prism2: 0, fx: 0, zoom: 0, focus: 128, ptSpeed: 0, ringDim: 0, ringCol: 0, ringFx: 0
  };
}

const BUILTIN_PRESETS = [
  {
    id: "builtin_redsun_271",
    name: "Redsun Beam 271 (Sharpy 16CH)",
    type: "beam",
    builtin: true,
    footprint: 16,
    defaultAngle: 3.5,
    useColorWheel: true,
    lockDim255: true,
    antiResetNudge: true,
    followLookAi: true,
    ptSpeedDefault: 0,
    homePan: 127.5,
    homeTilt: 108,
    shutter: { open: 255, closed: 0, slow: 235, fast: 10, invert: true, rawMode: false, softStrobe: true },
    offs: { col: 1, strobe: 2, dim: 3, gobo: 4, prism: 5, prot: 6, prism2: 0, fx: 7, zoom: 8, focus: 9, pan: 10, panFine: 11, tilt: 12, tiltFine: 13, ptSpeed: 14, reset: 15, lamp: 16, ringDim: 0, ringCol: 0, ringFx: 0 },
    locate: makeDefaultLocateForType("beam")
  },
  {
    id: "builtin_lunar_260_v2",
    name: "Lunar 260 V2 + Ring LED (20CH)",
    type: "beam",
    builtin: true,
    footprint: 20,
    defaultAngle: 3.0,
    useColorWheel: true,
    lockDim255: false,
    antiResetNudge: false,
    followLookAi: true,
    ptSpeedDefault: 0,
    homePan: 127.5,
    homeTilt: 108,
    shutter: { open: 255, closed: 0, slow: 10, fast: 103, invert: false, rawMode: false, softStrobe: false },
    offs: { col: 1, strobe: 2, dim: 3, gobo: 4, prism: 5, prot: 6, prism2: 7, fx: 8, zoom: 9, focus: 10, pan: 11, panFine: 12, tilt: 13, tiltFine: 14, ptSpeed: 15, reset: 16, lamp: 17, ringDim: 18, ringCol: 19, ringFx: 20 },
    locate: makeDefaultLocateForType("beam")
  },
  {
    id: "builtin_beam_pan1",
    name: "Beam 230/260 (Pan Ch1 · 16CH)",
    type: "beam",
    builtin: true,
    footprint: 16,
    defaultAngle: 3.5,
    useColorWheel: true,
    lockDim255: false,
    antiResetNudge: false,
    followLookAi: true,
    ptSpeedDefault: 0,
    homePan: 127.5,
    homeTilt: 108,
    shutter: { open: 255, closed: 0, slow: 10, fast: 103, invert: false, rawMode: false, softStrobe: false },
    offs: { pan: 1, panFine: 2, tilt: 3, tiltFine: 4, ptSpeed: 5, col: 6, strobe: 7, dim: 8, gobo: 9, prism: 10, prot: 11, prism2: 0, zoom: 12, focus: 13, fx: 14, reset: 15, lamp: 16, ringDim: 0, ringCol: 0, ringFx: 0 },
    locate: makeDefaultLocateForType("beam")
  },
  {
    id: "builtin_par_rgbw8",
    name: "Par LED RGBW 8CH",
    type: "par",
    builtin: true,
    footprint: 8,
    defaultAngle: 25.0,
    followLookAi: true,
    shutter: { open: 0, closed: 0, slow: 10, fast: 255, invert: false, rawMode: false, softStrobe: false },
    offs: { dim: 1, r: 2, g: 3, b: 4, w: 5, strobe: 6, macro: 7, speed: 8 },
    locate: makeDefaultLocateForType("par")
  },
  {
    id: "builtin_strobe_8ch",
    name: "Strobe LED Bar 8CH (Full Fitur)",
    type: "strobe",
    builtin: true,
    footprint: 8,
    defaultAngle: 85.0,
    followLookAi: true,
    shutter: { open: 0, closed: 0, slow: 10, fast: 255, invert: false, rawMode: false, softStrobe: false },
    offs: { dim: 1, strobe: 2, r: 3, g: 4, b: 5, w: 6, macro: 7, speed: 8, aux1: 0 },
    locate: makeDefaultLocateForType("strobe")
  },
  {
    id: "builtin_raw_16ch",
    name: "Raw 16CH (Direct Mixer · Gaya Disco 240)",
    type: "par",
    builtin: true,
    isRawDirect: true,
    footprint: 16,
    defaultAngle: 35.0,
    followLookAi: false,
    shutter: { open: 0, closed: 0, slow: 10, fast: 255, invert: false, rawMode: true, softStrobe: false },
    offs: { dim: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0, macro: 0, speed: 0 },
    locate: makeDefaultLocateForType("par")
  }
];

function shouldCustomChannelBlackout(name) {
  const s = String(name || "").trim();
  if (!s) return true;
  if (/(dim|shutter|shut|strobe|led|ring|laser|(^|[^a-z])uv(?![a-z])|amber|rgb|bright|aura|halo|wash|blinder|flash)/i.test(s)) return true;
  if (/(^|[^a-z])(pan|tilt|focus|zoom|frost|gobo|prism|prot|rot|putar|wheel|colou?r|warna|speed|spd|motor|reset|lamp(?![a-z])|fan|kipas|ctrl|control|mode|func|fine|iris|blade|shaper)/i.test(s)) return false;
  return true;
}

function normalizeCustomChMap(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  Object.keys(raw).forEach((k) => {
    const ch = Number(k);
    if (!Number.isInteger(ch) || ch < 1 || ch > 32) return;
    const val = raw[k];
    const name = (typeof val === "string" ? val : (val && typeof val.name === "string" ? val.name : "")).trim().slice(0, 18) || ("Ch " + ch);
    const bo = (typeof val === "object" && val !== null && val.bo !== undefined) ? !!val.bo : shouldCustomChannelBlackout(name);
    out[String(ch)] = { name, bo };
  });
  return out;
}

function cloneProfileObj(src) {
  const t = TYPE_META[src && src.type] ? src.type : "beam";
  const defOffs = makeDefaultOffsForType(t);
  const defLoc = makeDefaultLocateForType(t);
  const defSh = t === "beam"
    ? { open: 255, closed: 0, slow: 235, fast: 10, invert: true, rawMode: false, softStrobe: true }
    : { open: 0, closed: 0, slow: 10, fast: 255, invert: false, rawMode: false, softStrobe: false };
  const out = {
    id: (src && src.id) || ("prof_" + t + "_" + Date.now()),
    name: (src && (src.name || src.presetName)) || TYPE_META[t].label,
    presetName: (src && (src.name || src.presetName)) || TYPE_META[t].label,
    type: t,
    builtin: !!(src && src.builtin),
    isRawDirect: !!(src && src.isRawDirect),
    footprint: Math.round(safeNum(src && src.footprint, 1, 32, t === "beam" ? 16 : 8)),
    defaultAngle: safeNum(src && src.defaultAngle, 1, 120, TYPE_META[t].defaultAngle),
    followLookAi: src && src.followLookAi !== undefined ? !!src.followLookAi : true,
    shutter: sanitizeShutter(src && src.shutter, defSh),
    offs: Object.assign({}, defOffs, (src && src.offs) || {}),
    customCh: normalizeCustomChMap(src && src.customCh),
    locate: Object.assign({}, defLoc, (src && src.locate) || {})
  };
  if (t === "beam") {
    out.useColorWheel = src && src.useColorWheel !== undefined ? !!src.useColorWheel : true;
    out.lockDim255 = src && src.lockDim255 !== undefined ? !!src.lockDim255 : (out.id === "builtin_redsun_271");
    out.antiResetNudge = src && src.antiResetNudge !== undefined ? !!src.antiResetNudge : (out.id === "builtin_redsun_271");
    out.ptSpeedDefault = Math.round(safeNum(src && src.ptSpeedDefault, 0, 255, 0));
    out.homePan = safeNum(src && src.homePan, 0, 255, 127.5);
    out.homeTilt = safeNum(src && src.homeTilt, 0, 255, 108);
    out.wheel = (Array.isArray(src && src.wheel) && src.wheel.length >= 2)
      ? src.wheel.slice(0, 14).map((slot, idx) => {
          const fb = DEFAULT_BEAM_WHEEL[idx % DEFAULT_BEAM_WHEEL.length];
          return {
            name: (typeof slot.name === "string" && slot.name.trim()) ? slot.name.trim().slice(0, 16) : fb.name,
            dmx: Math.round(safeNum(slot.dmx, 0, 255, fb.dmx)),
            css: (typeof slot.css === "string" && slot.css.startsWith("#")) ? slot.css : fb.css,
            rgb: (Array.isArray(slot.rgb) && slot.rgb.length === 3)
              ? slot.rgb.map((c) => Math.round(safeNum(c, 0, 255, 255)))
              : fb.rgb.slice()
          };
        })
      : DEFAULT_BEAM_WHEEL.map((s) => Object.assign({}, s, { rgb: s.rgb.slice() }));
  }
  return out;
}

function makeDefaultProfileBank() {
  return BUILTIN_PRESETS.map((p) => cloneProfileObj(p));
}

function defaultProfileIdForType(type) {
  if (type === "par") return "builtin_par_rgbw8";
  if (type === "strobe") return "builtin_strobe_8ch";
  return "builtin_redsun_271";
}

function resolveBeamGoboIndex(goboVal) {
  const v = clamp(goboVal || 0, 0, 255);
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < GOBO_SLOTS.length; i++) {
    const d = Math.abs(v - GOBO_SLOTS[i].dmx);
    if (d < bestDist) { bestDist = d; bestIdx = i; }
  }
  return bestIdx;
}

// Default Profiles: Redsun Beam 271 (Sharpy 16CH) ready out of the box!
function makeDefaultProfiles() {
  const bank = makeDefaultProfileBank();
  return {
    beam: bank.find((p) => p.id === "builtin_redsun_271"),
    par: bank.find((p) => p.id === "builtin_par_rgbw8"),
    strobe: bank.find((p) => p.id === "builtin_strobe_8ch")
  };
}

function getProfileById(id, fallbackType = "beam") {
  const bank = (state && Array.isArray(state.profileBank) && state.profileBank.length) ? state.profileBank : null;
  if (bank) {
    if (id) {
      const exact = bank.find((p) => p.id === id);
      if (exact) return exact;
    }
    const byType = bank.find((p) => p.type === fallbackType);
    if (byType) return byType;
    return bank[0];
  }
  if (state && state.profiles && state.profiles[fallbackType]) return state.profiles[fallbackType];
  return cloneProfileObj(BUILTIN_PRESETS.find((p) => p.type === fallbackType) || BUILTIN_PRESETS[0]);
}

function getFixtureProfile(f) {
  if (!f) return getProfileById(null, "beam");
  if (typeof f === "string") return getProfileById(null, TYPE_META[f] ? f : "beam");
  if (f.offs && f.shutter) return f; // Already a profile object
  return getProfileById(f.profileId, f.type || "beam");
}

function getProfileShortName(prof) {
  if (!prof) return "Beam";
  const raw = String(prof.name || prof.presetName || TYPE_META[prof.type]?.label || "Lamp");
  return raw.replace(/\s*\([^)]*\)/g, "").replace(/\s*\+\s*Ring\s*LED/i, "+Ring").trim().slice(0, 14);
}

function ensureProfileBankIntegrity() {
  if (!Array.isArray(state.profileBank) || !state.profileBank.length) {
    state.profileBank = makeDefaultProfileBank();
  }
  // Pastikan 3 tipe dasar selalu punya minimal 1 profil
  ["beam", "par", "strobe"].forEach((t) => {
    if (!state.profileBank.some((p) => p.type === t)) {
      const defP = BUILTIN_PRESETS.find((p) => p.type === t);
      if (defP) state.profileBank.push(cloneProfileObj(defP));
    }
  });
  // Pastikan semua lampu punya profileId valid yang sesuai tipenya
  (state.fx || []).forEach((f) => {
    const p = f.profileId ? state.profileBank.find((x) => x.id === f.profileId && x.type === f.type) : null;
    if (!p) {
      const fb = state.profileBank.find((x) => x.id === defaultProfileIdForType(f.type)) || state.profileBank.find((x) => x.type === f.type);
      f.profileId = fb ? fb.id : defaultProfileIdForType(f.type);
    }
  });
  // Sinkronkan alias legacy state.profiles[type] ke profil aktif/pertama tipe tsb
  state.profiles = {
    beam: getProfileById((state.fx.find((f) => f.type === "beam") || {}).profileId, "beam"),
    par: getProfileById((state.fx.find((f) => f.type === "par") || {}).profileId, "par"),
    strobe: getProfileById((state.fx.find((f) => f.type === "strobe") || {}).profileId, "strobe")
  };
}

function applyLocateToFixture(f) {
  if (!f) return;
  const prof = getFixtureProfile(f);
  const loc = Object.assign({}, makeDefaultLocateForType(f.type), (prof && prof.locate) || {});
  f.dim = safeNum(loc.dim, 0, 255, 255);
  f.strobe = safeNum(loc.strobe, 0, 255, 0);
  if (f.type === "beam") {
    f.pan = safeNum(prof.homePan ?? loc.pan, 0, 255, 127.5);
    f.tilt = safeNum(prof.homeTilt ?? loc.tilt, 0, 255, 108);
    f.col = safeNum(loc.col, 0, 255, 0);
    f.gobo = safeNum(loc.gobo, 0, 255, 0);
    f.prism = safeNum(loc.prism, 0, 255, 0);
    f.prot = safeNum(loc.prot, 0, 255, 0);
    f.prism2 = safeNum(loc.prism2, 0, 255, 0);
    f.fx = safeNum(loc.fx, 0, 255, 0);
    f.zoom = safeNum(loc.zoom, 0, 255, 0);
    f.focus = safeNum(loc.focus, 0, 255, 128);
    f.ptSpeed = safeNum(loc.ptSpeed, 0, 255, 0);
    f.ringDim = safeNum(loc.ringDim, 0, 255, 0);
    f.ringCol = safeNum(loc.ringCol, 0, 255, 0);
    f.ringFx = safeNum(loc.ringFx, 0, 255, 0);
    f.reset = 0; f.lamp = 0;
  } else {
    f.r = safeNum(loc.r, 0, 255, f.type === "strobe" ? 0 : 255);
    f.g = safeNum(loc.g, 0, 255, f.type === "strobe" ? 0 : 255);
    f.b = safeNum(loc.b, 0, 255, f.type === "strobe" ? 0 : 255);
    f.w = safeNum(loc.w, 0, 255, f.type === "par" ? 180 : 0);
    f.macro = safeNum(loc.macro, 0, 255, 0);
    f.speed = safeNum(loc.speed, 0, 255, 0);
    f.aux1 = safeNum(loc.aux1, 0, 255, 0);
  }
}

const CHANNEL_LABELS = {
  pan: "Pan (Coarse)",
  panFine: "Pan Fine",
  tilt: "Tilt (Coarse)",
  tiltFine: "Tilt Fine",
  col: "Color Wheel",
  dim: "Dimmer",
  strobe: "Strobe/Shut",
  gobo: "Gobo Wheel",
  prism: "Prisma",
  prot: "Putar Prisma",
  prism2: "Prisma 2",
  fx: "Effect/Rainbow",
  zoom: "Frost/Zoom",
  focus: "Focus",
  ptSpeed: "PT Speed",
  reset: "Reset/Macro",
  lamp: "Lamp Control",
  ringDim: "Ring LED Dim",
  ringCol: "Ring LED Warna",
  ringFx: "Ring LED Efek",
  r: "Merah (R)",
  g: "Hijau (G)",
  b: "Biru (B)",
  w: "Putih (W)",
  macro: "Auto/Macro",
  speed: "Speed FX",
  aux1: "Aux / Tambahan"
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const safeNum = (v, min, max, fallback) => {
  const n = (v !== null && v !== "" && v !== undefined) ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
};

/**
 * Konversi nilai Strobe logis (0 = diam/open, 1..255 = pelan..cepat)
 * ke nilai DMX fisik sesuai kalibrasi Shutter per tipe lampu!
 */
function getSoftStrobeHz(logicalVal) {
  const v = clamp(Math.round(logicalVal || 0), 0, 255);
  if (v <= 0) return 0;
  // Rentang aman pisau shutter mekanis stepper Redsun Beam 271: 1.5 Hz (pelan) s/d 11.5 Hz (cepat)
  return 1.5 + ((v - 1) / 254) * 10.0;
}

// GUARD: Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
function evalSoftStrobeOpen(logicalVal, nowSec = activeNowSec) {
  const hz = getSoftStrobeHz(logicalVal);
  if (hz <= 0) return true;
  // Rasio 45% Buka / 55% Tutup agar pisau shutter mekanik sempat menutup rapat (~48ms di 11.5Hz)
  const phase = (((nowSec * hz) % 1) + 1) % 1;
  return phase < 0.45;
}

function mapShutterDmx(typeOrFx, logicalVal, modeOverride = null, nowSec = activeNowSec) {
  const prof = getFixtureProfile(typeOrFx);
  const fType = (prof && prof.type) || (typeof typeOrFx === "string" ? typeOrFx : "beam");
  const sh = (prof && prof.shutter) || { open: 255, closed: 0, slow: 235, fast: 10, invert: true, rawMode: false, softStrobe: fType === "beam" };
  if (modeOverride === "open") return clamp(Math.round(sh.open), 0, 255);
  if (modeOverride === "closed") return clamp(Math.round(sh.closed ?? 0), 0, 255);
  if (modeOverride === "fast") return clamp(Math.round(sh.fast), 0, 255);
  const v = clamp(Math.round(logicalVal || 0), 0, 255);
  if (sh.rawMode) return v;
  if (v <= 0) return clamp(Math.round(sh.open), 0, 255);

  // Software Shutter Chopping khusus profil Beam (hanya saat output live, BUKAN saat baca statis Mixer/DMX!)
  if (modeOverride !== "static" && fType === "beam" && sh.softStrobe === true) {
    const isOpen = evalSoftStrobeOpen(v, nowSec);
    return isOpen ? clamp(Math.round(sh.open), 0, 255) : clamp(Math.round(sh.closed ?? 0), 0, 255);
  }

  const ratio = v / 255;
  const lo = sh.invert ? Math.max(sh.slow, sh.fast) : Math.min(sh.slow, sh.fast);
  const hi = sh.invert ? Math.min(sh.slow, sh.fast) : Math.max(sh.slow, sh.fast);
  return clamp(Math.round(lo + ratio * (hi - lo)), 0, 255);
}

/**
 * Terapkan Pan/Tilt Limiter (Batas Area Aman) khusus Beam saat mode Live
 */
function applyPanTiltLimiter(f, panVal, tiltVal) {
  if (f.type !== "beam" || !state.ptLimit || !state.ptLimit.enabled) {
    return { pan: clamp(panVal, 0, 255), tilt: clamp(tiltVal, 0, 255) };
  }
  const lim = state.ptLimit;
  return {
    pan: clamp(panVal, Math.min(lim.panMin, lim.panMax), Math.max(lim.panMin, lim.panMax)),
    tilt: clamp(tiltVal, Math.min(lim.tiltMin, lim.tiltMax), Math.max(lim.tiltMin, lim.tiltMax))
  };
}

function getBeamHeadYawRad(f) {
  if (!f || f.type !== "beam") return 0;
  const deg = Number(f.headYaw) || 0;
  return (f.mount === "standing" ? -deg : deg) * DEG2RAD;
}

function applyTiltRaiseDelta(f, tiltVal, deltaDmx) {
  const cur = clamp(Number(tiltVal) || 0, 0, 255);
  const d = Math.max(0, Number(deltaDmx) || 0);
  if (!f || f.mount !== "standing") {
    return cur <= 127.5 ? clamp(cur - d, 0, 255) : clamp(cur + d, 0, 255);
  }
  return cur <= 127.5 ? Math.min(127.5, cur + d) : Math.max(127.5, cur - d);
}

function sanitizePtLimitObj(rawLim) {
  const src = (rawLim && typeof rawLim === "object") ? rawLim : {};
  let pMin = Math.round(safeNum(src.panMin, 0, 245, 20));
  let pMax = Math.round(safeNum(src.panMax, 10, 255, 235));
  if (pMax < pMin + 10) {
    if (pMin <= 245) pMax = pMin + 10;
    else { pMax = 255; pMin = 245; }
  }
  let tMin = Math.round(safeNum(src.tiltMin, 0, 245, 25));
  let tMax = Math.round(safeNum(src.tiltMax, 10, 255, 220));
  if (tMax < tMin + 10) {
    if (tMin <= 245) tMax = tMin + 10;
    else { tMax = 255; tMin = 245; }
  }
  return { enabled: !!src.enabled, panMin: pMin, panMax: pMax, tiltMin: tMin, tiltMax: tMax };
}

function copyToClipboard(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (ok) return true;
  } catch (err) {}
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).catch(() => {});
    return true;
  }
  return false;
}

function showToast(message, type = "info", undoCb = null) {
  const host = $("#toastHost");
  if (!host) return;
  const el = document.createElement("div");
  el.className = "toast-msg" + (type === "ok" ? " t-ok" : type === "warn" ? " t-warn" : type === "bad" ? " t-bad" : "");
  const span = document.createElement("span");
  span.textContent = message;
  el.appendChild(span);

  if (typeof undoCb === "function") {
    const btn = document.createElement("button");
    btn.className = "btn btn-xs btn-acc shrink-0";
    btn.textContent = "Urungkan";
    btn.onclick = () => { undoCb(); el.remove(); };
    el.appendChild(btn);
  }
  host.appendChild(el);
  while (host.children.length > 3) host.firstChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, undoCb ? 5500 : 3000);
}

function escapeCsvCell(val) {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function legacyColToRgbw(colVal) {
  const v = clamp(colVal || 0, 0, 255);
  if (v <= 7) return [255, 255, 255, 255];
  if (v <= 15) return [255, 210, 140, 180];
  const h = ((v - 16) / 239) * 360;
  const c = 1;
  const x = 1 - Math.abs(((h / 60) % 2) - 1);
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return [Math.round(r1 * 255), Math.round(g1 * 255), Math.round(b1 * 255), 0];
}

function resolveBeamWheelSlot(colVal, profOrFx = null) {
  const prof = profOrFx ? getFixtureProfile(profOrFx) : getProfileById(null, "beam");
  const wheel = (prof && Array.isArray(prof.wheel) && prof.wheel.length) ? prof.wheel : DEFAULT_BEAM_WHEEL;
  const v = clamp(colVal || 0, 0, 255);
  let best = wheel[0];
  let bestDist = Infinity;
  for (let i = 0; i < wheel.length; i++) {
    const d = Math.abs(v - wheel[i].dmx);
    if (d < bestDist) { bestDist = d; best = wheel[i]; }
  }
  return best;
}

function rgbToNearestBeamWheelDmx(r, g, b, profOrFx = null) {
  const prof = profOrFx ? getFixtureProfile(profOrFx) : getProfileById(null, "beam");
  const wheel = (prof && Array.isArray(prof.wheel) && prof.wheel.length) ? prof.wheel : DEFAULT_BEAM_WHEEL;
  let best = wheel[0];
  let bestDist = Infinity;
  for (let i = 0; i < wheel.length; i++) {
    const wr = wheel[i].rgb[0], wg = wheel[i].rgb[1], wb = wheel[i].rgb[2];
    const d = (r - wr) * (r - wr) + (g - wg) * (g - wg) + (b - wb) * (b - wb);
    if (d < bestDist) { bestDist = d; best = wheel[i]; }
  }
  return best.dmx;
}

function mapColorNameToFixtureDmx(name, profOrFx = null, fallback = 0) {
  const prof = profOrFx ? getFixtureProfile(profOrFx) : getProfileById(null, "beam");
  const wheel = (prof && Array.isArray(prof.wheel) && prof.wheel.length) ? prof.wheel : DEFAULT_BEAM_WHEEL;
  const k = String(name || "").toLowerCase().trim();
  const alias = {
    white: "putih", red: "merah", orange: "oranye", cyan: "cyan", green: "hijau",
    yellow: "kuning", gold: "kuning", amber: "kuning", pink: "pink", magenta: "pink",
    blue: "biru", warm: "warm", purple: "ungu", violet: "ungu"
  };
  const norm = alias[k] || k;
  const exact = wheel.find((w) => w.name.toLowerCase() === norm);
  if (exact) return exact.dmx;
  const ref = DEFAULT_BEAM_WHEEL.find((w) => w.name.toLowerCase() === norm);
  if (ref) return rgbToNearestBeamWheelDmx(ref.rgb[0], ref.rgb[1], ref.rgb[2], prof);
  return fallback;
}

function mapColorNameToRgbw(name) {
  const k = String(name || "").toLowerCase().trim();
  const alias = {
    white: "putih", red: "merah", orange: "oranye", cyan: "cyan", green: "hijau",
    yellow: "kuning", gold: "kuning", amber: "kuning", pink: "pink", magenta: "pink",
    blue: "biru", warm: "warm", purple: "ungu", violet: "ungu"
  };
  const norm = alias[k] || k;
  const ref = DEFAULT_BEAM_WHEEL.find((w) => w.name.toLowerCase() === norm) || DEFAULT_BEAM_WHEEL[0];
  const wVal = norm === "putih" ? 255 : (norm === "warm" ? 180 : 0);
  return [ref.rgb[0], ref.rgb[1], ref.rgb[2], wVal];
}

function mapColorDmxBetweenProfiles(srcColDmx, srcProf, dstProf) {
  if (!srcProf || !dstProf || srcProf.id === dstProf.id) return clamp(Math.round(srcColDmx || 0), 0, 255);
  const srcSlot = resolveBeamWheelSlot(srcColDmx, srcProf);
  if (!srcSlot) return clamp(Math.round(srcColDmx || 0), 0, 255);
  const dstWheel = (dstProf.wheel && dstProf.wheel.length) ? dstProf.wheel : DEFAULT_BEAM_WHEEL;
  const byName = dstWheel.find((w) => w.name.toLowerCase() === srcSlot.name.toLowerCase());
  if (byName) return byName.dmx;
  return rgbToNearestBeamWheelDmx(srcSlot.rgb[0], srcSlot.rgb[1], srcSlot.rgb[2], dstProf);
}

function applyFixtureColor(f, targetThreeColor, lightnessBoost = 0) {
  const prof = getFixtureProfile(f);
  if (f.type === "beam") {
    if (prof && prof.useColorWheel) {
      const slot = resolveBeamWheelSlot(f.col, prof);
      const r = slot.rgb[0] / 255;
      const g = slot.rgb[1] / 255;
      const b = slot.rgb[2] / 255;
      targetThreeColor.setRGB(
        clamp(r + lightnessBoost * (1 - r) * 0.45, 0, 1),
        clamp(g + lightnessBoost * (1 - g) * 0.45, 0, 1),
        clamp(b + lightnessBoost * (1 - b) * 0.45, 0, 1)
      );
      return targetThreeColor;
    }
    const v = clamp(f.col || 0, 0, 255);
    if (v <= 7) targetThreeColor.setHSL(0, 0, clamp(0.92 + lightnessBoost * 0.08, 0.25, 1));
    else if (v <= 15) targetThreeColor.setHSL(0.10, 0.95, clamp(0.76 + lightnessBoost * 0.14, 0.25, 0.98));
    else targetThreeColor.setHSL((v - 16) / 239, 1.0, clamp(0.54 + lightnessBoost * 0.22, 0.22, 0.92));
    return targetThreeColor;
  }

  const wAdd = (f.type === "par" || f.type === "strobe") ? ((f.w || 0) / 255) * 0.85 : 0;
  let r = clamp((f.r || 0) / 255 + wAdd, 0, 1);
  let g = clamp((f.g || 0) / 255 + wAdd * 0.96, 0, 1);
  let b = clamp((f.b || 0) / 255 + wAdd * 0.88, 0, 1);
  if (f.type === "strobe" && prof && prof.offs && prof.offs.r === 0 && prof.offs.g === 0 && prof.offs.b === 0) {
    r = 1; g = 1; b = 1;
  }
  targetThreeColor.setRGB(
    clamp(r + lightnessBoost * (1 - r) * 0.35, 0, 1),
    clamp(g + lightnessBoost * (1 - g) * 0.35, 0, 1),
    clamp(b + lightnessBoost * (1 - b) * 0.35, 0, 1)
  );
  return targetThreeColor;
}

function fixtureColorToCss(f) {
  const prof = getFixtureProfile(f);
  if (f.type === "beam") {
    if (prof && prof.useColorWheel) return resolveBeamWheelSlot(f.col, prof).css;
    const v = clamp(f.col || 0, 0, 255);
    if (v <= 7) return "#ffffff";
    if (v <= 15) return "#ffe3a8";
    return `hsl(${Math.round(((v - 16) / 239) * 360)}, 100%, 56%)`;
  }
  const wAdd = Math.round((f.w || 0) * 0.85);
  const r = clamp(Math.round((f.r || 0) + wAdd), 0, 255);
  const g = clamp(Math.round((f.g || 0) + wAdd * 0.96), 0, 255);
  const b = clamp(Math.round((f.b || 0) + wAdd * 0.88), 0, 255);
  return `rgb(${r}, ${g}, ${b})`;
}

function computePhysicalDmxPanTilt(f, panLogical, tiltLogical) {
  const pBase = f.invertPan ? (255 - panLogical) : panLogical;
  const tBase = f.invertTilt ? (255 - tiltLogical) : tiltLogical;
  const pOut = clamp(pBase + (f.panTrim || 0), 0, 255);
  const tOut = clamp(tBase + (f.tiltTrim || 0), 0, 255);

  const p16 = Math.round((pOut / 255) * 65535);
  const t16 = Math.round((tOut / 255) * 65535);
  return {
    panFloat: pOut,
    tiltFloat: tOut,
    panCoarse: (p16 >> 8) & 0xff,
    panFine: p16 & 0xff,
    tiltCoarse: (t16 >> 8) & 0xff,
    tiltFine: t16 & 0xff
  };
}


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
    delaySweepSec: 0,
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
  matricks: makeDefaultMatricks(),
  colorRecipes: makeDefaultColorRecipes(),
  layout2d: makeDefaultLayout2d(),
  palettes: makeDefaultPalettes(),
  ptLimit: { enabled: false, panMin: 20, panMax: 235, tiltMin: 25, tiltMax: 220 },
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
  mibCfg: makeDefaultMibCfg()
};

// Runtime (non-persisted) state — single source of truth, zero duplicates
let sel = new Set([0]);
let blackout = false;
let masterDim = 100;
let aimMode = false;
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
let fxSoftEnv = { beam: 0, par: 0, strobe: 0, chase: 0, phaser: 0 };
let fxStopping = { beam: false, par: false, strobe: false, chase: false, phaser: false };
let fxOneShot = { beam: null, par: null, strobe: null, phaser: null };
let fxKindOriginSec = { par: 0, strobe: 0, chase: 0, phaser: 0, chaseByType: { beam: 0, par: 0, strobe: 0 }, phaserByType: { beam: 0, par: 0, strobe: 0 } };
let activeComboFx = null; // { id, prevSnap } | null
let activeSingleFx = { beam: null, par: null, strobe: null, chase: null, phaser: null }; // per-tipe: { id, prevSnap } | null
let fxOverlayCueSlots = { beam: null, par: null, strobe: null, chase: null, phaser: null }; // per-jenis: WeakSet<CueSlot> | null
let fxPendingRestore = { beam: null, par: null, strobe: null, chase: null, phaser: null }; // tunda pemulihan config sampai Soft Stop selesai
let fxLast2dDrawMs = 0;
let liveLocked = false;
let cueSubTab = "main";
let mibSettingsDirty = false;
let matricksBounceFlip = false;
let liveMatricksPaneOpen = false;
let liveRecipePaneOpen = false;
let liveRecipeEditSlot = "A";
let layout2dActive = false;
let layout2dMoveMode = false;
let parkMibState = { active: false, t0Ms: 0, padMs: 180, holdPtByFx: {} };
let pause3D = false;
let stageMode = "normal"; // "normal" | "monitor" | "edit"
let monitorAutoOrbit = false;
let monitorLabelsOn = false;
let monitorCleanView = false;
let edit3dTab = "truss"; // "truss" | "stage" | "props" | "lamps"
let edit3dDrawerFolded = false;
let edit3dSelectedTrussIdx = 0;
let edit3dWorklight = true;
let edit3dSnap = true;
let edit3dBackupSnapshot = null;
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

// Tab Fader Pro (v7.7.0) runtime state (non-persisted)
let faderHighlight = false;
let faderBlind = false;
let faderBlindMode = "live";      // "live" | "freeze"
let faderBlindView = "blind";     // "blind" | "live"
let faderBlindFadeSec = 1.0;      // Crossfade duration (sec) on Blind Commit
let faderRelMode = false;
let faderFanMode = "off";      // "off" | "out" | "in" | "ramp" | "arch"
let faderViewMode = "rows";    // "rows" | "console" | "dimbank"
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

function normalizeCuePriority(v) {
  return (v === "htp" || v === "high" || v === "super") ? v : "ltp";
}
function getCuePriorityRank(v) {
  return CUE_PRIORITY_RANK[v] || 1;
}
function normalizeCuePressMode(v) {
  return (v === "flash" || v === "swop" || v === "temp") ? v : "toggle";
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

// Live Mic Beat Pro runtime state (Isolasi Bass, Auto-Gain, Divider, Silent Hold, Auto-BPM)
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
          const lim = applyPanTiltLimiter(f, clamp(f.pan + ev.panOff, 0, 255), clamp(f.tilt + ev.tiltOff, 0, 255));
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
            const lim = applyPanTiltLimiter(f, s.pan, s.tilt);
            s.pan = Number(lim.pan.toFixed(2));
            s.tilt = Number(lim.tilt.toFixed(2));
          }
        }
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
  return JSON.stringify({
    stage: state.stage,
    stagePresets: state.stagePresets,
    fx: Array.isArray(fxOverride) ? fxOverride : state.fx,
    cues: state.cues,
    profileBank: state.profileBank,
    customGroups: state.customGroups,
    cueBanks: state.cueBanks,
    activeCueBankId: state.activeCueBankId,
    customPages: state.customPages,
    activeCustomPageId: state.activeCustomPageId,
    palettes: state.palettes,
    patterns: state.patterns,
    pp: state.pp,
    ppPar: state.ppPar,
    ppStrobe: state.ppStrobe,
    fxMaster: state.fxMaster,
    chase: state.chase,
    phaser: (ex && ex.phaser) ? ex.phaser : state.phaser,
    customPhasers: (ex && ex.customPhasers) ? ex.customPhasers : state.customPhasers,
    matricks: state.matricks,
    colorRecipes: (ex && ex.colorRecipes) ? ex.colorRecipes : state.colorRecipes,
    layout2d: (ex && ex.layout2d) ? ex.layout2d : state.layout2d,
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
    mibCfg: state.mibCfg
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
  smoothTrans = null;
  liveBuskBlend = null;
  if (typeof rigCalTest !== "undefined") rigCalTest.active = false;
  activeComboFx = null;
  activeSingleFx = { beam: null, par: null, strobe: null, chase: null, phaser: null };
  fxOverlayCueSlots = { beam: null, par: null, strobe: null, chase: null, phaser: null };
  fxPendingRestore = { beam: null, par: null, strobe: null, chase: null, phaser: null };
  cueDraftSteps = [];
  if (typeof renderCueDraftUI === "function") renderCueDraftUI();
  if (typeof clearEditStepPreview === "function") clearEditStepPreview();
  if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
  Object.assign(state, data);
  if (!state.customKbd || typeof state.customKbd !== "object") {
    state.customKbd = { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 };
  }
  if (!state.mibCfg || typeof state.mibCfg !== "object") state.mibCfg = makeDefaultMibCfg();
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  if (!state.colorRecipes || typeof state.colorRecipes !== "object") state.colorRecipes = makeDefaultColorRecipes();
  if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
  if (typeof sanitizePhaserObj === "function") {
    state.phaser = sanitizePhaserObj(state.phaser);
    state.customPhasers = Array.isArray(state.customPhasers) ? state.customPhasers.slice(0, 32).map((p) => sanitizePhaserObj(p)) : [];
  }
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (!Array.isArray(state.layout2d.order)) state.layout2d.order = [];
  state.layout2d.order = Array.from(new Set(state.layout2d.order.filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length)));
  if (!state.layout2d.manualPos || typeof state.layout2d.manualPos !== "object") state.layout2d.manualPos = {};
  if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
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
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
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
  const useBlind = !!(typeof faderBlind !== "undefined" && faderBlind && typeof blindUndoStack !== "undefined" && typeof blindRedoStack !== "undefined");
  if (bu) bu.disabled = (useBlind ? blindUndoStack.length : undoStack.length) === 0;
  if (br) br.disabled = (useBlind ? blindRedoStack.length : redoStack.length) === 0;
}

function sanitizeFixture(raw, i, maxCh, stage) {
  const f = (raw && typeof raw === "object") ? raw : {};
  const type = TYPE_META[f.type] ? f.type : "beam";
  const def = makeDefaultFixture(i, { type });
  const halfW = Math.max(5, stage.width / 2 + 1);
  const halfD = Math.max(5, stage.depth / 2 + 1);
  const maxH = Math.max(8, stage.trussH + 2);

  let r = f.r, g = f.g, b = f.b, w = f.w;
  if (r === undefined && g === undefined && b === undefined) {
    const conv = legacyColToRgbw(f.col ?? def.col);
    r = conv[0]; g = conv[1]; b = conv[2]; w = (type === "par" ? conv[3] : 0);
  }

  return {
    type,
    label: (typeof f.label === "string") ? f.label.trim().slice(0, 18) : "",
    profileId: (typeof f.profileId === "string" && f.profileId.trim()) ? f.profileId.trim().slice(0, 60) : defaultProfileIdForType(type),
    x: safeNum(f.x, -halfW, halfW, clamp(def.x, -halfW, halfW)),
    y: safeNum(f.y, 0.2, maxH, Math.min(stage.trussH - 0.15, def.y)),
    z: safeNum(f.z, -halfD, halfD, clamp(def.z, -halfD, halfD)),
    addr: Math.round(safeNum(f.addr, 1, maxCh, clamp(def.addr, 1, maxCh))),
    mount: f.mount === "standing" ? "standing" : "hanging",
    baseYaw: [0, 90, 180, 270].includes(Number(f.baseYaw)) ? Number(f.baseYaw) : 0,
    headYaw: [0, 90, 180, 270].includes(Number(f.headYaw)) ? Number(f.headYaw) : 0,
    invertPan: !!f.invertPan,
    invertTilt: !!f.invertTilt,
    panRange: safeNum(f.panRange, 180, 630, 540),
    tiltRange: safeNum(f.tiltRange, 90, 270, 270),
    panTrim: safeNum(f.panTrim, -45, 45, 0),
    tiltTrim: safeNum(f.tiltTrim, -45, 45, 0),
    beamAngle: safeNum(f.beamAngle, 1, 120, TYPE_META[type].defaultAngle),
    dim: safeNum(f.dim, 0, 255, def.dim),
    pan: safeNum(f.pan, 0, 255, 127.5),
    tilt: safeNum(f.tilt, 0, 255, 108),
    col: safeNum(f.col, 0, 255, def.col),
    r: safeNum(r, 0, 255, 255),
    g: safeNum(g, 0, 255, 255),
    b: safeNum(b, 0, 255, 255),
    w: safeNum(w, 0, 255, type === "par" ? 120 : 0),
    strobe: safeNum(f.strobe, 0, 255, 0),
    prism: safeNum(f.prism, 0, 255, 0),
    prot: safeNum(f.prot, 0, 255, 0),
    prism2: safeNum(f.prism2, 0, 255, 0),
    fx: safeNum(f.fx, 0, 255, 0),
    zoom: safeNum(f.zoom, 0, 255, 0),
    gobo: safeNum(f.gobo, 0, 255, 0),
    focus: safeNum(f.focus, 0, 255, 128),
    ptSpeed: safeNum(f.ptSpeed, 0, 255, 0),
    reset: safeNum(f.reset, 0, 255, 0),
    lamp: safeNum(f.lamp, 0, 255, 0),
    ringDim: safeNum(f.ringDim, 0, 255, 0),
    ringCol: safeNum(f.ringCol, 0, 255, 0),
    ringFx: safeNum(f.ringFx, 0, 255, 0),
    macro: safeNum(f.macro, 0, 255, 0),
    speed: safeNum(f.speed, 0, 255, 0),
    aux1: safeNum(f.aux1, 0, 255, 0),
    rawCh: (() => {
      const arr = new Array(32).fill(0);
      if (Array.isArray(f.rawCh)) {
        for (let k = 0; k < Math.min(32, f.rawCh.length); k++) {
          arr[k] = Math.round(safeNum(f.rawCh[k], 0, 255, 0));
        }
      }
      return arr;
    })()
  };
}

function sanitizeShutter(raw, fallback) {
  const s = (raw && typeof raw === "object") ? raw : {};
  return {
    open: Math.round(safeNum(s.open, 0, 255, fallback.open)),
    closed: Math.round(safeNum(s.closed, 0, 255, fallback.closed ?? 0)),
    slow: Math.round(safeNum(s.slow, 0, 255, fallback.slow)),
    fast: Math.round(safeNum(s.fast, 0, 255, fallback.fast)),
    invert: s.invert !== undefined ? !!s.invert : fallback.invert,
    rawMode: s.rawMode !== undefined ? !!s.rawMode : fallback.rawMode,
    softStrobe: s.softStrobe !== undefined ? !!s.softStrobe : !!fallback.softStrobe
  };
}

function sanitizeProfiles(rawProf, legacyOffs) {
  const def = makeDefaultProfiles();
  if (rawProf && typeof rawProf === "object") {
    ["beam", "par", "strobe"].forEach((t) => {
      const src = rawProf[t];
      if (!src || typeof src !== "object") return;
      def[t].footprint = Math.round(safeNum(src.footprint, 1, 32, def[t].footprint));
      if (typeof src.presetName === "string" && src.presetName.trim()) {
        def[t].presetName = src.presetName.trim().slice(0, 48);
      }
      if (t === "beam" && src.useColorWheel !== undefined) {
        def.beam.useColorWheel = !!src.useColorWheel;
      }
      if (t === "beam" && src.lockDim255 !== undefined) {
        def.beam.lockDim255 = !!src.lockDim255;
      }
      if (t === "beam" && src.antiResetNudge !== undefined) {
        def.beam.antiResetNudge = !!src.antiResetNudge;
      }
      if (src.shutter) {
        def[t].shutter = sanitizeShutter(src.shutter, def[t].shutter);
      }
      if (src.offs && typeof src.offs === "object") {
        Object.keys(def[t].offs).forEach((k) => {
          if (src.offs[k] !== undefined) {
            def[t].offs[k] = Math.round(safeNum(src.offs[k], 0, 32, def[t].offs[k]));
          }
        });
      }
      if (t === "beam" && Array.isArray(src.wheel) && src.wheel.length >= 2) {
        def.beam.wheel = src.wheel.slice(0, 14).map((slot, idx) => {
          const fallback = DEFAULT_BEAM_WHEEL[idx % DEFAULT_BEAM_WHEEL.length];
          return {
            name: (typeof slot.name === "string" && slot.name.trim()) ? slot.name.trim().slice(0, 16) : fallback.name,
            dmx: Math.round(safeNum(slot.dmx, 0, 255, fallback.dmx)),
            css: (typeof slot.css === "string" && slot.css.startsWith("#")) ? slot.css : fallback.css,
            rgb: (Array.isArray(slot.rgb) && slot.rgb.length === 3)
              ? slot.rgb.map((c) => Math.round(safeNum(c, 0, 255, 255)))
              : fallback.rgb.slice()
          };
        });
      }
    });
  } else if (legacyOffs && typeof legacyOffs === "object") {
    ["pan", "tilt", "col", "dim", "strobe", "prism", "prot", "zoom"].forEach((k) => {
      if (legacyOffs[k] !== undefined) {
        def.beam.offs[k] = Math.round(safeNum(legacyOffs[k], 0, 32, def.beam.offs[k]));
      }
    });
    def.beam.useColorWheel = false;
  }
  return def;
}

function sanitizeProjectData(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.fx) || !d.fx.length) return null;
  const maxCh = [256, 512, 1024, 2048].includes(Number(d.maxCh)) ? Number(d.maxCh) : 256;
  const stage = sanitizeStageData(d.stage);
  const stagePresets = Array.isArray(d.stagePresets)
    ? d.stagePresets.slice(0, 12)
        .filter((sp) => sp && typeof sp === "object" && sp.stage)
        .map((sp, idx) => ({
          id: (typeof sp.id === "string" && sp.id.trim()) ? sp.id.trim().slice(0, 36) : ("sp_" + idx),
          name: (typeof sp.name === "string" && sp.name.trim()) ? sp.name.trim().slice(0, 28) : ("Panggung " + (idx + 1)),
          stage: sanitizeStageData(sp.stage)
        }))
    : [];

  const fx = d.fx.slice(0, MAX_FIXTURES).map((f, i) => sanitizeFixture(f, i, maxCh, stage));
  const legacyProfiles = sanitizeProfiles(d.profiles, d.offs);
  let profileBank = [];
  if (Array.isArray(d.profileBank) && d.profileBank.length) {
    const seenIds = new Set();
    d.profileBank.slice(0, 60).forEach((p) => {
      if (!p || typeof p !== "object" || !TYPE_META[p.type]) return;
      const cp = cloneProfileObj(p);
      if (!seenIds.has(cp.id)) { seenIds.add(cp.id); profileBank.push(cp); }
    });
    // Pastikan semua preset bawaan baru (misal Lunar 260 V2) ikut tersedia jika belum ada
    BUILTIN_PRESETS.forEach((bp) => {
      if (!seenIds.has(bp.id)) { seenIds.add(bp.id); profileBank.push(cloneProfileObj(bp)); }
    });
  } else {
    // Auto-migrasi aman dari proyek v1–v6.7.1 ke Per-Fixture Profile Bank
    profileBank = makeDefaultProfileBank();
    const applyLegacy = (id, leg) => {
      const idx = profileBank.findIndex((p) => p.id === id);
      if (idx >= 0 && leg) {
        profileBank[idx] = cloneProfileObj(Object.assign({}, profileBank[idx], leg, { id, name: leg.presetName || profileBank[idx].name, builtin: true }));
      }
    };
    applyLegacy("builtin_redsun_271", legacyProfiles.beam);
    applyLegacy("builtin_par_rgbw8", legacyProfiles.par);
    applyLegacy("builtin_strobe_8ch", legacyProfiles.strobe);
    if (Array.isArray(d.customPresets)) {
      d.customPresets.slice(0, 40).forEach((cp) => {
        if (cp && typeof cp === "object" && TYPE_META[cp.type] && cp.offs) {
          if (!profileBank.some((x) => x.id === cp.id)) {
            profileBank.push(cloneProfileObj(Object.assign({}, cp, { builtin: false })));
          }
        }
      });
    }
  }
  fx.forEach((f) => {
    const valid = profileBank.some((p) => p.id === f.profileId && p.type === f.type);
    if (!valid) {
      const fb = profileBank.find((p) => p.id === defaultProfileIdForType(f.type)) || profileBank.find((p) => p.type === f.type);
      f.profileId = fb ? fb.id : defaultProfileIdForType(f.type);
    }
  });
  const profiles = {
    beam: profileBank.find((p) => p.id === ((fx.find((x) => x.type === "beam") || {}).profileId)) || profileBank.find((p) => p.type === "beam"),
    par: profileBank.find((p) => p.id === ((fx.find((x) => x.type === "par") || {}).profileId)) || profileBank.find((p) => p.type === "par"),
    strobe: profileBank.find((p) => p.id === ((fx.find((x) => x.type === "strobe") || {}).profileId)) || profileBank.find((p) => p.type === "strobe")
  };

  const cues = (Array.isArray(d.cues) ? d.cues : []).slice(0, 120).map((q, j) => {
    const qObj = (q && typeof q === "object") ? q : {};
    const rawName = typeof qObj.name === "string" ? qObj.name.trim().slice(0, 40) : "";
    const stArr = Array.isArray(qObj.state) ? qObj.state : [];
    const st = fx.map((m, i) => {
      const s = (stArr[i] && typeof stArr[i] === "object") ? stArr[i] : {};
      let r = s.r, g = s.g, b = s.b, w = s.w;
      if (r === undefined && g === undefined && b === undefined) {
        const conv = legacyColToRgbw(s.col ?? m.col);
        r = conv[0]; g = conv[1]; b = conv[2]; w = (m.type === "par" ? conv[3] : 0);
      }
      return {
        dim: safeNum(s.dim, 0, 255, m.dim),
        pan: safeNum(s.pan, 0, 255, m.pan),
        tilt: safeNum(s.tilt, 0, 255, m.tilt),
        col: safeNum(s.col, 0, 255, m.col),
        r: safeNum(r, 0, 255, m.r),
        g: safeNum(g, 0, 255, m.g),
        b: safeNum(b, 0, 255, m.b),
        w: safeNum(w, 0, 255, m.w),
        strobe: safeNum(s.strobe, 0, 255, 0),
        prism: safeNum(s.prism, 0, 255, 0),
        prot: safeNum(s.prot, 0, 255, 0),
        prism2: safeNum(s.prism2, 0, 255, 0),
        fx: safeNum(s.fx, 0, 255, 0),
        zoom: safeNum(s.zoom, 0, 255, m.zoom),
        gobo: safeNum(s.gobo, 0, 255, m.gobo ?? 0),
        focus: safeNum(s.focus, 0, 255, m.focus ?? 128),
        ptSpeed: safeNum(s.ptSpeed, 0, 255, 0),
        reset: 0,
        lamp: 0,
        ringDim: safeNum(s.ringDim, 0, 255, 0),
        ringCol: safeNum(s.ringCol, 0, 255, 0),
        ringFx: safeNum(s.ringFx, 0, 255, 0),
        macro: safeNum(s.macro, 0, 255, 0),
        speed: safeNum(s.speed, 0, 255, 0),
        aux1: safeNum(s.aux1, 0, 255, 0)
      };
    });
    return {
      name: rawName || ("Cue " + (j + 1)),
      time: safeNum(qObj.time, 0, 60, 2),
      hold: safeNum(qObj.hold, 0, 30, 0.8),
      state: st
    };
  });

  const cleanDir = (raw, revFallback) => ["fwd", "rev", "bounce"].includes(raw) ? raw : (revFallback ? "rev" : "fwd");
  const cleanBlk = (v) => [1, 2, 4].includes(Number(v)) ? Number(v) : 1;
  const cleanGrp = (v) => [0, 2, 3, 4].includes(Number(v)) ? Number(v) : 0;
  const cleanHex = (v, fb) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) ? v : fb;
  const cleanPatTgt = (v) => (["all", "selected"].includes(v) || (typeof v === "string" && v.startsWith("grp:"))) ? v : "all";
  const cleanPatWave = (v) => ["off", "snap", "smooth", "meteor", "ramp"].includes(v) ? v : "off";
  const cleanWings = (w, legacyMirror = false) => {
    const wn = Number(w);
    if (wn === 0 || wn === 2 || wn === 4) return wn;
    return legacyMirror ? 2 : 0;
  };

  const rawPp = (d.pp && typeof d.pp === "object") ? d.pp : {};
  const ppSz = safeNum(rawPp.size, 5, 127, 42);
  const ppDir = cleanDir(rawPp.dirMode, !!rawPp.rev);
  const ppWings = cleanWings(rawPp.wings, rawPp.mirror !== undefined ? !!rawPp.mirror : true);
  const pp = {
    type: PATTERNS_DEF[rawPp.type] ? rawPp.type : "ballyhoo",
    size: ppSz,
    panSize: safeNum(rawPp.panSize, 0, 127, ppSz),
    tiltSize: safeNum(rawPp.tiltSize, 0, 127, ppSz),
    rotate: Math.round(safeNum(rawPp.rotate, 0, 360, 0)),
    period: safeNum(rawPp.period, 0.5, 20, 4),
    beats: safeNum(rawPp.beats, 1, 32, 4),
    spread: safeNum(rawPp.spread, 0, 100, 25),
    rev: ppDir === "rev",
    dirMode: ppDir,
    mirror: ppWings >= 2,
    wings: ppWings,
    block: cleanBlk(rawPp.block),
    group: cleanGrp(rawPp.group),
    shuffle: !!rawPp.shuffle,
    shuffleSeed: Math.max(1, Math.round(safeNum(rawPp.shuffleSeed, 1, 999999, 1))),
    target: cleanPatTgt(rawPp.target)
  };
  const rawPpPar = (d.ppPar && typeof d.ppPar === "object") ? d.ppPar : {};
  const parDir = cleanDir(rawPpPar.dirMode, !!rawPpPar.rev);
  const parWings = cleanWings(rawPpPar.wings, !!rawPpPar.mirror);
  const ppPar = {
    type: (typeof PAR_PATTERNS_DEF !== "undefined" && PAR_PATTERNS_DEF[rawPpPar.type]) ? rawPpPar.type : "warm_breath",
    intensity: safeNum(rawPpPar.intensity, 10, 100, 100),
    period: safeNum(rawPpPar.period, 0.4, 20, 4),
    beats: safeNum(rawPpPar.beats, 0.5, 16, 4),
    spread: safeNum(rawPpPar.spread, 0, 100, 25),
    rev: parDir === "rev",
    dirMode: parDir,
    mirror: parWings >= 2,
    wings: parWings,
    block: cleanBlk(rawPpPar.block),
    group: cleanGrp(rawPpPar.group),
    shuffle: !!rawPpPar.shuffle,
    shuffleSeed: Math.max(1, Math.round(safeNum(rawPpPar.shuffleSeed, 1, 999999, 1))),
    target: cleanPatTgt(rawPpPar.target),
    colA: cleanHex(rawPpPar.colA, "#ff7a14"),
    colB: cleanHex(rawPpPar.colB, "#00e5ff"),
    useRecipeA: !!rawPpPar.useRecipeA,
    useRecipeB: !!rawPpPar.useRecipeB,
    waveform: cleanPatWave(rawPpPar.waveform),
    width: Math.round(safeNum(rawPpPar.width, 15, 85, 35)),
    floor: Math.round(safeNum(rawPpPar.floor, 0, 60, 0))
  };
  const rawPpStr = (d.ppStrobe && typeof d.ppStrobe === "object") ? d.ppStrobe : {};
  const strDir = cleanDir(rawPpStr.dirMode, !!rawPpStr.rev);
  const strWings = cleanWings(rawPpStr.wings, !!rawPpStr.mirror);
  const ppStrobe = {
    type: (typeof STROBE_PATTERNS_DEF !== "undefined" && STROBE_PATTERNS_DEF[rawPpStr.type]) ? rawPpStr.type : "drop_mgun",
    intensity: safeNum(rawPpStr.intensity, 10, 100, 100),
    period: safeNum(rawPpStr.period, 0.25, 12, 2),
    beats: safeNum(rawPpStr.beats, 0.5, 16, 2),
    spread: safeNum(rawPpStr.spread, 0, 100, 25),
    rev: strDir === "rev",
    dirMode: strDir,
    mirror: strWings >= 2,
    wings: strWings,
    block: cleanBlk(rawPpStr.block),
    group: cleanGrp(rawPpStr.group),
    shuffle: !!rawPpStr.shuffle,
    shuffleSeed: Math.max(1, Math.round(safeNum(rawPpStr.shuffleSeed, 1, 999999, 1))),
    target: cleanPatTgt(rawPpStr.target),
    colA: cleanHex(rawPpStr.colA, "#ffffff"),
    colB: cleanHex(rawPpStr.colB, "#00e5ff"),
    useRecipeA: !!rawPpStr.useRecipeA,
    useRecipeB: !!rawPpStr.useRecipeB,
    waveform: cleanPatWave(rawPpStr.waveform),
    width: Math.round(safeNum(rawPpStr.width, 15, 85, 35)),
    floor: Math.round(safeNum(rawPpStr.floor, 0, 60, 0))
  };

  const rawFxM = (d.fxMaster && typeof d.fxMaster === "object") ? d.fxMaster : {};
  const fxMaster = {
    sizeMul: Math.round(safeNum(rawFxM.sizeMul, 0, 100, 100)),
    softSec: [0, 0.6, 1.5].includes(Number(rawFxM.softSec)) ? Number(rawFxM.softSec) : 0
  };

  const defCh = makeDefaultChase();
  const sanitizeChaseObj = (src) => {
    const raw = (src && typeof src === "object") ? src : {};
    return {
      target: (["beam", "all", "both", "par", "strobe"].includes(raw.target) || (typeof raw.target === "string" && raw.target.startsWith("grp:"))) ? raw.target : defCh.target,
      dimMode: ["none", "chase_lr", "chase_rl", "wings_in", "wings_out", "odd_even", "sparkle"].includes(raw.dimMode) ? raw.dimMode : defCh.dimMode,
      waveform: ["snap", "smooth", "meteor", "ramp"].includes(raw.waveform) ? raw.waveform : "snap",
      width: Math.round(safeNum(raw.width, 15, 85, 35)),
      floor: Math.round(safeNum(raw.floor, 0, 60, 0)),
      dirMode: cleanDir(raw.dirMode, false),
      block: cleanBlk(raw.block),
      wings: cleanWings(raw.wings, !!raw.mirror),
      shuffle: !!raw.shuffle,
      shuffleSeed: Math.max(1, Math.round(safeNum(raw.shuffleSeed, 1, 999999, 1))),
      colMode: ["none", "swap2", "swap3", "swap4", "rainbow"].includes(raw.colMode) ? raw.colMode : defCh.colMode,
      colA: cleanHex(raw.colA, defCh.colA),
      colB: cleanHex(raw.colB, defCh.colB),
      colC: cleanHex(raw.colC, defCh.colC),
      colD: cleanHex(raw.colD, defCh.colD),
      useRecipeA: !!raw.useRecipeA,
      useRecipeB: !!raw.useRecipeB,
      period: safeNum(raw.period, 0.2, 16, defCh.period),
      beats: safeNum(raw.beats, 0.5, 16, defCh.beats)
    };
  };
  const chase = sanitizeChaseObj(d.chase);

  const rawMt = (d.matricks && typeof d.matricks === "object") ? d.matricks : {};
  const mtWings = cleanWings(rawMt.wings, !!rawMt.mirror);
  const matricks = {
    delaySweepSec: Number(safeNum(rawMt.delaySweepSec, 0, 4, 0).toFixed(2)),
    wings: mtWings,
    dirMode: cleanDir(rawMt.dirMode, false),
    block: cleanBlk(rawMt.block),
    group: cleanGrp(rawMt.group),
    shuffle: !!rawMt.shuffle,
    shuffleSeed: Math.max(1, Math.round(safeNum(rawMt.shuffleSeed, 1, 999999, 1)))
  };

  const defRec = makeDefaultColorRecipes();
  const rawRec = (d.colorRecipes && typeof d.colorRecipes === "object") ? d.colorRecipes : {};
  const colorRecipes = {
    colA: cleanHex(rawRec.colA, defRec.colA),
    colB: cleanHex(rawRec.colB, defRec.colB),
    presetKey: (typeof rawRec.presetKey === "string" && rawRec.presetKey.trim()) ? rawRec.presetKey.trim().slice(0, 32) : "custom"
  };

  const rawL2d = (d.layout2d && typeof d.layout2d === "object") ? d.layout2d : {};
  const l2dOrder = Array.isArray(rawL2d.order)
    ? Array.from(new Set(rawL2d.order.map((n) => Math.round(Number(n))).filter((n) => Number.isInteger(n) && n >= 0 && n < fx.length)))
    : [];
  const l2dManualPos = {};
  if (rawL2d.manualPos && typeof rawL2d.manualPos === "object") {
    Object.keys(rawL2d.manualPos).forEach((k) => {
      const idxN = Math.round(Number(k));
      const pt = rawL2d.manualPos[k];
      if (Number.isInteger(idxN) && idxN >= 0 && idxN < fx.length && pt && typeof pt === "object") {
        l2dManualPos[idxN] = {
          u: Number(safeNum(pt.u, 0.05, 0.95, 0.5).toFixed(4)),
          v: Number(safeNum(pt.v, 0.08, 0.92, 0.5).toFixed(4))
        };
      }
    });
  }
  const layout2d = {
    proj: rawL2d.proj === "top" ? "top" : "front",
    order: l2dOrder,
    manualPos: l2dManualPos
  };

  const patterns = (Array.isArray(d.patterns) ? d.patterns : [])
    .filter((p) => {
      if (!p || typeof p !== "object") return false;
      const fk = p.fxKind || "beam";
      if (fk === "combo" || fk === "chase") return true;
      if (fk === "par") return typeof PAR_PATTERNS_DEF !== "undefined" && !!PAR_PATTERNS_DEF[p.type];
      if (fk === "strobe") return typeof STROBE_PATTERNS_DEF !== "undefined" && !!STROBE_PATTERNS_DEF[p.type];
      return !!PATTERNS_DEF[p.type];
    })
    .slice(0, 60)
    .map((p, j) => {
      const fk = ["beam", "par", "strobe", "chase", "combo"].includes(p.fxKind) ? p.fxKind : "beam";
      const patId = (typeof p.id === "string" && p.id.trim()) ? p.id.trim().slice(0, 44) : ("pat_mig_" + j);
      if (fk === "combo") {
        const cPp = p.pp && typeof p.pp === "object" ? Object.assign({}, pp, p.pp) : null;
        if (cPp) { cPp.wings = cleanWings(cPp.wings, cPp.mirror !== undefined ? !!cPp.mirror : true); cPp.mirror = cPp.wings >= 2; }
        const cPar = p.ppPar && typeof p.ppPar === "object" ? Object.assign({}, ppPar, p.ppPar, {
          useRecipeA: !!p.ppPar.useRecipeA,
          useRecipeB: !!p.ppPar.useRecipeB,
          waveform: cleanPatWave(p.ppPar.waveform),
          width: Math.round(safeNum(p.ppPar.width, 15, 85, 35)),
          floor: Math.round(safeNum(p.ppPar.floor, 0, 60, 0))
        }) : null;
        if (cPar) { cPar.wings = cleanWings(cPar.wings, !!cPar.mirror); cPar.mirror = cPar.wings >= 2; }
        const cStr = p.ppStrobe && typeof p.ppStrobe === "object" ? Object.assign({}, ppStrobe, p.ppStrobe, {
          useRecipeA: !!p.ppStrobe.useRecipeA,
          useRecipeB: !!p.ppStrobe.useRecipeB,
          waveform: cleanPatWave(p.ppStrobe.waveform),
          width: Math.round(safeNum(p.ppStrobe.width, 15, 85, 35)),
          floor: Math.round(safeNum(p.ppStrobe.floor, 0, 60, 0))
        }) : null;
        if (cStr) { cStr.wings = cleanWings(cStr.wings, !!cStr.mirror); cStr.mirror = cStr.wings >= 2; }
        return {
          id: patId,
          name: (typeof p.name === "string" && p.name.trim()) ? p.name.trim().slice(0, 32) : ("Kombo " + (j + 1)),
          fxKind: "combo",
          beamOn: !!p.beamOn,
          pp: cPp,
          parOn: !!p.parOn,
          ppPar: cPar,
          strobeOn: !!p.strobeOn,
          ppStrobe: cStr,
          chaseOn: !!p.chaseOn,
          chase: p.chase && typeof p.chase === "object" ? sanitizeChaseObj(p.chase) : null
        };
      }
      if (fk === "chase") {
        return {
          id: patId,
          name: (typeof p.name === "string" && p.name.trim()) ? p.name.trim().slice(0, 32) : ("Chase " + (j + 1)),
          fxKind: "chase",
          chase: sanitizeChaseObj(p.chase)
        };
      }
      const pSz = safeNum(p.size, 5, 127, 40);
      const pDir = cleanDir(p.dirMode, !!p.rev);
      const pWings = cleanWings(p.wings, !!p.mirror);
      return {
        id: patId,
        name: (typeof p.name === "string" && p.name.trim()) ? p.name.trim().slice(0, 32) : ("Pola " + (j + 1)),
        fxKind: fk,
        type: p.type,
        size: pSz,
        panSize: safeNum(p.panSize, 0, 127, pSz),
        tiltSize: safeNum(p.tiltSize, 0, 127, pSz),
        rotate: Math.round(safeNum(p.rotate, 0, 360, 0)),
        intensity: safeNum(p.intensity, 10, 100, 100),
        period: safeNum(p.period, 0.25, 20, fk === "strobe" ? 2 : 4),
        beats: safeNum(p.beats, 0.5, 32, fk === "strobe" ? 2 : 4),
        spread: safeNum(p.spread, 0, 100, 0),
        rev: pDir === "rev",
        dirMode: pDir,
        mirror: pWings >= 2,
        wings: pWings,
        block: cleanBlk(p.block),
        group: cleanGrp(p.group),
        shuffle: !!p.shuffle,
        shuffleSeed: Math.max(1, Math.round(safeNum(p.shuffleSeed, 1, 999999, 1))),
        target: cleanPatTgt(p.target),
        colA: cleanHex(p.colA, "#ffffff"),
        colB: cleanHex(p.colB, "#00e5ff"),
        useRecipeA: !!p.useRecipeA,
        useRecipeB: !!p.useRecipeB,
        waveform: cleanPatWave(p.waveform),
        width: Math.round(safeNum(p.width, 15, 85, 35)),
        floor: Math.round(safeNum(p.floor, 0, 60, 0))
      };
    });

  const defPal = makeDefaultPalettes();
  const rawPal = (d.palettes && typeof d.palettes === "object") ? d.palettes : {};
  const palettes = {
    pos: (Array.isArray(rawPal.pos) ? rawPal.pos.slice(0, 24) : defPal.pos).map((p, idx) => Object.assign({}, p, {
      id: (p && typeof p.id === "string" && p.id.trim()) ? p.id.trim().slice(0, 44) : (p && p.preset ? ("pos_def_" + p.preset) : ("pos_mig_" + idx))
    })),
    col: (Array.isArray(rawPal.col) ? rawPal.col.slice(0, 24) : defPal.col).map((p, idx) => Object.assign({}, p, {
      id: (p && typeof p.id === "string" && p.id.trim()) ? p.id.trim().slice(0, 44) : ("col_mig_" + idx)
    }))
  };

  const ptLimit = sanitizePtLimitObj(d.ptLimit);

  const customPresets = Array.isArray(d.customPresets)
    ? d.customPresets.filter((p) => p && typeof p === "object" && TYPE_META[p.type] && p.offs).slice(0, 40)
    : [];

  const rawAs = (d.autoShow && typeof d.autoShow === "object") ? d.autoShow : {};
  const autoShow = {
    trackName: typeof rawAs.trackName === "string" ? rawAs.trackName.slice(0, 80) : "",
    bpm: Math.round(safeNum(rawAs.bpm, 60, 200, 120)),
    segments: Array.isArray(rawAs.segments) ? rawAs.segments.slice(0, 80) : []
  };

  const sanitizeStepStateArr = (stArr) => fx.map((m, i) => {
    const s = (Array.isArray(stArr) && stArr[i] && typeof stArr[i] === "object") ? stArr[i] : {};
    let r = s.r, g = s.g, b = s.b, w = s.w;
    if (r === undefined && g === undefined && b === undefined) {
      const conv = legacyColToRgbw(s.col ?? m.col);
      r = conv[0]; g = conv[1]; b = conv[2]; w = (m.type === "par" ? conv[3] : 0);
    }
    return {
      dim: safeNum(s.dim, 0, 255, m.dim),
      pan: safeNum(s.pan, 0, 255, m.pan),
      tilt: safeNum(s.tilt, 0, 255, m.tilt),
      col: safeNum(s.col, 0, 255, m.col),
      r: safeNum(r, 0, 255, m.r),
      g: safeNum(g, 0, 255, m.g),
      b: safeNum(b, 0, 255, m.b),
      w: safeNum(w, 0, 255, m.w),
      strobe: safeNum(s.strobe, 0, 255, 0),
      prism: safeNum(s.prism, 0, 255, 0),
      prot: safeNum(s.prot, 0, 255, 0),
      prism2: safeNum(s.prism2, 0, 255, 0),
      fx: safeNum(s.fx, 0, 255, 0),
      zoom: safeNum(s.zoom, 0, 255, m.zoom),
      gobo: safeNum(s.gobo, 0, 255, m.gobo ?? 0),
      focus: safeNum(s.focus, 0, 255, m.focus ?? 128),
      ptSpeed: safeNum(s.ptSpeed, 0, 255, 0),
      reset: 0,
      lamp: 0,
      ringDim: safeNum(s.ringDim, 0, 255, 0),
      ringCol: safeNum(s.ringCol, 0, 255, 0),
      ringFx: safeNum(s.ringFx, 0, 255, 0),
      macro: safeNum(s.macro, 0, 255, 0),
      speed: safeNum(s.speed, 0, 255, 0),
      aux1: safeNum(s.aux1, 0, 255, 0),
      rawCh: Array.isArray(s.rawCh) ? s.rawCh.slice(0, 32).map((v) => Math.round(safeNum(v, 0, 255, 0))) : undefined
    };
  });

  const validColors = ["amber", "cyan", "emerald", "rose", "violet", "slate"];
  let cueBanks = [];
  if (Array.isArray(d.cueBanks) && d.cueBanks.length) {
    cueBanks = d.cueBanks.slice(0, 16).map((bk, bIdx) => {
      const bObj = (bk && typeof bk === "object") ? bk : {};
      const btns = (Array.isArray(bObj.buttons) ? bObj.buttons : []).slice(0, 64).map((btn, j) => {
        const o = (btn && typeof btn === "object") ? btn : {};
        const stepsRaw = Array.isArray(o.steps) && o.steps.length ? o.steps : [{ time: 1.2, hold: 0.3, state: [] }];
        const steps = stepsRaw.slice(0, 48).map((st) => ({
          time: safeNum(st && st.time, 0, 60, 1.2),
          hold: safeNum(st && st.hold, 0, 30, 0.3),
          recipeCol: normalizeStepRecipeColSlot(st && st.recipeCol),
          state: sanitizeStepStateArr(st && st.state)
        }));
        const mk = (o.mask && typeof o.mask === "object") ? o.mask : {};
        let dynFx = null;
        if (o.dynamicFx && typeof o.dynamicFx === "object") {
          const defPar = { type: "warm_breath", intensity: 100, period: 4, beats: 4, spread: 25, rev: false, dirMode: "fwd", mirror: false, wings: 0, block: 1, group: 0, shuffle: false, shuffleSeed: 1, target: "all", colA: "#ff7a14", colB: "#00e5ff", waveform: "off", width: 35, floor: 0 };
          const defStr = { type: "drop_mgun", intensity: 100, period: 2, beats: 2, spread: 25, rev: false, dirMode: "fwd", mirror: false, wings: 0, block: 1, group: 0, shuffle: false, shuffleSeed: 1, target: "all", colA: "#ffffff", colB: "#00e5ff", waveform: "off", width: 35, floor: 0 };
          let cleanDynPp = null;
          if (o.dynamicFx.pp && typeof o.dynamicFx.pp === "object") {
            const dPp = o.dynamicFx.pp;
            const dSz = safeNum(dPp.size, 5, 127, 42);
            const dDir = cleanDir(dPp.dirMode, !!dPp.rev);
            const dWings = cleanWings(dPp.wings, dPp.mirror !== undefined ? !!dPp.mirror : true);
            cleanDynPp = Object.assign({}, dPp, {
              type: PATTERNS_DEF[dPp.type] ? dPp.type : "ballyhoo",
              size: dSz,
              panSize: safeNum(dPp.panSize, 0, 127, dSz),
              tiltSize: safeNum(dPp.tiltSize, 0, 127, dSz),
              rotate: Math.round(safeNum(dPp.rotate, 0, 360, 0)),
              period: safeNum(dPp.period, 0.5, 20, 4),
              beats: safeNum(dPp.beats, 1, 32, 4),
              spread: safeNum(dPp.spread, 0, 100, 25),
              dirMode: dDir,
              rev: dDir === "rev",
              mirror: dWings >= 2,
              wings: dWings,
              block: cleanBlk(dPp.block),
              group: cleanGrp(dPp.group),
              shuffle: !!dPp.shuffle,
              shuffleSeed: Math.max(1, Math.round(safeNum(dPp.shuffleSeed, 1, 999999, 1))),
              target: cleanPatTgt(dPp.target)
            });
          }
          const dParW = (o.dynamicFx.ppPar && typeof o.dynamicFx.ppPar === "object") ? cleanWings(o.dynamicFx.ppPar.wings, !!o.dynamicFx.ppPar.mirror) : 0;
          const dStrW = (o.dynamicFx.ppStrobe && typeof o.dynamicFx.ppStrobe === "object") ? cleanWings(o.dynamicFx.ppStrobe.wings, !!o.dynamicFx.ppStrobe.mirror) : 0;
          dynFx = {
            patActive: !!o.dynamicFx.patActive,
            pp: cleanDynPp,
            parPatActive: !!o.dynamicFx.parPatActive,
            ppPar: (o.dynamicFx.ppPar && typeof o.dynamicFx.ppPar === "object") ? Object.assign({}, defPar, o.dynamicFx.ppPar, {
              mirror: dParW >= 2,
              wings: dParW,
              useRecipeA: !!o.dynamicFx.ppPar.useRecipeA,
              useRecipeB: !!o.dynamicFx.ppPar.useRecipeB,
              waveform: cleanPatWave(o.dynamicFx.ppPar.waveform),
              width: Math.round(safeNum(o.dynamicFx.ppPar.width, 15, 85, 35)),
              floor: Math.round(safeNum(o.dynamicFx.ppPar.floor, 0, 60, 0))
            }) : null,
            strobePatActive: !!o.dynamicFx.strobePatActive,
            ppStrobe: (o.dynamicFx.ppStrobe && typeof o.dynamicFx.ppStrobe === "object") ? Object.assign({}, defStr, o.dynamicFx.ppStrobe, {
              mirror: dStrW >= 2,
              wings: dStrW,
              useRecipeA: !!o.dynamicFx.ppStrobe.useRecipeA,
              useRecipeB: !!o.dynamicFx.ppStrobe.useRecipeB,
              waveform: cleanPatWave(o.dynamicFx.ppStrobe.waveform),
              width: Math.round(safeNum(o.dynamicFx.ppStrobe.width, 15, 85, 35)),
              floor: Math.round(safeNum(o.dynamicFx.ppStrobe.floor, 0, 60, 0))
            }) : null,
            chaseActive: !!o.dynamicFx.chaseActive,
            chase: (o.dynamicFx.chase && typeof o.dynamicFx.chase === "object") ? sanitizeChaseObj(o.dynamicFx.chase) : null,
            phaserActive: !!(o.dynamicFx.phaserActive && o.dynamicFx.phaser && typeof o.dynamicFx.phaser === "object"),
            phaser: (o.dynamicFx.phaser && typeof o.dynamicFx.phaser === "object")
              ? (typeof sanitizePhaserObj === "function" ? sanitizePhaserObj(o.dynamicFx.phaser, customGroups) : Object.assign({}, o.dynamicFx.phaser))
              : null
          };
        }
        const rawTgt = typeof o.target === "string" ? o.target.trim().slice(0, 60) : "all";
        const validTgt = (["all", "beam", "par", "strobe", "par_strobe"].includes(rawTgt) || rawTgt.startsWith("grp:") || rawTgt.startsWith("sel:")) ? rawTgt : "all";
        return {
          id: (typeof o.id === "string" && o.id.trim()) ? o.id.trim().slice(0, 40) : `cb_${bIdx}_${j}_${Date.now()}`,
          name: (typeof o.name === "string" && o.name.trim()) ? o.name.trim().slice(0, 36) : ("Tombol Cue " + (j + 1)),
          color: validColors.includes(o.color) ? o.color : "amber",
          target: validTgt,
          pressMode: normalizeCuePressMode(o.pressMode),
          priority: normalizeCuePriority(o.priority),
          offOnOverwrite: o.offOnOverwrite !== undefined ? !!o.offOnOverwrite : true,
          stomp: normalizeCueStompMode(o.stomp),
          recipeCol: normalizeRecipeColSlot(o.recipeCol),
          phaserPure: !!o.phaserPure,
          loop: o.loop !== undefined ? !!o.loop : true,
          trigger: ["timer", "beat", "go"].includes(o.trigger) ? o.trigger : "timer",
          beats: [1, 2, 4, 8].includes(Number(o.beats)) ? Number(o.beats) : 2,
          curve: ["smooth", "linear", "snap"].includes(o.curve) ? o.curve : "smooth",
          mib: !!o.mib,
          snapAt: [0, 0.5, 1].includes(Number(o.snapAt)) ? Number(o.snapAt) : 0.5,
          timecodeSec: (o.timecodeSec !== null && o.timecodeSec !== "" && Number.isFinite(Number(o.timecodeSec))) ? Math.max(0, Number(o.timecodeSec)) : null,
          aiTag: ["", "intro", "build", "drop", "break", "mc"].includes(o.aiTag) ? o.aiTag : "",
          mask: {
            pos: mk.pos !== undefined ? !!mk.pos : true,
            col: mk.col !== undefined ? !!mk.col : true,
            dim: mk.dim !== undefined ? !!mk.dim : true,
            gobo: mk.gobo !== undefined ? !!mk.gobo : true,
            fx: mk.fx !== undefined ? !!mk.fx : true
          },
          dynamicFx: dynFx,
          steps
        };
      });
      return {
        id: (typeof bObj.id === "string" && bObj.id.trim()) ? bObj.id.trim().slice(0, 36) : ("bank_" + (bIdx + 1)),
        name: (typeof bObj.name === "string" && bObj.name.trim()) ? bObj.name.trim().slice(0, 32) : ("Bank " + (bIdx + 1)),
        buttons: btns
      };
    });
  } else {
    // Auto-migrate legacy v1-v4 state.cues into Bank 1 Tombol Cue Mandiri!
    const migratedBtns = cues.map((q, j) => ({
      id: "cb_mig_" + (j + 1),
      name: q.name,
      color: "amber",
      target: "all",
      pressMode: "toggle",
      priority: "ltp",
      offOnOverwrite: true,
      stomp: "",
      loop: false,
      trigger: "timer",
      beats: 2,
      curve: "smooth",
      mib: false,
      snapAt: 0.5,
      timecodeSec: null,
      aiTag: "",
      mask: { pos: true, col: true, dim: true, gobo: true, fx: false },
      dynamicFx: null,
      steps: [{ time: q.time, hold: q.hold ?? 0.8, state: q.state }]
    }));
    cueBanks = [{ id: "bank_main", name: "Bank 1 · Utama", buttons: migratedBtns }];
  }
  const activeCueBankId = cueBanks.some((b) => b.id === d.activeCueBankId) ? d.activeCueBankId : cueBanks[0].id;

  let customPages = [];
  if (Array.isArray(d.customPages) && d.customPages.length) {
    customPages = d.customPages.slice(0, 12).map((pg, pIdx) => {
      const pObj = (pg && typeof pg === "object") ? pg : {};
      const items = (Array.isArray(pObj.items) ? pObj.items : []).slice(0, 60)
        .filter((it) => it && typeof it === "object" && typeof it.pinKey === "string" && it.pinKey.trim())
        .map((it, k) => {
          const cleanPinKey = it.pinKey.trim().slice(0, 80);
          const isDiv = cleanPinKey === "divider" || cleanPinKey.startsWith("divider:");
          return {
            id: (typeof it.id === "string" && it.id.trim()) ? it.id.trim().slice(0, 36) : `pin_${pIdx}_${k}`,
            pinKey: cleanPinKey,
            label: isDiv
              ? ((typeof it.label === "string") ? it.label.trim().slice(0, 34) : "")
              : ((typeof it.label === "string" && it.label.trim()) ? it.label.trim().slice(0, 34) : "Tombol"),
            sub: (typeof it.sub === "string") ? it.sub.trim().slice(0, 34) : "",
            color: ["default", "amber", "cyan", "emerald", "rose", "violet", "blue", "pink"].includes(it.color) ? it.color : "default",
            size: ["1x1", "2x1", "2x2", "1x2", "4x1", "4x2"].includes(it.size) ? it.size : (it.span2 ? "4x1" : "2x1"),
            span2: !!it.span2,
            customLabel: !!it.customLabel,
            execMode: ["", "toggle", "flash", "swop", "temp"].includes(it.execMode) ? it.execMode : "",
            hotkeyCode: isDiv ? "" : ((typeof it.hotkeyCode === "string") ? it.hotkeyCode.trim().slice(0, 32) : ""),
            hotkeyLabel: isDiv ? "" : ((typeof it.hotkeyLabel === "string") ? it.hotkeyLabel.trim().slice(0, 12) : "")
          };
        });
      return {
        id: (typeof pObj.id === "string" && pObj.id.trim()) ? pObj.id.trim().slice(0, 36) : ("page_" + (pIdx + 1)),
        name: (typeof pObj.name === "string" && pObj.name.trim()) ? pObj.name.trim().slice(0, 32) : ("Halaman " + (pIdx + 1)),
        items
      };
    });
  } else {
    customPages = [{ id: "page_main", name: "Halaman 1 · Show", items: [] }];
  }
  const activeCustomPageId = customPages.some((p) => p.id === d.activeCustomPageId) ? d.activeCustomPageId : customPages[0].id;

  const rawMic = (d.micConfig && typeof d.micConfig === "object") ? d.micConfig : {};
  const micConfig = {
    action: ["chase", "cue", "snap", "color", "pump"].includes(rawMic.action) ? rawMic.action : "chase",
    sens: Math.round(safeNum(rawMic.sens, 15, 95, 65)),
    cooldownMs: Math.round(safeNum(rawMic.cooldownMs, 100, 600, 240)),
    divider: [1, 2, 4].includes(Number(rawMic.divider)) ? Number(rawMic.divider) : 1,
    bassIso: rawMic.bassIso !== undefined ? !!rawMic.bassIso : true,
    autoGain: rawMic.autoGain !== undefined ? !!rawMic.autoGain : true,
    autoBpm: !!rawMic.autoBpm,
    silentHold: rawMic.silentHold !== undefined ? !!rawMic.silentHold : true
  };

  const rawAi = (d.aiDirector && typeof d.aiDirector === "object") ? d.aiDirector : {};
  const rawAuth = (rawAi.auth && typeof rawAi.auth === "object") ? rawAi.auth : {};
  const rawTun = (rawAi.tuning && typeof rawAi.tuning === "object") ? rawAi.tuning : {};
  const defTun = makeDefaultAiTuning();
  const aiDirector = {
    profile: ["formal", "akustik", "koplo", "party"].includes(rawAi.profile) ? rawAi.profile : "koplo",
    auth: {
      motion: rawAuth.motion !== undefined ? !!rawAuth.motion : true,
      color: rawAuth.color !== undefined ? !!rawAuth.color : true,
      dim: rawAuth.dim !== undefined ? !!rawAuth.dim : true,
      gobo: rawAuth.gobo !== undefined ? !!rawAuth.gobo : true
    },
    autoFreeze: rawAi.autoFreeze !== undefined ? !!rawAi.autoFreeze : false,
    autoStandby: rawAi.autoStandby !== undefined ? !!rawAi.autoStandby : true,
    autoBpm: rawAi.autoBpm !== undefined ? !!rawAi.autoBpm : true,
    autoDropFlash: !!rawAi.autoDropFlash,
    bypassMc: !!rawAi.bypassMc,
    sens: Math.round(safeNum(rawAi.sens, 20, 95, 65)),
    audioGain: Number(safeNum(rawAi.audioGain, 0.3, 3.0, 1.0).toFixed(2)),
    eq16Gains: Array.isArray(rawAi.eq16Gains) && rawAi.eq16Gains.length === 16
      ? rawAi.eq16Gains.map((v) => Number(safeNum(v, -12, 12, 0).toFixed(1)))
      : makeDefaultEq16Gains(),
    noiseFloor: safeNum(rawAi.noiseFloor, 0.01, 0.35, 0.04),
    vocalBaseRatio: safeNum(rawAi.vocalBaseRatio, 0.8, 4.0, 1.45),
    deviceId: typeof rawAi.deviceId === "string" ? rawAi.deviceId.slice(0, 120) : "",
    hybridEnabled: !!rawAi.hybridEnabled,
    hybridTrigger: ["song", "periodic"].includes(rawAi.hybridTrigger) ? rawAi.hybridTrigger : "song",
    hybridApplyProfile: !!rawAi.hybridApplyProfile,
    tuning: {
      dropBassMin: Number(safeNum(rawTun.dropBassMin, 0.15, 0.65, defTun.dropBassMin).toFixed(2)),
      dropRatio: Number(safeNum(rawTun.dropRatio, 1.10, 1.80, defTun.dropRatio).toFixed(2)),
      calmRelease: Number(safeNum(rawTun.calmRelease, 0.60, 1.05, defTun.calmRelease).toFixed(2)),
      phaseLockSec: Math.round(safeNum(rawTun.phaseLockSec, 2, 12, defTun.phaseLockSec)),
      patternLockSec: Math.round(safeNum(rawTun.patternLockSec, 4, 16, defTun.patternLockSec)),
      standbySec: Math.round(safeNum(rawTun.standbySec, 3, 12, defTun.standbySec)),
      mcHoldSec: Number(safeNum(rawTun.mcHoldSec, 1.5, 6.0, defTun.mcHoldSec).toFixed(1)),
      speedScale: Number(safeNum(rawTun.speedScale, 0.5, 1.8, defTun.speedScale).toFixed(2)),
      sizeScale: Number(safeNum(rawTun.sizeScale, 0.5, 1.5, defTun.sizeScale).toFixed(2)),
      crossfadeMs: Math.round(safeNum(rawTun.crossfadeMs, 0, 1200, defTun.crossfadeMs)),
      slowBalladOverride: rawTun.slowBalladOverride !== undefined ? !!rawTun.slowBalladOverride : defTun.slowBalladOverride,
      fatigueAutoRest: rawTun.fatigueAutoRest !== undefined ? !!rawTun.fatigueAutoRest : defTun.fatigueAutoRest
    },
    rlScores: (rawAi.rlScores && typeof rawAi.rlScores === "object") ? rawAi.rlScores : {}
  };

  const rawAg = (d.aiGen && typeof d.aiGen === "object") ? d.aiGen : {};
  const aiGen = {
    engine: ["offline", "gemini", "openrouter", "termux"].includes(rawAg.engine) ? rawAg.engine : "offline",
    geminiModel: (typeof rawAg.geminiModel === "string" && /^[a-zA-Z0-9._:/-]{2,80}$/.test(rawAg.geminiModel.trim())) ? rawAg.geminiModel.trim() : "auto",
    openrouterModel: (typeof rawAg.openrouterModel === "string" && /^[a-zA-Z0-9._:/-]{2,110}$/.test(rawAg.openrouterModel.trim())) ? rawAg.openrouterModel.trim() : "auto",
    timeoutSec: [15, 30, 45, 60].includes(Number(rawAg.timeoutSec)) ? Number(rawAg.timeoutSec) : 30,
    modelFilter: ["all", "free", "vision", "audio"].includes(rawAg.modelFilter) ? rawAg.modelFilter : "all",
    termuxUrl: (typeof rawAg.termuxUrl === "string" && rawAg.termuxUrl.trim()) ? rawAg.termuxUrl.trim().slice(0, 140) : "http://127.0.0.1:8080/v1/chat/completions",
    termuxModel: (typeof rawAg.termuxModel === "string" && rawAg.termuxModel.trim()) ? rawAg.termuxModel.trim().slice(0, 60) : "local-model"
  };

  const rawAn = (d.artnet && typeof d.artnet === "object") ? d.artnet : {};
  const artnet = {
    enabled: false,
    ip: (typeof rawAn.ip === "string" && rawAn.ip.trim()) ? rawAn.ip.trim().slice(0, 45) : "192.168.4.1",
    port: Math.round(safeNum(rawAn.port, 1, 65535, 6454)),
    universe: Math.round(safeNum(rawAn.universe, 0, 15, 0)),
    hz: [25, 30, 35, 40].includes(Number(rawAn.hz)) ? Number(rawAn.hz) : 35,
    wakeLock: rawAn.wakeLock !== undefined ? !!rawAn.wakeLock : true,
    failsafeEnabled: rawAn.failsafeEnabled !== undefined ? !!rawAn.failsafeEnabled : true,
    failsafeTimeoutSec: safeNum(rawAn.failsafeTimeoutSec, 0.5, 60, 2.5),
    autoStart: !!rawAn.autoStart,
    failsafeMode: [0, 1, 2].includes(Number(rawAn.failsafeMode)) ? Number(rawAn.failsafeMode) : 1
  };

  const rawE32 = (d.esp32Cfg && typeof d.esp32Cfg === "object") ? d.esp32Cfg : {};
  const esp32Cfg = {
    txMode: [0, 1, 2, 3, 4].includes(Number(rawE32.txMode)) ? Number(rawE32.txMode) : 0,
    wifiChannel: [1, 6, 11].includes(Number(rawE32.wifiChannel)) ? Number(rawE32.wifiChannel) : 6,
    dmxTiming: Number(rawE32.dmxTiming) === 1 ? 1 : 0,
    wifiMode: Number(rawE32.wifiMode) === 1 ? 1 : 0,
    apHidden: !!rawE32.apHidden,
    apSsid: (typeof rawE32.apSsid === "string" && rawE32.apSsid.trim()) ? rawE32.apSsid.trim().slice(0, 32) : "Zaskia lighting",
    apPass: (typeof rawE32.apPass === "string" && rawE32.apPass.length >= 8) ? rawE32.apPass.slice(0, 32) : "zaskialighting",
    staSsid: (typeof rawE32.staSsid === "string") ? rawE32.staSsid.trim().slice(0, 32) : "",
    staPass: (typeof rawE32.staPass === "string") ? rawE32.staPass.slice(0, 32) : ""
  };

  const customGroups = (Array.isArray(d.customGroups) ? d.customGroups : []).slice(0, 24)
    .filter((g) => g && typeof g === "object" && typeof g.name === "string" && Array.isArray(g.indices))
    .map((g, gIdx) => ({
      id: (typeof g.id === "string" && g.id.trim()) ? g.id.trim().slice(0, 36) : ("grp_" + (gIdx + 1)),
      name: g.name.trim().slice(0, 24) || ("Grup " + (gIdx + 1)),
      indices: Array.from(new Set(g.indices.map((n) => Math.round(Number(n))).filter((n) => Number.isInteger(n) && n >= 0 && n < fx.length)))
    }))
    .filter((g) => g.indices.length > 0);

  const rawMib = (d.mibCfg && typeof d.mibCfg === "object") ? d.mibCfg : {};
  const mibCfg = {
    enabled: !!rawMib.enabled,
    scope: ["all", "marked"].includes(rawMib.scope) ? rawMib.scope : "all",
    mode: ["in_park", "in_only", "autodark"].includes(rawMib.mode) ? rawMib.mode : "in_park",
    timeMode: ["auto", "fixed"].includes(rawMib.timeMode) ? rawMib.timeMode : "auto",
    fixedSec: Number(safeNum(rawMib.fixedSec, 0.4, 3.0, 1.2).toFixed(1)),
    shutterPadMs: Math.round(safeNum(rawMib.shutterPadMs, 100, 350, 180)),
    includeOptics: rawMib.includeOptics !== undefined ? !!rawMib.includeOptics : true
  };

  return {
    stage,
    stagePresets,
    fx,
    cues,
    cueBanks,
    activeCueBankId,
    customPages,
    activeCustomPageId,
    customBarFolded: !!d.customBarFolded,
    customGroups,
    micConfig,
    aiDirector,
    aiGen,
    profileBank,
    profiles,
    customPresets,
    patterns,
    pp,
    ppPar,
    ppStrobe,
    fxMaster,
    chase,
    phaser: typeof sanitizePhaserObj === "function" ? sanitizePhaserObj(d.phaser, customGroups) : (d.phaser || null),
    customPhasers: Array.isArray(d.customPhasers)
      ? d.customPhasers.slice(0, 32).map((p) => (typeof sanitizePhaserObj === "function" ? sanitizePhaserObj(p, customGroups) : p))
      : [],
    matricks,
    colorRecipes,
    layout2d,
    palettes,
    ptLimit,
    autoShow,
    artnet,
    esp32Cfg,
    maxCh,
    bpm: Math.round(safeNum(d.bpm, 40, 240, 120)),
    bpmSync: !!d.bpmSync,
    simMotor: d.simMotor !== undefined ? !!d.simMotor : true,
    haze: Math.round(safeNum(d.haze, 0, 100, 55)),
    mirrorPan: !!d.mirrorPan,
    aimY: safeNum(d.aimY, 0, 4, 1.6),
    tapAimY: safeNum(d.tapAimY, 0, 4, 0),
    transFadeSec: [0, 0.8, 1.8].includes(Number(d.transFadeSec)) ? Number(d.transFadeSec) : 0,
    buskFadeSec: [0, 0.5, 1.5, 3].includes(Number(d.buskFadeSec)) ? Number(d.buskFadeSec) : 0,
    customLooks: (() => {
      const out = {};
      const src = (d.customLooks && typeof d.customLooks === "object") ? d.customLooks : {};
      ["mc", "foto", "slow", "mid", "hype", "park"].forEach((lk) => {
        const rec = src[lk];
        if (rec && typeof rec === "object" && Array.isArray(rec.state) && rec.state.length) {
          out[lk] = { state: sanitizeStepStateArr(rec.state) };
        }
      });
      return out;
    })(),
    autoBuskFilter: (() => {
      const f = (d.autoBuskFilter && typeof d.autoBuskFilter === "object") ? d.autoBuskFilter : {};
      return {
        pat: f.pat !== undefined ? !!f.pat : true,
        col: f.col !== undefined ? !!f.col : true,
        opt: f.opt !== undefined ? !!f.opt : true,
        chase: f.chase !== undefined ? !!f.chase : true
      };
    })(),
    rigTemplates: (Array.isArray(d.rigTemplates) ? d.rigTemplates : []).slice(0, 24)
      .filter((t) => t && typeof t === "object" && Array.isArray(t.fx) && t.fx.length > 0)
      .map((t, tIdx) => ({
        id: (typeof t.id === "string" && t.id.trim()) ? t.id.trim().slice(0, 40) : ("rtpl_" + (tIdx + 1)),
        name: (typeof t.name === "string" && t.name.trim()) ? t.name.trim().slice(0, 32) : ("Rig " + (tIdx + 1)),
        savedAt: typeof t.savedAt === "string" ? t.savedAt.slice(0, 30) : "",
        maxCh: [256, 512, 1024, 2048].includes(Number(t.maxCh)) ? Number(t.maxCh) : maxCh,
        ptLimit: (t.ptLimit && typeof t.ptLimit === "object") ? sanitizePtLimitObj(t.ptLimit) : null,
        fx: t.fx.slice(0, MAX_FIXTURES).map((fItem, fi) => sanitizeFixture(fItem, fi, Math.max(maxCh, Number(t.maxCh) || 256), stage))
      })),
    customKbd: (d.customKbd && typeof d.customKbd === "object") ? {
      enabled: d.customKbd.enabled !== undefined ? !!d.customKbd.enabled : true,
      wakeKeyCode: typeof d.customKbd.wakeKeyCode === "string" ? d.customKbd.wakeKeyCode.trim().slice(0, 32) : "",
      wakeKeyLabel: typeof d.customKbd.wakeKeyLabel === "string" ? d.customKbd.wakeKeyLabel.trim().slice(0, 12) : "",
      idleWarnSec: safeNum(d.customKbd.idleWarnSec, 30, 900, 180)
    } : { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 },
    mibCfg
  };
}

function loadLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const clean = sanitizeProjectData(parsed);
    if (clean) state = clean;
  } catch (err) {}
}

let persistTimer = null;
let persistPending = false;
let isFactoryResetting = false;
function flushPersistNow() {
  if (isFactoryResetting) {
    clearTimeout(persistTimer);
    persistTimer = null;
    persistPending = false;
    return;
  }
  if (!persistPending && !persistTimer) return;
  clearTimeout(persistTimer);
  persistTimer = null;
  persistPending = false;
  try {
    const useSafeBaseFx = !!(
      typeof faderBlind !== "undefined" && faderBlind &&
      typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) &&
      blindBaseFx.length === state.fx.length
    );
    const payload = Object.assign({
      app: "previs3d",
      brand: "Zaskia3D by Ipnu",
      v: 7
    }, state);
    if (useSafeBaseFx) {
      payload.fx = blindBaseFx;
      if (typeof blindBaseRecipes !== "undefined" && blindBaseRecipes) payload.colorRecipes = blindBaseRecipes;
      if (typeof blindBasePhaser !== "undefined" && blindBasePhaser) payload.phaser = blindBasePhaser;
      if (typeof blindBaseCustomPhasers !== "undefined" && Array.isArray(blindBaseCustomPhasers)) payload.customPhasers = blindBaseCustomPhasers;
      if (typeof blindBaseLayoutOrder !== "undefined" && Array.isArray(blindBaseLayoutOrder)) {
        payload.layout2d = Object.assign({}, state.layout2d || makeDefaultLayout2d(), {
          order: blindBaseLayoutOrder,
          manualPos: (typeof blindBaseLayoutManualPos !== "undefined" && blindBaseLayoutManualPos) ? blindBaseLayoutManualPos : {}
        });
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {}
}
function persist(immediate = false) {
  if (isFactoryResetting) return;
  if (immediate) {
    persistPending = true;
    flushPersistNow();
  } else {
    persistPending = true;
    clearTimeout(persistTimer);
    persistTimer = setTimeout(flushPersistNow, 450);
  }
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
