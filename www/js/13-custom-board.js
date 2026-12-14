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

function renderCustomBoard() {
  const pg = getActiveCustomPage();
  const selEl = $("#customPageSelect");
  if (selEl) {
    selEl.innerHTML = "";
    state.customPages.forEach((p) => selEl.add(new Option(`${p.name} (${p.items.length})`, p.id)));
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

  pg.items.forEach((item, idx) => {
    const active = isCustomPinActive(item.pinKey);
    const colKey = item.color || "default";
    const tintCls = colKey !== "default" ? (" tint-" + colKey) : "";
    const szKey = resolveCustomTileSize(item);

    // Sinkronkan nama otomatis jika item adalah Tombol Cue yang baru diganti namanya
    let displayLabel = item.label;
    if (item.pinKey.startsWith("cuebtn:")) {
      const f = findCueButtonAnywhere(item.pinKey.slice(7));
      if (f && f.btn) displayLabel = f.btn.name;
    }

    if (!isEdit) {
      const tile = document.createElement("button");
      tile.type = "button";
      const isToggle = isCustomPinToggleable(item.pinKey);
      tile.className = `custom-tile sz-${szKey}${isToggle ? " is-toggle-tile" : ""}${tintCls}${active ? " is-active" : ""}`;
      tile.dataset.pinKey = item.pinKey;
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

      const cueFlashFound = item.pinKey.startsWith("cuebtn:") ? findCueButtonAnywhere(item.pinKey.slice(7)) : null;
      if (item.pinKey.startsWith("impact:")) {
        tile.classList.add("is-impact-tile");
        bindLiveImpactButtonEvents(tile, item.pinKey.slice(7));
      } else if (cueFlashFound && cueFlashFound.btn && cueFlashFound.btn.pressMode === "flash") {
        bindCueFlashButtonEvents(tile, cueFlashFound.btn.id);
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
      const nm = document.createElement("input");
      nm.type = "text"; nm.maxLength = 34; nm.value = displayLabel;
      nm.className = "inp inp-sm flex-1 min-w-0 font-semibold";
      nm.onchange = (e) => { item.label = e.target.value.trim().slice(0, 34) || item.label; persist(); };

      const bUp = document.createElement("button");
      bUp.className = "btn btn-xs no-pin"; bUp.textContent = "↑"; bUp.disabled = idx === 0;
      bUp.onclick = () => { const tmp = pg.items[idx - 1]; pg.items[idx - 1] = pg.items[idx]; pg.items[idx] = tmp; persist(); renderCustomBoard(); };
      const bDn = document.createElement("button");
      bDn.className = "btn btn-xs no-pin"; bDn.textContent = "↓"; bDn.disabled = idx === pg.items.length - 1;
      bDn.onclick = () => { const tmp = pg.items[idx + 1]; pg.items[idx + 1] = pg.items[idx]; pg.items[idx] = tmp; persist(); renderCustomBoard(); };
      const bDel = document.createElement("button");
      bDel.className = "btn btn-xs btn-danger no-pin";
      bDel.textContent = "×";
      bDel.title = "Hapus tombol dari Custom";
      bDel.onclick = () => { pg.items.splice(idx, 1); persist(); renderCustomBoard(); };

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

      card.append(top, colRow, szRow);
      grid.appendChild(card);
    }
  });
}

