"use strict";
/* ============================================================================
   Zaskia3D — 12c-ui-fader-pro.js: Tab Fader Pro (Highlight, Blind Bar, X-Y Pad, HSI/Kelvin, Precision, Copy Attr)
   ============================================================================ */
/* ============================================================================
   13D. ZASKIA3D v7.7.0: TAB FADER PRO (HL · BLIND · STEP ‹/› · X-Y PAD ·
        HSI + KELVIN · POPOVER PRESISI · COPY ATRIBUT)
   ============================================================================ */
function isFaderLowlightActive() {
  const cfg = state && state.lowlightCfg;
  return !!(faderHighlight && cfg && cfg.enabled && cfg.colorKey !== "off" && (cfg.levelPct ?? 20) > 0);
}

function toggleFaderHighlight(forceState = null) {
  const next = forceState !== null ? !!forceState : !faderHighlight;
  if (next === faderHighlight) return;
  if (next && typeof guardLiveLocked === "function" && guardLiveLocked("Highlight (HL)")) return;
  faderHighlight = next;
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  syncFaderProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (activeTab === "indikator" && typeof renderIndikatorTab === "function") renderIndikatorTab(true);
  const llTag = isFaderLowlightActive() ? ` + Lowlight (${(LOWLIGHT_PRESETS[state.lowlightCfg.colorKey] || LOWLIGHT_PRESETS.blue).label} ${state.lowlightCfg.levelPct}%)` : "";
  pushSystemLog(faderHighlight ? `💡 Highlight (HL${llTag}) AKTIF — non-destruktif.` : "💡 Highlight (HL) dimatikan.");
}

function toggleFaderLowlight(forceState = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Lowlight (LL)")) return;
  if (!state.lowlightCfg || typeof state.lowlightCfg !== "object") state.lowlightCfg = makeDefaultLowlightCfg();
  const next = forceState !== null ? !!forceState : !state.lowlightCfg.enabled;
  state.lowlightCfg.enabled = next;
  if (next && state.lowlightCfg.colorKey === "off") state.lowlightCfg.colorKey = "blue";
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  syncFaderProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  persist();
}

function setFaderLowlightPreset(colorKey, levelPct = null) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Lowlight (LL)")) return;
  if (!state.lowlightCfg || typeof state.lowlightCfg !== "object") state.lowlightCfg = makeDefaultLowlightCfg();
  if (typeof colorKey === "string" && LOWLIGHT_PRESETS[colorKey]) {
    state.lowlightCfg.colorKey = colorKey;
    state.lowlightCfg.enabled = colorKey !== "off";
  }
  if (levelPct !== null && levelPct !== undefined) {
    state.lowlightCfg.levelPct = clamp(Math.round(Number(levelPct) || 20), 5, 50);
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  syncFaderProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  persist();
}

function setFaderFanMode(mode) {
  const valid = ["off", "mirror", "pull_ends", "arrow", "linear"];
  faderFanMode = valid.includes(mode) ? mode : "off";
  syncFaderProUI();
}

function setFaderFanParts(parts) {
  faderFanParts = clamp(Math.round(Number(parts) || 1), 1, 4);
  syncFaderProUI();
}

function cycleFaderFanParts() {
  setFaderFanParts((faderFanParts % 4) + 1);
  showToast(`Fan Parts: ${faderFanParts} sub-grup simetris.`, "info");
}

function _extractFixtureRgbwForAlign(f) {
  if (!f) return [255, 255, 255, 0];
  if (f.type === "beam") {
    const slot = typeof resolveBeamWheelSlot === "function" ? resolveBeamWheelSlot(f.col || 0, f) : null;
    const rgb = (slot && Array.isArray(slot.rgb)) ? slot.rgb : [255, 255, 255];
    return [rgb[0], rgb[1], rgb[2], 0];
  }
  return [
    clamp(Number(f.r ?? 255), 0, 255),
    clamp(Number(f.g ?? 255), 0, 255),
    clamp(Number(f.b ?? 255), 0, 255),
    clamp(Number(f.w ?? 0), 0, 255)
  ];
}

// Fase 2 v14.0 (Avolites Align): Salin Nilai Awal/Akhir atau Gradien Mulus (First -> Last) · Blind-Safe!
function applyAlignSelectedFixtures(alignMode = "gradient", attrOverride = null) {
  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  if (!isBlind && typeof guardLiveLocked === "function" && guardLiveLocked("Align Lampu")) return false;
  const mode = ["first", "last", "gradient"].includes(alignMode) ? alignMode : "gradient";
  const attr = ["pos", "dim", "zoom", "col"].includes(attrOverride) ? attrOverride : (faderAlignAttr || "pos");

  let ordered;
  if (attr === "pos") ordered = getChannelTargetsSorted("pan");
  else if (attr === "dim") ordered = getChannelTargetsSorted("dim");
  else if (attr === "zoom") {
    ordered = getChannelTargetsSorted("zoom");
  } else {
    ordered = getChannelTargetsSorted(null);
  }

  if (!ordered || ordered.length < 2) {
    const attrNames = { pos: "Posisi (min 2 Beam)", dim: "Dimmer (min 2 lampu)", zoom: "Zoom (min 2 lampu ber-Zoom)", col: "Warna (min 2 lampu)" };
    showToast(`Align ${attrNames[attr] || ""} butuh minimal 2 lampu terpilih.`, "warn");
    return false;
  }

  if (isBlind && typeof pushBlindUndo === "function") pushBlindUndo();
  else pushUndo();

  const n = ordered.length;
  const firstFx = state.fx[ordered[0]];
  const lastFx = state.fx[ordered[n - 1]];
  if (!firstFx || !lastFx) return false;

  const firstProf = getFixtureProfile(firstFx);
  const lastProf = getFixtureProfile(lastFx);
  const firstRgbw = attr === "col" ? _extractFixtureRgbwForAlign(firstFx) : null;
  const lastRgbw = attr === "col" ? _extractFixtureRgbwForAlign(lastFx) : null;

  for (let rank = 0; rank < n; rank++) {
    const f = state.fx[ordered[rank]];
    if (!f) continue;
    const t = mode === "first" ? 0 : (mode === "last" ? 1 : (rank / (n - 1)));
    if (attr === "pos" && f.type === "beam") {
      const pVal = Number(firstFx.pan || 0) + (Number(lastFx.pan || 0) - Number(firstFx.pan || 0)) * t;
      const tVal = Number(firstFx.tilt || 0) + (Number(lastFx.tilt || 0) - Number(firstFx.tilt || 0)) * t;
      f.pan = Number(clamp(pVal, 0, 255).toFixed(2));
      f.tilt = Number(clamp(tVal, 0, 255).toFixed(2));
    } else if (attr === "dim") {
      const dVal = Number(firstFx.dim || 0) + (Number(lastFx.dim || 0) - Number(firstFx.dim || 0)) * t;
      f.dim = Math.round(clamp(dVal, 0, 255));
    } else if (attr === "zoom") {
      const zVal = Number(firstFx.zoom || 0) + (Number(lastFx.zoom || 0) - Number(firstFx.zoom || 0)) * t;
      f.zoom = Math.round(clamp(zVal, 0, 255));
    } else if (attr === "col") {
      if (mode === "first" || mode === "last") {
        const srcFx = mode === "first" ? firstFx : lastFx;
        const srcProf = mode === "first" ? firstProf : lastProf;
        const srcRgbw = mode === "first" ? firstRgbw : lastRgbw;
        const dstProf = getFixtureProfile(f);
        if (f.type === "beam") {
          if (srcFx.type === "beam" && srcProf && dstProf && srcProf.useColorWheel && dstProf.useColorWheel) {
            f.col = srcProf.id === dstProf.id ? Math.round(srcFx.col || 0) : mapColorDmxBetweenProfiles(srcFx.col || 0, srcProf, dstProf);
          } else {
            f.col = rgbToNearestBeamWheelDmx(srcRgbw[0], srcRgbw[1], srcRgbw[2], f);
          }
        } else {
          f.r = Math.round(srcRgbw[0]);
          f.g = Math.round(srcRgbw[1]);
          f.b = Math.round(srcRgbw[2]);
          f.w = Math.round(srcRgbw[3]);
        }
      } else {
        const rr = Math.round(clamp(firstRgbw[0] + (lastRgbw[0] - firstRgbw[0]) * t, 0, 255));
        const gg = Math.round(clamp(firstRgbw[1] + (lastRgbw[1] - firstRgbw[1]) * t, 0, 255));
        const bb = Math.round(clamp(firstRgbw[2] + (lastRgbw[2] - firstRgbw[2]) * t, 0, 255));
        const ww = Math.round(clamp(firstRgbw[3] + (lastRgbw[3] - firstRgbw[3]) * t, 0, 255));
        if (f.type === "beam") {
          f.col = rgbToNearestBeamWheelDmx(rr, gg, bb, f);
        } else {
          f.r = rr; f.g = gg; f.b = bb; f.w = ww;
        }
      }
    }
  }

  if (attr === "dim") triggerBeamFxRefresh(null, 150);
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncFadersAndRig();
  markDmxDirty();
  if (isBlind) {
    syncBlindDirtyChips();
    syncBlindBarUI();
  } else {
    persist();
  }
  const mLbl = mode === "first" ? "Samakan Awal" : (mode === "last" ? "Samakan Akhir" : "Gradien Awal→Akhir");
  const aLbl = { pos: "Pan/Tilt", dim: "Dimmer", zoom: "Zoom", col: "Warna" }[attr] || attr;
  const ordTag = (typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false)) ? "2D Order" : "L→R";
  showToast(`⤢ Align ${mLbl} (${aLbl}) → ${n} lampu [${ordTag}]${isBlind ? " (Blind)" : ""}.`, "ok");
  return true;
}

function stepFixtureSelection(delta) {
  if (!state.fx.length) return;
  const cur = getActiveIdx();
  const nextIdx = (cur + delta + state.fx.length) % state.fx.length;
  sel = new Set([nextIdx]);
  renderedFaderMode = "";
  renderColorSwatches();
  syncSelectionUI();
  syncFadersAndRig();
}

function syncBlindDirtyChips() {
  const isOn = !!(typeof faderBlind !== "undefined" && faderBlind);
  const mask = (isOn && typeof getBlindDirtyFixtureMask === "function") ? getBlindDirtyFixtureMask() : null;
  const chips = $$("#fixtureChips button");
  for (let i = 0; i < chips.length; i++) {
    chips[i].classList.toggle("is-blind-dirty", !!(mask && mask[i]));
  }
  const qdBtns = $$('#quickDockBody [data-dock-act="sel-fx"]');
  for (let i = 0; i < qdBtns.length; i++) {
    const idx = Number(qdBtns[i].dataset.fxIdx);
    qdBtns[i].classList.toggle("is-blind-dirty", !!(mask && idx >= 0 && mask[idx]));
  }
}

function syncBlindBarUI() {
  const isOn = !!(typeof faderBlind !== "undefined" && faderBlind);
  const mode = (typeof faderBlindMode !== "undefined" && faderBlindMode === "freeze") ? "freeze" : "live";
  const view = (typeof faderBlindView !== "undefined" && faderBlindView === "live") ? "live" : "blind";
  const fadeSec = typeof faderBlindFadeSec !== "undefined" ? Number(faderBlindFadeSec) : 1;
  const cueTgt = (typeof blindCueTarget !== "undefined") ? blindCueTarget : null;

  if ($("#blindControlBar")) $("#blindControlBar").classList.toggle("hidden", !isOn);
  if ($("#stageWrap")) {
    $("#stageWrap").classList.toggle("is-blind-active", isOn);
    $("#stageWrap").classList.toggle("is-blind-preview", isOn && view === "blind");
  }

  syncBlindDirtyChips();
  if (typeof syncUndoButtons === "function") syncUndoButtons();
  if (!isOn) {
    if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
    if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
    return;
  }

  const dirtyMask = typeof getBlindDirtyFixtureMask === "function" ? getBlindDirtyFixtureMask() : [];
  const dirty = dirtyMask.reduce((acc, v) => acc + (v ? 1 : 0), 0);
  const nonFxParts = (!cueTgt && typeof getBlindNonFxChangeLabels === "function") ? getBlindNonFxChangeLabels() : [];
  const hasAnyDirty = dirty > 0 || nonFxParts.length > 0;
  const dirtyEl = $("#blindDirtyBadge");
  if (dirtyEl) {
    if (cueTgt) {
      dirtyEl.textContent = dirty > 0
        ? `🕶 ${cueTgt.btnName} S${cueTgt.stepIdx + 1} (${dirty})`
        : `🕶 ${cueTgt.btnName} S${cueTgt.stepIdx + 1}`;
    } else if (hasAnyDirty) {
      const lblParts = [];
      if (dirty > 0) lblParts.push(`${dirty} ubah`);
      if (nonFxParts.length) lblParts.push(nonFxParts.join("·"));
      dirtyEl.textContent = `🕶 ${lblParts.join(" · ")}`;
    } else {
      dirtyEl.textContent = "🕶 Blind";
    }
    dirtyEl.style.color = hasAnyDirty ? "#fde68a" : "#ede9fe";
  }

  const modeBtn = $("#btnBlindModeToggle");
  if (modeBtn) {
    modeBtn.textContent = mode === "freeze" ? "❄️ Beku" : "🟢 Jalan";
    modeBtn.classList.toggle("is-freeze", mode === "freeze");
  }

  const fadeBtn = $("#btnBlindFadeCycle");
  if (fadeBtn) {
    fadeBtn.classList.toggle("hidden", !!cueTgt);
    fadeBtn.textContent = fadeSec > 0.02 ? `⏱${fadeSec % 1 ? fadeSec.toFixed(1) : fadeSec}s` : "⏱Snap";
  }

  const viewBtn = $("#btnBlindViewToggle");
  if (viewBtn) {
    viewBtn.textContent = view === "live" ? "👁 Draft" : "👁 Live";
    viewBtn.classList.toggle("is-active", view === "live");
  }

  const clearBtn = $("#btnBlindClearSel");
  if (clearBtn) {
    const selDirty = !!(sel && Array.from(sel).some((idx) => dirtyMask[idx]));
    clearBtn.classList.toggle("hidden", !selDirty);
  }

  const commitBtn = $("#btnBlindCommit");
  if (commitBtn) {
    commitBtn.classList.toggle("is-cue-update", !!cueTgt);
    if (cueTgt) {
      commitBtn.textContent = "💾 Update Cue";
      commitBtn.title = `Simpan editan Blind ke "${cueTgt.btnName}" Step S${cueTgt.stepIdx + 1} tanpa mengubah panggung`;
    } else {
      commitBtn.textContent = "🚀 Terapkan";
      commitBtn.title = fadeSec > 0.02
        ? `Terapkan perubahan Blind ke panggung Live dengan Fade ${fadeSec}s`
        : "Terapkan perubahan Blind ke panggung Live secara instan (Snap)";
    }
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
}

// Fase 1 v14.0 (Clear Mask Programmer): Reset selektif DIM · POS · COL · BEAM · ALL pada lampu terpilih (Blind-safe!)
function clearSelectedFixtureAttrs(attrKey = "all") {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Clear Atribut")) return false;
  const mode = ["dim", "pos", "col", "beam", "all"].includes(attrKey) ? attrKey : "all";
  const targets = Array.from(sel || []).filter((idx) => state.fx[idx]);
  if (!targets.length) {
    showToast("Pilih minimal 1 lampu dulu untuk Clear Mask.", "warn");
    return false;
  }
  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  if (isBlind && typeof pushBlindUndo === "function") pushBlindUndo();
  else pushUndo();

  for (let k = 0; k < targets.length; k++) {
    const f = state.fx[targets[k]];
    if (!f) continue;
    const prof = getFixtureProfile(f);
    const loc = Object.assign({}, makeDefaultLocateForType(f.type), (prof && prof.locate) || {});
    if (mode === "dim" || mode === "all") {
      f.dim = 0;
      if (f.type === "beam") f.ringDim = 0;
    }
    if ((mode === "pos" || mode === "all") && f.type === "beam") {
      f.pan = safeNum(prof.homePan ?? loc.pan, 0, 255, 127.5);
      f.tilt = safeNum(prof.homeTilt ?? loc.tilt, 0, 255, 108);
      f.ptSpeed = safeNum(loc.ptSpeed, 0, 255, 0);
    }
    if (mode === "col" || mode === "all") {
      if (f.type === "beam") {
        f.col = safeNum(loc.col, 0, 255, 0);
      } else {
        f.r = safeNum(loc.r, 0, 255, f.type === "strobe" ? 0 : 255);
        f.g = safeNum(loc.g, 0, 255, f.type === "strobe" ? 0 : 255);
        f.b = safeNum(loc.b, 0, 255, f.type === "strobe" ? 0 : 255);
        f.w = safeNum(loc.w, 0, 255, f.type === "par" ? 180 : 0);
      }
    }
    if (mode === "beam" || mode === "all") {
      f.strobe = safeNum(loc.strobe, 0, 255, 0);
      if (f.type === "beam") {
        f.gobo = safeNum(loc.gobo, 0, 255, 0);
        f.prism = safeNum(loc.prism, 0, 255, 0);
        f.prot = safeNum(loc.prot, 0, 255, 0);
        f.prism2 = safeNum(loc.prism2, 0, 255, 0);
        f.fx = safeNum(loc.fx, 0, 255, 0);
        f.zoom = safeNum(loc.zoom, 0, 255, 0);
        f.focus = safeNum(loc.focus, 0, 255, 128);
        f.ringCol = safeNum(loc.ringCol, 0, 255, 0);
        f.ringFx = safeNum(loc.ringFx, 0, 255, 0);
      } else {
        f.macro = safeNum(loc.macro, 0, 255, 0);
        f.speed = safeNum(loc.speed, 0, 255, 0);
        f.aux1 = safeNum(loc.aux1, 0, 255, 0);
      }
    }
  }

  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncFadersAndRig();
  markDmxDirty();
  if (isBlind) {
    syncBlindDirtyChips();
    syncBlindBarUI();
  } else {
    persist();
  }
  const labels = { dim: "DIM (0)", pos: "POS (Home)", col: "COL (Open)", beam: "BEAM (Reset)", all: "SEMUA (Dim 0 + Locate)" };
  showToast(`🧹 Clear ${labels[mode]} → ${targets.length} lampu${isBlind ? " (Blind)" : ""}.`, "ok");
  return true;
}

function syncFaderProUI() {
  // Highlight + Lowlight & Blind buttons + HUD Badges
  const llOn = isFaderLowlightActive();
  const llCfg = (state && state.lowlightCfg) ? state.lowlightCfg : makeDefaultLowlightCfg();
  const hlBtn = $("#btnFaderHighlight");
  if (hlBtn) {
    hlBtn.setAttribute("aria-pressed", String(!!faderHighlight));
    hlBtn.textContent = faderHighlight ? (llOn ? "💡 HL+LL" : "💡 HL") : "💡 HL";
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
  const hlBar = $("#faderHlLowlightBar");
  if (hlBar) {
    hlBar.classList.toggle("hidden", !faderHighlight);
    const llTog = $("#btnFaderLowlightToggle");
    if (llTog) {
      llTog.setAttribute("aria-pressed", String(!!llCfg.enabled && llCfg.colorKey !== "off"));
      llTog.textContent = (llCfg.enabled && llCfg.colorKey !== "off") ? `🌙 LL ${llCfg.levelPct}%` : "🌙 LL Off";
    }
    $$(".fader-ll-col-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(!!llCfg.enabled && b.dataset.llcol === llCfg.colorKey));
    });
    $$(".fader-ll-lvl-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.dataset.lllvl) === Number(llCfg.levelPct)));
    });
  }
  if ($("#btnFaderBlind")) $("#btnFaderBlind").setAttribute("aria-pressed", String(!!faderBlind));
  syncBlindBarUI();

  // Relative, Fan Engine Pro (Kontekstual: tampil hanya saat sel.size >= 2!), Parts, Align, View, Attribute Bank, Fine
  const multiSel = !!(sel && sel.size >= 2);
  const fanBar = $("#faderFanBar");
  if (fanBar) fanBar.classList.toggle("hidden", !multiSel);
  if ($("#btnFaderRel")) $("#btnFaderRel").setAttribute("aria-pressed", String(!!faderRelMode));
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  if ($("#btnFaderXyFine")) $("#btnFaderXyFine").setAttribute("aria-pressed", String(!!faderXyFine));
  $$(".fader-fan-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fan === faderFanMode)));
  const partsBtn = $("#btnFaderFanParts");
  if (partsBtn) {
    const p = clamp(Math.round(Number(faderFanParts) || 1), 1, 4);
    partsBtn.textContent = `P:${p}`;
    partsBtn.setAttribute("aria-pressed", String(p > 1));
  }
  const ordTag = $("#faderFanOrderTag");
  if (ordTag) {
    const is2d = typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false);
    ordTag.textContent = is2d ? "2D" : "L→R";
    ordTag.title = is2d ? "Mengikuti urutan 2D Layout Swipe-Order" : "Mengikuti urutan fisik Kiri → Kanan";
  }
  const alignSel = $("#faderAlignAttrSel");
  if (alignSel && alignSel.value !== faderAlignAttr) alignSel.value = faderAlignAttr;
  $$(".fader-view-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fview === faderViewMode)));
  $$(".fader-attr-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.abank === faderAttrBank)));

  // 3-in-1 Flip Deck tabs & panes
  $$(".fader-deck-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dtab === faderDeckTab)));
  if ($("#faderDeckPos")) $("#faderDeckPos").classList.toggle("hidden", faderDeckTab !== "pos");
  if ($("#faderDeckCol")) $("#faderDeckCol").classList.toggle("hidden", faderDeckTab !== "col");
  if ($("#faderDeckPal")) $("#faderDeckPal").classList.toggle("hidden", faderDeckTab !== "pal");

  // Color Sub-tabs (Swatch vs 2D HSI + Kelvin)
  $$(".fader-col-sub").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.csub === faderColorSub)));
  if ($("#faderSwatchBox")) $("#faderSwatchBox").classList.toggle("hidden", faderColorSub !== "swatch");
  if ($("#faderHsiBox")) $("#faderHsiBox").classList.toggle("hidden", faderColorSub !== "hsi");

  if (activeTab === "ctrl") {
    if (faderDeckTab === "pos") drawFaderXyPad();
    if (faderDeckTab === "col" && faderColorSub === "hsi") drawFaderHsiCanvas();
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  syncCustomBoardActiveStates();
}

// --- 2D PAN/TILT X-Y PAD ---
function drawFaderXyPad() {
  const cv = $("#faderXyPad");
  if (!cv) return;
  const selBeams = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === "beam");
  const hint = $("#faderXyNoBeamHint");
  if (hint) hint.classList.toggle("hidden", selBeams.length > 0);

  const actIdx = getActiveIdx();
  const actFx = state.fx[actIdx];
  const ro = $("#faderXyReadout");
  if (ro) {
    if (actFx && actFx.type === "beam") {
      ro.textContent = `P:${Number(actFx.pan).toFixed(1)} · T:${Number(actFx.tilt).toFixed(1)}${faderXyFine ? " · FINE" : ""}`;
    } else if (selBeams.length) {
      const bf = state.fx[selBeams[0]];
      ro.textContent = `P:${Number(bf.pan).toFixed(1)} · T:${Number(bf.tilt).toFixed(1)}${faderXyFine ? " · FINE" : ""}`;
    } else {
      ro.textContent = "Non-Beam";
    }
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(200, Math.round(cv.clientWidth || 280));
  const cssH = Math.max(120, Math.round(cv.clientHeight || 148));
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#0d0a15";
  ctx.fillRect(0, 0, cssW, cssH);

  // Grid lines (quarters)
  ctx.strokeStyle = "rgba(155, 146, 173, 0.16)";
  ctx.lineWidth = 1;
  for (let g = 1; g < 4; g++) {
    const gx = (cssW * g) / 4;
    const gy = (cssH * g) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, 0); ctx.lineTo(gx, cssH);
    ctx.moveTo(0, gy); ctx.lineTo(cssW, gy);
    ctx.stroke();
  }
  // Center crosshair
  ctx.strokeStyle = "rgba(155, 146, 173, 0.34)";
  ctx.beginPath();
  ctx.moveTo(cssW / 2, 0); ctx.lineTo(cssW / 2, cssH);
  ctx.moveTo(0, cssH / 2); ctx.lineTo(cssW, cssH / 2);
  ctx.stroke();

  // Pan/Tilt Limiter safe zone box (Global / Per-Group / Per-Fixture)
  const actIdxXy = getActiveIdx();
  const actFxXy = state.fx[actIdxXy];
  const xyLim = (typeof getFixturePanTiltBounds === "function" && actFxXy)
    ? getFixturePanTiltBounds(actFxXy, actIdxXy)
    : (state.ptLimit && state.ptLimit.enabled ? state.ptLimit : null);
  if (xyLim && xyLim.enabled) {
    const lx0 = (Math.min(xyLim.panMin, xyLim.panMax) / 255) * cssW;
    const lx1 = (Math.max(xyLim.panMin, xyLim.panMax) / 255) * cssW;
    const ly0 = (Math.min(xyLim.tiltMin, xyLim.tiltMax) / 255) * cssH;
    const ly1 = (Math.max(xyLim.tiltMin, xyLim.tiltMax) / 255) * cssH;
    ctx.save();
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = "rgba(255, 179, 71, 0.72)";
    ctx.fillStyle = "rgba(255, 179, 71, 0.06)";
    ctx.fillRect(lx0, ly0, lx1 - lx0, ly1 - ly0);
    ctx.strokeRect(lx0, ly0, lx1 - lx0, ly1 - ly0);
    ctx.restore();
  }

  // Axis labels
  ctx.fillStyle = "rgba(155, 146, 173, 0.55)";
  ctx.font = "600 9px 'JetBrains Mono', monospace";
  ctx.fillText("PAN 0", 5, 11);
  ctx.textAlign = "right";
  ctx.fillText("PAN 255", cssW - 5, 11);
  ctx.textAlign = "left";
  ctx.fillText("TILT 255", 5, cssH - 5);
  if (faderXyFine) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("FINE 0.1×", cssW - 5, cssH - 5);
  }

  // Draw all selected Beams
  selBeams.forEach((bi) => {
    const f = state.fx[bi];
    const px = (clamp(f.pan, 0, 255) / 255) * cssW;
    const py = (clamp(f.tilt, 0, 255) / 255) * cssH;
    const isAct = (bi === actIdx);

    if (isAct) {
      ctx.strokeStyle = "rgba(255, 179, 71, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, 0); ctx.lineTo(px, cssH);
      ctx.moveTo(0, py); ctx.lineTo(cssW, py);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(px, py, isAct ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = isAct ? "#ffb347" : "#38bdf8";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "700 8.5px 'JetBrains Mono', monospace";
    ctx.fillText(`L${bi + 1}`, px, py - 9);
  });

  ctx.restore();
}

function setupFaderXyPadEvents() {
  const cv = $("#faderXyPad");
  if (!cv || cv.dataset.xyBound === "1") return;
  cv.dataset.xyBound = "1";

  let dragPid = null;
  let startX = 0, startY = 0;
  let orderedBeams = [];
  let basePt = {};
  let activeSide = 0;

  const applyDrag = (clientX, clientY) => {
    if (!orderedBeams.length) return;
    if (typeof liveLocked !== "undefined" && liveLocked && !(typeof faderBlind !== "undefined" && faderBlind)) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const useRelativeLike = faderXyFine || faderRelMode || (faderFanMode !== "off" && orderedBeams.length > 1);
    const n = orderedBeams.length;

    if (useRelativeLike) {
      const scale = faderXyFine ? 0.16 : 1.0;
      const dPan = ((clientX - startX) / rect.width) * 255 * scale;
      const dTilt = ((clientY - startY) / rect.height) * 255 * scale;

      const fanParts = (typeof faderFanParts === "number") ? faderFanParts : 1;
      orderedBeams.forEach((bi, rank) => {
        const f = state.fx[bi];
        const b = basePt[bi];
        if (!f || !b) return;
        let nextP, nextT;
        if (faderFanMode !== "off" && n > 1) {
          const fac = computeFanAlignFactor(faderFanMode, rank, n, fanParts);
          nextP = clamp(b.pan + dPan * fac, 0, 255);
          nextT = clamp(b.tilt + dTilt * fac, 0, 255);
        } else {
          const fSide = getFixtureMirrorSide(f);
          const pDir = (state.mirrorPan && n > 1 && fSide !== 0 && activeSide !== 0 && fSide !== activeSide) ? -1 : 1;
          nextP = clamp(b.pan + dPan * pDir, 0, 255);
          nextT = clamp(b.tilt + dTilt, 0, 255);
        }
        f.pan = Number(nextP.toFixed(2));
        f.tilt = Number(nextT.toFixed(2));
      });
    } else {
      const targetPan = clamp(((clientX - rect.left) / rect.width) * 255, 0, 255);
      const targetTilt = clamp(((clientY - rect.top) / rect.height) * 255, 0, 255);
      orderedBeams.forEach((bi) => {
        const f = state.fx[bi];
        if (!f) return;
        const fSide = getFixtureMirrorSide(f);
        f.pan = (state.mirrorPan && n > 1 && fSide !== 0 && activeSide !== 0 && fSide !== activeSide)
          ? Number((255 - targetPan).toFixed(2))
          : Number(targetPan.toFixed(2));
        f.tilt = Number(targetTilt.toFixed(2));
      });
    }

    syncFadersAndRig();
    markDmxDirty();
    if (typeof faderBlind !== "undefined" && faderBlind) {
      if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
      if (typeof syncBlindBarUI === "function") syncBlindBarUI();
    } else {
      persist();
    }
  };

  cv.addEventListener("pointerdown", (e) => {
    if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof guardLiveLocked === "function" && guardLiveLocked("X-Y Pad")) return;
    orderedBeams = typeof getChannelTargetsSorted === "function"
      ? getChannelTargetsSorted("pan")
      : Array.from(sel)
          .filter((i) => state.fx[i] && state.fx[i].type === "beam")
          .sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
    if (!orderedBeams.length) return;
    e.preventDefault();
    dragPid = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pushUndo();
    if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false, false);
    startX = e.clientX;
    startY = e.clientY;
    basePt = {};
    orderedBeams.forEach((bi) => {
      basePt[bi] = { pan: Number(state.fx[bi].pan || 0), tilt: Number(state.fx[bi].tilt || 0) };
    });
    const actIdx = getActiveIdx();
    const actFx = orderedBeams.includes(actIdx) ? state.fx[actIdx] : state.fx[orderedBeams[0]];
    activeSide = getFixtureMirrorSide(actFx);
    applyDrag(e.clientX, e.clientY);
  });

  cv.addEventListener("pointermove", (e) => {
    if (dragPid !== e.pointerId) return;
    e.preventDefault();
    applyDrag(e.clientX, e.clientY);
  });
  const endDrag = (e) => {
    if (dragPid !== e.pointerId) return;
    dragPid = null;
  };
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);
  cv.addEventListener("lostpointercapture", endDrag);
}

// --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
function drawFaderHsiCanvas() {
  const cv = $("#faderHsiCanvas");
  if (!cv) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(200, Math.round(cv.clientWidth || 280));
  const cssH = Math.max(90, Math.round(cv.clientHeight || 108));
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Horizontal full rainbow hue gradient
  const gHue = ctx.createLinearGradient(0, 0, cssW, 0);
  gHue.addColorStop(0.00, "#ff0000");
  gHue.addColorStop(0.17, "#ffff00");
  gHue.addColorStop(0.33, "#00ff00");
  gHue.addColorStop(0.50, "#00ffff");
  gHue.addColorStop(0.67, "#0000ff");
  gHue.addColorStop(0.83, "#ff00ff");
  gHue.addColorStop(1.00, "#ff0000");
  ctx.fillStyle = gHue;
  ctx.fillRect(0, 0, cssW, cssH);

  // Vertical desaturation gradient (top = saturated color, bottom = pure white)
  const gSat = ctx.createLinearGradient(0, 0, 0, cssH);
  gSat.addColorStop(0.0, "rgba(255,255,255,0)");
  gSat.addColorStop(0.85, "rgba(255,255,255,0.88)");
  gSat.addColorStop(1.0, "rgba(255,255,255,1)");
  ctx.fillStyle = gSat;
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.restore();
}

function applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "") {
  sel.forEach((idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const prof = getFixtureProfile(f);
    if (f.type === "beam") {
      f.col = beamNameHint
        ? mapColorNameToFixtureDmx(beamNameHint, prof, rgbToNearestBeamWheelDmx(r, g, b, prof))
        : rgbToNearestBeamWheelDmx(r, g, b, prof);
    } else {
      f.r = clamp(Math.round(r), 0, 255);
      f.g = clamp(Math.round(g), 0, 255);
      f.b = clamp(Math.round(b), 0, 255);
      if (f.type === "par" || f.type === "strobe") f.w = clamp(Math.round(w), 0, 255);
    }
  });
  syncFadersAndRig();
  markDmxDirty();
  persist();
}

function applyKelvinPreset(kelvin) {
  const k = Number(kelvin);
  const map = {
    2700: { rgbw: [255, 168, 82, 140],  beam: "Warm",  label: "2700K Warm Tungsten" },
    3200: { rgbw: [255, 202, 136, 195], beam: "Warm",  label: "3200K Warm Studio"   },
    5600: { rgbw: [255, 250, 245, 255], beam: "Putih", label: "5600K Daylight"      },
    8000: { rgbw: [200, 228, 255, 215], beam: "Putih", label: "8000K Cool Ice"      }
  };
  const hit = map[k];
  if (!hit) return;
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Suhu Warna Kelvin")) return;
  pushUndo();
  if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false, false);
  applyRgbwToSelectedFixtures(hit.rgbw[0], hit.rgbw[1], hit.rgbw[2], hit.rgbw[3], hit.beam);
  showToast(`🎨 Suhu Putih: ${hit.label}`);
}

function setupFaderHsiEvents() {
  const cv = $("#faderHsiCanvas");
  if (!cv || cv.dataset.hsiBound === "1") return;
  cv.dataset.hsiBound = "1";
  let dragPid = null;

  const pickAt = (clientX, clientY) => {
    const rect = cv.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const hx = clamp((clientX - rect.left) / rect.width, 0, 0.999);
    const hy = clamp((clientY - rect.top) / rect.height, 0, 1);
    const sat = 1 - hy;
    const [r0, g0, b0] = hslToRgb255(hx, 1, 0.5);
    const r = Math.round(r0 + (255 - r0) * hy);
    const g = Math.round(g0 + (255 - g0) * hy);
    const b = Math.round(b0 + (255 - b0) * hy);
    const w = hy > 0.65 ? Math.round(((hy - 0.65) / 0.35) * 255) : 0;
    applyRgbwToSelectedFixtures(r, g, b, w, sat < 0.14 ? "Putih" : "");
  };

  cv.addEventListener("pointerdown", (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Warna HSI")) return;
    e.preventDefault();
    dragPid = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pushUndo();
    if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false, false);
    pickAt(e.clientX, e.clientY);
  });
  cv.addEventListener("pointermove", (e) => {
    if (dragPid !== e.pointerId) return;
    e.preventDefault();
    pickAt(e.clientX, e.clientY);
  });
  const endPick = (e) => { if (dragPid === e.pointerId) dragPid = null; };
  cv.addEventListener("pointerup", endPick);
  cv.addEventListener("pointercancel", endPick);
  cv.addEventListener("lostpointercapture", endPick);
}

// --- PRECISION NUMERIC POPOVER ---
function openFaderPrecisionPopover(target) {
  if (!target) return;
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Presisi DMX")) return;
  faderPrecTarget = target;
  const modal = $("#faderPrecModal");
  if (!modal) return;
  let curVal = 0;
  let isFine = false;
  if (target.mode === "raw") {
    const fx = state.fx[getActiveIdx()];
    curVal = (fx && Array.isArray(fx.rawCh)) ? Math.round(fx.rawCh[target.chIdx] || 0) : 0;
  } else if (target.mode === "cch") {
    const fx = getPrimaryFixtureForCustomCh(target.chNum);
    curVal = (fx && Array.isArray(fx.rawCh)) ? Math.round(fx.rawCh[target.chIdx] || 0) : 0;
  } else if (target.mode === "dimbank") {
    const fx = state.fx[target.fxIdx];
    curVal = fx ? Math.round(fx.dim ?? 0) : 0;
  } else {
    const fx = getPrimaryFixtureForChannel(target.key);
    curVal = fx ? Number(fx[target.key] ?? 0) : 0;
    isFine = (target.key === "pan" || target.key === "tilt");
  }
  if ($("#faderPrecTitle")) $("#faderPrecTitle").textContent = target.label || "Presisi DMX";
  if ($("#faderPrecSub")) {
    $("#faderPrecSub").textContent = target.mode === "dimbank"
      ? `Nilai eksak untuk L${target.fxIdx + 1} (0–255)`
      : `Nilai eksak untuk ${sel.size} lampu terpilih (0–255)`;
  }
  const inp = $("#faderPrecValInp");
  if (inp) {
    inp.step = isFine ? "0.25" : "1";
    inp.value = isFine ? String(Number(Number(curVal).toFixed(2))) : String(Math.round(curVal));
  }
  modal.classList.remove("hidden");
  if (inp) setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 40);
}

function closeFaderPrecisionPopover() {
  faderPrecTarget = null;
  if ($("#faderPrecModal")) $("#faderPrecModal").classList.add("hidden");
}

function commitFaderPrecisionValue(rawVal, closeAfter = false) {
  if (!faderPrecTarget) return;
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Presisi DMX")) {
    if (closeAfter) closeFaderPrecisionPopover();
    return;
  }
  const v = clamp(Number(rawVal) || 0, 0, 255);
  const inp = $("#faderPrecValInp");
  if (inp) {
    const isFine = faderPrecTarget.mode === "channel" && (faderPrecTarget.key === "pan" || faderPrecTarget.key === "tilt");
    inp.value = isFine ? String(Number(v.toFixed(2))) : String(Math.round(v));
  }
  pushUndo();
  if (faderPrecTarget.mode === "raw") {
    const needLen = Math.max(32, (faderPrecTarget.chIdx || 0) + 1);
    sel.forEach((si) => {
      const f = state.fx[si];
      if (!f) return;
      if (!Array.isArray(f.rawCh)) f.rawCh = new Array(needLen).fill(0);
      while (f.rawCh.length < needLen) f.rawCh.push(0);
      f.rawCh[faderPrecTarget.chIdx] = Math.round(v);
    });
    syncFadersAndRig(); markDmxDirty(); persist();
  } else if (faderPrecTarget.mode === "cch") {
    const chKey = String(faderPrecTarget.chNum);
    const cIdx = faderPrecTarget.chIdx;
    const rv = Math.round(v);
    sel.forEach((si) => {
      const f = state.fx[si];
      if (!f) return;
      const p = getFixtureProfile(f);
      if (!p || !p.customCh || !p.customCh[chKey]) return;
      if (!Array.isArray(f.rawCh)) f.rawCh = new Array(32).fill(0);
      while (f.rawCh.length < 32) f.rawCh.push(0);
      f.rawCh[cIdx] = rv;
    });
    syncFadersAndRig(); markDmxDirty(); persist();
  } else if (faderPrecTarget.mode === "dimbank") {
    const f = state.fx[faderPrecTarget.fxIdx];
    if (f) {
      f.dim = Math.round(v);
      triggerBeamFxRefresh([faderPrecTarget.fxIdx], 175);
      syncFadersAndRig();
      markDmxDirty();
      persist();
    }
  } else {
    applyFaderChannelValue(faderPrecTarget.key, v, true);
  }
  if (closeAfter) closeFaderPrecisionPopover();
}

// --- COPY ATTRIBUTES BETWEEN FIXTURES ---
function openCopyAttrModal() {
  if (!state.fx.length) return;
  const modal = $("#copyAttrModal");
  const selEl = $("#copyAttrSrcSel");
  if (!modal || !selEl) return;

  selEl.innerHTML = "";
  state.fx.forEach((f, i) => {
    selEl.add(new Option(`L${i + 1} · ${getProfileShortName(getFixtureProfile(f))} (Ch ${f.addr})`, String(i)));
  });
  const act = getActiveIdx();
  const nonSel = state.fx.findIndex((_, i) => !sel.has(i));
  selEl.value = String(nonSel >= 0 ? nonSel : act);

  if ($("#copyAttrTargetTxt")) {
    const tList = Array.from(sel).sort((a, b) => a - b).map((i) => `L${i + 1}`).join(", ");
    $("#copyAttrTargetTxt").textContent = `Target (${sel.size} terpilih): ${tList}`;
  }
  modal.classList.remove("hidden");
}

function closeCopyAttrModal() {
  if ($("#copyAttrModal")) $("#copyAttrModal").classList.add("hidden");
}

function executeCopyAttributes() {
  const srcIdx = Number(($("#copyAttrSrcSel") && $("#copyAttrSrcSel").value) || 0);
  const src = state.fx[srcIdx];
  if (!src) return;
  const srcProf = getFixtureProfile(src);

  const doPos   = !!($("#chkCopyPos") && $("#chkCopyPos").checked);
  const doMir   = !!($("#chkCopyMirror") && $("#chkCopyMirror").checked);
  const doCol   = !!($("#chkCopyCol") && $("#chkCopyCol").checked);
  const doDim   = !!($("#chkCopyDim") && $("#chkCopyDim").checked);
  const doBeam  = !!($("#chkCopyBeam") && $("#chkCopyBeam").checked);
  const doOther = !!($("#chkCopyOther") && $("#chkCopyOther").checked);

  if (!doPos && !doCol && !doDim && !doBeam && !doOther) {
    showToast("Centang minimal 1 kategori atribut untuk disalin.", "warn");
    return;
  }

  const dstIndices = Array.from(sel).filter((dstIdx) => dstIdx !== srcIdx && state.fx[dstIdx]);
  if (!dstIndices.length) {
    closeCopyAttrModal();
    showToast("Pilih lampu tujuan selain lampu sumber dulu.", "warn");
    return;
  }

  if (typeof guardLiveLocked === "function" && guardLiveLocked("Salin Atribut")) return;
  let copied = 0;
  pushUndo();
  if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false, false);

  dstIndices.forEach((dstIdx) => {
    const dst = state.fx[dstIdx];
    const dstProf = getFixtureProfile(dst);

    if (srcProf && srcProf.isRawDirect && dstProf && dstProf.isRawDirect) {
      dst.rawCh = Array.isArray(src.rawCh)
        ? src.rawCh.slice(0, 32)
        : new Array(clamp(Math.round(dstProf.footprint || 16), 1, 32)).fill(0);
    }

    if (doDim) dst.dim = src.dim;
    if (doPos && src.type === "beam" && dst.type === "beam") {
      dst.pan = doMir ? Number((255 - src.pan).toFixed(2)) : src.pan;
      dst.tilt = src.tilt;
      dst.ptSpeed = src.ptSpeed || 0;
    }
    if (doCol) {
      if (src.type === "beam" && dst.type === "beam") {
        dst.col = mapColorDmxBetweenProfiles(src.col, srcProf, dstProf);
      } else if (src.type === "beam" && dst.type !== "beam") {
        const sl = resolveBeamWheelSlot(src.col, srcProf);
        dst.r = sl.rgb[0]; dst.g = sl.rgb[1]; dst.b = sl.rgb[2];
        dst.w = sl.name === "Putih" ? 255 : (sl.name === "Warm" ? 180 : 0);
      } else if (src.type !== "beam" && dst.type === "beam") {
        dst.col = rgbToNearestBeamWheelDmx(src.r, src.g, src.b, dstProf);
      } else {
        dst.r = src.r; dst.g = src.g; dst.b = src.b; dst.w = src.w;
      }
    }
    if (doBeam && src.type === "beam" && dst.type === "beam") {
      dst.gobo = src.gobo || 0;
      dst.prism = src.prism || 0;
      dst.prot = src.prot || 0;
      dst.prism2 = src.prism2 || 0;
      dst.fx = src.fx || 0;
      dst.zoom = src.zoom || 0;
      dst.focus = src.focus ?? 128;
    }
    if (doOther) {
      dst.strobe = src.strobe || 0;
      if (src.type === "beam" && dst.type === "beam") {
        dst.ringDim = src.ringDim || 0;
        dst.ringCol = src.ringCol || 0;
        dst.ringFx = src.ringFx || 0;
      } else if (src.type !== "beam" && dst.type !== "beam") {
        dst.macro = src.macro || 0;
        dst.speed = src.speed || 0;
        dst.aux1 = src.aux1 || 0;
      }
      if (srcProf && srcProf.customCh && dstProf && dstProf.customCh) {
        const srcKeys = Object.keys(srcProf.customCh);
        if (srcKeys.length > 0) {
          if (!Array.isArray(dst.rawCh)) dst.rawCh = new Array(32).fill(0);
          while (dst.rawCh.length < 32) dst.rawCh.push(0);
          srcKeys.forEach((chKey) => {
            if (!dstProf.customCh[chKey]) return;
            const ch = Number(chKey);
            if (!Number.isInteger(ch) || ch < 1 || ch > 32) return;
            dst.rawCh[ch - 1] = Array.isArray(src.rawCh) ? Math.round(safeNum(src.rawCh[ch - 1], 0, 255, 0)) : 0;
          });
        }
      }
    }
    copied++;
  });

  closeCopyAttrModal();
  if (copied === 0) {
    showToast("Pilih lampu tujuan selain lampu sumber dulu.", "warn");
    return;
  }
  syncFadersAndRig();
  markDmxDirty();
  persist();
  showToast(`📋 Atribut L${srcIdx + 1} disalin ke ${copied} lampu terpilih! (Bisa di-Undo)`, "ok");
}
