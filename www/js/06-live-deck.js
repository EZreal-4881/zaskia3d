"use strict";
/* ============================================================================
   Zaskia3D — 06-live-deck.js: Tab Live Pro Final Build (v7.8.0)
   - Bar Busking Atas: Busk Fade (0-3s), Momentary Impact (BO Hold/Build/Drop), 1-Klik Release
   - Look Instan Custom (Rekam Slot & Reset Default) + Group Master Sub-Dimmer (Beam/Par/Strobe %)
   - Deck Busking 3-in-1: Warna Non-Destruktif (Grid/Split/Kontras) · Optik Non-Destruktif · Gerak
   - Auto-Busk Pro (4 Filter Elemen + Ganti Sekarang) & Safe Lamp/Motor Hold 3s
   ============================================================================ */

const LOOK_LABELS = {
  mc: "MC / Sambutan",
  foto: "Foto / Cerah",
  slow: "Slow Galau",
  mid: "Asik / Mid",
  hype: "Hype / Drop",
  park: "Safe Park (Dim 0)"
};

const LOOK_DEFAULT_SUBS = {
  mc: "Putih Depan",
  foto: "Warm Cerah",
  slow: "Biru + Gobo",
  mid: "Kipas Ballyhoo",
  hype: "FlyOut Prisma",
  park: "Beam Dim 0"
};

function hasActiveLiveOptics() {
  const o = liveOverride && liveOverride.optics;
  if (!o) return false;
  return o.gobo !== null || o.prism !== null || !!o.spin || o.frost !== null || o.strobe !== null;
}

function _normalizeGmEntry(cur, fallbackPct = 100) {
  if (!cur || typeof cur !== "object") {
    return { pct: clamp(Math.round(Number(fallbackPct) || 0), 0, 100), mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 };
  }
  cur.pct = clamp(Math.round(Number(cur.pct ?? fallbackPct)), 0, 100);
  cur.mode = cur.mode === "limit" ? "limit" : "scale";
  cur.mute = !!cur.mute;
  cur.hue = clamp(Math.round(Number(cur.hue ?? 0)), -180, 180);
  cur.sat = clamp(Math.round(Number(cur.sat ?? 100)), 0, 100);
  cur.strobe = clamp(Math.round(Number(cur.strobe ?? 0)), 0, 255);
  return cur;
}

function ensureGroupMastersState() {
  if (!state.groupMasters || typeof state.groupMasters !== "object") {
    state.groupMasters = typeof makeDefaultGroupMasters === "function"
      ? makeDefaultGroupMasters()
      : {
          beam: { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 },
          par: { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 },
          strobe: { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 }
        };
  }
  ["beam", "par", "strobe"].forEach((t) => {
    const fb = (groupSubDim && groupSubDim[t] !== undefined) ? groupSubDim[t] : 100;
    state.groupMasters[t] = _normalizeGmEntry(state.groupMasters[t], fb);
    if (groupSubDim) groupSubDim[t] = state.groupMasters[t].pct;
  });
  return state.groupMasters;
}

function getGroupMasterEntry(key) {
  const gms = ensureGroupMastersState();
  const cur = gms[key];
  if (cur && typeof cur === "object") {
    const n = _normalizeGmEntry(cur, 100);
    return { pct: n.pct, mode: n.mode, mute: n.mute, hue: n.hue, sat: n.sat, strobe: n.strobe };
  }
  return { pct: 100, mode: "scale", mute: false, hue: 0, sat: 100, strobe: 0 };
}

function isGroupMixerFxActive(entry) {
  if (!entry || typeof entry !== "object") return false;
  return (Math.round(Number(entry.hue || 0)) !== 0) || (Math.round(Number(entry.sat ?? 100)) < 100) || (Math.round(Number(entry.strobe || 0)) > 0);
}

function getActiveSubDimSummary() {
  const gms = ensureGroupMastersState();
  const b = gms.beam.pct;
  const p = gms.par.pct;
  const s = gms.strobe.pct;
  const items = [];
  let muteCount = 0, hueCount = 0, satCount = 0, strobeCount = 0, limitCount = 0, customReducedCount = 0;

  const inspectKey = (k, lbl, isCustom) => {
    const e = gms[k];
    if (!e || typeof e !== "object") return;
    const dimMod = e.pct < 100;
    const muteOn = !!e.mute;
    const hueOn = (e.hue || 0) !== 0;
    const satOn = (e.sat ?? 100) < 100;
    const strOn = (e.strobe || 0) > 0;
    if (muteOn) muteCount++;
    if (hueOn) hueCount++;
    if (satOn) satCount++;
    if (strOn) strobeCount++;
    if (dimMod || muteOn || hueOn || satOn || strOn) {
      if (isCustom) customReducedCount++;
      if (dimMod && e.mode === "limit") limitCount++;
      items.push({ key: k, name: lbl, pct: e.pct, mode: e.mode === "limit" ? "limit" : "scale", mute: muteOn, hue: e.hue || 0, sat: e.sat ?? 100, strobe: e.strobe || 0 });
    }
  };
  inspectKey("beam", "Beam", false);
  inspectKey("par", "Par", false);
  inspectKey("strobe", "Strobe", false);

  const grps = Array.isArray(state.customGroups) ? state.customGroups : [];
  for (let i = 0; i < grps.length; i++) {
    const g = grps[i];
    if (!g || !g.id) continue;
    inspectKey("grp:" + g.id, g.name || "Grup", true);
  }
  const activeCount = items.length;
  return {
    b, p, s,
    activeCount,
    limitCount,
    muteCount,
    hueCount,
    satCount,
    strobeCount,
    customReducedCount,
    anyReduced: activeCount > 0,
    anyFx: (muteCount + hueCount + satCount + strobeCount) > 0,
    items
  };
}

function captureBuskFadeFrom(targetIndices = null, opts = null) {
  const fadeSec = (opts && Number.isFinite(Number(opts.fadeSec)))
    ? Math.max(0, Number(opts.fadeSec))
    : Number((state && state.buskFadeSec) || 0);
  const hasTiming = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
  const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
  const isBlindFreeze = isBlindNow && typeof faderBlindMode !== "undefined" && faderBlindMode === "freeze";
  if ((fadeSec <= 0.02 && !hasTiming) || typeof computeEffectiveFixtureOutput !== "function" || isBlindFreeze) {
    if (!isBlindFreeze) liveBuskBlend = null;
    return;
  }
  const nowMs = activeNowMs || performance.now();
  const prevTotalMs = liveBuskBlend ? (liveBuskBlend.totalMs || ((liveBuskBlend.durMs || 0) + (liveBuskBlend.maxDelayMs || 0))) : 0;
  const prevActive = !!(liveBuskBlend && nowMs < (liveBuskBlend.t0Ms + prevTotalMs));
  const colorOnly = !!(opts && opts.colorOnly && !(prevActive && !liveBuskBlend.colorOnly));
  const opticsOnly = !!(opts && opts.opticsOnly && !(prevActive && !liveBuskBlend.opticsOnly));

  const fxTime = getFxTimeSec(activeNowSec);
  const srcFx = (isBlindNow && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length)
    ? blindBaseFx
    : state.fx;
  const fromArr = srcFx.map((f, i) => Object.assign({}, computeEffectiveFixtureOutput(i, f, fxTime, true, false, false, isBlindNow ? "live_base" : null)));
  let durMs = Math.round(fadeSec * 1000);
  let delaysByFx = null;
  let fadeDurByFx = null;
  let maxDelayMs = 0;
  let totalMs = durMs;
  if (hasTiming && typeof fillMatricksDelaysByFixture === "function") {
    const cfg = typeof getActiveSweepMatricksCfg === "function" ? getActiveSweepMatricksCfg(true) : null;
    const hasCustomOrd = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(isBlindNow);
    let orderedTargets = targetIndices;
    if (hasCustomOrd && typeof orderFixtureIndicesByLayout === "function") {
      orderedTargets = Array.isArray(targetIndices) && targetIndices.length
        ? orderFixtureIndicesByLayout(targetIndices, isBlindNow)
        : (typeof getOrderedAllFixtureIndices === "function" ? getOrderedAllFixtureIndices(isBlindNow) : targetIndices);
    }
    const sw = fillMatricksDelaysByFixture(orderedTargets, cfg, null, { preserveOrder: hasCustomOrd, fadeSec });
    if (sw.maxDelayMs > 0) {
      delaysByFx = sw.delaysByFx;
      maxDelayMs = sw.maxDelayMs;
      if (sw.timingMode === "overlap") {
        durMs = Math.round(sw.perFxFadeMs || durMs);
        fadeDurByFx = sw.fadeDurByFx || null;
        totalMs = Math.max(Math.round(fadeSec * 1000), durMs + maxDelayMs);
      } else {
        totalMs = durMs + maxDelayMs;
      }
    }
  }
  if (durMs <= 20 && maxDelayMs <= 0) {
    liveBuskBlend = null;
    return;
  }
  liveBuskBlend = {
    t0Ms: nowMs,
    durMs,
    maxDelayMs,
    totalMs,
    delaysByFx,
    fadeDurByFx,
    fromArr,
    colorOnly,
    opticsOnly
  };
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
}

function setLiveMatricksTimingMode(mode, showFeedback = false) {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  state.matricks.timingMode = mode === "overlap" ? "overlap" : "delay";
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
  if (showFeedback) {
    showToast(state.matricks.timingMode === "overlap"
      ? `🌊 Mode MAtricks: Overlap % (${state.matricks.overlapPct ?? 100}%)`
      : `🌊 Mode MAtricks: Delay Sweep (${state.matricks.delaySweepSec ?? 0}s)`);
  }
}

function setLiveDelaySweepSec(sec, showFeedback = false) {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  const next = Number(clamp(Number(sec) || 0, 0, 4).toFixed(2));
  state.matricks.timingMode = "delay";
  state.matricks.delaySweepSec = next;
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
  if (showFeedback) {
    showToast(next > 0.02 ? `🌊 Delay Sweep: 0s → ${next}s` : "🌊 Delay Sweep: OFF (serempak)");
  }
}

function setLiveMatricksOverlapPct(pct, showFeedback = false) {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  const next = Math.round(clamp(Number(pct ?? 100), 0, 100));
  state.matricks.timingMode = "overlap";
  state.matricks.overlapPct = next;
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
  if (showFeedback) {
    showToast(next < 100 ? `🌊 Fixture Overlap: ${next}% (${next === 0 ? "Domino Penuh" : "Berurutan"})` : "🌊 Fixture Overlap: 100% (Serentak)");
  }
}

function toggleLivePaletteTiming() {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  state.matricks.paletteTiming = state.matricks.paletteTiming === false ? true : false;
  syncLiveMatricksUI();
  persist();
  showToast(state.matricks.paletteTiming
    ? "🎨 Live Palette Timing AKTIF (Palette ikuti Fade & Delay/Overlap)."
    : "🎨 Live Palette Timing OFF (Palette langsung Snap).");
}

function setLiveMatricksWings(wingsVal, showFeedback = false) {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  const w = [0, 2, 4].includes(Number(wingsVal)) ? Number(wingsVal) : 0;
  state.matricks.wings = w;
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
  if (showFeedback) {
    showToast(w >= 2 ? `⇄ Sweep Wings: ${w} (simetris)` : "⇄ Sweep Wings: OFF");
  }
}

function toggleLiveMatricksShuffle() {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  state.matricks.shuffle = !state.matricks.shuffle;
  if (state.matricks.shuffle && !state.matricks.shuffleSeed) state.matricks.shuffleSeed = 1;
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
}

function reshuffleLiveMatricks() {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  state.matricks.shuffleSeed = (Math.max(1, Number(state.matricks.shuffleSeed) || 1) % 9999) + 1;
  syncLiveMatricksUI();
  persist();
  showToast(`🎲 Urutan acak Sweep baru (#${state.matricks.shuffleSeed}).`);
}

function cycleLiveMatricksDir() {
  if (!state.matricks || typeof state.matricks !== "object") state.matricks = makeDefaultMatricks();
  const cur = state.matricks.dirMode || "fwd";
  state.matricks.dirMode = cur === "fwd" ? "rev" : (cur === "rev" ? "bounce" : "fwd");
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
}

function resetLiveMatricks(showMsg = true) {
  state.matricks = makeDefaultMatricks();
  matricksBounceFlip = false;
  syncLiveMatricksUI();
  syncCustomBoardActiveStates();
  persist();
  if (showMsg) showToast("↺ MAtricks Delay Sweep direset ke Normal (0s).", "ok");
}

function toggleLiveMatricksPane(forceOpen = null) {
  liveMatricksPaneOpen = forceOpen === null ? !liveMatricksPaneOpen : !!forceOpen;
  syncLiveMatricksUI();
}

function syncLiveMatricksUI() {
  const mt = (state && state.matricks && typeof state.matricks === "object") ? state.matricks : makeDefaultMatricks();
  const isOverlap = mt.timingMode === "overlap";
  const dly = Number(mt.delaySweepSec) || 0;
  const ovPct = Math.round(clamp(Number(mt.overlapPct ?? 100), 0, 100));
  const palTiming = mt.paletteTiming !== false;
  const wg = typeof resolveMatricksWings === "function" ? resolveMatricksWings(mt) : (Number(mt.wings) || 0);
  const shuf = !!mt.shuffle;
  const dir = mt.dirMode || "fwd";
  const timingActive = isOverlap ? (ovPct < 100) : (dly > 0.02);
  const anyActive = timingActive || wg >= 2 || shuf || dir !== "fwd";

  const tog = $("#btnLiveMatricksToggle");
  if (tog) {
    tog.setAttribute("aria-expanded", String(!!liveMatricksPaneOpen));
    tog.setAttribute("aria-pressed", String(anyActive));
    tog.classList.toggle("is-toggle-cyan", anyActive);
    const parts = [];
    if (isOverlap && ovPct < 100) parts.push(`${ovPct}%`);
    else if (!isOverlap && dly > 0.02) parts.push(`${dly % 1 === 0 ? dly.toFixed(0) : dly}s`);
    if (wg >= 2) parts.push(`W${wg}`);
    if (shuf) parts.push("🎲");
    if (dir === "rev") parts.push("←");
    else if (dir === "bounce") parts.push("⇄");
    tog.textContent = parts.length ? `🌊 ${parts.join("·")}` : (isOverlap ? "🌊 Ov%" : "🌊 Sweep");
  }

  const pane = $("#liveMatricksPane");
  if (pane) pane.classList.toggle("hidden", !liveMatricksPaneOpen);

  const bModeDly = $("#btnMatricksModeDelay");
  const bModeOv = $("#btnMatricksModeOverlap");
  if (bModeDly) {
    bModeDly.setAttribute("aria-pressed", String(!isOverlap));
    bModeDly.classList.toggle("is-toggle-cyan", !isOverlap);
  }
  if (bModeOv) {
    bModeOv.setAttribute("aria-pressed", String(isOverlap));
    bModeOv.classList.toggle("is-toggle-cyan", isOverlap);
  }
  if ($("#liveMatricksDelayRow")) $("#liveMatricksDelayRow").classList.toggle("hidden", isOverlap);
  if ($("#liveMatricksOverlapRow")) $("#liveMatricksOverlapRow").classList.toggle("hidden", !isOverlap);

  $$(".live-sweep-chip").forEach((b) => {
    const v = Number(b.dataset.sweep);
    const on = !isOverlap && Math.abs(v - dly) < 0.02;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-toggle-cyan", on && v > 0.02);
  });
  $$(".live-overlap-chip").forEach((b) => {
    const v = Number(b.dataset.overlap);
    const on = isOverlap && v === ovPct;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-toggle-cyan", on && v < 100);
  });

  const bPalT = $("#btnLivePaletteTiming");
  if (bPalT) {
    bPalT.setAttribute("aria-pressed", String(palTiming));
    bPalT.classList.toggle("is-toggle-cyan", palTiming);
  }

  $$(".live-mwings-chip").forEach((b) => {
    const v = Number(b.dataset.mwings);
    const on = v === wg;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-toggle-cyan", on && v >= 2);
  });
  const bShuf = $("#btnLiveMatricksShuffle");
  if (bShuf) {
    bShuf.setAttribute("aria-pressed", String(shuf));
    bShuf.classList.toggle("is-toggle-cyan", shuf);
  }
  const bReshuf = $("#btnLiveMatricksReshuffle");
  if (bReshuf) bReshuf.classList.toggle("hidden", !shuf);

  const bDir = $("#btnLiveMatricksDir");
  if (bDir) {
    bDir.textContent = dir === "rev" ? (wg >= 2 ? "← Luar→Tengah" : "← R→L") : (dir === "bounce" ? "⇄ Bounce" : (wg >= 2 ? "→ Tengah→Luar" : "→ L→R"));
    bDir.setAttribute("aria-pressed", String(dir !== "fwd"));
  }

  const bRst = $("#btnLiveMatricksReset");
  if (bRst) bRst.classList.toggle("hidden", !anyActive);

  const hint = $("#liveMatricksHint");
  if (hint) {
    const ordTag = (typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false))
      ? ` · 🔀 2D Order (${state.layout2d.order.length})`
      : "";
    const palTag = palTiming ? " · 🎨Pal Timing" : " · 🎨Pal Snap";
    const shape = shuf
      ? `Acak #${mt.shuffleSeed || 1}`
      : (wg >= 2
          ? (dir === "rev" ? `Luar → Tengah (W${wg})` : (dir === "bounce" ? `Tengah ⇄ Luar (W${wg})` : `Tengah → Luar (W${wg})`))
          : (dir === "rev" ? "Kanan → Kiri" : (dir === "bounce" ? "Kiri ⇄ Kanan" : "Kiri → Kanan")));
    const fadeTxt = (state.buskFadeSec || 0) > 0.02 ? ` + Fade ${state.buskFadeSec}s` : " (Snap)";
    if (isOverlap) {
      if (ovPct >= 100) {
        hint.textContent = `Overlap 100% (Serentak) · Pilih 75%→0% untuk domino Avolites${palTag}${ordTag}`;
      } else {
        const desc = ovPct === 0 ? "Domino Penuh" : (ovPct === 50 ? "Setengah Fade" : `${ovPct}%`);
        hint.textContent = `🌊 Overlap ${ovPct}% (${desc}) · ${shape}${fadeTxt}${palTag}${ordTag}`;
      }
    } else if (dly <= 0.02) {
      hint.textContent = `Normal (0s serempak) · Pilih Delay (s) atau saklar % Overlap${palTag}${ordTag}`;
    } else {
      hint.textContent = `🌊 0s→${dly}s · ${shape}${fadeTxt}${palTag}${ordTag}`;
    }
  }
}

function syncMomentaryImpactBadge() {
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
}

function syncLiveDeckProUI() {
  // Busk Fade dropdown
  if ($("#liveBuskFadeSel")) $("#liveBuskFadeSel").value = String(state.buskFadeSec || 0);

  // Live Lock hides Look record/reset buttons
  $$(".live-edit-ctrl").forEach((el) => el.classList.toggle("hidden", !!liveLocked));
  if (liveLocked && lookRecMode) lookRecMode = false;
  if ($("#btnLookRecMode")) {
    $("#btnLookRecMode").setAttribute("aria-pressed", String(!!lookRecMode));
    $("#btnLookRecMode").textContent = lookRecMode ? "✓ Batal Rekam" : "💾 Rekam";
  }
  if ($("#lookRecBanner")) $("#lookRecBanner").classList.toggle("hidden", !lookRecMode);

  // Deck 3-in-1 tabs (Warna / Optik / Gerak)
  $$(".live-deck-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ldtab === liveDeckTab)));
  if ($("#liveDeckCol")) $("#liveDeckCol").classList.toggle("hidden", liveDeckTab !== "col");
  if ($("#liveDeckOpt")) $("#liveDeckOpt").classList.toggle("hidden", liveDeckTab !== "opt");
  if ($("#liveDeckMot")) $("#liveDeckMot").classList.toggle("hidden", liveDeckTab !== "mot");

  // Color Sub-tabs (Grid / Split / Kontras)
  $$(".live-col-sub").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lcsub === liveColorSub)));
  if ($("#liveColGridWrap"))     $("#liveColGridWrap").classList.toggle("hidden", liveColorSub !== "grid");
  if ($("#liveColSplitWrap"))    $("#liveColSplitWrap").classList.toggle("hidden", liveColorSub !== "split");
  if ($("#liveColContrastWrap")) $("#liveColContrastWrap").classList.toggle("hidden", liveColorSub !== "contrast");

  // Auto-Busk / Mic Beat Flip 2-in-1
  $$(".live-auto-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.latab === liveAutoTab)));
  if ($("#liveAutoBuskPane")) $("#liveAutoBuskPane").classList.toggle("hidden", liveAutoTab !== "busk");
  if ($("#liveAutoMicPane"))  $("#liveAutoMicPane").classList.toggle("hidden", liveAutoTab !== "mic");

  // Active Green Dots on Sub-Tabs
  const colOn = !!liveOverride.color;
  const optOn = hasActiveLiveOptics();
  const motOn = !!((patTargets && patTargets.length && !fxStopping.beam) || (chaseRunning && !fxStopping.chase));
  if ($("#liveDotCol"))  $("#liveDotCol").classList.toggle("hidden", !colOn);
  if ($("#liveDotOpt"))  $("#liveDotOpt").classList.toggle("hidden", !optOn);
  if ($("#liveDotMot"))  $("#liveDotMot").classList.toggle("hidden", !motOn);
  if ($("#liveDotBusk")) $("#liveDotBusk").classList.toggle("hidden", !autoBusk.active);
  if ($("#liveDotMic"))  $("#liveDotMic").classList.toggle("hidden", !micBeat.active);

  const beamFxOn = !!(patTargets && patTargets.length && !fxStopping.beam);
  $$(".live-fx-pad").forEach((b) => {
    const on = b.dataset.fx !== "stop" && beamFxOn && state.pp && state.pp.type === b.dataset.fx;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-active", on);
  });

  // Live Optics buttons & Strobe fader visual
  const opt = liveOverride.optics || {};
  $$(".live-opt-btn").forEach((b) => {
    const k = b.dataset.optkind;
    const v = Number(b.dataset.optval);
    const active = (opt[k] !== null && opt[k] !== undefined && Number(opt[k]) === v);
    b.setAttribute("aria-pressed", String(active));
  });
  if ($("#btnLiveOptSpin")) $("#btnLiveOptSpin").setAttribute("aria-pressed", String(!!opt.spin));
  if ($("#btnLiveStrobeKill")) $("#btnLiveStrobeKill").setAttribute("aria-pressed", String(opt.strobe === 0));
  if ($("#btnLiveClearOpt")) $("#btnLiveClearOpt").classList.toggle("hidden", !optOn);
  if ($("#liveOptStatus")) {
    if (optOn) {
      const parts = [];
      if (opt.gobo !== null) parts.push("Gobo:" + (GOBO_SLOTS[resolveBeamGoboIndex(opt.gobo)]?.name || opt.gobo));
      if (opt.prism !== null) parts.push("Pris:" + (opt.prism === 0 ? "Off" : (opt.prism < 85 ? "3S" : (opt.prism < 170 ? "5S" : "8S"))));
      if (opt.spin) parts.push("Spin");
      if (opt.frost !== null) parts.push("Frost:" + Math.round((opt.frost / 255) * 100) + "%");
      if (opt.strobe !== null) parts.push("Str:" + (opt.strobe === 0 ? "Kill" : opt.strobe));
      $("#liveOptStatus").textContent = "AKTIF: " + parts.join(" · ");
    } else {
      $("#liveOptStatus").textContent = "Override optik non-destruktif (klik ulang = lepas)";
    }
  }
  const strTrack = $("#liveOptStrobeTrack");
  const strVal = opt.strobe !== null && opt.strobe !== undefined ? opt.strobe : 0;
  if (strTrack && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(strTrack, strVal, 255);
  if ($("#liveOptStrobeOut")) {
    $("#liveOptStrobeOut").textContent = opt.strobe === null ? "Off" : (opt.strobe === 0 ? "Kill" : String(Math.round(opt.strobe)));
  }

  // Live Mixer Rack (Scale/Limit + Mute + Blinder + Hue/Sat/Strobe) UI & Badge — Built-in + Custom Groups
  const sub = getActiveSubDimSummary();
  const gms = ensureGroupMastersState();
  ["beam", "par", "strobe"].forEach((t) => {
    const entry = gms[t];
    const val = entry.pct;
    const isLim = entry.mode === "limit";
    const isMuted = !!entry.mute;
    const isBlinding = !!(typeof groupBlinderActive === "object" && groupBlinderActive && groupBlinderActive[t]);
    const fxOn = isGroupMixerFxActive(entry);
    const fxOpen = !!(typeof groupMixerExpanded === "object" && groupMixerExpanded && groupMixerExpanded[t]);
    ["", "custom"].forEach((pfx) => {
      const idBase = pfx ? "customSub" : "sub";
      const tr = $("#" + idBase + "DimTrack_" + t);
      if (tr && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(tr, val, 100);
      const outEl = $("#" + idBase + "DimOut_" + t);
      if (outEl) outEl.textContent = isMuted ? "MUTE" : (val + "%");
      const mBtn = $("#" + idBase + "ModeBtn_" + t);
      if (mBtn) {
        mBtn.textContent = isLim ? "LIM" : "SCL";
        mBtn.classList.toggle("is-limit", isLim);
        mBtn.setAttribute("aria-pressed", String(isLim));
        mBtn.title = isLim
          ? "Mode LIMIT (Inhibitive): menjepit batas maksimal dimmer"
          : "Mode SCALE (Proporsional): mengalikan dimmer";
      }
      const muteBtn = $("#" + idBase + "MuteBtn_" + t);
      if (muteBtn) {
        muteBtn.classList.toggle("is-muted", isMuted);
        muteBtn.setAttribute("aria-pressed", String(isMuted));
      }
      const blBtn = $("#" + idBase + "BlindBtn_" + t);
      if (blBtn) {
        blBtn.classList.toggle("is-blinding", isBlinding);
        blBtn.setAttribute("aria-pressed", String(isBlinding));
      }
      const fxTog = $("#" + idBase + "FxToggle_" + t);
      if (fxTog) {
        fxTog.classList.toggle("is-fx-on", fxOn);
        fxTog.setAttribute("aria-pressed", String(fxOpen));
        fxTog.setAttribute("aria-expanded", String(fxOpen));
      }
      const fxPane = $("#" + idBase + "FxPane_" + t);
      if (fxPane) fxPane.classList.toggle("hidden", !fxOpen);
      const hInp = $("#" + idBase + "Hue_" + t);
      const hOut = $("#" + idBase + "HueOut_" + t);
      if (hInp) { hInp.value = String(entry.hue || 0); if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(hInp); }
      if (hOut) hOut.textContent = (entry.hue > 0 ? "+" : "") + (entry.hue || 0) + "°";
      const sInp = $("#" + idBase + "Sat_" + t);
      const sOut = $("#" + idBase + "SatOut_" + t);
      if (sInp) { sInp.value = String(entry.sat ?? 100); if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(sInp); }
      if (sOut) sOut.textContent = (entry.sat ?? 100) + "%";
      const stInp = $("#" + idBase + "Str_" + t);
      const stOut = $("#" + idBase + "StrOut_" + t);
      if (stInp) { stInp.value = String(entry.strobe || 0); if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(stInp); }
      if (stOut) stOut.textContent = (entry.strobe || 0) > 0 ? String(entry.strobe) : "Off";
    });
  });
  renderCustomGroupMasterRows();
  const mixTags = [];
  if (sub.muteCount > 0) mixTags.push(`M${sub.muteCount}`);
  if (sub.hueCount > 0 || sub.satCount > 0) mixTags.push("COL");
  if (sub.strobeCount > 0) mixTags.push("STR");
  if (sub.limitCount > 0) mixTags.push("LIM");
  const subTxt = sub.anyReduced
    ? (sub.customReducedCount > 0 || mixTags.length > 0
        ? `🎚 Mixer (${sub.activeCount}${mixTags.length ? " " + mixTags.join("·") : ""})`
        : `🎚 Sub · B${sub.b} P${sub.p} S${sub.s}`)
    : "🎚 Live Mixer";
  const lSubSum = $("#liveSubmasterSummary");
  if (lSubSum) {
    lSubSum.textContent = subTxt;
    lSubSum.style.color = sub.anyReduced ? "var(--acc)" : "";
  }
  const cSubSum = $("#customSubmasterSummary");
  if (cSubSum) {
    cSubSum.textContent = subTxt;
    cSubSum.style.color = sub.anyReduced ? "var(--acc)" : "";
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  syncMasterSpeedCrossUI();
  syncSubSpeedDrawerUI();
  syncLiveMatricksUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();

  // Auto-Busk 4 Filter Checkboxes
  const abf = state.autoBuskFilter || { pat: true, col: true, opt: true, chase: true };
  if ($("#chkBuskPat"))   $("#chkBuskPat").checked = abf.pat !== false;
  if ($("#chkBuskCol"))   $("#chkBuskCol").checked = abf.col !== false;
  if ($("#chkBuskOpt"))   $("#chkBuskOpt").checked = abf.opt !== false;
  if ($("#chkBuskChase")) $("#chkBuskChase").checked = abf.chase !== false;

  // Busking Top Bar Summary
  const sumEl = $("#liveBuskSummary");
  if (sumEl) {
    const acts = [];
    if (liveOverride.look) acts.push(LOOK_LABELS[liveOverride.look] || liveOverride.look);
    if (colOn) acts.push("Warna");
    if (optOn) acts.push("Optik");
    if (sub.anyReduced) acts.push("SubDim");
    sumEl.textContent = acts.length ? ("Aktif: " + acts.join(" + ")) : "";
    sumEl.classList.toggle("hidden", !acts.length);
  }

  syncMomentaryImpactBadge();
}

function syncLiveOverrideUI() {
  const lk = liveOverride.look;
  const custMap = (state && state.customLooks) || {};
  $$(".quick-look").forEach((b) => {
    const k = b.dataset.look;
    const on = k === lk;
    const isCust = !!(custMap[k] && Array.isArray(custMap[k].state));
    b.classList.toggle("is-active", on);
    b.classList.toggle("is-custom-saved", isCust);
    b.classList.toggle("is-rec-target", !!lookRecMode);
    b.setAttribute("aria-pressed", String(on));
    const subSpan = b.querySelector(".look-sub");
    if (subSpan) subSpan.textContent = isCust ? "★ Custom" : (LOOK_DEFAULT_SUBS[k] || "");
  });
  const lkSt = $("#liveLookStatus");
  if (lkSt) lkSt.textContent = lk ? `AKTIF: ${LOOK_LABELS[lk] || lk} (klik lagi = balik)` : "Klik 1 ON · Klik 2 Balik";
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);

  const co = liveOverride.color;
  $$(".contrast-pair").forEach((b) => {
    const on = !!(co && co.kind === "pair" && co.key === b.dataset.pair);
    b.classList.toggle("is-toggle-on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  $$(".beam-split").forEach((b) => {
    const on = !!(co && co.kind === "split" && co.key === b.dataset.split);
    b.classList.toggle("is-toggle-cyan", on);
    b.setAttribute("aria-pressed", String(on));
  });
  $$("#liveColGridWrap .live-col-tile").forEach((b) => {
    const on = !!(co && co.kind === "grid" && co.key === b.dataset.colName);
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  if ($("#btnLiveClearCol")) $("#btnLiveClearCol").classList.toggle("hidden", !co);
  const colSt = $("#colorOverrideStatus");
  if (colSt) {
    const colLabel = co ? (co.kind === "recipe" ? `Recipe ${co.key}` : co.key) : "";
    colSt.textContent = co ? `Warna aktif: ${colLabel} (klik ulang / ✕ = balik)` : "Pilih warna non-destruktif (klik ulang = balik warna asli)";
  }

  syncLiveDeckProUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  syncCustomBoardActiveStates();
}

function clearLiveLookOverride(showMsg = false, skipBuskCapture = false, skipParkRearm = false, preserveBlend = false) {
  if (!liveOverride.look) return;
  const prevKey = liveOverride.look;
  const parkSnap = (prevKey === "park" && !skipParkRearm && typeof captureCurrentLiveForCueFrom === "function")
    ? captureCurrentLiveForCueFrom(null)
    : null;
  if (prevKey === "park") {
    liveBuskBlend = null;
  } else if (skipBuskCapture) {
    if (!preserveBlend) liveBuskBlend = null;
  } else {
    captureBuskFadeFrom();
  }
  const nowMs = activeNowMs || performance.now();
  parkMibState.active = false;
  liveOverride.look = null;
  cueSlots.forEach((sl) => {
    if (sl && sl.pausedByLook) {
      const touchesBeam = Array.isArray(sl.targetIndices) && sl.targetIndices.some((idx) => state.fx[idx] && state.fx[idx].type === "beam");
      if (
        prevKey === "park" && !skipParkRearm && !sl.paused && touchesBeam && parkSnap &&
        typeof isCueSlotMibEnabled === "function" && isCueSlotMibEnabled(sl.curBtn) &&
        typeof rearmCueSlotMibFromPark === "function"
      ) {
        rearmCueSlotMibFromPark(sl, nowMs, parkSnap);
      } else {
        if (!sl.paused) {
          const pauseDur = Math.max(0, nowMs - sl.lookPauseMs);
          sl.stepT0Ms += pauseDur;
          sl.lastBeatTickMs += pauseDur;
          sl.lastTickMs = nowMs;
        }
        sl.pausedByLook = false;
      }
    }
  });
  syncLiveOverrideUI();
  if (showMsg) showToast(`${LOOK_LABELS[prevKey] || prevKey} OFF — kembali ke kondisi sebelumnya.`);
}

function applyQuickLook(lookKey) {
  // Jika Mode Rekam Look aktif: simpan kondisi panggung sekarang ke slot ini!
  if (lookRecMode) {
    if (guardLiveLocked("Rekam Look Instan")) { lookRecMode = false; syncLiveOverrideUI(); return; }
    const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
    const safeFxUndo = (isBlindNow && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length)
      ? blindBaseFx
      : null;
    const safeExtraUndo = (isBlindNow && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isBlindNow, safeFxUndo, safeExtraUndo);
    if (!state.customLooks || typeof state.customLooks !== "object") state.customLooks = {};
    const fxT = getFxTimeSec(activeNowSec);
    const recArr = state.fx.map((f, i) => {
      const eff = typeof computeEffectiveFixtureOutput === "function"
        ? computeEffectiveFixtureOutput(i, f, fxT, true, true, true, isBlindNow ? "blind_preview" : null)
        : makeFixtureState(f);
      return Object.assign({}, makeFixtureState(f), eff, {
        reset: 0,
        lamp: 0,
        rawCh: Array.isArray(eff.rawCh) ? eff.rawCh.slice(0, 32) : (Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : undefined)
      });
    });
    state.customLooks[lookKey] = { state: recArr };
    lookRecMode = false;
    persist(true);
    syncLiveOverrideUI();
    showToast(`💾 Slot "${LOOK_LABELS[lookKey] || lookKey}" diperbarui dari kondisi sekarang! (Bisa di-Undo)`, "ok");
    return;
  }

  const beams = getBeamIndicesSorted();
  if (lookKey === "park" && !beams.length) { showToast("Tidak ada Beam di panggung.", "warn"); return; }
  if (!state.fx.length) { showToast("Tidak ada lampu di panggung.", "warn"); return; }
  const nowMs = activeNowMs || performance.now();

  // KLIK 2 PADA TOMBOL YANG SAMA -> OFF & OTOMATIS BALIK KE CUE / FX / FADER SEBELUMNYA!
  if (liveOverride.look === lookKey) {
    if (lookKey === "park") clearLiveLookOverride(true, true, false);
    else clearLiveLookOverride(true);
    return;
  }

  if (lookKey === "park") {
    const fxT = getFxTimeSec(activeNowSec);
    const mibOn = !!(state.mibCfg && state.mibCfg.enabled && state.mibCfg.mode !== "in_only");
    const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
    const srcFx = (isBlindNow && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length)
      ? blindBaseFx
      : state.fx;
    const holdPtByFx = {};
    if (mibOn && typeof computeEffectiveFixtureOutput === "function") {
      srcFx.forEach((f, i) => {
        if (!f || f.type !== "beam") return;
        const eff = computeEffectiveFixtureOutput(i, f, fxT, true, false, true, isBlindNow ? "live_base" : null);
        const customPark = (state.customLooks && state.customLooks.park && Array.isArray(state.customLooks.park.state))
          ? state.customLooks.park.state[i]
          : null;
        const targetParkDim = customPark ? (customPark.dim ?? 0) : 0;
        if (eff && (eff.dim ?? 0) > 3 && targetParkDim <= 3) {
          holdPtByFx[i] = { pan: eff.pan, tilt: eff.tilt };
        }
      });
    }
    liveBuskBlend = null;
    if (Object.keys(holdPtByFx).length > 0) {
      parkMibState = { active: true, t0Ms: nowMs, padMs: (state.mibCfg && state.mibCfg.shutterPadMs) || 180, holdPtByFx };
    } else {
      parkMibState.active = false;
    }
  } else {
    parkMibState.active = false;
    captureBuskFadeFrom();
  }
  // KLIK 1 (ON) atau pindah antar-Look -> Pause Cue non-Super/non-Swop sementara tanpa mereset Fader/FX/Cue!
  const slotTouchesBeam = (sl) => !!(sl && Array.isArray(sl.targetIndices) && sl.targetIndices.some((idx) => state.fx[idx] && state.fx[idx].type === "beam"));
  const slotIsSuperOrSwop = (sl) => !!(sl && (sl.isSwop || (sl.curBtn && typeof getCuePriorityRank === "function" && getCuePriorityRank(sl.curBtn.priority) >= 4)));
  if (cueSlots.length) {
    if (lookKey === "park") {
      cueSlots.forEach((sl) => {
        if (!sl || slotIsSuperOrSwop(sl)) return;
        if (slotTouchesBeam(sl)) {
          if (!sl.pausedByLook) { sl.pausedByLook = true; sl.lookPauseMs = nowMs; }
        } else if (sl.pausedByLook) {
          if (!sl.paused) {
            const pauseDur = Math.max(0, nowMs - sl.lookPauseMs);
            sl.stepT0Ms += pauseDur;
            sl.lastBeatTickMs += pauseDur;
            sl.lastTickMs = nowMs;
          }
          sl.pausedByLook = false;
        }
      });
    } else {
      cueSlots.forEach((sl) => {
        if (sl && !slotIsSuperOrSwop(sl) && !sl.pausedByLook) {
          sl.pausedByLook = true;
          sl.lookPauseMs = nowMs;
        }
      });
    }
  }
  notifyAiOperatorOverride("look:" + lookKey);
  liveOverride.look = lookKey;
  liveOverride.lookT0Sec = activeNowSec;
  syncLiveOverrideUI();
}

function resetAllCustomLooks() {
  if (guardLiveLocked("Reset Look Instan")) return;
  const count = Object.keys(state.customLooks || {}).length;
  if (!count) { showToast("Semua slot Look Instan sudah memakai bawaan pabrik.", "info"); return; }
  pushUndo();
  state.customLooks = {};
  lookRecMode = false;
  persist(true);
  syncLiveOverrideUI();
  showToast("↺ Semua slot Look Instan dikembalikan ke bawaan pabrik.", "ok");
}

function renderLiveColorGrid() {
  const host = $("#liveColGridWrap");
  if (!host) return;
  host.innerHTML = "";
  DEFAULT_BEAM_WHEEL.forEach((slot) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "live-col-tile";
    b.dataset.colName = slot.name;
    b.dataset.pinKey = "lcol:" + slot.name;
    b.dataset.pinLabel = "Live: " + slot.name;
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = `<span class="live-col-swatch" style="background:${slot.css}"></span><span class="truncate max-w-full">${slot.name}</span>`;
    b.onclick = () => applyLiveSingleColor(slot.name);
    host.appendChild(b);
  });
  syncLiveOverrideUI();
}

function applyLiveSingleColor(colorName) {
  const selEl = $("#splitTargetSel");
  const targetMode = selEl ? selEl.value : "beam";
  const targets = getSplitTargetIndices();
  if (!targets.length) { showToast("Tidak ada lampu di target Warna Live.", "warn"); return; }
  if (liveOverride.color && liveOverride.color.kind === "grid" && liveOverride.color.key === colorName && liveOverride.color.targetMode === targetMode) {
    captureBuskFadeFrom(targets, { colorOnly: true });
    liveOverride.color = null;
    syncLiveOverrideUI();
    return;
  }
  captureBuskFadeFrom(targets, { colorOnly: true });
  const rgbw = mapColorNameToRgbw(colorName);
  const cols = {};
  targets.forEach((idx) => {
    cols[idx] = { name: colorName, rgb: rgbw.slice(0, 3), w: rgbw[3] };
  });
  notifyAiOperatorOverride("lcol:" + colorName);
  liveOverride.color = { kind: "grid", key: colorName, targetMode, cols };
  syncLiveOverrideUI();
}

function applyContrastPair(pairKey) {
  const beams = getBeamIndicesSorted();
  if (!beams.length) return;
  if (liveOverride.color && liveOverride.color.kind === "pair" && liveOverride.color.key === pairKey) {
    captureBuskFadeFrom(beams, { colorOnly: true });
    liveOverride.color = null;
    syncLiveOverrideUI();
    return;
  }
  captureBuskFadeFrom(beams, { colorOnly: true });
  let nameA = "putih", nameB = "kuning";
  if (pairKey === "par_blue") { nameA = "putih"; nameB = "kuning"; }
  else if (pairKey === "par_red") { nameA = "cyan"; nameB = "putih"; }
  else if (pairKey === "par_purple") { nameA = "warm"; nameB = "putih"; }
  else if (pairKey === "par_green") { nameA = "pink"; nameB = "putih"; }
  else if (pairKey === "pure_white") { nameA = "putih"; nameB = "putih"; }
  else if (pairKey === "warm_gold") { nameA = "warm"; nameB = "kuning"; }

  const cols = {};
  beams.forEach((idx, r) => {
    const isOuter = (r === 0 || r === beams.length - 1);
    const nm = isOuter ? nameA : nameB;
    const rgbw = mapColorNameToRgbw(nm);
    cols[idx] = { name: nm, rgb: rgbw.slice(0, 3), w: rgbw[3] };
  });
  notifyAiOperatorOverride("pair:" + pairKey);
  liveOverride.color = { kind: "pair", key: pairKey, cols };
  syncLiveOverrideUI();
}

function getSplitTargetIndices() {
  const selEl = $("#splitTargetSel");
  const mode = selEl ? selEl.value : "beam";
  let list;
  if (mode && mode.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === mode.slice(4));
    list = grp ? grp.indices.filter((i) => state.fx[i]).sort((a, b) => state.fx[a].x - state.fx[b].x || a - b) : [];
  } else if (mode === "all") {
    list = state.fx.map((f, i) => ({ f, i })).sort((a, b) => a.f.x - b.f.x || a.i - b.i).map((o) => o.i);
  } else if (mode === "par") {
    list = state.fx.map((f, i) => ({ f, i })).filter(({ f }) => f.type === "par").sort((a, b) => a.f.x - b.f.x || a.i - b.i).map((o) => o.i);
  } else if (mode === "strobe") {
    list = state.fx.map((f, i) => ({ f, i })).filter(({ f }) => f.type === "strobe").sort((a, b) => a.f.x - b.f.x || a.i - b.i).map((o) => o.i);
  } else {
    list = getBeamIndicesSorted();
  }
  return typeof orderFixtureIndicesByLayout === "function" ? orderFixtureIndicesByLayout(list, false) : list;
}

function applyBeamColorSplit(splitMode) {
  const selEl = $("#splitTargetSel");
  const targetMode = selEl ? selEl.value : "beam";
  const sA = $("#splitColA"), sB = $("#splitColB");
  const nameA = (sA && sA.value) || "Putih";
  const nameB = (sB && sB.value) || "Cyan";
  const targets = getSplitTargetIndices();
  if (!targets.length) { showToast("Tidak ada lampu di target Split Warna.", "warn"); return; }
  const splitSig = `${targetMode}|${nameA}|${nameB}`;
  if (liveOverride.color && liveOverride.color.kind === "split" && liveOverride.color.key === splitMode && liveOverride.color.splitSig === splitSig) {
    captureBuskFadeFrom(targets, { colorOnly: true });
    liveOverride.color = null;
    syncLiveOverrideUI();
    return;
  }
  captureBuskFadeFrom(targets, { colorOnly: true });
  const rgbwA = mapColorNameToRgbw(nameA);
  const rgbwB = mapColorNameToRgbw(nameB);
  const cols = {};
  targets.forEach((idx, r) => {
    let useA = true;
    if (splitMode === "inout") useA = (r === 0 || r === targets.length - 1);
    else if (splitMode === "lr") useA = (r < targets.length / 2);
    else if (splitMode === "oddeven") useA = (r % 2 === 0);
    else useA = true;
    const nm = useA ? nameA : nameB;
    const rw = useA ? rgbwA : rgbwB;
    cols[idx] = { name: nm, rgb: rw.slice(0, 3), w: rw[3] };
  });
  notifyAiOperatorOverride("split:" + splitMode);
  liveOverride.color = { kind: "split", key: splitMode, splitSig, cols };
  syncLiveOverrideUI();
}

// Live Non-Destructive Optics Override (Gobo, Prisma, Spin, Frost, Strobe Rate)
function applyLiveOpticOverride(kind, val = null) {
  if (!liveOverride.optics) liveOverride.optics = { gobo: null, prism: null, spin: false, frost: null, strobe: null };
  const opt = liveOverride.optics;
  const sweepActive = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
  if (sweepActive && (kind === "gobo" || kind === "prism" || kind === "spin" || kind === "frost")) {
    captureBuskFadeFrom(getBeamIndicesSorted(), { opticsOnly: true });
  }
  if (kind === "spin") {
    opt.spin = !opt.spin;
    if (opt.spin && opt.prism === 0) opt.prism = null;
  } else if (kind === "kill_strobe") {
    opt.strobe = (opt.strobe === 0) ? null : 0;
    triggerBeamFxRefresh(null, 150);
  } else if (kind === "strobe") {
    const v = clamp(Math.round(Number(val) || 0), 0, 255);
    opt.strobe = v > 0 ? v : null;
    if (v === 0) triggerBeamFxRefresh(null, 150);
  } else if (kind === "gobo" || kind === "prism" || kind === "frost") {
    const v = clamp(Math.round(Number(val) || 0), 0, 255);
    opt[kind] = (opt[kind] === v) ? null : v;
    if (kind === "prism" && opt.prism === 0) opt.spin = false;
  }
  syncLiveDeckProUI();
  syncCustomBoardActiveStates();
}

function clearLiveOpticsOverride(skipSweep = false) {
  const isSkip = skipSweep === true;
  const sweepActive = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);
  if (!isSkip && sweepActive) {
    captureBuskFadeFrom(getBeamIndicesSorted(), { opticsOnly: true });
  }
  liveOverride.optics = { gobo: null, prism: null, spin: false, frost: null, strobe: null };
  triggerBeamFxRefresh(null, 140);
  syncLiveDeckProUI();
  syncCustomBoardActiveStates();
}

function releaseAllLiveOverrides() {
  const hadAny = !!(liveOverride.look || liveOverride.color || hasActiveLiveOptics());
  lookRecMode = false;
  if (liveOverride.look) {
    clearLiveLookOverride(false, liveOverride.look === "park");
  } else if (hadAny) {
    captureBuskFadeFrom();
  }
  if (liveOverride.color) {
    liveOverride.color = null;
  }
  if (hasActiveLiveOptics()) clearLiveOpticsOverride(true);
  syncLiveOverrideUI();
  if (hadAny) showToast("✕ Semua Override Live (Look · Warna · Optik) dilepas.", "ok");
  else showToast("Tidak ada Override Live yang sedang aktif.");
}

// Avolites Group Master — Scale & Limit (Inhibitive) · Built-in + Custom Groups (Non-Destruktif)
let _lastGmCustomSig = "__init__";

function reconcileGroupMasters() {
  const gms = ensureGroupMastersState();
  const validIds = new Set((Array.isArray(state.customGroups) ? state.customGroups : []).map((g) => g && g.id).filter(Boolean));
  Object.keys(gms).forEach((k) => {
    if (k.startsWith("grp:") && !validIds.has(k.slice(4))) {
      delete gms[k];
      if (typeof groupBlinderActive === "object" && groupBlinderActive) delete groupBlinderActive[k];
      if (typeof groupMixerExpanded === "object" && groupMixerExpanded) delete groupMixerExpanded[k];
    }
  });
  _lastGmCustomSig = "__dirty__";
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
}

function setGroupMaster(key, pct = null, mode = null, skipPersist = false) {
  const gms = ensureGroupMastersState();
  const isBuiltin = key === "beam" || key === "par" || key === "strobe";
  let isCustomValid = false;
  if (!isBuiltin && typeof key === "string" && key.startsWith("grp:")) {
    const gid = key.slice(4);
    isCustomValid = (state.customGroups || []).some((g) => g && g.id === gid);
  }
  if (!isBuiltin && !isCustomValid) return false;
  const cur = _normalizeGmEntry(gms[key], 100);
  const nextPct = pct !== null && pct !== undefined ? clamp(Math.round(Number(pct) || 0), 0, 100) : cur.pct;
  const nextMode = (mode === "limit" || mode === "scale") ? mode : cur.mode;
  gms[key] = { pct: nextPct, mode: nextMode, mute: cur.mute, hue: cur.hue, sat: cur.sat, strobe: cur.strobe };
  if (isBuiltin && groupSubDim) groupSubDim[key] = nextPct;
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  syncLiveDeckProUI();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (!skipPersist && typeof persist === "function") persist();
  return true;
}

function setGroupMasterFx(key, patch, skipPersist = false) {
  const gms = ensureGroupMastersState();
  const isBuiltin = key === "beam" || key === "par" || key === "strobe";
  let isCustomValid = false;
  if (!isBuiltin && typeof key === "string" && key.startsWith("grp:")) {
    const gid = key.slice(4);
    isCustomValid = (state.customGroups || []).some((g) => g && g.id === gid);
  }
  if (!isBuiltin && !isCustomValid) return false;
  const cur = _normalizeGmEntry(gms[key], 100);
  const p = (patch && typeof patch === "object") ? patch : {};
  gms[key] = {
    pct: p.pct !== undefined ? clamp(Math.round(Number(p.pct) || 0), 0, 100) : cur.pct,
    mode: (p.mode === "limit" || p.mode === "scale") ? p.mode : cur.mode,
    mute: p.mute !== undefined ? !!p.mute : cur.mute,
    hue: p.hue !== undefined ? clamp(Math.round(Number(p.hue) || 0), -180, 180) : cur.hue,
    sat: p.sat !== undefined ? clamp(Math.round(Number(p.sat) || 0), 0, 100) : cur.sat,
    strobe: p.strobe !== undefined ? clamp(Math.round(Number(p.strobe) || 0), 0, 255) : cur.strobe
  };
  if (isBuiltin && groupSubDim) groupSubDim[key] = gms[key].pct;
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  syncLiveDeckProUI();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (!skipPersist && typeof persist === "function") persist();
  return true;
}

function toggleGroupMute(key) {
  const cur = getGroupMasterEntry(key);
  const nextMute = !cur.mute;
  if (!setGroupMasterFx(key, { mute: nextMute }, false)) return false;
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return true;
}

function setGroupBlinder(key, active) {
  if (typeof groupBlinderActive !== "object" || !groupBlinderActive) groupBlinderActive = {};
  const next = !!active;
  if (!!groupBlinderActive[key] === next) return;
  if (next) groupBlinderActive[key] = true;
  else delete groupBlinderActive[key];
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  syncLiveDeckProUI();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
}

function toggleGroupMixerExpand(key) {
  if (typeof groupMixerExpanded !== "object" || !groupMixerExpanded) groupMixerExpanded = {};
  groupMixerExpanded[key] = !groupMixerExpanded[key];
  syncLiveDeckProUI();
}

function resetSingleGroupMixerFx(key) {
  return setGroupMasterFx(key, { hue: 0, sat: 100, strobe: 0 }, false);
}

function toggleGroupMasterMode(key) {
  const cur = getGroupMasterEntry(key);
  const nextMode = cur.mode === "limit" ? "scale" : "limit";
  if (!setGroupMaster(key, cur.pct, nextMode, false)) return false;
  showToast(
    nextMode === "limit"
      ? `🛡 Mode LIMIT (Inhibitive): plafon dimmer grup dijepit maks ${cur.pct}% (Cue/Look/Flash tidak bisa melewati batas).`
      : `🎚 Mode SCALE (Proporsional): dimmer grup dikalikan ${cur.pct}%.`,
    "info"
  );
  return true;
}

function setGroupSubDim(type, pct) {
  if (!["beam", "par", "strobe"].includes(type)) return;
  setGroupMaster(type, pct, null, false);
}

function resetGroupSubDims(showMsg = true) {
  const gms = ensureGroupMastersState();
  Object.keys(gms).forEach((k) => {
    if (gms[k] && typeof gms[k] === "object") {
      gms[k].pct = 100;
      gms[k].mute = false;
      gms[k].hue = 0;
      gms[k].sat = 100;
      gms[k].strobe = 0;
    }
  });
  if (typeof groupBlinderActive === "object" && groupBlinderActive) {
    Object.keys(groupBlinderActive).forEach((k) => { delete groupBlinderActive[k]; });
  }
  groupSubDim.beam = 100;
  groupSubDim.par = 100;
  groupSubDim.strobe = 100;
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  syncLiveDeckProUI();
  if (typeof persist === "function") persist();
  if (showMsg) showToast("↺ Semua Live Mixer Rack (Dimmer, Mute, Hue/Sat & Strobe) dikembalikan normal.", "ok");
}

function _bindGroupBlinderButton(btn, key) {
  if (!btn) return;
  btn.style.touchAction = "none";
  const onDown = (e) => {
    e.preventDefault();
    try { if (e.pointerId !== undefined && btn.setPointerCapture) btn.setPointerCapture(e.pointerId); } catch (_) {}
    setGroupBlinder(key, true);
  };
  const onUp = () => setGroupBlinder(key, false);
  btn.addEventListener("pointerdown", onDown);
  btn.addEventListener("pointerup", onUp);
  btn.addEventListener("pointercancel", onUp);
  btn.addEventListener("lostpointercapture", onUp);
}

function renderCustomGroupMasterRows() {
  const grps = Array.isArray(state.customGroups) ? state.customGroups : [];
  const sig = grps.map((g) => `${g.id}:${g.name}:${(g.indices || []).length}`).join("|");
  ensureGroupMastersState();
  const hosts = [
    { el: $("#liveCustomGroupMastersHost"), scope: "live" },
    { el: $("#customCustomGroupMastersHost"), scope: "custom" }
  ];

  if (sig !== _lastGmCustomSig) {
    _lastGmCustomSig = sig;
    hosts.forEach(({ el, scope }) => {
      if (!el) return;
      if (!grps.length) {
        el.classList.add("hidden");
        el.innerHTML = "";
        return;
      }
      el.classList.remove("hidden");
      el.innerHTML = "";
      const hdr = document.createElement("div");
      hdr.className = "text-[9.5px] font-bold uppercase tracking-wider t-mute pt-1 border-t t-line";
      hdr.textContent = "★ Grup Bebas (Live Mixer Rack)";
      el.appendChild(hdr);
      grps.forEach((g) => {
        const key = "grp:" + g.id;
        const entry = getGroupMasterEntry(key);
        const wrap = document.createElement("div");
        wrap.className = "space-y-1";

        const row = document.createElement("div");
        row.className = "grid grid-cols-[54px_1fr_32px_34px_24px_24px_26px] items-center gap-1";

        const lbl = document.createElement("span");
        lbl.className = "text-[10.5px] font-semibold truncate";
        lbl.textContent = "★ " + g.name;
        lbl.title = `${g.name} (${(g.indices || []).length} lampu)`;

        const tr = document.createElement("div");
        tr.className = "hfader-track hcol-cyan gm-custom-track";
        tr.dataset.gmScope = scope;
        tr.dataset.gmKey = key;
        tr.dataset.val = String(entry.pct);
        tr.dataset.midiTarget = "gm_dim:" + key;
        tr.dataset.midiLabel = `${g.name} Dimmer`;
        tr.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
        if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(tr, entry.pct, 100);
        if (typeof bindHorizontalFaderTrack === "function") {
          bindHorizontalFaderTrack(
            tr, 100, false, null,
            (v) => setGroupMaster(key, v, null, true),
            () => { if (typeof persist === "function") persist(); }
          );
        }

        const outEl = document.createElement("output");
        outEl.className = "text-[10px] font-mono text-right font-semibold gm-custom-out";
        outEl.dataset.gmKey = key;
        outEl.textContent = entry.mute ? "MUTE" : (entry.pct + "%");

        const mBtn = document.createElement("button");
        mBtn.type = "button";
        mBtn.className = "btn btn-xs font-mono px-0.5 no-pin gm-mode-btn gm-custom-mode" + (entry.mode === "limit" ? " is-limit" : "");
        mBtn.dataset.gmKey = key;
        mBtn.setAttribute("aria-pressed", String(entry.mode === "limit"));
        mBtn.textContent = entry.mode === "limit" ? "LIM" : "SCL";
        mBtn.onclick = () => toggleGroupMasterMode(key);

        const muteBtn = document.createElement("button");
        muteBtn.type = "button";
        muteBtn.className = "btn btn-xs px-0 no-pin gm-mute-btn gm-custom-mute" + (entry.mute ? " is-muted" : "");
        muteBtn.dataset.gmKey = key;
        muteBtn.dataset.midiTarget = "gm_mute:" + key;
        muteBtn.dataset.midiLabel = `${g.name} Mute`;
        muteBtn.title = `Group Mute / Blackout (${g.name})`;
        muteBtn.textContent = "M";
        muteBtn.onclick = () => toggleGroupMute(key);

        const blBtn = document.createElement("button");
        blBtn.type = "button";
        blBtn.className = "btn btn-xs px-0 no-pin gm-blind-btn gm-custom-blind";
        blBtn.dataset.gmKey = key;
        blBtn.dataset.midiTarget = "gm_blinder:" + key;
        blBtn.dataset.midiLabel = `${g.name} Blinder`;
        blBtn.title = `Group Blinder Momentary Flash (${g.name})`;
        blBtn.textContent = "⚡";
        _bindGroupBlinderButton(blBtn, key);

        const fxBtn = document.createElement("button");
        fxBtn.type = "button";
        fxBtn.className = "btn btn-xs px-0 no-pin gm-fx-btn gm-custom-fxtog" + (isGroupMixerFxActive(entry) ? " is-fx-on" : "");
        fxBtn.dataset.gmKey = key;
        fxBtn.title = `Buka/Tutup Hue Shift, Saturation & Strobe (${g.name})`;
        fxBtn.textContent = "🎛";
        fxBtn.onclick = () => toggleGroupMixerExpand(key);

        row.append(lbl, tr, outEl, mBtn, muteBtn, blBtn, fxBtn);

        const fxPane = document.createElement("div");
        fxPane.className = "gm-fx-subbar grid grid-cols-3 gap-1.5 p-1.5 rounded-lg t-bg border t-line gm-custom-fxpane" + ((groupMixerExpanded && groupMixerExpanded[key]) ? "" : " hidden");
        fxPane.dataset.gmKey = key;
        const mkSubSlider = (lblTxt, minV, maxV, valV, unitTxt, clsKey, onCh) => {
          const box = document.createElement("label");
          box.className = "flex flex-col gap-0.5 text-[9.5px] t-mute";
          const top = document.createElement("span");
          top.className = "flex justify-between font-mono";
          const sL = document.createElement("span"); sL.textContent = lblTxt;
          const sO = document.createElement("span"); sO.className = `gm-custom-${clsKey}out font-semibold t-ink`; sO.dataset.gmKey = key; sO.textContent = unitTxt;
          top.append(sL, sO);
          const inp = document.createElement("input");
          inp.type = "range"; inp.min = String(minV); inp.max = String(maxV); inp.value = String(valV);
          inp.className = `fader fader-cyan gm-custom-${clsKey}inp`;
          inp.dataset.gmKey = key;
          inp.oninput = (ev) => onCh(Number(ev.target.value), true);
          inp.onchange = (ev) => onCh(Number(ev.target.value), false);
          if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
          box.append(top, inp);
          return box;
        };
        fxPane.append(
          mkSubSlider("Hue", -180, 180, entry.hue || 0, (entry.hue > 0 ? "+" : "") + (entry.hue || 0) + "°", "hue", (v, sk) => setGroupMasterFx(key, { hue: v }, sk)),
          mkSubSlider("Sat", 0, 100, entry.sat ?? 100, (entry.sat ?? 100) + "%", "sat", (v, sk) => setGroupMasterFx(key, { sat: v }, sk)),
          mkSubSlider("Str", 0, 255, entry.strobe || 0, (entry.strobe || 0) > 0 ? String(entry.strobe) : "Off", "str", (v, sk) => setGroupMasterFx(key, { strobe: v }, sk))
        );

        wrap.append(row, fxPane);
        el.appendChild(wrap);
      });
    });
    if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive() && typeof refreshMidiMapBadges === "function") {
      refreshMidiMapBadges();
    }
  } else if (grps.length) {
    hosts.forEach(({ el }) => {
      if (!el) return;
      el.querySelectorAll(".gm-custom-track").forEach((tr) => {
        const entry = getGroupMasterEntry(tr.dataset.gmKey);
        if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(tr, entry.pct, 100);
      });
      el.querySelectorAll(".gm-custom-out").forEach((o) => {
        const entry = getGroupMasterEntry(o.dataset.gmKey);
        o.textContent = entry.mute ? "MUTE" : (entry.pct + "%");
      });
      el.querySelectorAll(".gm-custom-mode").forEach((b) => {
        const entry = getGroupMasterEntry(b.dataset.gmKey);
        const isLim = entry.mode === "limit";
        b.textContent = isLim ? "LIM" : "SCL";
        b.classList.toggle("is-limit", isLim);
        b.setAttribute("aria-pressed", String(isLim));
      });
      el.querySelectorAll(".gm-custom-mute").forEach((b) => {
        const entry = getGroupMasterEntry(b.dataset.gmKey);
        b.classList.toggle("is-muted", !!entry.mute);
        b.setAttribute("aria-pressed", String(!!entry.mute));
      });
      el.querySelectorAll(".gm-custom-blind").forEach((b) => {
        const on = !!(typeof groupBlinderActive === "object" && groupBlinderActive && groupBlinderActive[b.dataset.gmKey]);
        b.classList.toggle("is-blinding", on);
        b.setAttribute("aria-pressed", String(on));
      });
      el.querySelectorAll(".gm-custom-fxtog").forEach((b) => {
        const k = b.dataset.gmKey;
        const entry = getGroupMasterEntry(k);
        const open = !!(groupMixerExpanded && groupMixerExpanded[k]);
        b.classList.toggle("is-fx-on", isGroupMixerFxActive(entry));
        b.setAttribute("aria-pressed", String(open));
      });
      el.querySelectorAll(".gm-custom-fxpane").forEach((p) => {
        const open = !!(groupMixerExpanded && groupMixerExpanded[p.dataset.gmKey]);
        p.classList.toggle("hidden", !open);
      });
      el.querySelectorAll(".gm-custom-hueinp").forEach((inp) => {
        const e = getGroupMasterEntry(inp.dataset.gmKey);
        inp.value = String(e.hue || 0);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
      });
      el.querySelectorAll(".gm-custom-hueout").forEach((o) => {
        const e = getGroupMasterEntry(o.dataset.gmKey);
        o.textContent = (e.hue > 0 ? "+" : "") + (e.hue || 0) + "°";
      });
      el.querySelectorAll(".gm-custom-satinp").forEach((inp) => {
        const e = getGroupMasterEntry(inp.dataset.gmKey);
        inp.value = String(e.sat ?? 100);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
      });
      el.querySelectorAll(".gm-custom-satout").forEach((o) => {
        const e = getGroupMasterEntry(o.dataset.gmKey);
        o.textContent = (e.sat ?? 100) + "%";
      });
      el.querySelectorAll(".gm-custom-strinp").forEach((inp) => {
        const e = getGroupMasterEntry(inp.dataset.gmKey);
        inp.value = String(e.strobe || 0);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
      });
      el.querySelectorAll(".gm-custom-strout").forEach((o) => {
        const e = getGroupMasterEntry(o.dataset.gmKey);
        o.textContent = (e.strobe || 0) > 0 ? String(e.strobe) : "Off";
      });
    });
  }
}

// Master Speed & Master Cross (Gaya Mixer DMX Fisik · Runtime Persisten Non-Destruktif)
function formatMasterSpeedLabel(mul) {
  const m = clamp(Number(mul) || 1, 0.25, 4);
  const rounded1 = Math.round(m * 10) / 10;
  return (Math.abs(m - rounded1) < 0.015 ? rounded1.toFixed(1) : m.toFixed(2)) + "×";
}

function getMasterSpeedCrossSummary() {
  const spd = typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : 1;
  const cross = typeof getMasterCrossPct === "function" ? getMasterCrossPct() : null;
  const sizePct = Math.round(clamp(Number((state && state.fxMaster && state.fxMaster.sizeMul) ?? 100), 0, 150));
  const frozen = !!(typeof fxFrozen !== "undefined" && fxFrozen);
  const t = (masterSpeedCross && masterSpeedCross.targets) || { beam: true, par: true, strobe: true };
  const allOn = !!(t.beam && t.par && t.strobe);
  const parts = [];
  if (t.beam) parts.push("B");
  if (t.par) parts.push("P");
  if (t.strobe) parts.push("S");
  const tgtShort = allOn ? "Semua" : parts.join("+");
  const isCustomSpd = Math.abs(spd - 1) >= 0.02;
  const isCustomCross = cross !== null;
  const isCustomSize = sizePct !== 100;
  return {
    spd,
    spdLabel: formatMasterSpeedLabel(spd),
    cross,
    crossLabel: cross === null ? "AUTO" : (cross === 0 ? "0%" : (cross + "%")),
    sizePct,
    isCustomSize,
    frozen,
    allOn,
    tgtShort,
    isCustomSpd,
    isCustomCross,
    anyActive: isCustomSpd || isCustomCross || isCustomSize || frozen || !allOn
  };
}

function syncSubSpeedDrawerUI() {
  const openTab = typeof subSpeedDrawerTab !== "undefined" ? subSpeedDrawerTab : null;
  const isSub = openTab === "sub";
  const isSpd = openTab === "speed";
  [["Live", "live"], ["Custom", "custom"]].forEach(([Cap, low]) => {
    const bSub = $("#btn" + Cap + "SubDrawer");
    const bSpd = $("#btn" + Cap + "SpeedDrawer");
    const pSub = $("#" + low + "SubmasterPane");
    const pSpd = $("#" + low + "SpeedCrossPane");
    if (bSub) bSub.setAttribute("aria-expanded", String(isSub));
    if (bSpd) bSpd.setAttribute("aria-expanded", String(isSpd));
    if (pSub) pSub.classList.toggle("hidden", !isSub);
    if (pSpd) pSpd.classList.toggle("hidden", !isSpd);
  });
}

function toggleSubSpeedDrawer(tabKey) {
  if (tabKey !== "sub" && tabKey !== "speed") return;
  subSpeedDrawerTab = (subSpeedDrawerTab === tabKey) ? null : tabKey;
  syncSubSpeedDrawerUI();
  if (subSpeedDrawerTab === "sub") {
    syncLiveDeckProUI();
  } else if (subSpeedDrawerTab === "speed") {
    syncMasterSpeedCrossUI();
  }
}

function syncMasterSpeedCrossUI() {
  const info = getMasterSpeedCrossSummary();
  const spdPos = typeof speedMulToSliderPos === "function" ? speedMulToSliderPos(info.spd) : 50;
  const crossPos = info.cross === null ? 0 : info.cross;
  const isCrossAuto = info.cross === null;
  const t = (masterSpeedCross && masterSpeedCross.targets) || { beam: true, par: true, strobe: true };

  ["live", "custom"].forEach((scope) => {
    const sTr = $("#masterSpeedTrack_" + scope);
    if (sTr && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(sTr, spdPos, 100);
    const sOut = $("#masterSpeedOut_" + scope);
    if (sOut) {
      sOut.textContent = info.spdLabel;
      sOut.style.color = info.isCustomSpd ? "var(--acc)" : "";
    }
    const bSpdR = $("#btnMasterSpeedReset_" + scope);
    if (bSpdR) bSpdR.setAttribute("aria-pressed", String(!info.isCustomSpd));

    const cTr = $("#masterCrossTrack_" + scope);
    if (cTr) {
      cTr.classList.toggle("is-auto", isCrossAuto);
      if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(cTr, crossPos, 100);
    }
    const cOut = $("#masterCrossOut_" + scope);
    if (cOut) {
      cOut.textContent = info.crossLabel;
      cOut.style.color = info.isCustomCross ? "var(--cyan)" : "";
    }
    const bCrR = $("#btnMasterCrossReset_" + scope);
    if (bCrR) bCrR.setAttribute("aria-pressed", String(isCrossAuto));

    const szTr = $("#masterFxSizeTrack_" + scope);
    if (szTr && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(szTr, info.sizePct, 150);
    const szOut = $("#masterFxSizeOut_" + scope);
    if (szOut) {
      szOut.textContent = info.sizePct + "%";
      szOut.style.color = info.isCustomSize ? "var(--acc)" : "";
    }
    const bSzR = $("#btnMasterFxSizeReset_" + scope);
    if (bSzR) bSzR.setAttribute("aria-pressed", String(!info.isCustomSize));

    const bFrz = $("#btnMasterFreeze_" + scope);
    if (bFrz) {
      bFrz.setAttribute("aria-pressed", String(info.frozen));
      bFrz.classList.toggle("is-toggle-cyan", info.frozen);
      bFrz.textContent = info.frozen ? "❄ FROZEN" : "❄ Freeze";
    }

    const hintEl = $("#" + scope + "SpeedCrossHint");
    if (hintEl) {
      const modeDesc = info.cross === null ? "Cross AUTO (asli)" : (info.cross === 0 ? "Cross 0% (Patah/Snap)" : `Cross ${info.cross}% (Halus)`);
      const szDesc = info.isCustomSize ? ` · Size ${info.sizePct}%` : "";
      const frzDesc = info.frozen ? " · ❄ FREEZE" : "";
      hintEl.textContent = `Target: ${info.tgtShort} · ${info.spdLabel} · ${modeDesc}${szDesc}${frzDesc}`;
    }
  });

  $$(".msc-tgt-btn").forEach((b) => {
    const k = b.dataset.msctgt;
    const on = k === "all" ? info.allOn : !!t[k];
    b.setAttribute("aria-pressed", String(on));
  });

  const sumParts = [];
  if (info.frozen) sumParts.push("❄FRZ");
  if (info.isCustomSpd) sumParts.push(info.spdLabel);
  if (info.isCustomCross) sumParts.push("X:" + info.crossLabel);
  if (info.isCustomSize) sumParts.push("Sz:" + info.sizePct + "%");
  const sumTxt = info.anyActive
    ? `⚡ ${sumParts.length ? sumParts.join(" · ") : info.spdLabel}${info.allOn ? "" : " (" + info.tgtShort + ")"}`
    : "⚡ Speed & Cross";
  ["#liveSpeedCrossSummary", "#customSpeedCrossSummary"].forEach((selId) => {
    const el = $(selId);
    if (el) {
      el.textContent = sumTxt;
      el.style.color = info.frozen ? "var(--cyan)" : (info.anyActive ? "var(--cyan)" : "");
    }
  });
}

function setMasterFxSizeMul(pct, skipPersist = false) {
  if (!state.fxMaster || typeof state.fxMaster !== "object") state.fxMaster = { sizeMul: 100, softSec: 0 };
  const next = Math.round(clamp(Number(pct ?? 100), 0, 150));
  state.fxMaster.sizeMul = next;
  const fxInp = $("#fxSizeMaster");
  if (fxInp) {
    fxInp.value = String(next);
    if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(fxInp);
  }
  if ($("#fxSizeMasterOut")) $("#fxSizeMasterOut").textContent = next + "%";
  if (typeof activeTab !== "undefined" && activeTab === "fx" && typeof drawFxMiniPath2D === "function") {
    fxLast2dDrawMs = 0;
    drawFxMiniPath2D(activeNowSec);
  }
  syncMasterSpeedCrossUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (!skipPersist && typeof persist === "function") persist();
}

function toggleFxFreeze(forceState = null) {
  const next = forceState === null ? !fxFrozen : !!forceState;
  fxFrozen = next;
  const nowS = activeNowSec || (performance.now() * 0.001);
  fxClockLastSec = nowS;
  fxFrozenAtSec = nowS;
  if (typeof syncMasterBarUI === "function") syncMasterBarUI();
  syncMasterSpeedCrossUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  return fxFrozen;
}

function setMasterSpeedMul(mul) {
  const m = clamp(Number(mul) || 1, 0.25, 4);
  masterSpeedCross.speedMul = m;
  fxSpeedMul = m;
  if (typeof syncSpeedMulUI === "function") syncSpeedMulUI();
  syncMasterSpeedCrossUI();
  if (typeof activeTab !== "undefined" && activeTab === "fx" && typeof drawPhaserCurveCanvas === "function") {
    drawPhaserCurveCanvas(activeNowSec, true);
  }
}

function setMasterSpeedFromSlider(pos) {
  const m = typeof sliderPosToSpeedMul === "function" ? sliderPosToSpeedMul(pos) : 1;
  setMasterSpeedMul(m);
}

function setMasterCrossPct(pct) {
  if (pct === null || pct === undefined) {
    masterSpeedCross.crossPct = null;
    if (typeof resetFxCrossSmoother === "function") resetFxCrossSmoother();
  } else {
    const v = clamp(Math.round(Number(pct) || 0), 0, 100);
    masterSpeedCross.crossPct = v;
    if (v <= 0 && typeof resetFxCrossSmoother === "function") resetFxCrossSmoother();
  }
  syncMasterSpeedCrossUI();
  if (typeof activeTab !== "undefined" && activeTab === "fx" && typeof drawPhaserCurveCanvas === "function") {
    drawPhaserCurveCanvas(activeNowSec, true);
  }
}

function toggleMasterSpeedCrossTarget(tgtKey) {
  if (!masterSpeedCross || !masterSpeedCross.targets) return;
  const t = masterSpeedCross.targets;
  if (tgtKey === "all") {
    t.beam = true;
    t.par = true;
    t.strobe = true;
  } else if (tgtKey === "beam" || tgtKey === "par" || tgtKey === "strobe") {
    t[tgtKey] = !t[tgtKey];
    if (!t.beam && !t.par && !t.strobe) t[tgtKey] = true;
  }
  syncMasterSpeedCrossUI();
  if (typeof activeTab !== "undefined" && activeTab === "fx" && typeof drawPhaserCurveCanvas === "function") {
    drawPhaserCurveCanvas(activeNowSec, true);
  }
}

function resetMasterSpeedCross(showMsg = true, preserveSize = false) {
  masterSpeedCross.speedMul = 1;
  fxSpeedMul = 1;
  masterSpeedCross.crossPct = null;
  masterSpeedCross.targets.beam = true;
  masterSpeedCross.targets.par = true;
  masterSpeedCross.targets.strobe = true;
  if (!state.fxMaster || typeof state.fxMaster !== "object") state.fxMaster = { sizeMul: 100, softSec: 0 };
  if (!preserveSize) state.fxMaster.sizeMul = 100;
  if (typeof fxFrozen !== "undefined" && fxFrozen) {
    fxFrozen = false;
    const nowS = activeNowSec || (performance.now() * 0.001);
    fxClockLastSec = nowS;
    fxFrozenAtSec = nowS;
  }
  if (typeof resetFxCrossSmoother === "function") resetFxCrossSmoother();
  if (typeof syncSpeedMulUI === "function") syncSpeedMulUI();
  if (typeof syncMasterBarUI === "function") syncMasterBarUI();
  if (typeof syncPatternUI === "function") syncPatternUI();
  syncMasterSpeedCrossUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof persist === "function") persist();
  if (showMsg) showToast("↺ Speed (1.0×), Cross (AUTO), Size (100%) & Freeze di-reset.", "ok");
}

function renderSplitColorSelects() {
  const sA = $("#splitColA"), sB = $("#splitColB");
  if (sA && sB) {
    const wheel = DEFAULT_BEAM_WHEEL;
    const pA = sA.value, pB = sB.value;
    sA.innerHTML = ""; sB.innerHTML = "";
    wheel.forEach((slot) => {
      sA.add(new Option(slot.name, slot.name));
      sB.add(new Option(slot.name, slot.name));
    });
    sA.value = pA && Array.from(sA.options).some((o) => o.value === pA) ? pA : wheel[0].name;
    sB.value = pB && Array.from(sB.options).some((o) => o.value === pB) ? pB : (wheel[3] || wheel[1] || wheel[0]).name;
  }
  const tSel = $("#splitTargetSel");
  if (tSel) {
    const prev = tSel.value || "beam";
    tSel.innerHTML = "";
    tSel.add(new Option("Beam", "beam"));
    tSel.add(new Option("Semua", "all"));
    tSel.add(new Option("Par LED", "par"));
    tSel.add(new Option("Strobe", "strobe"));
    (state.customGroups || []).forEach((g) => tSel.add(new Option("★ " + g.name, "grp:" + g.id)));
    tSel.value = Array.from(tSel.options).some((o) => o.value === prev) ? prev : "beam";
  }
}

// Auto-Busk Pro Engine (4 Filter Elemen + Ganti Sekarang)
function syncAutoBuskUI() {
  const btn = $("#btnAutoBusk");
  if (btn) {
    btn.textContent = autoBusk.active ? "■ Stop Auto-Busk" : "▶ Auto-Busk";
    btn.setAttribute("aria-pressed", String(autoBusk.active));
  }
  syncLiveDeckProUI();
  syncCustomBoardActiveStates();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
}

function triggerAutoBuskNextNow() {
  if (typeof faderBlind !== "undefined" && faderBlind) {
    showToast("🕶 Mode Blind sedang aktif — keluar Blind dulu sebelum mengganti variasi Auto-Busk.", "warn");
    return;
  }
  autoBusk.lastStepMs = 0;
  tickAutoBusk(activeNowMs || performance.now(), true);
  showToast("⏭ Auto-Busk berpindah ke variasi berikutnya.");
}

function tickAutoBusk(nowMs, forceNow = false) {
  if ((!autoBusk.active && !forceNow) || testRaw.active || (typeof faderBlind !== "undefined" && faderBlind)) {
    autoBusk.lastTickMs = nowMs;
    return;
  }
  const beatMs = 60000 / clamp(state.bpm, 40, 240);
  const stepMs = beatMs * (autoBusk.beats || 16);
  const abDtMs = (autoBusk.lastTickMs && autoBusk.lastTickMs > 0) ? clamp(nowMs - autoBusk.lastTickMs, 0, 120) : 0;
  autoBusk.lastTickMs = nowMs;
  const abSpd = typeof getMasterSpeedForType === "function" ? getMasterSpeedForType("all") : 1;
  if (!forceNow) {
    autoBusk.elapsedMs = (autoBusk.elapsedMs || 0) + abDtMs * abSpd;
    if (autoBusk.elapsedMs < stepMs) return;
    autoBusk.elapsedMs = Math.max(0, autoBusk.elapsedMs - stepMs);
  } else {
    autoBusk.elapsedMs = 0;
  }
  autoBusk.lastStepMs = nowMs;

  const beams = getBeamIndicesSorted();
  if (!state.fx.length) return;
  const flt = state.autoBuskFilter || { pat: true, col: true, opt: true, chase: true };
  const refWheel = DEFAULT_BEAM_WHEEL;
  const slotOf = (i) => refWheel[i % refWheel.length];

  const pools = {
    pelan: { pats: ["tiltwave", "skysearch", "circle", "fansweep"], cols: [[7, 3], [8, 0], [9, 7]], prism: [0, 45], gobo: [0, 40, 85], size: 28, chase: false },
    asik:  { pats: ["ballyhoo", "crowdscan", "fig8tilt", "vwing", "helix"], cols: [[0, 3], [0, 5], [1, 0], [9, 6]], prism: [45, 125], gobo: [40, 85, 130], size: 44, chase: false },
    hype:  { pats: ["flyout", "dropslam", "cancan", "beatkick", "crossx", "snap4"], cols: [[0, 1], [3, 0], [5, 1], [6, 3]], prism: [125, 210], gobo: [0, 130, 175], size: 58, chase: true }
  };
  const pool = pools[autoBusk.mood] || pools.asik;
  const idx = autoBusk.stepIdx++;

  if (flt.pat !== false && beams.length) {
    state.pp.type = pool.pats[idx % pool.pats.length];
    state.pp.size = pool.size;
    state.pp.panSize = pool.size;
    state.pp.tiltSize = pool.size;
    state.pp.mirror = true;
    state.pp.wings = 2;
    state.pp.spread = (idx % 2 === 0) ? 25 : 40;
    patTargets = beams;
    fxStopping.beam = false;
    if (!state.fxMaster || state.fxMaster.softSec <= 0.02) fxSoftEnv.beam = 1;
  }

  const pair = pool.cols[idx % pool.cols.length];
  const slotA = slotOf(pair[0]), slotB = slotOf(pair[1]);
  const prismVal = pool.prism[idx % pool.prism.length];
  const goboVal = pool.gobo[idx % pool.gobo.length];
  const stompColorOn = typeof playbackStompBits === "number" && !!(playbackStompBits & STOMP_BIT_COLOR);
  beams.forEach((bi, r) => {
    const f = state.fx[bi];
    const prof = getFixtureProfile(f);
    if (prof && prof.followLookAi === false) return;
    const sl = (r === 0 || r === beams.length - 1) ? slotA : slotB;
    f.dim = 240;
    if (flt.col !== false && !stompColorOn) f.col = mapColorNameToFixtureDmx(sl.name, prof, sl.dmx);
    if (flt.opt !== false) {
      f.prism = prismVal;
      f.prot = prismVal > 0 ? 75 : 0;
      f.gobo = goboVal;
    }
  });

  if (flt.col !== false && !stompColorOn) {
    state.fx.forEach((f, fi) => {
      if (f.type === "beam") return;
      const prof = getFixtureProfile(f);
      if (prof && prof.followLookAi === false) return;
      const sl = (fi % 2 === 0) ? slotA : slotB;
      if (f.type === "par") {
        f.dim = autoBusk.mood === "pelan" ? 175 : 235;
        f.r = sl.rgb[0]; f.g = sl.rgb[1]; f.b = sl.rgb[2];
        f.w = sl.name === "Putih" ? 200 : (sl.name === "Warm" ? 140 : 0);
        f.strobe = 0;
      } else if (f.type === "strobe") {
        f.macro = 0;
        if (autoBusk.mood === "hype") {
          f.dim = 220; f.r = sl.rgb[0]; f.g = sl.rgb[1]; f.b = sl.rgb[2]; f.w = 0; f.strobe = 120;
        } else if (autoBusk.mood === "asik") {
          f.dim = 135; f.r = sl.rgb[0]; f.g = sl.rgb[1]; f.b = sl.rgb[2]; f.w = 0; f.strobe = 0;
        } else {
          f.dim = 0; f.strobe = 0;
        }
      }
    });
  }

  if (flt.chase !== false) {
    if (pool.chase) {
      state.chase.target = state.fx.some((f) => f.type !== "beam") ? "all" : "beam";
      state.chase.dimMode = (idx % 2 === 0) ? "wings_out" : "odd_even";
      chaseRunning = true;
      fxStopping.chase = false;
      if (!state.fxMaster || state.fxMaster.softSec <= 0.02) fxSoftEnv.chase = 1;
    } else {
      chaseRunning = false;
    }
  }

  syncPatternUI();
  syncChaseUI();
  syncFadersAndRig();
  syncLiveQuickButtons();
}

// Safe Hold 3s Lamp ON / Lamp OFF / Motor Reset (Redsun Beam 271)
// GUARD: Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
function triggerSafeBeamCmd(cmd) {
  let key = "lamp", val = 200, label = "Lamp ON";
  if (cmd === "lamp_on") { key = "lamp"; val = 200; label = "Lamp ON (DMX 200)"; }
  else if (cmd === "lamp_off") { key = "lamp"; val = 100; label = "Lamp OFF (DMX 100)"; }
  else { key = "reset"; val = 200; label = "Motor Reset (DMX 200)"; }

  const anyHas = state.fx.some((f) => f.type === "beam" && (getFixtureProfile(f).offs[key] || 0) > 0);
  if (!anyHas) {
    showToast(`Channel ${CHANNEL_LABELS[key]} sedang nonaktif (0) di profil Beam.`, "warn");
    return;
  }
  safeCmdOverride = {
    active: true,
    key,
    value: val,
    untilMs: (activeNowMs || performance.now()) + 5000,
    label
  };
  showToast(`⚡ Mengirim ${label} selama 5 detik (otomatis kembali ke 0)...`, "ok");
}

function tickSafeCmd(nowMs) {
  const st = $("#safeCmdStatus");
  if (!safeCmdOverride.active) {
    if (st && st.textContent !== "Standby") st.textContent = "Standby";
    return;
  }
  const rem = Math.max(0, (safeCmdOverride.untilMs - nowMs) / 1000);
  if (rem <= 0) {
    safeCmdOverride.active = false;
    if (st) st.textContent = "Standby";
    showToast(`${safeCmdOverride.label} selesai — DMX kembali ke 0.`, "ok");
  } else if (st) {
    st.textContent = `${safeCmdOverride.label} · ${rem.toFixed(1)}s`;
  }
}
