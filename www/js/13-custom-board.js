"use strict";
/* ============================================================================
   Zaskia3D — 13-custom-board.js: Tab Custom Showboard (Universal Pin Picker, 4-Col Grid, 6 Sizes, 8 Colors)
   ============================================================================ */

/* ============================================================================
   13B. TAB CUSTOM (UNIVERSAL SHORTCUT / PIN PICKER — NON-DESTRUKTIF)
   ============================================================================ */
const PINNABLE_PANEL_IDS = ["panel-ai", "panel-live", "panel-ctrl", "panel-fx", "panel-cue"];

function getActiveCustomPage() {
  if (!Array.isArray(state.customPages) || !state.customPages.length) {
    state.customPages = [{ id: "page_main", name: "Halaman 1 · Show", items: [] }];
  }
  let pg = state.customPages.find((p) => p.id === state.activeCustomPageId);
  if (!pg) {
    pg = state.customPages[0];
    state.activeCustomPageId = pg.id;
  }
  return pg;
}

function setCustomPickMode(on) {
  customPickMode = !!on && !liveLocked;
  const banner = $("#pickModeBanner");
  if (banner) banner.classList.toggle("hidden", !customPickMode);
  const btn = $("#btnCustomPickMode");
  if (btn) {
    btn.setAttribute("aria-pressed", String(customPickMode));
    btn.textContent = customPickMode ? "✓ Selesai Memilih" : "🎯 + Pilih Tombol";
  }
  const sc = $("#ctrlScroll");
  if (sc) sc.classList.toggle("pick-mode-active", customPickMode);
  const mb = $("#masterBarWrap");
  if (mb) mb.classList.toggle("pick-mode-active", customPickMode);
}

function extractPinInfoFromButton(btnEl) {
  if (!btnEl || btnEl.classList.contains("no-pin") || btnEl.classList.contains("safe-beam-cmd")) return null;
  const labelClean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 34);

  if (btnEl.dataset.pinKey) {
    return {
      pinKey: btnEl.dataset.pinKey,
      label: labelClean(btnEl.dataset.pinLabel || btnEl.textContent),
      sub: ""
    };
  }
  if (btnEl.classList.contains("quick-look") && btnEl.dataset.look) {
    const spans = btnEl.querySelectorAll("span:not(.led-dot)");
    return {
      pinKey: "look:" + btnEl.dataset.look,
      label: labelClean(spans[0] ? spans[0].textContent : btnEl.textContent),
      sub: labelClean(spans[1] ? spans[1].textContent : "")
    };
  }
  if (btnEl.classList.contains("contrast-pair") && btnEl.dataset.pair) {
    return { pinKey: "pair:" + btnEl.dataset.pair, label: labelClean(btnEl.textContent), sub: "Warna" };
  }
  if (btnEl.classList.contains("beam-split") && btnEl.dataset.split) {
    return { pinKey: "split:" + btnEl.dataset.split, label: labelClean(btnEl.textContent), sub: "Split 4B" };
  }
  if (btnEl.classList.contains("live-pos-pad") && btnEl.dataset.pos) {
    return { pinKey: "pos:" + btnEl.dataset.pos, label: "Posisi: " + labelClean(btnEl.textContent), sub: "" };
  }
  if (btnEl.classList.contains("aim-quick") && btnEl.dataset.aim) {
    return { pinKey: "pos:" + btnEl.dataset.aim, label: "Bidik: " + labelClean(btnEl.textContent), sub: "" };
  }
  if (btnEl.classList.contains("live-fx-pad") && btnEl.dataset.fx) {
    return { pinKey: "fxpad:" + btnEl.dataset.fx, label: "FX: " + labelClean(btnEl.textContent), sub: "" };
  }
  if (btnEl.classList.contains("sel-quick") && btnEl.dataset.q) {
    return { pinKey: "selq:" + btnEl.dataset.q, label: "Pilih: " + labelClean(btnEl.textContent), sub: "" };
  }
  if (btnEl.classList.contains("flash-btn") && btnEl.dataset.flash) {
    return { pinKey: "flash:" + btnEl.dataset.flash, label: labelClean(btnEl.textContent), sub: "Flash" };
  }
  if (btnEl.classList.contains("spd-mul-btn") && btnEl.dataset.mul) {
    return { pinKey: "spdmul:" + btnEl.dataset.mul, label: "Speed " + labelClean(btnEl.textContent), sub: "Tempo" };
  }
  if (btnEl.classList.contains("cam-preset") && btnEl.dataset.cam) {
    return { pinKey: "cam:" + btnEl.dataset.cam, label: "Kamera: " + labelClean(btnEl.textContent), sub: "3D" };
  }
  if (btnEl.id) {
    return { pinKey: "id:" + btnEl.id, label: labelClean(btnEl.textContent), sub: "" };
  }
  return null;
}

function bindLiveImpactButtonEvents(el, impactKey) {
  if (!el || !impactKey) return;
  let pressed = false;
  const setOn = (on) => {
    liveImpact[impactKey] = on;
    if (on) {
      const now = activeNowMs || performance.now();
      liveImpactStartMs[impactKey] = now;
      liveImpactHoldUntilMs[impactKey] = now + 140;
    }
    el.classList.toggle("is-flashing", on);
    if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
  };
  el.addEventListener("pointerdown", (e) => {
    if (customPickMode && !el.closest("#customBoardGrid")) return;
    pressed = true;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    setOn(true);
  });
  const release = () => {
    if (!pressed) return;
    pressed = false;
    setOn(false);
    if (impactKey === "buildup" || impactKey === "drophit") {
      const remHold = Math.max(0, (liveImpactHoldUntilMs[impactKey] || 0) - (activeNowMs || performance.now()));
      triggerBeamFxRefresh(null, Math.ceil(remHold) + 150);
    }
    setTimeout(() => { if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge(); }, 150);
  };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", release);
}

function syncFlashBadge() {
  const anyOn = isFlashActive("blinder") || isFlashActive("strobe") || isFlashActive("beamhit");
  const b = $("#flashBadge");
  if (b) b.classList.toggle("hidden", !anyOn);
}

function bindFlashButtonEvents(el, flashKey) {
  if (!el || !flashKey) return;
  let pressed = false;
  el.addEventListener("pointerdown", (e) => {
    if (customPickMode && !el.closest("#customBoardGrid")) return;
    pressed = true;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    flashState[flashKey] = true;
    flashHoldUntilMs[flashKey] = (activeNowMs || performance.now()) + 140;
    el.classList.toggle("is-flashing", true);
    syncFlashBadge();
  });
  const release = () => {
    if (!pressed) return;
    pressed = false;
    flashState[flashKey] = false;
    el.classList.toggle("is-flashing", false);
    syncFlashBadge();
    if (flashKey === "strobe" || flashKey === "blinder") {
      const remHold = Math.max(0, (flashHoldUntilMs[flashKey] || 0) - (activeNowMs || performance.now()));
      triggerBeamFxRefresh(null, Math.ceil(remHold) + 150);
    }
    setTimeout(syncFlashBadge, 150);
  };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", release);
}

function executeCustomPin(pinKey) {
  if (!pinKey) return;
  const idxColon = pinKey.indexOf(":");
  const kind = idxColon >= 0 ? pinKey.slice(0, idxColon) : "";
  const arg = idxColon >= 0 ? pinKey.slice(idxColon + 1) : "";

  if (kind === "aidna") { setAiDirectorProfile(arg); return; }
  if (kind === "aiphase") { setAiManualPhase(arg); return; }
  if (kind === "look") { applyQuickLook(arg); return; }
  if (kind === "pair") { applyContrastPair(arg); return; }
  if (kind === "split") { applyBeamColorSplit(arg); return; }
  if (kind === "lcol") { applyLiveSingleColor(arg); return; }
  if (kind === "lopt") {
    if (arg === "spin") { applyLiveOpticOverride("spin"); return; }
    const [okind, oval] = arg.split(":");
    applyLiveOpticOverride(okind, Number(oval));
    return;
  }
  if (kind === "pos") { applyPosPalette({ preset: arg }, true); return; }
  if (kind === "fxpad") {
    const el = document.querySelector(`.live-fx-pad[data-fx="${arg}"]`);
    if (el) el.click();
    return;
  }
  if (kind === "cuebtn") {
    const found = findCueButtonAnywhere(arg);
    if (!found) { showToast("Tombol Cue ini sudah dihapus dari tab Cue.", "warn"); return; }
    toggleCueButton(arg);
    return;
  }
  if (kind === "selq") {
    const el = document.querySelector(`.sel-quick[data-q="${arg}"]`);
    if (el) el.click();
    return;
  }
  if (kind === "fxgrp") {
    const grp = (state.customGroups || []).find((g) => g.id === arg);
    if (!grp) { showToast("Grup lampu ini sudah dihapus.", "warn"); return; }
    const valid = grp.indices.filter((idx) => state.fx[idx]);
    if (!valid.length) return;
    sel = new Set(valid);
    renderedFaderMode = "";
    renderColorSwatches();
    syncSelectionUI();
    syncFadersAndRig();
    return;
  }
  if (kind === "profq") {
    const idxs = state.fx.map((f, i) => (getFixtureProfile(f).id === arg ? i : -1)).filter((i) => i >= 0);
    if (!idxs.length) { showToast("Tidak ada lampu dengan profil ini.", "warn"); return; }
    sel = new Set(idxs);
    renderedFaderMode = "";
    renderColorSwatches();
    syncSelectionUI();
    syncFadersAndRig();
    return;
  }
  if (kind === "fxtoggle") {
    const isOn = arg === "par"
      ? (parPatActive && !fxStopping.par)
      : (arg === "strobe" ? (strobePatActive && !fxStopping.strobe) : !!(patTargets && patTargets.length && !fxStopping.beam));
    if (isOn) requestFxStop(arg, false);
    else requestFxStart(arg, false);
    return;
  }
  if (kind === "fxoneshot") {
    requestFxStart(arg, true);
    return;
  }
  if (kind === "fxmirror") {
    const cfg = arg === "par" ? state.ppPar : (arg === "strobe" ? state.ppStrobe : state.pp);
    if (cfg) { cfg.mirror = !cfg.mirror; syncPatternUI(); persist(); }
    return;
  }
  if (kind === "pospal") {
    const pal = (state.palettes.pos || []).find((x) => x && x.id === arg) || (/^\d+$/.test(arg) ? state.palettes.pos[Number(arg)] : null);
    if (!pal) { showToast("Palette Posisi ini sudah dihapus.", "warn"); return; }
    applyPosPalette(pal);
    return;
  }
  if (kind === "colpal") {
    const pal = (state.palettes.col || []).find((x) => x && x.id === arg) || (/^\d+$/.test(arg) ? state.palettes.col[Number(arg)] : null);
    if (!pal) { showToast("Palette Warna ini sudah dihapus.", "warn"); return; }
    applyColPalette(pal);
    return;
  }
  if (kind === "swatch") {
    const el = document.querySelector(`.swatch[data-pin-key="swatch:${arg}"]`);
    if (el) el.click();
    return;
  }
  if (kind === "qfx") {
    const [k, vStr] = arg.split(":");
    const val = Number(vStr);
    pushUndo();
    sel.forEach((i) => {
      if (!state.fx[i]) return;
      if ((k === "prism" || k === "gobo") && state.fx[i].type !== "beam") return;
      state.fx[i][k] = val;
    });
    if (k === "strobe") triggerBeamFxRefresh(null, 140);
    syncFadersAndRig(); markDmxDirty(); persist();
    return;
  }
  if (kind === "patpreset") {
    const p = (state.patterns || []).find((x) => x && x.id === arg) || (/^\d+$/.test(arg) ? state.patterns[Number(arg)] : null);
    if (!p) { showToast("Preset Pola ini sudah dihapus.", "warn"); return; }
    if (typeof applySavedFxPreset === "function") {
      applySavedFxPreset(p, true);
    }
    return;
  }
  if (kind === "spdmul") {
    const v = Number(arg);
    if (Number.isFinite(v) && v > 0) {
      fxSpeedMul = v;
      if (typeof syncSpeedMulUI === "function") syncSpeedMulUI();
    }
    return;
  }
  if (kind === "cam") {
    if (typeof setCameraPreset === "function") setCameraPreset(arg);
    return;
  }
  if (kind === "id") {
    if (arg === "btnBeamFxRefresh") {
      triggerBeamFxRefresh(null, 0);
      showToast("⚡ Sinyal Refresh Color/Gobo/Prisma dikirim ke Beam!", "ok");
      return;
    }
    if (arg === "btnLivePrismQuick") { applyLiveOpticOverride("prism", 125); return; }
    if (arg === "btnLiveGoboCycle") {
      const curG = (liveOverride.optics && liveOverride.optics.gobo !== null) ? resolveBeamGoboIndex(liveOverride.optics.gobo) : -1;
      const nxt = GOBO_SLOTS[(curG + 1) % GOBO_SLOTS.length];
      applyLiveOpticOverride("gobo", nxt.dmx);
      return;
    }
    const el = document.getElementById(arg);
    if (el) el.click();
  }
}

function isCustomPinToggleable(pinKey) {
  if (!pinKey) return false;
  const idxColon = pinKey.indexOf(":");
  const kind = idxColon >= 0 ? pinKey.slice(0, idxColon) : "";
  const arg = idxColon >= 0 ? pinKey.slice(idxColon + 1) : "";
  if (["aidna", "aiphase", "look", "pair", "split", "lcol", "lopt", "cuebtn", "fxgrp", "profq", "fxtoggle", "fxoneshot", "fxmirror", "patpreset", "spdmul"].includes(kind)) return true;
  if (kind === "fxpad" && arg !== "stop") return true;
  if (kind === "id") {
    return ["btnLiveChaseQuick", "btnChaseToggle", "btnLiveMirrorQuick", "btnPatMirror", "btnLivePrismQuick",
      "btnLiveStrobeKill", "btnPatOneShot",
      "btnAutoBusk", "btnMicBeat", "btnAiDirToggle", "btnAiBypassMc", "btnAiHybridToggle", "btnPatToggle", "btnPlayAll",
      "btnCuePause", "btnMirrorPan", "btnBlackout", "btnFreeze", "btnMasterMib", "btnBpmSync", "btnAimMode", "btnSimMotor", "btnFaderHighlight", "btnFaderBlind", "btnFaderRel", "btnFaderXyFine"].includes(arg);
  }
  return false;
}

function isCustomPinActive(pinKey) {
  if (!pinKey) return false;
  const idxColon = pinKey.indexOf(":");
  const kind = idxColon >= 0 ? pinKey.slice(0, idxColon) : "";
  const arg = idxColon >= 0 ? pinKey.slice(idxColon + 1) : "";

  if (kind === "aidna") return state.aiDirector && state.aiDirector.profile === arg;
  if (kind === "aiphase") return arg === "auto" ? !aiDir.manualPhase : (aiDir.manualPhase === arg);
  if (kind === "look") return liveOverride.look === arg;
  if (kind === "pair") return !!(liveOverride.color && liveOverride.color.kind === "pair" && liveOverride.color.key === arg);
  if (kind === "split") return !!(liveOverride.color && liveOverride.color.kind === "split" && liveOverride.color.key === arg);
  if (kind === "lcol") return !!(liveOverride.color && liveOverride.color.kind === "grid" && liveOverride.color.key === arg);
  if (kind === "lopt") {
    const opt = liveOverride.optics || {};
    if (arg === "spin") return !!opt.spin;
    const [okind, oval] = arg.split(":");
    return opt[okind] !== null && opt[okind] !== undefined && Number(opt[okind]) === Number(oval);
  }
  if (kind === "cuebtn") return isCueBtnRunning(arg);
  if (kind === "fxpad") return arg !== "stop" && !!(patTargets && patTargets.length && state.pp.type === arg);
  if (kind === "fxgrp") {
    const grp = (state.customGroups || []).find((g) => g.id === arg);
    return !!(grp && grp.indices.length && grp.indices.every((idx) => sel.has(idx)) && sel.size === grp.indices.length);
  }
  if (kind === "profq") {
    const idxs = state.fx.map((f, i) => (getFixtureProfile(f).id === arg ? i : -1)).filter((i) => i >= 0);
    return !!(idxs.length && idxs.every((idx) => sel.has(idx)) && sel.size === idxs.length);
  }
  if (kind === "fxtoggle") {
    return arg === "par"
      ? !!(parPatActive && !fxStopping.par)
      : (arg === "strobe" ? !!(strobePatActive && !fxStopping.strobe) : !!(patTargets && patTargets.length && !fxStopping.beam));
  }
  if (kind === "fxoneshot") return !!fxOneShot[arg];
  if (kind === "fxmirror") {
    const cfg = arg === "par" ? state.ppPar : (arg === "strobe" ? state.ppStrobe : state.pp);
    return !!(cfg && cfg.mirror);
  }
  if (kind === "patpreset") {
    const p = (state.patterns || []).find((x) => x && x.id === arg) || (/^\d+$/.test(arg) ? (state.patterns || [])[Number(arg)] : null);
    return !!(p && typeof isSavedFxPresetActive === "function" && isSavedFxPresetActive(p.id));
  }
  if (kind === "spdmul") return Number(arg) === fxSpeedMul;
  if (kind === "id") {
    if (arg === "btnLiveChaseQuick" || arg === "btnChaseToggle") return !!(chaseRunning && !fxStopping.chase);
    if (arg === "btnLiveMirrorQuick") return !!state.pp.mirror;
    if (arg === "btnPatMirror") {
      const cfg = fxActiveTab === "par" ? state.ppPar : (fxActiveTab === "strobe" ? state.ppStrobe : state.pp);
      return !!(cfg && cfg.mirror);
    }
    if (arg === "btnPatOneShot") return !!fxOneShot[fxActiveTab || "beam"];
    if (arg === "btnLiveStrobeKill") return !!(liveOverride.optics && liveOverride.optics.strobe === 0);
    if (arg === "btnLivePrismQuick") return !!(liveOverride.optics && liveOverride.optics.prism !== null && Number(liveOverride.optics.prism) >= 10);
    if (arg === "btnBlackout") return !!blackout;
    if (arg === "btnFreeze") return !!fxFrozen;
    if (arg === "btnMasterMib") return !!(state.mibCfg && state.mibCfg.enabled);
    if (arg === "btnBpmSync") return !!state.bpmSync;
    if (arg === "btnAimMode") return !!aimMode;
    if (arg === "btnSimMotor") return !!state.simMotor;
    if (arg === "btnAutoBusk") return !!autoBusk.active;
    if (arg === "btnMicBeat") return !!micBeat.active;
    if (arg === "btnAiDirToggle") return !!aiDir.active;
    if (arg === "btnAiBypassMc") return !!(state.aiDirector && state.aiDirector.bypassMc);
    if (arg === "btnAiHybridToggle") return !!(state.aiDirector && state.aiDirector.hybridEnabled);
    if (arg === "btnPatToggle") return !!((patTargets && patTargets.length && !fxStopping.beam) || (parPatActive && !fxStopping.par) || (strobePatActive && !fxStopping.strobe));
    if (arg === "btnPlayAll") return cueSlots.some((s) => s && s.mode === "bank");
    if (arg === "btnCuePause") return cueSlots.some((s) => s && s.paused);
    if (arg === "btnMirrorPan") return !!state.mirrorPan;
    if (arg === "btnFaderHighlight") return !!faderHighlight;
    if (arg === "btnFaderBlind") return !!faderBlind;
    if (arg === "btnFaderRel") return !!faderRelMode;
    if (arg === "btnFaderXyFine") return !!faderXyFine;
  }
  return false;
}

function syncCustomBoardActiveStates() {
  if (activeTab !== "custom") return;
  $$("#customBoardGrid .custom-tile").forEach((tile) => {
    const on = isCustomPinActive(tile.dataset.pinKey);
    tile.classList.toggle("is-active", on);
    tile.setAttribute("aria-pressed", String(on));
  });
}

const CUSTOM_TILE_COLORS = [
  { key: "default", hex: "#312844", label: "Default" },
  { key: "amber",   hex: "#f59e0b", label: "Amber"   },
  { key: "cyan",    hex: "#38bdf8", label: "Cyan"    },
  { key: "emerald", hex: "#10b981", label: "Hijau"   },
  { key: "rose",    hex: "#f43f5e", label: "Merah"   },
  { key: "violet",  hex: "#a855f7", label: "Ungu"    },
  { key: "blue",    hex: "#3b82f6", label: "Biru"    },
  { key: "pink",    hex: "#ec4899", label: "Pink"    }
];
const CUSTOM_TILE_SIZES = [
  { key: "1x1", label: "Kecil 1×1" },
  { key: "2x1", label: "Sedang 2×1" },
  { key: "2x2", label: "Kotak 2×2" },
  { key: "1x2", label: "Tinggi 1×2" },
  { key: "4x1", label: "Lebar 4×1" },
  { key: "4x2", label: "Besar 4×2" }
];

function resolveCustomTileSize(item) {
  if (item && ["1x1", "2x1", "2x2", "1x2", "4x1", "4x2"].includes(item.size)) return item.size;
  return (item && item.span2) ? "4x1" : "2x1";
}

function isCustomDividerItem(item) {
  return !!(item && typeof item.pinKey === "string" && (item.pinKey === "divider" || item.pinKey.startsWith("divider:")));
}

function syncCustomBarFoldUI() {
  const folded = !!(state && state.customBarFolded);
  const body = $("#customHeaderBody");
  if (body) body.classList.toggle("hidden", folded);
  const btn = $("#btnCustomBarFold");
  if (btn) {
    btn.setAttribute("aria-expanded", String(!folded));
    btn.textContent = folded ? "↓" : "↑";
  }
}

function renderCustomBoard() {
  if (liveLocked && kbdRuntime.learnTarget) cancelKbdLearn();
  syncCustomBarFoldUI();
  syncCustomKbdStatusUI();

  const pg = getActiveCustomPage();
  const selEl = $("#customPageSelect");
  if (selEl) {
    selEl.innerHTML = "";
    state.customPages.forEach((p) => {
      const btnCnt = (p.items || []).filter((x) => !isCustomDividerItem(x)).length;
      selEl.add(new Option(`${p.name} (${btnCnt})`, p.id));
    });
    selEl.value = pg.id;
  }

  const isEdit = customEditMode && !liveLocked;
  if ($("#btnCustomEditMode")) {
    $("#btnCustomEditMode").setAttribute("aria-pressed", String(isEdit));
    $("#btnCustomEditMode").textContent = isEdit ? "✓ Selesai Atur" : "✎ Atur Susunan";
  }
  $$(".custom-edit-ctrl").forEach((el) => el.classList.toggle("hidden", liveLocked));

  const emptyEl = $("#customEmptyHint");
  const grid = $("#customBoardGrid");
  if (!grid) return;
  grid.innerHTML = "";
  grid.classList.toggle("is-edit-mode", isEdit);
  if (emptyEl) emptyEl.classList.toggle("hidden", pg.items.length > 0);

  const gridFrag = document.createDocumentFragment();
  let curSubGrid = null;
  const ensureSubGrid = () => {
    if (!curSubGrid) {
      curSubGrid = document.createElement("div");
      curSubGrid.className = "custom-board-subgrid";
      gridFrag.appendChild(curSubGrid);
    }
    return curSubGrid;
  };

  pg.items.forEach((item, idx) => {
    const colKey = item.color || "default";
    const tintCls = colKey !== "default" ? (" tint-" + colKey) : "";

    if (isCustomDividerItem(item)) {
      if (!isEdit) {
        curSubGrid = null;
        const divEl = document.createElement("div");
        divEl.className = "custom-divider" + (colKey !== "default" ? (" div-tint-" + colKey) : "");
        divEl.dataset.itemId = item.id;
        const lineL = document.createElement("span");
        lineL.className = "custom-divider-line";
        const lblTxt = (item.label || "").trim();
        if (lblTxt) {
          const lblEl = document.createElement("span");
          lblEl.className = "custom-divider-lbl";
          lblEl.textContent = lblTxt;
          const lineR = document.createElement("span");
          lineR.className = "custom-divider-line";
          divEl.append(lineL, lblEl, lineR);
        } else {
          divEl.append(lineL);
        }
        gridFrag.appendChild(divEl);
        return;
      }

      const card = document.createElement("div");
      card.className = `custom-edit-card is-divider-card p-2 rounded-xl border t-panel-2 space-y-1.5${tintCls}`;

      const top = document.createElement("div");
      top.className = "flex items-center gap-1.5";
      const badge = document.createElement("span");
      badge.className = "text-[10px] font-bold t-mute shrink-0";
      badge.textContent = "── Pemisah";

      const nm = document.createElement("input");
      nm.type = "text"; nm.maxLength = 34; nm.value = item.label || "";
      nm.placeholder = "Nama kelompok (kosong = garis polos)";
      nm.className = "inp inp-sm flex-1 min-w-0 font-semibold";
      nm.onchange = (e) => { pushUndo(); item.label = e.target.value.trim().slice(0, 34); item.customLabel = true; persist(); };

      const bUp = document.createElement("button");
      bUp.className = "btn btn-xs no-pin"; bUp.textContent = "↑"; bUp.disabled = idx === 0;
      bUp.onclick = () => { pushUndo(); const tmp = pg.items[idx - 1]; pg.items[idx - 1] = pg.items[idx]; pg.items[idx] = tmp; persist(); renderCustomBoard(); };
      const bDn = document.createElement("button");
      bDn.className = "btn btn-xs no-pin"; bDn.textContent = "↓"; bDn.disabled = idx === pg.items.length - 1;
      bDn.onclick = () => { pushUndo(); const tmp = pg.items[idx + 1]; pg.items[idx + 1] = pg.items[idx]; pg.items[idx] = tmp; persist(); renderCustomBoard(); };
      const bDel = document.createElement("button");
      bDel.className = "btn btn-xs btn-danger no-pin";
      bDel.textContent = "×";
      bDel.title = "Hapus garis pemisah";
      bDel.onclick = () => { pushUndo(); pg.items.splice(idx, 1); persist(); renderCustomBoard(); };

      top.append(badge, nm, bUp, bDn, bDel);

      const colRow = document.createElement("div");
      colRow.className = "flex flex-wrap items-center gap-1.5";
      const colLbl = document.createElement("span");
      colLbl.className = "text-[10.5px] t-mute mr-0.5";
      colLbl.textContent = "Warna:";
      colRow.appendChild(colLbl);
      CUSTOM_TILE_COLORS.forEach((cObj) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "custom-color-dot no-pin" + (colKey === cObj.key ? " is-picked" : "");
        dot.style.backgroundColor = cObj.hex;
        dot.title = cObj.label;
        dot.setAttribute("aria-label", "Warna " + cObj.label);
        dot.onclick = () => {
          item.color = cObj.key;
          persist();
          renderCustomBoard();
        };
        colRow.appendChild(dot);
      });

      card.append(top, colRow);
      gridFrag.appendChild(card);
      return;
    }

    const active = isCustomPinActive(item.pinKey);
    const szKey = resolveCustomTileSize(item);

    // Sinkronkan nama otomatis jika item adalah Tombol Cue yang baru diganti namanya
    let displayLabel = item.label;
    if (item.pinKey.startsWith("cuebtn:") && !item.customLabel) {
      const f = findCueButtonAnywhere(item.pinKey.slice(7));
      if (f && f.btn) displayLabel = f.btn.name;
    }

    if (!isEdit) {
      const tile = document.createElement("button");
      tile.type = "button";
      const isToggle = isCustomPinToggleable(item.pinKey);
      let isHeldNow = false;
      kbdRuntime.activeHeldCodes.forEach((v) => { if (v && v.itemId === item.id) isHeldNow = true; });
      tile.className = `custom-tile sz-${szKey}${isToggle ? " is-toggle-tile" : ""}${tintCls}${active ? " is-active" : ""}${isHeldNow ? " is-key-held" : ""}`;
      tile.dataset.pinKey = item.pinKey;
      tile.dataset.itemId = item.id;
      tile.setAttribute("aria-pressed", String(active));

      if (isToggle) {
        const led = document.createElement("span");
        led.className = "led-dot";
        led.setAttribute("aria-hidden", "true");
        tile.appendChild(led);
      }
      const t1 = document.createElement("span");
      t1.className = (szKey === "1x1" || szKey === "1x2")
        ? "text-[11px] font-bold leading-tight line-clamp-2 break-words w-full"
        : (szKey === "2x2" || szKey === "4x2"
            ? "text-sm font-bold leading-tight line-clamp-2 break-words w-full"
            : "text-xs font-bold leading-tight truncate w-full");
      t1.textContent = displayLabel;
      tile.appendChild(t1);

      if (item.sub && szKey !== "1x1") {
        const t2 = document.createElement("span");
        t2.className = "text-[10px] t-mute font-normal truncate w-full";
        t2.textContent = item.sub;
        tile.appendChild(t2);
      }

      if (item.hotkeyLabel) {
        const hk = document.createElement("span");
        hk.className = "custom-hk-badge";
        hk.textContent = `[${item.hotkeyLabel}]`;
        tile.appendChild(hk);
      }

      const cueFlashFound = item.pinKey.startsWith("cuebtn:") ? findCueButtonAnywhere(item.pinKey.slice(7)) : null;
      if (item.pinKey.startsWith("impact:")) {
        tile.classList.add("is-impact-tile");
        bindLiveImpactButtonEvents(tile, item.pinKey.slice(7));
      } else if (item.pinKey.startsWith("flash:")) {
        tile.classList.add("is-impact-tile");
        bindFlashButtonEvents(tile, item.pinKey.slice(6));
      } else if (cueFlashFound && cueFlashFound.btn && cueFlashFound.btn.pressMode === "flash") {
        bindCueFlashButtonEvents(tile, cueFlashFound.btn.id);
      } else {
        tile.onclick = () => {
          executeCustomPin(item.pinKey);
          syncCustomBoardActiveStates();
        };
      }
      ensureSubGrid().appendChild(tile);
    } else {
      const card = document.createElement("div");
      card.className = `custom-edit-card p-2.5 rounded-xl border t-panel-2 space-y-2${tintCls}`;

      const top = document.createElement("div");
      top.className = "flex items-center gap-1.5";
      const nm = document.createElement("input");
      nm.type = "text"; nm.maxLength = 34; nm.value = displayLabel;
      nm.className = "inp inp-sm flex-1 min-w-0 font-semibold";
      nm.onchange = (e) => { pushUndo(); item.label = e.target.value.trim().slice(0, 34) || item.label; item.customLabel = true; persist(); };

      const bUp = document.createElement("button");
      bUp.className = "btn btn-xs no-pin"; bUp.textContent = "↑"; bUp.disabled = idx === 0;
      bUp.onclick = () => { pushUndo(); const tmp = pg.items[idx - 1]; pg.items[idx - 1] = pg.items[idx]; pg.items[idx] = tmp; persist(); renderCustomBoard(); };
      const bDn = document.createElement("button");
      bDn.className = "btn btn-xs no-pin"; bDn.textContent = "↓"; bDn.disabled = idx === pg.items.length - 1;
      bDn.onclick = () => { pushUndo(); const tmp = pg.items[idx + 1]; pg.items[idx + 1] = pg.items[idx]; pg.items[idx] = tmp; persist(); renderCustomBoard(); };
      const bDel = document.createElement("button");
      bDel.className = "btn btn-xs btn-danger no-pin";
      bDel.textContent = "×";
      bDel.title = "Hapus tombol dari Custom";
      bDel.onclick = () => { pushUndo(); pg.items.splice(idx, 1); persist(); renderCustomBoard(); };

      top.append(nm, bUp, bDn, bDel);

      // Baris Pilih Warna Langsung (8 Bulatan Warna)
      const colRow = document.createElement("div");
      colRow.className = "flex flex-wrap items-center gap-1.5";
      const colLbl = document.createElement("span");
      colLbl.className = "text-[10.5px] t-mute mr-0.5";
      colLbl.textContent = "Warna:";
      colRow.appendChild(colLbl);
      CUSTOM_TILE_COLORS.forEach((cObj) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "custom-color-dot no-pin" + (colKey === cObj.key ? " is-picked" : "");
        dot.style.backgroundColor = cObj.hex;
        dot.title = cObj.label;
        dot.setAttribute("aria-label", "Warna " + cObj.label);
        dot.onclick = () => {
          item.color = cObj.key;
          persist();
          renderCustomBoard();
        };
        colRow.appendChild(dot);
      });

      // Baris Pilih Ukuran & Bentuk (6 Pilihan di Grid 4 Kolom)
      const szRow = document.createElement("div");
      szRow.className = "flex flex-wrap items-center gap-1";
      const szLbl = document.createElement("span");
      szLbl.className = "text-[10.5px] t-mute mr-0.5";
      szLbl.textContent = "Ukuran:";
      szRow.appendChild(szLbl);
      CUSTOM_TILE_SIZES.forEach((sObj) => {
        const sb = document.createElement("button");
        sb.type = "button";
        sb.className = "btn btn-xs no-pin" + (szKey === sObj.key ? " btn-cyan" : "");
        sb.textContent = sObj.label;
        sb.onclick = () => {
          item.size = sObj.key;
          item.span2 = (sObj.key === "4x1" || sObj.key === "4x2");
          persist();
          renderCustomBoard();
        };
        szRow.appendChild(sb);
      });

      // Baris Mapping Tuts Keyboard Fisik per Tombol Custom
      const hkRow = document.createElement("div");
      hkRow.className = "flex flex-wrap items-center gap-1.5 pt-1 border-t t-line";
      const hkLbl = document.createElement("span");
      hkLbl.className = "text-[10.5px] t-mute mr-0.5";
      hkLbl.textContent = "Keyboard:";
      const isLearningThis = !!(kbdRuntime.learnTarget && kbdRuntime.learnTarget.kind === "item" && kbdRuntime.learnTarget.itemId === item.id);
      const bSetHk = document.createElement("button");
      bSetHk.type = "button";
      bSetHk.className = "btn btn-xs no-pin" + (isLearningThis ? " btn-acc font-bold" : (item.hotkeyCode ? " btn-cyan font-semibold" : ""));
      bSetHk.textContent = isLearningThis
        ? "⌨ Tekan tuts..."
        : (item.hotkeyLabel ? `⌨ [${item.hotkeyLabel}]` : "⌨ Set Tuts");
      bSetHk.disabled = !isPhysicalKeyboardConnected();
      bSetHk.title = isPhysicalKeyboardConnected()
        ? "Rekam 1 tuts keyboard fisik untuk tombol ini"
        : "Hubungkan keyboard Bluetooth / USB OTG dulu untuk mapping tuts";
      bSetHk.onclick = () => startKbdLearn({ kind: "item", itemId: item.id });
      hkRow.append(hkLbl, bSetHk);

      if (item.hotkeyCode) {
        const bClrHk = document.createElement("button");
        bClrHk.type = "button";
        bClrHk.className = "btn btn-xs btn-danger no-pin";
        bClrHk.textContent = "×";
        bClrHk.title = "Hapus mapping keyboard tombol ini";
        bClrHk.onclick = () => {
          pushUndo();
          item.hotkeyCode = "";
          item.hotkeyLabel = "";
          if (kbdRuntime.learnTarget && kbdRuntime.learnTarget.kind === "item" && kbdRuntime.learnTarget.itemId === item.id) {
            kbdRuntime.learnTarget = null;
          }
          persist();
          renderCustomBoard();
          if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
        };
        hkRow.appendChild(bClrHk);
      }

      card.append(top, colRow, szRow, hkRow);
      gridFrag.appendChild(card);
    }
  });
  grid.appendChild(gridFrag);
}

/* ============================================================================
   13C. KEYBOARD CUSTOM ENGINE, WAKE KEY, STATUS PILL & TESTER VISUAL (LAZY-MOUNT)
   ============================================================================ */
const kbdRuntime = {
  nativeSupported: false,
  nativeConnected: false,
  browserFallbackConnected: false,
  deviceName: "",
  lastKeyActivityMs: 0,
  learnTarget: null,
  activeHeldCodes: new Map(),
  testerMounted: false,
  testerSafeBypass: true,
  testerLastKey: "-",
  testerLastCode: "-",
  testerPressed: new Set(),
  testerTested: new Set()
};
let kbdBridgeInited = false;
let kbdWakeFlashTimer = null;

function ensureCustomKbdState() {
  if (!state.customKbd || typeof state.customKbd !== "object") {
    state.customKbd = { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 };
  }
  return state.customKbd;
}

function normalizeKbdCode(e) {
  if (!e) return "";
  if (typeof e.code === "string" && e.code && e.code !== "Unidentified") return e.code;
  const k = typeof e.key === "string" ? e.key : "";
  if (k === " ") return "Space";
  if (/^[a-zA-Z]$/.test(k)) return "Key" + k.toUpperCase();
  if (/^[0-9]$/.test(k)) return "Digit" + k;
  if (/^F([1-9]|1[0-2])$/i.test(k)) return k.toUpperCase();
  const keyMap = {
    Escape: "Escape", Enter: "Enter", Backspace: "Backspace", Tab: "Tab", Delete: "Delete",
    Insert: "Insert", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
    ArrowUp: "ArrowUp", ArrowDown: "ArrowDown", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight",
    Shift: "ShiftLeft", Control: "ControlLeft", Alt: "AltLeft", CapsLock: "CapsLock"
  };
  if (keyMap[k]) return keyMap[k];
  if (e.keyCode) return "KeyCode_" + e.keyCode;
  return "";
}

function formatKbdShortLabel(code, rawKey = "") {
  const c = String(code || "");
  if (!c) return String(rawKey || "?").toUpperCase().slice(0, 6);
  if (/^Digit[0-9]$/.test(c)) return c.slice(5);
  if (/^Numpad[0-9]$/.test(c)) return "N" + c.slice(6);
  if (/^Key[A-Z]$/.test(c)) return c.slice(3);
  if (/^F([1-9]|1[0-2])$/.test(c)) return c;
  const map = {
    Space: "SPACE", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
    Escape: "ESC", Backspace: "BKSP", Delete: "DEL", Enter: "ENT", Tab: "TAB",
    CapsLock: "CAPS", Insert: "INS", Home: "HOME", End: "END", PageUp: "PGUP", PageDown: "PGDN",
    ShiftLeft: "SHFT", ShiftRight: "RSHF", ControlLeft: "CTRL", ControlRight: "RCTL",
    AltLeft: "ALT", AltRight: "RALT", Backquote: "`", Minus: "-", Equal: "=",
    BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'",
    Comma: ",", Period: ".", Slash: "/",
    NumpadEnter: "NENT", NumpadAdd: "N+", NumpadSubtract: "N-",
    NumpadMultiply: "N*", NumpadDivide: "N/", NumpadDecimal: "N.",
    NumLock: "NUM", PrintScreen: "PRTS", ScrollLock: "SCRL", Pause: "PAUS"
  };
  if (map[c]) return map[c];
  const fallback = String(rawKey || c).replace(/\s+/g, "").toUpperCase();
  return (fallback || c).slice(0, 6);
}

function isPhysicalKeyboardConnected() {
  return kbdRuntime.nativeSupported ? !!kbdRuntime.nativeConnected : !!kbdRuntime.browserFallbackConnected;
}

function updateKeyboardTesterConnStatus() {
  const el = $("#indKbdConnStatus");
  if (!el) return;
  const conn = isPhysicalKeyboardConnected();
  if (!conn) {
    el.textContent = "🔴 Putus / Belum Konek";
    el.className = "kbd-status-pill is-bad";
  } else {
    const nm = (kbdRuntime.deviceName || (kbdRuntime.nativeSupported ? "Keyboard Fisik" : "Keyboard Browser")).slice(0, 22);
    el.textContent = `🟢 Terhubung · ${nm}`;
    el.className = "kbd-status-pill is-ok";
  }
}

function applyNativeKeyboardState(st) {
  const wasConnected = isPhysicalKeyboardConnected();
  kbdRuntime.nativeSupported = true;
  const nowConnected = !!(st && st.connected);
  kbdRuntime.nativeConnected = nowConnected;
  kbdRuntime.deviceName = (st && typeof st.name === "string") ? st.name.trim() : "";

  if (wasConnected && !nowConnected) {
    releaseAllHeldKeyboardPins();
    cancelKbdLearn();
    pushSystemLog("Keyboard fisik terputus / masuk deep-sleep.", "err", "KBD-DISCONNECT");
    syncCustomKbdStatusUI();
    if (customEditMode) renderCustomBoard();
    if (kbdRuntime.testerMounted) updateKeyboardTesterConnStatus();
  } else if (!wasConnected && nowConnected) {
    kbdRuntime.lastKeyActivityMs = performance.now();
    syncCustomKbdStatusUI();
    if (customEditMode) renderCustomBoard();
    if (kbdRuntime.testerMounted) updateKeyboardTesterConnStatus();
  } else {
    syncCustomKbdStatusUI();
    if (kbdRuntime.testerMounted) updateKeyboardTesterConnStatus();
  }
}

async function refreshCustomKeyboardStatus() {
  const plugin = typeof getNativeArtNetPlugin === "function" ? getNativeArtNetPlugin() : null;
  if (!plugin || typeof plugin.getKeyboardStatus !== "function") {
    syncCustomKbdStatusUI();
    return;
  }
  try {
    const res = await plugin.getKeyboardStatus();
    if (res && res.native) applyNativeKeyboardState(res);
  } catch (e) {}
}

function initCustomKeyboardBridge() {
  if (kbdBridgeInited) return;
  kbdBridgeInited = true;
  const plugin = typeof getNativeArtNetPlugin === "function" ? getNativeArtNetPlugin() : null;
  if (plugin && typeof plugin.getKeyboardStatus === "function") {
    refreshCustomKeyboardStatus();
    if (typeof plugin.addListener === "function") {
      try {
        plugin.addListener("keyboardStateChanged", (st) => applyNativeKeyboardState(st));
      } catch (e) {}
    }
  }
  syncCustomKbdStatusUI();
}

function isCustomKbdIdleNow() {
  const cfg = ensureCustomKbdState();
  if (!isPhysicalKeyboardConnected() || !cfg.enabled) return false;
  if (kbdRuntime.lastKeyActivityMs <= 0) return false;
  const idleSec = (performance.now() - kbdRuntime.lastKeyActivityMs) / 1000;
  return idleSec >= (Number(cfg.idleWarnSec) || 180);
}

function syncCustomKbdStatusUI() {
  const cfg = ensureCustomKbdState();
  const connected = isPhysicalKeyboardConnected();

  const btnEn = $("#btnCustomKbdEnable");
  if (btnEn) {
    btnEn.textContent = cfg.enabled ? "⌨ Kbd: ON" : "⌨ Kbd: OFF";
    btnEn.setAttribute("aria-pressed", String(!!cfg.enabled));
  }

  const pill = $("#customKbdStatusPill");
  if (pill) {
    const hasFlash = pill.classList.contains("is-wake-flash");
    let cls = "is-bad";
    let txt = "🔴 Putus / Belum Konek";
    if (!connected) {
      cls = "is-bad";
      txt = "🔴 Putus / Belum Konek";
    } else if (!cfg.enabled) {
      cls = "is-off";
      txt = "⚪ Kbd OFF";
    } else if (isCustomKbdIdleNow()) {
      const mins = Math.max(1, Math.floor((performance.now() - kbdRuntime.lastKeyActivityMs) / 60000));
      cls = "is-warn";
      txt = `🟡 Idle ${mins}m · Tekan Wake`;
    } else {
      const nm = (kbdRuntime.deviceName || (kbdRuntime.nativeSupported ? "Keyboard" : "Browser Kbd")).slice(0, 18);
      cls = "is-ok";
      txt = `🟢 Siap · ${nm}`;
    }
    pill.textContent = txt;
    pill.className = "kbd-status-pill " + cls + (hasFlash ? " is-wake-flash" : "");
  }

  const btnWake = $("#btnCustomWakeKey");
  if (btnWake) {
    btnWake.disabled = !connected || !!liveLocked;
    const learningWake = !!(kbdRuntime.learnTarget && kbdRuntime.learnTarget.kind === "wake");
    btnWake.textContent = learningWake
      ? "⚡ Tekan tuts..."
      : (cfg.wakeKeyLabel ? `⚡ Wake: [${cfg.wakeKeyLabel}]` : "⚡ Wake Key");
    btnWake.setAttribute("aria-pressed", String(learningWake));
    btnWake.classList.toggle("btn-acc", learningWake);
    btnWake.classList.toggle("btn-cyan", !learningWake && !!cfg.wakeKeyCode);
  }

  const btnWakeClr = $("#btnCustomWakeKeyClear");
  if (btnWakeClr) {
    btnWakeClr.classList.toggle("hidden", !cfg.wakeKeyCode || !!liveLocked);
  }

  const banner = $("#customKbdLearnBanner");
  const bannerTxt = $("#customKbdLearnTxt");
  if (banner) {
    const activeLearn = !!kbdRuntime.learnTarget;
    banner.classList.toggle("hidden", !activeLearn);
    if (activeLearn && bannerTxt) {
      if (kbdRuntime.learnTarget.kind === "wake") {
        bannerTxt.textContent = "⚡ Tekan 1 tuts di keyboard fisik untuk dijadikan Wake Key... (Esc untuk batal)";
      } else {
        const pg = getActiveCustomPage();
        const it = (pg.items || []).find((x) => x.id === kbdRuntime.learnTarget.itemId);
        const lbl = it ? it.label : "Tombol Custom";
        bannerTxt.textContent = `⌨ Tekan 1 tuts keyboard untuk "${lbl}"... (Esc untuk batal)`;
      }
    }
  }
}

function startKbdLearn(targetObj) {
  if (liveLocked) {
    showToast("🔒 Live Lock aktif — tidak bisa mengubah mapping keyboard.", "warn");
    return;
  }
  if (!isPhysicalKeyboardConnected()) {
    showToast("Hubungkan keyboard fisik (Bluetooth / USB OTG) terlebih dahulu.", "warn");
    return;
  }
  kbdRuntime.learnTarget = targetObj;
  syncCustomKbdStatusUI();
  if (customEditMode) renderCustomBoard();
}

function cancelKbdLearn() {
  if (!kbdRuntime.learnTarget) return;
  kbdRuntime.learnTarget = null;
  syncCustomKbdStatusUI();
  if (customEditMode) renderCustomBoard();
}

function handleKbdLearnKey(code, shortLabel) {
  if (!kbdRuntime.learnTarget || !code) return;
  if (code === "Escape") {
    cancelKbdLearn();
    showToast("Mode rekam tuts dibatalkan.", "info");
    return;
  }
  if (["MetaLeft", "MetaRight", "OSLeft", "OSRight"].includes(code)) return;

  const cfg = ensureCustomKbdState();
  const tgt = kbdRuntime.learnTarget;

  if (tgt.kind === "wake") {
    let conflict = null;
    (state.customPages || []).forEach((pg) => {
      (pg.items || []).forEach((it) => {
        if (!conflict && it.hotkeyCode === code) conflict = { page: pg.name, label: it.label };
      });
    });
    if (conflict) {
      showToast(`⚠ Tuts [${shortLabel}] bentrok dengan "${conflict.label}" di ${conflict.page}. Pilih tuts lain.`, "warn");
      return;
    }
    pushUndo();
    cfg.wakeKeyCode = code;
    cfg.wakeKeyLabel = shortLabel;
    kbdRuntime.learnTarget = null;
    kbdRuntime.lastKeyActivityMs = performance.now();
    persist();
    syncCustomKbdStatusUI();
    if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
    showToast(`⚡ Wake Key disimpan ke [${shortLabel}].`, "ok");
    return;
  }

  if (tgt.kind === "item") {
    if (cfg.wakeKeyCode && code === cfg.wakeKeyCode) {
      showToast(`⚠ Tuts [${shortLabel}] sudah dipakai sebagai Wake Key. Pilih tuts lain.`, "warn");
      return;
    }
    const pg = getActiveCustomPage();
    const item = (pg.items || []).find((it) => it.id === tgt.itemId);
    if (!item) {
      cancelKbdLearn();
      return;
    }
    pushUndo();
    (pg.items || []).forEach((other) => {
      if (other.id !== item.id && other.hotkeyCode === code) {
        other.hotkeyCode = "";
        other.hotkeyLabel = "";
      }
    });
    item.hotkeyCode = code;
    item.hotkeyLabel = shortLabel;
    kbdRuntime.learnTarget = null;
    kbdRuntime.lastKeyActivityMs = performance.now();
    persist();
    renderCustomBoard();
    syncCustomKbdStatusUI();
    if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
    showToast(`⌨ Tuts [${shortLabel}] dipasang ke "${item.label}".`, "ok");
  }
}

function triggerCustomWakeKeyFeedback() {
  kbdRuntime.lastKeyActivityMs = performance.now();
  syncCustomKbdStatusUI();
  const pill = $("#customKbdStatusPill");
  if (pill) {
    pill.classList.remove("is-wake-flash");
    void pill.offsetWidth;
    pill.classList.add("is-wake-flash");
    clearTimeout(kbdWakeFlashTimer);
    kbdWakeFlashTimer = setTimeout(() => {
      if ($("#customKbdStatusPill")) $("#customKbdStatusPill").classList.remove("is-wake-flash");
    }, 500);
  }
}

function findCustomItemByHotkey(code) {
  if (!code) return null;
  const pg = getActiveCustomPage();
  return (pg.items || []).find((it) => it && !isCustomDividerItem(it) && it.hotkeyCode === code) || null;
}

function setCustomTileHeldVisual(itemId, held) {
  if (!itemId) return;
  const tile = document.querySelector(`#customBoardGrid .custom-tile[data-item-id="${itemId}"]`);
  if (tile) tile.classList.toggle("is-key-held", !!held);
}

function executeCustomPinKeyDown(code) {
  const item = findCustomItemByHotkey(code);
  if (!item) return false;

  if (item.pinKey.startsWith("impact:")) {
    const impactKey = item.pinKey.slice(7);
    const now = activeNowMs || performance.now();
    liveImpact[impactKey] = true;
    liveImpactStartMs[impactKey] = now;
    liveImpactHoldUntilMs[impactKey] = now + 140;
    if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
    kbdRuntime.activeHeldCodes.set(code, { kind: "impact", impactKey, itemId: item.id });
    setCustomTileHeldVisual(item.id, true);
    return true;
  }

  if (item.pinKey.startsWith("flash:")) {
    const flashKey = item.pinKey.slice(6);
    const now = activeNowMs || performance.now();
    flashState[flashKey] = true;
    flashHoldUntilMs[flashKey] = now + 140;
    if (typeof syncFlashBadge === "function") syncFlashBadge();
    kbdRuntime.activeHeldCodes.set(code, { kind: "flash", flashKey, itemId: item.id });
    setCustomTileHeldVisual(item.id, true);
    return true;
  }

  const cueFlashFound = item.pinKey.startsWith("cuebtn:") ? findCueButtonAnywhere(item.pinKey.slice(7)) : null;
  if (cueFlashFound && cueFlashFound.btn && cueFlashFound.btn.pressMode === "flash") {
    startCueButton(cueFlashFound.btn.id, "button", 0, 0, null, true);
    kbdRuntime.activeHeldCodes.set(code, { kind: "cueflash", cueId: cueFlashFound.btn.id, itemId: item.id });
    setCustomTileHeldVisual(item.id, true);
    syncCustomBoardActiveStates();
    return true;
  }

  executeCustomPin(item.pinKey);
  syncCustomBoardActiveStates();
  kbdRuntime.activeHeldCodes.set(code, { kind: "normal", itemId: item.id });
  setCustomTileHeldVisual(item.id, true);
  return true;
}

function executeCustomPinKeyUp(code) {
  if (!code || !kbdRuntime.activeHeldCodes.has(code)) return;
  const entry = kbdRuntime.activeHeldCodes.get(code);
  kbdRuntime.activeHeldCodes.delete(code);
  setCustomTileHeldVisual(entry.itemId, false);

  if (entry.kind === "impact") {
    liveImpact[entry.impactKey] = false;
    if (entry.impactKey === "buildup" || entry.impactKey === "drophit") {
      const remHold = Math.max(0, (liveImpactHoldUntilMs[entry.impactKey] || 0) - (activeNowMs || performance.now()));
      triggerBeamFxRefresh(null, Math.ceil(remHold) + 150);
    }
    setTimeout(() => { if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge(); }, 150);
  } else if (entry.kind === "flash") {
    flashState[entry.flashKey] = false;
    if (typeof syncFlashBadge === "function") syncFlashBadge();
    if (entry.flashKey === "strobe" || entry.flashKey === "blinder") {
      const remHold = Math.max(0, (flashHoldUntilMs[entry.flashKey] || 0) - (activeNowMs || performance.now()));
      triggerBeamFxRefresh(null, Math.ceil(remHold) + 150);
    }
    setTimeout(() => { if (typeof syncFlashBadge === "function") syncFlashBadge(); }, 150);
  } else if (entry.kind === "cueflash") {
    stopCueSlotByBtnId(entry.cueId, false, true);
    syncCustomBoardActiveStates();
  }
}

function releaseAllHeldKeyboardPins() {
  Array.from(kbdRuntime.activeHeldCodes.keys()).forEach((code) => executeCustomPinKeyUp(code));
  $$("#customBoardGrid .custom-tile.is-key-held").forEach((el) => el.classList.remove("is-key-held"));
}

const KBD_TESTER_LAYOUT = [
  // Blok 1: Main QWERTY + Esc & F1-F12
  [
    [{ c: "Escape", l: "ESC", w: "w-u1" }, { g: true, w: "w-u1" }, { c: "F1", l: "F1", w: "w-u1" }, { c: "F2", l: "F2", w: "w-u1" }, { c: "F3", l: "F3", w: "w-u1" }, { c: "F4", l: "F4", w: "w-u1" }, { g: true, w: "w-u1" }, { c: "F5", l: "F5", w: "w-u1" }, { c: "F6", l: "F6", w: "w-u1" }, { c: "F7", l: "F7", w: "w-u1" }, { c: "F8", l: "F8", w: "w-u1" }, { g: true, w: "w-u1" }, { c: "F9", l: "F9", w: "w-u1" }, { c: "F10", l: "F10", w: "w-u1" }, { c: "F11", l: "F11", w: "w-u1" }, { c: "F12", l: "F12", w: "w-u1" }],
    [{ c: "Backquote", l: "`", w: "w-u1" }, { c: "Digit1", l: "1", w: "w-u1" }, { c: "Digit2", l: "2", w: "w-u1" }, { c: "Digit3", l: "3", w: "w-u1" }, { c: "Digit4", l: "4", w: "w-u1" }, { c: "Digit5", l: "5", w: "w-u1" }, { c: "Digit6", l: "6", w: "w-u1" }, { c: "Digit7", l: "7", w: "w-u1" }, { c: "Digit8", l: "8", w: "w-u1" }, { c: "Digit9", l: "9", w: "w-u1" }, { c: "Digit0", l: "0", w: "w-u1" }, { c: "Minus", l: "-", w: "w-u1" }, { c: "Equal", l: "=", w: "w-u1" }, { c: "Backspace", l: "BKSP", w: "w-u2" }],
    [{ c: "Tab", l: "TAB", w: "w-u15" }, { c: "KeyQ", l: "Q", w: "w-u1" }, { c: "KeyW", l: "W", w: "w-u1" }, { c: "KeyE", l: "E", w: "w-u1" }, { c: "KeyR", l: "R", w: "w-u1" }, { c: "KeyT", l: "T", w: "w-u1" }, { c: "KeyY", l: "Y", w: "w-u1" }, { c: "KeyU", l: "U", w: "w-u1" }, { c: "KeyI", l: "I", w: "w-u1" }, { c: "KeyO", l: "O", w: "w-u1" }, { c: "KeyP", l: "P", w: "w-u1" }, { c: "BracketLeft", l: "[", w: "w-u1" }, { c: "BracketRight", l: "]", w: "w-u1" }, { c: "Backslash", l: "\\", w: "w-u15" }],
    [{ c: "CapsLock", l: "CAPS", w: "w-u175" }, { c: "KeyA", l: "A", w: "w-u1" }, { c: "KeyS", l: "S", w: "w-u1" }, { c: "KeyD", l: "D", w: "w-u1" }, { c: "KeyF", l: "F", w: "w-u1" }, { c: "KeyG", l: "G", w: "w-u1" }, { c: "KeyH", l: "H", w: "w-u1" }, { c: "KeyJ", l: "J", w: "w-u1" }, { c: "KeyK", l: "K", w: "w-u1" }, { c: "KeyL", l: "L", w: "w-u1" }, { c: "Semicolon", l: ";", w: "w-u1" }, { c: "Quote", l: "'", w: "w-u1" }, { c: "Enter", l: "ENTER", w: "w-u225" }],
    [{ c: "ShiftLeft", l: "SHIFT", w: "w-u225" }, { c: "KeyZ", l: "Z", w: "w-u1" }, { c: "KeyX", l: "X", w: "w-u1" }, { c: "KeyC", l: "C", w: "w-u1" }, { c: "KeyV", l: "V", w: "w-u1" }, { c: "KeyB", l: "B", w: "w-u1" }, { c: "KeyN", l: "N", w: "w-u1" }, { c: "KeyM", l: "M", w: "w-u1" }, { c: "Comma", l: ",", w: "w-u1" }, { c: "Period", l: ".", w: "w-u1" }, { c: "Slash", l: "/", w: "w-u1" }, { c: "ShiftRight", l: "SHIFT", w: "w-u225" }],
    [{ c: "ControlLeft", l: "CTRL", w: "w-u125" }, { c: "MetaLeft", l: "WIN", w: "w-u125" }, { c: "AltLeft", l: "ALT", w: "w-u125" }, { c: "Space", l: "SPACE", w: "w-space" }, { c: "AltRight", l: "ALT", w: "w-u125" }, { c: "MetaRight", l: "WIN", w: "w-u125" }, { c: "ControlRight", l: "CTRL", w: "w-u125" }]
  ],
  // Blok 2: Navigasi + Panah
  [
    [{ c: "PrintScreen", l: "PRTS", w: "w-u1" }, { c: "ScrollLock", l: "SCRL", w: "w-u1" }, { c: "Pause", l: "PAUS", w: "w-u1" }],
    [{ c: "Insert", l: "INS", w: "w-u1" }, { c: "Home", l: "HOME", w: "w-u1" }, { c: "PageUp", l: "PGUP", w: "w-u1" }],
    [{ c: "Delete", l: "DEL", w: "w-u1" }, { c: "End", l: "END", w: "w-u1" }, { c: "PageDown", l: "PGDN", w: "w-u1" }],
    [{ g: true, w: "w-u1" }, { g: true, w: "w-u1" }, { g: true, w: "w-u1" }],
    [{ g: true, w: "w-u1" }, { c: "ArrowUp", l: "↑", w: "w-u1" }, { g: true, w: "w-u1" }],
    [{ c: "ArrowLeft", l: "←", w: "w-u1" }, { c: "ArrowDown", l: "↓", w: "w-u1" }, { c: "ArrowRight", l: "→", w: "w-u1" }]
  ],
  // Blok 3: Numpad Lengkap
  [
    [{ g: true, w: "w-u1" }, { g: true, w: "w-u1" }, { g: true, w: "w-u1" }, { g: true, w: "w-u1" }],
    [{ c: "NumLock", l: "NUM", w: "w-u1" }, { c: "NumpadDivide", l: "/", w: "w-u1" }, { c: "NumpadMultiply", l: "*", w: "w-u1" }, { c: "NumpadSubtract", l: "-", w: "w-u1" }],
    [{ c: "Numpad7", l: "7", w: "w-u1" }, { c: "Numpad8", l: "8", w: "w-u1" }, { c: "Numpad9", l: "9", w: "w-u1" }, { c: "NumpadAdd", l: "+", w: "w-u1" }],
    [{ c: "Numpad4", l: "4", w: "w-u1" }, { c: "Numpad5", l: "5", w: "w-u1" }, { c: "Numpad6", l: "6", w: "w-u1" }, { g: true, w: "w-u1" }],
    [{ c: "Numpad1", l: "1", w: "w-u1" }, { c: "Numpad2", l: "2", w: "w-u1" }, { c: "Numpad3", l: "3", w: "w-u1" }, { c: "NumpadEnter", l: "ENT", w: "w-u1" }],
    [{ c: "Numpad0", l: "0", w: "w-u2" }, { c: "NumpadDecimal", l: ".", w: "w-u1" }, { g: true, w: "w-u1" }]
  ]
];

function getCustomMappingLabelForCode(code) {
  if (!code) return "-";
  const cfg = ensureCustomKbdState();
  if (cfg.wakeKeyCode === code) return "⚡ Wake Key";
  const it = findCustomItemByHotkey(code);
  return it ? it.label : "-";
}

function updateKeyboardTesterReadout() {
  const el = $("#indKbdReadout");
  if (!el) return;
  const mapLbl = getCustomMappingLabelForCode(kbdRuntime.testerLastCode);
  el.textContent = `Key: ${kbdRuntime.testerLastKey} | Code: ${kbdRuntime.testerLastCode} | Multi-Key: ${kbdRuntime.testerPressed.size} | Mapping Custom: ${mapLbl}`;
}

function mountKeyboardTesterUI() {
  const host = $("#indKbdPane");
  if (!host) return;
  host.innerHTML = "";

  const cfg = ensureCustomKbdState();
  const pg = getActiveCustomPage();
  const mappedCodes = new Set();
  if (cfg.wakeKeyCode) mappedCodes.add(cfg.wakeKeyCode);
  (pg.items || []).forEach((it) => { if (it && it.hotkeyCode) mappedCodes.add(it.hotkeyCode); });

  const head = document.createElement("div");
  head.className = "flex flex-wrap items-center justify-between gap-1.5";
  const statusEl = document.createElement("span");
  statusEl.id = "indKbdConnStatus";
  statusEl.className = "kbd-status-pill is-bad";

  const ctrlWrap = document.createElement("div");
  ctrlWrap.className = "flex flex-wrap items-center gap-1.5";

  const bypassLbl = document.createElement("label");
  bypassLbl.className = "inline-flex items-center gap-1 text-[10.5px] font-semibold cursor-pointer";
  const bypassChk = document.createElement("input");
  bypassChk.id = "chkIndKbdSafeBypass";
  bypassChk.type = "checkbox";
  bypassChk.checked = !!kbdRuntime.testerSafeBypass;
  bypassChk.onchange = (e) => { kbdRuntime.testerSafeBypass = !!e.target.checked; };
  bypassLbl.append(bypassChk, document.createTextNode("🛡 Mode Aman: Bypass Lampu"));

  const btnRst = document.createElement("button");
  btnRst.id = "btnIndKbdReset";
  btnRst.type = "button";
  btnRst.className = "btn btn-xs no-pin";
  btnRst.textContent = "↺ Reset Tandai";
  btnRst.onclick = () => {
    kbdRuntime.testerPressed.clear();
    kbdRuntime.testerTested.clear();
    kbdRuntime.testerLastKey = "-";
    kbdRuntime.testerLastCode = "-";
    $$("#indKbdPane .kbd-key").forEach((k) => { k.classList.remove("is-down", "is-tested"); });
    updateKeyboardTesterReadout();
  };

  ctrlWrap.append(bypassLbl, btnRst);
  head.append(statusEl, ctrlWrap);

  const readout = document.createElement("div");
  readout.id = "indKbdReadout";
  readout.className = "p-1.5 rounded-lg t-bg border t-line font-mono text-[10.5px] truncate";

  const boardWrap = document.createElement("div");
  boardWrap.className = "kbd-board-wrap thin-scroll";
  const blocksEl = document.createElement("div");
  blocksEl.className = "kbd-blocks";

  KBD_TESTER_LAYOUT.forEach((blkRows) => {
    const blkEl = document.createElement("div");
    blkEl.className = "kbd-block";
    blkRows.forEach((row) => {
      const rEl = document.createElement("div");
      rEl.className = "kbd-row";
      row.forEach((k) => {
        const keyEl = document.createElement("div");
        if (k.g) {
          keyEl.className = `kbd-key ${k.w} is-gap`;
        } else {
          const isMapped = mappedCodes.has(k.c);
          const isTested = kbdRuntime.testerTested.has(k.c);
          const isDown = kbdRuntime.testerPressed.has(k.c);
          keyEl.className = `kbd-key ${k.w}${isMapped ? " is-mapped" : ""}${isTested ? " is-tested" : ""}${isDown ? " is-down" : ""}`;
          keyEl.dataset.code = k.c;
          keyEl.textContent = k.l;
          if (isMapped) keyEl.title = "Mapping: " + getCustomMappingLabelForCode(k.c);
        }
        rEl.appendChild(keyEl);
      });
      blkEl.appendChild(rEl);
    });
    blocksEl.appendChild(blkEl);
  });
  boardWrap.appendChild(blocksEl);

  const legend = document.createElement("div");
  legend.className = "text-[10px] t-mute";
  legend.textContent = "Tekan tuts di keyboard fisik untuk menguji respon: Cyan = ditekan · Garis hijau = sudah dites · Ungu = ter-mapping Custom/Wake.";

  host.append(head, readout, boardWrap, legend);
  kbdRuntime.testerMounted = true;
  updateKeyboardTesterConnStatus();
  updateKeyboardTesterReadout();
}

function unmountKeyboardTesterUI() {
  const host = $("#indKbdPane");
  if (host) host.innerHTML = "";
  kbdRuntime.testerMounted = false;
  kbdRuntime.testerPressed.clear();
  kbdRuntime.testerTested.clear();
}

function handleKeyboardTesterEvent(e, isDown) {
  if (!kbdRuntime.testerMounted) return;
  const code = normalizeKbdCode(e);
  if (!code) return;
  if (isDown) {
    kbdRuntime.testerPressed.add(code);
    kbdRuntime.testerTested.add(code);
    kbdRuntime.testerLastKey = e.key === " " ? "Space" : (e.key || "-");
    kbdRuntime.testerLastCode = code;
  } else {
    kbdRuntime.testerPressed.delete(code);
  }
  const keyEl = document.querySelector(`#indKbdPane .kbd-key[data-code="${code}"]`);
  if (keyEl) {
    keyEl.classList.toggle("is-down", !!isDown);
    if (isDown) keyEl.classList.add("is-tested");
  }
  updateKeyboardTesterReadout();
}

