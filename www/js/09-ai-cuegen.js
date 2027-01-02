"use strict";
/* ============================================================================
   Zaskia3D — 09-ai-cuegen.js: AI Cue Generator (Offline Indonesian Parser, Gemini API & Termux LLM)
   ============================================================================ */

/* ============================================================================
   BAGIAN 2: AI CUE GENERATOR (OFFLINE PARSER BAHASA INDONESIA + GEMINI API + TERMUX)
   ============================================================================ */
function buildStepStatesFromAiSpec(spec) {
  const beams = getBeamIndicesSorted();
  const halfW = state.stage.width / 2;
  const halfD = state.stage.depth / 2;
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
  const findCol = (nm, fb = 0) => {
    const k = String(nm || "").toLowerCase().trim();
    const mapAlias = {
      white: "putih", red: "merah", orange: "oranye", cyan: "cyan", green: "hijau",
      yellow: "kuning", gold: "kuning", amber: "kuning", pink: "pink", magenta: "pink",
      blue: "biru", warm: "warm", purple: "ungu", violet: "ungu"
    };
    const normNm = mapAlias[k] || k;
    const hit = wheel.find((w) => w.name.toLowerCase() === normNm);
    return hit ? hit.dmx : fb;
  };

  const pos = String(spec.pos || "fan").toLowerCase();
  const dimVal = clamp(Math.round(spec.dim ?? 235), 0, 255);
  const colNameA = spec.colorA || "putih";
  const colNameB = spec.colorB || spec.colorA || "putih";
  const colA = findCol(colNameA, 0);
  const colB = findCol(colNameB, colA);
  const split = String(spec.split || "inout").toLowerCase();
  const goboVal = clamp(Math.round(spec.gobo ?? 0), 0, 255);
  const prismVal = clamp(Math.round(spec.prism ?? 0), 0, 255);
  const protVal = prismVal > 0 ? clamp(Math.round(spec.prot ?? 75), 0, 255) : 0;
  const strobeVal = clamp(Math.round(spec.strobe ?? 0), 0, 255);
  const zoomVal = clamp(Math.round(spec.zoom ?? 0), 0, 255);

  return state.fx.map((origF, idx) => {
    const f = Object.assign({}, origF);
    const r = beams.indexOf(idx);
    const n = beams.length;
    const norm = n > 1 ? (r / (n - 1)) * 2 - 1 : 0;

    if (f.type === "beam" && r >= 0) {
      if (pos === "center" || pos === "tengah") aimFixtureAtPoint(f, 0, state.aimY, halfD * 0.15);
      else if (pos === "cross" || pos === "silang") aimFixtureAtPoint(f, -norm * halfW * 0.78, state.aimY, halfD * 0.25);
      else if (pos === "audience" || pos === "penonton") aimFixtureAtPoint(f, f.x * 0.45, Math.max(1.2, state.aimY), halfD + 1.4);
      else if (pos === "sky" || pos === "langit" || pos === "atas") aimFixtureAtPoint(f, f.x * 0.65, state.stage.trussH + 2.6, halfD + 2.5);
      else if (pos === "left" || pos === "kiri") aimFixtureAtPoint(f, -halfW * 0.85, state.aimY, halfD * 0.35);
      else if (pos === "right" || pos === "kanan") aimFixtureAtPoint(f, halfW * 0.85, state.aimY, halfD * 0.35);
      else if (pos === "park" || pos === "netral") { f.pan = 127.5; f.tilt = 127.5; }
      else aimFixtureAtPoint(f, norm * halfW * 0.85, state.aimY, halfD * 0.35);

      let useA = true;
      if (split === "inout") useA = (r === 0 || r === n - 1);
      else if (split === "lr") useA = (r < n / 2);
      else if (split === "oddeven") useA = (r % 2 === 0);
      f.col = mapColorNameToFixtureDmx(useA ? colNameA : colNameB, getFixtureProfile(origF), useA ? colA : colB);
      f.dim = dimVal;
      f.gobo = goboVal;
      f.prism = prismVal;
      f.prot = protVal;
      f.strobe = strobeVal;
      f.zoom = zoomVal;
    } else {
      const slot = resolveBeamWheelSlot(colA);
      f.dim = dimVal;
      f.r = slot.rgb[0]; f.g = slot.rgb[1]; f.b = slot.rgb[2]; f.w = colA === 0 ? 220 : 0;
      f.strobe = strobeVal;
      if (f.type === "strobe") f.macro = 0;
    }
    return makeFixtureState(f);
  });
}

function materializeAiCueSpecsToButtons(specs) {
  const validColors = ["amber", "cyan", "emerald", "rose", "violet", "slate"];
  const validTags = ["", "intro", "build", "drop", "break", "mc"];
  return specs.slice(0, 12).map((sp, idx) => {
    const rawSteps = (Array.isArray(sp.steps) && sp.steps.length) ? sp.steps : [sp];
    const fadeDef = safeNum(sp.fade, 0, 60, 1.0);
    const holdDef = safeNum(sp.hold, 0, 30, 0.3);
    const steps = rawSteps.slice(0, 16).map((st) => ({
      time: safeNum(st.fade ?? fadeDef, 0, 60, fadeDef),
      hold: safeNum(st.hold ?? holdDef, 0, 30, holdDef),
      state: buildStepStatesFromAiSpec(Object.assign({}, sp, st))
    }));

    const hasPat = !!(sp.pattern && PATTERNS_DEF[sp.pattern]);
    const hasChase = !!(sp.chaseMode && sp.chaseMode !== "none");
    const fxSz = safeNum(sp.fxSize, 10, 100, 44);
    const dynamicFx = (hasPat || hasChase) ? {
      patActive: hasPat,
      pp: hasPat ? {
        type: sp.pattern,
        size: fxSz,
        panSize: fxSz,
        tiltSize: fxSz,
        rotate: 0,
        period: safeNum(sp.fxPeriod, 0.8, 12, 3.2),
        beats: safeNum(sp.fxBeats, 1, 16, 4),
        spread: safeNum(sp.fxSpread, 0, 100, 25),
        dirMode: "fwd",
        rev: false,
        mirror: true,
        block: 1,
        group: 0,
        shuffle: false,
        shuffleSeed: 1,
        target: "all"
      } : null,
      parPatActive: false,
      ppPar: null,
      strobePatActive: false,
      ppStrobe: null,
      chaseActive: hasChase,
      chase: hasChase ? {
        target: "beam",
        dimMode: ["chase_lr", "chase_rl", "wings_in", "wings_out", "odd_even", "sparkle"].includes(sp.chaseMode) ? sp.chaseMode : "wings_out",
        waveform: "snap",
        width: 35,
        floor: 0,
        dirMode: "fwd",
        block: 1,
        shuffle: false,
        shuffleSeed: 1,
        colMode: "none",
        colA: "#ffffff",
        colB: "#00e5ff",
        colC: "#ffb347",
        colD: "#ff2ea6",
        period: 1.5,
        beats: 2
      } : null
    } : null;

    const mk = (sp.mask && typeof sp.mask === "object") ? sp.mask : {};
    return {
      id: "cb_ai_" + Date.now() + "_" + idx + "_" + Math.floor(Math.random() * 999),
      name: String(sp.name || ("AI Cue " + (idx + 1))).trim().slice(0, 36),
      color: validColors.includes(sp.tagColor) ? sp.tagColor : (sp.aiTag === "drop" ? "rose" : (sp.aiTag === "mc" ? "emerald" : "cyan")),
      target: ["all", "beam", "par", "strobe", "par_strobe"].includes(sp.target) ? sp.target : "all",
      pressMode: sp.pressMode === "flash" ? "flash" : "toggle",
      loop: sp.loop !== undefined ? !!sp.loop : true,
      trigger: ["timer", "beat", "go"].includes(sp.trigger) ? sp.trigger : "timer",
      beats: [1, 2, 4, 8].includes(Number(sp.beats)) ? Number(sp.beats) : 2,
      curve: ["smooth", "linear", "snap"].includes(sp.curve) ? sp.curve : "smooth",
      mib: !!sp.mib,
      snapAt: 0.5,
      timecodeSec: null,
      aiTag: validTags.includes(sp.aiTag) ? sp.aiTag : "",
      mask: {
        pos: mk.pos !== undefined ? !!mk.pos : true,
        col: mk.col !== undefined ? !!mk.col : true,
        dim: mk.dim !== undefined ? !!mk.dim : true,
        gobo: mk.gobo !== undefined ? !!mk.gobo : true,
        fx: mk.fx !== undefined ? !!mk.fx : true
      },
      dynamicFx,
      steps
    };
  });
}

function parseSingleCueClauseOffline(clause, fallbackName = "AI Cue") {
  const t = String(clause || "").toLowerCase();

  const colRegex = /\b(putih|white|merah|red|oranye|orange|cyan|biru muda|hijau|green|kuning|yellow|gold|amber|pink|magenta|biru|blue|warm|ungu|purple|violet)\b/g;
  const colFound = [];
  let m;
  while ((m = colRegex.exec(t)) !== null) {
    const nm = m[1] === "biru muda" ? "cyan" : m[1];
    if (!colFound.includes(nm)) colFound.push(nm);
  }

  let pos = "fan";
  if (/\b(tengah|center|vokal|mc|sambutan)\b/.test(t)) pos = "center";
  else if (/\b(silang|cross)\b/.test(t)) pos = "cross";
  else if (/\b(penonton|audience|crowd)\b/.test(t)) pos = "audience";
  else if (/\b(langit|sky|atas)\b/.test(t)) pos = "sky";
  else if (/\b(kiri|left)\b/.test(t) && !/\b(kanan|right)\b/.test(t)) pos = "left";
  else if (/\b(kanan|right)\b/.test(t) && !/\b(kiri|left)\b/.test(t)) pos = "right";
  else if (/\b(park|parkir|netral)\b/.test(t)) pos = "park";

  let split = "inout";
  if (/\b(ganjil|genap|odd|even)\b/.test(t)) split = "oddeven";
  else if (/\b(kiri[\s-]*kanan|lr)\b/.test(t)) split = "lr";
  else if (/\b(luar[\s-]*dalam|inout)\b/.test(t)) split = "inout";

  let pattern = "";
  const patMap = [
    [/fly[\s-]*out|flyout/, "flyout"],
    [/drop[\s-]*slam|dropslam|sawtooth/, "dropslam"],
    [/ballyhoo|konser/, "ballyhoo"],
    [/can[\s-]*can|cancan/, "cancan"],
    [/crowd[\s-]*scan|crowdscan/, "crowdscan"],
    [/sky[\s-]*search|searchlight/, "skysearch"],
    [/fan[\s-]*sweep|kipas gerak/, "fansweep"],
    [/cross[\s-]*x/, "crossx"],
    [/tilt[\s-]*wave|ombak|gelombang/, "tiltwave"],
    [/v[\s-]*wing|vwing/, "vwing"],
    [/fig[\s-]*8|angka[\s-]*8|delapan/, "fig8tilt"],
    [/beat[\s-]*kick|kick/, "beatkick"],
    [/helix/, "helix"],
    [/lingkaran|circle/, "circle"],
    [/4[\s-]*point|snap[\s-]*4/, "snap4"],
    [/2[\s-]*point|snap[\s-]*2/, "snap2"],
    [/zigzag/, "zig"],
    [/bintang|star/, "str"],
    [/hati|heart/, "hrt"]
  ];
  for (let i = 0; i < patMap.length; i++) {
    if (patMap[i][0].test(t)) { pattern = patMap[i][1]; break; }
  }
  if (!pattern && /\b(slow|galau|pelan|santai)\b/.test(t)) pattern = "tiltwave";
  if (!pattern && /\b(hype|drop|reff|party|koplo|pecah)\b/.test(t)) pattern = "flyout";

  let dim = 235;
  const mDim = t.match(/dim(?:mer)?\s*(\d{1,3})\s*%?/);
  if (mDim) {
    const n = Number(mDim[1]);
    dim = t.includes("%") || n <= 100 ? Math.round(clamp(n, 0, 100) * 2.55) : clamp(n, 0, 255);
  } else if (/\b(gelap|mati|park)\b/.test(t)) dim = 0;
  else if (/\b(redup|break|mc|sambutan)\b/.test(t)) dim = 140;
  else if (/\b(terang|cerah|foto|full|hype|drop)\b/.test(t)) dim = 255;

  let prism = 0;
  if (/prisma\s*8|8\s*sisi/.test(t)) prism = 210;
  else if (/prisma\s*5|5\s*sisi/.test(t)) prism = 125;
  else if (/prisma\s*3|3\s*sisi/.test(t)) prism = 45;
  else if (/\bprisma\b/.test(t)) prism = 125;

  let gobo = 0;
  if (/gobo\s*(dot|titik)/.test(t)) gobo = 40;
  else if (/gobo\s*(ring|cincin|lingkar)/.test(t)) gobo = 85;
  else if (/gobo\s*(star|bintang)/.test(t)) gobo = 130;
  else if (/gobo\s*(bar|garis)/.test(t)) gobo = 175;
  else if (/gobo\s*(flower|bunga)/.test(t)) gobo = 220;
  else if (/\bgobo\b/.test(t)) gobo = 85;

  let strobe = 0;
  if (/strobe\s*cepat/.test(t)) strobe = 220;
  else if (/\b(strobe|kedip)\b/.test(t) && !/tanpa\s*strobe|no\s*strobe/.test(t)) strobe = 120;

  let chaseMode = "none";
  if (/wings[\s-]*out/.test(t)) chaseMode = "wings_out";
  else if (/wings[\s-]*in/.test(t)) chaseMode = "wings_in";
  else if (/sparkle/.test(t)) chaseMode = "sparkle";
  else if (/chase.*(ganjil|genap|odd)/.test(t)) chaseMode = "odd_even";
  else if (/\bchase\b/.test(t)) chaseMode = "chase_lr";

  const mFade = t.match(/fade\s*(\d+(?:[.,]\d+)?)\s*s?/);
  const fade = mFade ? safeNum(mFade[1].replace(",", "."), 0, 60, 1.0) : (/\b(snap|instan)\b/.test(t) ? 0 : 1.0);
  const mHold = t.match(/(?:tahan|hold)\s*(\d+(?:[.,]\d+)?)\s*s?/);
  const hold = mHold ? safeNum(mHold[1].replace(",", "."), 0, 30, 0.3) : 0.3;

  let trigger = "timer", beats = 2;
  const mBeat = t.match(/(\d)\s*beat/);
  if (mBeat) { trigger = "beat"; beats = [1, 2, 4, 8].includes(Number(mBeat[1])) ? Number(mBeat[1]) : 2; }
  else if (/\b(manual\s*go|trigger\s*go)\b/.test(t)) trigger = "go";

  const loop = !/\b(1x|sekali|no\s*loop|tanpa\s*loop)\b/.test(t);
  const mib = /\b(mib|move[\s-]*in[\s-]*black)\b/.test(t);
  const curve = /\bsnap\b/.test(t) ? "snap" : (/\blinear\b/.test(t) ? "linear" : "smooth");

  let aiTag = "";
  if (/tag\s*drop|\b(drop|reff|hype)\b/.test(t)) aiTag = "drop";
  else if (/tag\s*build|\bbuild/.test(t)) aiTag = "build";
  else if (/tag\s*break|\bbreak\b/.test(t)) aiTag = "break";
  else if (/tag\s*mc|\b(mc|sambutan)\b/.test(t)) aiTag = "mc";
  else if (/tag\s*intro|\b(intro|verse|slow|galau)\b/.test(t)) aiTag = "intro";

  let name = fallbackName;
  const mNamed = String(clause || "").match(/(?:cue|tombol)\s+([A-Za-z0-9\s\-/]{2,28}?)(?=,|\bstep\b|\bwarna\b|\bfade\b|\bposisi\b|\btrigger\b|$)/i);
  if (mNamed && mNamed[1].trim().length >= 3) {
    name = mNamed[1].trim().replace(/^\d+\s+/, "").slice(0, 34);
  } else {
    const cleanHead = String(clause || "").split(/[,:]/)[0].trim();
    if (cleanHead.length >= 2 && cleanHead.length <= 30) name = cleanHead;
  }

  return {
    name,
    pos,
    dim,
    colorA: colFound[0] || (aiTag === "mc" ? "putih" : (aiTag === "drop" ? "merah" : "biru")),
    colorB: colFound[1] || (aiTag === "drop" ? "putih" : (colFound[0] || "cyan")),
    split,
    pattern,
    gobo,
    prism,
    strobe,
    chaseMode,
    fade,
    hold,
    trigger,
    beats,
    loop,
    mib,
    curve,
    aiTag,
    fxPeriod: /\b(cepat|hype|drop|party)\b/.test(t) ? 2.0 : (/\b(pelan|slow|galau|formal)\b/.test(t) ? 6.0 : 3.6)
  };
}

function generateCueSpecsOffline(promptText) {
  const raw = String(promptText || "").trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();

  if (/\bstep\s*1\b/i.test(raw) || /\blalu\b|\bkemudian\b|->/i.test(raw)) {
    const baseSpec = parseSingleCueClauseOffline(raw, "Rangkaian Cue");
    let stepParts = [];
    if (/\bstep\s*1\b/i.test(raw)) {
      stepParts = raw.split(/\bstep\s*\d+\s*[:\-]?\s*/i).slice(1);
    } else {
      stepParts = raw.split(/\blalu\b|\bkemudian\b|->/i);
    }
    const steps = stepParts.map((p) => parseSingleCueClauseOffline(p, baseSpec.name)).filter(Boolean);
    if (steps.length >= 2) {
      baseSpec.pattern = "";
      baseSpec.steps = steps.map((s) => ({
        pos: s.pos, dim: s.dim, colorA: s.colorA, colorB: s.colorB, split: s.split,
        gobo: s.gobo, prism: s.prism, strobe: s.strobe, fade: baseSpec.fade, hold: baseSpec.hold
      }));
      return [baseSpec];
    }
  }

  const colonIdx = raw.indexOf(":");
  if (colonIdx > 0 && raw.slice(colonIdx + 1).includes(",")) {
    const listStr = raw.slice(colonIdx + 1);
    const items = listStr.split(/[,;\n]+/).map((x) => x.trim()).filter((x) => x.length >= 3);
    if (items.length >= 2) {
      return items.map((it, i) => parseSingleCueClauseOffline(it, "Cue " + (i + 1)));
    }
  }

  const mBatch = lower.match(/(?:buat|bikin|generate)\s*(\d)\s*(?:tombol\s*)?cue/);
  if (mBatch && Number(mBatch[1]) >= 2) {
    const count = clamp(Number(mBatch[1]), 2, 6);
    const isFormal = /\b(formal|resepsi|nikah|wedding|santai)\b/.test(lower);
    const isParty  = /\b(party|dj|remix|edm)\b/.test(lower);
    const templates = isFormal ? [
      { name: "MC / Sambutan", pos: "center", dim: 210, colorA: "putih", colorB: "warm", split: "inout", zoom: 65, fade: 1.5, aiTag: "mc", tagColor: "emerald" },
      { name: "Foto / Cerah",  pos: "fan",    dim: 255, colorA: "warm",  colorB: "putih", split: "inout", zoom: 85, fade: 1.2, aiTag: "intro", tagColor: "amber" },
      { name: "Slow Romantis", pos: "fan",    dim: 190, colorA: "biru",  colorB: "cyan", split: "inout", pattern: "tiltwave", gobo: 85, prism: 45, fxPeriod: 6.5, fade: 2.0, aiTag: "intro", tagColor: "cyan" },
      { name: "Asik Formal",   pos: "fan",    dim: 220, colorA: "kuning",colorB: "putih", split: "lr", pattern: "fansweep", prism: 45, fxPeriod: 4.5, fade: 1.5, aiTag: "drop", tagColor: "amber" }
    ] : isParty ? [
      { name: "Intro Club",    pos: "sky",    dim: 195, colorA: "ungu",  colorB: "cyan", split: "inout", pattern: "skysearch", gobo: 85, fxPeriod: 5.0, aiTag: "intro", tagColor: "violet" },
      { name: "Build-Up Snare",pos: "cross",  dim: 230, colorA: "cyan",  colorB: "pink", split: "oddeven", pattern: "helix", chaseMode: "chase_lr", prism: 125, fxPeriod: 2.2, aiTag: "build", tagColor: "cyan" },
      { name: "Drop Party",    pos: "audience", dim: 255, colorA: "merah", colorB: "putih", split: "oddeven", pattern: "flyout", chaseMode: "wings_out", prism: 210, gobo: 130, fxPeriod: 1.6, aiTag: "drop", tagColor: "rose" },
      { name: "Break Freeze",  pos: "fan",    dim: 170, colorA: "cyan",  colorB: "cyan", split: "inout", gobo: 85, fade: 0.4, aiTag: "break", tagColor: "violet" }
    ] : [
      { name: "Intro Koplo",   pos: "fan",    dim: 195, colorA: "biru",  colorB: "cyan", split: "inout", pattern: "tiltwave", gobo: 85, fxPeriod: 5.5, aiTag: "intro", tagColor: "cyan" },
      { name: "Verse Asik",    pos: "fan",    dim: 235, colorA: "kuning",colorB: "putih", split: "inout", pattern: "ballyhoo", prism: 125, gobo: 40, fxPeriod: 3.6, aiTag: "build", tagColor: "amber" },
      { name: "Reff Drop",     pos: "audience", dim: 255, colorA: "merah", colorB: "putih", split: "oddeven", pattern: "flyout", chaseMode: "wings_out", prism: 210, gobo: 130, fxPeriod: 1.8, aiTag: "drop", tagColor: "rose" },
      { name: "Break Kendang", pos: "cross",  dim: 175, colorA: "ungu",  colorB: "pink", split: "lr", gobo: 85, fade: 0.5, aiTag: "break", tagColor: "violet" }
    ];
    return templates.slice(0, count);
  }

  return [parseSingleCueClauseOffline(raw, "AI Cue")];
}

function buildLlmCueSystemPrompt() {
  return `Kamu adalah asisten lighting panggung untuk Zaskia3D (4 Redsun Beam 271).
Balas HANYA dengan JSON array valid tanpa markdown/penjelasan.
Setiap item adalah 1 Tombol Cue Mandiri dengan skema:
{
  "name": "Nama singkat <=30 char",
  "tagColor": "amber|cyan|emerald|rose|violet|slate",
  "aiTag": "|intro|build|drop|break|mc",
  "loop": true,
  "trigger": "timer|beat|go",
  "beats": 2,
  "curve": "smooth|linear|snap",
  "mib": false,
  "fade": 1.0,
  "hold": 0.3,
  "pos": "center|fan|cross|audience|sky|left|right|park",
  "dim": 235,
  "colorA": "Putih|Merah|Oranye|Cyan|Hijau|Kuning|Pink|Biru|Warm|Ungu",
  "colorB": "Putih|Merah|Oranye|Cyan|Hijau|Kuning|Pink|Biru|Warm|Ungu",
  "split": "inout|lr|oddeven",
  "pattern": "|ballyhoo|flyout|dropslam|cancan|crowdscan|skysearch|fansweep|crossx|tiltwave|vwing|fig8tilt|beatkick|helix|circle|snap2|snap4",
  "fxPeriod": 3.5,
  "chaseMode": "none|chase_lr|chase_rl|wings_in|wings_out|odd_even|sparkle",
  "gobo": 0,
  "prism": 0,
  "strobe": 0,
  "steps": [{"pos":"left","colorA":"Biru","colorB":"Biru","fade":0.8,"hold":0.2}]
}
Catatan: isi "steps" hanya jika multi-step (misal sapu kiri-kanan), jika 1 tampilan/FX cukup kosongkan steps. Nilai prism: 0/45/125/210, gobo: 0/40/85/130/175/220.`;
}

function extractJsonArrayFromLlmText(txt) {
  let clean = String(txt || "").trim();
  clean = clean.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed;
  try {
    parsed = JSON.parse(clean);
  } catch (e) {
    const iObj = clean.indexOf("{");
    const iArr = clean.indexOf("[");
    if (iObj >= 0 && (iArr < 0 || iObj < iArr)) {
      const eObj = clean.lastIndexOf("}");
      if (eObj > iObj) clean = clean.slice(iObj, eObj + 1);
    } else if (iArr >= 0) {
      const eArr = clean.lastIndexOf("]");
      if (eArr > iArr) clean = clean.slice(iArr, eArr + 1);
    }
    parsed = JSON.parse(clean);
  }
  return Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.cues) ? parsed.cues : [parsed]);
}

/* ============================================================================
   UNIVERSAL AI HUB (GEMINI NATIVE + OPENROUTER.AI + TERMUX + OFFLINE)
   - 1 pintu untuk AI Cue, Tanya AI Ensiklopedia, Foto Manual DMX, & AI Hybrid
   - Scan Model API Asli + Cache Lokal + Filter (Semua / Gratis / Vision / Audio)
   - Pilih Model Manual + Setting Timeout Manual (15/30/45/60 dtk) + Tes Model
   - Tangkap Proses Berpikir (OpenRouter reasoning / Gemini thought) + Telemetry
   ============================================================================ */
let geminiDiscoveredModels = [];     // array of { id, name, free, vision, audio }
let openrouterDiscoveredModels = []; // array of { id, name, free, vision, audio, ctx }
let geminiLastWorkingModel = "";
let openrouterLastWorkingModel = "";
let aiModelSearchQuery = "";
let aiHubTesting = false;

function getAiTimeoutMs(minFloorMs = 0) {
  const sec = Number((state.aiGen && state.aiGen.timeoutSec) || 30);
  const clamped = [15, 30, 45, 60].includes(sec) ? sec : 30;
  return Math.max(minFloorMs, clamped * 1000);
}

function getAiProviderKey(provider) {
  if (provider === "openrouter") {
    let k = ($("#aiOpenRouterKey") && $("#aiOpenRouterKey").value || "").trim();
    if (!k) { try { k = (localStorage.getItem(OPENROUTER_KEY_STORAGE) || "").trim(); } catch (e) {} }
    return k;
  }
  if (provider === "gemini") {
    let k = ($("#aiGeminiKey") && $("#aiGeminiKey").value || "").trim();
    if (!k) { try { k = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim(); } catch (e) {} }
    return k;
  }
  return "";
}

function getAiProviderLabel(provider) {
  if (provider === "openrouter") return "OpenRouter.ai";
  if (provider === "gemini") return "Gemini Native";
  if (provider === "termux") return "Termux Lokal";
  return "Offline Instan";
}

function loadCachedAiModels() {
  try {
    const rawG = localStorage.getItem(GEMINI_MODELS_CACHE_KEY);
    if (rawG) {
      const arr = JSON.parse(rawG);
      if (Array.isArray(arr) && arr.length) {
        geminiDiscoveredModels = arr.map((x) => typeof x === "string"
          ? { id: x, name: x, free: true, vision: true, audio: true }
          : { id: String(x.id || ""), name: String(x.name || x.id || ""), free: true, vision: x.vision !== false, audio: x.audio !== false }
        ).filter((x) => x.id);
      }
    }
  } catch (e) {}
  try {
    const rawO = localStorage.getItem(OPENROUTER_MODELS_CACHE_KEY);
    if (rawO) {
      const arr = JSON.parse(rawO);
      if (Array.isArray(arr) && arr.length) {
        openrouterDiscoveredModels = arr.filter((x) => x && x.id);
      }
    }
  } catch (e) {}
}

function saveCachedAiModels(provider, list) {
  try {
    const key = provider === "openrouter" ? OPENROUTER_MODELS_CACHE_KEY : GEMINI_MODELS_CACHE_KEY;
    localStorage.setItem(key, JSON.stringify((list || []).slice(0, 450)));
  } catch (e) {}
}

function getDefaultModelMetaList(provider) {
  if (provider === "openrouter") {
    return [
      { id: "google/gemini-2.5-flash",      name: "Google: Gemini 2.5 Flash",      free: false, vision: true,  audio: true  },
      { id: "google/gemini-2.5-flash-lite", name: "Google: Gemini 2.5 Flash Lite", free: false, vision: true,  audio: true  },
      { id: "openai/gpt-4o-mini",           name: "OpenAI: GPT-4o mini",           free: false, vision: true,  audio: false },
      { id: "deepseek/deepseek-chat",       name: "DeepSeek: Chat",                free: false, vision: false, audio: false },
      { id: "deepseek/deepseek-r1:free",    name: "DeepSeek: R1 (free)",           free: true,  vision: false, audio: false }
    ];
  }
  return [
    { id: "gemini-flash-latest",      name: "gemini-flash-latest",      free: true, vision: true, audio: true },
    { id: "gemini-flash-lite-latest", name: "gemini-flash-lite-latest", free: true, vision: true, audio: true },
    { id: "gemini-2.5-flash-lite",    name: "gemini-2.5-flash-lite",    free: true, vision: true, audio: true }
  ];
}

function getScannedModelsForProvider(provider) {
  const list = provider === "openrouter" ? openrouterDiscoveredModels : geminiDiscoveredModels;
  return list.length ? list : getDefaultModelMetaList(provider);
}

function getActiveOnlineProvider() {
  const eng = (state.aiGen && state.aiGen.engine) || "offline";
  if (eng === "openrouter" || eng === "gemini" || eng === "termux") return eng;
  // Jika mesin di Tab AI masih "offline", cek apakah ada API Key tersimpan (OpenRouter / Gemini) untuk Tanya AI / Hybrid
  if (getAiProviderKey("openrouter")) return "openrouter";
  if (getAiProviderKey("gemini")) return "gemini";
  return "offline";
}

function getSelectedModelIdForProvider(provider) {
  if (provider === "openrouter") return ((state.aiGen && state.aiGen.openrouterModel) || "auto").trim();
  if (provider === "gemini") return ((state.aiGen && state.aiGen.geminiModel) || "auto").trim();
  if (provider === "termux") return ((state.aiGen && state.aiGen.termuxModel) || "local-model").trim();
  return "offline";
}

function findModelMeta(provider, modelId) {
  if (!modelId || modelId === "auto") return null;
  const list = getScannedModelsForProvider(provider);
  return list.find((m) => m.id === modelId) || null;
}

function getActiveAiCapabilities(overrideProvider = null) {
  const eng = overrideProvider || (state.aiGen && state.aiGen.engine) || "offline";
  if (eng === "offline") {
    return { provider: "offline", modelId: "Offline", hasKey: false, cue: true, chat: true, vision: false, audio: false, note: "Mode Offline Instan" };
  }
  if (eng === "termux") {
    const m = getSelectedModelIdForProvider("termux");
    return { provider: "termux", modelId: m, hasKey: true, cue: true, chat: true, vision: false, audio: false, note: "Termux Lokal (Teks)" };
  }
  const hasKey = !!getAiProviderKey(eng);
  const chosen = getSelectedModelIdForProvider(eng);
  if (eng === "gemini") {
    const effId = chosen !== "auto" ? chosen : (geminiLastWorkingModel || (geminiDiscoveredModels[0] && geminiDiscoveredModels[0].id) || "gemini-flash-latest");
    const meta = findModelMeta("gemini", effId);
    return {
      provider: "gemini",
      modelId: chosen === "auto" ? `Auto (${effId})` : effId,
      rawModelId: effId,
      hasKey,
      cue: hasKey,
      chat: hasKey,
      vision: hasKey && (meta ? meta.vision !== false : true),
      audio: hasKey && (meta ? meta.audio !== false : true),
      free: true
    };
  }
  // OpenRouter.ai
  const list = getScannedModelsForProvider("openrouter");
  const effId = chosen !== "auto" ? chosen : (openrouterLastWorkingModel || (list[0] && list[0].id) || "google/gemini-2.5-flash");
  const meta = findModelMeta("openrouter", effId);
  const idLow = effId.toLowerCase();
  const inferredVision = meta ? !!meta.vision : /(gemini|gpt-4o|gpt-4\.1|claude-3|claude-4|vl|vision|pixtral|llava|qwen.*vl)/i.test(idLow);
  const inferredAudio = meta ? !!meta.audio : /(gemini-2|gemini-1\.5|gemini-flash|gpt-4o-audio)/i.test(idLow);
  return {
    provider: "openrouter",
    modelId: chosen === "auto" ? `Auto (${effId})` : effId,
    rawModelId: effId,
    hasKey,
    cue: hasKey,
    chat: hasKey,
    vision: hasKey && inferredVision,
    audio: hasKey && inferredAudio,
    free: meta ? !!meta.free : idLow.endsWith(":free")
  };
}

function recordAiTelemetry(ev) {
  if (typeof aiTelemetry === "undefined") return;
  aiTelemetry.lastStatus = ev.status || "idle";
  if (ev.provider) aiTelemetry.lastProvider = ev.provider;
  if (ev.model) aiTelemetry.lastModel = ev.model;
  if (ev.feature) aiTelemetry.lastFeature = ev.feature;
  aiTelemetry.lastUpdatedAt = Date.now();
  if (Number.isFinite(ev.latencyMs) && ev.latencyMs > 0) {
    aiTelemetry.lastLatencyMs = Math.round(ev.latencyMs);
    if (ev.status === "ok") {
      aiTelemetry.totalLatencyMs += ev.latencyMs;
      aiTelemetry.latencyCount++;
    }
  }
  if (ev.status === "ok") {
    aiTelemetry.okCount++;
    aiTelemetry.lastHttpCode = 200;
    aiTelemetry.lastErrorMsg = "";
  } else if (ev.status === "fallback") {
    aiTelemetry.fallbackCount++;
    aiTelemetry.lastHttpCode = ev.httpStatus || 0;
    aiTelemetry.lastErrorMsg = String(ev.error || "").slice(0, 160);
  } else if (ev.status === "timeout" || ev.status === "error") {
    aiTelemetry.failCount++;
    aiTelemetry.lastHttpCode = ev.httpStatus || 0;
    aiTelemetry.lastErrorMsg = String(ev.error || "").slice(0, 160);
  }
  if (ev.tokensIn) aiTelemetry.estTokensIn += Math.round(ev.tokensIn);
  if (ev.tokensOut) aiTelemetry.estTokensOut += Math.round(ev.tokensOut);

  if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") {
    renderAiDiagnosticCard();
  }
}

function formatHttpErrorHuman(status, provider, modelId, rawBody = "") {
  const b = String(rawBody || "").replace(/\s+/g, " ").trim().slice(0, 110);
  if (status === 400) return `HTTP 400 (${modelId}): Request/format (Vision/Audio/JSON) ditolak model.${b ? " " + b : ""}`;
  if (status === 401 || status === 403) return `HTTP ${status}: API Key ${getAiProviderLabel(provider)} salah atau tidak punya izin.`;
  if (status === 402) return `HTTP 402 (${getAiProviderLabel(provider)}): Saldo/kredit habis — pilih model :free atau isi kredit.`;
  if (status === 404) return `HTTP 404 (${modelId}): Model tidak ditemukan / sudah pensiun. Tekan ↻ Scan Model.`;
  if (status === 429) return `HTTP 429 (${modelId}): Kena batas kuota/rate limit — coba ganti model lain dari hasil scan.`;
  return `HTTP ${status} (${modelId})${b ? ": " + b : ""}`;
}

function scoreGeminiModelName(id) {
  const s = String(id || "").toLowerCase();
  let sc = 0;
  if (s === "gemini-flash-latest") sc += 500;
  const mVer = s.match(/gemini-(\d+(?:\.\d+)?)/);
  if (mVer) sc += parseFloat(mVer[1]) * 120;
  if (s.includes("flash")) sc += 80;
  if (s.includes("flash-lite") || s.includes("lite")) sc += 25;
  if (s.includes("pro")) sc += 15;
  if (s.includes("preview") || s.includes("exp")) sc -= 8;
  if (s.includes("-001") || s.includes("-002") || /\-\d{3}$/.test(s)) sc -= 12;
  return sc;
}

function scoreOpenRouterModel(m) {
  const id = String(m.id || "").toLowerCase();
  let sc = 0;
  if (m.free) sc += 250;
  if (id.includes("gemini-2.5-flash") || id.includes("gemini-2.0-flash")) sc += 180;
  if (id.includes("gpt-4o-mini") || id.includes("gpt-4.1-mini")) sc += 150;
  if (id.includes("deepseek")) sc += 130;
  if (id.includes("qwen")) sc += 110;
  if (id.includes("llama")) sc += 95;
  if (m.vision) sc += 35;
  if (m.audio) sc += 30;
  if (id.includes("flash") || id.includes("mini") || id.includes("lite")) sc += 40;
  return sc;
}

function populateUniversalModelSelect() {
  const sel = $("#aiModelSelect");
  if (!sel) return;
  const eng = (state.aiGen && state.aiGen.engine) || "offline";
  if (eng !== "gemini" && eng !== "openrouter") return;

  const filterMode = (state.aiGen && state.aiGen.modelFilter) || "all";
  const q = String(aiModelSearchQuery || "").trim().toLowerCase();
  const want = getSelectedModelIdForProvider(eng);
  const fullList = getScannedModelsForProvider(eng);

  const filtered = fullList.filter((m) => {
    if (filterMode === "free" && !m.free) return false;
    if (filterMode === "vision" && !m.vision) return false;
    if (filterMode === "audio" && !m.audio) return false;
    if (q) {
      const hay = `${m.id} ${m.name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  sel.innerHTML = "";
  sel.add(new Option(`⚡ Otomatis (${eng === "openrouter" ? "Cepat/Gratis" : "Flash Aktif"})`, "auto"));
  filtered.forEach((m) => {
    const tags = [
      m.free ? "FREE" : "",
      m.vision ? "👁" : "",
      m.audio ? "🎙" : ""
    ].filter(Boolean).join(" ");
    const label = tags ? `${m.id}  [${tags}]` : m.id;
    sel.add(new Option(label, m.id));
  });

  if (want !== "auto" && !filtered.some((m) => m.id === want)) {
    const orig = fullList.find((m) => m.id === want);
    sel.add(new Option((orig ? `${orig.id} (Tersimpan)` : `${want} (Manual)`), want));
  }
  sel.value = want;

  const cntEl = $("#aiModelCountTxt");
  if (cntEl) {
    const scannedCnt = eng === "openrouter" ? openrouterDiscoveredModels.length : geminiDiscoveredModels.length;
    cntEl.textContent = scannedCnt > 0
      ? `Menampilkan ${filtered.length} dari ${scannedCnt} model hasil scan`
      : `Daftar bawaan (${filtered.length}) · tekan ↻ Scan Model`;
  }
}

async function scanModelsForActiveProvider(showMsg = true) {
  const eng = (state.aiGen && state.aiGen.engine) || "offline";
  if (eng === "openrouter") return fetchAvailableOpenRouterModels(showMsg);
  if (eng === "gemini") return fetchAvailableGeminiModels(getAiProviderKey("gemini"), showMsg);
  if (showMsg) showToast("Pilih mesin Gemini Native atau OpenRouter.ai dulu untuk scan model.", "warn");
  return [];
}

async function fetchAvailableGeminiModels(apiKey, showMsg = false) {
  if (!apiKey) {
    if (showMsg) showToast("Tempel API Key Gemini dulu.", "warn");
    return [];
  }
  const infoEl = $("#aiHubQuickStatus");
  if (showMsg && infoEl) infoEl.textContent = "⏳ Memindai daftar model Gemini dari Google AI Studio...";
  try {
    const ctrlM = new AbortController();
    const tM = setTimeout(() => ctrlM.abort(), Math.min(20000, getAiTimeoutMs()));
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, { signal: ctrlM.signal });
    clearTimeout(tM);
    if (!res.ok) {
      const errTxt = await res.text().catch(() => "");
      throw new Error(formatHttpErrorHuman(res.status, "gemini", "models", errTxt));
    }
    const data = await res.json();
    const badRe = /(embedding|imagen|veo|tts|robotics|computer-use|deep-research|aqa|gemma|learnlm|image-generation)/i;
    const list = (Array.isArray(data.models) ? data.models : [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((id) => /^gemini-/i.test(id) && !badRe.test(id));
    list.sort((a, b) => scoreGeminiModelName(b) - scoreGeminiModelName(a));
    const uniq = Array.from(new Set(list));
    geminiDiscoveredModels = uniq.map((id) => ({
      id,
      name: id,
      free: true,
      vision: true,
      audio: !/1\.0/.test(id)
    }));
    saveCachedAiModels("gemini", geminiDiscoveredModels);
    populateUniversalModelSelect();
    if (infoEl) {
      infoEl.textContent = geminiDiscoveredModels.length
        ? `✓ Scan Gemini: ${geminiDiscoveredModels.length} model aktif (teratas: ${geminiDiscoveredModels[0].id}). Silakan pilih manual.`
        : "Tidak ada model generateContent ditemukan pada API Key ini.";
    }
    if (showMsg) showToast(`✓ ${geminiDiscoveredModels.length} model Gemini siap dipilih manual!`, "ok");
    if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
    return geminiDiscoveredModels;
  } catch (err) {
    const msg = (err && err.name === "AbortError") ? "Scan model Gemini timeout." : (err.message || String(err));
    if (infoEl) infoEl.textContent = "⚠ " + msg;
    if (showMsg) showToast("Gagal scan Gemini: " + msg, "bad");
    return [];
  }
}

async function fetchAvailableOpenRouterModels(showMsg = false) {
  const apiKey = getAiProviderKey("openrouter");
  const infoEl = $("#aiHubQuickStatus");
  if (showMsg && infoEl) infoEl.textContent = "⏳ Memindai daftar model dari OpenRouter.ai...";
  try {
    const ctrlO = new AbortController();
    const tO = setTimeout(() => ctrlO.abort(), Math.min(25000, getAiTimeoutMs()));
    const headers = { "Accept": "application/json" };
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
    const res = await fetch("https://openrouter.ai/api/v1/models", { headers, signal: ctrlO.signal });
    clearTimeout(tO);
    if (!res.ok) {
      const errTxt = await res.text().catch(() => "");
      throw new Error(formatHttpErrorHuman(res.status, "openrouter", "models", errTxt));
    }
    const data = await res.json();
    const rawArr = Array.isArray(data && data.data) ? data.data : [];
    const parsed = rawArr
      .filter((m) => m && m.id && !/embedding|whisper|tts|moderation/i.test(m.id))
      .map((m) => {
        const id = String(m.id);
        const pricing = m.pricing || {};
        const pPrompt = parseFloat(pricing.prompt);
        const pComp = parseFloat(pricing.completion);
        const isFree = id.endsWith(":free") || (pPrompt === 0 && pComp === 0);
        const arch = m.architecture || {};
        const inMods = Array.isArray(arch.input_modalities)
          ? arch.input_modalities.map((x) => String(x).toLowerCase())
          : String(arch.modality || "").toLowerCase().split(/[^a-z]+/);
        const vision = inMods.includes("image") || /vision|vl|gpt-4o|gemini-2|gemini-1\.5|claude-3|claude-4/i.test(id);
        const audio = inMods.includes("audio") || /audio|gemini-2|gemini-1\.5/i.test(id);
        return {
          id,
          name: String(m.name || id).slice(0, 64),
          free: isFree,
          vision,
          audio,
          ctx: Number(m.context_length || 0)
        };
      });
    parsed.sort((a, b) => scoreOpenRouterModel(b) - scoreOpenRouterModel(a));
    openrouterDiscoveredModels = parsed;
    saveCachedAiModels("openrouter", openrouterDiscoveredModels);
    populateUniversalModelSelect();
    const freeCnt = parsed.filter((x) => x.free).length;
    const visCnt = parsed.filter((x) => x.vision).length;
    if (infoEl) {
      infoEl.textContent = `✓ Scan OpenRouter: ${parsed.length} model (${freeCnt} gratis · ${visCnt} Vision). Pilih manual di dropdown!`;
    }
    if (showMsg) showToast(`✓ ${parsed.length} model OpenRouter dimuat (${freeCnt} gratis)!`, "ok");
    if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
    return openrouterDiscoveredModels;
  } catch (err) {
    const msg = (err && err.name === "AbortError") ? "Scan model OpenRouter timeout." : (err.message || String(err));
    if (infoEl) infoEl.textContent = "⚠ " + msg;
    if (showMsg) showToast("Gagal scan OpenRouter: " + msg, "bad");
    return [];
  }
}

/* ============================================================================
   UNIFIED AI CALLER: callUniversalAiChat(opts)
   Supports: Gemini Native | OpenRouter.ai | Termux Lokal
   ============================================================================ */
async function callSingleGeminiUniversal(apiKey, modelId, opts, useJsonMime) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const userParts = [{ text: opts.userPrompt }];
  if (opts.imageBase64) userParts.push({ inlineData: { mimeType: opts.imageMime || "image/jpeg", data: opts.imageBase64 } });
  if (opts.audioBase64) userParts.push({ inlineData: { mimeType: opts.audioMime || "audio/wav", data: opts.audioBase64 } });

  const genCfg = { temperature: opts.temperature ?? 0.35 };
  if (opts.maxTokens) genCfg.maxOutputTokens = opts.maxTokens;
  if (useJsonMime && opts.expectJson) genCfg.responseMimeType = "application/json";

  const bodyObj = { contents: [{ role: "user", parts: userParts }], generationConfig: genCfg };
  if (opts.systemPrompt) bodyObj.systemInstruction = { parts: [{ text: opts.systemPrompt }] };

  const res = await fetch(url, {
    method: "POST",
    signal: opts._signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bodyObj)
  });
  if (!res.ok) {
    const rawBody = await res.text().catch(() => "");
    const err = new Error(formatHttpErrorHuman(res.status, "gemini", modelId, rawBody));
    err.httpStatus = res.status;
    err.rawBody = rawBody;
    throw err;
  }
  const data = await res.json();
  const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && Array.isArray(data.candidates[0].content.parts))
    ? data.candidates[0].content.parts : [];
  let textOut = "";
  let reasoningOut = "";
  parts.forEach((pt) => {
    if (!pt || typeof pt.text !== "string") return;
    if (pt.thought) reasoningOut += (reasoningOut ? "\n" : "") + pt.text;
    else textOut += pt.text;
  });
  if (!textOut.trim()) throw new Error(`Respons Gemini kosong (${modelId}).`);
  const usage = data && data.usageMetadata;
  return {
    text: textOut.trim(),
    reasoning: reasoningOut.trim(),
    model: modelId,
    provider: "gemini",
    tokensIn: (usage && usage.promptTokenCount) || Math.round((opts.userPrompt.length + (opts.systemPrompt || "").length) / 4),
    tokensOut: (usage && usage.candidatesTokenCount) || Math.round(textOut.length / 4)
  };
}

async function callSingleOpenRouterUniversal(apiKey, modelId, opts) {
  const url = "https://openrouter.ai/api/v1/chat/completions";
  const messages = [];
  if (opts.systemPrompt) messages.push({ role: "system", content: opts.systemPrompt });

  if (opts.imageBase64 || opts.audioBase64) {
    const contentArr = [{ type: "text", text: opts.userPrompt }];
    if (opts.imageBase64) {
      contentArr.push({
        type: "image_url",
        image_url: { url: `data:${opts.imageMime || "image/jpeg"};base64,${opts.imageBase64}` }
      });
    }
    if (opts.audioBase64) {
      contentArr.push({
        type: "input_audio",
        input_audio: { data: opts.audioBase64, format: "wav" }
      });
    }
    messages.push({ role: "user", content: contentArr });
  } else {
    messages.push({ role: "user", content: opts.userPrompt });
  }

  const bodyObj = {
    model: modelId,
    temperature: opts.temperature ?? 0.35,
    messages
  };
  if (opts.maxTokens) bodyObj.max_tokens = opts.maxTokens;

  const res = await fetch(url, {
    method: "POST",
    signal: opts._signal,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": "https://zaskia3d.local",
      "X-Title": "Zaskia3D Stage Lighting"
    },
    body: JSON.stringify(bodyObj)
  });
  if (!res.ok) {
    const rawBody = await res.text().catch(() => "");
    const err = new Error(formatHttpErrorHuman(res.status, "openrouter", modelId, rawBody));
    err.httpStatus = res.status;
    err.rawBody = rawBody;
    throw err;
  }
  const data = await res.json();
  const choice = data && data.choices && data.choices[0];
  const msg = choice && choice.message;
  let textOut = "";
  if (msg) {
    if (typeof msg.content === "string") textOut = msg.content;
    else if (Array.isArray(msg.content)) textOut = msg.content.map((p) => (p && p.text) || "").join("");
  }
  let reasoningOut = "";
  if (msg) {
    if (typeof msg.reasoning === "string" && msg.reasoning.trim()) reasoningOut = msg.reasoning.trim();
    else if (typeof msg.reasoning_content === "string" && msg.reasoning_content.trim()) reasoningOut = msg.reasoning_content.trim();
    else if (Array.isArray(msg.reasoning_details)) {
      reasoningOut = msg.reasoning_details.map((r) => (r && (r.text || r.summary)) || "").filter(Boolean).join("\n");
    }
  }
  // Extract inline <think>...</think> tags if model puts reasoning inside content
  const thinkMatch = textOut.match(/<think>([\s\S]*?)<\/think>/i);
  if (thinkMatch) {
    if (!reasoningOut) reasoningOut = thinkMatch[1].trim();
    textOut = textOut.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  }
  if (!textOut.trim()) throw new Error(`Respons OpenRouter kosong (${modelId}).`);
  const usage = data && data.usage;
  return {
    text: textOut.trim(),
    reasoning: reasoningOut.trim(),
    model: (data && data.model) || modelId,
    provider: "openrouter",
    tokensIn: (usage && usage.prompt_tokens) || Math.round((opts.userPrompt.length + (opts.systemPrompt || "").length) / 4),
    tokensOut: (usage && usage.completion_tokens) || Math.round(textOut.length / 4)
  };
}

async function callTermuxUniversal(opts) {
  const url = ((state.aiGen && state.aiGen.termuxUrl) || "http://127.0.0.1:8080/v1/chat/completions").trim();
  const model = ((state.aiGen && state.aiGen.termuxModel) || "local-model").trim();
  const messages = [];
  if (opts.systemPrompt) messages.push({ role: "system", content: opts.systemPrompt });
  messages.push({ role: "user", content: opts.userPrompt });

  const res = await fetch(url, {
    method: "POST",
    signal: opts._signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, temperature: opts.temperature ?? 0.35, messages })
  });
  if (!res.ok) {
    const err = new Error(`Server Termux HTTP ${res.status}. Pastikan llama-server aktif.`);
    err.httpStatus = res.status;
    throw err;
  }
  const data = await res.json();
  const msg = data && data.choices && data.choices[0] && data.choices[0].message;
  let textOut = (msg && msg.content) ? String(msg.content) : "";
  let reasoningOut = (msg && (msg.reasoning_content || msg.reasoning)) ? String(msg.reasoning_content || msg.reasoning) : "";
  const thinkMatch = textOut.match(/<think>([\s\S]*?)<\/think>/i);
  if (thinkMatch) {
    if (!reasoningOut) reasoningOut = thinkMatch[1].trim();
    textOut = textOut.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  }
  if (!textOut.trim()) throw new Error("Respons Termux LLM kosong.");
  return {
    text: textOut.trim(),
    reasoning: reasoningOut.trim(),
    model: `Termux (${model})`,
    provider: "termux",
    tokensIn: Math.round((opts.userPrompt.length + (opts.systemPrompt || "").length) / 4),
    tokensOut: Math.round(textOut.length / 4)
  };
}

async function callUniversalAiChat(opts) {
  const provider = opts.provider || getActiveOnlineProvider();
  const feature = opts.feature || "AI";
  const timeoutMs = opts.timeoutMs || getAiTimeoutMs();
  const tStart = performance.now();

  if (provider === "offline") {
    throw new Error("Mesin AI sedang di mode Offline. Pilih Gemini Native atau OpenRouter.ai di Tab AI.");
  }

  // Combined AbortController: manual timeout + optional external cancel signal
  const ctrl = new AbortController();
  let timedOut = false;
  const tId = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);
  const onExtAbort = () => ctrl.abort();
  if (opts.externalSignal) {
    if (opts.externalSignal.aborted) ctrl.abort();
    else opts.externalSignal.addEventListener("abort", onExtAbort, { once: true });
  }

  const callOpts = Object.assign({}, opts, { _signal: ctrl.signal });

  try {
    // 1. TERMUX LOKAL
    if (provider === "termux") {
      if (opts.imageBase64 || opts.audioBase64) {
        throw new Error("Server Termux lokal hanya mendukung teks. Pilih Gemini / OpenRouter untuk Foto/Audio.");
      }
      if (typeof opts.onStep === "function") opts.onStep(`Menghubungi Termux LLM (${getSelectedModelIdForProvider("termux")})...`);
      const out = await callTermuxUniversal(callOpts);
      const lat = performance.now() - tStart;
      recordAiTelemetry({ status: "ok", provider: "termux", model: out.model, feature, latencyMs: lat, tokensIn: out.tokensIn, tokensOut: out.tokensOut });
      return Object.assign(out, { latencyMs: lat });
    }

    // 2. OPENROUTER.AI
    if (provider === "openrouter") {
      const apiKey = getAiProviderKey("openrouter");
      if (!apiKey) throw new Error("API Key OpenRouter belum diisi di Tab AI.");
      try { localStorage.setItem(OPENROUTER_KEY_STORAGE, apiKey); } catch (e) {}

      const chosen = getSelectedModelIdForProvider("openrouter");
      let candidates;
      if (chosen !== "auto") {
        // Hormati pilihan manual pengguna sepenuhnya!
        const meta = findModelMeta("openrouter", chosen);
        if (opts.imageBase64 && meta && meta.vision === false) {
          const e = new Error(`Model "${chosen}" tidak mendukung gambar (Vision). Pilih model bertanda 👁 di Tab AI.`);
          e.httpStatus = 400;
          throw e;
        }
        if (opts.audioBase64 && meta && meta.audio === false) {
          const e = new Error(`Model "${chosen}" tidak mendukung input audio WAV. Pilih model bertanda 🎙 (misal google/gemini-2.5-flash) di Tab AI.`);
          e.httpStatus = 400;
          throw e;
        }
        candidates = [chosen];
      } else {
        const scanned = getScannedModelsForProvider("openrouter");
        const compat = scanned.filter((m) => (!opts.imageBase64 || m.vision) && (!opts.audioBase64 || m.audio));
        const lastMeta = openrouterLastWorkingModel ? findModelMeta("openrouter", openrouterLastWorkingModel) : null;
        const lastVisionOk = !opts.imageBase64 || (lastMeta ? !!lastMeta.vision : /(gemini|gpt-4o|gpt-4\.1|claude-3|claude-4|vl|vision)/i.test(openrouterLastWorkingModel));
        const lastAudioOk = !opts.audioBase64 || (lastMeta ? !!lastMeta.audio : /(gemini-2|gemini-1\.5|gemini-flash|gpt-4o-audio)/i.test(openrouterLastWorkingModel));
        const pool = [
          (lastVisionOk && lastAudioOk) ? openrouterLastWorkingModel : "",
          ...compat.slice(0, 4).map((m) => m.id),
          "google/gemini-2.5-flash",
          "google/gemini-2.5-flash-lite"
        ].filter(Boolean);
        candidates = Array.from(new Set(pool)).slice(0, 3);
      }

      let lastErr = null;
      for (let i = 0; i < candidates.length; i++) {
        const mId = candidates[i];
        if (typeof opts.onStep === "function") {
          opts.onStep(i === 0 ? `Menghubungi OpenRouter (${mId})...` : `Mencoba cadangan OpenRouter (${mId})...`);
        }
        try {
          const out = await callSingleOpenRouterUniversal(apiKey, mId, callOpts);
          openrouterLastWorkingModel = mId;
          const lat = performance.now() - tStart;
          recordAiTelemetry({ status: "ok", provider: "openrouter", model: out.model, feature, latencyMs: lat, tokensIn: out.tokensIn, tokensOut: out.tokensOut });
          return Object.assign(out, { latencyMs: lat });
        } catch (err) {
          lastErr = err;
          if (err && err.name === "AbortError") throw err;
          const st = err && err.httpStatus;
          if (chosen !== "auto" || st === 401 || st === 402 || st === 403) throw err;
        }
      }
      throw lastErr || new Error("Gagal menghubungi OpenRouter.ai");
    }

    // 3. GEMINI NATIVE
    const apiKey = getAiProviderKey("gemini");
    if (!apiKey) throw new Error("API Key Gemini belum diisi di Tab AI.");
    try { localStorage.setItem(GEMINI_KEY_STORAGE, apiKey); } catch (e) {}

    const chosen = getSelectedModelIdForProvider("gemini");
    let candidates;
    if (chosen !== "auto") {
      candidates = [chosen];
    } else {
      if (!geminiDiscoveredModels.length) {
        if (typeof opts.onStep === "function") opts.onStep("Memindai model Gemini aktif...");
        await fetchAvailableGeminiModels(apiKey, false);
      }
      const pool = [
        geminiLastWorkingModel,
        ...geminiDiscoveredModels.slice(0, 4).map((m) => m.id),
        "gemini-flash-latest",
        "gemini-flash-lite-latest",
        "gemini-2.5-flash-lite"
      ].filter(Boolean);
      candidates = Array.from(new Set(pool)).slice(0, 4);
    }

    let lastErr = null;
    for (let i = 0; i < candidates.length; i++) {
      const mId = candidates[i];
      if (typeof opts.onStep === "function") {
        opts.onStep(i === 0 ? `Menghubungi Gemini (${mId})...` : `Mencoba cadangan Gemini (${mId})...`);
      }
      try {
        const out = await callSingleGeminiUniversal(apiKey, mId, callOpts, true);
        geminiLastWorkingModel = mId;
        const lat = performance.now() - tStart;
        recordAiTelemetry({ status: "ok", provider: "gemini", model: mId, feature, latencyMs: lat, tokensIn: out.tokensIn, tokensOut: out.tokensOut });
        return Object.assign(out, { latencyMs: lat });
      } catch (err) {
        lastErr = err;
        if (err && err.name === "AbortError") throw err;
        const st = err && err.httpStatus;
        const body = String((err && err.rawBody) || "").toLowerCase();
        if (st === 400 && body.includes("responsemimetype") && opts.expectJson) {
          try {
            const out2 = await callSingleGeminiUniversal(apiKey, mId, callOpts, false);
            geminiLastWorkingModel = mId;
            const lat = performance.now() - tStart;
            recordAiTelemetry({ status: "ok", provider: "gemini", model: mId, feature, latencyMs: lat, tokensIn: out2.tokensIn, tokensOut: out2.tokensOut });
            return Object.assign(out2, { latencyMs: lat });
          } catch (err2) { lastErr = err2; }
        }
        if (chosen !== "auto" || st === 401 || st === 403) throw err;
        const canFb = st === 404 || st === 429 || body.includes("no longer available") || body.includes("not found");
        if (!canFb) throw err;
      }
    }
    throw lastErr || new Error("Semua model Gemini gagal dihubungi.");
  } catch (err) {
    const lat = performance.now() - tStart;
    if (err && err.name === "AbortError") {
      const msg = timedOut
        ? `Timeout >${Math.round(timeoutMs / 1000)} dtk (${getAiProviderLabel(provider)}). Coba naikkan Timeout atau pilih model lebih cepat.`
        : "Permintaan AI dibatalkan.";
      const e2 = new Error(msg);
      e2.name = "AbortError";
      e2.isTimeout = timedOut;
      if (timedOut) {
        recordAiTelemetry({ status: "timeout", provider, model: getSelectedModelIdForProvider(provider), feature, latencyMs: lat, httpStatus: 0, error: msg });
      }
      throw e2;
    }
    recordAiTelemetry({
      status: opts.countsAsFallback ? "fallback" : "error",
      provider,
      model: getSelectedModelIdForProvider(provider),
      feature,
      latencyMs: lat,
      httpStatus: (err && err.httpStatus) || 0,
      error: (err && err.message) ? err.message : String(err)
    });
    throw err;
  } finally {
    clearTimeout(tId);
    if (opts.externalSignal) {
      try { opts.externalSignal.removeEventListener("abort", onExtAbort); } catch (e) {}
    }
  }
}

async function testActiveAiModelConnection() {
  if (aiHubTesting) return;
  const eng = (state.aiGen && state.aiGen.engine) || "offline";
  const stEl = $("#aiHubQuickStatus");
  if (eng === "offline") {
    showToast("Pilih Gemini Native, OpenRouter.ai, atau Termux Lokal dulu untuk tes koneksi.", "warn");
    return;
  }
  aiHubTesting = true;
  if ($("#btnAiTestModel")) $("#btnAiTestModel").disabled = true;
  if ($("#btnIndAiTest")) $("#btnIndAiTest").disabled = true;
  if (stEl) stEl.textContent = `⚡ Mengetes ${getAiProviderLabel(eng)} (${getSelectedModelIdForProvider(eng)})...`;

  try {
    const out = await callUniversalAiChat({
      provider: eng,
      feature: "Tes Model",
      systemPrompt: "Balas hanya kata: OK",
      userPrompt: "Tes koneksi",
      temperature: 0,
      maxTokens: 1024
    });
    const sec = (out.latencyMs / 1000).toFixed(2);
    const caps = getActiveAiCapabilities();
    const capTags = [caps.vision ? "👁 Vision" : "Teks", caps.audio ? "🎙 Audio" : ""].filter(Boolean).join(" · ");
    const okMsg = `✓ OK · ${sec} dtk · ${out.model} (${capTags})`;
    if (stEl) stEl.textContent = okMsg;
    pushSystemLog(`Tes AI ${okMsg}`);
    showToast(okMsg, "ok");
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err);
    if (stEl) stEl.textContent = `✕ ${msg}`;
    pushSystemLog(`Tes AI Gagal: ${msg}`);
    showToast("Tes AI Gagal: " + msg, "bad");
  } finally {
    aiHubTesting = false;
    if ($("#btnAiTestModel")) $("#btnAiTestModel").disabled = false;
    if ($("#btnIndAiTest")) $("#btnIndAiTest").disabled = false;
    if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
  }
}

function syncAiGenUI() {
  const ag = state.aiGen || { engine: "offline", timeoutSec: 30, modelFilter: "all" };
  const eng = ag.engine || "offline";
  if ($("#aiGenEngine")) $("#aiGenEngine").value = eng;
  if ($("#aiTimeoutSec")) $("#aiTimeoutSec").value = String(ag.timeoutSec || 30);

  const isCloud = (eng === "gemini" || eng === "openrouter");
  if ($("#aiCloudCfgBox")) $("#aiCloudCfgBox").classList.toggle("hidden", !isCloud || liveLocked);
  if ($("#aiGeminiKeyWrap")) $("#aiGeminiKeyWrap").classList.toggle("hidden", eng !== "gemini");
  if ($("#aiOpenRouterKeyWrap")) $("#aiOpenRouterKeyWrap").classList.toggle("hidden", eng !== "openrouter");
  if ($("#aiTermuxCfgBox")) $("#aiTermuxCfgBox").classList.toggle("hidden", eng !== "termux" || liveLocked);
  if ($("#aiTimeoutRow")) $("#aiTimeoutRow").classList.toggle("hidden", eng === "offline" || liveLocked);

  $$(".ai-mfilter-btn").forEach((b) => {
    const act = (b.dataset.mfilter === (ag.modelFilter || "all"));
    b.setAttribute("aria-pressed", String(act));
  });

  if (isCloud) populateUniversalModelSelect();
  if ($("#aiTermuxUrl")) $("#aiTermuxUrl").value = ag.termuxUrl || "http://127.0.0.1:8080/v1/chat/completions";
  if ($("#aiTermuxModel")) $("#aiTermuxModel").value = ag.termuxModel || "local-model";

  const gKeyInp = $("#aiGeminiKey");
  if (gKeyInp && !gKeyInp.value) {
    try { gKeyInp.value = localStorage.getItem(GEMINI_KEY_STORAGE) || ""; } catch (e) {}
  }
  const oKeyInp = $("#aiOpenRouterKey");
  if (oKeyInp && !oKeyInp.value) {
    try { oKeyInp.value = localStorage.getItem(OPENROUTER_KEY_STORAGE) || ""; } catch (e) {}
  }

  const bkSel = $("#aiGenTargetBank");
  if (bkSel) {
    const prev = bkSel.value;
    bkSel.innerHTML = "";
    state.cueBanks.forEach((b) => bkSel.add(new Option(`${b.name} (${b.buttons.length})`, b.id)));
    bkSel.value = state.cueBanks.some((b) => b.id === prev) ? prev : state.activeCueBankId;
  }
  if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
}

async function runAiCueGenerator() {
  if (guardLiveLocked("Buat Cue AI")) return;
  const promptText = ($("#aiPromptInput") && $("#aiPromptInput").value || "").trim();
  if (!promptText) {
    showToast("Tulis perintah Cue dulu atau klik salah satu contoh cepat.", "warn");
    return;
  }
  const btn = $("#btnAiGenRun");
  const stEl = $("#aiGenStatus");
  const engine = (state.aiGen && state.aiGen.engine) || "offline";
  if (btn) btn.disabled = true;
  if (stEl) stEl.textContent = engine === "offline" ? "Merakit Cue offline..." : `Menghubungi ${getAiProviderLabel(engine)}...`;

  try {
    let specs;
    if (engine === "offline") {
      specs = generateCueSpecsOffline(promptText);
    } else {
      const out = await callUniversalAiChat({
        provider: engine,
        feature: "AI Cue Generator",
        systemPrompt: buildLlmCueSystemPrompt(),
        userPrompt: promptText,
        temperature: 0.35,
        expectJson: true,
        onStep: (msg) => { if (stEl) stEl.textContent = msg; }
      });
      specs = extractJsonArrayFromLlmText(out.text);
      if ($("#aiHubQuickStatus")) {
        $("#aiHubQuickStatus").textContent = `✓ Terakhir: ${out.model} (${(out.latencyMs / 1000).toFixed(1)} dtk)`;
      }
    }

    if (!Array.isArray(specs) || !specs.length) throw new Error("Tidak ada Cue yang dihasilkan.");

    const targetBankId = ($("#aiGenTargetBank") && $("#aiGenTargetBank").value) || state.activeCueBankId;
    const targetBank = state.cueBanks.find((b) => b.id === targetBankId) || getActiveCueBank();
    const newButtons = materializeAiCueSpecsToButtons(specs);

    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
    newButtons.forEach((b) => targetBank.buttons.push(b));
    state.activeCueBankId = targetBank.id;
    persist(true);
    renderCueList();
    syncAiGenUI();

    const names = newButtons.map((b) => b.name).join(", ");
    if (stEl) stEl.textContent = `✓ ${newButtons.length} tombol dibuat di ${targetBank.name}: ${names}`;
    showToast(`✨ ${newButtons.length} Tombol Cue siap di Tab Cue! (Bisa di-Undo)`, "ok");
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err);
    if (stEl) stEl.textContent = "⚠️ " + msg;
    showToast("Gagal buat Cue: " + msg, "bad");
  } finally {
    if (btn) btn.disabled = false;
  }
}
