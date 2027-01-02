/* ============================================================================
   17. FASE 3 grandMA3: DYNAMIC COLOR RECIPES (A/B) & 2D LAYOUT VIEW (SWIPE-ORDER)
   Classic non-module script (global scope, zero-allocation hot loops, 6" ergonomic)
   ============================================================================ */

const RECIPE_COLOR_PRESETS = [
  { key: "amber_cyan",   label: "Amber / Cyan",  colA: "#ff7a14", colB: "#00e5ff" },
  { key: "red_white",    label: "Merah / Putih", colA: "#ff1e2d", colB: "#ffffff" },
  { key: "magenta_cyan", label: "Pink / Cyan",   colA: "#ff2ea6", colB: "#00e5ff" },
  { key: "blue_gold",    label: "Biru / Gold",   colA: "#1d4ed8", colB: "#ffcc00" },
  { key: "purple_warm",  label: "Ungu / Warm",   colA: "#9333ea", colB: "#ffd28a" },
  { key: "green_yellow", label: "Hijau / Kuning",colA: "#16db65", colB: "#ffe600" },
  { key: "red_blue",     label: "Merah / Biru",  colA: "#ff1a1a", colB: "#0044ff" },
  { key: "warm_white",   label: "Warm / Cool",   colA: "#ffbe6b", colB: "#dff6ff" }
];

const RECIPE_QUICK_SWATCHES = [
  { name: "Putih",  hex: "#ffffff" },
  { name: "Warm",   hex: "#ffd28a" },
  { name: "Merah",  hex: "#ff1e2d" },
  { name: "Oranye", hex: "#ff7a14" },
  { name: "Kuning", hex: "#ffe600" },
  { name: "Hijau",  hex: "#16db65" },
  { name: "Cyan",   hex: "#00e5ff" },
  { name: "Biru",   hex: "#1d4ed8" },
  { name: "Ungu",   hex: "#9333ea" },
  { name: "Pink",   hex: "#ff2ea6" }
];

// Zero-allocation caches for 60fps DMX & Pattern evaluation
const _recipeRgbCacheLive = { hexA: "", hexB: "", rA: 255, gA: 122, bA: 20, wA: 0, rB: 0, gB: 229, bB: 255, wB: 0 };
const _recipeRgbCacheBlind = { hexA: "", hexB: "", rA: 255, gA: 122, bA: 20, wA: 0, rB: 0, gB: 229, bB: 255, wB: 0 };
let _recipeBeamProfCache = Object.create(null);
const _rgbBeamLookupCache = new Map();
const _RGB_BEAM_CACHE_MAX = 256;

function _hexDigitVal(code) {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return 0;
}

function parseHexRgbToBuf(hex, outBuf, off = 0) {
  if (typeof hex !== "string") {
    outBuf[off] = 255; outBuf[off + 1] = 255; outBuf[off + 2] = 255;
    return outBuf;
  }
  const s = hex.charCodeAt(0) === 35 ? 1 : 0;
  if (hex.length - s < 6) {
    outBuf[off] = 255; outBuf[off + 1] = 255; outBuf[off + 2] = 255;
    return outBuf;
  }
  outBuf[off]     = (_hexDigitVal(hex.charCodeAt(s))     << 4) | _hexDigitVal(hex.charCodeAt(s + 1));
  outBuf[off + 1] = (_hexDigitVal(hex.charCodeAt(s + 2)) << 4) | _hexDigitVal(hex.charCodeAt(s + 3));
  outBuf[off + 2] = (_hexDigitVal(hex.charCodeAt(s + 4)) << 4) | _hexDigitVal(hex.charCodeAt(s + 5));
  return outBuf;
}

function normalizeRecipeHex(hex, fallback = "#ffffff") {
  if (typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim().toLowerCase();
  }
  return fallback;
}

function computeRecipeWhiteChannel(r, g, b) {
  if (r >= 240 && g >= 240 && b >= 240) return 255;
  if (r >= 242 && g >= 190 && g <= 238 && b >= 110 && b <= 195) return 180;
  return 0;
}

function invalidateRecipeCaches() {
  _recipeRgbCacheLive.hexA = "";
  _recipeRgbCacheLive.hexB = "";
  _recipeRgbCacheBlind.hexA = "";
  _recipeRgbCacheBlind.hexB = "";
  _recipeBeamProfCache = Object.create(null);
  _rgbBeamLookupCache.clear();
}

function getActiveColorRecipesObj(isLiveBase = false) {
  if (isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseRecipes !== "undefined" && blindBaseRecipes) {
    return blindBaseRecipes;
  }
  if (typeof state !== "undefined" && state && state.colorRecipes) return state.colorRecipes;
  return makeDefaultColorRecipes();
}

const _tmpParseRgb3 = [0, 0, 0];
function getRecipeRgbwCached(isLiveBase = false) {
  const src = getActiveColorRecipesObj(isLiveBase);
  const useBlindBuf = !!(isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseRecipes !== "undefined" && blindBaseRecipes);
  const cache = useBlindBuf ? _recipeRgbCacheBlind : _recipeRgbCacheLive;
  const hA = src.colA || "#ff7a14";
  const hB = src.colB || "#00e5ff";
  if (cache.hexA !== hA) {
    parseHexRgbToBuf(hA, _tmpParseRgb3, 0);
    cache.hexA = hA;
    cache.rA = _tmpParseRgb3[0];
    cache.gA = _tmpParseRgb3[1];
    cache.bA = _tmpParseRgb3[2];
    cache.wA = computeRecipeWhiteChannel(cache.rA, cache.gA, cache.bA);
  }
  if (cache.hexB !== hB) {
    parseHexRgbToBuf(hB, _tmpParseRgb3, 0);
    cache.hexB = hB;
    cache.rB = _tmpParseRgb3[0];
    cache.gB = _tmpParseRgb3[1];
    cache.bB = _tmpParseRgb3[2];
    cache.wB = computeRecipeWhiteChannel(cache.rB, cache.gB, cache.bB);
  }
  return cache;
}

function _rgbToContinuousBeamColDmx(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) * 0.5;
  if (d < 0.06 && l >= 0.72) return 0; // White
  const s = d === 0 ? 0 : (d / (1 - Math.abs(2 * l - 1)));
  if (s < 0.14 && l >= 0.72) return 0;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  if (h >= 0.06 && h <= 0.14 && s < 0.75 && l >= 0.65) return 11; // Warm
  return clamp(Math.round(16 + h * 239), 16, 255);
}

function rgbToBeamColDmxSmart(r, g, b, profOrFx = null) {
  const prof = profOrFx ? getFixtureProfile(profOrFx) : getProfileById(null, "beam");
  if (prof && prof.useColorWheel === false) {
    return _rgbToContinuousBeamColDmx(r, g, b);
  }
  const wheel = (prof && Array.isArray(prof.wheel) && prof.wheel.length) ? prof.wheel : DEFAULT_BEAM_WHEEL;
  const profKey = (prof && prof.id) ? prof.id : "_def_beam";
  const cacheKey = `${profKey}|${wheel.length}|${r},${g},${b}`;
  const hit = _rgbBeamLookupCache.get(cacheKey);
  if (hit !== undefined) return hit;

  let best = wheel[0];
  let bestDist = Infinity;
  for (let i = 0; i < wheel.length; i++) {
    const slot = wheel[i];
    if (!slot || !Array.isArray(slot.rgb)) continue;
    const wr = slot.rgb[0], wg = slot.rgb[1], wb = slot.rgb[2];
    const rMean = (r + wr) * 0.5;
    const dr = r - wr, dg = g - wg, db = b - wb;
    // Perceptual redmean weighted distance (lebih akurat untuk roda warna panggung)
    const dist = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = slot;
    }
  }
  const res = best ? (best.dmx || 0) : 0;
  if (_rgbBeamLookupCache.size >= _RGB_BEAM_CACHE_MAX) {
    const firstKey = _rgbBeamLookupCache.keys().next().value;
    if (firstKey !== undefined) _rgbBeamLookupCache.delete(firstKey);
  }
  _rgbBeamLookupCache.set(cacheKey, res);
  return res;
}

// O(1) zero-allocation Beam DMX lookup for Recipe A (slotNum=1) or Recipe B (slotNum=2)
function getRecipeBeamColDmx(slotNum, profOrFx = null, isLiveBase = false) {
  const prof = profOrFx ? getFixtureProfile(profOrFx) : getProfileById(null, "beam");
  const pid = (prof && prof.id) ? prof.id : "_def_beam";
  const useCW = !(prof && prof.useColorWheel === false);
  const wheelRef = (prof && Array.isArray(prof.wheel)) ? prof.wheel : DEFAULT_BEAM_WHEEL;
  const wLen = wheelRef.length;
  let entry = _recipeBeamProfCache[pid];
  if (!entry || entry.useCW !== useCW || entry.wheelRef !== wheelRef || entry.wLen !== wLen) {
    entry = _recipeBeamProfCache[pid] = {
      useCW, wheelRef, wLen,
      hexA: "", colA: 0, hexB: "", colB: 0,
      bHexA: "", bColA: 0, bHexB: "", bColB: 0
    };
  }
  const rc = getRecipeRgbwCached(isLiveBase);
  const isBlindBase = !!(isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseRecipes !== "undefined" && blindBaseRecipes);
  if (slotNum === 2) {
    if (isBlindBase) {
      if (entry.bHexB !== rc.hexB) {
        entry.bHexB = rc.hexB;
        entry.bColB = rgbToBeamColDmxSmart(rc.rB, rc.gB, rc.bB, prof);
      }
      return entry.bColB;
    }
    if (entry.hexB !== rc.hexB) {
      entry.hexB = rc.hexB;
      entry.colB = rgbToBeamColDmxSmart(rc.rB, rc.gB, rc.bB, prof);
    }
    return entry.colB;
  }
  if (isBlindBase) {
    if (entry.bHexA !== rc.hexA) {
      entry.bHexA = rc.hexA;
      entry.bColA = rgbToBeamColDmxSmart(rc.rA, rc.gA, rc.bA, prof);
    }
    return entry.bColA;
  }
  if (entry.hexA !== rc.hexA) {
    entry.hexA = rc.hexA;
    entry.colA = rgbToBeamColDmxSmart(rc.rA, rc.gA, rc.bA, prof);
  }
  return entry.colA;
}

// Zero-allocation pattern color resolver (writes [r, g, b] directly into caller's pre-allocated buffer)
function resolvePatternColorIntoBuf(hexStr, recipeSlot, isLiveBase, outBuf) {
  if (recipeSlot === 1) {
    const rc = getRecipeRgbwCached(isLiveBase);
    outBuf[0] = rc.rA; outBuf[1] = rc.gA; outBuf[2] = rc.bA;
    return outBuf;
  }
  if (recipeSlot === 2) {
    const rc = getRecipeRgbwCached(isLiveBase);
    outBuf[0] = rc.rB; outBuf[1] = rc.gB; outBuf[2] = rc.bB;
    return outBuf;
  }
  return parseHexRgbToBuf(hexStr || "#ffffff", outBuf, 0);
}

// Resolves effective Recipe slot (0 = static, 1 = Recipe A, 2 = Recipe B) for a Cue / Step + fixture
function resolveCueRecipeSlotForFixture(btn, step, fxIdx, f, rankInSlot, hasMixedTypes) {
  let code = "";
  if (step && step.recipeCol) {
    if (step.recipeCol === "none") return 0;
    code = step.recipeCol;
  } else if (btn && btn.recipeCol) {
    code = btn.recipeCol;
  }
  if (!code) return 0;
  if (code === "A") return 1;
  if (code === "B") return 2;
  if (code === "AB") {
    if (hasMixedTypes) return (f && f.type === "beam") ? 2 : 1;
    return ((rankInSlot & 1) === 0) ? 1 : 2;
  }
  if (code === "BA") {
    if (hasMixedTypes) return (f && f.type === "beam") ? 1 : 2;
    return ((rankInSlot & 1) === 0) ? 2 : 1;
  }
  return 0;
}

function _refreshLiveRecipeOverrideIfActive() {
  if (typeof liveOverride === "undefined" || !liveOverride || !liveOverride.color || liveOverride.color.kind !== "recipe") return;
  const ov = liveOverride.color;
  const useLiveBase = !!(typeof faderBlind !== "undefined" && faderBlind);
  const rc = getRecipeRgbwCached(useLiveBase);
  const targets = Array.isArray(ov.targets) ? ov.targets : [];
  const cols = {};
  for (let k = 0; k < targets.length; k++) {
    const idx = targets[k];
    const f = state.fx[idx];
    if (!f) continue;
    let useB = false;
    if (ov.key === "B") useB = true;
    else if (ov.key === "AB") {
      const hasBeam = targets.some((t) => state.fx[t] && state.fx[t].type === "beam");
      const hasWash = targets.some((t) => state.fx[t] && state.fx[t].type !== "beam");
      useB = (hasBeam && hasWash) ? (f.type === "beam") : ((k & 1) === 1);
    }
    const r = useB ? rc.rB : rc.rA;
    const g = useB ? rc.gB : rc.gA;
    const b = useB ? rc.bB : rc.bA;
    const w = f.type === "strobe" ? 0 : (useB ? rc.wB : rc.wA);
    cols[idx] = { rgb: [r, g, b], w, recipeSlot: useB ? 2 : 1 };
  }
  ov.cols = cols;
}

function setLiveRecipeColors(nextA, nextB, opts = null) {
  const o = opts || {};
  if (!state.colorRecipes || typeof state.colorRecipes !== "object") state.colorRecipes = makeDefaultColorRecipes();
  const cleanA = nextA !== null && nextA !== undefined ? normalizeRecipeHex(nextA, state.colorRecipes.colA) : state.colorRecipes.colA;
  const cleanB = nextB !== null && nextB !== undefined ? normalizeRecipeHex(nextB, state.colorRecipes.colB) : state.colorRecipes.colB;
  const changed = (cleanA !== state.colorRecipes.colA) || (cleanB !== state.colorRecipes.colB);
  if (!changed && !o.force) {
    if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
    return false;
  }

  if (!o.skipUndo && typeof pushUndo === "function") pushUndo();

  // Capture smooth Fade + Delay Sweep + Wings/Shuffle blend BEFORE mutating Recipe colors!
  // Uses colorOnly:true so active Pan/Tilt/Dimmer FX keeps moving smoothly without stutter,
  // while mid-sweep re-triggers seamlessly continue from each fixture's current interpolated color!
  if (!faderBlind && o.triggerFade !== false && typeof captureBuskFadeFrom === "function") {
    const orderedAll = getOrderedAllFixtureIndices(false);
    captureBuskFadeFrom(orderedAll, { colorOnly: true });
  }

  state.colorRecipes.colA = cleanA;
  state.colorRecipes.colB = cleanB;
  if (typeof o.presetKey === "string") {
    state.colorRecipes.presetKey = o.presetKey;
  } else {
    const matched = RECIPE_COLOR_PRESETS.find((p) => p.colA === cleanA && p.colB === cleanB);
    state.colorRecipes.presetKey = matched ? matched.key : "custom";
  }

  _refreshLiveRecipeOverrideIfActive();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncPatternUI === "function") syncPatternUI();
  if (typeof syncChaseUI === "function") syncChaseUI();
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof persist === "function" && !o.skipPersist) persist();
  return true;
}

function swapLiveRecipeColors(opts = null) {
  const o = (opts && typeof opts === "object") ? opts : null;
  const cur = (state && state.colorRecipes) ? state.colorRecipes : makeDefaultColorRecipes();
  setLiveRecipeColors(cur.colB, cur.colA, {
    presetKey: "custom",
    triggerFade: true,
    skipUndo: !!(o && o.skipUndo),
    skipPersist: !!(o && o.skipPersist)
  });
  if (!(o && o.silent)) showToast("⇄ Recipe Warna A ↔ B ditukar!", "info");
}

function applyRecipePresetPair(presetKey) {
  const p = RECIPE_COLOR_PRESETS.find((x) => x.key === presetKey);
  if (!p) return false;
  setLiveRecipeColors(p.colA, p.colB, { presetKey: p.key, triggerFade: true });
  showToast(`🎨 Recipe: ${p.label}`, "ok");
  return true;
}

function applyLiveRecipeOverride(mode = "A") {
  if (typeof faderBlind !== "undefined" && faderBlind) {
    showToast("🕶 Mode Blind aktif — edit Warna A/B aman, tapi Override Live A/B dikunci agar tidak bocor ke panggung.", "warn");
    return;
  }
  const selEl = $("#splitTargetSel");
  const targetMode = selEl ? selEl.value : "beam";
  let targets = typeof getSplitTargetIndices === "function" ? getSplitTargetIndices() : getOrderedAllFixtureIndices(false);
  if (!targets.length) { showToast("Tidak ada lampu di target Warna Live.", "warn"); return; }
  targets = orderFixtureIndicesByLayout(targets, false);

  if (liveOverride.color && liveOverride.color.kind === "recipe" && liveOverride.color.key === mode && liveOverride.color.targetMode === targetMode) {
    if (!faderBlind && typeof captureBuskFadeFrom === "function") captureBuskFadeFrom(targets, { colorOnly: true });
    liveOverride.color = null;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncLiveOverrideUI();
    syncLiveRecipeUI();
    return;
  }
  if (!faderBlind && typeof captureBuskFadeFrom === "function") captureBuskFadeFrom(targets, { colorOnly: true });
  liveOverride.color = { kind: "recipe", key: mode, targetMode, targets: targets.slice(), cols: {} };
  _refreshLiveRecipeOverrideIfActive();
  if (typeof notifyAiOperatorOverride === "function") notifyAiOperatorOverride("recipe:" + mode);
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncLiveOverrideUI();
  syncLiveRecipeUI();
}

function getRecipeBindingSummary() {
  const parts = [];
  if (state.ppPar && (state.ppPar.useRecipeA || state.ppPar.useRecipeB)) parts.push("Par FX");
  if (state.ppStrobe && (state.ppStrobe.useRecipeA || state.ppStrobe.useRecipeB)) parts.push("Strobe FX");
  if (state.chase && (state.chase.useRecipeA || state.chase.useRecipeB)) parts.push("Chase");
  if (state.phaser && state.phaser.attrs && state.phaser.attrs.col && Array.isArray(state.phaser.steps) && state.phaser.steps.some((s) => s && (s.colMode === "recipeA" || s.colMode === "recipeB"))) parts.push("Phaser");
  let cueCnt = 0;
  if (Array.isArray(state.cueBanks)) {
    for (let b = 0; b < state.cueBanks.length; b++) {
      const btns = state.cueBanks[b] && state.cueBanks[b].buttons;
      if (!Array.isArray(btns)) continue;
      for (let j = 0; j < btns.length; j++) {
        const btn = btns[j];
        if (!btn) continue;
        const hasCueBind = !!btn.recipeCol ||
          (Array.isArray(btn.steps) && btn.steps.some((s) => s && s.recipeCol && s.recipeCol !== "none")) ||
          !!(btn.dynamicFx && ((btn.dynamicFx.ppPar && (btn.dynamicFx.ppPar.useRecipeA || btn.dynamicFx.ppPar.useRecipeB)) ||
            (btn.dynamicFx.ppStrobe && (btn.dynamicFx.ppStrobe.useRecipeA || btn.dynamicFx.ppStrobe.useRecipeB)) ||
            (btn.dynamicFx.chase && (btn.dynamicFx.chase.useRecipeA || btn.dynamicFx.chase.useRecipeB)) ||
            (btn.dynamicFx.phaserActive && btn.dynamicFx.phaser && btn.dynamicFx.phaser.attrs && btn.dynamicFx.phaser.attrs.col && Array.isArray(btn.dynamicFx.phaser.steps) && btn.dynamicFx.phaser.steps.some((s) => s && (s.colMode === "recipeA" || s.colMode === "recipeB")))));
        if (hasCueBind) cueCnt++;
      }
    }
  }
  if (cueCnt > 0) parts.push(`${cueCnt} Cue`);
  if (liveOverride && liveOverride.color && liveOverride.color.kind === "recipe") parts.push(`Live ${liveOverride.color.key}`);
  return parts;
}

function toggleLiveRecipePane(forceOpen = null) {
  liveRecipePaneOpen = forceOpen !== null ? !!forceOpen : !liveRecipePaneOpen;
  syncLiveRecipeUI();
}

function renderLiveRecipeStaticGrids() {
  const swHost = $("#liveRecipeSwatchRow");
  if (swHost && !swHost.dataset.built) {
    swHost.dataset.built = "1";
    swHost.innerHTML = "";
    RECIPE_QUICK_SWATCHES.forEach((sw) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "recipe-swatch-btn";
      b.dataset.rhex = sw.hex;
      b.dataset.rname = sw.name;
      b.dataset.pinKey = "recipe:setA:" + sw.hex;
      b.dataset.pinLabel = "🎨 A: " + sw.name;
      b.title = `Set Warna Recipe (${sw.name})`;
      b.style.background = sw.hex;
      b.onclick = () => {
        if (liveRecipeEditSlot === "B") setLiveRecipeColors(null, sw.hex, { triggerFade: true });
        else setLiveRecipeColors(sw.hex, null, { triggerFade: true });
      };
      swHost.appendChild(b);
    });
  }

  const prHost = $("#liveRecipePresetGrid");
  if (prHost && !prHost.dataset.built) {
    prHost.dataset.built = "1";
    prHost.innerHTML = "";
    RECIPE_COLOR_PRESETS.forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-xs recipe-preset-btn";
      b.dataset.rpair = p.key;
      b.dataset.pinKey = "recipe:pair:" + p.key;
      b.dataset.pinLabel = "🎨 " + p.label;
      b.innerHTML = `<span class="recipe-pair-dots"><span class="recipe-dot" style="background:${p.colA}"></span><span class="recipe-dot" style="background:${p.colB}"></span></span><span class="truncate">${p.label}</span>`;
      b.onclick = () => applyRecipePresetPair(p.key);
      prHost.appendChild(b);
    });
  }
}

function syncLiveRecipeUI() {
  renderLiveRecipeStaticGrids();
  const rec = (state && state.colorRecipes) ? state.colorRecipes : makeDefaultColorRecipes();
  const cA = rec.colA || "#ff7a14";
  const cB = rec.colB || "#00e5ff";
  const binds = getRecipeBindingSummary();
  const hasBinds = binds.length > 0;

  const dA = $("#liveRecipeDotA"), dB = $("#liveRecipeDotB");
  if (dA) dA.style.background = cA;
  if (dB) dB.style.background = cB;

  const tog = $("#btnLiveRecipeToggle");
  if (tog) {
    tog.setAttribute("aria-expanded", String(!!liveRecipePaneOpen));
    tog.setAttribute("aria-pressed", String(hasBinds || !!liveRecipePaneOpen));
    tog.classList.toggle("is-toggle-cyan", hasBinds);
  }
  const pane = $("#liveRecipePane");
  if (pane) pane.classList.toggle("hidden", !liveRecipePaneOpen);

  const inpA = $("#recipeColA"), inpB = $("#recipeColB");
  if (inpA && inpA.value.toLowerCase() !== cA.toLowerCase()) inpA.value = cA;
  if (inpB && inpB.value.toLowerCase() !== cB.toLowerCase()) inpB.value = cB;

  const slotA = $("#btnRecipeEditSlotA"), slotB = $("#btnRecipeEditSlotB");
  if (slotA) {
    slotA.setAttribute("aria-pressed", String(liveRecipeEditSlot !== "B"));
    slotA.classList.toggle("is-toggle-cyan", liveRecipeEditSlot !== "B");
  }
  if (slotB) {
    slotB.setAttribute("aria-pressed", String(liveRecipeEditSlot === "B"));
    slotB.classList.toggle("is-toggle-cyan", liveRecipeEditSlot === "B");
  }
  const swHost = $("#liveRecipeSwatchRow");
  if (swHost) {
    const activeHex = (liveRecipeEditSlot === "B" ? cB : cA).toLowerCase();
    swHost.querySelectorAll(".recipe-swatch-btn").forEach((b) => {
      const hx = (b.dataset.rhex || "").toLowerCase();
      b.classList.toggle("is-active", hx === activeHex);
      b.dataset.pinKey = (liveRecipeEditSlot === "B" ? "recipe:setB:" : "recipe:setA:") + hx;
      b.dataset.pinLabel = (liveRecipeEditSlot === "B" ? "🎨 B: " : "🎨 A: ") + (b.dataset.rname || "");
    });
  }

  $$("#liveRecipePresetGrid .recipe-preset-btn").forEach((b) => {
    const on = b.dataset.rpair === rec.presetKey;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-toggle-cyan", on);
  });

  const ov = liveOverride && liveOverride.color && liveOverride.color.kind === "recipe" ? liveOverride.color.key : "";
  $$(".recipe-apply-btn").forEach((b) => {
    const on = b.dataset.rapply === ov;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-toggle-cyan", on);
  });

  const bPar = $("#btnRecipeQuickBindPar");
  const bStr = $("#btnRecipeQuickBindStrobe");
  const bCh  = $("#btnRecipeQuickBindChase");
  if (bPar) {
    const on = !!(state.ppPar && (state.ppPar.useRecipeA || state.ppPar.useRecipeB));
    bPar.setAttribute("aria-pressed", String(on));
    bPar.classList.toggle("is-toggle-cyan", on);
  }
  if (bStr) {
    const on = !!(state.ppStrobe && (state.ppStrobe.useRecipeA || state.ppStrobe.useRecipeB));
    bStr.setAttribute("aria-pressed", String(on));
    bStr.classList.toggle("is-toggle-cyan", on);
  }
  if (bCh) {
    const on = !!(state.chase && (state.chase.useRecipeA || state.chase.useRecipeB));
    bCh.setAttribute("aria-pressed", String(on));
    bCh.classList.toggle("is-toggle-cyan", on);
  }

  const hint = $("#liveRecipeBindHint");
  if (hint) {
    hint.textContent = hasBinds
      ? `Terikat: ${binds.join(" · ")}`
      : "Belum ada Pola/Chase/Cue terikat · Ketuk chip ikat atau pakai A/B Live";
  }
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
}

/* ============================================================================
   PART B: 2D LAYOUT VIEW (CANVAS 2D AUTO-LAYOUT + SWIPE-TO-ORDER + PHASE 1 BRIDGE)
   ============================================================================ */

const _L2D_MAX = typeof MAX_FIXTURES === "number" ? MAX_FIXTURES : 128;
const _l2dPxX = new Float32Array(_L2D_MAX);
const _l2dPxY = new Float32Array(_L2D_MAX);
const _l2dHitR = new Float32Array(_L2D_MAX);
const _l2dOrderMap = new Int16Array(_L2D_MAX);
const _l2dSwipeBuf = new Int16Array(_L2D_MAX);
const _l2dSwipeSeen = new Uint8Array(_L2D_MAX);
const _l2dTrailX = new Float32Array(256);
const _l2dTrailY = new Float32Array(256);

const _l2dPrevX = new Float32Array(_L2D_MAX);
const _l2dPrevY = new Float32Array(_L2D_MAX);
const _l2dPrevZ = new Float32Array(_L2D_MAX);
const _l2dLastRgbKey = new Int32Array(_L2D_MAX);
const _l2dLastRgbCss = new Array(_L2D_MAX);
_l2dLastRgbKey.fill(-1);

let _l2dSwipeLen = 0;
let _l2dTrailLen = 0;
let _l2dDrawLastMs = 0;
let _l2dPosDirty = true;
let _l2dLastFxLen = -1;
let _l2dLastProj = "";
let _l2dLastStageW = -1;
let _l2dLastStageD = -1;
let _l2dLastStageH = -1;
let _l2dLastCssW = -1;
let _l2dLastCssH = -1;
let _l2dCssW = 0;
let _l2dCssH = 0;
let _l2dDpr = 1;
let _l2dOrderVersion = 1;

const layout2dGesture = {
  active: false,
  pointerId: -1,
  mode: "swipe", // "swipe" | "drag"
  dragFxIdx: -1,
  moved: false,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0
};

function getActiveLayoutOrder(isLiveBase = false) {
  if (isLiveBase && typeof faderBlind !== "undefined" && faderBlind && typeof blindBaseLayoutOrder !== "undefined" && Array.isArray(blindBaseLayoutOrder)) {
    return blindBaseLayoutOrder;
  }
  return (typeof state !== "undefined" && state && state.layout2d && Array.isArray(state.layout2d.order)) ? state.layout2d.order : [];
}

function hasActiveLayoutOrder(isLiveBase = false) {
  const ord = getActiveLayoutOrder(isLiveBase);
  return Array.isArray(ord) && ord.length >= 2;
}

function getLayoutOrderSignature(isLiveBase = false) {
  const ord = getActiveLayoutOrder(isLiveBase);
  return (ord && ord.length >= 2) ? ord.join(",") : "";
}

// Orders any fixture index list by active 2D Layout swipe order (or returns original list if none active)
function orderFixtureIndicesByLayout(indices, isLiveBase = false) {
  if (!Array.isArray(indices) || indices.length <= 1) return indices;
  const ord = getActiveLayoutOrder(isLiveBase);
  if (!ord || ord.length < 2) return indices;
  const rankByFx = new Map();
  for (let k = 0; k < ord.length; k++) rankByFx.set(ord[k], k);
  let anyInOrd = false;
  for (let i = 0; i < indices.length; i++) {
    if (rankByFx.has(indices[i])) { anyInOrd = true; break; }
  }
  if (!anyInOrd) return indices;
  const out = indices.slice();
  const baseIdx = new Map();
  for (let i = 0; i < indices.length; i++) baseIdx.set(indices[i], i);
  out.sort((a, b) => {
    const ra = rankByFx.has(a) ? rankByFx.get(a) : 100000 + (baseIdx.get(a) || 0);
    const rb = rankByFx.has(b) ? rankByFx.get(b) : 100000 + (baseIdx.get(b) || 0);
    return ra - rb;
  });
  return out;
}

function getOrderedAllFixtureIndices(isLiveBase = false) {
  const fxLen = (typeof state !== "undefined" && state && Array.isArray(state.fx)) ? state.fx.length : 0;
  const arr = [];
  for (let i = 0; i < fxLen; i++) arr.push(i);
  arr.sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
  return orderFixtureIndicesByLayout(arr, isLiveBase);
}

function invalidateLayout2dCache() {
  _l2dPosDirty = true;
  _l2dOrderVersion++;
  if (typeof _chaseTargetCache !== "undefined" && _chaseTargetCache) {
    _chaseTargetCache.fxRef = null;
  }
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
}

function refreshRunningFxTargetsForLayoutOrder() {
  // Jangan bocorkan urutan Blind ke target FX Live yang sedang berjalan!
  if (typeof faderBlind !== "undefined" && faderBlind) return;
  if (typeof patTargets !== "undefined" && patTargets && patTargets.length && typeof resolvePatternTargetsForType === "function") {
    const nextB = resolvePatternTargetsForType("beam", (state.pp && state.pp.target) || "all");
    if (nextB.length) patTargets = nextB;
  }
  if (typeof parPatActive !== "undefined" && parPatActive && typeof getParPatternTargetIndices === "function") {
    const nextP = getParPatternTargetIndices();
    if (nextP.length) parPatTargets = nextP;
  }
  if (typeof strobePatActive !== "undefined" && strobePatActive && typeof getStrobePatternTargetIndices === "function") {
    const nextS = getStrobePatternTargetIndices();
    if (nextS.length) strobePatTargets = nextS;
  }
  if (typeof _chaseTargetCache !== "undefined" && _chaseTargetCache) {
    _chaseTargetCache.fxRef = null;
  }
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (typeof phaserRunning !== "undefined" && phaserRunning && typeof resolvePhaserTargetIndices === "function") {
    const nextPh = resolvePhaserTargetIndices(state.phaser, false);
    if (nextPh.length) phaserTargets = nextPh;
  }
  if (typeof syncPhaserUI === "function") syncPhaserUI();
  if (typeof syncPixelMapUI === "function") syncPixelMapUI();
}

function setLayout2dOrder(newOrder, opts = null) {
  const o = opts || {};
  if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
  const fxLen = state.fx ? state.fx.length : 0;
  const clean = [];
  const seen = new Set();
  if (Array.isArray(newOrder)) {
    for (let k = 0; k < newOrder.length; k++) {
      const idx = Math.round(Number(newOrder[k]));
      if (Number.isInteger(idx) && idx >= 0 && idx < fxLen && !seen.has(idx)) {
        seen.add(idx);
        clean.push(idx);
      }
    }
  }
  const prevSig = (state.layout2d.order || []).join(",");
  const nextSig = clean.join(",");
  if (prevSig !== nextSig && !o.skipUndo && typeof pushUndo === "function") {
    pushUndo();
  }
  state.layout2d.order = clean;
  if (o.updateSel !== false && clean.length > 0) {
    sel = new Set(clean);
  }
  invalidateLayout2dCache();
  refreshRunningFxTargetsForLayoutOrder();
  if (typeof syncSelectionUI === "function") syncSelectionUI();
  if (typeof syncLiveMatricksUI === "function") syncLiveMatricksUI();
  syncLayout2dUI();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof persist === "function" && !o.skipPersist) persist();
  if (layout2dActive) drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
  return clean;
}

function reverseLayout2dOrder() {
  const cur = getActiveLayoutOrder(false);
  let base;
  if (cur.length >= 2) {
    base = cur.slice().reverse();
  } else {
    const chosen = Array.from(sel).filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length);
    base = (chosen.length >= 2 ? chosen : state.fx.map((_, i) => i))
      .sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b))
      .reverse();
  }
  setLayout2dOrder(base, { updateSel: true });
  showToast(`⇄ Arah urutan 2D dibalik (${base.map((i) => "L" + (i + 1)).slice(0, 6).join("→")}${base.length > 6 ? "…" : ""})`, "ok");
}

function resetLayout2dOrder(showMsg = true) {
  if (!state.layout2d || !state.layout2d.order || !state.layout2d.order.length) {
    if (showMsg) showToast("Urutan sudah kembali ke default Rig (Kiri → Kanan).", "info");
    syncLayout2dUI();
    return;
  }
  setLayout2dOrder([], { updateSel: false });
  if (showMsg) showToast("↺ Urutan dikembalikan ke default Rig (Kiri → Kanan).", "info");
}

function selectLayout2dQuick(kind) {
  const fxLen = state.fx ? state.fx.length : 0;
  const list = [];
  for (let i = 0; i < fxLen; i++) {
    const f = state.fx[i];
    if (!f) continue;
    if (kind === "all" || f.type === kind) list.push(i);
  }
  if (!list.length) {
    showToast(`Tidak ada lampu tipe "${kind}" di panggung.`, "warn");
    return;
  }
  list.sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
  sel = new Set(list);
  if (kind === "all") {
    setLayout2dOrder([], { updateSel: false });
  } else {
    setLayout2dOrder(list, { updateSel: true });
  }
  if (typeof syncSelectionUI === "function") syncSelectionUI();
  syncLayout2dUI();
  if (layout2dActive) drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
}

function reconcileLayout2dAfterRigChange(op, payload = null) {
  if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
  const fxLen = state.fx ? state.fx.length : 0;
  const ord = Array.isArray(state.layout2d.order) ? state.layout2d.order : [];
  const mp = (state.layout2d.manualPos && typeof state.layout2d.manualPos === "object") ? state.layout2d.manualPos : {};

  if (op === "reset") {
    state.layout2d.order = [];
    state.layout2d.manualPos = {};
  } else if (op === "delete" && Number.isInteger(payload)) {
    const delIdx = payload;
    state.layout2d.order = ord
      .filter((n) => n !== delIdx && n >= 0)
      .map((n) => (n > delIdx ? n - 1 : n))
      .filter((n) => n < fxLen);
    if (state.layout2d.order.length < 2) state.layout2d.order = [];
    const nextMp = {};
    Object.keys(mp).forEach((k) => {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx === delIdx || idx < 0) return;
      const mapped = idx > delIdx ? idx - 1 : idx;
      if (mapped >= 0 && mapped < fxLen) nextMp[mapped] = mp[k];
    });
    state.layout2d.manualPos = nextMp;
  } else if (op === "sort" && Array.isArray(payload)) {
    const oldToNew = payload;
    state.layout2d.order = Array.from(new Set(
      ord.filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]).filter((n) => n >= 0 && n < fxLen)
    ));
    const nextMp = {};
    Object.keys(mp).forEach((k) => {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && idx < oldToNew.length) {
        const mapped = oldToNew[idx];
        if (mapped >= 0 && mapped < fxLen) nextMp[mapped] = mp[k];
      }
    });
    state.layout2d.manualPos = nextMp;
  } else if (op === "swap" && payload && Number.isInteger(payload.idxA) && Number.isInteger(payload.idxB)) {
    const a = payload.idxA, b = payload.idxB;
    const tmp = mp[a];
    if (mp[b] !== undefined) mp[a] = mp[b]; else delete mp[a];
    if (tmp !== undefined) mp[b] = tmp; else delete mp[b];
  } else {
    state.layout2d.order = Array.from(new Set(ord.filter((n) => Number.isInteger(n) && n >= 0 && n < fxLen)));
  }

  invalidateLayout2dCache();
  syncLayout2dUI();
  if (layout2dActive) drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
}

function toggleLayout2dProjection() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Proyeksi 2D")) return false;
  if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
  const isB = typeof faderBlind !== "undefined" && faderBlind;
  if (isB && typeof pushBlindUndo === "function") pushBlindUndo();
  else if (!isB && typeof pushUndo === "function") pushUndo();
  state.layout2d.proj = state.layout2d.proj === "top" ? "front" : "top";
  invalidateLayout2dCache();
  syncLayout2dUI();
  if (isB && typeof syncFaderProUI === "function") syncFaderProUI();
  if (!isB && typeof persist === "function") persist();
  if (layout2dActive) drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
  return true;
}

function resetLayout2dManualPositions() {
  if (!state.layout2d || !state.layout2d.manualPos || !Object.keys(state.layout2d.manualPos).length) return;
  if (typeof pushUndo === "function") pushUndo();
  state.layout2d.manualPos = {};
  invalidateLayout2dCache();
  syncLayout2dUI();
  if (typeof persist === "function") persist();
  if (layout2dActive) drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
  showToast("↺ Posisi ikon 2D dikembalikan ke proyeksi otomatis Rig 3D.", "info");
}

function cancelLayout2dGesture() {
  if (layout2dGesture.active && layout2dGesture.pointerId >= 0) {
    const cvs = $("#layout2dCanvas");
    if (cvs && cvs.hasPointerCapture && cvs.hasPointerCapture(layout2dGesture.pointerId)) {
      try { cvs.releasePointerCapture(layout2dGesture.pointerId); } catch (_) {}
    }
  }
  layout2dGesture.active = false;
  layout2dGesture.pointerId = -1;
  layout2dGesture.dragFxIdx = -1;
  layout2dGesture.moved = false;
  _l2dSwipeLen = 0;
  _l2dTrailLen = 0;
  _l2dSwipeSeen.fill(0);
  if (layout2dActive) drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
}

function toggleLayout2dMode(forceState = null) {
  const next = forceState !== null ? !!forceState : !layout2dActive;
  if (next === layout2dActive) {
    syncLayout2dUI();
    return;
  }
  // Keluar dari mode Monitor / Edit 3D fullscreen terlebih dahulu jika sedang terbuka
  if (next && typeof stageMode !== "undefined" && stageMode !== "normal" && typeof closeStage3DMode === "function") {
    closeStage3DMode(true);
  }
  cancelLayout2dGesture();
  layout2dActive = next;
  if (!next) layout2dMoveMode = false;

  const host = $("#layout2dHost");
  const canvas3d = $("#stageCanvas");
  const pausedStrip = $("#pausedFixtureStrip");
  const wrap = $("#stageWrap");
  const showPaused3d = !!(typeof pause3D !== "undefined" && pause3D && !layout2dActive);
  if (host) host.classList.toggle("hidden", !layout2dActive);
  if (canvas3d) canvas3d.classList.toggle("hidden", layout2dActive);
  if (wrap) wrap.classList.toggle("is-paused", showPaused3d);
  if (pausedStrip) pausedStrip.classList.toggle("hidden", !showPaused3d);
  if (typeof applyQuickDockLayout === "function") applyQuickDockLayout();

  syncLayout2dUI();
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (layout2dActive) {
    fitLayout2dCanvas();
    drawLayout2D(activeNowSec, activeNowMs || performance.now(), true);
  } else {
    if (typeof fitCanvas === "function") fitCanvas();
    const badge = $("#fpsBadge");
    if (badge && typeof pause3D !== "undefined" && pause3D) badge.textContent = "3D OFF";
  }
}

function fitLayout2dCanvas() {
  const cvs = $("#layout2dCanvas");
  const host = $("#layout2dHost");
  if (!cvs || !host) return;
  const rect = host.getBoundingClientRect();
  const w = Math.max(120, Math.round(rect.width || 320));
  const h = Math.max(100, Math.round(rect.height || 200));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    _l2dPosDirty = true;
  }
  _l2dCssW = w;
  _l2dCssH = h;
  _l2dDpr = dpr;
}

function _computeLayout2dPositions() {
  const fx = state.fx || [];
  const n = Math.min(fx.length, _L2D_MAX);
  const l2d = (state && state.layout2d) ? state.layout2d : makeDefaultLayout2d();
  const proj = l2d.proj === "top" ? "top" : "front";
  const mp = l2d.manualPos || {};
  const st = state.stage || { width: 10, depth: 8, trussH: 5.5 };

  // Zero-allocation dirty check (numeric only — 0 strings allocated per frame!)
  let dirty = _l2dPosDirty || _l2dLastFxLen !== n || _l2dLastProj !== proj ||
    _l2dLastCssW !== _l2dCssW || _l2dLastCssH !== _l2dCssH ||
    _l2dLastStageW !== st.width || _l2dLastStageD !== st.depth || _l2dLastStageH !== st.trussH;
  if (!dirty) {
    for (let i = 0; i < n; i++) {
      const f = fx[i];
      if (_l2dPrevX[i] !== f.x || _l2dPrevY[i] !== f.y || _l2dPrevZ[i] !== f.z) {
        dirty = true;
        break;
      }
    }
  }
  if (!dirty) return;
  _l2dPosDirty = false;
  _l2dLastFxLen = n;
  _l2dLastProj = proj;
  _l2dLastCssW = _l2dCssW;
  _l2dLastCssH = _l2dCssH;
  _l2dLastStageW = st.width;
  _l2dLastStageD = st.depth;
  _l2dLastStageH = st.trussH;
  for (let i = 0; i < n; i++) {
    _l2dPrevX[i] = fx[i].x;
    _l2dPrevY[i] = fx[i].y;
    _l2dPrevZ[i] = fx[i].z;
  }

  const padL = 26, padR = 26, padT = 30, padB = 46;
  const usableW = Math.max(60, _l2dCssW - padL - padR);
  const usableH = Math.max(44, _l2dCssH - padT - padB);

  let minX = -(st.width || 10) * 0.5, maxX = (st.width || 10) * 0.5;
  let minY = 0, maxY = Math.max(3.5, st.trussH || 5.5);
  let minZ = -(st.depth || 8) * 0.5, maxZ = (st.depth || 8) * 0.5;
  for (let i = 0; i < n; i++) {
    const f = fx[i];
    if (f.x < minX) minX = f.x;
    if (f.x > maxX) maxX = f.x;
    if (f.y < minY) minY = f.y;
    if (f.y > maxY) maxY = f.y;
    if (f.z < minZ) minZ = f.z;
    if (f.z > maxZ) maxZ = f.z;
  }
  const spanX = Math.max(1.5, maxX - minX);
  const spanY = Math.max(1.2, maxY - minY);
  const spanZ = Math.max(1.5, maxZ - minZ);

  const baseR = n > 16 ? 12 : (n > 10 ? 14 : 16);
  for (let i = 0; i < n; i++) {
    const f = fx[i];
    let u, v;
    if (mp[i]) {
      u = clamp(mp[i].u, 0.05, 0.95);
      v = clamp(mp[i].v, 0.08, 0.92);
      _l2dPxX[i] = u * _l2dCssW;
      _l2dPxY[i] = v * (_l2dCssH - 34);
    } else if (proj === "top") {
      u = (f.x - minX) / spanX;
      v = (f.z - minZ) / spanZ;
      // Gentle Y tie-break so stacked fixtures remain separated in Top view
      const yBias = ((f.y - minY) / spanY - 0.5) * 0.04;
      _l2dPxX[i] = padL + clamp(u, 0, 1) * usableW;
      _l2dPxY[i] = padT + clamp(v + yBias, 0, 1) * usableH;
    } else {
      // Front stage view (Default): X left->right, Y top (truss) -> bottom (floor)
      u = (f.x - minX) / spanX;
      v = 1 - (f.y - minY) / spanY;
      // Gentle Z depth separation so Front Truss & Back Truss at same Y don't stack on top of each other
      const zBias = ((f.z - minZ) / spanZ - 0.5) * 0.16;
      _l2dPxX[i] = padL + clamp(u, 0, 1) * usableW;
      _l2dPxY[i] = padT + clamp(v + zBias, 0.02, 0.98) * usableH;
    }
    _l2dHitR[i] = baseR;
  }

  // Soft deterministic de-overlap pass (zero allocation) for auto-projected icons that land too close
  const minDist = baseR * 2.15;
  const minDistSq = minDist * minDist;
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < n; i++) {
      if (mp[i]) continue;
      for (let j = i + 1; j < n; j++) {
        if (mp[j]) continue;
        const dx = _l2dPxX[j] - _l2dPxX[i];
        const dy = _l2dPxY[j] - _l2dPxY[i];
        const dSq = dx * dx + dy * dy;
        if (dSq < minDistSq) {
          const d = Math.sqrt(dSq) || 0.01;
          const push = (minDist - d) * 0.5;
          const ux = dSq < 0.01 ? 0.85 : (dx / d);
          const uy = dSq < 0.01 ? 0.52 : (dy / d);
          _l2dPxX[i] = clamp(_l2dPxX[i] - ux * push, padL, _l2dCssW - padR);
          _l2dPxY[i] = clamp(_l2dPxY[i] - uy * push, padT, _l2dCssH - padB);
          _l2dPxX[j] = clamp(_l2dPxX[j] + ux * push, padL, _l2dCssW - padR);
          _l2dPxY[j] = clamp(_l2dPxY[j] + uy * push, padT, _l2dCssH - padB);
        }
      }
    }
  }
}

function _distPtToSegSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    const ex = px - x1, ey = py - y1;
    return ex * ex + ey * ey;
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx, cy = y1 + t * dy;
  const ex = px - cx, ey = py - cy;
  return ex * ex + ey * ey;
}

function _hitTestLayout2dSegment(x1, y1, x2, y2) {
  const n = Math.min((state.fx || []).length, _L2D_MAX);
  for (let i = 0; i < n; i++) {
    if (_l2dSwipeSeen[i]) continue;
    const hitR = Math.max(20, _l2dHitR[i] + 7);
    if (_distPtToSegSq(_l2dPxX[i], _l2dPxY[i], x1, y1, x2, y2) <= hitR * hitR) {
      _l2dSwipeSeen[i] = 1;
      _l2dSwipeBuf[_l2dSwipeLen++] = i;
    }
  }
}

function _hitTestLayout2dPoint(px, py) {
  const n = Math.min((state.fx || []).length, _L2D_MAX);
  let best = -1, bestDistSq = Infinity;
  for (let i = 0; i < n; i++) {
    const hitR = Math.max(22, _l2dHitR[i] + 8);
    const dx = px - _l2dPxX[i], dy = py - _l2dPxY[i];
    const dSq = dx * dx + dy * dy;
    if (dSq <= hitR * hitR && dSq < bestDistSq) {
      bestDistSq = dSq;
      best = i;
    }
  }
  return best;
}

function drawLayout2D(tmSec, nowMs = 0, force = false) {
  if (!layout2dActive) return;
  const tNow = nowMs || performance.now();
  const minInterval = layout2dGesture.active ? 16 : 33;
  if (!force && (tNow - _l2dDrawLastMs) < minInterval) return;
  _l2dDrawLastMs = tNow;

  const cvs = $("#layout2dCanvas");
  if (!cvs) return;
  if (_l2dCssW <= 0 || _l2dCssH <= 0) fitLayout2dCanvas();
  const ctx = cvs.getContext("2d");
  if (!ctx) return;

  _computeLayout2dPositions();
  const fx = state.fx || [];
  const n = Math.min(fx.length, _L2D_MAX);
  const w = _l2dCssW, h = _l2dCssH;
  const l2d = (state && state.layout2d) ? state.layout2d : makeDefaultLayout2d();
  const proj = l2d.proj === "top" ? "top" : "front";

  ctx.save();
  ctx.setTransform(_l2dDpr, 0, 0, _l2dDpr, 0, 0);

  // Background console grid
  ctx.fillStyle = "#0b0e18";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const stepX = Math.max(28, w / 8);
  const stepY = Math.max(24, (h - 36) / 4);
  for (let gx = stepX; gx < w; gx += stepX) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h - 34); }
  for (let gy = stepY; gy < h - 34; gy += stepY) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
  ctx.stroke();

  const isPixelMode = !!(typeof layout2dSubMode !== "undefined" && layout2dSubMode === "pixel");
  const viewLiveInBlind = !!(typeof faderBlind !== "undefined" && faderBlind && typeof faderBlindView !== "undefined" && faderBlindView === "live");
  const fxTime = typeof getFxTimeSec === "function" ? getFxTimeSec(tmSec) : tmSec;

  // Fase 3 Avolites Titan Core: Live 2D Pixel Mapper spatial backdrop (zero-alloc, ~24fps)
  if (isPixelMode && typeof drawPixelMapBackdrop2D === "function") {
    drawPixelMapBackdrop2D(ctx, w, h, fxTime, tNow, viewLiveInBlind);
  }

  // Stage horizon / projection axis hint
  ctx.fillStyle = isPixelMode ? "rgba(226, 232, 240, 0.78)" : "rgba(148, 163, 184, 0.45)";
  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    isPixelMode
      ? "🎨 PIXEL FX 2D · Ketuk/geser kanvas untuk arahkan pusat atau sudut"
      : (layout2dMoveMode
        ? "✋ MODE SUSUN: Geser ikon untuk atur tata letak 2D"
        : (proj === "top" ? "TAMPAK ATAS (X/Z) · Usap jari untuk urutkan 1→N" : "DEPAN PANGGUNG (X/Y) · Truss ↑ / Lantai ↓ · Usap jari 1→N")),
    8, 6
  );

  // Populate zero-alloc order lookup map (live swipe takes priority while swiping; respect Blind "Lihat Live" view)
  _l2dOrderMap.fill(0);
  const swiping = !isPixelMode && layout2dGesture.active && layout2dGesture.mode === "swipe" && _l2dSwipeLen > 0;
  const curOrdSrc = isPixelMode ? null : getActiveLayoutOrder(viewLiveInBlind);
  const activeOrd = (!swiping && Array.isArray(curOrdSrc) && curOrdSrc.length >= 2) ? curOrdSrc : null;
  if (swiping) {
    for (let k = 0; k < _l2dSwipeLen; k++) {
      const fi = _l2dSwipeBuf[k];
      if (fi >= 0 && fi < _L2D_MAX) _l2dOrderMap[fi] = k + 1;
    }
  } else if (activeOrd) {
    for (let k = 0; k < activeOrd.length; k++) {
      const fi = activeOrd[k];
      if (fi >= 0 && fi < _L2D_MAX) _l2dOrderMap[fi] = k + 1;
    }
  }

  // Draw active custom order path line (1 -> 2 -> 3...)
  if (swiping && _l2dSwipeLen >= 2) {
    ctx.strokeStyle = "rgba(255, 179, 71, 0.88)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k < _l2dSwipeLen; k++) {
      const fi = _l2dSwipeBuf[k];
      if (k === 0) ctx.moveTo(_l2dPxX[fi], _l2dPxY[fi]);
      else ctx.lineTo(_l2dPxX[fi], _l2dPxY[fi]);
    }
    ctx.stroke();
  } else if (activeOrd && activeOrd.length >= 2) {
    ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    let started = false;
    for (let k = 0; k < activeOrd.length; k++) {
      const fi = activeOrd[k];
      if (fi < 0 || fi >= n) continue;
      if (!started) { ctx.moveTo(_l2dPxX[fi], _l2dPxY[fi]); started = true; }
      else ctx.lineTo(_l2dPxX[fi], _l2dPxY[fi]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw live finger swipe trail
  if (layout2dGesture.active && layout2dGesture.mode === "swipe" && _l2dTrailLen >= 2) {
    ctx.strokeStyle = "rgba(255, 200, 90, 0.36)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(_l2dTrailX[0], _l2dTrailY[0]);
    for (let k = 1; k < _l2dTrailLen; k++) ctx.lineTo(_l2dTrailX[k], _l2dTrailY[k]);
    ctx.stroke();
  }

  // Draw each fixture icon with live color + dimmer + selection + order badge
  for (let i = 0; i < n; i++) {
    const f = fx[i];
    const px = _l2dPxX[i], py = _l2dPxY[i], r = _l2dHitR[i];
    let eff;
    if (typeof testRaw !== "undefined" && testRaw && testRaw.active) {
      eff = f;
    } else if (typeof resolveStagePreviewFixtureOutput === "function") {
      eff = resolveStagePreviewFixtureOutput(i, f, fxTime);
    } else if (typeof computeEffectiveFixtureOutput === "function") {
      eff = computeEffectiveFixtureOutput(i, f, fxTime);
    } else {
      eff = f;
    }

    const bri = clamp((eff.dim || 0) / 255, 0, 1);
    let colCss = "#ffffff";
    if (eff.isBlinder || eff.isStrobeFlash) {
      colCss = "#ffffff";
    } else if (f.type === "beam") {
      const prof = getFixtureProfile(f);
      if (prof && prof.useColorWheel === false) {
        const v = clamp(eff.col || 0, 0, 255);
        colCss = v <= 7 ? "#ffffff" : (v <= 15 ? "#ffd28a" : `hsl(${Math.round(((v - 16) / 239) * 360)},100%,60%)`);
      } else {
        const slot = resolveBeamWheelSlot(eff.col, prof);
        colCss = slot ? slot.css : "#ffffff";
      }
    } else {
      const wAdd = Math.round((eff.w || 0) * 0.72);
      const rr = Math.min(255, Math.round((eff.r || 0) + wAdd));
      const gg = Math.min(255, Math.round((eff.g || 0) + wAdd));
      const bb = Math.min(255, Math.round((eff.b || 0) + wAdd));
      const rgbKey = (rr << 16) | (gg << 8) | bb;
      if (_l2dLastRgbKey[i] !== rgbKey) {
        _l2dLastRgbKey[i] = rgbKey;
        _l2dLastRgbCss[i] = `rgb(${rr},${gg},${bb})`;
      }
      colCss = _l2dLastRgbCss[i];
    }

    const ordNum = _l2dOrderMap[i];
    const isSel = swiping ? (_l2dSwipeSeen[i] === 1) : !!(sel && sel.has(i));

    // Soft glow halo proportional to live dimmer
    if (bri > 0.04) {
      ctx.save();
      ctx.globalAlpha = 0.22 + bri * 0.45;
      ctx.fillStyle = colCss;
      ctx.beginPath();
      ctx.arc(px, py, r + 4 + bri * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fixture body shape by type
    ctx.fillStyle = "#161b2a";
    ctx.strokeStyle = ordNum > 0
      ? (swiping ? "#ffb347" : "#22d3ee")
      : (isSel ? "#fbbf24" : "rgba(148,163,184,0.38)");
    ctx.lineWidth = (ordNum > 0 || isSel) ? 2.2 : 1.3;

    ctx.beginPath();
    if (f.type === "par") {
      const s = r * 0.88;
      ctx.roundRect ? ctx.roundRect(px - s, py - s, s * 2, s * 2, 5) : ctx.rect(px - s, py - s, s * 2, s * 2);
    } else if (f.type === "strobe") {
      const sw = r * 1.18, sh = r * 0.62;
      ctx.roundRect ? ctx.roundRect(px - sw, py - sh, sw * 2, sh * 2, 4) : ctx.rect(px - sw, py - sh, sw * 2, sh * 2);
    } else {
      ctx.arc(px, py, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Inner live emitter core
    ctx.save();
    ctx.globalAlpha = bri > 0.03 ? (0.3 + bri * 0.7) : 0.14;
    ctx.fillStyle = bri > 0.03 ? colCss : "#334155";
    ctx.beginPath();
    if (f.type === "strobe") {
      const sw = r * 0.88, sh = r * 0.34;
      ctx.rect(px - sw, py - sh, sw * 2, sh * 2);
    } else {
      ctx.arc(px, py, r * 0.56, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();

    // Fixture type glyph (B / P / S) inside center when dim is low, or tiny label below
    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.font = "700 9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const shortLbl = f.type === "par" ? `P${i + 1}` : (f.type === "strobe" ? `S${i + 1}` : `B${i + 1}`);
    ctx.fillText(shortLbl, px, py + r + 2);

    // Order number badge (1, 2, 3...) at top-right corner of icon
    if (ordNum > 0) {
      const bx = px + r * 0.78, by = py - r * 0.78;
      ctx.fillStyle = swiping ? "#f59e0b" : "#06b6d4";
      ctx.beginPath();
      ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#090d16";
      ctx.font = "800 9.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(ordNum), bx, by + 0.5);
    }
  }

  ctx.restore();
}

function setupLayout2dInteractions() {
  const cvs = $("#layout2dCanvas");
  if (!cvs || cvs.dataset.l2dBound) return;
  cvs.dataset.l2dBound = "1";

  const getLocalPt = (e) => {
    const rect = cvs.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  cvs.addEventListener("pointerdown", (e) => {
    if (!layout2dActive) return;
    if (layout2dGesture.active) return; // strict single pointerId lock
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    _computeLayout2dPositions();
    const pt = getLocalPt(e);
    layout2dGesture.active = true;
    layout2dGesture.pointerId = e.pointerId;
    layout2dGesture.moved = false;
    layout2dGesture.startX = pt.x;
    layout2dGesture.startY = pt.y;
    layout2dGesture.lastX = pt.x;
    layout2dGesture.lastY = pt.y;

    try { cvs.setPointerCapture(e.pointerId); } catch (_) {}

    if (typeof layout2dSubMode !== "undefined" && layout2dSubMode === "pixel") {
      layout2dGesture.mode = "pixel";
      const ok = (typeof handleLayout2dPixelTouch === "function")
        ? handleLayout2dPixelTouch(pt.x, pt.y, _l2dCssW, _l2dCssH, true)
        : false;
      if (ok === false) {
        cancelLayout2dGesture();
        return;
      }
      drawLayout2D(activeNowSec, performance.now(), true);
      return;
    }

    if (layout2dMoveMode) {
      layout2dGesture.mode = "drag";
      layout2dGesture.dragFxIdx = _hitTestLayout2dPoint(pt.x, pt.y);
      if (layout2dGesture.dragFxIdx >= 0 && typeof pushUndo === "function") {
        pushUndo();
      }
      return;
    }

    layout2dGesture.mode = "swipe";
    _l2dSwipeLen = 0;
    _l2dSwipeSeen.fill(0);
    _l2dTrailLen = 1;
    _l2dTrailX[0] = pt.x;
    _l2dTrailY[0] = pt.y;
    _hitTestLayout2dSegment(pt.x, pt.y, pt.x, pt.y);
    drawLayout2D(activeNowSec, performance.now(), true);
  });

  cvs.addEventListener("pointermove", (e) => {
    if (!layout2dGesture.active || e.pointerId !== layout2dGesture.pointerId) return;
    e.preventDefault();
    const pt = getLocalPt(e);
    const dx = pt.x - layout2dGesture.lastX;
    const dy = pt.y - layout2dGesture.lastY;
    if (!layout2dGesture.moved && ((pt.x - layout2dGesture.startX) ** 2 + (pt.y - layout2dGesture.startY) ** 2) > 36) {
      layout2dGesture.moved = true;
    }

    if (layout2dGesture.mode === "pixel") {
      if (typeof handleLayout2dPixelTouch === "function") {
        handleLayout2dPixelTouch(pt.x, pt.y, _l2dCssW, _l2dCssH, false);
      }
      drawLayout2D(activeNowSec, performance.now(), true);
      layout2dGesture.lastX = pt.x;
      layout2dGesture.lastY = pt.y;
      return;
    }

    if (layout2dGesture.mode === "drag") {
      const idx = layout2dGesture.dragFxIdx;
      if (idx >= 0 && idx < state.fx.length && _l2dCssW > 20 && _l2dCssH > 50) {
        if (!state.layout2d || typeof state.layout2d !== "object") state.layout2d = makeDefaultLayout2d();
        if (!state.layout2d.manualPos || typeof state.layout2d.manualPos !== "object") state.layout2d.manualPos = {};
        const u = clamp(pt.x / _l2dCssW, 0.05, 0.95);
        const v = clamp(pt.y / Math.max(40, _l2dCssH - 34), 0.08, 0.92);
        state.layout2d.manualPos[idx] = { u: Number(u.toFixed(4)), v: Number(v.toFixed(4)) };
        _l2dPosDirty = true;
        if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
        drawLayout2D(activeNowSec, performance.now(), true);
      }
      layout2dGesture.lastX = pt.x;
      layout2dGesture.lastY = pt.y;
      return;
    }

    if (dx * dx + dy * dy >= 9 && _l2dTrailLen < _l2dTrailX.length) {
      _l2dTrailX[_l2dTrailLen] = pt.x;
      _l2dTrailY[_l2dTrailLen] = pt.y;
      _l2dTrailLen++;
    }
    _hitTestLayout2dSegment(layout2dGesture.lastX, layout2dGesture.lastY, pt.x, pt.y);
    layout2dGesture.lastX = pt.x;
    layout2dGesture.lastY = pt.y;
    drawLayout2D(activeNowSec, performance.now(), true);
  });

  const finishPointer = (e, cancelled) => {
    if (!layout2dGesture.active || e.pointerId !== layout2dGesture.pointerId) return;
    e.preventDefault();
    const wasDrag = layout2dGesture.mode === "drag";
    const wasPixel = layout2dGesture.mode === "pixel";
    const wasMoved = layout2dGesture.moved;
    const swLen = _l2dSwipeLen;
    let swiped = null;
    if (!cancelled && !wasDrag && !wasPixel && swLen > 0) {
      swiped = new Array(swLen);
      for (let k = 0; k < swLen; k++) swiped[k] = _l2dSwipeBuf[k];
    }
    cancelLayout2dGesture();

    if (cancelled) return;
    if (wasPixel) {
      if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof persist === "function") persist();
      return;
    }
    if (wasDrag) {
      syncLayout2dUI();
      if (typeof persist === "function") persist();
      return;
    }
    if (swiped && swiped.length >= 2) {
      setLayout2dOrder(swiped, { updateSel: true });
      const previewTxt = swiped.slice(0, 6).map((i) => "L" + (i + 1)).join("→") + (swiped.length > 6 ? "…" : "");
      showToast(`✨ Urutan Swipe 2D: ${previewTxt} (${swiped.length} lampu)`, "ok");
    } else if (swiped && swiped.length === 1 && !wasMoved) {
      // Single tap selects that fixture without destroying an active multi-fixture custom order
      sel = new Set([swiped[0]]);
      if (typeof syncSelectionUI === "function") syncSelectionUI();
      drawLayout2D(activeNowSec, performance.now(), true);
    }
  };

  cvs.addEventListener("pointerup", (e) => finishPointer(e, false));
  cvs.addEventListener("pointercancel", (e) => finishPointer(e, true));
  cvs.addEventListener("lostpointercapture", () => {
    if (layout2dGesture.active) cancelLayout2dGesture();
  });

  window.addEventListener("blur", () => {
    if (layout2dGesture.active) cancelLayout2dGesture();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && layout2dGesture.active) cancelLayout2dGesture();
  });
  window.addEventListener("resize", () => {
    if (layout2dActive) {
      fitLayout2dCanvas();
      drawLayout2D(activeNowSec, performance.now(), true);
    }
  });
}

function syncLayout2dUI() {
  const l2d = (state && state.layout2d) ? state.layout2d : makeDefaultLayout2d();
  const ord = Array.isArray(l2d.order) ? l2d.order : [];
  const hasOrd = ord.length >= 2;
  const hasManual = !!(l2d.manualPos && Object.keys(l2d.manualPos).length > 0);

  const btnTog = $("#btnToggleLayout2D");
  if (btnTog) {
    btnTog.setAttribute("aria-pressed", String(!!layout2dActive));
    btnTog.classList.toggle("is-active", !!layout2dActive);
    btnTog.textContent = layout2dActive ? "🎲" : "⊞";
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();

  const btnProj = $("#btnL2dProj");
  if (btnProj) btnProj.textContent = l2d.proj === "top" ? "Atas X/Z" : "Depan X/Y";

  const btnMove = $("#btnL2dMove");
  if (btnMove) {
    btnMove.setAttribute("aria-pressed", String(!!layout2dMoveMode));
    btnMove.classList.toggle("is-toggle-cyan", !!layout2dMoveMode);
  }

  const btnAutoPos = $("#btnL2dAutoPos");
  if (btnAutoPos) btnAutoPos.classList.toggle("hidden", !hasManual);

  const btnResetOrd = $("#btnL2dResetOrder");
  if (btnResetOrd) {
    btnResetOrd.classList.toggle("hidden", !hasOrd);
  }

  const badge = $("#l2dOrderBadge");
  if (badge) {
    badge.textContent = hasOrd ? `1→${ord.length}` : "Rig";
    badge.classList.toggle("is-custom", hasOrd);
  }

  const isPixelMode = !!(typeof layout2dSubMode !== "undefined" && layout2dSubMode === "pixel");
  const btnModeOrd = $("#btnL2dModeOrder");
  const btnModePx = $("#btnL2dModePixel");
  const ordTools = $("#l2dOrderTools");
  const pxTools = $("#l2dPixelTools");
  if (btnModeOrd) {
    btnModeOrd.setAttribute("aria-pressed", String(!isPixelMode));
    btnModeOrd.classList.toggle("is-toggle-cyan", !isPixelMode);
  }
  if (btnModePx) {
    btnModePx.setAttribute("aria-pressed", String(isPixelMode));
    btnModePx.classList.toggle("is-toggle-cyan", isPixelMode);
  }
  if (ordTools) ordTools.classList.toggle("hidden", isPixelMode);
  if (pxTools) pxTools.classList.toggle("hidden", !isPixelMode);
}
