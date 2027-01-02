"use strict";
/* ============================================================================
   Zaskia3D — 01d-state-sanitizer.js: Legacy/v13 Project Data Sanitizer, Fixture/Profile Migration & LocalStorage Persistence
   ============================================================================ */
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
    beats: normalizeBeatFraction(rawPp.beats, 4),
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
    beats: normalizeBeatFraction(rawPpPar.beats, 4),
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
    beats: normalizeBeatFraction(rawPpStr.beats, 2),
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
    sizeMul: Math.round(safeNum(rawFxM.sizeMul, 0, 150, 100)),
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
      beats: normalizeBeatFraction(raw.beats, defCh.beats)
    };
  };
  const chase = sanitizeChaseObj(d.chase);

  const rawMt = (d.matricks && typeof d.matricks === "object") ? d.matricks : {};
  const mtWings = cleanWings(rawMt.wings, !!rawMt.mirror);
  const matricks = {
    timingMode: rawMt.timingMode === "overlap" ? "overlap" : "delay",
    delaySweepSec: Number(safeNum(rawMt.delaySweepSec, 0, 4, 0).toFixed(2)),
    overlapPct: Math.round(safeNum(rawMt.overlapPct, 0, 100, 100)),
    paletteTiming: rawMt.paletteTiming !== undefined ? !!rawMt.paletteTiming : true,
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
        beats: normalizeBeatFraction(p.beats, fk === "strobe" ? 2 : 4),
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

  const customGroups = (Array.isArray(d.customGroups) ? d.customGroups : []).slice(0, 24)
    .filter((g) => g && typeof g === "object" && typeof g.name === "string" && Array.isArray(g.indices))
    .map((g, gIdx) => ({
      id: (typeof g.id === "string" && g.id.trim()) ? g.id.trim().slice(0, 36) : ("grp_" + (gIdx + 1)),
      name: g.name.trim().slice(0, 24) || ("Grup " + (gIdx + 1)),
      indices: Array.from(new Set(g.indices.map((n) => Math.round(Number(n))).filter((n) => Number.isInteger(n) && n >= 0 && n < fx.length)))
    }))
    .filter((g) => g.indices.length > 0);

  const ptLimit = sanitizePtLimitObj(d.ptLimit || d.fixtureLimits, customGroups, fx.length);

  const validColors = ["amber", "cyan", "emerald", "rose", "violet", "slate"];
  let cueBanks = [];
  if (Array.isArray(d.cueBanks) && d.cueBanks.length) {
    cueBanks = d.cueBanks.slice(0, 16).map((bk, bIdx) => {
      const bObj = (bk && typeof bk === "object") ? bk : {};
      const btns = (Array.isArray(bObj.buttons) ? bObj.buttons : []).slice(0, 64).map((btn, j) => {
        const o = (btn && typeof btn === "object") ? btn : {};
        const stepsRaw = Array.isArray(o.steps) && o.steps.length ? o.steps : [{ time: 1.2, hold: 0.3, state: [] }];
        const steps = stepsRaw.slice(0, 48).map((st) => {
          const rawAuto = (st && Array.isArray(st.autoloads)) ? st.autoloads : [];
          const autoloads = rawAuto.slice(0, 8)
            .filter((al) => al && typeof al === "object" && typeof al.btnId === "string" && al.btnId.trim())
            .map((al) => ({
              btnId: al.btnId.trim().slice(0, 40),
              action: al.action === "off" ? "off" : "on"
            }));
          return {
            time: safeNum(st && st.time, 0, 60, 1.2),
            hold: safeNum(st && st.hold, 0, 30, 0.3),
            recipeCol: normalizeStepRecipeColSlot(st && st.recipeCol),
            autoloads,
            state: sanitizeStepStateArr(st && st.state)
          };
        });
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
              beats: normalizeBeatFraction(dPp.beats, 4),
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
              beats: normalizeBeatFraction(o.dynamicFx.ppPar.beats, 4),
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
              beats: normalizeBeatFraction(o.dynamicFx.ppStrobe.beats, 2),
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
            phaser: (() => {
              if (!o.dynamicFx.phaser || typeof o.dynamicFx.phaser !== "object") return null;
              const sp = typeof sanitizePhaserObj === "function" ? sanitizePhaserObj(o.dynamicFx.phaser, customGroups) : Object.assign({}, o.dynamicFx.phaser);
              if (sp && sp.target === "selected") sp.target = "all";
              return sp;
            })(),
            pixelMapActive: !!(o.dynamicFx.pixelMapActive && o.dynamicFx.pixelMap && typeof o.dynamicFx.pixelMap === "object"),
            pixelMap: (o.dynamicFx.pixelMap && typeof o.dynamicFx.pixelMap === "object")
              ? (typeof sanitizePixelMapObj === "function" ? sanitizePixelMapObj(o.dynamicFx.pixelMap, customGroups) : Object.assign({}, o.dynamicFx.pixelMap))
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
          releaseMaskBits: normalizeReleaseMaskBits(o.releaseMaskBits),
          haloColor: normalizeHaloColor(o.haloColor),
          iconKey: normalizeStageIconKey(o.iconKey),
          recipeCol: normalizeRecipeColSlot(o.recipeCol),
          phaserPure: !!o.phaserPure,
          pixelMapPure: !!o.pixelMapPure,
          loop: o.loop !== undefined ? !!o.loop : true,
          playDir: typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(o.playDir) : "fwd",
          loopCount: Math.round(safeNum(o.loopCount, 0, 16, 0)),
          jumpToCueId: (typeof o.jumpToCueId === "string" && o.jumpToCueId.trim()) ? o.jumpToCueId.trim().slice(0, 40) : "",
          trigger: ["timer", "beat", "go"].includes(o.trigger) ? o.trigger : "timer",
          beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(o.beats, 2) : safeNum(o.beats, 0.25, 32, 2),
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
      releaseMaskBits: ATTR_BIT_ALL,
      haloColor: "",
      iconKey: "",
      loop: false,
      playDir: "fwd",
      loopCount: 0,
      jumpToCueId: "",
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

  // Fase 4 v14.0: Bersihkan orphan & self-reference pada step.autoloads setelah semua cueBanks valid
  const validCueBtnIdSet = new Set();
  cueBanks.forEach((bk) => {
    (bk.buttons || []).forEach((b) => { if (b && b.id) validCueBtnIdSet.add(b.id); });
  });
  cueBanks.forEach((bk) => {
    (bk.buttons || []).forEach((b) => {
      if (b.jumpToCueId && (b.jumpToCueId === b.id || !validCueBtnIdSet.has(b.jumpToCueId))) {
        b.jumpToCueId = "";
      }
      (b.steps || []).forEach((st) => {
        if (!Array.isArray(st.autoloads) || !st.autoloads.length) {
          st.autoloads = [];
          return;
        }
        const seen = new Set();
        st.autoloads = st.autoloads.filter((al) => {
          if (!al || !al.btnId || al.btnId === b.id || !validCueBtnIdSet.has(al.btnId)) return false;
          if (seen.has(al.btnId)) return false;
          seen.add(al.btnId);
          return true;
        });
      });
    });
  });

  let customPages = [];
  if (Array.isArray(d.customPages) && d.customPages.length) {
    customPages = d.customPages.slice(0, 12).map((pg, pIdx) => {
      const pObj = (pg && typeof pg === "object") ? pg : {};
      const items = (Array.isArray(pObj.items) ? pObj.items : []).slice(0, 60)
        .filter((it) => it && typeof it === "object" && typeof it.pinKey === "string" && it.pinKey.trim())
        .map((it, k) => {
          const cleanPinKey = it.pinKey.trim().slice(0, 80);
          const isDiv = cleanPinKey === "divider" || cleanPinKey.startsWith("divider:");
          const isWidget = cleanPinKey === "widget:fader" || cleanPinKey === "widget:xy" || cleanPinKey === "widget:color";
          let cleanWidget = null;
          if (isWidget) {
            const rawW = (it.widget && typeof it.widget === "object") ? it.widget : {};
            const wKind = cleanPinKey === "widget:xy" ? "xy" : (cleanPinKey === "widget:color" ? "color" : "fader");
            let wTarget = typeof rawW.target === "string" ? rawW.target.trim().slice(0, 64) : "";
            if (wKind === "fader") {
              const validFixed = ["master_dim", "fx_size", "master_speed", "scene_xfade"].includes(wTarget);
              const validPref = /^(gm_(dim|hue|sat|strobe):(beam|par|strobe|grp:[a-zA-Z0-9_-]{1,36})|cue_(temp|speed|size|phase):[a-zA-Z0-9_-]{1,40})$/.test(wTarget);
              if (!validFixed && !validPref) wTarget = "master_dim";
            } else if (wKind === "xy") {
              if (wTarget !== "sel" && wTarget !== "beam" && !/^grp:[a-zA-Z0-9_-]{1,36}$/.test(wTarget)) wTarget = "sel";
            } else {
              if (!["live_color", "recipe_a", "recipe_b", "sel_rgbw"].includes(wTarget) && !/^gm_color:(beam|par|strobe|grp:[a-zA-Z0-9_-]{1,36})$/.test(wTarget)) {
                wTarget = "live_color";
              }
            }
            cleanWidget = {
              kind: wKind,
              target: wTarget,
              orient: rawW.orient === "v" ? "v" : "h"
            };
          }
          const defSize = isWidget
            ? (cleanWidget.kind === "fader" ? (cleanWidget.orient === "v" ? "1x2" : "4x1") : "2x2")
            : (it.span2 ? "4x1" : "2x1");
          return {
            id: (typeof it.id === "string" && it.id.trim()) ? it.id.trim().slice(0, 36) : `pin_${pIdx}_${k}`,
            pinKey: cleanPinKey,
            label: isDiv
              ? ((typeof it.label === "string") ? it.label.trim().slice(0, 34) : "")
              : ((typeof it.label === "string" && it.label.trim()) ? it.label.trim().slice(0, 34) : (isWidget ? "Widget" : "Tombol")),
            sub: (typeof it.sub === "string") ? it.sub.trim().slice(0, 34) : "",
            color: ["default", "amber", "cyan", "emerald", "rose", "violet", "blue", "pink", "gold", "white"].includes(it.color) ? it.color : "default",
            haloColor: normalizeHaloColor(it.haloColor),
            iconKey: isDiv ? "" : normalizeStageIconKey(it.iconKey),
            size: ["1x1", "2x1", "2x2", "1x2", "4x1", "4x2"].includes(it.size) ? it.size : defSize,
            span2: !!it.span2,
            customLabel: !!it.customLabel,
            execMode: ["", "toggle", "flash", "timed_flash", "swop", "temp", "preload"].includes(it.execMode) ? it.execMode : "",
            hotkeyCode: (isDiv || isWidget) ? "" : ((typeof it.hotkeyCode === "string") ? it.hotkeyCode.trim().slice(0, 32) : ""),
            hotkeyLabel: (isDiv || isWidget) ? "" : ((typeof it.hotkeyLabel === "string") ? it.hotkeyLabel.trim().slice(0, 12) : ""),
            widget: cleanWidget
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

  // Fase 2 v14.0 + Fase 1 v15.0: Live Mixer Rack per Grup (Scale/Limit + Mute + Hue + Sat + Strobe)
  const rawGm = (d.groupMasters && typeof d.groupMasters === "object") ? d.groupMasters : {};
  const groupMasters = makeDefaultGroupMasters();
  const sanitizeGmEntry = (src) => ({
    pct: Math.round(safeNum(src.pct, 0, 100, 100)),
    mode: src.mode === "limit" ? "limit" : "scale",
    mute: !!src.mute,
    hue: Math.round(safeNum(src.hue, -180, 180, 0)),
    sat: Math.round(safeNum(src.sat, 0, 100, 100)),
    strobe: Math.round(safeNum(src.strobe, 0, 255, 0))
  });
  ["beam", "par", "strobe"].forEach((tKey) => {
    const src = rawGm[tKey];
    if (src && typeof src === "object") {
      groupMasters[tKey] = sanitizeGmEntry(src);
    }
  });
  const validGrpIdSet = new Set(customGroups.map((g) => g.id));
  Object.keys(rawGm).forEach((k) => {
    if (!k.startsWith("grp:")) return;
    const gid = k.slice(4);
    if (!validGrpIdSet.has(gid)) return;
    const src = rawGm[k];
    if (src && typeof src === "object") {
      groupMasters[k] = sanitizeGmEntry(src);
    }
  });

  // Fase 2 v14.0: Highlight + Lowlight Config
  const rawLl = (d.lowlightCfg && typeof d.lowlightCfg === "object") ? d.lowlightCfg : {};
  const lowlightCfg = {
    enabled: rawLl.enabled !== undefined ? !!rawLl.enabled : true,
    levelPct: Math.round(safeNum(rawLl.levelPct, 5, 50, 20)),
    colorKey: ["blue", "warm", "cyan", "purple", "off"].includes(rawLl.colorKey) ? rawLl.colorKey : "blue"
  };

  // Fase 4 v14.0: Scene Master Config
  const rawSm = (d.sceneMaster && typeof d.sceneMaster === "object") ? d.sceneMaster : {};
  const sceneMasterCfg = {
    fadeSec: (rawSm.fadeSec === null || rawSm.fadeSec === undefined || rawSm.fadeSec === "")
      ? null
      : (Number.isFinite(Number(rawSm.fadeSec)) ? safeNum(rawSm.fadeSec, 0, 15, 0) : null),
    autoCommit: rawSm.autoCommit !== undefined ? !!rawSm.autoCommit : true,
    snapAt: safeNum(rawSm.snapAt, 0.05, 0.95, 0.5)
  };

  // Fase 4 v14.0: Sound-to-Light Multi-Band (3 Band Independen + auto-migrasi micConfig legacy!)
  const validStlActions = new Set([
    "chase", "cue", "snap", "color", "pump", "strobe_hit", "timed_flash", "drop_flash",
    "beam_hit", "beat_sync", "col_cycle", "recipe_swap", "par_fx", "pixel_ripple", "cue_pin"
  ]);
  const defStl = makeDefaultStlMultiBand();
  const hasRawStl = !!(d.stlMultiBand && typeof d.stlMultiBand === "object");
  const rawStl = hasRawStl ? d.stlMultiBand : {};
  const rawBands = (rawStl.bands && typeof rawStl.bands === "object") ? rawStl.bands : {};
  const sanitizeStlBand = (rawB, defB, legacyFallback = null) => {
    const src = (rawB && typeof rawB === "object") ? rawB : (legacyFallback || {});
    const rawAct = typeof src.action === "string" ? src.action.trim() : defB.action;
    const normAct = rawAct === "color" ? "col_cycle" : (validStlActions.has(rawAct) ? rawAct : defB.action);
    const rawCueId = typeof src.cueId === "string" ? src.cueId.trim().slice(0, 40) : "";
    return {
      enabled: src.enabled !== undefined ? !!src.enabled : defB.enabled,
      sens: Math.round(safeNum(src.sens, 15, 95, defB.sens)),
      cooldownMs: Math.round(safeNum(src.cooldownMs, 80, 1500, defB.cooldownMs)),
      divider: [1, 2, 4].includes(Number(src.divider)) ? Number(src.divider) : defB.divider,
      action: normAct,
      cueId: (rawCueId && validCueBtnIdSet.has(rawCueId)) ? rawCueId : ""
    };
  };
  const legacyBassMig = !hasRawStl ? {
    enabled: true,
    sens: micConfig.sens,
    cooldownMs: micConfig.cooldownMs,
    divider: micConfig.divider,
    action: micConfig.action === "color" ? "col_cycle" : micConfig.action,
    cueId: ""
  } : null;
  const stlMultiBand = {
    autoGain: hasRawStl ? (rawStl.autoGain !== undefined ? !!rawStl.autoGain : true) : micConfig.autoGain,
    silentHold: hasRawStl ? (rawStl.silentHold !== undefined ? !!rawStl.silentHold : true) : micConfig.silentHold,
    autoBpm: hasRawStl ? !!rawStl.autoBpm : micConfig.autoBpm,
    bands: {
      bass: sanitizeStlBand(rawBands.bass, defStl.bands.bass, legacyBassMig),
      mid:  sanitizeStlBand(rawBands.mid,  defStl.bands.mid,  null),
      high: sanitizeStlBand(rawBands.high, defStl.bands.high, null)
    }
  };

  // Fase 4 v14.0: Live Macros (Rangkaian Aksi 1-Ketuk via Direct Engine API)
  const validMacroStepTypes = new Set([
    "cue_start", "cue_stop", "cue_toggle", "stop_all_cues", "stop_all_fx",
    "fx_start", "fx_stop", "pos_pal", "col_pal", "recipe_apply", "look",
    "freeze_toggle", "pixel_preset", "phaser_preset", "group_master", "pin", "macro"
  ]);
  const macros = (Array.isArray(d.macros) ? d.macros : []).slice(0, 32)
    .filter((m) => m && typeof m === "object")
    .map((m, mIdx) => {
      const steps = (Array.isArray(m.steps) ? m.steps : []).slice(0, 16)
        .filter((s) => s && typeof s === "object" && validMacroStepTypes.has(s.type))
        .map((s) => ({
          type: s.type,
          arg: typeof s.arg === "string" ? s.arg.trim().slice(0, 80) : "",
          delayMs: Math.round(safeNum(s.delayMs, 0, 30000, 0))
        }));
      return {
        id: (typeof m.id === "string" && m.id.trim()) ? m.id.trim().slice(0, 40) : ("mac_" + (mIdx + 1)),
        name: (typeof m.name === "string" && m.name.trim()) ? m.name.trim().slice(0, 32) : ("Macro " + (mIdx + 1)),
        haloColor: normalizeHaloColor(m.haloColor),
        iconKey: normalizeStageIconKey(m.iconKey),
        steps
      };
    });
  const validMacroIdSet = new Set(macros.map((m) => m.id));

  // Fase 4 v14.0: Set List (Daftar Lagu Konser 1-Ketuk · Safe Index Clamping & Orphan Cleanup)
  const rawSl = (d.setList && typeof d.setList === "object") ? d.setList : {};
  const rawSongs = Array.isArray(rawSl.songs) ? rawSl.songs : [];
  const slSongs = rawSongs.slice(0, 64)
    .filter((sg) => sg && typeof sg === "object")
    .map((sg, sIdx) => {
      const rawBpm = (sg.bpm !== null && sg.bpm !== undefined && sg.bpm !== "") ? Number(sg.bpm) : NaN;
      const cleanBpm = Number.isFinite(rawBpm) ? Math.round(clamp(rawBpm, 40, 240)) : null;
      const rawBank = Number.isInteger(Number(sg.cueBankIdx)) ? Number(sg.cueBankIdx) : -1;
      const cleanBank = (rawBank >= 0 && cueBanks.length > 0) ? clamp(rawBank, 0, cueBanks.length - 1) : -1;
      const rawPage = Number.isInteger(Number(sg.customPageIdx)) ? Number(sg.customPageIdx) : -1;
      const cleanPage = (rawPage >= 0 && customPages.length > 0) ? clamp(rawPage, 0, customPages.length - 1) : -1;
      let tType = (sg.triggerType === "cue" || sg.triggerType === "macro") ? sg.triggerType : "";
      let tId = typeof sg.triggerId === "string" ? sg.triggerId.trim().slice(0, 40) : "";
      if (tType === "cue" && (!tId || !validCueBtnIdSet.has(tId))) { tType = ""; tId = ""; }
      else if (tType === "macro" && (!tId || !validMacroIdSet.has(tId))) { tType = ""; tId = ""; }
      else if (!tType) { tId = ""; }
      return {
        id: (typeof sg.id === "string" && sg.id.trim()) ? sg.id.trim().slice(0, 40) : ("song_" + (sIdx + 1)),
        title: (typeof sg.title === "string" && sg.title.trim()) ? sg.title.trim().slice(0, 48) : ("Lagu " + (sIdx + 1)),
        bpm: cleanBpm,
        cueBankIdx: cleanBank,
        customPageIdx: cleanPage,
        triggerType: tType,
        triggerId: tId,
        notes: typeof sg.notes === "string" ? sg.notes.trim().slice(0, 120) : ""
      };
    });
  const rawActIdx = Number.isInteger(Number(rawSl.activeIdx)) ? Number(rawSl.activeIdx) : -1;
  const setList = {
    visible: slSongs.length > 0 ? !!rawSl.visible : false,
    activeIdx: (slSongs.length > 0 && rawActIdx >= 0) ? clamp(rawActIdx, 0, slSongs.length - 1) : -1,
    songs: slSongs
  };

  // Fase 2 v15.0: USB MIDI OTG & One-Click Mapping Table (MIDI + Global Keyboard Shortcuts)
  const rawMm = (d.midiMap && typeof d.midiMap === "object") ? d.midiMap : {};
  const validMidiMsgTypes = new Set(["note", "cc", "kbd"]);
  const validMidiActionTypes = new Set([
    "blackout", "flash", "impact", "cue", "gm_mute", "gm_blinder", "macro",
    "scene_arm", "scene_commit", "freeze", "pin",
    "master_dim", "gm_dim", "gm_hue", "gm_sat", "gm_strobe",
    "cue_temp", "cue_speed", "cue_size", "cue_phase",
    "fx_size", "master_speed", "scene_xfade",
    "super_play", "super_stop", "super_scrub"
  ]);
  const midiEntries = (Array.isArray(rawMm.entries) ? rawMm.entries : []).slice(0, 128)
    .filter((en) => en && typeof en === "object" && validMidiMsgTypes.has(en.msgType) && validMidiActionTypes.has(en.actionType))
    .map((en, eIdx) => {
      const msgType = en.msgType;
      const chRaw = Number(en.channel);
      const cleanCh = msgType === "kbd" ? -1 : ((Number.isInteger(chRaw) && chRaw >= -1 && chRaw <= 15) ? chRaw : -1);
      const cleanNum = msgType === "kbd" ? 0 : Math.round(safeNum(en.num, 0, 127, 0));
      const cleanKeyCode = msgType === "kbd" && typeof en.keyCode === "string" ? en.keyCode.trim().slice(0, 32) : "";
      const cleanKeyLabel = msgType === "kbd" && typeof en.keyLabel === "string" ? en.keyLabel.trim().slice(0, 12) : "";
      return {
        id: (typeof en.id === "string" && en.id.trim()) ? en.id.trim().slice(0, 40) : ("mm_" + (eIdx + 1)),
        msgType,
        channel: cleanCh,
        num: cleanNum,
        keyCode: cleanKeyCode,
        keyLabel: cleanKeyLabel,
        actionType: en.actionType,
        actionId: typeof en.actionId === "string" ? en.actionId.trim().slice(0, 80) : "",
        mode: en.mode === "momentary" ? "momentary" : "toggle",
        execMode: ["toggle", "flash", "timed_flash", "swop", "preload"].includes(en.execMode) ? en.execMode : "",
        label: typeof en.label === "string" ? en.label.trim().slice(0, 36) : ""
      };
    })
    .filter((en) => en.msgType !== "kbd" || !!en.keyCode);
  const midiMap = {
    enabled: rawMm.enabled !== undefined ? !!rawMm.enabled : true,
    softTakeover: !!rawMm.softTakeover,
    ledFeedback: rawMm.ledFeedback !== undefined ? !!rawMm.ledFeedback : true,
    entries: midiEntries
  };

  // Fase 3 v15.0: Super Scene Multi-Track Timeline (Daslight 5 DNA) + Auto-Migrasi 1-Arah dari legacy autoShow.segments
  // WAJIB: 0 raw audio waveform peaks di state/localStorage (hanya metadata ringan!)
  const validSsBlockKinds = new Set(["cue", "fx", "phaser", "pixelmap", "macro", "recipe", "mixer", "look"]);
  const validSsFxKinds = new Set(["beam", "par", "strobe", "chase"]);
  const sanitizeSsBlockParams = (kind, rawP) => {
    const p = (rawP && typeof rawP === "object" && !Array.isArray(rawP)) ? rawP : {};
    if (kind === "fx") {
      const fk = validSsFxKinds.has(p.fxKind) ? p.fxKind : "beam";
      const out = { fxKind: fk };
      if (typeof p.patternKey === "string" && p.patternKey.trim()) out.patternKey = p.patternKey.trim().slice(0, 40);
      if (p.speedMul !== undefined && Number.isFinite(Number(p.speedMul))) out.speedMul = safeNum(p.speedMul, 0.25, 4, 1);
      return out;
    }
    if (kind === "recipe") {
      const out = {};
      if (typeof p.presetKey === "string" && p.presetKey.trim()) out.presetKey = p.presetKey.trim().slice(0, 32);
      if (typeof p.colA === "string" && /^#[0-9a-fA-F]{6}$/.test(p.colA.trim())) out.colA = p.colA.trim().toLowerCase();
      if (typeof p.colB === "string" && /^#[0-9a-fA-F]{6}$/.test(p.colB.trim())) out.colB = p.colB.trim().toLowerCase();
      return out;
    }
    if (kind === "mixer") {
      let gk = (typeof p.groupKey === "string" && p.groupKey.trim()) ? p.groupKey.trim().slice(0, 40) : "beam";
      if (gk !== "beam" && gk !== "par" && gk !== "strobe" && !gk.startsWith("grp:") && customGroups.some((g) => g && g.id === gk)) {
        gk = "grp:" + gk;
      }
      const out = { groupKey: gk };
      if (p.pct !== undefined && p.pct !== null) out.pct = Math.round(safeNum(p.pct, 0, 100, 100));
      if (p.hue !== undefined && p.hue !== null) out.hue = Math.round(safeNum(p.hue, -180, 180, 0));
      if (p.sat !== undefined && p.sat !== null) out.sat = Math.round(safeNum(p.sat, 0, 100, 100));
      if (p.strobe !== undefined && p.strobe !== null) out.strobe = Math.round(safeNum(p.strobe, 0, 255, 0));
      if (p.mute !== undefined && p.mute !== null) out.mute = !!p.mute;
      return out;
    }
    return {};
  };
  const sanitizeSsScene = (rawS, sIdx) => {
    const s = (rawS && typeof rawS === "object") ? rawS : {};
    const rawTracks = Array.isArray(s.tracks) ? s.tracks.slice(0, 8) : [];
    const tracks = rawTracks.map((rawT, tIdx) => {
      const t = (rawT && typeof rawT === "object") ? rawT : {};
      const rawBlocks = Array.isArray(t.blocks) ? t.blocks.slice(0, 120) : [];
      const blocks = rawBlocks
        .filter((b) => b && typeof b === "object" && validSsBlockKinds.has(b.kind))
        .map((b, bIdx) => {
          const kind = b.kind;
          const startSec = Number(safeNum(b.startSec, 0, 3600, 0).toFixed(2));
          const durSec = Number(safeNum(b.durSec, 0.25, 3600, kind === "macro" ? 1.0 : 4.0).toFixed(2));
          return {
            id: (typeof b.id === "string" && b.id.trim()) ? b.id.trim().slice(0, 40) : ("ssb_" + (tIdx + 1) + "_" + (bIdx + 1)),
            kind,
            refId: typeof b.refId === "string" ? b.refId.trim().slice(0, 64) : "",
            label: typeof b.label === "string" ? b.label.trim().slice(0, 32) : "",
            startSec,
            durSec,
            color: (typeof b.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(b.color.trim())) ? b.color.trim() : "",
            params: sanitizeSsBlockParams(kind, b.params)
          };
        })
        .sort((a, b) => a.startSec - b.startSec);
      return {
        id: (typeof t.id === "string" && t.id.trim()) ? t.id.trim().slice(0, 40) : ("trk_" + (tIdx + 1)),
        name: (typeof t.name === "string" && t.name.trim()) ? t.name.trim().slice(0, 24) : ("Track " + (tIdx + 1)),
        muted: !!t.muted,
        solo: !!t.solo,
        blocks
      };
    });
    if (!tracks.length) {
      const defSc = makeDefaultSuperScene();
      tracks.push(...defSc.tracks);
    }
    let maxEnd = 0;
    for (let ti = 0; ti < tracks.length; ti++) {
      const bl = tracks[ti].blocks;
      for (let bi = 0; bi < bl.length; bi++) {
        const end = bl[bi].startSec + bl[bi].durSec;
        if (end > maxEnd) maxEnd = end;
      }
    }
    const durSec = Number(safeNum(s.durationSec, 8, 3600, Math.max(60, Math.ceil(maxEnd + 8))).toFixed(2));
    return {
      id: (typeof s.id === "string" && s.id.trim()) ? s.id.trim().slice(0, 40) : ("ss_" + (sIdx + 1)),
      name: (typeof s.name === "string" && s.name.trim()) ? s.name.trim().slice(0, 32) : ("Super Scene " + (sIdx + 1)),
      audioName: typeof s.audioName === "string" ? s.audioName.trim().slice(0, 80) : "",
      bpm: Math.round(safeNum(s.bpm, 40, 240, 120)),
      durationSec: Math.max(durSec, Math.ceil(maxEnd)),
      loop: !!s.loop,
      snapBeat: s.snapBeat !== undefined ? !!s.snapBeat : true,
      tracks
    };
  };

  let superScenes = (Array.isArray(d.superScenes) ? d.superScenes : [])
    .filter((s) => s && typeof s === "object")
    .slice(0, 16)
    .map((s, idx) => sanitizeSsScene(s, idx));

  // Migrasi otomatis 1-arah dari legacy state.autoShow.segments jika proyek lama belum memiliki superScenes
  if (!superScenes.length && autoShow.segments.length > 0) {
    const validSegs = autoShow.segments
      .filter((sg) => sg && typeof sg === "object")
      .map((sg) => ({
        tSec: safeNum(sg.tSec, 0, 3600, 0),
        label: typeof sg.label === "string" ? sg.label.trim().slice(0, 28) : "Segmen",
        pat: typeof sg.pat === "string" ? sg.pat.trim() : "ballyhoo",
        col: safeNum(sg.col, 0, 255, 0),
        chase: !!sg.chase,
        strobe: !!sg.strobe,
        speed: safeNum(sg.speed, 0.25, 4, 1)
      }))
      .sort((a, b) => a.tSec - b.tSec);
    if (validSegs.length > 0) {
      const fxBlocks = [];
      const colBlocks = [];
      const mixBlocks = [];
      let maxSegEnd = 30;
      const toHex2 = (n) => clamp(Math.round(Number(n) || 0), 0, 255).toString(16).padStart(2, "0");
      for (let i = 0; i < validSegs.length; i++) {
        const sg = validSegs[i];
        const nextT = (i + 1 < validSegs.length) ? Math.max(sg.tSec + 1, validSegs[i + 1].tSec) : (sg.tSec + 12);
        const dur = Number(Math.max(0.5, nextT - sg.tSec).toFixed(2));
        if (sg.tSec + dur > maxSegEnd) maxSegEnd = sg.tSec + dur;
        if (sg.pat && sg.pat !== "none") {
          fxBlocks.push({
            id: "ssb_mig_fx_" + (i + 1),
            kind: "fx",
            refId: sg.pat,
            label: sg.label || sg.pat,
            startSec: Number(sg.tSec.toFixed(2)),
            durSec: dur,
            color: "#38bdf8",
            params: { fxKind: "beam", patternKey: sg.pat, speedMul: sg.speed }
          });
        } else if (sg.chase) {
          fxBlocks.push({
            id: "ssb_mig_ch_" + (i + 1),
            kind: "fx",
            refId: "chase",
            label: sg.label || "Chase",
            startSec: Number(sg.tSec.toFixed(2)),
            durSec: dur,
            color: "#f59e0b",
            params: { fxKind: "chase", speedMul: sg.speed }
          });
        }
        const slot = typeof resolveBeamWheelSlot === "function" ? resolveBeamWheelSlot(sg.col) : null;
        const rgb = (slot && Array.isArray(slot.rgb)) ? slot.rgb : [255, 255, 255];
        const hexA = "#" + toHex2(rgb[0]) + toHex2(rgb[1]) + toHex2(rgb[2]);
        colBlocks.push({
          id: "ssb_mig_rc_" + (i + 1),
          kind: "recipe",
          refId: "custom",
          label: (slot && slot.name) ? ("Warna " + slot.name) : sg.label,
          startSec: Number(sg.tSec.toFixed(2)),
          durSec: dur,
          color: hexA,
          params: { presetKey: "custom", colA: hexA, colB: "#00e5ff" }
        });
        if (sg.strobe) {
          mixBlocks.push({
            id: "ssb_mig_mx_" + (i + 1),
            kind: "mixer",
            refId: "beam",
            label: "Strobe " + sg.label,
            startSec: Number(sg.tSec.toFixed(2)),
            durSec: dur,
            color: "#f43f5e",
            params: { groupKey: "beam", strobe: 120 }
          });
        }
      }
      superScenes = [sanitizeSsScene({
        id: "ss_migrated",
        name: autoShow.trackName ? ("🎵 " + autoShow.trackName.slice(0, 24)) : "Super Scene (Auto-Show)",
        audioName: autoShow.trackName || "",
        bpm: autoShow.bpm || 120,
        durationSec: Math.max(30, Math.ceil(maxSegEnd + 4)),
        loop: false,
        snapBeat: true,
        tracks: [
          { id: "trk_1", name: "Cue / Scene", muted: false, solo: false, blocks: [] },
          { id: "trk_2", name: "FX / Gerakan", muted: false, solo: false, blocks: fxBlocks },
          { id: "trk_3", name: "Color Recipe", muted: false, solo: false, blocks: colBlocks },
          { id: "trk_4", name: "Mixer / Macro", muted: false, solo: false, blocks: mixBlocks }
        ]
      }, 0)];
    }
  }
  if (!superScenes.length) {
    superScenes = makeDefaultSuperScenes();
  }
  const activeSuperSceneId = superScenes.some((s) => s.id === d.activeSuperSceneId)
    ? d.activeSuperSceneId
    : superScenes[0].id;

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
    pixelMap: typeof sanitizePixelMapObj === "function" ? sanitizePixelMapObj(d.pixelMap, customGroups) : (d.pixelMap || null),
    customPixelMaps: Array.isArray(d.customPixelMaps)
      ? d.customPixelMaps.slice(0, 32).map((p) => (typeof sanitizePixelMapObj === "function" ? sanitizePixelMapObj(p, customGroups) : p))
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
    mibCfg,
    groupMasters,
    lowlightCfg,
    sceneMaster: sceneMasterCfg,
    stlMultiBand,
    macros,
    setList,
    midiMap,
    superScenes,
    activeSuperSceneId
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
    const useSafeSceneMaster = !useSafeBaseFx && !!(
      typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed &&
      typeof getSceneMasterSafePersistOverlay === "function"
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
      if (typeof blindBasePixelMap !== "undefined" && blindBasePixelMap) payload.pixelMap = blindBasePixelMap;
      if (typeof blindBaseCustomPixelMaps !== "undefined" && Array.isArray(blindBaseCustomPixelMaps)) payload.customPixelMaps = blindBaseCustomPixelMaps;
      if (typeof blindBaseLayoutOrder !== "undefined" && Array.isArray(blindBaseLayoutOrder)) {
        payload.layout2d = Object.assign({}, state.layout2d || makeDefaultLayout2d(), {
          proj: (typeof blindBaseLayoutProj !== "undefined" && (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front"))
            ? blindBaseLayoutProj
            : ((state.layout2d && state.layout2d.proj) || "front"),
          order: blindBaseLayoutOrder,
          manualPos: (typeof blindBaseLayoutManualPos !== "undefined" && blindBaseLayoutManualPos) ? blindBaseLayoutManualPos : {}
        });
      }
    } else if (useSafeSceneMaster) {
      const smSafe = getSceneMasterSafePersistOverlay();
      if (smSafe) {
        if (Array.isArray(smSafe.fx) && smSafe.fx.length === state.fx.length) payload.fx = smSafe.fx;
        if (smSafe.colorRecipes) payload.colorRecipes = smSafe.colorRecipes;
        if (smSafe.phaser !== undefined) payload.phaser = smSafe.phaser;
        if (Array.isArray(smSafe.customPhasers)) payload.customPhasers = smSafe.customPhasers;
        if (smSafe.pixelMap !== undefined) payload.pixelMap = smSafe.pixelMap;
        if (Array.isArray(smSafe.customPixelMaps)) payload.customPixelMaps = smSafe.customPixelMaps;
        if (smSafe.layout2d) payload.layout2d = smSafe.layout2d;
        if (smSafe.groupMasters) payload.groupMasters = smSafe.groupMasters;
        if (smSafe.pp) payload.pp = smSafe.pp;
        if (smSafe.ppPar) payload.ppPar = smSafe.ppPar;
        if (smSafe.ppStrobe) payload.ppStrobe = smSafe.ppStrobe;
        if (smSafe.chase) payload.chase = smSafe.chase;
        if (smSafe.fxMaster) payload.fxMaster = smSafe.fxMaster;
      }
    }
    if (typeof getSuperSceneSafePersistOverlay === "function") {
      const ssSafe = getSuperSceneSafePersistOverlay();
      if (ssSafe) {
        if (!useSafeSceneMaster) {
          if (ssSafe.groupMasters) payload.groupMasters = ssSafe.groupMasters;
          if (ssSafe.pp) payload.pp = ssSafe.pp;
          if (ssSafe.ppPar) payload.ppPar = ssSafe.ppPar;
          if (ssSafe.ppStrobe) payload.ppStrobe = ssSafe.ppStrobe;
        }
        if (!useSafeBaseFx && !useSafeSceneMaster) {
          if (ssSafe.colorRecipes) payload.colorRecipes = ssSafe.colorRecipes;
          if (ssSafe.phaser !== undefined) payload.phaser = ssSafe.phaser;
          if (ssSafe.pixelMap !== undefined) payload.pixelMap = ssSafe.pixelMap;
        }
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
