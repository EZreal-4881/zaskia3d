"use strict";
/* ============================================================================
   Zaskia3D — 01a-state-profiles.js: Constants, Fixture Profiles, Built-in Preset Library, Color/Optics/Pan-Tilt & Safe Utilities
   ============================================================================ */
/* ============================================================================
   1. CONSTANTS, FIXTURE PROFILES, BUILT-IN PRESET LIBRARY & SAFE UTILITIES
   ============================================================================ */
const STORAGE_KEY = "previs3d";
const THEME_KEY = "previs3d_theme";
const ACCENT_KEY = "zaskia3d_accent";
const STAGE3D_DAYLIGHT_KEY = "zaskia3d_stage3d_daylight";
const QUICK_DOCK_KEY = "zaskia3d_quick_dock_v1";
const MAX_FIXTURES = 128; // Batas absolut (2048 Ch / blok 16CH); kapasitas aktif dihitung dinamis per state.maxCh

function getBlockSizeForFootprint(fp) {
  return Math.max(16, Math.ceil(Math.max(1, Number(fp) || 16) / 16) * 16);
}

function getFixtureBlockSize(f) {
  const fp = (typeof getFixtureFootprint === "function") ? getFixtureFootprint(f) : 16;
  // Compact pixel cell (3CH RGB / 4CH RGBW) dipacking rapat per sel tanpa inflasi 16CH/blok
  if (fp > 0 && fp <= 4) return fp;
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
  },
  {
    id: "builtin_pixel_rgb3",
    name: "Pixel LED Cell 3CH (RGB)",
    type: "par",
    builtin: true,
    footprint: 3,
    defaultAngle: 60.0,
    followLookAi: true,
    shutter: { open: 0, closed: 0, slow: 10, fast: 255, invert: false, rawMode: false, softStrobe: false },
    offs: { dim: 0, r: 1, g: 2, b: 3, w: 0, strobe: 0, macro: 0, speed: 0 },
    locate: makeDefaultLocateForType("par")
  },
  {
    id: "builtin_pixel_rgbw4",
    name: "Pixel LED Cell 4CH (RGBW)",
    type: "par",
    builtin: true,
    footprint: 4,
    defaultAngle: 60.0,
    followLookAi: true,
    shutter: { open: 0, closed: 0, slow: 10, fast: 255, invert: false, rawMode: false, softStrobe: false },
    offs: { dim: 0, r: 1, g: 2, b: 3, w: 4, strobe: 0, macro: 0, speed: 0 },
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
  // Pastikan seluruh profil bawaan (termasuk Pixel Cell 3CH/4CH baru) selalu tersedia tanpa menimpa profil kustom
  BUILTIN_PRESETS.forEach((bp) => {
    if (bp && bp.id && !state.profileBank.some((p) => p && p.id === bp.id)) {
      state.profileBank.push(cloneProfileObj(bp));
    }
  });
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

/* ============================================================================
   FIXTURE LIMITS — GLOBAL, PER-GROUP & PER-FIXTURE O(1) TYPED-ARRAY LUT (v15.0)
   Zero-allocation di loop 60fps: hanya di-rebuild saat konfigurasi/rig berubah!
   ============================================================================ */
const _LIM_MAX = MAX_FIXTURES;
const _limPanMinLut  = new Float32Array(_LIM_MAX);
const _limPanMaxLut  = new Float32Array(_LIM_MAX);
const _limTiltMinLut = new Float32Array(_LIM_MAX);
const _limTiltMaxLut = new Float32Array(_LIM_MAX);
const _limDimMinLut  = new Float32Array(_LIM_MAX);
const _limDimMaxLut  = new Float32Array(_LIM_MAX);
const _limPtEnLut    = new Uint8Array(_LIM_MAX);
const _limDimEnLut   = new Uint8Array(_LIM_MAX);
let _limLutDirty = true;
let _limLutFxLen = -1;
let _limLutAnyPt = false;
let _limLutAnyDim = false;
const _ptLimRetScratch = { pan: 127.5, tilt: 127.5 };
const _limPtBoundsScratch = { enabled: false, panMin: 0, panMax: 255, tiltMin: 0, tiltMax: 255 };

function markFixtureLimitsLutDirty() {
  _limLutDirty = true;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
}

function _sanitizeSingleLimitEntry(raw, fallback = null) {
  const src = (raw && typeof raw === "object") ? raw : {};
  const fb = (fallback && typeof fallback === "object") ? fallback : {};
  let pMin = Math.round(safeNum(src.panMin, 0, 245, fb.panMin ?? 20));
  let pMax = Math.round(safeNum(src.panMax, 10, 255, fb.panMax ?? 235));
  if (pMax < pMin + 10) {
    if (pMin <= 245) pMax = pMin + 10;
    else { pMax = 255; pMin = 245; }
  }
  let tMin = Math.round(safeNum(src.tiltMin, 0, 245, fb.tiltMin ?? 25));
  let tMax = Math.round(safeNum(src.tiltMax, 10, 255, fb.tiltMax ?? 220));
  if (tMax < tMin + 10) {
    if (tMin <= 245) tMax = tMin + 10;
    else { tMax = 255; tMin = 245; }
  }
  let dMin = Math.round(safeNum(src.dimMin, 0, 100, fb.dimMin ?? 0));
  let dMax = Math.round(safeNum(src.dimMax, 0, 100, fb.dimMax ?? 100));
  if (dMax < dMin) dMax = dMin;
  return {
    enabled: !!src.enabled,
    panMin: pMin,
    panMax: pMax,
    tiltMin: tMin,
    tiltMax: tMax,
    dimMin: dMin,
    dimMax: dMax
  };
}

function _ensureFixtureLimitsLut() {
  const fxList = (typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx : null;
  const n = fxList ? Math.min(fxList.length, _LIM_MAX) : 0;
  if (!_limLutDirty && _limLutFxLen === n) return;
  _limLutDirty = false;
  _limLutFxLen = n;
  _limLutAnyPt = false;
  _limLutAnyDim = false;

  const lim = (typeof state !== "undefined" && state && state.ptLimit && typeof state.ptLimit === "object") ? state.ptLimit : null;
  const gOn = !!(lim && lim.enabled);
  const gPMin = gOn ? Math.min(lim.panMin ?? 0, lim.panMax ?? 255) : 0;
  const gPMax = gOn ? Math.max(lim.panMin ?? 0, lim.panMax ?? 255) : 255;
  const gTMin = gOn ? Math.min(lim.tiltMin ?? 0, lim.tiltMax ?? 255) : 0;
  const gTMax = gOn ? Math.max(lim.tiltMin ?? 0, lim.tiltMax ?? 255) : 255;
  const gDMinPct = gOn ? clamp(Number(lim.dimMin ?? 0), 0, 100) : 0;
  const gDMaxPct = gOn ? clamp(Number(lim.dimMax ?? 100), gDMinPct, 100) : 100;
  const gHasDim = gOn && (gDMinPct > 0 || gDMaxPct < 100);

  const byGrp = (lim && lim.byGroup && typeof lim.byGroup === "object") ? lim.byGroup : null;
  const byFx  = (lim && lim.byFixture && typeof lim.byFixture === "object") ? lim.byFixture : null;
  const grps  = (typeof state !== "undefined" && state && Array.isArray(state.customGroups)) ? state.customGroups : null;

  for (let i = 0; i < n; i++) {
    const f = fxList[i];
    let ptEn = gOn ? 1 : 0;
    let pMin = gPMin, pMax = gPMax, tMin = gTMin, tMax = gTMax;
    let dimEn = gHasDim ? 1 : 0;
    let dMinPct = gDMinPct, dMaxPct = gDMaxPct;

    // Scope 2: Tipe Grup (beam / par / strobe) overrides Global
    if (byGrp && f && f.type) {
      const te = byGrp[f.type];
      if (te && te.enabled) {
        ptEn = 1;
        pMin = Math.min(te.panMin ?? 0, te.panMax ?? 255);
        pMax = Math.max(te.panMin ?? 0, te.panMax ?? 255);
        tMin = Math.min(te.tiltMin ?? 0, te.tiltMax ?? 255);
        tMax = Math.max(te.tiltMin ?? 0, te.tiltMax ?? 255);
        dMinPct = clamp(Number(te.dimMin ?? 0), 0, 100);
        dMaxPct = clamp(Number(te.dimMax ?? 100), dMinPct, 100);
        dimEn = (dMinPct > 0 || dMaxPct < 100) ? 1 : 0;
      }
    }

    // Scope 3: Custom Groups (jika >1 grup aktif mengenai fixture sama -> irisan terketat yang aman)
    if (byGrp && grps && grps.length) {
      let cHit = false;
      let cPMin = 0, cPMax = 255, cTMin = 0, cTMax = 255, cDMin = 0, cDMax = 100;
      for (let g = 0; g < grps.length; g++) {
        const grp = grps[g];
        if (!grp || !grp.id || !Array.isArray(grp.indices)) continue;
        const ge = byGrp["grp:" + grp.id];
        if (!ge || !ge.enabled) continue;
        if (grp.indices.indexOf(i) < 0) continue;
        const gp0 = Math.min(ge.panMin ?? 0, ge.panMax ?? 255);
        const gp1 = Math.max(ge.panMin ?? 0, ge.panMax ?? 255);
        const gt0 = Math.min(ge.tiltMin ?? 0, ge.tiltMax ?? 255);
        const gt1 = Math.max(ge.tiltMin ?? 0, ge.tiltMax ?? 255);
        const gd0 = clamp(Number(ge.dimMin ?? 0), 0, 100);
        const gd1 = clamp(Number(ge.dimMax ?? 100), gd0, 100);
        if (!cHit) {
          cHit = true;
          cPMin = gp0; cPMax = gp1; cTMin = gt0; cTMax = gt1; cDMin = gd0; cDMax = gd1;
        } else {
          if (gp0 > cPMin) cPMin = gp0;
          if (gp1 < cPMax) cPMax = gp1;
          if (gt0 > cTMin) cTMin = gt0;
          if (gt1 < cTMax) cTMax = gt1;
          if (gd0 > cDMin) cDMin = gd0;
          if (gd1 < cDMax) cDMax = gd1;
        }
      }
      if (cHit) {
        if (cPMax < cPMin) { const m = (cPMin + cPMax) * 0.5; cPMin = m; cPMax = m; }
        if (cTMax < cTMin) { const m = (cTMin + cTMax) * 0.5; cTMin = m; cTMax = m; }
        if (cDMax < cDMin) cDMax = cDMin;
        ptEn = 1; pMin = cPMin; pMax = cPMax; tMin = cTMin; tMax = cTMax;
        dMinPct = cDMin; dMaxPct = cDMax;
        dimEn = (dMinPct > 0 || dMaxPct < 100) ? 1 : 0;
      }
    }

    // Scope 4: Per-Fixture overrides Group & Global
    if (byFx) {
      const fe = byFx[String(i)];
      if (fe && fe.enabled) {
        ptEn = 1;
        pMin = Math.min(fe.panMin ?? 0, fe.panMax ?? 255);
        pMax = Math.max(fe.panMin ?? 0, fe.panMax ?? 255);
        tMin = Math.min(fe.tiltMin ?? 0, fe.tiltMax ?? 255);
        tMax = Math.max(fe.tiltMin ?? 0, fe.tiltMax ?? 255);
        dMinPct = clamp(Number(fe.dimMin ?? 0), 0, 100);
        dMaxPct = clamp(Number(fe.dimMax ?? 100), dMinPct, 100);
        dimEn = (dMinPct > 0 || dMaxPct < 100) ? 1 : 0;
      }
    }

    _limPtEnLut[i]    = ptEn;
    _limPanMinLut[i]  = pMin;
    _limPanMaxLut[i]  = pMax;
    _limTiltMinLut[i] = tMin;
    _limTiltMaxLut[i] = tMax;
    _limDimEnLut[i]   = dimEn;
    _limDimMinLut[i]  = (dMinPct / 100) * 255;
    _limDimMaxLut[i]  = (dMaxPct / 100) * 255;
    if (ptEn) _limLutAnyPt = true;
    if (dimEn) _limLutAnyDim = true;
  }
}

function getFixturePanTiltBounds(f, fxIdx = -1, out = _limPtBoundsScratch) {
  _ensureFixtureLimitsLut();
  out.enabled = false;
  out.panMin = 0; out.panMax = 255; out.tiltMin = 0; out.tiltMax = 255;
  if (!f || f.type !== "beam" || !_limLutAnyPt) return out;
  let idx = fxIdx;
  if (idx < 0 && typeof state !== "undefined" && state && Array.isArray(state.fx)) {
    idx = state.fx.indexOf(f);
  }
  if (idx >= 0 && idx < _limLutFxLen && _limPtEnLut[idx]) {
    out.enabled = true;
    out.panMin  = _limPanMinLut[idx];
    out.panMax  = _limPanMaxLut[idx];
    out.tiltMin = _limTiltMinLut[idx];
    out.tiltMax = _limTiltMaxLut[idx];
  } else if (typeof state !== "undefined" && state && state.ptLimit && state.ptLimit.enabled) {
    out.enabled = true;
    out.panMin  = Math.min(state.ptLimit.panMin, state.ptLimit.panMax);
    out.panMax  = Math.max(state.ptLimit.panMin, state.ptLimit.panMax);
    out.tiltMin = Math.min(state.ptLimit.tiltMin, state.ptLimit.tiltMax);
    out.tiltMax = Math.max(state.ptLimit.tiltMin, state.ptLimit.tiltMax);
  }
  return out;
}

function hasFixtureDimLimit(i) {
  _ensureFixtureLimitsLut();
  return !!(_limLutAnyDim && i >= 0 && i < _limLutFxLen && _limDimEnLut[i]);
}

function getFixtureDimLimitMinDmx(i) {
  _ensureFixtureLimitsLut();
  return (_limLutAnyDim && i >= 0 && i < _limLutFxLen && _limDimEnLut[i]) ? _limDimMinLut[i] : 0;
}

function getFixtureDimLimitMaxDmx(i) {
  _ensureFixtureLimitsLut();
  return (_limLutAnyDim && i >= 0 && i < _limLutFxLen && _limDimEnLut[i]) ? _limDimMaxLut[i] : 255;
}

/**
 * Terapkan Pan/Tilt Limiter (Global / Per-Grup / Per-Fixture) khusus Beam saat mode Live (Zero-Allocation!)
 */
function applyPanTiltLimiter(f, panVal, tiltVal, fxIdx = -1) {
  _ensureFixtureLimitsLut();
  if (!f || f.type !== "beam" || !_limLutAnyPt) {
    _ptLimRetScratch.pan = clamp(panVal, 0, 255);
    _ptLimRetScratch.tilt = clamp(tiltVal, 0, 255);
    return _ptLimRetScratch;
  }
  let idx = fxIdx;
  if (idx < 0 && typeof state !== "undefined" && state && Array.isArray(state.fx)) {
    idx = state.fx.indexOf(f);
  }
  if (idx >= 0 && idx < _limLutFxLen && _limPtEnLut[idx]) {
    _ptLimRetScratch.pan = clamp(panVal, _limPanMinLut[idx], _limPanMaxLut[idx]);
    _ptLimRetScratch.tilt = clamp(tiltVal, _limTiltMinLut[idx], _limTiltMaxLut[idx]);
    return _ptLimRetScratch;
  }
  if (typeof state !== "undefined" && state && state.ptLimit && state.ptLimit.enabled) {
    const lim = state.ptLimit;
    _ptLimRetScratch.pan = clamp(panVal, Math.min(lim.panMin, lim.panMax), Math.max(lim.panMin, lim.panMax));
    _ptLimRetScratch.tilt = clamp(tiltVal, Math.min(lim.tiltMin, lim.tiltMax), Math.max(lim.tiltMin, lim.tiltMax));
    return _ptLimRetScratch;
  }
  _ptLimRetScratch.pan = clamp(panVal, 0, 255);
  _ptLimRetScratch.tilt = clamp(tiltVal, 0, 255);
  return _ptLimRetScratch;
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

function sanitizePtLimitObj(rawLim, validCustomGroups = null, maxFxCount = MAX_FIXTURES) {
  const base = _sanitizeSingleLimitEntry(rawLim);
  const src = (rawLim && typeof rawLim === "object") ? rawLim : {};
  const byGroup = {};
  const rawByGrp = (src.byGroup && typeof src.byGroup === "object") ? src.byGroup : null;
  if (rawByGrp) {
    const validGrpSet = Array.isArray(validCustomGroups)
      ? new Set(validCustomGroups.map((g) => g && g.id).filter(Boolean))
      : null;
    Object.keys(rawByGrp).forEach((k) => {
      const isBuiltin = k === "beam" || k === "par" || k === "strobe";
      const isCustom = typeof k === "string" && k.startsWith("grp:") && k.length > 4 && (!validGrpSet || validGrpSet.has(k.slice(4)));
      if (!isBuiltin && !isCustom) return;
      const ent = rawByGrp[k];
      if (!ent || typeof ent !== "object") return;
      byGroup[k] = _sanitizeSingleLimitEntry(ent, base);
    });
  }
  const byFixture = {};
  const rawByFx = (src.byFixture && typeof src.byFixture === "object") ? src.byFixture : null;
  if (rawByFx) {
    const limN = clamp(Math.round(Number(maxFxCount) || MAX_FIXTURES), 1, MAX_FIXTURES);
    Object.keys(rawByFx).forEach((k) => {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || idx >= limN) return;
      const ent = rawByFx[k];
      if (!ent || typeof ent !== "object") return;
      byFixture[String(idx)] = _sanitizeSingleLimitEntry(ent, base);
    });
  }
  return {
    enabled: base.enabled,
    panMin: base.panMin,
    panMax: base.panMax,
    tiltMin: base.tiltMin,
    tiltMax: base.tiltMax,
    dimMin: base.dimMin,
    dimMax: base.dimMax,
    byGroup,
    byFixture
  };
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
