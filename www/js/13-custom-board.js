"use strict";
/* ============================================================================
   Zaskia3D — 13-custom-board.js: Tab Custom Showboard (Universal Pin Picker, 4-Col Grid, 6 Sizes, 8 Colors)
   ============================================================================ */

/* ============================================================================
   13B. TAB CUSTOM (UNIVERSAL SHORTCUT / PIN PICKER — NON-DESTRUKTIF)
   ============================================================================ */
const PINNABLE_PANEL_IDS = ["panel-ai", "panel-live", "panel-ctrl", "panel-fx", "panel-cue", "masterBarWrap"];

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
  if (document.body) document.body.classList.toggle("pick-mode-active", customPickMode);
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
  if (btnEl.id) {
    return { pinKey: "id:" + btnEl.id, label: labelClean(btnEl.textContent), sub: "" };
  }
  return null;
}

function bindLiveImpactButtonEvents(el, impactKey) {
  if (!el || !impactKey) return;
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
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    setOn(true);
  });
  const release = () => {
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

function executeCustomPin(pinKey) {
  if (!pinKey) return;
  if (pinKey.startsWith("macro:")) {
    const pg = getActiveCustomPage();
    const item = pg && pg.items ? pg.items.find((x) => x.id === pinKey.slice(6) || x.pinKey === pinKey) : null;
    if (item && Array.isArray(item.macroSteps) && item.macroSteps.length) {
      item.macroSteps.forEach((st) => {
        if (st && st.pinKey && !st.pinKey.startsWith("macro:")) executeCustomPin(st.pinKey);
      });
      showToast(`⚡ Macro "${item.label}" (${item.macroSteps.length} aksi) dijalankan!`, "ok");
    }
    return;
  }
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
  if (kind === "pos") { applyPosPalette({ preset: arg }); return; }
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
  if (kind === "pospal") {
    const pal = state.palettes.pos[Number(arg)];
    if (pal) applyPosPalette(pal);
    return;
  }
  if (kind === "colpal") {
    const pal = state.palettes.col[Number(arg)];
    if (pal) applyColPalette(pal);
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
      if ((k === "prism" || k === "gobo") && state.fx[i].type !== "beam") return;
      state.fx[i][k] = val;
    });
    syncFadersAndRig(); markDmxDirty(); persist();
    return;
  }
  if (kind === "patpreset") {
    const p = state.patterns[Number(arg)];
    if (p && typeof applySavedFxPreset === "function") {
      applySavedFxPreset(p, true);
    }
    return;
  }
  if (kind === "id") {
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
  if (["aidna", "aiphase", "look", "pair", "split", "lcol", "lopt", "cuebtn", "fxgrp", "profq"].includes(kind)) return true;
  if (kind === "fxpad" && arg !== "stop") return true;
  if (kind === "id") {
    return ["btnLiveChaseQuick", "btnChaseToggle", "btnLiveMirrorQuick", "btnPatMirror", "btnLivePrismQuick",
      "btnAutoBusk", "btnMicBeat", "btnAiDirToggle", "btnAiBypassMc", "btnAiHybridToggle", "btnPatToggle", "btnPlayAll",
      "btnCuePause", "btnMirrorPan", "btnBlackout", "btnFreeze", "btnBpmSync", "btnFaderHighlight", "btnFaderBlind", "btnFaderRel", "btnFaderXyFine"].includes(arg);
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
  if (kind === "id") {
    if (arg === "btnLiveChaseQuick" || arg === "btnChaseToggle") return !!(chaseRunning && !fxStopping.chase);
    if (arg === "btnLiveMirrorQuick") return !!state.pp.mirror;
    if (arg === "btnPatMirror") {
      const cfg = fxActiveTab === "par" ? state.ppPar : (fxActiveTab === "strobe" ? state.ppStrobe : state.pp);
      return !!(cfg && cfg.mirror);
    }
    if (arg === "btnPatOneShot") return !!fxOneShot[fxActiveTab || "beam"];
    if (arg === "btnLivePrismQuick") return state.fx.some((f) => f.type === "beam" && (f.prism || 0) >= 10);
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

function formatHotkeyShortLabel(code, rawKey = "") {
  if (!code) return "";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return "N" + code.slice(6);
  const map = {
    Space: "SPC", Enter: "ENT", Backspace: "BS", Tab: "TAB",
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
    BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=",
    Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", Backquote: "`"
  };
  if (map[code]) return map[code];
  if (/^F\d{1,2}$/.test(code)) return code;
  return String(rawKey || code).toUpperCase().slice(0, 4);
}

function getMomentaryKindForPinKey(pinKey) {
  if (!pinKey) return null;
  if (pinKey.startsWith("impact:")) return { type: "impact", key: pinKey.slice(7) };
  if (pinKey === "id:btnFlashBlinder") return { type: "flash", key: "blinder" };
  if (pinKey === "id:btnFlashStrobe")  return { type: "flash", key: "strobe" };
  if (pinKey === "id:btnFlashBeamHit") return { type: "flash", key: "beamhit" };
  if (pinKey.startsWith("cuebtn:")) {
    const found = findCueButtonAnywhere(pinKey.slice(7));
    if (found && found.btn && found.btn.pressMode === "flash") {
      return { type: "cueflash", id: found.btn.id };
    }
  }
  return null;
}

function setFlashMomentaryByKey(flashKey, on) {
  if (!flashState || !flashKey) return;
  flashState[flashKey] = !!on;
  if (on) flashHoldUntilMs[flashKey] = (activeNowMs || performance.now()) + 140;
  const domMap = { blinder: "btnFlashBlinder", strobe: "btnFlashStrobe", beamhit: "btnFlashBeamHit" };
  const btn = document.getElementById(domMap[flashKey]);
  if (btn) btn.classList.toggle("is-flashing", !!on);
  $$(`#customBoardGrid .custom-tile[data-pin-key="id:${domMap[flashKey]}"]`).forEach((t) => t.classList.toggle("is-flashing", !!on));
}

function bindCustomFlashMomentaryTile(el, flashKey) {
  el.addEventListener("pointerdown", (e) => {
    if (customPickMode) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    setFlashMomentaryByKey(flashKey, true);
  });
  const rel = () => setFlashMomentaryByKey(flashKey, false);
  el.addEventListener("pointerup", rel);
  el.addEventListener("pointercancel", rel);
  el.addEventListener("lostpointercapture", rel);
}

function startCustomKbdBind(itemId) {
  if (guardLiveLocked("Set Tombol Keyboard")) return;
  const pg = getActiveCustomPage();
  const item = pg.items.find((x) => x.id === itemId);
  if (!item) return;
  customKbdBindItemId = itemId;
  const ban = $("#customKbdBindBanner");
  if (ban) ban.classList.remove("hidden");
  if ($("#customKbdBindTxt")) $("#customKbdBindTxt").textContent = `🎹 Tekan 1 tombol keyboard untuk "${item.label}" (Esc batal)...`;
}

function cancelCustomKbdBind() {
  customKbdBindItemId = null;
  if ($("#customKbdBindBanner")) $("#customKbdBindBanner").classList.add("hidden");
}

function syncCustomProBarUI() {
  const kbdOn = state.customKbdEnabled !== false;
  const indOn = state.customShowInd !== false;
  const cols = [2, 3, 4].includes(Number(state.customCols)) ? Number(state.customCols) : 4;

  if ($("#btnCustomKbdToggle")) {
    $("#btnCustomKbdToggle").setAttribute("aria-pressed", String(kbdOn));
    $("#btnCustomKbdToggle").textContent = kbdOn ? "⌨ Kbd: ON" : "⌨ Kbd: OFF";
  }
  if ($("#btnCustomIndToggle")) {
    $("#btnCustomIndToggle").setAttribute("aria-pressed", String(indOn));
  }
  if ($("#customIndStrip")) {
    $("#customIndStrip").classList.toggle("hidden", !indOn);
  }
  if ($("#btnCustomColsCycle")) {
    $("#btnCustomColsCycle").textContent = `${cols} Kol`;
  }
  const grid = $("#customBoardGrid");
  if (grid) {
    grid.classList.remove("cols-2", "cols-3", "cols-4");
    grid.classList.add("cols-" + cols);
  }
  if (indOn) refreshCustomIndicatorStrip(false);
}

async function pollNativeHardwareKeyboards(showToastMsg = false) {
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.getHardwareKeyboards !== "function") {
    customKbdState.nativeChecked = true;
    refreshCustomIndicatorStrip(false);
    if (showToastMsg) showToast("Mode Browser — keyboard fisik langsung aktif.", "info");
    return;
  }
  try {
    const res = await plugin.getHardwareKeyboards();
    customKbdState.nativeChecked = true;
    customKbdState.connected = !!(res && res.connected);
    customKbdState.name = (res && res.name) ? String(res.name) : "";
    refreshCustomIndicatorStrip(false);
    if (typeof updateIndKbdDevStatus === "function") updateIndKbdDevStatus();
    if (showToastMsg) {
      showToast(customKbdState.connected ? `⌨ Terhubung: ${customKbdState.name || "Keyboard Fisik"}` : "⌨ Tidak ada keyboard fisik (BT / Type-C) terdeteksi.", customKbdState.connected ? "ok" : "warn");
    }
  } catch (e) {}
}

function refreshCustomIndicatorStrip(triggerNativeCheck = false) {
  if (triggerNativeCheck) pollNativeHardwareKeyboards(false);
  if (state.customShowInd === false) return;

  // 1. Minimalist Keyboard Status (Native + Idle Sleep detector)
  const kDot = $("#customKbdDot");
  const kTxt = $("#customKbdTxt");
  if (kDot && kTxt) {
    const now = Date.now();
    const idleMs = customKbdState.lastActivityMs > 0 ? (now - customKbdState.lastActivityMs) : -1;
    const isNative = !!(getNativeArtNetPlugin() && typeof getNativeArtNetPlugin().getHardwareKeyboards === "function");

    if (state.customKbdEnabled === false) {
      kDot.className = "cind-dot";
      kTxt.textContent = "⌨ Kbd OFF";
    } else if (isNative && customKbdState.nativeChecked && !customKbdState.connected) {
      kDot.className = "cind-dot is-bad";
      kTxt.textContent = "⌨ Putus / Sleep";
    } else if (idleMs >= 180000) {
      const mins = Math.floor(idleMs / 60000);
      kDot.className = "cind-dot is-warn";
      kTxt.textContent = `⌨ Idle ${mins}m (ketuk Shift)`;
    } else if (customKbdState.lastKeyLabel) {
      kDot.className = "cind-dot is-ok";
      kTxt.textContent = `⌨ Aktif [${customKbdState.lastKeyLabel}]`;
    } else if (customKbdState.connected) {
      kDot.className = "cind-dot is-ok";
      kTxt.textContent = `⌨ ${(customKbdState.name || "Siap").slice(0, 12)}`;
    } else {
      kDot.className = "cind-dot is-idle";
      kTxt.textContent = "⌨ Siap (BT / Type-C)";
    }
  }

  // 2. Minimalist ESP32 Signal & Latency (RSSI + RTT ms)
  const eDot = $("#customEspDot");
  const eTxt = $("#customEspTxt");
  if (eDot && eTxt) {
    const st = typeof esp32Monitor !== "undefined" ? esp32Monitor.lastStatus : null;
    if (st) {
      const rssi = st.rssi || 0;
      const rtt = esp32Monitor.rttMs || 0;
      const isBad = st.brownout || (rssi < 0 && rssi <= -82);
      const isWarn = !isBad && ((rssi < 0 && rssi <= -70) || rtt > 25);
      eDot.className = "cind-dot " + (isBad ? "is-bad" : (isWarn ? "is-warn" : "is-ok"));
      const rssiStr = rssi < 0 ? `${rssi}dBm` : "OK";
      const rttStr = rtt > 0 ? ` · ${rtt}ms` : "";
      eTxt.textContent = `📶 ${rssiStr}${rttStr}`;
    } else {
      eDot.className = "cind-dot";
      eTxt.textContent = "📶 ESP32 · Cek 1×";
    }
  }
}

function handleCustomHardwareKeyDown(e) {
  // Jika Flip Test Keyboard di Tab Indikator sedang terbuka, teruskan ke visual tester
  if (typeof handleIndKbdTestKeyEvent === "function" && kbdTestActive) {
    handleIndKbdTestKeyEvent(e, true);
  }

  // Rekam shortcut tombol keyboard untuk ubin Custom
  if (customKbdBindItemId) {
    e.preventDefault();
    e.stopPropagation();
    if (e.code === "Escape") {
      cancelCustomKbdBind();
      showToast("Perekaman tombol keyboard dibatalkan.");
      return true;
    }
    if (["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(e.code)) {
      return true; // Tunggu tombol utama
    }
    const pg = getActiveCustomPage();
    const item = pg.items.find((x) => x.id === customKbdBindItemId);
    if (item) {
      // Pastikan tidak ada duplikat shortcut di halaman yang sama
      pg.items.forEach((other) => {
        if (other.id !== item.id && other.hotkey === e.code) {
          other.hotkey = "";
          other.hotkeyLabel = "";
        }
      });
      item.hotkey = e.code;
      item.hotkeyLabel = formatHotkeyShortLabel(e.code, e.key);
      persist(true);
      showToast(`🎹 Tombol [${item.hotkeyLabel}] terpasang ke "${item.label}"!`, "ok");
    }
    cancelCustomKbdBind();
    renderCustomBoard();
    return true;
  }

  // Catat aktivitas keyboard agar indikator sleep langsung menyala hijau
  customKbdState.lastActivityMs = Date.now();
  customKbdState.connected = true;
  const lbl = formatHotkeyShortLabel(e.code, e.key);
  if (lbl) customKbdState.lastKeyLabel = lbl;
  customKbdState.lastKeyCode = e.code;
  if (activeTab === "custom" && state.customShowInd !== false) refreshCustomIndicatorStrip(false);

  // Jangan ganggu saat user mengetik di input teks / dropdown
  if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return false;
  if (state.customKbdEnabled === false || customEditMode || customPickMode) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;

  // Pintasan [ dan ] untuk pindah halaman Custom langsung dari keyboard
  if ((e.code === "BracketLeft" || e.code === "BracketRight") && state.customPages.length > 1 && !e.repeat) {
    const curIdx = state.customPages.findIndex((p) => p.id === state.activeCustomPageId);
    const step = e.code === "BracketRight" ? 1 : -1;
    const nxtIdx = ((curIdx + step) % state.customPages.length + state.customPages.length) % state.customPages.length;
    state.activeCustomPageId = state.customPages[nxtIdx].id;
    renderCustomBoard();
    showToast(`📄 Halaman: ${state.customPages[nxtIdx].name}`, "info");
    return true;
  }

  const pg = getActiveCustomPage();
  const matched = pg && Array.isArray(pg.items) ? pg.items.find((it) => !it.isSection && it.hotkey === e.code) : null;
  if (!matched) return false;

  e.preventDefault();
  if (e.repeat) return true; // Anti-spam repeat Android!

  customKbdState.heldCodes.add(e.code);
  const tileEl = $(`#customBoardGrid .custom-tile[data-item-id="${matched.id}"]`);
  if (tileEl) tileEl.classList.add("is-kbd-pressed");

  const mom = getMomentaryKindForPinKey(matched.pinKey);
  if (mom) {
    if (mom.type === "impact") {
      liveImpact[mom.key] = true;
      liveImpactStartMs[mom.key] = activeNowMs || performance.now();
      liveImpactHoldUntilMs[mom.key] = (activeNowMs || performance.now()) + 140;
      if (tileEl) tileEl.classList.add("is-flashing");
      if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge();
    } else if (mom.type === "flash") {
      setFlashMomentaryByKey(mom.key, true);
    } else if (mom.type === "cueflash") {
      if (typeof startCueFlash === "function") startCueFlash(mom.id);
      else executeCustomPin(matched.pinKey);
    }
  } else {
    executeCustomPin(matched.pinKey);
    syncCustomBoardActiveStates();
  }
  return true;
}

function handleCustomHardwareKeyUp(e) {
  if (typeof handleIndKbdTestKeyEvent === "function" && kbdTestActive) {
    handleIndKbdTestKeyEvent(e, false);
  }
  if (!customKbdState.heldCodes.has(e.code)) return;
  customKbdState.heldCodes.delete(e.code);

  const pg = getActiveCustomPage();
  const matched = pg && Array.isArray(pg.items) ? pg.items.find((it) => !it.isSection && it.hotkey === e.code) : null;
  if (!matched) return;

  const tileEl = $(`#customBoardGrid .custom-tile[data-item-id="${matched.id}"]`);
  if (tileEl) tileEl.classList.remove("is-kbd-pressed");

  const mom = getMomentaryKindForPinKey(matched.pinKey);
  if (!mom) return;
  if (mom.type === "impact") {
    liveImpact[mom.key] = false;
    if (tileEl) tileEl.classList.remove("is-flashing");
    if (mom.key === "buildup" || mom.key === "drophit") triggerBeamFxRefresh(null, 180);
    setTimeout(() => { if (typeof syncMomentaryImpactBadge === "function") syncMomentaryImpactBadge(); }, 150);
  } else if (mom.type === "flash") {
    setFlashMomentaryByKey(mom.key, false);
  } else if (mom.type === "cueflash") {
    if (typeof stopCueFlash === "function") stopCueFlash(mom.id);
  }
}

// ============================================================================
// MACRO MULTI-AKSI BUILDER & CUSTOM PAGE EXPORT/IMPORT (Documents/Zaskia3D/Custom/)
// ============================================================================
let customMacroDraftSteps = [];

function buildMacroActionChoices() {
  const choices = [
    { pinKey: "look:mc", label: "Look: 🎤 MC" },
    { pinKey: "look:foto", label: "Look: 📸 Foto" },
    { pinKey: "look:slow", label: "Look: 🌙 Slow" },
    { pinKey: "look:mid", label: "Look: ✨ Mid" },
    { pinKey: "look:hype", label: "Look: 🔥 Hype" },
    { pinKey: "look:park", label: "Look: 🅿 Safe Park" },
    { pinKey: "id:btnLiveReleaseAll", label: "Live: ✕ Lepas Semua Override" },
    { pinKey: "lcol:Putih", label: "Warna Live: Putih" },
    { pinKey: "lcol:Cyan", label: "Warna Live: Cyan" },
    { pinKey: "lcol:Merah", label: "Warna Live: Merah" },
    { pinKey: "lcol:Biru", label: "Warna Live: Biru" },
    { pinKey: "lcol:Kuning", label: "Warna Live: Kuning" },
    { pinKey: "lopt:prism:210", label: "Optik: Prisma 8S" },
    { pinKey: "lopt:prism:0", label: "Optik: Prisma Off" },
    { pinKey: "lopt:spin", label: "Optik: ↻ Prisma Spin" },
    { pinKey: "lopt:gobo:130", label: "Optik: Gobo Star" },
    { pinKey: "lopt:gobo:0", label: "Optik: Gobo Open" },
    { pinKey: "fxpad:ballyhoo", label: "FX: Ballyhoo" },
    { pinKey: "fxpad:flyout", label: "FX: Fly-Out" },
    { pinKey: "fxpad:dropslam", label: "FX: DropSlam" },
    { pinKey: "fxpad:stop", label: "FX: ■ Stop FX" },
    { pinKey: "id:btnLiveChaseQuick", label: "FX: ▶ Toggle Chase" },
    { pinKey: "id:btnBlackout", label: "Master: BLACKOUT" },
    { pinKey: "id:btnFreeze", label: "Master: Freeze" }
  ];
  (state.cueBanks || []).forEach((bk) => {
    (bk.buttons || []).forEach((btn) => {
      choices.push({ pinKey: "cuebtn:" + btn.id, label: `Cue: ${btn.name}` });
    });
  });
  return choices;
}

function renderCustomMacroDraftList() {
  const host = $("#customMacroStepsList");
  if (!host) return;
  host.innerHTML = "";
  if (!customMacroDraftSteps.length) {
    host.innerHTML = '<div class="text-[10.5px] t-mute italic text-center py-2">Belum ada aksi. Pilih aksi di atas lalu klik + Tambah (2–8 aksi).</div>';
    return;
  }
  customMacroDraftSteps.forEach((st, idx) => {
    const row = document.createElement("div");
    row.className = "flex items-center justify-between gap-1.5 px-2 py-1 rounded t-panel-2 border t-line text-[11px]";
    row.innerHTML = `<span class="font-mono text-[10px] t-mute">${idx + 1}.</span><span class="truncate flex-1 font-semibold">${st.label}</span>`;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn btn-xs btn-danger no-pin";
    del.textContent = "×";
    del.onclick = () => { customMacroDraftSteps.splice(idx, 1); renderCustomMacroDraftList(); };
    row.appendChild(del);
    host.appendChild(row);
  });
}

function openCustomMacroModal(editItemId = null) {
  if (guardLiveLocked("Editor Macro")) return;
  const modal = $("#customMacroModal");
  const selEl = $("#customMacroActionSel");
  if (!modal || !selEl) return;
  customMacroEditId = editItemId;
  selEl.innerHTML = "";
  buildMacroActionChoices().forEach((ch) => selEl.add(new Option(ch.label, ch.pinKey)));

  if (editItemId) {
    const pg = getActiveCustomPage();
    const it = pg.items.find((x) => x.id === editItemId);
    if ($("#customMacroName")) $("#customMacroName").value = (it && it.label) || "Macro";
    customMacroDraftSteps = (it && Array.isArray(it.macroSteps)) ? it.macroSteps.map((s) => Object.assign({}, s)) : [];
  } else {
    if ($("#customMacroName")) $("#customMacroName").value = "Macro Reff";
    customMacroDraftSteps = [];
  }
  renderCustomMacroDraftList();
  modal.classList.remove("hidden");
}

function saveCustomMacroModal() {
  if (!customMacroDraftSteps.length) { showToast("Tambahkan minimal 1 aksi ke dalam Macro.", "warn"); return; }
  const nm = (($("#customMacroName") && $("#customMacroName").value) || "Macro").trim().slice(0, 30) || "Macro";
  const pg = getActiveCustomPage();
  pushUndo();
  if (customMacroEditId) {
    const it = pg.items.find((x) => x.id === customMacroEditId);
    if (it) {
      it.label = nm;
      it.sub = `${customMacroDraftSteps.length} Aksi`;
      it.macroSteps = customMacroDraftSteps.slice(0, 8);
    }
  } else {
    const newId = "mac_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    pg.items.push({
      id: newId,
      pinKey: "macro:" + newId,
      label: nm,
      sub: `${customMacroDraftSteps.length} Aksi`,
      color: "amber",
      size: "2x1",
      span2: false,
      hotkey: "",
      hotkeyLabel: "",
      isSection: false,
      macroSteps: customMacroDraftSteps.slice(0, 8)
    });
  }
  persist(true);
  renderCustomBoard();
  if ($("#customMacroModal")) $("#customMacroModal").classList.add("hidden");
  showToast(`⚡ Ubin Macro "${nm}" disimpan!`, "ok");
}

function exportActiveCustomPageToFolder() {
  const pg = getActiveCustomPage();
  const payload = {
    app: "zaskia3d_custom_page",
    version: "8.2.0",
    exportedAt: new Date().toISOString(),
    page: pg
  };
  const fname = "zaskia3d-custom_" + (pg.name.replace(/[^a-zA-Z0-9_-]/g, "_") || "page") + ".json";
  saveToZaskiaFolder("Custom", fname, JSON.stringify(payload, null, 2), "application/json");
}

function importCustomPageJson(text, filename = "Custom") {
  if (guardLiveLocked("Impor Halaman Custom")) return { ok: false, msg: "Terkunci oleh Live Lock." };
  try {
    const obj = JSON.parse(String(text || ""));
    const rawPg = (obj && obj.page && Array.isArray(obj.page.items)) ? obj.page : (obj && Array.isArray(obj.items) ? obj : null);
    if (!rawPg) return { ok: false, msg: "Format JSON halaman Custom tidak valid." };
    pushUndo();
    const newPg = {
      id: "page_" + Date.now(),
      name: String(rawPg.name || filename.replace(/\.[^.]+$/, "")).slice(0, 26),
      items: JSON.parse(JSON.stringify(rawPg.items)).slice(0, 60)
    };
    state.customPages.push(newPg);
    state.activeCustomPageId = newPg.id;
    persist(true);
    renderCustomBoard();
    return { ok: true, msg: `✓ Halaman Custom "${newPg.name}" (${newPg.items.length} ubin) diimpor!` };
  } catch (err) {
    return { ok: false, msg: "Gagal impor halaman: " + (err.message || err) };
  }
}

function renderCustomBoard() {
  const pg = getActiveCustomPage();
  const selEl = $("#customPageSelect");
  if (selEl) {
    selEl.innerHTML = "";
    state.customPages.forEach((p) => selEl.add(new Option(`${p.name} (${p.items.length})`, p.id)));
    selEl.value = pg.id;
  }

  $$(".custom-edit-ctrl").forEach((el) => el.classList.toggle("hidden", !!liveLocked));
  if (liveLocked && customEditMode) customEditMode = false;
  if (liveLocked && customPickMode) setCustomPickMode(false);
  if (liveLocked && customKbdBindItemId) cancelCustomKbdBind();

  const editBtn = $("#btnCustomEditMode");
  if (editBtn) {
    editBtn.setAttribute("aria-pressed", String(customEditMode));
    editBtn.textContent = customEditMode ? "✓ Selesai" : "✎ Atur";
  }

  syncCustomProBarUI();

  const empty = $("#customEmptyHint");
  const grid = $("#customBoardGrid");
  if (!grid) return;
  if (empty) empty.classList.toggle("hidden", pg.items.length > 0);

  grid.classList.toggle("is-edit-mode", customEditMode);
  grid.innerHTML = "";

  pg.items.forEach((item, idx) => {
    const tintCls = item.color && item.color !== "default" ? ` tint-${item.color}` : "";
    const szKey = resolveCustomTileSize(item);
    const active = isCustomPinActive(item.pinKey);

    // Sinkronkan nama otomatis jika item adalah Tombol Cue yang baru diganti namanya (v7.5.3)
    let displayLabel = item.label;
    if (item.pinKey && item.pinKey.startsWith("cuebtn:") && typeof findCueButtonAnywhere === "function") {
      const foundCue = findCueButtonAnywhere(item.pinKey.slice(7));
      if (foundCue && foundCue.btn && foundCue.btn.name) displayLabel = foundCue.btn.name;
    }

    if (!customEditMode) {
      // Ubin Label Seksi Pemisah Baris
      if (item.isSection) {
        const sec = document.createElement("div");
        sec.className = "custom-section-bar";
        sec.textContent = displayLabel;
        grid.appendChild(sec);
        return;
      }

      const tile = document.createElement("button");
      tile.type = "button";
      const isMacro = item.pinKey.startsWith("macro:");
      const isToggle = isCustomPinToggleable(item.pinKey);
      tile.className = `custom-tile sz-${szKey}${tintCls}${isToggle ? " is-toggle-tile" : ""}${isMacro ? " is-macro-tile" : ""}${active ? " is-active" : ""}`;
      tile.dataset.pinKey = item.pinKey;
      tile.dataset.itemId = item.id;
      tile.setAttribute("aria-pressed", String(active));

      if (isCustomPinToggleable(item.pinKey)) {
        const dot = document.createElement("span");
        dot.className = "led-dot";
        dot.setAttribute("aria-hidden", "true");
        tile.appendChild(dot);
      }

      if (item.hotkeyLabel) {
        const kb = document.createElement("span");
        kb.className = "custom-key-badge";
        kb.textContent = item.hotkeyLabel;
        tile.appendChild(kb);
      }
      if (isMacro) {
        const mb = document.createElement("span");
        mb.className = "custom-macro-badge";
        mb.textContent = "⚡";
        tile.appendChild(mb);
      }

      const t1 = document.createElement("span");
      t1.className = "font-bold leading-tight text-center break-words max-w-full";
      t1.textContent = displayLabel;
      tile.appendChild(t1);

      if (item.sub) {
        const t2 = document.createElement("span");
        t2.className = "text-[10px] t-mute font-normal truncate max-w-full";
        t2.textContent = item.sub;
        tile.appendChild(t2);
      }

      const mom = getMomentaryKindForPinKey(item.pinKey);
      if (mom && mom.type === "impact") {
        tile.classList.add("is-impact-tile");
        bindLiveImpactButtonEvents(tile, mom.key);
      } else if (mom && mom.type === "flash") {
        tile.classList.add("is-impact-tile");
        bindCustomFlashMomentaryTile(tile, mom.key);
      } else if (mom && mom.type === "cueflash") {
        bindCueFlashButtonEvents(tile, mom.id);
      } else {
        tile.onclick = () => {
          executeCustomPin(item.pinKey);
          syncCustomBoardActiveStates();
        };
      }
      grid.appendChild(tile);
    } else {
      const card = document.createElement("div");
      card.className = `custom-edit-card p-2.5 rounded-xl border t-panel-2 space-y-2${tintCls}`;

      const top = document.createElement("div");
      top.className = "flex items-center gap-1.5";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = displayLabel;
      inp.maxLength = 34;
      inp.className = "inp inp-sm flex-1 font-semibold";
      inp.onchange = (e) => {
        item.label = e.target.value.trim().slice(0, 34) || item.label;
        persist();
      };

      const bUp = document.createElement("button");
      bUp.type = "button"; bUp.className = "btn btn-xs no-pin"; bUp.textContent = "↑"; bUp.disabled = idx === 0;
      bUp.onclick = () => { const t = pg.items[idx - 1]; pg.items[idx - 1] = item; pg.items[idx] = t; persist(); renderCustomBoard(); };
      const bDn = document.createElement("button");
      bDn.type = "button"; bDn.className = "btn btn-xs no-pin"; bDn.textContent = "↓"; bDn.disabled = idx === pg.items.length - 1;
      bDn.onclick = () => { const t = pg.items[idx + 1]; pg.items[idx + 1] = item; pg.items[idx] = t; persist(); renderCustomBoard(); };
      const bDel = document.createElement("button");
      bDel.type = "button"; bDel.className = "btn btn-xs btn-danger no-pin"; bDel.textContent = "🗑";
      bDel.onclick = () => { pg.items.splice(idx, 1); persist(); renderCustomBoard(); };
      top.append(inp, bUp, bDn, bDel);

      if (item.isSection) {
        card.appendChild(top);
        grid.appendChild(card);
        return;
      }

      // Baris Shortcut Keyboard & Edit Macro (jika ubin Macro)
      const kbdRow = document.createElement("div");
      kbdRow.className = "flex flex-wrap items-center gap-1.5";
      const bSetKey = document.createElement("button");
      bSetKey.type = "button";
      bSetKey.className = "btn btn-xs btn-cyan font-semibold no-pin";
      bSetKey.textContent = item.hotkeyLabel ? `🎹 [${item.hotkeyLabel}] Ubah` : "🎹 Set Tombol";
      bSetKey.onclick = () => startCustomKbdBind(item.id);
      kbdRow.appendChild(bSetKey);

      if (item.hotkey) {
        const bClrKey = document.createElement("button");
        bClrKey.type = "button";
        bClrKey.className = "btn btn-xs btn-danger no-pin";
        bClrKey.textContent = "✕ Key";
        bClrKey.onclick = () => { item.hotkey = ""; item.hotkeyLabel = ""; persist(); renderCustomBoard(); };
        kbdRow.appendChild(bClrKey);
      }
      if (item.pinKey.startsWith("macro:")) {
        const bEdMac = document.createElement("button");
        bEdMac.type = "button";
        bEdMac.className = "btn btn-xs btn-acc ml-auto no-pin";
        bEdMac.textContent = "⚡ Edit Aksi";
        bEdMac.onclick = () => openCustomMacroModal(item.id);
        kbdRow.appendChild(bEdMac);
      }

      const colRow = document.createElement("div");
      colRow.className = "flex flex-wrap items-center gap-1.5";
      CUSTOM_TILE_COLORS.forEach((cObj) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "custom-color-dot no-pin" + ((item.color || "default") === cObj.key ? " is-picked" : "");
        dot.style.background = cObj.hex;
        dot.title = cObj.label;
        dot.onclick = () => { item.color = cObj.key; persist(); renderCustomBoard(); };
        colRow.appendChild(dot);
      });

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

      card.append(top, kbdRow, colRow, szRow);
      grid.appendChild(card);
    }
  });
}
