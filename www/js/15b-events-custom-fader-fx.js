"use strict";
/* ============================================================================
   Zaskia3D — 15b-events-custom-fader-fx.js: Event Listeners (Tab Custom Showboard, Tab Fader Pro, Tab FX & Chase Pro)
   ============================================================================ */

function bindEventsCustom() {
  // TAB 0: CUSTOM SHOWBOARD & UNIVERSAL PIN PICKER (hanya dari Live, Fader, FX & Chase, Cue — Test/Rig/DMX tetap aktif normal!)
  $("#customPageSelect").onchange = (e) => {
    if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
    if (typeof releaseAllMomentaryTouchAndSlots === "function") releaseAllMomentaryTouchAndSlots();
    if (typeof cancelKbdLearn === "function") cancelKbdLearn();
    if (typeof resetCustomEditSelection === "function") resetCustomEditSelection();
    if (typeof resetCustomPickTarget === "function") resetCustomPickTarget();
    state.activeCustomPageId = e.target.value;
    persist();
    renderCustomBoard();
  };
  $("#btnCustomAddPage").onclick = () => {
    if (guardLiveLocked("Tambah Halaman Custom")) return;
    const nm = prompt("Nama Halaman Custom Baru:", "Halaman " + (state.customPages.length + 1));
    if (!nm || !nm.trim()) return;
    if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
    if (typeof cancelKbdLearn === "function") cancelKbdLearn();
    if (typeof resetCustomEditSelection === "function") resetCustomEditSelection();
    if (typeof resetCustomPickTarget === "function") resetCustomPickTarget();
    pushUndo();
    const np = { id: "page_" + Date.now(), name: nm.trim().slice(0, 32), items: [] };
    state.customPages.push(np);
    state.activeCustomPageId = np.id;
    persist(); renderCustomBoard();
  };
  $("#btnCustomRenPage").onclick = () => {
    if (guardLiveLocked("Ubah Nama Halaman")) return;
    const pg = getActiveCustomPage();
    const nm = prompt("Nama baru untuk halaman ini:", pg.name);
    if (!nm || !nm.trim()) return;
    pushUndo();
    pg.name = nm.trim().slice(0, 32);
    persist(); renderCustomBoard();
  };
  $("#btnCustomDelPage").onclick = () => {
    if (guardLiveLocked("Hapus Halaman")) return;
    if (state.customPages.length <= 1) { showToast("Minimal harus ada 1 halaman Custom.", "warn"); return; }
    const pg = getActiveCustomPage();
    if (!confirm(`Hapus halaman "${pg.name}" beserta ${pg.items.length} tombol di dalamnya?`)) return;
    if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
    if (typeof cancelKbdLearn === "function") cancelKbdLearn();
    if (typeof resetCustomEditSelection === "function") resetCustomEditSelection();
    if (typeof resetCustomPickTarget === "function") resetCustomPickTarget();
    pushUndo();
    const idx = state.customPages.findIndex((p) => p.id === state.activeCustomPageId);
    if (idx >= 0) state.customPages.splice(idx, 1);
    state.activeCustomPageId = state.customPages[0].id;
    persist(); renderCustomBoard();
  };
  $("#btnCustomPickMode").onclick = () => {
    if (guardLiveLocked("Pilih Tombol")) return;
    setCustomPickMode(!customPickMode);
    if (customPickMode) {
      customEditMode = false;
      renderCustomBoard();
      showToast("🎯 Mode Pilih AKTIF! Buka Master Bar, Live, Fader, FX, atau Cue lalu ketuk tombol yang mau disematkan.", "ok");
    }
  };
  $("#btnPickModeDone").onclick = () => { setCustomPickMode(false); switchTab("custom"); };
  $("#btnCustomEditMode").onclick = () => {
    if (guardLiveLocked("Atur Custom")) return;
    if (customPickMode) setCustomPickMode(false);
    customEditMode = !customEditMode;
    if (!customEditMode && typeof cancelKbdLearn === "function") cancelKbdLearn();
    renderCustomBoard();
  };
  if ($("#btnCustomBarFold")) {
    $("#btnCustomBarFold").onclick = () => {
      state.customBarFolded = !state.customBarFolded;
      if (state.customBarFolded) {
        if (typeof cancelKbdLearn === "function") cancelKbdLearn();
        if (customEditMode) {
          customEditMode = false;
          renderCustomBoard();
        } else if (typeof syncCustomBarFoldUI === "function") {
          syncCustomBarFoldUI();
        }
      } else if (typeof syncCustomBarFoldUI === "function") {
        syncCustomBarFoldUI();
      }
      persist();
    };
  }
  if ($("#btnCustomLayerDrawer")) {
    $("#btnCustomLayerDrawer").onclick = () => {
      if (typeof setCustomLayerDrawerOpen === "function") setCustomLayerDrawerOpen(!customLayerDrawerOpen);
    };
  }
  if ($("#btnCustomLayerDrawerClose")) {
    $("#btnCustomLayerDrawerClose").onclick = () => {
      if (typeof setCustomLayerDrawerOpen === "function") setCustomLayerDrawerOpen(false);
    };
  }
  if ($("#btnCustomAddWidget")) {
    $("#btnCustomAddWidget").onclick = () => {
      if (typeof openCustomWidgetAddModal === "function") openCustomWidgetAddModal();
    };
  }
  if ($("#btnCustomWidgetAddClose")) $("#btnCustomWidgetAddClose").onclick = () => { if (typeof closeCustomWidgetAddModal === "function") closeCustomWidgetAddModal(); };
  if ($("#customWidgetAddModal")) {
    $("#customWidgetAddModal").onclick = (e) => {
      if (e.target === $("#customWidgetAddModal") && typeof closeCustomWidgetAddModal === "function") closeCustomWidgetAddModal();
    };
  }
  $$(".custom-widget-kind-btn").forEach((btn) => {
    btn.onclick = () => {
      if (typeof populateCustomWidgetAddModal === "function") populateCustomWidgetAddModal(btn.dataset.wkind);
    };
  });
  if ($("#customWidgetTargetSel")) {
    $("#customWidgetTargetSel").onchange = () => {
      const k = typeof _customWidgetAddKind === "string" ? _customWidgetAddKind : "fader";
      if ($("#customWidgetLabelInp") && typeof getDefaultCustomWidgetLabel === "function") {
        $("#customWidgetLabelInp").value = getDefaultCustomWidgetLabel(k, $("#customWidgetTargetSel").value);
      }
    };
  }
  if ($("#customWidgetOrientSel")) {
    $("#customWidgetOrientSel").onchange = () => {
      if ($("#customWidgetSizeSel")) {
        $("#customWidgetSizeSel").value = $("#customWidgetOrientSel").value === "v" ? "1x2" : "4x1";
      }
    };
  }
  if ($("#btnCustomWidgetAddConfirm")) {
    $("#btnCustomWidgetAddConfirm").onclick = () => {
      const k = typeof _customWidgetAddKind === "string" ? _customWidgetAddKind : "fader";
      const created = addCustomWidgetItem(k, {
        target: $("#customWidgetTargetSel") ? $("#customWidgetTargetSel").value : "",
        orient: $("#customWidgetOrientSel") ? $("#customWidgetOrientSel").value : "h",
        size: $("#customWidgetSizeSel") ? $("#customWidgetSizeSel").value : "",
        label: $("#customWidgetLabelInp") ? $("#customWidgetLabelInp").value : ""
      });
      if (created && typeof closeCustomWidgetAddModal === "function") closeCustomWidgetAddModal();
    };
  }
  if ($("#btnCustomAddDivider")) {
    $("#btnCustomAddDivider").onclick = () => {
      if (guardLiveLocked("Tambah Pemisah")) return;
      const pg = getActiveCustomPage();
      if ((pg.items || []).length >= 60) {
        showToast("Halaman Custom penuh (maks 60 item).", "warn");
        return;
      }
      const nm = prompt("Nama garis pemisah (kosongkan untuk garis polos):", "");
      if (nm === null) return;
      pushUndo();
      const cleanLabel = nm.trim().slice(0, 34);
      pg.items.push({
        id: "div_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        pinKey: "divider",
        label: cleanLabel,
        sub: "",
        color: "default",
        size: "4x1",
        span2: true,
        customLabel: true,
        hotkeyCode: "",
        hotkeyLabel: ""
      });
      persist();
      renderCustomBoard();
      showToast(cleanLabel ? `Pemisah "${cleanLabel}" ditambahkan.` : "Garis pemisah polos ditambahkan.", "ok");
    };
  }
  if ($("#btnCustomKbdEnable")) {
    $("#btnCustomKbdEnable").onclick = () => {
      if (!state.customKbd || typeof state.customKbd !== "object") {
        state.customKbd = { enabled: true, wakeKeyCode: "", wakeKeyLabel: "", idleWarnSec: 180 };
      }
      state.customKbd.enabled = !state.customKbd.enabled;
      if (!state.customKbd.enabled && typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
      persist();
      if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
    };
  }
  if ($("#btnCustomWakeKey")) {
    $("#btnCustomWakeKey").onclick = () => {
      if (guardLiveLocked("Atur Wake Key")) return;
      if (typeof startKbdLearn === "function") startKbdLearn({ kind: "wake" });
    };
  }
  if ($("#btnCustomWakeKeyClear")) {
    $("#btnCustomWakeKeyClear").onclick = () => {
      if (guardLiveLocked("Hapus Wake Key")) return;
      if (!state.customKbd) return;
      pushUndo();
      state.customKbd.wakeKeyCode = "";
      state.customKbd.wakeKeyLabel = "";
      persist();
      if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
      if (typeof kbdRuntime !== "undefined" && kbdRuntime.testerMounted && typeof mountKeyboardTesterUI === "function") mountKeyboardTesterUI();
      showToast("Wake Key dihapus.", "info");
    };
  }
  if ($("#btnCustomKbdLearnCancel")) {
    $("#btnCustomKbdLearnCancel").onclick = () => {
      if (typeof cancelKbdLearn === "function") cancelKbdLearn();
    };
  }

  // Bar Aksi Melayang Mode Atur Susunan & Pindah 2-Ketuk
  if ($("#btnCustomActMove")) $("#btnCustomActMove").onclick = () => { if (typeof startCustomTwoTapMove === "function") startCustomTwoTapMove(); };
  if ($("#btnCustomActMap")) $("#btnCustomActMap").onclick = () => {
    if (customEditSelectedId && typeof startKbdLearn === "function") {
      startKbdLearn({ kind: "item", itemId: customEditSelectedId, pageId: getActiveCustomPage().id });
    }
  };
  if ($("#btnCustomActEdit")) $("#btnCustomActEdit").onclick = () => {
    if (customEditSelectedId && typeof openCustomItemEditModal === "function") openCustomItemEditModal(customEditSelectedId);
  };
  if ($("#btnCustomActDel")) $("#btnCustomActDel").onclick = () => { if (typeof deleteSelectedCustomItem === "function") deleteSelectedCustomItem(); };
  if ($("#btnCustomActClear")) $("#btnCustomActClear").onclick = () => { if (typeof resetCustomEditSelection === "function") resetCustomEditSelection(); };
  if ($("#btnCustomMoveTop")) $("#btnCustomMoveTop").onclick = () => { if (typeof moveCustomSourceToTop === "function") moveCustomSourceToTop(); };
  if ($("#btnCustomMoveCancel")) $("#btnCustomMoveCancel").onclick = () => { if (typeof cancelCustomTwoTapMove === "function") cancelCustomTwoTapMove(); };

  // Modal Edit Ringkas Item Custom
  if ($("#btnCustomItemEditClose")) $("#btnCustomItemEditClose").onclick = () => { if (typeof closeCustomItemEditModal === "function") closeCustomItemEditModal(); };
  if ($("#btnCustomItemEditDone")) $("#btnCustomItemEditDone").onclick = () => { if (typeof closeCustomItemEditModal === "function") closeCustomItemEditModal(); };
  if ($("#customItemEditModal")) $("#customItemEditModal").onclick = (e) => {
    if (e.target === $("#customItemEditModal") && typeof closeCustomItemEditModal === "function") closeCustomItemEditModal();
  };
  if ($("#customItemEditNameInp")) {
    $("#customItemEditNameInp").onchange = () => { if (typeof saveCustomItemEditModalName === "function") saveCustomItemEditModalName(); };
    $("#customItemEditNameInp").onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (typeof closeCustomItemEditModal === "function") closeCustomItemEditModal(true);
      }
    };
  }
  if ($("#btnCustomItemEditMap")) $("#btnCustomItemEditMap").onclick = () => {
    const id = customItemEditModalId;
    if (!id) return;
    if (typeof closeCustomItemEditModal === "function") closeCustomItemEditModal(true);
    if (typeof startKbdLearn === "function") startKbdLearn({ kind: "item", itemId: id, pageId: getActiveCustomPage().id });
  };
  if ($("#btnCustomItemEditClearKey")) $("#btnCustomItemEditClearKey").onclick = () => {
    if (!customItemEditModalId) return;
    if (typeof saveCustomItemEditModalName === "function") saveCustomItemEditModalName();
    const pg = getActiveCustomPage();
    const item = (pg.items || []).find((x) => x.id === customItemEditModalId);
    if (!item || !item.hotkeyCode) return;
    pushUndo();
    item.hotkeyCode = "";
    item.hotkeyLabel = "";
    persist();
    renderCustomBoard();
    if (typeof openCustomItemEditModal === "function") openCustomItemEditModal(item.id);
    if (kbdRuntime.testerMounted) mountKeyboardTesterUI();
    showToast("Shortcut keyboard dihapus.", "info");
  };

  // Modal Mapping Keyboard + Ambil Alih 1-Klik
  if ($("#btnCustomKbdMapClose")) $("#btnCustomKbdMapClose").onclick = () => { if (typeof cancelKbdLearn === "function") cancelKbdLearn(); };
  if ($("#btnCustomKbdMapCancel")) $("#btnCustomKbdMapCancel").onclick = () => { if (typeof cancelKbdLearn === "function") cancelKbdLearn(); };
  if ($("#customKbdMapModal")) $("#customKbdMapModal").onclick = (e) => {
    if (e.target === $("#customKbdMapModal") && typeof cancelKbdLearn === "function") cancelKbdLearn();
  };
  if ($("#btnCustomKbdTakeover")) $("#btnCustomKbdTakeover").onclick = () => { if (typeof confirmKbdConflictTakeover === "function") confirmKbdConflictTakeover(); };
  if ($("#btnCustomKbdMapClear")) $("#btnCustomKbdMapClear").onclick = () => { if (typeof clearCurrentLearnTargetKey === "function") clearCurrentLearnTargetKey(); };

  // Capture-phase interceptor untuk Mode Pilih Tombol (NON-DESTRUKTIF: tombol asli tidak pernah hilang!)
  const handleCustomPickCapture = (e, requirePinnablePanel) => {
    if (!customPickMode) return;
    const btnEl = e.target.closest(".cue-temp-card") || e.target.closest("button");
    if (!btnEl) return;
    if (requirePinnablePanel) {
      const panelEl = btnEl.closest(".tab-panel");
      if (!panelEl || !PINNABLE_PANEL_IDS.includes(panelEl.id)) return;
    }
    if (btnEl.classList.contains("no-pin") || btnEl.classList.contains("safe-beam-cmd")) return;

    e.preventDefault();
    e.stopPropagation();

    const info = extractPinInfoFromButton(btnEl);
    if (!info) return;
    pinInfoToActiveCustomPage(info);
  };
  $("#ctrlScroll").addEventListener("click", (e) => handleCustomPickCapture(e, true), true);
  if ($("#masterBarWrap")) {
    $("#masterBarWrap").addEventListener("click", (e) => handleCustomPickCapture(e, false), true);
  }
  if ($("#stageTopRightBar")) {
    $("#stageTopRightBar").addEventListener("click", (e) => handleCustomPickCapture(e, false), true);
  }
  if ($("#quickDock")) {
    $("#quickDock").addEventListener("click", (e) => handleCustomPickCapture(e, false), true);
  }

  // Safe Hold 3s Lamp ON / Lamp OFF / Motor Reset
  $$(".safe-beam-cmd").forEach((btn) => {
    bindHoldAction(btn, 3000, () => triggerSafeBeamCmd(btn.dataset.cmd), btn.querySelector(".hold-fill"));
  });
}

function bindEventsFader() {
  // TAB 2: TAB FADER PRO (PROGRAMMER BAR · DECK 3-IN-1 · 3 MODE FADER · FAN/REL · POPOVER · COPY)
  if ($("#btnSelPrev")) $("#btnSelPrev").onclick = () => stepFixtureSelection(-1);
  if ($("#btnSelNext")) $("#btnSelNext").onclick = () => stepFixtureSelection(1);
  if ($("#btnFaderHighlight")) $("#btnFaderHighlight").onclick = () => toggleFaderHighlight();
  if ($("#btnFaderLowlightToggle")) $("#btnFaderLowlightToggle").onclick = () => toggleFaderLowlight();
  $$(".fader-ll-col-btn").forEach((b) => {
    b.onclick = () => setFaderLowlightPreset(b.dataset.llcol || "blue");
  });
  $$(".fader-ll-lvl-btn").forEach((b) => {
    b.onclick = () => setFaderLowlightPreset(null, Number(b.dataset.lllvl || 20));
  });
  if ($("#btnFaderBlind")) $("#btnFaderBlind").onclick = () => toggleFaderBlind();
  if ($("#btnBlindModeToggle")) $("#btnBlindModeToggle").onclick = () => setFaderBlindMode(faderBlindMode === "freeze" ? "live" : "freeze");
  if ($("#btnBlindFadeCycle")) $("#btnBlindFadeCycle").onclick = () => cycleFaderBlindFade();
  if ($("#btnBlindViewToggle")) $("#btnBlindViewToggle").onclick = () => setFaderBlindView(faderBlindView === "live" ? "blind" : "live");
  if ($("#btnBlindGrabLive")) $("#btnBlindGrabLive").onclick = () => grabLiveToBlind();
  if ($("#btnBlindClearSel")) $("#btnBlindClearSel").onclick = () => clearBlindSelectedFixtures();
  if ($("#btnBlindUndo")) $("#btnBlindUndo").onclick = () => { if (typeof doBlindUndo === "function") doBlindUndo(); };
  if ($("#btnBlindRedo")) $("#btnBlindRedo").onclick = () => { if (typeof doBlindRedo === "function") doBlindRedo(); };
  if ($("#btnBlindRevert")) $("#btnBlindRevert").onclick = () => revertFaderBlind();
  if ($("#btnBlindCommit")) $("#btnBlindCommit").onclick = () => commitFaderBlind();
  if ($("#btnCopyAttrOpen")) $("#btnCopyAttrOpen").onclick = openCopyAttrModal;
  if ($("#btnCopyAttrClose")) $("#btnCopyAttrClose").onclick = closeCopyAttrModal;
  if ($("#copyAttrModal")) $("#copyAttrModal").onclick = (e) => { if (e.target === $("#copyAttrModal")) closeCopyAttrModal(); };
  if ($("#btnCopyAttrRun")) $("#btnCopyAttrRun").onclick = executeCopyAttributes;
  $$(".fader-clear-mask-btn").forEach((btn) => {
    btn.onclick = () => {
      if (typeof clearSelectedFixtureAttrs === "function") clearSelectedFixtureAttrs(btn.dataset.clearAttr || "all");
    };
  });

  $$(".sel-quick").forEach((btn) => {
    btn.onclick = () => {
      const q = btn.dataset.q;
      const next = new Set();
      const beams = getBeamIndicesSorted();
      state.fx.forEach((f, i) => {
        if (q === "all") next.add(i);
        else if (q === "odd" && i % 2 === 0) next.add(i);
        else if (q === "even" && i % 2 === 1) next.add(i);
        else if (q === "beam" && f.type === "beam") next.add(i);
        else if (q === "par" && f.type === "par") next.add(i);
        else if (q === "strobe" && f.type === "strobe") next.add(i);
        else if (q === "inv" && !sel.has(i)) next.add(i);
        else if (q === "left" && f.x <= 0.05) next.add(i);
        else if (q === "right" && f.x > 0.05) next.add(i);
        else if (q === "outer" && beams.length >= 2 && (i === beams[0] || i === beams[beams.length - 1])) next.add(i);
        else if (q === "inner" && beams.length >= 3 && beams.includes(i) && i !== beams[0] && i !== beams[beams.length - 1]) next.add(i);
      });
      if (!next.size) { showToast("Tidak ada lampu yang cocok.", "warn"); return; }
      sel = next; renderedFaderMode = ""; renderColorSwatches(); syncSelectionUI(); syncFadersAndRig();
    };
  });
  if ($("#btnLocateSel")) $("#btnLocateSel").onclick = () => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Locate Lampu")) return;
    if (!sel.size) return;
    pushUndo();
    if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false);
    sel.forEach((idx) => { if (state.fx[idx]) applyLocateToFixture(state.fx[idx]); });
    syncFadersAndRig(); markDmxDirty(); persist();
    showToast(`🎯 Locate diterapkan ke ${sel.size} lampu terpilih!`, "ok");
  };
  if ($("#btnSaveFxGroup")) $("#btnSaveFxGroup").onclick = () => {
    if (guardLiveLocked("Buat Grup Lampu")) return;
    if (!sel.size) { showToast("Pilih minimal 1 lampu dulu.", "warn"); return; }
    const nm = prompt("Nama Grup Lampu Bebas:", "Grup " + ((state.customGroups || []).length + 1));
    if (!nm || !nm.trim()) return;
    pushUndo();
    if (!Array.isArray(state.customGroups)) state.customGroups = [];
    state.customGroups.push({
      id: "grp_" + Date.now(),
      name: nm.trim().slice(0, 24),
      indices: Array.from(sel).sort((a, b) => a - b)
    });
    if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
    if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
    if (typeof syncPtLimitControlsUI === "function") syncPtLimitControlsUI();
    syncSelectionUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); if (typeof syncPixelMapUI === "function") syncPixelMapUI(); if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI(); renderSplitColorSelects(); persist(true);
    showToast(`★ Grup "${nm.trim()}" disimpan (otomatis tersedia di Group Master, Chase, Split & Tab Custom)!`, "ok");
  };

  // Deck Flip 3-in-1 (Posisi X-Y / Warna / Palette)
  $$(".fader-deck-tab").forEach((b) => {
    b.onclick = () => {
      faderDeckTab = b.dataset.dtab || "pos";
      syncFaderProUI();
    };
  });
  $$(".fader-col-sub").forEach((b) => {
    b.onclick = () => {
      faderColorSub = b.dataset.csub || "swatch";
      syncFaderProUI();
    };
  });
  if ($("#btnFaderXyFine")) {
    $("#btnFaderXyFine").onclick = () => {
      faderXyFine = !faderXyFine;
      syncFaderProUI();
    };
  }
  if ($("#btnMirrorPan")) $("#btnMirrorPan").onclick = () => { state.mirrorPan = !state.mirrorPan; syncMasterBarUI(); persist(); };
  if ($("#btnFlipHead")) {
    $("#btnFlipHead").onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Flip Head 180°")) return;
      const beams = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === "beam");
      if (!beams.length) { showToast("Pilih minimal 1 lampu Beam untuk Flip Head 180°.", "warn"); return; }
      pushUndo();
      if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false);
      let flipped = 0;
      beams.forEach((bi) => { if (flipBeamHead180(state.fx[bi])) flipped++; });
      syncFadersAndRig(); markDmxDirty(); persist();
      if (flipped === 0) {
        showToast("⚠ Flip Head 180° dibatalkan: posisi flip keluar rentang Pan / batas Limiter.", "warn");
      } else if (flipped < beams.length) {
        showToast(`🔄 Flip Head 180° diterapkan ke ${flipped}/${beams.length} Beam (${beams.length - flipped} dilewati karena batas Pan/Limiter).`, "warn");
      } else {
        showToast(`🔄 Flip Head 180° diterapkan ke ${flipped} Beam (arah sorotan tetap sama).`, "ok");
      }
    };
  }
  $$(".fader-kelvin-btn").forEach((b) => {
    b.onclick = () => applyKelvinPreset(b.dataset.kelvin);
  });
  setupFaderXyPadEvents();
  setupFaderHsiEvents();

  // Fader View Mode, Relative, Fan/Align, Attribute Bank & Dimmer Bank All
  $$(".fader-view-btn").forEach((b) => {
    b.onclick = () => {
      faderViewMode = b.dataset.fview || "rows";
      renderedFaderMode = "";
      syncFaderProUI();
      syncFadersAndRig();
    };
  });
  if ($("#btnFaderRel")) {
    $("#btnFaderRel").onclick = () => {
      faderRelMode = !faderRelMode;
      syncFaderProUI();
      showToast(faderRelMode ? "± Mode Relatif ON — formasi kipas/silang tetap terjaga saat geser fader." : "Mode Absolut aktif.");
    };
  }
  $$(".fader-fan-btn").forEach((b) => {
    b.onclick = () => {
      setFaderFanMode(b.dataset.fan || "off");
      if (faderFanMode !== "off" && sel.size < 2) {
        showToast("Pilih ≥ 2 lampu agar efek Fan Engine Pro terasa saat menggeser fader / XY Pad.", "info");
      }
    };
  });
  if ($("#btnFaderFanParts")) {
    $("#btnFaderFanParts").onclick = () => cycleFaderFanParts();
  }
  if ($("#faderAlignAttrSel")) {
    $("#faderAlignAttrSel").onchange = (e) => {
      faderAlignAttr = e.target.value || "pos";
      syncFaderProUI();
    };
  }
  if ($("#btnAlignFirst")) $("#btnAlignFirst").onclick = () => applyAlignSelectedFixtures("first");
  if ($("#btnAlignGrad"))  $("#btnAlignGrad").onclick  = () => applyAlignSelectedFixtures("gradient");
  if ($("#btnAlignLast"))  $("#btnAlignLast").onclick  = () => applyAlignSelectedFixtures("last");
  $$(".fader-attr-btn").forEach((b) => {
    b.onclick = () => {
      faderAttrBank = b.dataset.abank || "all";
      renderedFaderMode = "";
      syncFaderProUI();
      syncFadersAndRig();
    };
  });
  if ($("#btnDimBankAllFull")) {
    $("#btnDimBankAllFull").onclick = () => {
      pushUndo();
      state.fx.forEach((f) => { f.dim = 255; });
      triggerBeamFxRefresh(null, 150);
      syncFadersAndRig(); markDmxDirty(); persist();
    };
  }
  if ($("#btnDimBankAllZero")) {
    $("#btnDimBankAllZero").onclick = () => {
      pushUndo();
      state.fx.forEach((f) => { f.dim = 0; });
      syncFadersAndRig(); markDmxDirty(); persist();
    };
  }

  // Precision DMX Numeric Popover Events
  if ($("#faderPrecClose")) $("#faderPrecClose").onclick = closeFaderPrecisionPopover;
  if ($("#faderPrecModal")) $("#faderPrecModal").onclick = (e) => { if (e.target === $("#faderPrecModal")) closeFaderPrecisionPopover(); };
  $$(".fprec-preset").forEach((b) => {
    b.onclick = () => commitFaderPrecisionValue(Number(b.dataset.val), true);
  });
  $$(".fprec-step").forEach((b) => {
    b.onclick = () => {
      const inp = $("#faderPrecValInp");
      const cur = Number((inp && inp.value) || 0);
      commitFaderPrecisionValue(clamp(cur + Number(b.dataset.delta || 0), 0, 255), false);
    };
  });
  if ($("#faderPrecApply")) {
    $("#faderPrecApply").onclick = () => {
      const inp = $("#faderPrecValInp");
      commitFaderPrecisionValue(inp ? Number(inp.value) : 0, true);
    };
  }
  if ($("#faderPrecValInp")) {
    $("#faderPrecValInp").onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitFaderPrecisionValue(Number(e.target.value), true);
      }
    };
  }
}

function bindEventsFxChase() {
  // TAB 3: POLA 3-TIPE PRO (60 BEAM · 20 PAR LED · 20 STROBE) & CHASE PRO
  const getActiveFxCfg = () => (fxActiveTab === "par" ? state.ppPar : (fxActiveTab === "strobe" ? state.ppStrobe : state.pp));

  if ($("#fxSizeMaster")) {
    $("#fxSizeMaster").oninput = (e) => {
      if (typeof setMasterFxSizeMul === "function") setMasterFxSizeMul(Number(e.target.value), false);
      else {
        if (!state.fxMaster) state.fxMaster = { sizeMul: 100, softSec: 0 };
        state.fxMaster.sizeMul = clamp(Math.round(Number(e.target.value)), 0, 150);
        syncPatternUI(); persist();
      }
    };
  }
  if ($("#fxSoftSec")) {
    $("#fxSoftSec").onchange = (e) => {
      if (!state.fxMaster) state.fxMaster = { sizeMul: 100, softSec: 0 };
      const v = Number(e.target.value);
      state.fxMaster.softSec = [0, 0.6, 1.5].includes(v) ? v : 0;
      syncPatternUI(); persist();
    };
  }
  if ($("#btnFxStopAll")) {
    $("#btnFxStopAll").onclick = () => {
      stopAllFxAndChase(false);
      showToast("Semua Pola FX & Chase dihentikan.");
    };
  }

  $$(".fx-type-tab").forEach((b) => {
    b.onclick = () => {
      fxActiveTab = b.dataset.fxtype || "beam";
      syncPatternUI();
    };
  });

  if ($("#fxPatTargetSel")) {
    $("#fxPatTargetSel").onchange = (e) => {
      const tp = fxActiveTab || "beam";
      const cfg = getActiveFxCfg();
      cfg.target = e.target.value || "all";
      if (tp === "beam" && patTargets && patTargets.length && !fxStopping.beam) {
        const tg = resolvePatternTargetsForType("beam", cfg.target);
        if (tg.length) patTargets = tg;
      } else if (tp === "par" && parPatActive && !fxStopping.par) {
        const tg = getParPatternTargetIndices();
        if (tg.length) parPatTargets = tg;
      } else if (tp === "strobe" && strobePatActive && !fxStopping.strobe) {
        const tg = getStrobePatternTargetIndices();
        if (tg.length) strobePatTargets = tg;
      }
      syncPatternUI(); persist();
    };
  }

  $("#patSize").oninput = (e) => {
    const v = Number(e.target.value);
    if (fxActiveTab === "par") state.ppPar.intensity = clamp(v, 10, 100);
    else if (fxActiveTab === "strobe") state.ppStrobe.intensity = clamp(v, 10, 100);
    else {
      const sz = clamp(v, 5, 127);
      state.pp.size = sz;
      state.pp.panSize = sz;
      state.pp.tiltSize = sz;
    }
    syncPatternUI(); persist();
  };
  $("#patPeriod").oninput = (e) => {
    const v = Number(e.target.value);
    const cfg = getActiveFxCfg();
    if (state.bpmSync) cfg.beats = typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(v, 4) : clamp(v, 0.25, 16);
    else cfg.period = clamp(v, fxActiveTab === "strobe" ? 0.25 : 0.5, 20);
    syncPatternUI(); persist();
  };
  $("#patSpread").oninput = (e) => {
    const cfg = getActiveFxCfg();
    cfg.spread = clamp(Number(e.target.value), 0, 100);
    syncPatternUI(); persist();
  };
  $$(".fx-phase-chip").forEach((ch) => {
    ch.onclick = () => {
      const cfg = getActiveFxCfg();
      cfg.spread = clamp(Number(ch.dataset.spread) || 0, 0, 100);
      syncPatternUI(); persist();
    };
  });

  // Foldout Lanjutan Pola & MAtricks
  if ($("#patPanSize")) {
    $("#patPanSize").oninput = (e) => {
      state.pp.panSize = clamp(Math.round(Number(e.target.value)), 0, 127);
      const tSz = Number.isFinite(Number(state.pp.tiltSize)) ? Number(state.pp.tiltSize) : state.pp.size;
      state.pp.size = clamp(Math.round((state.pp.panSize + tSz) / 2), 5, 127);
      syncPatternUI(); persist();
    };
  }
  if ($("#patTiltSize")) {
    $("#patTiltSize").oninput = (e) => {
      state.pp.tiltSize = clamp(Math.round(Number(e.target.value)), 0, 127);
      const pSz = Number.isFinite(Number(state.pp.panSize)) ? Number(state.pp.panSize) : state.pp.size;
      state.pp.size = clamp(Math.round((pSz + state.pp.tiltSize) / 2), 5, 127);
      syncPatternUI(); persist();
    };
  }
  if ($("#patRotate")) {
    $("#patRotate").oninput = (e) => {
      state.pp.rotate = clamp(Math.round(Number(e.target.value)), 0, 360);
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatColA")) {
    $("#fxPatColA").oninput = (e) => {
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.colA = e.target.value;
      cfg.useRecipeA = false;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatColB")) {
    $("#fxPatColB").oninput = (e) => {
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.colB = e.target.value;
      cfg.useRecipeB = false;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); persist();
    };
  }
  if ($("#btnFxPatRecipeA")) {
    $("#btnFxPatRecipeA").onclick = () => {
      if (fxActiveTab === "beam") return;
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.useRecipeA = !cfg.useRecipeA;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); markDmxDirty(); persist();
    };
  }
  if ($("#btnFxPatRecipeB")) {
    $("#btnFxPatRecipeB").onclick = () => {
      if (fxActiveTab === "beam") return;
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.useRecipeB = !cfg.useRecipeB;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); markDmxDirty(); persist();
    };
  }
  if ($("#btnFxPatRecipeAB")) {
    $("#btnFxPatRecipeAB").onclick = () => {
      if (fxActiveTab === "beam") return;
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      const next = !(cfg.useRecipeA && cfg.useRecipeB);
      cfg.useRecipeA = next; cfg.useRecipeB = next;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); markDmxDirty(); persist();
    };
  }
  if ($("#fxPatWaveform")) {
    $("#fxPatWaveform").onchange = (e) => {
      if (fxActiveTab === "beam") return;
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.waveform = ["off", "snap", "smooth", "meteor", "ramp"].includes(e.target.value) ? e.target.value : "off";
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatWidth")) {
    $("#fxPatWidth").oninput = (e) => {
      if (fxActiveTab === "beam") return;
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.width = clamp(Math.round(Number(e.target.value)), 15, 85);
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatFloor")) {
    $("#fxPatFloor").oninput = (e) => {
      if (fxActiveTab === "beam") return;
      const cfg = fxActiveTab === "strobe" ? state.ppStrobe : state.ppPar;
      cfg.floor = clamp(Math.round(Number(e.target.value)), 0, 60);
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatDirSel")) {
    $("#fxPatDirSel").onchange = (e) => {
      const cfg = getActiveFxCfg();
      cfg.dirMode = ["fwd", "rev", "bounce"].includes(e.target.value) ? e.target.value : "fwd";
      cfg.rev = cfg.dirMode === "rev";
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatBlockSel")) {
    $("#fxPatBlockSel").onchange = (e) => {
      const cfg = getActiveFxCfg();
      cfg.block = [1, 2, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 1;
      syncPatternUI(); persist();
    };
  }
  if ($("#fxPatGroupSel")) {
    $("#fxPatGroupSel").onchange = (e) => {
      const cfg = getActiveFxCfg();
      cfg.group = [0, 2, 3, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 0;
      syncPatternUI(); persist();
    };
  }
  if ($("#btnPatMirror")) {
    $("#btnPatMirror").onclick = () => {
      const cfg = getActiveFxCfg();
      const curW = typeof resolveMatricksWings === "function" ? resolveMatricksWings(cfg) : (cfg.mirror ? 2 : 0);
      const nextW = curW === 0 ? 2 : (curW === 2 ? 4 : 0);
      cfg.wings = nextW;
      cfg.mirror = nextW >= 2;
      syncPatternUI(); persist();
    };
  }
  if ($("#btnPatShuffle")) {
    $("#btnPatShuffle").onclick = () => {
      const cfg = getActiveFxCfg();
      cfg.shuffle = !cfg.shuffle;
      if (cfg.shuffle && !cfg.shuffleSeed) cfg.shuffleSeed = 1;
      syncPatternUI(); persist();
    };
  }
  if ($("#btnPatReshuffle")) {
    $("#btnPatReshuffle").onclick = () => {
      const cfg = getActiveFxCfg();
      cfg.shuffleSeed = (Math.max(1, Number(cfg.shuffleSeed) || 1) % 9999) + 1;
      syncPatternUI(); persist();
      showToast(`Urutan acak baru (#${cfg.shuffleSeed}).`);
    };
  }
  if ($("#btnPatMatricksReset")) {
    $("#btnPatMatricksReset").onclick = () => {
      const cfg = getActiveFxCfg();
      cfg.dirMode = "fwd";
      cfg.rev = false;
      cfg.block = 1;
      cfg.group = 0;
      cfg.wings = 0;
      cfg.mirror = false;
      cfg.shuffle = false;
      syncPatternUI(); persist();
      showToast("↺ MAtricks pola direset ke normal.", "ok");
    };
  }

  $("#btnPatToggle").onclick = () => {
    const tp = fxActiveTab || "beam";
    const isOn = tp === "par"
      ? (parPatActive && !fxStopping.par)
      : (tp === "strobe" ? (strobePatActive && !fxStopping.strobe) : !!(patTargets && patTargets.length && !fxStopping.beam));
    if (isOn) requestFxStop(tp, false);
    else requestFxStart(tp, false);
  };
  if ($("#btnPatOneShot")) {
    $("#btnPatOneShot").onclick = () => {
      const tp = fxActiveTab || "beam";
      if (requestFxStart(tp, true)) {
        const lbl = tp === "par" ? "Par" : (tp === "strobe" ? "Strobe" : "Beam");
        showToast(`1× Fill-In ${lbl} dijalankan (berhenti otomatis 1 siklus).`, "ok");
      }
    };
  }
  $("#btnPatSave").onclick = () => {
    if (guardLiveLocked("Simpan Preset Pola")) return;
    if (state.patterns.length >= 60) {
      showToast("Daftar preset penuh (maks 60). Hapus preset lama dulu.", "warn");
      return;
    }
    const fk = fxActiveTab || "beam";
    const src = getActiveFxCfg();
    const labelDef = fk === "par"
      ? (PAR_PATTERNS_DEF[src.type]?.name || "Par FX")
      : (fk === "strobe" ? (STROBE_PATTERNS_DEF[src.type]?.name || "Strobe FX") : (PATTERNS_DEF[src.type]?.[0] || "Beam FX"));
    const defName = labelDef.replace(/^★\s*/, "").slice(0, 28);
    const nm = prompt(`Nama Preset Pola ${fk.toUpperCase()}:`, defName);
    if (!nm || !nm.trim()) return;
    const cleanName = nm.trim().slice(0, 32);
    pushUndo();
    state.patterns.push(Object.assign({ id: "pat_" + Date.now() + "_" + Math.floor(Math.random() * 999), name: cleanName, fxKind: fk }, JSON.parse(JSON.stringify(src))));
    syncPatternUI(); persist(true); showToast(`Preset pola "${cleanName}" disimpan.`, "ok");
  };
  if ($("#btnPatSaveCombo")) {
    $("#btnPatSaveCombo").onclick = () => {
      if (guardLiveLocked("Simpan Preset Kombo")) return;
      const beamOn = !!(patTargets && patTargets.length && !fxStopping.beam);
      const parOn = !!(parPatActive && !fxStopping.par);
      const strobeOn = !!(strobePatActive && !fxStopping.strobe);
      const chaseOn = !!(chaseRunning && !fxStopping.chase);
      if (!beamOn && !parOn && !strobeOn && !chaseOn) {
        showToast("Jalankan minimal 1 Pola (Beam/Par/Strobe) atau Chase dulu untuk disimpan jadi Kombo!", "warn");
        return;
      }
      if (state.patterns.length >= 60) {
        showToast("Daftar preset penuh (maks 60). Hapus preset lama dulu.", "warn");
        return;
      }
      const defParts = [beamOn ? "Beam" : "", parOn ? "Par" : "", strobeOn ? "Str" : "", chaseOn ? "Chase" : ""].filter(Boolean);
      const nm = prompt("Nama Preset Kombo FX:", "Kombo " + defParts.join("+"));
      if (!nm || !nm.trim()) return;
      pushUndo();
      state.patterns.push({
        id: "pat_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        name: nm.trim().slice(0, 32),
        fxKind: "combo",
        beamOn,
        pp: JSON.parse(JSON.stringify(state.pp)),
        parOn,
        ppPar: JSON.parse(JSON.stringify(state.ppPar)),
        strobeOn,
        ppStrobe: JSON.parse(JSON.stringify(state.ppStrobe)),
        chaseOn,
        chase: JSON.parse(JSON.stringify(state.chase))
      });
      syncPatternUI(); persist(true);
      showToast(`⭐ Preset Kombo "${nm.trim()}" disimpan (bisa di-Pin ke Tab Custom)!`, "ok");
    };
  }
  $("#btnPatBake").onclick = () => {
    if (guardLiveLocked("Jadikan Cue")) return;
    const fk = fxActiveTab || "beam";
    const steps = clamp(Number($("#bakeSteps").value) || 12, 4, 32);
    const hasChase = !!(chaseRunning && !fxStopping.chase && getChaseTargetIndices().length > 0);
    let period = 4, labelBase = "Bake Cue", targetVal = "all";
    let bTg = [], usePar = false, useStr = false;

    if (fk === "par") {
      const pTg = (parPatTargets && parPatTargets.length) ? parPatTargets : getParPatternTargetIndices();
      if (!pTg.length && !hasChase) { showToast("Tidak ada Par LED yang cocok untuk dijadikan Cue.", "warn"); return; }
      usePar = pTg.length ? pTg : false;
      period = usePar ? getParEffectivePeriodSec() : getChasePeriodSec();
      labelBase = usePar ? (PAR_PATTERNS_DEF[state.ppPar.type]?.name || "Par FX") : ("Chase " + state.chase.dimMode);
    } else if (fk === "strobe") {
      const sTg = (strobePatTargets && strobePatTargets.length) ? strobePatTargets : getStrobePatternTargetIndices();
      if (!sTg.length && !hasChase) { showToast("Tidak ada Strobe yang cocok untuk dijadikan Cue.", "warn"); return; }
      useStr = sTg.length ? sTg : false;
      period = useStr ? getStrobeEffectivePeriodSec() : getChasePeriodSec();
      labelBase = useStr ? (STROBE_PATTERNS_DEF[state.ppStrobe.type]?.name || "Strobe FX") : ("Chase " + state.chase.dimMode);
    } else {
      bTg = (patTargets && patTargets.length) ? patTargets : resolvePatternTargetsForType("beam", state.pp.target || "all");
      if (!bTg.length && !hasChase) { showToast("Tidak ada Pola Beam atau Chase untuk dijadikan Cue.", "warn"); return; }
      period = bTg.length ? getEffectivePeriodSec() : getChasePeriodSec();
      const pDef = PATTERNS_DEF[state.pp.type] || PATTERNS_DEF.ballyhoo;
      labelBase = bTg.length ? pDef[0] : ("Chase " + state.chase.dimMode);
    }

    const cfg = fk === "par" ? state.ppPar : (fk === "strobe" ? state.ppStrobe : state.pp);
    const fxTg = fk === "par" ? (usePar || []) : (fk === "strobe" ? (useStr || []) : bTg);
    const chTg = hasChase ? getChaseTargetIndices() : [];
    if (!hasChase && cfg && cfg.target === "all") {
      targetVal = fk;
    } else if (!hasChase && cfg && typeof cfg.target === "string" && cfg.target.startsWith("grp:")) {
      const grp = (state.customGroups || []).find((g) => g.id === cfg.target.slice(4));
      const allMatchType = !!(grp && Array.isArray(grp.indices) && grp.indices.length > 0 && grp.indices.every((i) => state.fx[i] && state.fx[i].type === fk));
      if (allMatchType) {
        targetVal = cfg.target;
      } else {
        const unionIdxs = Array.from(new Set([...fxTg, ...chTg])).sort((a, b) => a - b);
        targetVal = unionIdxs.length === state.fx.length ? "all" : ("sel:" + unionIdxs.join(","));
      }
    } else {
      const unionIdxs = Array.from(new Set([...fxTg, ...chTg])).sort((a, b) => a - b);
      targetVal = unionIdxs.length === state.fx.length ? "all" : ("sel:" + unionIdxs.join(","));
    }

    const hasPrimaryFx = fk === "par" ? !!usePar : (fk === "strobe" ? !!useStr : bTg.length > 0);
    const activeDir = hasPrimaryFx
      ? (fk === "par" ? state.ppPar.dirMode : (fk === "strobe" ? state.ppStrobe.dirMode : state.pp.dirMode))
      : (state.chase && state.chase.dirMode);
    if (activeDir === "bounce") period *= 2;

    pushUndo();
    const stepTime = Number((period / steps).toFixed(3));
    const bakedSteps = [];
    for (let k = 0; k < steps; k++) {
      const tSample = (k / steps) * period;
      bakedSteps.push({ time: stepTime, hold: 0, state: snapAll(true, tSample, bTg, hasChase, usePar, useStr) });
    }
    const bk = getActiveCueBank();
    bk.buttons.push({
      id: "cb_bake_" + Date.now(),
      name: labelBase.replace(/^★\s*/, "").slice(0, 32),
      color: fk === "par" ? "emerald" : (fk === "strobe" ? "rose" : "cyan"),
      target: targetVal,
      pressMode: "toggle",
      loop: true,
      trigger: "timer",
      beats: 2,
      curve: "linear",
      mib: false,
      snapAt: 0.5,
      timecodeSec: null,
      aiTag: "",
      mask: { pos: fk === "beam", col: true, dim: true, gobo: true, fx: false },
      dynamicFx: null,
      steps: bakedSteps
    });
    if (fk === "beam") requestFxStop("beam", true);
    if (fk === "par") requestFxStop("par", true);
    if (fk === "strobe") requestFxStop("strobe", true);
    if (hasChase) requestFxStop("chase", true);
    syncPatternUI(); syncChaseUI(); persist(true); renderCueList();
    showToast(`Tombol Cue "${labelBase.replace(/^★\s*/, "")}" (${getCueTargetShortLabel(targetVal)} · ${steps} Step) siap di Tab Cue!`, "ok");
  };

  // Chase Pro Controls (Waveform, Width, Floor, Bounce/Block/Shuffle & 4 Warna A-D)
  $("#btnChaseToggle").onclick = () => {
    const chOn = !!(chaseRunning && !fxStopping.chase);
    if (chOn) requestFxStop("chase", false);
    else requestFxStart("chase", false);
  };
  if ($("#btnChaseSave")) {
    $("#btnChaseSave").onclick = () => {
      if (guardLiveLocked("Simpan Preset Chase")) return;
      const ch = state.chase || makeDefaultChase();
      if (ch.dimMode === "none" && ch.colMode === "none") {
        showToast("Aktifkan minimal Dimmer FX atau Color Chase dulu sebelum menyimpan!", "warn");
        return;
      }
      if (state.patterns.length >= 60) {
        showToast("Daftar preset penuh (maks 60). Hapus preset lama dulu.", "warn");
        return;
      }
      const dimMap = { chase_lr: "L→R", chase_rl: "R→L", wings_in: "Wings In", wings_out: "Wings Out", odd_even: "Ganjil-Genap", sparkle: "Sparkle" };
      const colMap = { swap2: "2-Warna", swap3: "3-Warna", swap4: "4-Warna", rainbow: "Rainbow" };
      const nameParts = ["Chase"];
      if (ch.dimMode && ch.dimMode !== "none") nameParts.push(dimMap[ch.dimMode] || ch.dimMode);
      if (ch.colMode && ch.colMode !== "none") nameParts.push(colMap[ch.colMode] || ch.colMode);
      const defName = nameParts.join(" ").slice(0, 32);
      const nm = prompt("Nama Preset Chase Pro:", defName);
      if (!nm || !nm.trim()) return;
      const cleanName = nm.trim().slice(0, 32);
      pushUndo();
      state.patterns.push({
        id: "pat_ch_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        name: cleanName,
        fxKind: "chase",
        chase: JSON.parse(JSON.stringify(ch))
      });
      syncPatternUI(); persist(true);
      showToast(`⚡ Preset Chase "${cleanName}" disimpan (bisa di-Pin ke Tab Custom)!`, "ok");
    };
  }
  $("#chaseTarget").onchange = (e) => { state.chase.target = e.target.value; syncChaseUI(); persist(); };
  $("#chaseDimMode").onchange = (e) => { state.chase.dimMode = e.target.value; syncChaseUI(); persist(); };
  $("#chaseColMode").onchange = (e) => { state.chase.colMode = e.target.value; syncChaseUI(); persist(); };
  if ($("#chaseWaveform")) $("#chaseWaveform").onchange = (e) => { state.chase.waveform = e.target.value; syncChaseUI(); persist(); };
  if ($("#chaseDirMode")) $("#chaseDirMode").onchange = (e) => { state.chase.dirMode = e.target.value; syncChaseUI(); persist(); };
  if ($("#chaseBlock")) $("#chaseBlock").onchange = (e) => { state.chase.block = [1, 2, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 1; syncChaseUI(); persist(); };
  if ($("#chaseWidth")) $("#chaseWidth").oninput = (e) => { state.chase.width = clamp(Math.round(Number(e.target.value)), 15, 85); syncChaseUI(); persist(); };
  if ($("#chaseFloor")) $("#chaseFloor").oninput = (e) => { state.chase.floor = clamp(Math.round(Number(e.target.value)), 0, 60); syncChaseUI(); persist(); };
  if ($("#btnChaseWings")) {
    $("#btnChaseWings").onclick = () => {
      const curW = typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.chase) : (Number(state.chase.wings) || 0);
      state.chase.wings = curW === 0 ? 2 : (curW === 2 ? 4 : 0);
      syncChaseUI(); persist();
    };
  }
  if ($("#btnChaseShuffle")) {
    $("#btnChaseShuffle").onclick = () => {
      state.chase.shuffle = !state.chase.shuffle;
      if (state.chase.shuffle && !state.chase.shuffleSeed) state.chase.shuffleSeed = 1;
      syncChaseUI(); persist();
    };
  }
  if ($("#btnChaseReshuffle")) {
    $("#btnChaseReshuffle").onclick = () => {
      state.chase.shuffleSeed = (Math.max(1, Number(state.chase.shuffleSeed) || 1) % 9999) + 1;
      syncChaseUI(); persist();
      showToast(`Urutan acak Chase (#${state.chase.shuffleSeed}).`);
    };
  }
  if ($("#btnChaseMatricksReset")) {
    $("#btnChaseMatricksReset").onclick = () => {
      state.chase.dirMode = "fwd";
      state.chase.block = 1;
      state.chase.wings = 0;
      state.chase.shuffle = false;
      syncChaseUI(); persist();
      showToast("↺ MAtricks Chase direset ke normal.", "ok");
    };
  }
  $("#chaseColA").oninput = (e) => { state.chase.colA = e.target.value; state.chase.useRecipeA = false; if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI(); syncChaseUI(); persist(); };
  $("#chaseColB").oninput = (e) => { state.chase.colB = e.target.value; state.chase.useRecipeB = false; if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI(); syncChaseUI(); persist(); };
  if ($("#btnChaseRecipeA")) {
    $("#btnChaseRecipeA").onclick = () => {
      state.chase.useRecipeA = !state.chase.useRecipeA;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncChaseUI(); markDmxDirty(); persist();
    };
  }
  if ($("#btnChaseRecipeB")) {
    $("#btnChaseRecipeB").onclick = () => {
      state.chase.useRecipeB = !state.chase.useRecipeB;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncChaseUI(); markDmxDirty(); persist();
    };
  }
  if ($("#btnChaseRecipeAB")) {
    $("#btnChaseRecipeAB").onclick = () => {
      const next = !(state.chase.useRecipeA && state.chase.useRecipeB);
      state.chase.useRecipeA = next; state.chase.useRecipeB = next;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncChaseUI(); markDmxDirty(); persist();
    };
  }
  if ($("#chaseColC")) $("#chaseColC").oninput = (e) => { state.chase.colC = e.target.value; persist(); };
  if ($("#chaseColD")) $("#chaseColD").oninput = (e) => { state.chase.colD = e.target.value; persist(); };
  $("#chaseSpeed").oninput = (e) => {
    const v = Number(e.target.value);
    if (state.bpmSync) state.chase.beats = typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(v, 2) : clamp(v, 0.25, 16);
    else state.chase.period = clamp(v, 0.2, 8);
    syncChaseUI(); persist();
  };
}
