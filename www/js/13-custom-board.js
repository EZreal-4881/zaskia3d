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

let customPickTargetDividerId = null;
let customEditSelectedId = null;
let customMoveSourceId = null;
let customItemEditModalId = null;

function setCustomPickMode(on) {
  customPickMode = !!on && !liveLocked;
  if (customPickMode) {
    if (typeof setOneClickMappingMode === "function" && typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) {
      setOneClickMappingMode(false, true);
    }
    resetCustomEditSelection();
  }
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
  const stBar = $("#stageTopRightBar");
  if (stBar) stBar.classList.toggle("pick-mode-active", customPickMode);
  renderCustomPickTargetChips();
}

function getCustomColorHex(colorKey) {
  const hit = CUSTOM_TILE_COLORS.find((c) => c.key === colorKey);
  return (hit && colorKey !== "default") ? hit.hex : "#38bdf8";
}

function getCustomDividerDisplayLabel(item, divNumber = 1) {
  const txt = (item && typeof item.label === "string") ? item.label.trim() : "";
  return txt || ("Pemisah #" + divNumber);
}

function getCustomItemDisplayLabel(item) {
  if (!item) return "";
  if (isCustomDividerItem(item)) {
    const txt = (item.label || "").trim();
    return txt || "Pemisah Polos";
  }
  if (item.pinKey && item.pinKey.startsWith("cuebtn:") && !item.customLabel) {
    const f = findCueButtonAnywhere(item.pinKey.slice(7));
    if (f && f.btn) return f.btn.name;
  }
  if (item.pinKey && item.pinKey.startsWith("macro:") && !item.customLabel && typeof findLiveMacroById === "function") {
    const m = findLiveMacroById(item.pinKey.slice(6));
    if (m) return m.name;
  }
  return item.label || "Tombol";
}

function getDividerGroupInsertIndex(items, dividerId) {
  if (!Array.isArray(items)) return 0;
  if (!dividerId) return items.length;
  const divIdx = items.findIndex((it) => it && it.id === dividerId && isCustomDividerItem(it));
  if (divIdx < 0) return items.length;
  for (let i = divIdx + 1; i < items.length; i++) {
    if (isCustomDividerItem(items[i])) return i;
  }
  return items.length;
}

function renderCustomPickTargetChips() {
  const row = $("#pickTargetGroupRow");
  if (!row) return;
  if (!customPickMode) {
    row.classList.add("hidden");
    return;
  }
  const pg = getActiveCustomPage();
  const dividers = (pg.items || []).filter((it) => isCustomDividerItem(it));
  if (!dividers.length) {
    customPickTargetDividerId = null;
    row.innerHTML = "";
    row.classList.add("hidden");
    return;
  }
  if (customPickTargetDividerId && !dividers.some((d) => d.id === customPickTargetDividerId)) {
    customPickTargetDividerId = null;
  }
  row.classList.remove("hidden");
  row.innerHTML = "";

  const frag = document.createDocumentFragment();
  const mkChip = (divId, label, hexColor, isPicked) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pick-target-chip no-pin" + (isPicked ? " is-picked" : "");
    btn.style.setProperty("--chip-col", hexColor);
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", String(isPicked));
    const dot = document.createElement("span");
    dot.className = "pick-target-chip-dot";
    const txt = document.createElement("span");
    txt.textContent = label;
    btn.append(dot, txt);
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      customPickTargetDividerId = divId;
      renderCustomPickTargetChips();
    };
    return btn;
  };

  frag.appendChild(mkChip(null, "Bawah", "#38bdf8", customPickTargetDividerId === null));
  dividers.forEach((d, idx) => {
    const lbl = getCustomDividerDisplayLabel(d, idx + 1);
    const hex = getCustomColorHex(d.color || "default");
    frag.appendChild(mkChip(d.id, lbl, hex, customPickTargetDividerId === d.id));
  });
  row.appendChild(frag);
}

function showPinMapToast(itemId, itemLabel, targetName) {
  const host = $("#toastHost");
  if (!host) return;
  const el = document.createElement("div");
  el.className = "toast-msg t-ok";
  const span = document.createElement("span");
  span.className = "truncate";
  span.textContent = `⭐ "${itemLabel}" → ${targetName}`;
  el.appendChild(span);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-xs btn-cyan font-semibold shrink-0 no-pin";
  btn.textContent = "⌨️ Map Key";
  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (el.parentNode) el.remove();
    startKbdLearn({ kind: "item", itemId, pageId: getActiveCustomPage().id });
  };
  el.appendChild(btn);

  host.appendChild(el);
  while (host.children.length > 3) host.firstChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 4200);
}

function pinInfoToActiveCustomPage(info) {
  if (!info) return;
  const pg = getActiveCustomPage();
  if ((pg.items || []).length >= 60) {
    showToast("Halaman Custom penuh (maks 60 item).", "warn");
    return;
  }
  if (pg.items.some((x) => x.pinKey === info.pinKey)) {
    showToast(`"${info.label}" sudah ada di ${pg.name}.`, "warn");
    return;
  }
  const newItem = {
    id: "pin_" + Date.now() + "_" + Math.floor(Math.random() * 999),
    pinKey: info.pinKey,
    label: info.label,
    sub: info.sub,
    color: "default",
    haloColor: typeof normalizeHaloColor === "function" ? normalizeHaloColor(info.haloColor) : "",
    iconKey: typeof normalizeStageIconKey === "function" ? normalizeStageIconKey(info.iconKey) : "",
    size: "2x1",
    span2: false,
    customLabel: false,
    hotkeyCode: "",
    hotkeyLabel: ""
  };
  const dividers = (pg.items || []).filter((it) => isCustomDividerItem(it));
  const targetDivIdx = customPickTargetDividerId
    ? dividers.findIndex((d) => d.id === customPickTargetDividerId)
    : -1;
  const insertIdx = targetDivIdx >= 0
    ? getDividerGroupInsertIndex(pg.items, customPickTargetDividerId)
    : pg.items.length;

  pushUndo();
  pg.items.splice(insertIdx, 0, newItem);
  persist();
  renderCustomBoard();

  const targetName = targetDivIdx >= 0
    ? getCustomDividerDisplayLabel(dividers[targetDivIdx], targetDivIdx + 1)
    : (dividers.length ? "Bawah" : pg.name);
  showPinMapToast(newItem.id, newItem.label, targetName);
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

function bindFastLiveTap(el, handler, opts = {}) {
  if (!el || typeof handler !== "function") return;
  const mode = opts.mode === "down" ? "down" : "tap";
  const flush = opts.flush !== false;
  const inCustomBoard = !!opts.inCustomBoard;
  const MOVE_LIMIT_PX = 10;
  let lastPtrFireMs = 0;
  let downId = null;
  let downX = 0;
  let downY = 0;
  let moved = false;

  const fire = () => {
    handler();
    if (flush && typeof flushArtNetNow === "function") flushArtNetNow();
  };

  const isBlockedByPick = () => customPickMode && !inCustomBoard && !el.closest("#customBoardGrid");

  el.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (isBlockedByPick()) return;
    if (mode === "down") {
      e.preventDefault();
      lastPtrFireMs = performance.now();
      fire();
      return;
    }
    downId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    moved = false;
  });

  if (mode === "tap") {
    el.addEventListener("pointermove", (e) => {
      if (downId === null || e.pointerId !== downId) return;
      if (Math.abs(e.clientX - downX) > MOVE_LIMIT_PX || Math.abs(e.clientY - downY) > MOVE_LIMIT_PX) {
        moved = true;
      }
    });
    el.addEventListener("pointerup", (e) => {
      if (downId === null || e.pointerId !== downId) return;
      const wasMoved = moved;
      downId = null;
      if (wasMoved || isBlockedByPick()) return;
      lastPtrFireMs = performance.now();
      fire();
    });
    el.addEventListener("pointercancel", (e) => {
      if (downId !== null && (e.pointerId === undefined || e.pointerId === downId)) {
        downId = null;
        moved = true;
      }
    });
  }

  el.onclick = () => {
    if ((performance.now() - lastPtrFireMs) < 420) return;
    fire();
  };
}

function bindLiveImpactButtonEvents(el, impactKey) {
  if (!el || !impactKey) return;
  let activePid = null;
  const setOn = (on) => {
    liveImpact[impactKey] = on;
    if (on) {
      const now = activeNowMs || performance.now();
      liveImpactStartMs[impactKey] = now;
      liveImpactHoldUntilMs[impactKey] = now + 140;
    }
    el.classList.toggle("is-flashing", on);
    if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  };
  const forceReleaseNow = () => {
    if (activePid === null) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    setOn(false);
  };
  el.addEventListener("pointerdown", (e) => {
    if (customPickMode && !el.closest("#customBoardGrid")) return;
    if (e.button && e.button !== 0) return;
    activePid = e.pointerId;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.add(forceReleaseNow);
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    setOn(true);
  });
  const release = (e) => {
    if (activePid === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== activePid) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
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
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
}

function bindFlashButtonEvents(el, flashKey) {
  if (!el || !flashKey) return;
  let activePid = null;
  const forceReleaseNow = () => {
    if (activePid === null) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    flashState[flashKey] = false;
    el.classList.toggle("is-flashing", false);
    syncFlashBadge();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  };
  el.addEventListener("pointerdown", (e) => {
    if (customPickMode && !el.closest("#customBoardGrid")) return;
    if (e.button && e.button !== 0) return;
    activePid = e.pointerId;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.add(forceReleaseNow);
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    flashState[flashKey] = true;
    flashHoldUntilMs[flashKey] = (activeNowMs || performance.now()) + 140;
    el.classList.toggle("is-flashing", true);
    syncFlashBadge();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  });
  const release = (e) => {
    if (activePid === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== activePid) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    flashState[flashKey] = false;
    el.classList.toggle("is-flashing", false);
    syncFlashBadge();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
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
  if (kind === "macro") {
    if (typeof runLiveMacro === "function") runLiveMacro(arg);
    return;
  }
  if (kind === "scene") {
    if (arg === "toggle" && typeof toggleSceneMasterArm === "function") { toggleSceneMasterArm(); return; }
    if (arg === "arm" && typeof armSceneMaster === "function") { armSceneMaster(); return; }
    if (arg === "commit" && typeof commitSceneMaster === "function") { commitSceneMaster(); return; }
    if (arg === "cancel" && typeof cancelSceneMaster === "function") { cancelSceneMaster(false); return; }
    return;
  }
  if (kind === "setlist") {
    if (arg === "prev" && typeof setListPrev === "function") { setListPrev(); return; }
    if (arg === "next" && typeof setListNext === "function") { setListNext(); return; }
    return;
  }
  if (kind === "cuebtn") {
    const found = findCueButtonAnywhere(arg);
    if (!found) { showToast("Tombol Cue ini sudah dihapus dari tab Cue.", "warn"); return; }
    toggleCueButton(arg);
    return;
  }
  if (kind === "stomp") {
    if (typeof togglePlaybackStompMode === "function") togglePlaybackStompMode(arg);
    return;
  }
  if (kind === "pfilt") {
    const bitMap = { dim: ATTR_BIT_DIM, pos: ATTR_BIT_POS, col: ATTR_BIT_COL, gobo: ATTR_BIT_BEAM, fx: ATTR_BIT_FX };
    if (arg === "reset") { if (typeof resetPlaybackAttrFilter === "function") resetPlaybackAttrFilter(true); return; }
    const b = bitMap[arg] || 0;
    if (b && typeof togglePlaybackAttrFilterBit === "function") togglePlaybackAttrFilterBit(b);
    return;
  }
  if (kind === "recipe") {
    if (arg === "swap") { if (typeof swapLiveRecipeColors === "function") swapLiveRecipeColors(); return; }
    if (arg === "applyA") { if (typeof applyLiveRecipeOverride === "function") applyLiveRecipeOverride("A"); return; }
    if (arg === "applyB") { if (typeof applyLiveRecipeOverride === "function") applyLiveRecipeOverride("B"); return; }
    if (arg === "applyAB") { if (typeof applyLiveRecipeOverride === "function") applyLiveRecipeOverride("AB"); return; }
    if (arg.startsWith("pair:") && typeof applyRecipePresetPair === "function") { applyRecipePresetPair(arg.slice(5)); return; }
    if (arg.startsWith("setA:") && typeof setLiveRecipeColors === "function") { setLiveRecipeColors(arg.slice(5), null, { triggerFade: true }); return; }
    if (arg.startsWith("setB:") && typeof setLiveRecipeColors === "function") { setLiveRecipeColors(null, arg.slice(5), { triggerFade: true }); return; }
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
    if (cfg) {
      const curW = typeof resolveMatricksWings === "function" ? resolveMatricksWings(cfg) : (cfg.mirror ? 2 : 0);
      const nextW = curW === 0 ? 2 : (curW === 2 ? 4 : 0);
      cfg.wings = nextW;
      cfg.mirror = nextW >= 2;
      syncPatternUI();
      persist();
    }
    return;
  }
  if (kind === "chasewings") {
    if (state.chase) {
      const curW = typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.chase) : (Number(state.chase.wings) || 0);
      state.chase.wings = curW === 0 ? 2 : (curW === 2 ? 4 : 0);
      syncChaseUI();
      persist();
    }
    return;
  }
  if (kind === "sweep") {
    const targetSec = Number(arg) || 0;
    const isOv = !!(state.matricks && state.matricks.timingMode === "overlap");
    const curSec = (state.matricks && Number(state.matricks.delaySweepSec)) || 0;
    const nextSec = (!isOv && targetSec > 0 && Math.abs(curSec - targetSec) < 0.02) ? 0 : targetSec;
    if (typeof setLiveDelaySweepSec === "function") setLiveDelaySweepSec(nextSec, true);
    return;
  }
  if (kind === "overlap") {
    const targetPct = Math.round(clamp(Number(arg ?? 100), 0, 100));
    const isOv = !!(state.matricks && state.matricks.timingMode === "overlap");
    const curPct = Math.round(Number((state.matricks && state.matricks.overlapPct) ?? 100));
    const nextPct = (isOv && targetPct < 100 && curPct === targetPct) ? 100 : targetPct;
    if (typeof setLiveMatricksOverlapPct === "function") setLiveMatricksOverlapPct(nextPct, true);
    return;
  }
  if (kind === "mwings") {
    const targetW = Number(arg) || 0;
    const curW = (state.matricks && Number(state.matricks.wings)) || 0;
    const nextW = (targetW > 0 && curW === targetW) ? 0 : targetW;
    if (typeof setLiveMatricksWings === "function") setLiveMatricksWings(nextW, true);
    return;
  }
  if (kind === "mshuf") {
    if (typeof toggleLiveMatricksShuffle === "function") toggleLiveMatricksShuffle();
    return;
  }
  if (kind === "mdir") {
    if (typeof cycleLiveMatricksDir === "function") cycleLiveMatricksDir();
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
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Kontrol Cepat")) return;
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
  if (kind === "phaser") {
    if (typeof loadPhaserPresetById === "function") loadPhaserPresetById(arg, true);
    return;
  }
  if (kind === "pixelmap") {
    if (typeof loadPixelMapPresetById === "function") loadPixelMapPresetById(arg, true);
    return;
  }
  if (kind === "spdmul") {
    const v = Number(arg);
    if (Number.isFinite(v) && v > 0) {
      if (typeof setMasterSpeedMul === "function") setMasterSpeedMul(v);
      else {
        fxSpeedMul = v;
        if (typeof syncSpeedMulUI === "function") syncSpeedMulUI();
      }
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
  if (["aidna", "aiphase", "look", "pair", "split", "lcol", "lopt", "cuebtn", "stomp", "pfilt", "recipe", "fxgrp", "profq", "fxtoggle", "fxoneshot", "fxmirror", "chasewings", "sweep", "overlap", "mwings", "mshuf", "mdir", "patpreset", "phaser", "pixelmap", "spdmul", "scene"].includes(kind)) return true;
  if (kind === "fxpad" && arg !== "stop") return true;
  if (kind === "id") {
    return ["btnLiveChaseQuick", "btnChaseToggle", "btnLiveMirrorQuick", "btnPatMirror", "btnChaseWings", "btnLivePrismQuick",
      "btnLiveStrobeKill", "btnPatOneShot", "btnPhaserToggle", "btnPhaserOneShot", "btnPmToggle", "btnPmOneShot", "btnL2dPmPlay",
      "btnAutoBusk", "btnMicBeat", "btnAiDirToggle", "btnAiBypassMc", "btnAiHybridToggle", "btnPatToggle", "btnPlayAll",
      "btnCuePause", "btnMirrorPan", "btnBlackout", "btnFreeze", "btnMasterMib", "btnBpmSync", "btnAimMode", "btnSimMotor", "btnFaderHighlight", "btnFaderBlind", "btnFaderRel", "btnFaderXyFine", "btnToggleLayout2D"].includes(arg);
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
  if (kind === "stomp") {
    const sb = typeof stompModeToBits === "function" ? stompModeToBits(arg) : 0;
    const cur = (typeof playbackStompBits === "number") ? (playbackStompBits & STOMP_BIT_ALL) : 0;
    return sb === STOMP_BIT_ALL ? (cur === STOMP_BIT_ALL) : (sb > 0 && (cur & sb) === sb);
  }
  if (kind === "pfilt") {
    const bitMap = { dim: ATTR_BIT_DIM, pos: ATTR_BIT_POS, col: ATTR_BIT_COL, gobo: ATTR_BIT_BEAM, fx: ATTR_BIT_FX };
    const b = bitMap[arg] || 0;
    const cur = (typeof playbackAttrFilterBits === "number") ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
    return b > 0 && !!(cur & b);
  }
  if (kind === "recipe") {
    const rec = (state && state.colorRecipes) ? state.colorRecipes : null;
    if (arg === "applyA" || arg === "applyB" || arg === "applyAB") {
      return !!(liveOverride && liveOverride.color && liveOverride.color.kind === "recipe" && liveOverride.color.key === arg.slice(5));
    }
    if (arg.startsWith("pair:")) return !!(rec && rec.presetKey === arg.slice(5));
    if (arg.startsWith("setA:")) return !!(rec && (rec.colA || "").toLowerCase() === arg.slice(5).toLowerCase());
    if (arg.startsWith("setB:")) return !!(rec && (rec.colB || "").toLowerCase() === arg.slice(5).toLowerCase());
    return false;
  }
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
    return !!(cfg && (typeof resolveMatricksWings === "function" ? resolveMatricksWings(cfg) >= 2 : cfg.mirror));
  }
  if (kind === "chasewings") {
    return !!(state.chase && (typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.chase) >= 2 : (Number(state.chase.wings) >= 2)));
  }
  if (kind === "sweep") {
    if (state.matricks && state.matricks.timingMode === "overlap") return false;
    const curSec = (state.matricks && Number(state.matricks.delaySweepSec)) || 0;
    const tSec = Number(arg) || 0;
    return tSec > 0 ? Math.abs(curSec - tSec) < 0.02 : curSec <= 0.02;
  }
  if (kind === "overlap") {
    if (!state.matricks || state.matricks.timingMode !== "overlap") return false;
    const curPct = Math.round(Number(state.matricks.overlapPct ?? 100));
    return curPct === Math.round(Number(arg ?? 100));
  }
  if (kind === "mwings") {
    const curW = (state.matricks && Number(state.matricks.wings)) || 0;
    return curW === (Number(arg) || 0) && (Number(arg) || 0) >= 2;
  }
  if (kind === "mshuf") return !!(state.matricks && state.matricks.shuffle);
  if (kind === "mdir") return !!(state.matricks && state.matricks.dirMode && state.matricks.dirMode !== "fwd");
  if (kind === "patpreset") {
    const p = (state.patterns || []).find((x) => x && x.id === arg) || (/^\d+$/.test(arg) ? (state.patterns || [])[Number(arg)] : null);
    return !!(p && typeof isSavedFxPresetActive === "function" && isSavedFxPresetActive(p.id));
  }
  if (kind === "macro") {
    return typeof isLiveMacroActive === "function" && isLiveMacroActive(arg);
  }
  if (kind === "scene") {
    return typeof isSceneMasterArmed === "function" && isSceneMasterArmed();
  }
  if (kind === "phaser") {
    return !!(typeof phaserRunning !== "undefined" && phaserRunning && !fxStopping.phaser && state.phaser && state.phaser.id === arg);
  }
  if (kind === "pixelmap") {
    return !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap && state.pixelMap && state.pixelMap.id === arg);
  }
  if (kind === "spdmul") {
    const curSpd = typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : fxSpeedMul;
    return Math.abs(curSpd - Number(arg)) < 0.03;
  }
  if (kind === "id") {
    if (arg === "btnLiveChaseQuick" || arg === "btnChaseToggle") return !!(chaseRunning && !fxStopping.chase);
    if (arg === "btnLiveMirrorQuick") return typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.pp) >= 2 : !!state.pp.mirror;
    if (arg === "btnPatMirror") {
      const cfg = fxActiveTab === "par" ? state.ppPar : (fxActiveTab === "strobe" ? state.ppStrobe : state.pp);
      return !!(cfg && (typeof resolveMatricksWings === "function" ? resolveMatricksWings(cfg) >= 2 : cfg.mirror));
    }
    if (arg === "btnChaseWings") return !!(state.chase && (typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.chase) >= 2 : Number(state.chase.wings) >= 2));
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
    if (arg === "btnPhaserToggle") return !!(typeof phaserRunning !== "undefined" && phaserRunning && !fxStopping.phaser);
    if (arg === "btnPhaserOneShot") return !!(fxOneShot && fxOneShot.phaser);
    if (arg === "btnPmToggle" || arg === "btnL2dPmPlay") return !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && !fxStopping.pixelMap);
    if (arg === "btnPmOneShot") return !!(fxOneShot && fxOneShot.pixelMap);
    if (arg === "btnPlayAll") return cueSlots.some((s) => s && s.mode === "bank");
    if (arg === "btnCuePause") return cueSlots.some((s) => s && s.paused);
    if (arg === "btnMirrorPan") return !!state.mirrorPan;
    if (arg === "btnFaderHighlight") return !!faderHighlight;
    if (arg === "btnFaderBlind") return !!faderBlind;
    if (arg === "btnFaderRel") return !!faderRelMode;
    if (arg === "btnFaderXyFine") return !!faderXyFine;
    if (arg === "btnToggleLayout2D") return !!(typeof layout2dActive !== "undefined" && layout2dActive);
    if (arg === "btnLiveSceneMasterToggle" || arg === "btnSceneMasterArm") return typeof isSceneMasterArmed === "function" && isSceneMasterArmed();
  }
  return false;
}

function resolveCustomCueExecMode(item, btn) {
  if (item && item.execMode && ["toggle", "flash", "timed_flash", "swop", "temp", "preload"].includes(item.execMode)) return item.execMode;
  return normalizeCuePressMode(btn && btn.pressMode);
}

function syncCustomBoardActiveStates() {
  if (activeTab !== "custom" || (customEditMode && !liveLocked)) return;
  $$("#customBoardGrid .custom-tile").forEach((tile) => {
    if (tile.classList.contains("is-temp-tile") && tile.dataset.tempBtn) {
      if (typeof syncCueTempFaderUI === "function") syncCueTempFaderUI(tile.dataset.tempBtn);
      return;
    }
    if (tile.classList.contains("is-widget-tile")) {
      syncSingleCustomWidgetTile(tile);
      return;
    }
    const on = isCustomPinActive(tile.dataset.pinKey);
    tile.classList.toggle("is-active", on);
    tile.setAttribute("aria-pressed", String(on));
  });
}

// ============================================================================
// 13B-W. INTERACTIVE TOUCH WIDGETS ENGINE (v15.0.0 FASE 2 — DIRECT ENGINE API)
// ============================================================================

let _customWidgetAddKind = "fader";

function isCustomWidgetItem(item) {
  return !!(item && typeof item.pinKey === "string" && (item.pinKey === "widget:fader" || item.pinKey === "widget:xy" || item.pinKey === "widget:color"));
}

function getCustomWidgetTargetOptions(kind) {
  const opts = [];
  if (kind === "xy") {
    opts.push({ value: "sel", label: "🎯 Lampu Terpilih (Beam)" });
    opts.push({ value: "beam", label: "💡 Semua Beam" });
    (state.customGroups || []).forEach((g) => {
      if (g && g.id) opts.push({ value: "grp:" + g.id, label: `👥 Grup: ${g.name}` });
    });
    return opts;
  }
  if (kind === "color") {
    opts.push({ value: "live_color", label: "🎨 Live Color Override (Semua)" });
    opts.push({ value: "recipe_a", label: "🎨 Recipe A (Dinamis)" });
    opts.push({ value: "recipe_b", label: "🎨 Recipe B (Dinamis)" });
    opts.push({ value: "sel_rgbw", label: "💡 Warna Lampu Terpilih" });
    opts.push({ value: "gm_color:beam", label: "🎚 Group Hue/Sat: Beam" });
    opts.push({ value: "gm_color:par", label: "🎚 Group Hue/Sat: Par" });
    opts.push({ value: "gm_color:strobe", label: "🎚 Group Hue/Sat: Strobe" });
    (state.customGroups || []).forEach((g) => {
      if (g && g.id) opts.push({ value: "gm_color:grp:" + g.id, label: `🎚 Group Hue/Sat: ${g.name}` });
    });
    return opts;
  }
  // Default: widget:fader
  opts.push({ value: "master_dim", label: "☀ Master Dimmer" });
  opts.push({ value: "gm_dim:beam", label: "💡 Group Dimmer: Beam" });
  opts.push({ value: "gm_dim:par", label: "🌈 Group Dimmer: Par" });
  opts.push({ value: "gm_dim:strobe", label: "⚡ Group Dimmer: Strobe" });
  (state.customGroups || []).forEach((g) => {
    if (g && g.id) opts.push({ value: "gm_dim:grp:" + g.id, label: `👥 Group Dimmer: ${g.name}` });
  });
  ["beam", "par", "strobe"].forEach((gk) => {
    const lbl = gk === "beam" ? "Beam" : (gk === "par" ? "Par" : "Strobe");
    opts.push({ value: "gm_hue:" + gk, label: `🎨 Group Hue: ${lbl}` });
    opts.push({ value: "gm_sat:" + gk, label: `💧 Group Sat: ${lbl}` });
    opts.push({ value: "gm_strobe:" + gk, label: `⚡ Group Strobe: ${lbl}` });
  });
  opts.push({ value: "fx_size", label: "📐 Master FX Size" });
  opts.push({ value: "master_speed", label: "⚡ Master Speed" });
  opts.push({ value: "scene_xfade", label: "🎭 Scene Master Crossfade" });
  const bk = typeof getActiveCueBank === "function" ? getActiveCueBank() : null;
  if (bk && Array.isArray(bk.buttons)) {
    bk.buttons.slice(0, 16).forEach((btn) => {
      if (!btn || !btn.id) return;
      opts.push({ value: "cue_temp:" + btn.id, label: `🎚 Cue Temp: ${btn.name}` });
      opts.push({ value: "cue_speed:" + btn.id, label: `⚡ Cue Speed: ${btn.name}` });
      opts.push({ value: "cue_size:" + btn.id, label: `📐 Cue Size: ${btn.name}` });
      opts.push({ value: "cue_phase:" + btn.id, label: `🌀 Cue Phase: ${btn.name}` });
    });
  }
  return opts;
}

function getDefaultCustomWidgetLabel(kind, targetStr) {
  const list = getCustomWidgetTargetOptions(kind);
  const found = list.find((o) => o.value === targetStr);
  if (found) return found.label.replace(/^[^\w]+/, "").trim().slice(0, 28);
  if (kind === "xy") return "XY Pan/Tilt";
  if (kind === "color") return "Color Wheel";
  return "Live Fader";
}

function readCustomWidgetFaderState(targetStr) {
  const t = String(targetStr || "master_dim");
  if (t === "master_dim") {
    const v = clamp(Math.round(Number(masterDim) || 0), 0, 100);
    return { norm: v / 100, text: v + "%" };
  }
  if (t === "fx_size") {
    const v = clamp(Math.round(Number((state && state.fxMaster && state.fxMaster.sizeMul) ?? 100)), 0, 150);
    return { norm: v / 150, text: v + "%" };
  }
  if (t === "master_speed") {
    const mul = typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : 1;
    const pos = typeof speedMulToSliderPos === "function" ? speedMulToSliderPos(mul) : 50;
    return { norm: clamp(pos / 100, 0, 1), text: mul.toFixed(2) + "×" };
  }
  if (t === "scene_xfade") {
    const xf = clamp(Number((typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.xfade) || 0), 0, 1);
    return { norm: xf, text: Math.round(xf * 100) + "%" };
  }
  if (t.startsWith("gm_dim:")) {
    const key = t.slice(7);
    const entry = typeof getGroupMasterEntry === "function" ? getGroupMasterEntry(key) : null;
    const v = entry ? clamp(Math.round(entry.pct), 0, 100) : 100;
    return { norm: v / 100, text: v + "%" };
  }
  if (t.startsWith("gm_hue:")) {
    const key = t.slice(7);
    const entry = typeof getGroupMasterEntry === "function" ? getGroupMasterEntry(key) : null;
    const h = entry ? clamp(Math.round(entry.hue || 0), -180, 180) : 0;
    return { norm: (h + 180) / 360, text: (h > 0 ? "+" : "") + h + "°" };
  }
  if (t.startsWith("gm_sat:")) {
    const key = t.slice(7);
    const entry = typeof getGroupMasterEntry === "function" ? getGroupMasterEntry(key) : null;
    const s = entry ? clamp(Math.round(entry.sat ?? 100), 0, 100) : 100;
    return { norm: s / 100, text: s + "%" };
  }
  if (t.startsWith("gm_strobe:")) {
    const key = t.slice(10);
    const entry = typeof getGroupMasterEntry === "function" ? getGroupMasterEntry(key) : null;
    const st = entry ? clamp(Math.round(entry.strobe || 0), 0, 255) : 0;
    return { norm: st / 255, text: st <= 0 ? "Off" : String(st) };
  }
  if (t.startsWith("cue_temp:")) {
    const bid = t.slice(9);
    const pct = clamp(Math.round((typeof cueTempValues !== "undefined" && cueTempValues && cueTempValues[bid]) || 0), 0, 100);
    return { norm: pct / 100, text: pct + "%" };
  }
  if (t.startsWith("cue_speed:")) {
    const bid = t.slice(10);
    const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(bid) : null;
    const sp = sl ? clamp(Number(sl.speedMul ?? 1), 0.25, 4) : 1;
    return { norm: clamp((sp - 0.25) / 3.75, 0, 1), text: sp.toFixed(2) + "×" };
  }
  if (t.startsWith("cue_size:")) {
    const bid = t.slice(9);
    const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(bid) : null;
    const sz = sl ? clamp(Math.round(Number(sl.sizeMul ?? 1) * 100), 0, 100) : 100;
    return { norm: sz / 100, text: sz + "%" };
  }
  if (t.startsWith("cue_phase:")) {
    const bid = t.slice(10);
    const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(bid) : null;
    const ph = sl ? clamp(Math.round(Number(sl.phaseOffsetDeg || 0)), 0, 360) : 0;
    return { norm: ph / 360, text: ph + "°" };
  }
  return { norm: 0, text: "0%" };
}

function applyCustomWidgetFaderValue(targetStr, norm01, opts = null) {
  // Full Lock memblokir seluruh kontrol; Partial Lock tetap membolehkan busking live!
  const o = (opts && typeof opts === "object") ? opts : {};
  if (!o.forceRelease && typeof lockMode !== "undefined" && lockMode === "full") return false;
  const n = clamp(Number(norm01) || 0, 0, 1);
  const skipPersist = !o.isEnd;
  const t = String(targetStr || "master_dim");

  if (t === "master_dim") {
    masterDim = Math.round(n * 100);
    if (typeof syncMasterBarUI === "function") syncMasterBarUI();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
  } else if (t === "fx_size") {
    if (typeof setMasterFxSizeMul === "function") setMasterFxSizeMul(Math.round(n * 150), skipPersist);
  } else if (t === "master_speed") {
    if (typeof setMasterSpeedFromSlider === "function") setMasterSpeedFromSlider(Math.round(n * 100));
  } else if (t === "scene_xfade") {
    if (typeof setSceneMasterXfade === "function") setSceneMasterXfade(Math.round(n * 100), !!o.isEnd);
  } else if (t.startsWith("gm_dim:")) {
    if (typeof setGroupMaster === "function") setGroupMaster(t.slice(7), Math.round(n * 100), null, skipPersist);
  } else if (t.startsWith("gm_hue:")) {
    if (typeof setGroupMasterFx === "function") setGroupMasterFx(t.slice(7), { hue: Math.round(-180 + n * 360) }, skipPersist);
  } else if (t.startsWith("gm_sat:")) {
    if (typeof setGroupMasterFx === "function") setGroupMasterFx(t.slice(7), { sat: Math.round(n * 100) }, skipPersist);
  } else if (t.startsWith("gm_strobe:")) {
    if (typeof setGroupMasterFx === "function") setGroupMasterFx(t.slice(10), { strobe: Math.round(n * 255) }, skipPersist);
  } else if (t.startsWith("cue_temp:")) {
    if (typeof setCueTempFader === "function") setCueTempFader(t.slice(9), Math.round(n * 100));
  } else if (t.startsWith("cue_speed:")) {
    if (typeof setCueSlotLiveSpeed === "function") setCueSlotLiveSpeed(t.slice(10), Number((0.25 + n * 3.75).toFixed(2)));
  } else if (t.startsWith("cue_size:")) {
    if (typeof setCueSlotLiveSize === "function") setCueSlotLiveSize(t.slice(9), Math.round(n * 100));
  } else if (t.startsWith("cue_phase:")) {
    if (typeof setCueSlotLivePhase === "function") setCueSlotLivePhase(t.slice(10), Math.round(n * 360));
  } else {
    return false;
  }
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return true;
}

function _resolveCustomWidgetXyTargets(targetStr) {
  const t = String(targetStr || "sel");
  const out = [];
  if (t === "beam") {
    (state.fx || []).forEach((f, i) => { if (f && f.type === "beam") out.push(i); });
  } else if (t.startsWith("grp:")) {
    const gid = t.slice(4);
    const grp = (state.customGroups || []).find((g) => g && g.id === gid);
    if (grp && Array.isArray(grp.indices)) {
      grp.indices.forEach((i) => { if (state.fx[i] && state.fx[i].type === "beam") out.push(i); });
    }
  } else {
    Array.from(sel || []).forEach((i) => { if (state.fx[i] && state.fx[i].type === "beam") out.push(i); });
    if (!out.length) {
      const act = typeof getActiveIdx === "function" ? getActiveIdx() : 0;
      if (state.fx[act] && state.fx[act].type === "beam") out.push(act);
      else {
        const firstBeam = (state.fx || []).findIndex((f) => f && f.type === "beam");
        if (firstBeam >= 0) out.push(firstBeam);
      }
    }
  }
  return out;
}

function applyCustomWidgetXyValue(targetStr, panDmx, tiltDmx, opts = null) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const targets = _resolveCustomWidgetXyTargets(targetStr);
  if (!targets.length) return false;
  const o = (opts && typeof opts === "object") ? opts : {};
  if (o.recordUndo && typeof pushUndo === "function") pushUndo();
  const rawP = clamp(Number(panDmx) || 0, 0, 255);
  const rawT = clamp(Number(tiltDmx) || 0, 0, 255);
  for (let k = 0; k < targets.length; k++) {
    const idx = targets[k];
    const f = state.fx[idx];
    if (!f) continue;
    let p = rawP;
    let t = rawT;
    if (typeof getFixturePanTiltBounds === "function") {
      const b = getFixturePanTiltBounds(f, idx);
      if (b && b.enabled) {
        p = clamp(p, b.panMin, b.panMax);
        t = clamp(t, b.tiltMin, b.tiltMax);
      }
    }
    f.pan = Number(p.toFixed(1));
    f.tilt = Number(t.toFixed(1));
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  if (o.isEnd) {
    if (typeof syncFadersAndRig === "function") syncFadersAndRig();
    if (typeof persist === "function") persist();
  }
  return true;
}

function drawCustomWidgetXyCanvas(cvEl, targetStr) {
  if (!cvEl) return;
  const ctx = cvEl.getContext("2d");
  if (!ctx) return;
  const w = cvEl.width;
  const h = cvEl.height;
  const pad = 8;
  const pw = Math.max(1, w - pad * 2);
  const ph = Math.max(1, h - pad * 2);
  const toX = (p) => pad + (clamp(p, 0, 255) / 255) * pw;
  const toY = (t) => pad + (clamp(t, 0, 255) / 255) * ph;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, w, h);

  // Grid crosshair
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + pw * 0.5, pad); ctx.lineTo(pad + pw * 0.5, pad + ph);
  ctx.moveTo(pad, pad + ph * 0.5); ctx.lineTo(pad + pw, pad + ph * 0.5);
  ctx.stroke();

  const targets = _resolveCustomWidgetXyTargets(targetStr);
  let anyLim = false, pMin = 0, pMax = 255, tMin = 0, tMax = 255;
  for (let k = 0; k < targets.length; k++) {
    const idx = targets[k];
    const f = state.fx[idx];
    if (f && typeof getFixturePanTiltBounds === "function") {
      const b = getFixturePanTiltBounds(f, idx);
      if (b && b.enabled) {
        if (!anyLim) { anyLim = true; pMin = b.panMin; pMax = b.panMax; tMin = b.tiltMin; tMax = b.tiltMax; }
        else { pMin = Math.max(pMin, b.panMin); pMax = Math.min(pMax, b.panMax); tMin = Math.max(tMin, b.tiltMin); tMax = Math.min(tMax, b.tiltMax); }
      }
    }
  }
  if (anyLim && pMin <= pMax && tMin <= tMax) {
    const sx0 = toX(pMin), sx1 = toX(pMax), sy0 = toY(tMin), sy1 = toY(tMax);
    ctx.fillStyle = "rgba(239, 68, 68, 0.18)";
    ctx.fillRect(pad, pad, pw, Math.max(0, sy0 - pad));
    ctx.fillRect(pad, sy1, pw, Math.max(0, pad + ph - sy1));
    ctx.fillRect(pad, sy0, Math.max(0, sx0 - pad), Math.max(0, sy1 - sy0));
    ctx.fillRect(sx1, sy0, Math.max(0, pad + pw - sx1), Math.max(0, sy1 - sy0));
    ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(sx0, sy0, Math.max(1, sx1 - sx0), Math.max(1, sy1 - sy0));
    ctx.setLineDash([]);
  }

  for (let k = 0; k < targets.length; k++) {
    const f = state.fx[targets[k]];
    if (!f) continue;
    const dx = toX(f.pan);
    const dy = toY(f.tilt);
    ctx.fillStyle = k === 0 ? "#22d3ee" : "rgba(245, 158, 11, 0.78)";
    ctx.beginPath();
    ctx.arc(dx, dy, k === 0 ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function _rgbToHexStr(r, g, b) {
  const h = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return "#" + h(r) + h(g) + h(b);
}

function applyCustomWidgetColorValue(targetStr, hueDeg, satPct, lightPct = 50, opts = null) {
  if (typeof lockMode !== "undefined" && lockMode === "full") return false;
  const o = (opts && typeof opts === "object") ? opts : {};
  const hue = ((Number(hueDeg) || 0) % 360 + 360) % 360;
  const sat = clamp(Number(satPct) || 0, 0, 100);
  const lig = clamp(Number(lightPct ?? 50), 10, 100);
  const rgb = typeof hslToRgb255 === "function" ? hslToRgb255(hue / 360, sat / 100, lig / 100) : [255, 255, 255];
  const r = clamp(Math.round(rgb[0]), 0, 255);
  const g = clamp(Math.round(rgb[1]), 0, 255);
  const b = clamp(Math.round(rgb[2]), 0, 255);
  const wVal = sat < 14 ? 255 : 0;
  const hex = _rgbToHexStr(r, g, b);
  const t = String(targetStr || "live_color");

  if (t === "live_color") {
    const cols = {};
    (state.fx || []).forEach((_, i) => {
      cols[i] = { name: "", rgb: [r, g, b], w: wVal };
    });
    liveOverride.color = { kind: "widget", key: hex, targetMode: "all", cols };
    if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
  } else if (t === "recipe_a") {
    if (typeof setLiveRecipeColors === "function") {
      setLiveRecipeColors(hex, null, { skipUndo: !o.recordUndo, skipPersist: !o.isEnd, triggerFade: !!o.triggerFade });
    }
  } else if (t === "recipe_b") {
    if (typeof setLiveRecipeColors === "function") {
      setLiveRecipeColors(null, hex, { skipUndo: !o.recordUndo, skipPersist: !o.isEnd, triggerFade: !!o.triggerFade });
    }
  } else if (t === "sel_rgbw") {
    if (o.recordUndo && typeof pushUndo === "function") pushUndo();
    if (typeof applyRgbwToSelectedFixtures === "function") applyRgbwToSelectedFixtures(r, g, b, wVal);
  } else if (t.startsWith("gm_color:")) {
    const key = t.slice(9);
    const signedHue = hue > 180 ? Math.round(hue - 360) : Math.round(hue);
    if (typeof setGroupMasterFx === "function") setGroupMasterFx(key, { hue: signedHue, sat: Math.round(sat) }, !o.isEnd);
  } else {
    return false;
  }
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return true;
}

function drawCustomWidgetColorCanvas(cvEl, selX = -1, selY = -1) {
  if (!cvEl) return;
  const ctx = cvEl.getContext("2d");
  if (!ctx) return;
  const w = cvEl.width;
  const h = cvEl.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rad = Math.max(12, Math.min(cx, cy) - 5);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, w, h);

  // Draw 36-segment HSL color wheel (fast & crisp on mobile WebView)
  for (let deg = 0; deg < 360; deg += 10) {
    const a0 = (deg - 0.8) * Math.PI / 180;
    const a1 = (deg + 10.8) * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rad, a0, a1);
    ctx.closePath();
    ctx.fillStyle = `hsl(${deg}, 100%, 50%)`;
    ctx.fill();
  }
  const wg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
  wg.addColorStop(0, "rgba(255,255,255,1)");
  wg.addColorStop(0.28, "rgba(255,255,255,0.65)");
  wg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();

  if (selX >= 0 && selY >= 0) {
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(selX, selY, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(selX, selY, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function syncSingleCustomWidgetTile(tile) {
  if (!tile) return;
  const wKind = tile.dataset.widgetKind;
  const wTarget = tile.dataset.widgetTarget || "";
  if (wKind === "fader") {
    const st = readCustomWidgetFaderState(wTarget);
    const outEl = tile.querySelector(".cw-fader-val");
    if (outEl) outEl.textContent = st.text;
    const hTrack = tile.querySelector(".hfader-track");
    if (hTrack && typeof setHorizontalTrackVisual === "function") {
      setHorizontalTrackVisual(hTrack, st.norm * 1000, 1000);
    }
    const vTrack = tile.querySelector(".vfader-track");
    if (vTrack && typeof setVerticalTrackVisual === "function") {
      setVerticalTrackVisual(vTrack, Math.round(st.norm * 255));
    }
  } else if (wKind === "xy") {
    const cv = tile.querySelector("canvas");
    if (cv) drawCustomWidgetXyCanvas(cv, wTarget);
  }
}

function addCustomWidgetItem(kind, opts = null) {
  if (guardLiveLocked("Tambah Widget Custom")) return null;
  const pg = getActiveCustomPage();
  if ((pg.items || []).length >= 60) {
    showToast("Halaman Custom penuh (maks 60 item).", "warn");
    return null;
  }
  const o = (opts && typeof opts === "object") ? opts : {};
  const cleanKind = (kind === "xy" || kind === "color") ? kind : "fader";
  const target = (typeof o.target === "string" && o.target.trim())
    ? o.target.trim().slice(0, 64)
    : (cleanKind === "xy" ? "sel" : (cleanKind === "color" ? "live_color" : "master_dim"));
  const orient = (cleanKind === "fader" && o.orient === "v") ? "v" : "h";
  const defaultSz = cleanKind === "fader" ? (orient === "v" ? "1x2" : "4x1") : "2x2";
  const sz = ["1x1", "2x1", "2x2", "1x2", "4x1", "4x2"].includes(o.size) ? o.size : defaultSz;
  const lbl = (typeof o.label === "string" && o.label.trim())
    ? o.label.trim().slice(0, 34)
    : getDefaultCustomWidgetLabel(cleanKind, target);

  pushUndo();
  const newItem = {
    id: "wid_" + Date.now() + "_" + Math.floor(Math.random() * 999),
    pinKey: "widget:" + cleanKind,
    label: lbl,
    sub: "",
    color: "default",
    haloColor: "",
    iconKey: "",
    size: sz,
    span2: (sz === "4x1" || sz === "4x2"),
    customLabel: true,
    execMode: "",
    hotkeyCode: "",
    hotkeyLabel: "",
    widget: { kind: cleanKind, target, orient }
  };
  pg.items.push(newItem);
  persist();
  renderCustomBoard();
  showToast(`🎛 Widget "${lbl}" ditambahkan ke Tab Custom.`, "ok");
  return newItem;
}

function populateCustomWidgetAddModal(kind = null) {
  if (kind) _customWidgetAddKind = (kind === "xy" || kind === "color") ? kind : "fader";
  const k = _customWidgetAddKind;
  $$(".custom-widget-kind-btn").forEach((b) => {
    const on = b.dataset.wkind === k;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("btn-cyan", on);
  });
  const tSel = $("#customWidgetTargetSel");
  if (tSel) {
    tSel.innerHTML = "";
    getCustomWidgetTargetOptions(k).forEach((o) => tSel.add(new Option(o.label, o.value)));
  }
  const oWrap = $("#customWidgetOrientWrap");
  const oSel = $("#customWidgetOrientSel");
  const sSel = $("#customWidgetSizeSel");
  if (oWrap) oWrap.classList.toggle("hidden", k !== "fader");
  if (sSel) sSel.value = k === "fader" ? ((oSel && oSel.value === "v") ? "1x2" : "4x1") : "2x2";
  if ($("#customWidgetLabelInp") && tSel) {
    $("#customWidgetLabelInp").value = getDefaultCustomWidgetLabel(k, tSel.value);
  }
}

function openCustomWidgetAddModal() {
  if (guardLiveLocked("Tambah Widget")) return;
  const m = $("#customWidgetAddModal");
  if (!m) return;
  populateCustomWidgetAddModal("fader");
  m.classList.remove("hidden");
}

function closeCustomWidgetAddModal() {
  const m = $("#customWidgetAddModal");
  if (m) m.classList.add("hidden");
}

// CUSTOM_TILE_COLORS & STAGE_TILE_ICONS sekarang didefinisikan di 01c-state-runtime.js (anti-TDZ lintas 01d/05/12f/13)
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

function resetCustomEditSelection(keepModal = false) {
  customEditSelectedId = null;
  customMoveSourceId = null;
  if (!keepModal) closeCustomItemEditModal(false);
  syncCustomEditTileHighlights();
  syncCustomEditFloatingBar();
}

function resetCustomPickTarget() {
  customPickTargetDividerId = null;
  if (customPickMode) renderCustomPickTargetChips();
}

function onLeaveCustomTab() {
  customMoveSourceId = null;
  closeCustomItemEditModal();
  syncCustomEditFloatingBar();
}

function syncCustomEditTileHighlights() {
  const grid = $("#customBoardGrid");
  if (!grid) return;
  const isEdit = customEditMode && !liveLocked;
  grid.classList.toggle("is-move-active", isEdit && !!customMoveSourceId);
  grid.querySelectorAll("[data-item-id]").forEach((el) => {
    const id = el.dataset.itemId;
    const isSel = isEdit && !customMoveSourceId && id === customEditSelectedId;
    const isMov = isEdit && !!customMoveSourceId && id === customMoveSourceId;
    el.classList.toggle("is-edit-selected", isSel);
    el.classList.toggle("is-move-source", isMov);
    if (isEdit) el.setAttribute("aria-selected", String(isSel || isMov));
  });
}

function syncCustomEditFloatingBar() {
  const bar = $("#customEditActionBar");
  const selRow = $("#customEditActSelectRow");
  const moveRow = $("#customEditActMoveRow");
  const grid = $("#customBoardGrid");
  const isActiveEdit = (activeTab === "custom") && customEditMode && !liveLocked;
  const pg = getActiveCustomPage();

  if (!isActiveEdit) {
    if (bar) {
      bar.classList.add("hidden");
      bar.classList.remove("is-move-mode");
    }
    if (grid) {
      grid.classList.remove("has-floating-bar", "is-move-active");
    }
    document.body.classList.remove("custom-float-bar-open");
    return;
  }

  let moveItem = customMoveSourceId ? (pg.items || []).find((x) => x.id === customMoveSourceId) : null;
  if (customMoveSourceId && !moveItem) customMoveSourceId = null;
  let selItem = customEditSelectedId ? (pg.items || []).find((x) => x.id === customEditSelectedId) : null;
  if (customEditSelectedId && !selItem) customEditSelectedId = null;

  const showBar = !!(moveItem || selItem);
  if (bar) {
    bar.classList.toggle("hidden", !showBar);
    bar.classList.toggle("is-move-mode", !!moveItem);
  }
  if (grid) {
    grid.classList.toggle("has-floating-bar", showBar);
    grid.classList.toggle("is-move-active", !!moveItem);
  }
  document.body.classList.toggle("custom-float-bar-open", showBar);
  if (!showBar) return;

  if (moveItem) {
    if (selRow) selRow.classList.add("hidden");
    if (moveRow) moveRow.classList.remove("hidden");
    const srcNm = $("#customMoveSrcName");
    if (srcNm) srcNm.textContent = getCustomItemDisplayLabel(moveItem);
    const btnTop = $("#btnCustomMoveTop");
    if (btnTop) {
      const idx = pg.items.findIndex((x) => x.id === moveItem.id);
      btnTop.disabled = idx <= 0;
    }
  } else if (selItem) {
    if (moveRow) moveRow.classList.add("hidden");
    if (selRow) selRow.classList.remove("hidden");
    const isDiv = isCustomDividerItem(selItem);
    const isWid = isCustomWidgetItem(selItem);
    const actNm = $("#customEditActName");
    if (actNm) actNm.textContent = (isDiv ? "── " : "") + getCustomItemDisplayLabel(selItem);
    const btnMap = $("#btnCustomActMap");
    if (btnMap) btnMap.classList.toggle("hidden", isDiv || isWid);
  }
}

function startCustomTwoTapMove() {
  if (!customEditMode || liveLocked || !customEditSelectedId) return;
  const pg = getActiveCustomPage();
  const src = (pg.items || []).find((x) => x.id === customEditSelectedId);
  if (!src) return;
  customMoveSourceId = src.id;
  syncCustomEditTileHighlights();
  syncCustomEditFloatingBar();
}

function cancelCustomTwoTapMove() {
  if (!customMoveSourceId) return;
  customMoveSourceId = null;
  syncCustomEditTileHighlights();
  syncCustomEditFloatingBar();
}

function moveCustomSourceToTop() {
  if (!customEditMode || liveLocked || !customMoveSourceId) return;
  const pg = getActiveCustomPage();
  const srcIdx = (pg.items || []).findIndex((x) => x.id === customMoveSourceId);
  if (srcIdx <= 0) {
    cancelCustomTwoTapMove();
    return;
  }
  pushUndo();
  const [moved] = pg.items.splice(srcIdx, 1);
  pg.items.unshift(moved);
  customMoveSourceId = null;
  customEditSelectedId = moved.id;
  persist();
  renderCustomBoard();
  const sc = $("#ctrlScroll");
  if (sc) sc.scrollTop = 0;
  showToast(`📦 "${getCustomItemDisplayLabel(moved)}" dipindah ke paling atas.`, "ok");
}

function executeCustomTwoTapMove(targetItemId) {
  if (!customEditMode || liveLocked || !customMoveSourceId) return;
  const pg = getActiveCustomPage();
  const items = pg.items || [];
  const srcIdx = items.findIndex((x) => x.id === customMoveSourceId);
  const dstIdx = items.findIndex((x) => x.id === targetItemId);
  if (srcIdx < 0 || dstIdx < 0) {
    cancelCustomTwoTapMove();
    return;
  }
  if (srcIdx === dstIdx) {
    cancelCustomTwoTapMove();
    showToast("Pindah dibatalkan.", "info");
    return;
  }
  const srcItem = items[srcIdx];
  const dstItem = items[dstIdx];
  const srcName = getCustomItemDisplayLabel(srcItem);
  const dstName = getCustomItemDisplayLabel(dstItem);

  pushUndo();
  if (!isCustomDividerItem(srcItem) && isCustomDividerItem(dstItem)) {
    // Tombol dipindah ke garis pembatas -> masuk ke urutan terakhir grup divider tersebut
    const [moved] = items.splice(srcIdx, 1);
    const insIdx = getDividerGroupInsertIndex(items, dstItem.id);
    items.splice(insIdx, 0, moved);
    customMoveSourceId = null;
    customEditSelectedId = moved.id;
    persist();
    renderCustomBoard();
    showToast(`📦 "${srcName}" masuk ke akhir grup "${dstName}".`, "ok");
    return;
  }

  // Tombol -> Tombol, atau Divider -> Divider / Tombol: sisip tepat di posisi indeks tujuan
  const [moved] = items.splice(srcIdx, 1);
  items.splice(dstIdx, 0, moved);
  customMoveSourceId = null;
  customEditSelectedId = moved.id;
  persist();
  renderCustomBoard();
  showToast(`📦 "${srcName}" dipindah ke posisi "${dstName}".`, "ok");
}

function deleteSelectedCustomItem() {
  if (!customEditMode || liveLocked || !customEditSelectedId) return;
  const pg = getActiveCustomPage();
  const idx = (pg.items || []).findIndex((x) => x.id === customEditSelectedId);
  if (idx < 0) return;
  const removed = pg.items[idx];
  const lbl = getCustomItemDisplayLabel(removed);
  pushUndo();
  pg.items.splice(idx, 1);
  customEditSelectedId = null;
  customMoveSourceId = null;
  closeCustomItemEditModal();
  persist();
  renderCustomBoard();
  if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
  showToast(`🗑️ "${lbl}" dihapus dari ${pg.name}.`, "info", () => doUndo());
}

function openCustomItemEditModal(itemId) {
  if (liveLocked || !itemId) return;
  const pg = getActiveCustomPage();
  const item = (pg.items || []).find((x) => x.id === itemId);
  if (!item) return;
  customItemEditModalId = item.id;

  const modal = $("#customItemEditModal");
  if (!modal) return;
  const isDiv = isCustomDividerItem(item);
  const titleEl = $("#customItemEditTitle");
  const subEl = $("#customItemEditSub");
  const nameInp = $("#customItemEditNameInp");
  const colorsHost = $("#customItemEditColors");
  const sizeWrap = $("#customItemEditSizeWrap");
  const sizesHost = $("#customItemEditSizes");
  const kbdWrap = $("#customItemEditKbdWrap");
  const kbdLbl = $("#customItemEditKbdLbl");
  const btnClrKey = $("#btnCustomItemEditClearKey");

  if (titleEl) titleEl.textContent = isDiv ? "✏️ Edit Garis Pemisah" : "✏️ Edit Tombol Custom";
  if (subEl) subEl.textContent = isDiv
    ? "Ubah nama kelompok atau warna garis pembatas."
    : "Ubah nama, warna aksen, ukuran grid, atau shortcut keyboard.";
  if (nameInp) {
    nameInp.value = isDiv ? (item.label || "") : getCustomItemDisplayLabel(item);
    nameInp.placeholder = isDiv ? "Nama kelompok (kosong = garis polos)" : "Nama tombol";
  }

  const curCol = item.color || "default";
  if (colorsHost) {
    colorsHost.innerHTML = "";
    CUSTOM_TILE_COLORS.forEach((cObj) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "custom-color-dot no-pin" + (curCol === cObj.key ? " is-picked" : "");
      dot.style.backgroundColor = cObj.hex;
      dot.title = cObj.label;
      dot.setAttribute("aria-label", "Warna " + cObj.label);
      dot.onclick = () => {
        saveCustomItemEditModalName();
        pushUndo();
        item.color = cObj.key;
        persist();
        renderCustomBoard();
        openCustomItemEditModal(item.id);
      };
      colorsHost.appendChild(dot);
    });
  }

  if (sizeWrap) sizeWrap.classList.toggle("hidden", isDiv);
  if (!isDiv && sizesHost) {
    const curSz = resolveCustomTileSize(item);
    sizesHost.innerHTML = "";
    CUSTOM_TILE_SIZES.forEach((sObj) => {
      const sb = document.createElement("button");
      sb.type = "button";
      sb.className = "btn btn-xs no-pin" + (curSz === sObj.key ? " btn-cyan font-bold" : "");
      sb.textContent = sObj.label;
      sb.onclick = () => {
        saveCustomItemEditModalName();
        pushUndo();
        item.size = sObj.key;
        item.span2 = (sObj.key === "4x1" || sObj.key === "4x2");
        persist();
        renderCustomBoard();
        openCustomItemEditModal(item.id);
      };
      sizesHost.appendChild(sb);
    });
  }

  const haloWrap = $("#customItemEditHaloWrap");
  const haloHost = $("#customItemEditHaloColors");
  if (haloWrap) haloWrap.classList.toggle("hidden", isDiv);
  if (!isDiv && haloHost && typeof CUSTOM_TILE_COLORS !== "undefined") {
    const curHalo = typeof normalizeHaloColor === "function" ? normalizeHaloColor(item.haloColor) : "";
    haloHost.innerHTML = "";
    CUSTOM_TILE_COLORS.forEach((cObj) => {
      const hKey = cObj.key === "default" ? "" : cObj.key;
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "custom-color-dot no-pin" + (curHalo === hKey ? " is-picked" : "");
      dot.style.backgroundColor = hKey ? cObj.hex : "transparent";
      dot.style.borderStyle = hKey ? "solid" : "dashed";
      dot.title = hKey ? ("Halo " + cObj.label) : "Tanpa Halo";
      dot.setAttribute("aria-label", hKey ? ("Halo " + cObj.label) : "Tanpa Halo");
      dot.onclick = () => {
        saveCustomItemEditModalName();
        pushUndo();
        item.haloColor = hKey;
        persist();
        renderCustomBoard();
        openCustomItemEditModal(item.id);
      };
      haloHost.appendChild(dot);
    });
  }

  const iconWrap = $("#customItemEditIconWrap");
  const iconsHost = $("#customItemEditIcons");
  if (iconWrap) iconWrap.classList.toggle("hidden", isDiv);
  if (!isDiv && iconsHost && typeof STAGE_TILE_ICONS !== "undefined") {
    const curIco = typeof normalizeStageIconKey === "function" ? normalizeStageIconKey(item.iconKey) : "";
    iconsHost.innerHTML = "";
    STAGE_TILE_ICONS.forEach((ic) => {
      const ib = document.createElement("button");
      ib.type = "button";
      ib.className = "btn btn-xs no-pin" + (curIco === ic.key ? " btn-cyan font-bold" : "");
      ib.textContent = ic.glyph || "Polos";
      ib.title = ic.label;
      ib.onclick = () => {
        saveCustomItemEditModalName();
        pushUndo();
        item.iconKey = ic.key;
        persist();
        renderCustomBoard();
        openCustomItemEditModal(item.id);
      };
      iconsHost.appendChild(ib);
    });
  }

  const execWrap = $("#customItemEditExecWrap");
  const execHost = $("#customItemEditExecModes");
  const isWidgetTile = !isDiv && isCustomWidgetItem(item);
  const isCueTile = !isDiv && !isWidgetTile && item.pinKey && item.pinKey.startsWith("cuebtn:");
  if (execWrap) execWrap.classList.toggle("hidden", !isCueTile);
  if (isCueTile && execHost) {
    const curExec = item.execMode || "";
    execHost.innerHTML = "";
    [
      ["", "Ikut Cue"],
      ["toggle", "Toggle"],
      ["flash", "⚡ Flash"],
      ["timed_flash", "⚡~ Timed"],
      ["swop", "☀ Swop"],
      ["temp", "🎚 Temp"],
      ["preload", "🛡 Preload"]
    ].forEach(([ek, elbl]) => {
      const eb = document.createElement("button");
      eb.type = "button";
      eb.className = "btn btn-xs no-pin" + (curExec === ek ? " btn-acc font-bold" : "");
      eb.textContent = elbl;
      eb.onclick = () => {
        saveCustomItemEditModalName();
        pushUndo();
        item.execMode = ek;
        persist();
        renderCustomBoard();
        openCustomItemEditModal(item.id);
      };
      execHost.appendChild(eb);
    });
  }

  const widWrap = $("#customItemEditWidgetWrap");
  const widTargetSel = $("#customItemEditWidgetTarget");
  const widOrientRow = $("#customItemEditWidgetOrientRow");
  if (widWrap) widWrap.classList.toggle("hidden", !isWidgetTile);
  if (isWidgetTile && widTargetSel) {
    const wCfg = item.widget || { kind: item.pinKey.slice(7), target: "", orient: "h" };
    item.widget = wCfg;
    widTargetSel.innerHTML = "";
    getCustomWidgetTargetOptions(wCfg.kind).forEach((o) => widTargetSel.add(new Option(o.label, o.value)));
    if (Array.from(widTargetSel.options).some((o) => o.value === wCfg.target)) widTargetSel.value = wCfg.target;
    widTargetSel.onchange = () => {
      saveCustomItemEditModalName();
      pushUndo();
      item.widget.target = widTargetSel.value;
      persist();
      renderCustomBoard();
    };
    if (widOrientRow) widOrientRow.classList.toggle("hidden", wCfg.kind !== "fader");
    if (wCfg.kind === "fader") {
      const btnH = $("#btnCustomEditWidgetH");
      const btnV = $("#btnCustomEditWidgetV");
      if (btnH) {
        btnH.setAttribute("aria-pressed", String(wCfg.orient !== "v"));
        btnH.classList.toggle("btn-cyan", wCfg.orient !== "v");
        btnH.onclick = () => {
          pushUndo();
          item.widget.orient = "h";
          if (item.size === "1x2") item.size = "4x1";
          persist(); renderCustomBoard(); openCustomItemEditModal(item.id);
        };
      }
      if (btnV) {
        btnV.setAttribute("aria-pressed", String(wCfg.orient === "v"));
        btnV.classList.toggle("btn-cyan", wCfg.orient === "v");
        btnV.onclick = () => {
          pushUndo();
          item.widget.orient = "v";
          if (item.size === "4x1" || item.size === "2x1") item.size = "1x2";
          persist(); renderCustomBoard(); openCustomItemEditModal(item.id);
        };
      }
    }
  }

  if (kbdWrap) kbdWrap.classList.toggle("hidden", isDiv || isWidgetTile);
  if (!isDiv) {
    if (kbdLbl) {
      kbdLbl.textContent = item.hotkeyLabel ? `⌨️ Shortcut: [${item.hotkeyLabel}]` : "⌨️ Belum ada shortcut";
    }
    if (btnClrKey) btnClrKey.classList.toggle("hidden", !item.hotkeyCode);
  }

  modal.classList.remove("hidden");
}

function saveCustomItemEditModalName() {
  if (!customItemEditModalId) return;
  const pg = getActiveCustomPage();
  const item = (pg.items || []).find((x) => x.id === customItemEditModalId);
  const nameInp = $("#customItemEditNameInp");
  if (!item || !nameInp) return;
  const isDiv = isCustomDividerItem(item);
  const clean = nameInp.value.trim().slice(0, 34);
  const nextLabel = isDiv ? clean : (clean || item.label);
  if (nextLabel !== item.label) {
    pushUndo();
    item.label = nextLabel;
    item.customLabel = true;
    persist();
    renderCustomBoard();
  }
}

function closeCustomItemEditModal(saveName = true) {
  const modal = $("#customItemEditModal");
  if (modal && !modal.classList.contains("hidden")) {
    if (saveName) saveCustomItemEditModalName();
    modal.classList.add("hidden");
  }
  customItemEditModalId = null;
}

function renderCustomBoard() {
  if (liveLocked && kbdRuntime.learnTarget) cancelKbdLearn();
  if (kbdRuntime.learnTarget && kbdRuntime.learnTarget.kind === "item" && !getLearnTargetItem(kbdRuntime.learnTarget)) {
    cancelKbdLearn();
  }
  syncCustomBarFoldUI();
  syncCustomKbdStatusUI();

  const pg = getActiveCustomPage();
  if (customItemEditModalId && !(pg.items || []).some((x) => x.id === customItemEditModalId)) {
    closeCustomItemEditModal(false);
  }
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
  if (!isEdit) {
    customEditSelectedId = null;
    customMoveSourceId = null;
    closeCustomItemEditModal();
  }
  if ($("#btnCustomEditMode")) {
    $("#btnCustomEditMode").setAttribute("aria-pressed", String(isEdit));
    $("#btnCustomEditMode").textContent = isEdit ? "✓ Selesai Atur" : "✎ Atur Susunan";
  }
  $$(".custom-edit-ctrl").forEach((el) => el.classList.toggle("hidden", liveLocked));

  const sc = $("#ctrlScroll");
  const savedScrollTop = (activeTab === "custom" && sc) ? sc.scrollTop : null;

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

  const handleEditItemClick = (itemId) => {
    if (customMoveSourceId) {
      executeCustomTwoTapMove(itemId);
      return;
    }
    customEditSelectedId = (customEditSelectedId === itemId) ? null : itemId;
    syncCustomEditTileHighlights();
    syncCustomEditFloatingBar();
  };

  pg.items.forEach((item) => {
    const colKey = item.color || "default";
    const tintCls = colKey !== "default" ? (" tint-" + colKey) : "";

    if (isCustomDividerItem(item)) {
      curSubGrid = null;
      const divEl = document.createElement("div");
      const selCls = (isEdit && !customMoveSourceId && customEditSelectedId === item.id) ? " is-edit-selected" : "";
      const moveCls = (isEdit && customMoveSourceId === item.id) ? " is-move-source" : "";
      divEl.className = "custom-divider"
        + (colKey !== "default" ? (" div-tint-" + colKey) : "")
        + (isEdit ? (" is-edit-divider" + selCls + moveCls) : "");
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
      if (isEdit) {
        divEl.setAttribute("role", "button");
        divEl.onclick = () => handleEditItemClick(item.id);
      }
      gridFrag.appendChild(divEl);
      return;
    }

    const active = !isEdit && isCustomPinActive(item.pinKey);
    const szKey = resolveCustomTileSize(item);
    const displayLabel = getCustomItemDisplayLabel(item);
    const cueFound = item.pinKey.startsWith("cuebtn:") ? findCueButtonAnywhere(item.pinKey.slice(7)) : null;
    const macFound = item.pinKey.startsWith("macro:") && typeof findLiveMacroById === "function" ? findLiveMacroById(item.pinKey.slice(6)) : null;
    const cueExecMode = (cueFound && cueFound.btn) ? resolveCustomCueExecMode(item, cueFound.btn) : "";
    const tileHaloHex = typeof resolveHaloColorHex === "function"
      ? resolveHaloColorHex(item.haloColor || (cueFound && cueFound.btn && cueFound.btn.haloColor) || (macFound && macFound.haloColor) || "")
      : "";
    const tileIconGlyph = typeof getStageIconGlyph === "function"
      ? getStageIconGlyph(item.iconKey || (cueFound && cueFound.btn && cueFound.btn.iconKey) || (macFound && macFound.iconKey) || "")
      : "";

    // Interactive Touch Widgets (Live Fader / XY Pad 2D / Color Wheel — Direct Engine API!)
    if (!isEdit && isCustomWidgetItem(item)) {
      const wCfg = item.widget || { kind: item.pinKey.slice(7), target: "master_dim", orient: "h" };
      const wKind = wCfg.kind || item.pinKey.slice(7);
      const wTarget = wCfg.target || (wKind === "xy" ? "sel" : (wKind === "color" ? "live_color" : "master_dim"));
      const tile = document.createElement("div");
      tile.className = `custom-tile is-widget-tile is-widget-${wKind} sz-${szKey}${tintCls}${tileHaloHex ? " has-halo" : ""}`;
      if (tileHaloHex) tile.style.setProperty("--tile-halo", tileHaloHex);
      tile.dataset.pinKey = item.pinKey;
      tile.dataset.itemId = item.id;
      tile.dataset.widgetKind = wKind;
      tile.dataset.widgetTarget = wTarget;
      if (wKind === "fader") tile.dataset.midiTarget = wTarget;

      const hdr = document.createElement("div");
      hdr.className = "flex items-center justify-between gap-1 w-full";
      const lblSpan = document.createElement("span");
      lblSpan.className = "text-[10.5px] font-bold leading-tight truncate flex-1 text-left";
      const wIcon = tileIconGlyph || (wKind === "xy" ? "🎯" : (wKind === "color" ? "🎨" : "🎚"));
      lblSpan.textContent = `${wIcon} ${displayLabel}`;
      hdr.appendChild(lblSpan);

      if (wKind === "fader") {
        const st = readCustomWidgetFaderState(wTarget);
        const valSpan = document.createElement("span");
        valSpan.className = "cw-fader-val text-[10px] font-mono font-bold shrink-0";
        valSpan.textContent = st.text;
        hdr.appendChild(valSpan);
        tile.appendChild(hdr);

        if (wCfg.orient === "v") {
          tile.classList.add("is-widget-vertical");
          const vTrack = document.createElement("div");
          vTrack.className = "vfader-track cw-vtrack no-pin";
          vTrack.innerHTML = '<div class="vfader-groove"></div><div class="vfader-fill"></div><div class="vfader-cap"></div>';
          if (typeof setVerticalTrackVisual === "function") setVerticalTrackVisual(vTrack, Math.round(st.norm * 255));
          if (typeof bindVerticalFaderTrack === "function") {
            let lastNorm = st.norm;
            bindVerticalFaderTrack(vTrack, 0, null, (v) => {
              if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
              if (typeof lockMode !== "undefined" && lockMode === "full") return;
              const norm = clamp(v / 255, 0, 1);
              lastNorm = norm;
              if (typeof setVerticalTrackVisual === "function") setVerticalTrackVisual(vTrack, v);
              applyCustomWidgetFaderValue(wTarget, norm, { isEnd: false });
              valSpan.textContent = readCustomWidgetFaderState(wTarget).text;
            }, () => {
              if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
              if (typeof lockMode !== "undefined" && lockMode === "full") return;
              applyCustomWidgetFaderValue(wTarget, lastNorm, { isEnd: true });
              valSpan.textContent = readCustomWidgetFaderState(wTarget).text;
            });
          }
          tile.appendChild(vTrack);
        } else {
          const hTrack = document.createElement("div");
          hTrack.className = "hfader-track hcol-cyan cw-htrack no-pin w-full";
          hTrack.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
          if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(hTrack, st.norm * 1000, 1000);
          if (typeof bindHorizontalFaderTrack === "function") {
            let lastNorm = st.norm;
            bindHorizontalFaderTrack(hTrack, 1000, 0, null, (v) => {
              if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
              if (typeof lockMode !== "undefined" && lockMode === "full") return;
              const norm = clamp(v / 1000, 0, 1);
              lastNorm = norm;
              if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(hTrack, v, 1000);
              applyCustomWidgetFaderValue(wTarget, norm, { isEnd: false });
              valSpan.textContent = readCustomWidgetFaderState(wTarget).text;
            }, () => {
              if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
              if (typeof lockMode !== "undefined" && lockMode === "full") return;
              applyCustomWidgetFaderValue(wTarget, lastNorm, { isEnd: true });
              valSpan.textContent = readCustomWidgetFaderState(wTarget).text;
            }, { noTapJump: true });
          }
          tile.appendChild(hTrack);
        }
      } else if (wKind === "xy") {
        const homeBtn = document.createElement("button");
        homeBtn.type = "button";
        homeBtn.className = "btn btn-xs px-1 py-0 no-pin text-[9.5px] shrink-0";
        homeBtn.textContent = "⌖";
        homeBtn.title = "Kembalikan ke Tengah (128, 108)";
        homeBtn.onclick = (e) => {
          e.stopPropagation();
          if (typeof lockMode !== "undefined" && lockMode === "full") return;
          if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
          applyCustomWidgetXyValue(wTarget, 127.5, 108, { recordUndo: true, isEnd: true });
          drawCustomWidgetXyCanvas(cv, wTarget);
        };
        hdr.appendChild(homeBtn);
        tile.appendChild(hdr);

        const cv = document.createElement("canvas");
        cv.width = 160;
        cv.height = 110;
        cv.className = "cw-xy-canvas no-pin";
        drawCustomWidgetXyCanvas(cv, wTarget);
        let dragging = false;
        let undoDone = false;
        const handlePtr = (e, isEnd) => {
          const rect = cv.getBoundingClientRect();
          const pad = 8;
          const sx = rect.width > 0 ? (cv.width / rect.width) : 1;
          const sy = rect.height > 0 ? (cv.height / rect.height) : 1;
          const cx = (e.clientX - rect.left) * sx;
          const cy = (e.clientY - rect.top) * sy;
          const pw = Math.max(1, cv.width - pad * 2);
          const ph = Math.max(1, cv.height - pad * 2);
          const pan = clamp(((cx - pad) / pw) * 255, 0, 255);
          const tilt = clamp(((cy - pad) / ph) * 255, 0, 255);
          applyCustomWidgetXyValue(wTarget, pan, tilt, { recordUndo: !undoDone, isEnd });
          undoDone = true;
          drawCustomWidgetXyCanvas(cv, wTarget);
        };
        cv.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
        cv.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
        cv.addEventListener("pointerdown", (e) => {
          if (typeof lockMode !== "undefined" && lockMode === "full") return;
          if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
          dragging = true;
          undoDone = false;
          try { cv.setPointerCapture(e.pointerId); } catch (_) {}
          handlePtr(e, false);
        });
        cv.addEventListener("pointermove", (e) => { if (dragging) handlePtr(e, false); });
        const stopPtr = (e) => { if (!dragging) return; dragging = false; handlePtr(e, true); };
        cv.addEventListener("pointerup", stopPtr);
        cv.addEventListener("pointercancel", () => { dragging = false; });
        tile.appendChild(cv);
      } else {
        // widget:color
        const clrBtn = document.createElement("button");
        clrBtn.type = "button";
        clrBtn.className = "btn btn-xs px-1 py-0 no-pin text-[9.5px] shrink-0";
        clrBtn.textContent = "⚪";
        clrBtn.title = "Putih / Reset Warna";
        clrBtn.onclick = (e) => {
          e.stopPropagation();
          if (typeof lockMode !== "undefined" && lockMode === "full") return;
          if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
          applyCustomWidgetColorValue(wTarget, 0, 0, 100, { recordUndo: true, isEnd: true, triggerFade: true });
          drawCustomWidgetColorCanvas(cv, cv.width * 0.5, cv.height * 0.5);
        };
        hdr.appendChild(clrBtn);
        tile.appendChild(hdr);

        const cv = document.createElement("canvas");
        cv.width = 128;
        cv.height = 110;
        cv.className = "cw-color-canvas no-pin";
        drawCustomWidgetColorCanvas(cv, -1, -1);
        let dragging = false;
        let dragPid = null;
        const handleColorPtr = (e, recordUndo, isEnd) => {
          const rect = cv.getBoundingClientRect();
          const sx = rect.width > 0 ? (cv.width / rect.width) : 1;
          const sy = rect.height > 0 ? (cv.height / rect.height) : 1;
          const cx = (e.clientX - rect.left) * sx;
          const cy = (e.clientY - rect.top) * sy;
          const midX = cv.width * 0.5;
          const midY = cv.height * 0.5;
          const rad = Math.max(12, Math.min(midX, midY) - 5);
          const dx = cx - midX;
          const dy = cy - midY;
          const dist = Math.hypot(dx, dy);
          const clampDist = Math.min(dist, rad);
          const ang = Math.atan2(dy, dx);
          const hueDeg = ((ang * 180 / Math.PI) + 360) % 360;
          const satPct = clamp((clampDist / rad) * 100, 0, 100);
          applyCustomWidgetColorValue(wTarget, hueDeg, satPct, 50, { recordUndo, isEnd, triggerFade: false });
          drawCustomWidgetColorCanvas(cv, midX + Math.cos(ang) * clampDist, midY + Math.sin(ang) * clampDist);
        };
        cv.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
        cv.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
        cv.addEventListener("pointerdown", (e) => {
          if (typeof lockMode !== "undefined" && lockMode === "full") return;
          if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) return;
          dragging = true;
          dragPid = e.pointerId;
          try { cv.setPointerCapture(e.pointerId); } catch (_) {}
          handleColorPtr(e, true, false);
        });
        cv.addEventListener("pointermove", (e) => { if (dragging && (dragPid === null || e.pointerId === dragPid)) handleColorPtr(e, false, false); });
        const stopCol = (e) => { if (!dragging || (dragPid !== null && e.pointerId !== dragPid)) return; dragging = false; dragPid = null; handleColorPtr(e, false, true); };
        cv.addEventListener("pointerup", stopCol);
        cv.addEventListener("pointercancel", () => { dragging = false; dragPid = null; });
        tile.appendChild(cv);
      }

      ensureSubGrid().appendChild(tile);
      return;
    }

    // Inline Temp Fader Tile di Tab Custom (nyaman digeser langsung di layar HP 6 inci!)
    if (!isEdit && cueFound && cueFound.btn && cueExecMode === "temp") {
      const btnId = cueFound.btn.id;
      const curPct = clamp(Math.round((cueTempValues && cueTempValues[btnId]) || 0), 0, 100);
      const tile = document.createElement("div");
      tile.className = `custom-tile is-temp-tile sz-${szKey}${tintCls}${tileHaloHex ? " has-halo" : ""}${curPct > 0 ? " is-active" : ""}`;
      if (tileHaloHex) tile.style.setProperty("--tile-halo", tileHaloHex);
      tile.dataset.pinKey = item.pinKey;
      tile.dataset.itemId = item.id;
      tile.dataset.tempBtn = btnId;
      tile.setAttribute("aria-pressed", String(curPct > 0));

      const topRow = document.createElement("div");
      topRow.className = "flex items-center justify-between gap-1 w-full";
      const t1 = document.createElement("span");
      t1.className = "text-[11px] font-bold leading-tight truncate flex-1 text-left";
      t1.textContent = (tileIconGlyph ? (tileIconGlyph + " ") : "🎚 ") + displayLabel;
      const pctBtn = document.createElement("button");
      pctBtn.type = "button";
      pctBtn.className = "cue-temp-pct no-pin shrink-0";
      pctBtn.dataset.tempBtn = btnId;
      pctBtn.textContent = curPct + "%";
      pctBtn.onclick = (e) => {
        e.stopPropagation();
        const nowP = (cueTempValues && cueTempValues[btnId]) || 0;
        setCueTempFader(btnId, nowP > 0 ? 0 : 100);
        if (typeof flushArtNetNow === "function") flushArtNetNow();
      };
      topRow.append(t1, pctBtn);

      const track = document.createElement("div");
      track.className = "hfader-track hcol-cyan cue-temp-track no-pin w-full";
      track.dataset.tempBtn = btnId;
      track.dataset.val = String(curPct);
      track.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
      setHorizontalTrackVisual(track, curPct, 100);
      if (typeof bindHorizontalFaderTrack === "function") {
        bindHorizontalFaderTrack(track, 100, 0, null, (v) => {
          setCueTempFader(btnId, v);
          if (typeof flushArtNetNow === "function") flushArtNetNow();
        }, null, { noTapJump: true });
      }

      tile.append(topRow, track);
      if (item.hotkeyLabel) {
        const hk = document.createElement("span");
        hk.className = "custom-hk-badge";
        hk.textContent = `[${item.hotkeyLabel}]`;
        tile.appendChild(hk);
      }
      ensureSubGrid().appendChild(tile);
      return;
    }

    const tile = document.createElement("button");
    tile.type = "button";
    const isToggle = isCustomPinToggleable(item.pinKey);
    let isHeldNow = false;
    if (!isEdit) {
      kbdRuntime.activeHeldCodes.forEach((v) => { if (v && v.itemId === item.id) isHeldNow = true; });
    }
    const selCls = (isEdit && !customMoveSourceId && customEditSelectedId === item.id) ? " is-edit-selected" : "";
    const moveCls = (isEdit && customMoveSourceId === item.id) ? " is-move-source" : "";
    tile.className = `custom-tile sz-${szKey}${isToggle ? " is-toggle-tile" : ""}${tintCls}${tileHaloHex ? " has-halo" : ""}${active ? " is-active" : ""}${isHeldNow ? " is-key-held" : ""}${isEdit ? (" is-edit-tile" + selCls + moveCls) : ""}`;
    if (tileHaloHex) tile.style.setProperty("--tile-halo", tileHaloHex);
    tile.dataset.pinKey = item.pinKey;
    tile.dataset.itemId = item.id;
    tile.setAttribute("aria-pressed", String(isEdit ? false : active));
    if (isEdit) {
      tile.setAttribute("aria-selected", String(customEditSelectedId === item.id || customMoveSourceId === item.id));
    }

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
    const execPrefix = tileIconGlyph
      ? (tileIconGlyph + " ")
      : (cueExecMode === "swop" ? "☀ " : (cueExecMode === "timed_flash" ? "⚡~ " : (cueExecMode === "preload" ? "🛡 " : ((cueExecMode === "temp" && isEdit) ? "🎚 " : ""))));
    t1.textContent = execPrefix + displayLabel;
    tile.appendChild(t1);

    const effectiveSub = item.sub || (cueExecMode === "swop" ? "Swop Solo" : (cueExecMode === "timed_flash" ? "Timed Flash" : (cueExecMode === "preload" ? "Preload" : (cueExecMode === "temp" ? "Temp Fader" : ""))));
    if (effectiveSub && szKey !== "1x1") {
      const t2 = document.createElement("span");
      t2.className = "text-[10px] t-mute font-normal truncate w-full";
      t2.textContent = effectiveSub;
      tile.appendChild(t2);
    }

    if (item.hotkeyLabel) {
      const hk = document.createElement("span");
      hk.className = "custom-hk-badge";
      hk.textContent = `[${item.hotkeyLabel}]`;
      tile.appendChild(hk);
    }

    if (!isEdit) {
      if (item.pinKey.startsWith("impact:")) {
        tile.classList.add("is-impact-tile");
        bindLiveImpactButtonEvents(tile, item.pinKey.slice(7));
      } else if (item.pinKey.startsWith("flash:")) {
        tile.classList.add("is-impact-tile");
        bindFlashButtonEvents(tile, item.pinKey.slice(6));
      } else if (cueFound && cueFound.btn && cueExecMode === "swop") {
        bindCueSwopButtonEvents(tile, cueFound.btn.id);
      } else if (cueFound && cueFound.btn && cueExecMode === "timed_flash") {
        bindCueTimedFlashButtonEvents(tile, cueFound.btn.id);
      } else if (cueFound && cueFound.btn && cueExecMode === "flash") {
        bindCueFlashButtonEvents(tile, cueFound.btn.id, false);
      } else if (cueFound && cueFound.btn && cueExecMode === "preload") {
        bindFastLiveTap(tile, () => {
          toggleCueButton(cueFound.btn.id, "preload");
          syncCustomBoardActiveStates();
        }, { mode: "tap", inCustomBoard: true });
      } else if (cueFound && cueFound.btn) {
        bindFastLiveTap(tile, () => {
          toggleCueButton(cueFound.btn.id, cueExecMode);
          syncCustomBoardActiveStates();
        }, { mode: "tap", inCustomBoard: true });
      } else {
        bindFastLiveTap(tile, () => {
          executeCustomPin(item.pinKey);
          syncCustomBoardActiveStates();
        }, { mode: "tap", inCustomBoard: true });
      }
    } else {
      tile.onclick = () => handleEditItemClick(item.id);
    }
    ensureSubGrid().appendChild(tile);
  });
  grid.appendChild(gridFrag);

  if (savedScrollTop !== null && sc) {
    sc.scrollTop = savedScrollTop;
  }
  syncCustomEditFloatingBar();
  if (customPickMode) renderCustomPickTargetChips();
  if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive() && typeof refreshMidiMapBadges === "function") {
    refreshMidiMapBadges();
  }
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
  pendingConflict: null,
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
    if (kbdRuntime.learnTarget) syncCustomKbdMapModalUI();
    if (customEditMode) renderCustomBoard();
    if (kbdRuntime.testerMounted) updateKeyboardTesterConnStatus();
  } else {
    syncCustomKbdStatusUI();
    if (kbdRuntime.learnTarget) syncCustomKbdMapModalUI();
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
    btnWake.disabled = !!liveLocked;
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
    const useModal = !!$("#customKbdMapModal");
    const activeLearn = !!kbdRuntime.learnTarget && !useModal;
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

const GLOBAL_SYSTEM_SHORTCUTS = {
  ShiftLeft: "Shortcut Global / Modifier Sistem (Shift · Blackout / Redo)",
  ShiftRight: "Shortcut Global / Modifier Sistem (Shift · Blackout / Redo)",
  ControlLeft: "Modifier Sistem (Ctrl · Undo / Redo)",
  ControlRight: "Modifier Sistem (Ctrl · Undo / Redo)",
  AltLeft: "Modifier Sistem (Alt · Sistem)",
  AltRight: "Modifier Sistem (Alt · Sistem)",
  MetaLeft: "Tombol Sistem OS (Win / Cmd)",
  MetaRight: "Tombol Sistem OS (Win / Cmd)",
  OSLeft: "Tombol Sistem OS (Win / Cmd)",
  OSRight: "Tombol Sistem OS (Win / Cmd)",
  Tab: "Navigasi Fokus Sistem (Tab)",
  F5: "Shortcut Browser/Sistem (F5 · Reload)",
  F11: "Shortcut Browser/Sistem (F11 · Fullscreen)",
  F12: "Shortcut Browser/Sistem (F12 · DevTools)"
};

function getGlobalSystemShortcutConflict(code, ev = null) {
  if (!code) return null;
  if (GLOBAL_SYSTEM_SHORTCUTS[code]) return GLOBAL_SYSTEM_SHORTCUTS[code];
  if (ev && (ev.ctrlKey || ev.metaKey || ev.altKey)) {
    if ((ev.ctrlKey || ev.metaKey) && code === "KeyZ") {
      return ev.shiftKey ? "Shortcut Global Aplikasi (Ctrl+Shift+Z · Redo)" : "Shortcut Global Aplikasi (Ctrl+Z · Undo)";
    }
    if ((ev.ctrlKey || ev.metaKey) && code === "KeyY") {
      return "Shortcut Global Aplikasi (Ctrl+Y · Redo)";
    }
    return "Kombinasi Modifier Sistem (Ctrl / Alt / Meta)";
  }
  return null;
}

function getLearnTargetItem(tgt) {
  if (!tgt || tgt.kind !== "item") return null;
  const pg = (state.customPages || []).find((p) => p.id === tgt.pageId) || getActiveCustomPage();
  const item = (pg.items || []).find((it) => it.id === tgt.itemId) || null;
  return item ? { pg, item } : null;
}

function findCustomKeyConflict(code, tgt) {
  if (!code || !tgt) return null;
  const cfg = ensureCustomKbdState();
  if (tgt.kind !== "wake" && cfg.wakeKeyCode && cfg.wakeKeyCode === code) {
    return {
      type: "wake",
      label: "⚡ Wake Key",
      pageId: null,
      pageName: "Global",
      itemId: null,
      isSamePage: true
    };
  }
  const activePg = (tgt.pageId && (state.customPages || []).find((p) => p.id === tgt.pageId)) || getActiveCustomPage();
  const orderedPages = [activePg].concat((state.customPages || []).filter((p) => p && p.id !== activePg.id));
  for (let pIdx = 0; pIdx < orderedPages.length; pIdx++) {
    const pg = orderedPages[pIdx];
    if (!pg || !Array.isArray(pg.items)) continue;
    for (let i = 0; i < pg.items.length; i++) {
      const it = pg.items[i];
      if (!it || isCustomDividerItem(it) || it.hotkeyCode !== code) continue;
      if (tgt.kind === "item" && it.id === tgt.itemId && pg.id === activePg.id) continue;
      return {
        type: "item",
        pageId: pg.id,
        pageName: pg.name,
        itemId: it.id,
        label: getCustomItemDisplayLabel(it),
        isSamePage: pg.id === activePg.id
      };
    }
  }
  return null;
}

function syncCustomKbdMapModalUI() {
  const modal = $("#customKbdMapModal");
  if (!modal) return;
  const tgt = kbdRuntime.learnTarget;
  if (!tgt) {
    modal.classList.add("hidden");
    return;
  }

  const cfg = ensureCustomKbdState();
  const titleEl = $("#customKbdMapTitle");
  const targetEl = $("#customKbdMapTarget");
  const connHint = $("#customKbdMapConnHint");
  const confBox = $("#customKbdConflictBox");
  const confMsg = $("#customKbdConflictMsg");
  const btnTakeover = $("#btnCustomKbdTakeover");
  const curRow = $("#customKbdMapCurrentRow");
  const curTxt = $("#customKbdMapCurrentTxt");

  let curCode = "";
  let curLabel = "";
  if (tgt.kind === "wake") {
    if (titleEl) titleEl.textContent = "⚡ Atur Wake Key";
    if (targetEl) targetEl.textContent = "Tuts khusus bangunkan keyboard Bluetooth (tanpa memicu lampu)";
    curCode = cfg.wakeKeyCode || "";
    curLabel = cfg.wakeKeyLabel || "";
  } else {
    const found = getLearnTargetItem(tgt);
    const lbl = found ? getCustomItemDisplayLabel(found.item) : "Tombol Custom";
    if (titleEl) titleEl.textContent = "⌨️ Mapping Keyboard";
    if (targetEl) targetEl.textContent = `Target: "${lbl}"`;
    curCode = found && found.item.hotkeyCode ? found.item.hotkeyCode : "";
    curLabel = found && found.item.hotkeyLabel ? found.item.hotkeyLabel : "";
  }

  if (connHint) connHint.classList.toggle("hidden", isPhysicalKeyboardConnected());

  if (curRow) {
    curRow.classList.toggle("hidden", !curCode);
    if (curCode && curTxt) curTxt.textContent = `Key saat ini: [${curLabel || curCode}]`;
  }

  const conf = kbdRuntime.pendingConflict;
  if (confBox) {
    confBox.classList.toggle("hidden", !conf);
    confBox.classList.toggle("is-system", !!(conf && conf.type === "system"));
  }
  if (conf && confMsg) {
    if (conf.type === "system") {
      confMsg.textContent = `⚠️ [${conf.shortLabel}] bentrok dengan ${conf.reason}. Pilih tuts lain agar tidak double-trigger.`;
    } else if (conf.type === "wake") {
      confMsg.textContent = `⚠️ [${conf.shortLabel}] sudah dipakai sebagai ⚡ Wake Key global.`;
    } else if (conf.isSamePage) {
      confMsg.textContent = `⚠️ [${conf.shortLabel}] sudah dipakai oleh "${conf.label}".`;
    } else {
      confMsg.textContent = `⚠️ [${conf.shortLabel}] sudah dipakai oleh "${conf.label}" di "${conf.pageName}".`;
    }
  }
  if (btnTakeover) {
    btnTakeover.classList.toggle("hidden", !(conf && conf.type !== "system"));
  }

  modal.classList.remove("hidden");
}

function startKbdLearn(targetObj) {
  if (liveLocked) {
    showToast("🔒 Live Lock aktif — tidak bisa mengubah mapping keyboard.", "warn");
    return;
  }
  if (!targetObj) return;
  const normalizedTarget = Object.assign({}, targetObj);
  if (normalizedTarget.kind === "item" && !normalizedTarget.pageId) {
    normalizedTarget.pageId = getActiveCustomPage().id;
  }
  kbdRuntime.learnTarget = normalizedTarget;
  kbdRuntime.pendingConflict = null;
  syncCustomKbdStatusUI();
  syncCustomKbdMapModalUI();
}

function cancelKbdLearn() {
  const hadLearn = !!kbdRuntime.learnTarget || !!kbdRuntime.pendingConflict;
  kbdRuntime.learnTarget = null;
  kbdRuntime.pendingConflict = null;
  syncCustomKbdMapModalUI();
  if (!hadLearn) return;
  syncCustomKbdStatusUI();
}

function clearCurrentLearnTargetKey() {
  const tgt = kbdRuntime.learnTarget;
  if (!tgt || liveLocked) return;
  const cfg = ensureCustomKbdState();
  if (tgt.kind === "wake") {
    if (!cfg.wakeKeyCode) return;
    pushUndo();
    cfg.wakeKeyCode = "";
    cfg.wakeKeyLabel = "";
    kbdRuntime.learnTarget = null;
    kbdRuntime.pendingConflict = null;
    persist();
    syncCustomKbdMapModalUI();
    syncCustomKbdStatusUI();
    if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
    showToast("Wake Key dihapus.", "info");
    return;
  }
  const found = getLearnTargetItem(tgt);
  if (!found || !found.item.hotkeyCode) return;
  const lbl = getCustomItemDisplayLabel(found.item);
  pushUndo();
  found.item.hotkeyCode = "";
  found.item.hotkeyLabel = "";
  kbdRuntime.learnTarget = null;
  kbdRuntime.pendingConflict = null;
  persist();
  renderCustomBoard();
  syncCustomKbdMapModalUI();
  syncCustomKbdStatusUI();
  if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
  showToast(`Shortcut keyboard "${lbl}" dihapus.`, "info");
}

function commitKbdLearnKey(code, shortLabel, takeoverConflict = null) {
  const tgt = kbdRuntime.learnTarget;
  if (!tgt || !code) return;
  const cfg = ensureCustomKbdState();

  const clearConflictSource = () => {
    if (!takeoverConflict) return;
    if (takeoverConflict.type === "wake") {
      cfg.wakeKeyCode = "";
      cfg.wakeKeyLabel = "";
    } else if (takeoverConflict.type === "item") {
      const cPg = (state.customPages || []).find((p) => p.id === takeoverConflict.pageId);
      if (cPg && Array.isArray(cPg.items)) {
        cPg.items.forEach((other) => {
          if (other && other.id === takeoverConflict.itemId && other.hotkeyCode === code) {
            other.hotkeyCode = "";
            other.hotkeyLabel = "";
          }
        });
      }
    }
  };

  if (tgt.kind === "wake") {
    pushUndo();
    clearConflictSource();
    cfg.wakeKeyCode = code;
    cfg.wakeKeyLabel = shortLabel;
    kbdRuntime.learnTarget = null;
    kbdRuntime.pendingConflict = null;
    kbdRuntime.lastKeyActivityMs = performance.now();
    persist();
    renderCustomBoard();
    syncCustomKbdMapModalUI();
    syncCustomKbdStatusUI();
    if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
    showToast(
      takeoverConflict
        ? `🔄 [${shortLabel}] diambil alih dari "${takeoverConflict.label}" menjadi Wake Key.`
        : `⚡ Wake Key disimpan ke [${shortLabel}].`,
      "ok"
    );
    return;
  }

  const found = getLearnTargetItem(tgt);
  if (!found) {
    cancelKbdLearn();
    return;
  }
  const targetLabel = getCustomItemDisplayLabel(found.item);
  pushUndo();
  clearConflictSource();
  found.item.hotkeyCode = code;
  found.item.hotkeyLabel = shortLabel;
  kbdRuntime.learnTarget = null;
  kbdRuntime.pendingConflict = null;
  kbdRuntime.lastKeyActivityMs = performance.now();
  persist();
  renderCustomBoard();
  syncCustomKbdMapModalUI();
  syncCustomKbdStatusUI();
  if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
  showToast(
    takeoverConflict
      ? `🔄 [${shortLabel}] diambil alih dari "${takeoverConflict.label}" ke "${targetLabel}".`
      : `⌨️ [${shortLabel}] dipasang ke "${targetLabel}".`,
    "ok"
  );
}

function confirmKbdConflictTakeover() {
  const conf = kbdRuntime.pendingConflict;
  if (!kbdRuntime.learnTarget || !conf || conf.type === "system") return;
  commitKbdLearnKey(conf.code, conf.shortLabel, conf);
}

function handleKbdLearnKey(code, shortLabel, ev = null) {
  if (!kbdRuntime.learnTarget || !code) return;
  if (code === "Escape") {
    cancelKbdLearn();
    showToast("Mapping keyboard dibatalkan.", "info");
    return;
  }

  // 1. Cek bentrok shortcut global bawaan aplikasi / tombol sistem
  const sysReason = getGlobalSystemShortcutConflict(code, ev);
  if (sysReason) {
    kbdRuntime.pendingConflict = {
      type: "system",
      code,
      shortLabel,
      reason: sysReason
    };
    syncCustomKbdMapModalUI();
    return;
  }

  // 2. Cek bentrok dengan seluruh pin lain di Tab Custom & Wake Key
  const conflict = findCustomKeyConflict(code, kbdRuntime.learnTarget);
  if (conflict) {
    kbdRuntime.pendingConflict = Object.assign({ code, shortLabel }, conflict);
    syncCustomKbdMapModalUI();
    return;
  }

  // 3. Key kosong & aman -> langsung terima & simpan
  commitKbdLearnKey(code, shortLabel, null);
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
    if (typeof flushArtNetNow === "function") flushArtNetNow();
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
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    return true;
  }

  const cueFound = item.pinKey.startsWith("cuebtn:") ? findCueButtonAnywhere(item.pinKey.slice(7)) : null;
  if (cueFound && cueFound.btn) {
    const execM = resolveCustomCueExecMode(item, cueFound.btn);
    if (execM === "swop") {
      startCueButton(cueFound.btn.id, "button", 0, 0, null, { isSwop: true });
      kbdRuntime.activeHeldCodes.set(code, { kind: "cueswop", cueId: cueFound.btn.id, itemId: item.id });
      setCustomTileHeldVisual(item.id, true);
      syncCustomBoardActiveStates();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    if (execM === "timed_flash") {
      startCueButton(cueFound.btn.id, "button", 0, 0, null, { isFlash: true, isTimedFlash: true });
      kbdRuntime.activeHeldCodes.set(code, { kind: "cuetimedflash", cueId: cueFound.btn.id, itemId: item.id });
      setCustomTileHeldVisual(item.id, true);
      syncCustomBoardActiveStates();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    if (execM === "flash") {
      startCueButton(cueFound.btn.id, "button", 0, 0, null, { isFlash: true, isTimedFlash: false });
      kbdRuntime.activeHeldCodes.set(code, { kind: "cueflash", cueId: cueFound.btn.id, itemId: item.id });
      setCustomTileHeldVisual(item.id, true);
      syncCustomBoardActiveStates();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    if (execM === "preload" || execM === "toggle") {
      toggleCueButton(cueFound.btn.id, execM);
      kbdRuntime.activeHeldCodes.set(code, { kind: "normal", itemId: item.id });
      setCustomTileHeldVisual(item.id, true);
      syncCustomBoardActiveStates();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
    if (execM === "temp") {
      setCueTempFader(cueFound.btn.id, 100);
      kbdRuntime.activeHeldCodes.set(code, { kind: "cuetemp", cueId: cueFound.btn.id, itemId: item.id });
      setCustomTileHeldVisual(item.id, true);
      syncCustomBoardActiveStates();
      if (typeof flushArtNetNow === "function") flushArtNetNow();
      return true;
    }
  }

  executeCustomPin(item.pinKey);
  syncCustomBoardActiveStates();
  kbdRuntime.activeHeldCodes.set(code, { kind: "normal", itemId: item.id });
  setCustomTileHeldVisual(item.id, true);
  if (typeof flushArtNetNow === "function") flushArtNetNow();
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
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    setTimeout(() => { if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge(); }, 150);
  } else if (entry.kind === "flash") {
    flashState[entry.flashKey] = false;
    if (typeof syncFlashBadge === "function") syncFlashBadge();
    if (entry.flashKey === "strobe" || entry.flashKey === "blinder") {
      const remHold = Math.max(0, (flashHoldUntilMs[entry.flashKey] || 0) - (activeNowMs || performance.now()));
      triggerBeamFxRefresh(null, Math.ceil(remHold) + 150);
    }
    if (typeof flushArtNetNow === "function") flushArtNetNow();
    setTimeout(() => { if (typeof syncFlashBadge === "function") syncFlashBadge(); }, 150);
  } else if (entry.kind === "cuetimedflash") {
    stopCueSlotByBtnId(entry.cueId, true, true);
    syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  } else if (entry.kind === "cueflash" || entry.kind === "cueswop") {
    stopCueSlotByBtnId(entry.cueId, false, true);
    syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  } else if (entry.kind === "cuetemp") {
    setCueTempFader(entry.cueId, 0);
    syncCustomBoardActiveStates();
    if (typeof flushArtNetNow === "function") flushArtNetNow();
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

