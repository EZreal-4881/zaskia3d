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
    const dynamicFx = (hasPat || hasChase) ? {
      patActive: hasPat,
      pp: hasPat ? {
        type: sp.pattern,
        size: safeNum(sp.fxSize, 10, 100, 44),
        period: safeNum(sp.fxPeriod, 0.8, 12, 3.2),
        beats: safeNum(sp.fxBeats, 1, 16, 4),
        spread: safeNum(sp.fxSpread, 0, 100, 25),
        rev: false,
        mirror: true
      } : null,
      chaseActive: hasChase,
      chase: hasChase ? {
        target: "beam",
        dimMode: ["chase_lr", "chase_rl", "wings_in", "wings_out", "odd_even", "sparkle"].includes(sp.chaseMode) ? sp.chaseMode : "wings_out",
        colMode: "none",
        colA: "#ffffff",
        colB: "#00e5ff",
        period: 1.5,
        beats: 2
      } : null
    } : null;

    const mk = (sp.mask && typeof sp.mask === "object") ? sp.mask : {};
    return {
      id: "cb_ai_" + Date.now() + "_" + idx + "_" + Math.floor(Math.random() * 999),
      name: String(sp.name || ("AI Cue " + (idx + 1))).trim().slice(0, 36),
      color: validColors.includes(sp.tagColor) ? sp.tagColor : (sp.aiTag === "drop" ? "rose" : (sp.aiTag === "mc" ? "emerald" : "cyan")),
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
  const s = clean.indexOf("[");
  const e = clean.lastIndexOf("]");
  if (s >= 0 && e > s) clean = clean.slice(s, e + 1);
  const parsed = JSON.parse(clean);
  return Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.cues) ? parsed.cues : [parsed]);
}

let geminiDiscoveredModels = [];
let geminiLastWorkingModel = "";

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

function populateGeminiModelSelect(modelsList) {
  const sel = $("#aiGeminiModel");
  if (!sel) return;
  const want = state.aiGen.geminiModel || "auto";
  sel.innerHTML = "";
  sel.add(new Option("⚡ Otomatis (Aktif)", "auto"));
  const merged = Array.from(new Set([
    ...modelsList,
    "gemini-flash-latest",
    "gemini-flash-lite-latest",
    "gemini-2.5-flash-lite"
  ].filter(Boolean)));
  merged.forEach((id) => sel.add(new Option(id, id)));
  if (want !== "auto" && !merged.includes(want)) sel.add(new Option(want, want));
  sel.value = want;
}

async function fetchAvailableGeminiModels(apiKey, showMsg = false) {
  if (!apiKey) {
    if (showMsg) showToast("Tempel API Key Gemini dulu.", "warn");
    return [];
  }
  const infoEl = $("#aiGeminiModelInfo");
  if (showMsg && infoEl) infoEl.textContent = "Mengecek model aktif dari Google AI Studio...";
  try {
    const ctrlM = new AbortController();
    const tM = setTimeout(() => ctrlM.abort(), 10000);
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, { signal: ctrlM.signal });
    clearTimeout(tM);
    if (!res.ok) {
      const errTxt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${errTxt.slice(0, 90)}`);
    }
    const data = await res.json();
    const badRe = /(embedding|imagen|veo|tts|audio|robotics|computer-use|deep-research|aqa|gemma|learnlm|image)/i;
    const list = (Array.isArray(data.models) ? data.models : [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((id) => /^gemini-/i.test(id) && !badRe.test(id));
    list.sort((a, b) => scoreGeminiModelName(b) - scoreGeminiModelName(a));
    geminiDiscoveredModels = Array.from(new Set(list));
    populateGeminiModelSelect(geminiDiscoveredModels);
    if (infoEl) {
      infoEl.textContent = geminiDiscoveredModels.length
        ? `✓ Ditemukan ${geminiDiscoveredModels.length} model aktif (teratas: ${geminiDiscoveredModels[0]}).`
        : "Tidak ada model generateContent ditemukan pada API Key ini.";
    }
    if (showMsg) showToast(`✓ ${geminiDiscoveredModels.length} model Gemini aktif dimuat.`, "ok");
    return geminiDiscoveredModels;
  } catch (err) {
    if (infoEl) infoEl.textContent = "Gagal cek daftar model: " + (err.message || err);
    if (showMsg) showToast("Gagal cek model: " + (err.message || err), "bad");
    return [];
  }
}

async function callSingleGeminiModel(apiKey, modelId, promptText, useJsonMime = true) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const genCfg = { temperature: 0.4 };
  if (useJsonMime) genCfg.responseMimeType = "application/json";
  const ctrlG = new AbortController();
  const tG = setTimeout(() => ctrlG.abort(), 14000);
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      signal: ctrlG.signal,
      headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildLlmCueSystemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      generationConfig: genCfg
    })
    });
  } catch (err) {
    if (err && err.name === "AbortError") throw new Error(`Timeout >14 dtk (${modelId})`);
    throw err;
  } finally {
    clearTimeout(tG);
  }
  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    const e = new Error(`Gemini API HTTP ${res.status} (${modelId}). ${errTxt.slice(0, 140)}`);
    e.httpStatus = res.status;
    e.rawBody = errTxt;
    throw e;
  }
  const data = await res.json();
  const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
  if (!txt) throw new Error(`Respons Gemini kosong (${modelId}).`);
  return extractJsonArrayFromLlmText(txt);
}

async function generateCueSpecsGemini(promptText) {
  let apiKey = ($("#aiGeminiKey") && $("#aiGeminiKey").value || "").trim();
  if (!apiKey) {
    try { apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim(); } catch (e) {}
  }
  if (!apiKey) throw new Error("API Key Gemini belum diisi. Masukkan API Key atau pakai mode Offline Instan.");
  try { localStorage.setItem(GEMINI_KEY_STORAGE, apiKey); } catch (e) {}

  const chosen = (state.aiGen.geminiModel || "auto").trim();
  if (!geminiDiscoveredModels.length) {
    await fetchAvailableGeminiModels(apiKey, false);
  }

  const fallbackPool = [
    chosen !== "auto" ? chosen : "",
    geminiLastWorkingModel,
    ...geminiDiscoveredModels,
    "gemini-flash-latest",
    "gemini-flash-lite-latest",
    "gemini-2.5-flash-lite"
  ].filter(Boolean);
  const candidates = Array.from(new Set(fallbackPool)).slice(0, 8);

  let lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];
    if ($("#aiGenStatus")) $("#aiGenStatus").textContent = `Menghubungi ${modelId}...`;
    try {
      const specs = await callSingleGeminiModel(apiKey, modelId, promptText, true);
      geminiLastWorkingModel = modelId;
      if ($("#aiGeminiModelInfo")) $("#aiGeminiModelInfo").textContent = `✓ Berhasil terhubung memakai model aktif: ${modelId}`;
      return specs;
    } catch (err) {
      lastErr = err;
      const st = err && err.httpStatus;
      const body = String((err && err.rawBody) || "").toLowerCase();
      // Jika 400 karena responseMimeType tidak didukung model tertentu, coba ulang tanpa responseMimeType
      if (st === 400 && body.includes("responsemimetype")) {
        try {
          const specs2 = await callSingleGeminiModel(apiKey, modelId, promptText, false);
          geminiLastWorkingModel = modelId;
          if ($("#aiGeminiModelInfo")) $("#aiGeminiModelInfo").textContent = `✓ Berhasil terhubung memakai model aktif: ${modelId}`;
          return specs2;
        } catch (err2) { lastErr = err2; }
      }
      // Jika 401/403 (API key salah/ditolak), langsung hentikan
      if (st === 401 || st === 403) throw err;
      // Jika 404 (model tidak tersedia/deprecated) atau 429 dengan limit: 0 pada model tertentu, lanjut ke kandidat berikutnya!
      const canFallback = st === 404 || (st === 429 && (body.includes("limit: 0") || body.includes("free_tier"))) || body.includes("no longer available") || body.includes("not found");
      if (!canFallback) throw err;
    }
  }
  throw lastErr || new Error("Semua model Gemini gagal dihubungi.");
}

async function generateCueSpecsTermux(promptText) {
  const url = (state.aiGen.termuxUrl || "http://127.0.0.1:8080/v1/chat/completions").trim();
  const model = (state.aiGen.termuxModel || "local-model").trim();
  const ctrlT = new AbortController();
  const tT = setTimeout(() => ctrlT.abort(), 18000);
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      signal: ctrlT.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        messages: [
          { role: "system", content: buildLlmCueSystemPrompt() },
          { role: "user", content: promptText }
        ]
      })
    });
  } catch (err) {
    if (err && err.name === "AbortError") throw new Error("Timeout >18 dtk ke server Termux LLM.");
    throw err;
  } finally {
    clearTimeout(tT);
  }
  if (!res.ok) throw new Error(`Server Termux HTTP ${res.status}. Pastikan llama-server aktif.`);
  const data = await res.json();
  const txt = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!txt) throw new Error("Respons Termux LLM kosong.");
  return extractJsonArrayFromLlmText(txt);
}

function syncAiGenUI() {
  const ag = state.aiGen || { engine: "offline" };
  if ($("#aiGenEngine")) $("#aiGenEngine").value = ag.engine;
  if ($("#aiGeminiCfgBox")) $("#aiGeminiCfgBox").classList.toggle("hidden", ag.engine !== "gemini" || liveLocked);
  if ($("#aiTermuxCfgBox")) $("#aiTermuxCfgBox").classList.toggle("hidden", ag.engine !== "termux" || liveLocked);
  populateGeminiModelSelect(geminiDiscoveredModels);
  if ($("#aiGeminiModel")) $("#aiGeminiModel").value = ag.geminiModel || "auto";
  if ($("#aiTermuxUrl")) $("#aiTermuxUrl").value = ag.termuxUrl || "http://127.0.0.1:8080/v1/chat/completions";
  if ($("#aiTermuxModel")) $("#aiTermuxModel").value = ag.termuxModel || "local-model";

  const keyInp = $("#aiGeminiKey");
  if (keyInp && !keyInp.value) {
    try { keyInp.value = localStorage.getItem(GEMINI_KEY_STORAGE) || ""; } catch (e) {}
  }

  const bkSel = $("#aiGenTargetBank");
  if (bkSel) {
    const prev = bkSel.value;
    bkSel.innerHTML = "";
    state.cueBanks.forEach((b) => bkSel.add(new Option(`${b.name} (${b.buttons.length})`, b.id)));
    bkSel.value = state.cueBanks.some((b) => b.id === prev) ? prev : state.activeCueBankId;
  }
}

async function runAiCueGenerator() {
  const promptText = ($("#aiPromptInput") && $("#aiPromptInput").value || "").trim();
  if (!promptText) {
    showToast("Tulis perintah Cue dulu atau klik salah satu contoh cepat.", "warn");
    return;
  }
  const btn = $("#btnAiGenRun");
  const stEl = $("#aiGenStatus");
  const engine = state.aiGen.engine || "offline";
  if (btn) btn.disabled = true;
  if (stEl) stEl.textContent = engine === "offline" ? "Merakit Cue offline..." : (engine === "gemini" ? "Menghubungi Gemini API..." : "Menghubungi server Termux...");

  try {
    let specs;
    if (engine === "gemini") specs = await generateCueSpecsGemini(promptText);
    else if (engine === "termux") specs = await generateCueSpecsTermux(promptText);
    else specs = generateCueSpecsOffline(promptText);

    if (!Array.isArray(specs) || !specs.length) throw new Error("Tidak ada Cue yang dihasilkan.");

    const targetBankId = ($("#aiGenTargetBank") && $("#aiGenTargetBank").value) || state.activeCueBankId;
    const targetBank = state.cueBanks.find((b) => b.id === targetBankId) || getActiveCueBank();
    const newButtons = materializeAiCueSpecsToButtons(specs);

    pushUndo();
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

