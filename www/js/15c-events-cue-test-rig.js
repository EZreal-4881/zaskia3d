"use strict";
/* ============================================================================
   Zaskia3D — 15c-events-cue-test-rig.js: Event Listeners (Tab Cue Pro, Tab Test Manual Raw, Tab Rig Pro)
   ============================================================================ */

function bindEventsCue() {
  // TAB 4: FINAL BUILD CUE (MULTI-TARGET · IMPOR/EKSPOR · TEMPLATE · PANDUAN MIXER)
  $$(".cue-sub-tab").forEach((b) => {
    b.onclick = () => {
      cueSubTab = b.dataset.ctab || "main";
      syncCueMibUI(false);
    };
  });
  const onMibDraftChange = () => {
    if ($("#mibFixedSec") && $("#mibFixedSecOut")) {
      $("#mibFixedSecOut").textContent = Number($("#mibFixedSec").value || 1.2).toFixed(1) + "s";
      if (typeof updateFaderTrackFill === "function") updateFaderTrackFill($("#mibFixedSec"));
    }
    if ($("#mibShutterPadMs") && $("#mibShutterPadOut")) {
      $("#mibShutterPadOut").textContent = Math.round(Number($("#mibShutterPadMs").value || 180)) + "ms";
      if (typeof updateFaderTrackFill === "function") updateFaderTrackFill($("#mibShutterPadMs"));
    }
    if ($("#mibTimeModeSel") && $("#mibFixedSecWrap")) {
      $("#mibFixedSecWrap").classList.toggle("hidden", $("#mibTimeModeSel").value !== "fixed");
    }
    mibSettingsDirty = true;
    if ($("#mibSettingDirtyBadge")) $("#mibSettingDirtyBadge").classList.remove("hidden");
  };
  ["#mibScopeSel", "#mibModeSel", "#mibTimeModeSel", "#chkMibOptics"].forEach((selId) => {
    if ($(selId)) $(selId).onchange = onMibDraftChange;
  });
  ["#mibFixedSec", "#mibShutterPadMs"].forEach((selId) => {
    if ($(selId)) $(selId).oninput = onMibDraftChange;
  });
  if ($("#btnMibSave")) {
    $("#btnMibSave").onclick = () => {
      if (guardLiveLocked("Simpan Setting MIB")) return;
      pushUndo();
      const wasOn = !!(state.mibCfg && state.mibCfg.enabled);
      const scopeVal = $("#mibScopeSel") ? $("#mibScopeSel").value : "all";
      const modeVal = $("#mibModeSel") ? $("#mibModeSel").value : "in_park";
      const timeModeVal = $("#mibTimeModeSel") ? $("#mibTimeModeSel").value : "auto";
      const fixedVal = $("#mibFixedSec") ? $("#mibFixedSec").value : 1.2;
      const padVal = $("#mibShutterPadMs") ? $("#mibShutterPadMs").value : 180;
      const optVal = $("#chkMibOptics") ? !!$("#chkMibOptics").checked : true;
      state.mibCfg = {
        enabled: wasOn,
        scope: ["all", "marked"].includes(scopeVal) ? scopeVal : "all",
        mode: ["in_park", "in_only", "autodark"].includes(modeVal) ? modeVal : "in_park",
        timeMode: ["auto", "fixed"].includes(timeModeVal) ? timeModeVal : "auto",
        fixedSec: Number(safeNum(fixedVal, 0.4, 3.0, 1.2).toFixed(1)),
        shutterPadMs: Math.round(safeNum(padVal, 100, 350, 180)),
        includeOptics: optVal
      };
      mibSettingsDirty = false;
      persist(true);
      syncCueMibUI(true);
      showToast("💾 Setting MIB disimpan!", "ok");
    };
  }
  if ($("#btnMibReset")) {
    $("#btnMibReset").onclick = () => {
      if (guardLiveLocked("Reset Setting MIB")) return;
      pushUndo();
      const wasOn = !!(state.mibCfg && state.mibCfg.enabled);
      state.mibCfg = Object.assign(makeDefaultMibCfg(), { enabled: wasOn });
      mibSettingsDirty = false;
      persist(true);
      syncMasterBarUI();
      syncCueMibUI(true);
      showToast("↺ Setting MIB dikembalikan ke default.", "ok");
    };
  }
  $("#cueBankSelect").onchange = (e) => { if (typeof releaseAllMomentaryTouchAndSlots === "function") releaseAllMomentaryTouchAndSlots(); state.activeCueBankId = e.target.value; lastCueIdx = -1; if (typeof clearEditStepPreview === "function") clearEditStepPreview(); persist(); renderCueList(); };
  $("#btnCueAddBank").onclick = () => {
    if (guardLiveLocked("Tambah Bank")) return;
    const nm = prompt("Nama Bank Cue Baru:", "Bank " + (state.cueBanks.length + 1));
    if (!nm || !nm.trim()) return;
    pushUndo();
    const nb = { id: "bank_" + Date.now(), name: nm.trim().slice(0, 32), buttons: [] };
    state.cueBanks.push(nb);
    state.activeCueBankId = nb.id;
    lastCueIdx = -1;
    persist(); renderCueList();
  };
  $("#btnCueRenBank").onclick = () => {
    if (guardLiveLocked("Ubah Nama Bank")) return;
    const bk = getActiveCueBank();
    const nm = prompt("Nama baru untuk Bank ini:", bk.name);
    if (!nm || !nm.trim()) return;
    pushUndo();
    bk.name = nm.trim().slice(0, 32);
    persist(); renderCueList();
  };
  $("#btnCueDelBank").onclick = () => {
    if (guardLiveLocked("Hapus Bank")) return;
    if (state.cueBanks.length <= 1) { showToast("Minimal harus ada 1 Bank Cue.", "warn"); return; }
    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
    const idx = state.cueBanks.findIndex((b) => b.id === state.activeCueBankId);
    const delBank = idx >= 0 ? state.cueBanks[idx] : null;
    if (isB && delBank && typeof blindCueTarget !== "undefined" && blindCueTarget && Array.isArray(delBank.buttons) && delBank.buttons.some((b) => b && b.id === blindCueTarget.btnId)) {
      if (typeof revertFaderBlind === "function") revertFaderBlind(true);
    }
    if (typeof clearEditStepPreview === "function") clearEditStepPreview();
    if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
    cueSlots.filter((s) => s.bankId === state.activeCueBankId).forEach((s) => stopCueSlotByBtnId(s.btnId, false, false));
    if (idx >= 0) state.cueBanks.splice(idx, 1);
    state.activeCueBankId = state.cueBanks[0].id;
    lastCueIdx = -1;
    persist(); renderCueList(); renderCustomBoard();
  };
  $("#btnCueViewMode").onclick = () => {
    if (guardLiveLocked("Mode Edit Cue")) return;
    cueViewEditMode = !cueViewEditMode;
    if (!cueViewEditMode && typeof clearEditStepPreview === "function") clearEditStepPreview();
    renderCueList();
  };
  if ($("#cueTemplateSel")) {
    $("#cueTemplateSel").onchange = (e) => {
      const k = e.target.value;
      e.target.value = "";
      if (k) applyCueTemplatePack(k);
    };
  }
  if ($("#btnExportCueBank")) $("#btnExportCueBank").onclick = () => exportCueJson("bank");
  if ($("#btnOpenMixerGuide")) $("#btnOpenMixerGuide").onclick = () => openMixerGuideModal();
  if ($("#impCueFile")) {
    $("#impCueFile").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const importedBtns = parseImportedCueJson(String(reader.result || ""));
          if (liveLocked) {
            openMixerGuideModal(null, importedBtns);
            showToast("🔒 Live Lock aktif — Cue dibuka di Panduan Mixer (baca-saja).", "info");
            return;
          }
          const addNow = confirm(
            `Berhasil membaca ${importedBtns.length} Tombol Cue dari "${file.name}".\n\n` +
            `• OK = Tambahkan ke Bank Cue aktif (Cue lama aman) lalu buka Panduan Mixer.\n` +
            `• Batal = Buka Panduan Input Mixer saja tanpa menambah ke Bank.`
          );
          if (addNow) {
            appendImportedCueButtonsToActiveBank(importedBtns);
            const bk = getActiveCueBank();
            const firstNew = bk.buttons[bk.buttons.length - importedBtns.length];
            openMixerGuideModal(firstNew ? firstNew.id : null);
            showToast(`📥 ${importedBtns.length} Cue ditambahkan ke ${bk.name} & Panduan Mixer dibuka!`, "ok");
          } else {
            openMixerGuideModal(null, importedBtns);
            showToast(`📋 ${importedBtns.length} Cue dibuka di Panduan Mixer (baca-saja).`, "info");
          }
        } catch (err) {
          showToast("Gagal impor Cue: " + (err.message || err), "bad");
        }
      };
      reader.readAsText(file);
    };
  }

  // Mixer Guide Modal Events
  if ($("#btnMgClose")) $("#btnMgClose").onclick = closeMixerGuideModal;
  if ($("#mixerGuideModal")) $("#mixerGuideModal").onclick = (e) => { if (e.target === $("#mixerGuideModal")) closeMixerGuideModal(); };
  if ($("#mgCueSelect")) {
    $("#mgCueSelect").onchange = (e) => {
      mixerGuide.selectedIdx = Number(e.target.value) || 0;
      mixerGuide.stepIdx = 0;
      mixerGuide.bakedStepsOverride = null;
      mixerGuide.checkedSteps = {};
      renderMixerGuideModal();
    };
  }
  if ($("#btnMgResetSplit")) {
    $("#btnMgResetSplit").onclick = () => {
      mixerGuide.bakedStepsOverride = null;
      mixerGuide.stepIdx = 0;
      mixerGuide.checkedSteps = {};
      renderMixerGuideModal();
    };
  }
  if ($("#mgFmtScan")) $("#mgFmtScan").onclick = () => { mixerGuide.format = "scan"; renderMixerGuideModal(); };
  if ($("#mgFmtDmx"))  $("#mgFmtDmx").onclick  = () => { mixerGuide.format = "dmx"; renderMixerGuideModal(); };
  if ($("#chkMgHideZero")) $("#chkMgHideZero").onchange = (e) => { mixerGuide.hideZero = e.target.checked; renderMixerGuideModal(); };
  if ($("#chkMgDelta"))    $("#chkMgDelta").onchange    = (e) => { mixerGuide.deltaOnly = e.target.checked; renderMixerGuideModal(); };
  if ($("#btnMgPreview3D")) {
    $("#btnMgPreview3D").onclick = () => {
      mixerGuide.preview3d = !mixerGuide.preview3d;
      renderMixerGuideModal();
    };
  }
  $$(".mg-fx-split-btn").forEach((b) => {
    b.onclick = () => {
      const btn = getMixerGuideActiveCue();
      if (btn) bakeDynamicFxForMixerPreview(btn, Number(b.dataset.steps) || 8);
    };
  });
  if ($("#btnMgPrev")) $("#btnMgPrev").onclick = () => { mixerGuide.stepIdx = Math.max(0, mixerGuide.stepIdx - 1); renderMixerGuideModal(); };
  if ($("#btnMgNext")) $("#btnMgNext").onclick = () => {
    const stps = getMixerGuideSteps(getMixerGuideActiveCue());
    mixerGuide.stepIdx = Math.min(Math.max(0, stps.length - 1), mixerGuide.stepIdx + 1);
    renderMixerGuideModal();
  };
  if ($("#chkMgStepDone")) {
    $("#chkMgStepDone").onchange = (e) => {
      mixerGuide.checkedSteps[`${mixerGuide.selectedIdx}:${mixerGuide.stepIdx}`] = e.target.checked;
      renderMixerGuideModal();
    };
  }
  if ($("#mgAddExternalBtn")) {
    $("#mgAddExternalBtn").onclick = () => {
      if (guardLiveLocked("Tambah Cue Impor")) return;
      const cnt = appendImportedCueButtonsToActiveBank(mixerGuide.sourceButtons);
      mixerGuide.isExternalImport = false;
      mixerGuide.sourceButtons = getActiveCueBank().buttons;
      mixerGuide.selectedIdx = Math.max(0, mixerGuide.sourceButtons.length - cnt);
      renderMixerGuideModal();
      showToast(`✓ ${cnt} Tombol Cue ditambahkan ke ${getActiveCueBank().name}!`, "ok");
    };
  }
  if ($("#btnMgCopyTxt")) {
    $("#btnMgCopyTxt").onclick = () => {
      const ok = copyToClipboard(buildMixerGuideTextExport());
      showToast(ok ? "📋 Panduan Mixer tersalin ke clipboard!" : "Gagal menyalin.", ok ? "ok" : "bad");
    };
  }
  if ($("#btnMgSaveTxt")) {
    $("#btnMgSaveTxt").onclick = () => {
      const btn = getMixerGuideActiveCue();
      const safeNm = (btn ? btn.name : "cue").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 26) || "cue";
      const stamp = new Date().toISOString().slice(0, 10);
      saveToZaskiaFolder("Proyek", `zaskia3d-panduan-mixer_${safeNm}_${stamp}.txt`, buildMixerGuideTextExport(), "text/plain");
    };
  }

  // Live Transport Cue (Tanpa tombol ganda: Putar Bank selalu mulai bank · Stop Semua hentikan semua slot!)
  bindFastLiveTap($("#btnCueGo"), cueGoNext, { mode: "tap" });
  bindFastLiveTap($("#btnCueBack"), cueGoBack, { mode: "tap" });
  bindFastLiveTap($("#btnCuePause"), toggleCuePause, { mode: "tap" });
  bindFastLiveTap($("#btnCueStop"), () => stopPlayback(true, true), { mode: "tap" });
  $("#btnPlayAll").onclick = () => startCueBank(0);
  $("#btnCueBulkTime").onclick = () => {
    if (guardLiveLocked("Fade Massal")) return;
    const bk = getActiveCueBank();
    if (!bk.buttons.length) { showToast("Bank masih kosong.", "warn"); return; }
    const fStr = prompt("Set Fade (detik) untuk SEMUA tombol di bank ini:", "1.0");
    if (fStr === null) return;
    const hStr = prompt("Set Tahan/Hold (detik) untuk SEMUA tombol di bank ini:", "0.5");
    if (hStr === null) return;
    const fVal = safeNum(fStr, 0, 60, 1.0);
    const hVal = safeNum(hStr, 0, 30, 0.5);
    pushUndo();
    bk.buttons.forEach((b) => b.steps.forEach((s) => { s.time = fVal; s.hold = hVal; }));
    persist(); renderCueList();
    showToast(`Fade ${fVal}s & Tahan ${hVal}s diterapkan ke semua tombol di ${bk.name}.`, "ok");
  };

  // Builder: Dynamic Trigger Fields, Multi-step Recorder & Save Button
  if ($("#cbTrigger")) $("#cbTrigger").onchange = syncCueBuilderTriggerFields;
  $("#btnCbAddStep").onclick = () => {
    if (guardLiveLocked("Rekam Step Cue")) return;
    const tVal = safeNum($("#cbFade").value, 0, 60, 1.0);
    const hVal = safeNum($("#cbHold").value, 0, 30, 0.3);
    cueDraftSteps.push({ time: tVal, hold: hVal, state: snapAll(false) });
    renderCueDraftUI();
    showToast(`Step ${cueDraftSteps.length} direkam! Atur posisi berikutnya lalu rekam lagi atau klik Simpan.`, "ok");
  };
  $("#btnCbClearDraft").onclick = () => { cueDraftSteps = []; renderCueDraftUI(); };
  $("#btnSaveCue").onclick = () => {
    if (guardLiveLocked("Simpan Tombol Cue")) return;
    const bk = getActiveCueBank();
    const rawName = ($("#cbName").value || "").trim().slice(0, 36);
    const name = rawName || ("Cue " + (bk.buttons.length + 1));
    const fadeVal = safeNum($("#cbFade").value, 0, 60, 1.0);
    const holdVal = safeNum($("#cbHold").value, 0, 30, 0.3);
    const rawTgt = ($("#cbTarget") && $("#cbTarget").value) || "all";
    const selSorted = Array.from(sel).sort((a, b) => a - b);
    const target = rawTgt === "selected"
      ? (selSorted.length ? ("sel:" + selSorted.join(",")) : "all")
      : rawTgt;
    const pressMode = normalizeCuePressMode($("#cbPressMode") && $("#cbPressMode").value);
    const priority = normalizeCuePriority($("#cbPriority") && $("#cbPriority").value);
    const offOnOverwrite = $("#cbOffOnOverwrite") ? !!$("#cbOffOnOverwrite").checked : true;
    const stomp = normalizeCueStompMode($("#cbStomp") && $("#cbStomp").value);
    const recipeCol = typeof normalizeRecipeColSlot === "function" ? normalizeRecipeColSlot($("#cbRecipeCol") && $("#cbRecipeCol").value) : "";

    const mask = {
      pos: $("#cbMaskPos").checked,
      col: $("#cbMaskCol").checked,
      dim: $("#cbMaskDim").checked,
      gobo: $("#cbMaskGobo").checked,
      fx: $("#cbMaskFx").checked
    };
    const steps = cueDraftSteps.length
      ? cueDraftSteps.map((s) => ({
          time: s.time,
          hold: s.hold,
          state: state.fx.map((m, fi) => Object.assign({}, makeFixtureState(m), (s.state && s.state[fi]) ? s.state[fi] : {}))
        }))
      : [{ time: fadeVal, hold: holdVal, state: snapAll(false) }];

    const dynamicFx = mask.fx ? captureCurrentDynamicFxRecipe(target) : null;
    const rawTc = $("#cbTimecode").value.trim();
    const tcVal = rawTc !== "" && Number.isFinite(Number(rawTc)) ? Math.max(0, Number(rawTc)) : null;

    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
    const newBtn = {
      id: "cb_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      name,
      color: $("#cbColor").value || "amber",
      target,
      pressMode,
      priority,
      offOnOverwrite,
      stomp,
      releaseMaskBits: ATTR_BIT_ALL,
      haloColor: "",
      iconKey: "",
      recipeCol,
      loop: $("#cbLoop").checked,
      playDir: typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir($("#cbPlayDir") && $("#cbPlayDir").value) : "fwd",
      loopCount: Math.round(safeNum($("#cbLoopCount") ? $("#cbLoopCount").value : 0, 0, 16, 0)),
      jumpToCueId: ($("#cbJumpCue") && $("#cbJumpCue").value) ? String($("#cbJumpCue").value).trim().slice(0, 40) : "",
      trigger: $("#cbTrigger").value || "timer",
      beats: typeof normalizeBeatFraction === "function" ? normalizeBeatFraction($("#cbBeats").value, 2) : (Number($("#cbBeats").value) || 2),
      curve: $("#cbCurve").value || "smooth",
      mib: $("#cbMib").checked,
      snapAt: Number($("#cbSnapAt").value),
      timecodeSec: tcVal,
      aiTag: ($("#cbAiTag") && $("#cbAiTag").value) || "",
      mask,
      dynamicFx,
      steps
    };
    bk.buttons.push(newBtn);
    cueDraftSteps = [];
    $("#cbName").value = "";
    $("#cbTimecode").value = "";
    renderCueDraftUI();
    persist(true);
    renderCueList();
    showToast(`Tombol Cue "${name}" (${getCueTargetShortLabel(target)} · ${steps.length} Step) disimpan!`, "ok");
  };

  // Fase 2 grandMA3: Lipatan Quick Attribute Filter & Stomp FX di Tab Cue
  if ($("#btnCueExecTools")) {
    $("#btnCueExecTools").onclick = () => {
      cueExecToolsOpen = !cueExecToolsOpen;
      if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
    };
  }
  const _pfiltBitMap = { dim: ATTR_BIT_DIM, pos: ATTR_BIT_POS, col: ATTR_BIT_COL, gobo: ATTR_BIT_BEAM, fx: ATTR_BIT_FX };
  $$("#cueExecToolsPane .cue-pfilt-btn").forEach((b) => {
    b.onclick = () => {
      const bit = _pfiltBitMap[b.dataset.pfilt] || 0;
      if (bit && typeof togglePlaybackAttrFilterBit === "function") togglePlaybackAttrFilterBit(bit);
    };
  });
  if ($("#btnPlayAttrFilterReset")) {
    $("#btnPlayAttrFilterReset").onclick = () => {
      if (typeof resetPlaybackAttrFilter === "function") resetPlaybackAttrFilter(true);
    };
  }
  $$("#cueExecToolsPane .cue-stomp-btn").forEach((b) => {
    b.onclick = () => {
      if (typeof togglePlaybackStompMode === "function") togglePlaybackStompMode(b.dataset.stomp);
    };
  });
  if ($("#btnPlayStompClear")) {
    $("#btnPlayStompClear").onclick = () => {
      if (typeof clearPlaybackStomp === "function") clearPlaybackStomp(true);
    };
  }

  if ($("#autoShowFileInp")) {
    $("#autoShowFileInp").onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; loadAudioFile(f); };
  }
  if ($("#btnAnalyzeMusic")) {
    $("#btnAnalyzeMusic").onclick = () => { if (guardLiveLocked("Auto-Isi Super Scene")) return; analyzeLoadedAudioFile(); };
  }
  const startMusicSuperScene = () => {
    if (typeof playSuperScene === "function") {
      if (playSuperScene(true)) {
        showToast("🎬 Memutar Super Scene Timeline sinkron audio!", "ok");
      }
      return;
    }
    if (!audioEl || !audioEl.src) { showToast("Pilih file MP3/WAV dulu.", "warn"); return; }
  };
  if ($("#btnPlayAutoShow")) $("#btnPlayAutoShow").onclick = startMusicSuperScene;
  if ($("#btnAudioSyncShow")) $("#btnAudioSyncShow").onclick = startMusicSuperScene;
  if ($("#btnAddSegment")) {
    $("#btnAddSegment").onclick = () => {
      if (typeof addSuperSceneBlock === "function") { addSuperSceneBlock("fx"); return; }
    };
  }
}

function bindEventsTestRaw() {
  // TAB 5: TEST MANUAL RAW 16CH EVENTS
  $("#btnTestRawToggle").onclick = () => {
    if (guardLiveLocked("Test Raw")) return;
    if (!testRaw.active) {
      if (typeof faderBlind !== "undefined" && faderBlind) {
        showToast("🕶 Mode Blind sedang aktif — Terapkan atau Batalkan Blind dulu sebelum menyalakan Test Raw.", "warn");
        return;
      }
      if (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed) {
        showToast("🎭 Scene Master sedang ARMED — Commit atau Batalkan dulu sebelum menyalakan Test Raw.", "warn");
        return;
      }
    }
    testRaw.active = !testRaw.active;
    syncTestRawValuesUI();
    showToast(testRaw.active ? "🧪 Output Test Raw AKTIF — Mesin Live di-bypass." : "Output Test Raw dimatikan — Kembali ke Mesin Live.", testRaw.active ? "warn" : "ok");
  };
  $("#testTargetFx").onchange = (e) => {
    const prevSample = getTestTargetFixtureSample();
    testRaw.targetMode = e.target.value;
    const nextSample = getTestTargetFixtureSample();
    if (testRaw.active && prevSample && nextSample && (prevSample.type !== nextSample.type || prevSample.profileId !== nextSample.profileId)) {
      testRaw.values.fill(0);
      showToast("Target ganti profil — fader test di-reset ke 0 demi keamanan.", "warn");
    }
    testRaw.mappedSampleSig = "";
    renderTestRawUI();
  };
  if ($("#testScanFootprint")) $("#testScanFootprint").onchange = (e) => {
    if (e.target.value === "custom") {
      testRaw.customScanMode = true;
      const customInp = $("#testScanCustomInp");
      const v = clamp(Math.round(Number(customInp && customInp.value) || 22), 1, 32);
      testRaw.scanFootprint = v;
      renderTestRawUI();
      if (customInp) {
        try { customInp.focus(); customInp.select(); } catch (err) {}
      }
    } else {
      testRaw.customScanMode = false;
      testRaw.scanFootprint = Number(e.target.value) || 0;
      renderTestRawUI();
    }
  };
  if ($("#testScanCustomInp")) {
    $("#testScanCustomInp").oninput = (e) => {
      const raw = e.target.value.trim();
      if (!raw) return;
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 1 && num <= 32) {
        const nextFp = Math.round(num);
        if (testRaw.customScanMode && testRaw.scanFootprint === nextFp) return;
        testRaw.customScanMode = true;
        testRaw.scanFootprint = nextFp;
        renderTestRawUI();
      }
    };
    $("#testScanCustomInp").onchange = (e) => {
      const v = clamp(Math.round(Number(e.target.value) || 22), 1, 32);
      e.target.value = String(v);
      if (testRaw.customScanMode && testRaw.scanFootprint === v) return;
      testRaw.customScanMode = true;
      testRaw.scanFootprint = v;
      renderTestRawUI();
    };
  }
  if ($("#btnTestSaveProfile")) $("#btnTestSaveProfile").onclick = saveLiveMappedProfileFromTest;
  $("#btnTestResetZero").onclick = () => { testRaw.values.fill(0); syncTestRawValuesUI(); };
  $("#btnTestQuickLight").onclick = () => {
    const sampleFx = getTestTargetFixtureSample();
    if (!sampleFx) { showToast("Tidak ada unit target aktif."); return; }
    const prof = getFixtureProfile(sampleFx);
    const profOffs = (prof && prof.offs) || {};
    const getOff = (key) => {
      const mappedCh = Object.entries(testRaw.mappedOffs || {}).find(([, k]) => k === key)?.[0];
      return Number(mappedCh || profOffs[key] || 0);
    };
    const dimCh = getOff("dim");
    const strCh = getOff("strobe");
    const panCh = getOff("pan");
    const tiltCh = getOff("tilt");
    if (dimCh > 0) testRaw.values[dimCh - 1] = 255;
    if (strCh > 0) testRaw.values[strCh - 1] = prof.shutter ? prof.shutter.open : 255;
    if (panCh > 0) testRaw.values[panCh - 1] = 128;
    if (tiltCh > 0) testRaw.values[tiltCh - 1] = 128;
    ["r", "g", "b", "w"].forEach((ck) => {
      const ch = getOff(ck);
      if (ch > 0) testRaw.values[ch - 1] = 255;
    });
    syncTestRawValuesUI();
  };
  const saveShutterFromTest = (field, labelTxt) => {
    const sampleFx = getTestTargetFixtureSample();
    if (!sampleFx) { showToast("Tidak ada unit target untuk kalibrasi shutter."); return; }
    const prof = getFixtureProfile(sampleFx);
    const shCh = Number(Object.entries(testRaw.mappedOffs).find(([, k]) => k === "strobe")?.[0] || prof.offs.strobe || 2);
    const val = clamp(Math.round(testRaw.values[shCh - 1] || 0), 0, 255);
    prof.shutter[field] = val;
    if (field === "slow" || field === "fast") {
      prof.shutter.invert = prof.shutter.slow > prof.shutter.fast;
    }
    renderProfileEditor();
    sendFailsafeConfigToEsp32();
    persist(true);
    showToast(`✓ Kalibrasi ${prof.name}: ${labelTxt} = ${val} tersimpan!`, "ok");
  };
  $("#btnCalSaveOpen").onclick = () => saveShutterFromTest("open", "Open (Diam)");
  if ($("#btnCalSaveClosed")) $("#btnCalSaveClosed").onclick = () => saveShutterFromTest("closed", "Tutup (Closed)");
  $("#btnCalSaveSlow").onclick = () => saveShutterFromTest("slow", "Strobe Pelan");
  $("#btnCalSaveFast").onclick = () => saveShutterFromTest("fast", "Strobe Cepat");
}

function bindEventsRig() {
  // TAB 6: RIG PRO FINAL BUILD (v8.0.0 — Flip 3-in-1 · Console Faders · Template Rig · Limiter 2D)
  $$(".rig-edit-tab").forEach((b) => {
    b.onclick = () => {
      rigEditTab = b.dataset.retab || "info";
      if (rigEditTab !== "cal" && typeof rigCalTest !== "undefined" && rigCalTest.active) {
        rigCalTest.active = false;
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
      }
      syncRigProUI();
      if (rigEditTab === "cal") syncFadersAndRig();
    };
  });

  if ($("#ptLimitScopeSel")) {
    $("#ptLimitScopeSel").onchange = (e) => {
      ptLimitEditScope = e.target.value || "global";
      if (typeof syncPtLimitControlsUI === "function") syncPtLimitControlsUI();
      drawPtLimiterCanvas();
    };
  }
  const onPtLimChange = (skipUndoPersist = false, changedField = "") => {
    if (guardLiveLocked("Fixture Limits")) { syncFadersAndRig(); return; }
    if (!skipUndoPersist) pushUndo();
    const sc = typeof ptLimitEditScope === "string" ? ptLimitEditScope : "global";
    let dMin = $("#limDimMin") ? Math.round(safeNum($("#limDimMin").value, 0, 100, 0)) : 0;
    let dMax = $("#limDimMax") ? Math.round(safeNum($("#limDimMax").value, 0, 100, 100)) : 100;
    if (changedField === "dimMax" && dMax < dMin) dMin = dMax;
    else if (changedField === "dimMin" && dMin > dMax) dMax = dMin;
    const rawPatch = {
      enabled: $("#chkPtLimit").checked,
      panMin: Math.round(safeNum($("#limPanMin").value, 0, 245, 20)),
      panMax: Math.round(safeNum($("#limPanMax").value, 10, 255, 235)),
      tiltMin: Math.round(safeNum($("#limTiltMin").value, 0, 245, 25)),
      tiltMax: Math.round(safeNum($("#limTiltMax").value, 10, 255, 220)),
      dimMin: dMin,
      dimMax: dMax
    };
    if (typeof setPtLimitEntryForScope === "function") {
      setPtLimitEntryForScope(sc, rawPatch);
    } else {
      state.ptLimit = typeof sanitizePtLimitObj === "function" ? sanitizePtLimitObj(rawPatch) : rawPatch;
    }
    if (typeof syncPtLimitControlsUI === "function") syncPtLimitControlsUI();
    drawPtLimiterCanvas();
    markDmxDirty();
    if (!skipUndoPersist) {
      syncFadersAndRig();
      sendFailsafeConfigToEsp32();
      persist();
    }
  };
  $("#chkPtLimit").onchange = () => onPtLimChange(false);
  $("#limPanMin").onchange = () => onPtLimChange(false);
  $("#limPanMax").onchange = () => onPtLimChange(false);
  $("#limTiltMin").onchange = () => onPtLimChange(false);
  $("#limTiltMax").onchange = () => onPtLimChange(false);
  if ($("#limDimMin")) {
    $("#limDimMin").oninput = () => onPtLimChange(true, "dimMin");
    $("#limDimMin").onchange = () => onPtLimChange(false, "dimMin");
  }
  if ($("#limDimMax")) {
    $("#limDimMax").oninput = () => onPtLimChange(true, "dimMax");
    $("#limDimMax").onchange = () => onPtLimChange(false, "dimMax");
  }

  $$(".ptlim-preset").forEach((b) => {
    b.onclick = () => {
      if (guardLiveLocked("Fixture Limits")) { syncFadersAndRig(); return; }
      const k = b.dataset.plim;
      pushUndo();
      const sc = typeof ptLimitEditScope === "string" ? ptLimitEditScope : "global";
      const actFx = state.fx[getActiveIdx()];
      const beamsAll = state.fx.filter((x) => x && x.type === "beam");
      const standingCnt = beamsAll.filter((x) => x.mount === "standing").length;
      const isStandingRig = (actFx && actFx.type === "beam") ? (actFx.mount === "standing") : (standingCnt > beamsAll.length / 2);
      let patch;
      if (k === "full")       patch = { enabled: true,  panMin: 20,  panMax: 235, tiltMin: 25, tiltMax: 220 };
      else if (k === "front") patch = isStandingRig ? { enabled: true, panMin: 55, panMax: 200, tiltMin: 45, tiltMax: 125 } : { enabled: true, panMin: 55, panMax: 200, tiltMin: 55, tiltMax: 125 };
      else if (k === "sky")   patch = isStandingRig ? { enabled: true, panMin: 30, panMax: 225, tiltMin: 65, tiltMax: 190 } : { enabled: true, panMin: 30, panMax: 225, tiltMin: 10, tiltMax: 115 };
      else                    patch = { enabled: false, panMin: 0,   panMax: 255, tiltMin: 0,  tiltMax: 255, dimMin: 0, dimMax: 100 };
      if (typeof setPtLimitEntryForScope === "function") setPtLimitEntryForScope(sc, patch);
      else Object.assign(state.ptLimit, patch);
      syncMasterBarUI(); syncFadersAndRig(); drawPtLimiterCanvas(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
    };
  });
  if ($("#btnPtLimCapMin")) {
    $("#btnPtLimCapMin").onclick = () => {
      if (guardLiveLocked("Fixture Limits")) { syncFadersAndRig(); return; }
      const f = state.fx[getActiveIdx()];
      if (!f || f.type !== "beam") { showToast("Pilih 1 lampu Beam dulu.", "warn"); return; }
      pushUndo();
      const sc = typeof ptLimitEditScope === "string" ? ptLimitEditScope : "global";
      const cur = typeof getPtLimitEntryForScope === "function" ? getPtLimitEntryForScope(sc, false) : state.ptLimit;
      const pMin = clamp(Math.round(f.pan), 0, 245);
      const pMax = cur.panMax < pMin + 10 ? clamp(pMin + 10, 10, 255) : cur.panMax;
      const tMin = clamp(Math.round(f.tilt), 0, 245);
      const tMax = cur.tiltMax < tMin + 10 ? clamp(tMin + 10, 10, 255) : cur.tiltMax;
      if (typeof setPtLimitEntryForScope === "function") setPtLimitEntryForScope(sc, { enabled: true, panMin: pMin, panMax: pMax, tiltMin: tMin, tiltMax: tMax });
      else Object.assign(state.ptLimit, { enabled: true, panMin: pMin, panMax: pMax, tiltMin: tMin, tiltMax: tMax });
      syncMasterBarUI(); syncFadersAndRig(); drawPtLimiterCanvas(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
      showToast(`📍 Batas Min diset dari L${getActiveIdx() + 1} (Pan ${pMin} · Tilt ${tMin}).`, "ok");
    };
  }
  if ($("#btnPtLimCapMax")) {
    $("#btnPtLimCapMax").onclick = () => {
      if (guardLiveLocked("Fixture Limits")) { syncFadersAndRig(); return; }
      const f = state.fx[getActiveIdx()];
      if (!f || f.type !== "beam") { showToast("Pilih 1 lampu Beam dulu.", "warn"); return; }
      pushUndo();
      const sc = typeof ptLimitEditScope === "string" ? ptLimitEditScope : "global";
      const cur = typeof getPtLimitEntryForScope === "function" ? getPtLimitEntryForScope(sc, false) : state.ptLimit;
      const pMax = clamp(Math.round(f.pan), 10, 255);
      const pMin = cur.panMin > pMax - 10 ? clamp(pMax - 10, 0, 245) : cur.panMin;
      const tMax = clamp(Math.round(f.tilt), 10, 255);
      const tMin = cur.tiltMin > tMax - 10 ? clamp(tMax - 10, 0, 245) : cur.tiltMin;
      if (typeof setPtLimitEntryForScope === "function") setPtLimitEntryForScope(sc, { enabled: true, panMin: pMin, panMax: pMax, tiltMin: tMin, tiltMax: tMax });
      else Object.assign(state.ptLimit, { enabled: true, panMin: pMin, panMax: pMax, tiltMin: tMin, tiltMax: tMax });
      syncMasterBarUI(); syncFadersAndRig(); drawPtLimiterCanvas(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
      showToast(`📍 Batas Max diset dari L${getActiveIdx() + 1} (Pan ${pMax} · Tilt ${tMax}).`, "ok");
    };
  }

  // Unit Lampu Actions (+Tambah Banyak, 🧬 Clone [leburan Duplikat+Clone], ⇄ Tukar, 💡 Kedip, ⇅ Urut X, 🗑 Hapus)
  if ($("#btnAddFx")) $("#btnAddFx").onclick = openRigAddModal;
  if ($("#btnCloneFx")) {
    $("#btnCloneFx").onclick = () => {
      if (guardLiveLocked("Clone Lampu")) return;
      const listTxt = state.fx.map((fx, idx) => `${idx + 1}: ${getFixtureDisplayName(fx, idx)}`).join(", ");
      const ans = prompt(`Clone profil & semua data Cue dari nomor lampu berapa?\n(${listTxt})`, String(getActiveIdx() + 1));
      if (ans === null) return;
      const refIdx = Math.round(Number(ans)) - 1;
      if (!Number.isInteger(refIdx) || refIdx < 0 || refIdx >= state.fx.length) {
        showToast("Nomor lampu acuan tidak valid.", "warn");
        return;
      }
      addFixture(false, refIdx);
    };
  }
  if ($("#btnSwapFx"))      $("#btnSwapFx").onclick = openRigSwapModal;
  if ($("#btnRigIdentify")) $("#btnRigIdentify").onclick = () => { if (typeof triggerDmxUnitIdentify === "function") triggerDmxUnitIdentify(getActiveIdx()); };
  if ($("#btnSortRigX"))    $("#btnSortRigX").onclick = sortFixturesLeftToRight;
  if ($("#btnDelFx"))       $("#btnDelFx").onclick = () => deleteActiveFixture();

  // Rig Add / Swap / Batch Modals
  if ($("#btnRigAddClose"))   $("#btnRigAddClose").onclick = () => $("#rigAddModal").classList.add("hidden");
  if ($("#rigAddModal"))      $("#rigAddModal").onclick = (e) => { if (e.target === $("#rigAddModal")) $("#rigAddModal").classList.add("hidden"); };
  if ($("#rigAddType"))       $("#rigAddType").onchange = populateRigAddProfiles;
  if ($("#rigAddProf"))       $("#rigAddProf").onchange = populateRigAddProfiles;
  if ($("#btnRigAddTabSingle")) $("#btnRigAddTabSingle").onclick = () => setRigAddModalTab("single");
  if ($("#btnRigAddTabCell"))   $("#btnRigAddTabCell").onclick = () => setRigAddModalTab("cell");
  if ($("#rigCellPreset")) {
    $("#rigCellPreset").onchange = () => {
      const val = $("#rigCellPreset").value || "1x8";
      const [r, c] = val.split("x").map((n) => Number(n) || 1);
      if ($("#rigCellName")) $("#rigCellName").value = (r === 1 ? `LED Bar ${r}×${c}` : `LED Matrix ${r}×${c}`);
      if (typeof populateRigCellProfiles === "function") populateRigCellProfiles();
    };
  }
  if ($("#rigCellProf")) $("#rigCellProf").onchange = () => { if (typeof populateRigCellProfiles === "function") populateRigCellProfiles(); };
  if ($("#btnRigCellConfirm")) {
    $("#btnRigCellConfirm").onclick = () => {
      const val = ($("#rigCellPreset") && $("#rigCellPreset").value) || "1x8";
      const [rows, cols] = val.split("x").map((n) => Number(n) || 1);
      const res = addMultiCellFixtureArray({
        rows,
        cols,
        profileId: $("#rigCellProf") ? $("#rigCellProf").value : "builtin_pixel_rgb3",
        placement: $("#rigCellPlace") ? $("#rigCellPlace").value : "truss",
        groupName: $("#rigCellName") ? $("#rigCellName").value : ""
      });
      if (res && res.ok) $("#rigAddModal").classList.add("hidden");
    };
  }
  if ($("#btnRigAddConfirm")) {
    $("#btnRigAddConfirm").onclick = () => {
      const ok = addMultipleFixtures(
        $("#rigAddType").value,
        $("#rigAddProf").value,
        Number($("#rigAddQty").value) || 1,
        $("#rigAddLayout").value
      );
      if (ok) $("#rigAddModal").classList.add("hidden");
    };
  }

  if ($("#btnRigSwapClose")) $("#btnRigSwapClose").onclick = () => $("#rigSwapModal").classList.add("hidden");
  if ($("#rigSwapModal"))    $("#rigSwapModal").onclick = (e) => { if (e.target === $("#rigSwapModal")) $("#rigSwapModal").classList.add("hidden"); };
  if ($("#btnRigSwapConfirm")) {
    $("#btnRigSwapConfirm").onclick = () => {
      const ok = swapFixtures(Number($("#rigSwapA").value), Number($("#rigSwapB").value), $("#rigSwapMode").value);
      if (ok) $("#rigSwapModal").classList.add("hidden");
    };
  }

  if ($("#btnRigBatchOpen"))  $("#btnRigBatchOpen").onclick = () => openRigBatchModal(false);
  if ($("#btnRigBatchCal"))   $("#btnRigBatchCal").onclick = () => openRigBatchModal(true);
  if ($("#btnRigBatchClose")) $("#btnRigBatchClose").onclick = () => $("#rigBatchModal").classList.add("hidden");
  if ($("#rigBatchModal"))    $("#rigBatchModal").onclick = (e) => { if (e.target === $("#rigBatchModal")) $("#rigBatchModal").classList.add("hidden"); };
  if ($("#btnRigBatchConfirm")) {
    $("#btnRigBatchConfirm").onclick = () => {
      const ok = applyBatchRigEdit($("#rigBatchScope").value, {
        prof: !!$("#chkBatchProf").checked,
        yz: !!$("#chkBatchYZ").checked,
        angle: !!$("#chkBatchAngle").checked,
        cal: !!$("#chkBatchCal").checked
      });
      if (ok) $("#rigBatchModal").classList.add("hidden");
    };
  }

  // Template Rig Pribadi + Folder Khusus Documents/Zaskia3D/Rig/
  if ($("#btnRigTplSave"))       $("#btnRigTplSave").onclick = saveRigTemplateLocal;
  if ($("#btnRigTplExport"))     $("#btnRigTplExport").onclick = exportRigTemplateToFolder;
  if ($("#btnRigFolderRefresh")) $("#btnRigFolderRefresh").onclick = () => refreshZaskiaFolderList("Rig", "#rigFolderList");
  if ($("#impRigTplFile")) {
    $("#impRigTplFile").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        const res = importRigTemplateText(String(r.result || ""), file.name);
        showToast(res.msg, res.ok ? "ok" : "bad");
      };
      r.readAsText(file);
    };
  }

  // Info & Merek: Nama Label Custom, Tipe, Profil, Alamat, Sudut Lensa
  if ($("#fxLabelInp")) {
    $("#fxLabelInp").oninput = (e) => {
      if (guardLiveLocked("Ubah Nama Lampu")) { syncFadersAndRig(); return; }
      const idx = getActiveIdx();
      const f = state.fx[idx];
      if (!f) return;
      f.label = String(e.target.value || "").slice(0, 18);
      if ($("#rigActiveName")) $("#rigActiveName").textContent = `${getFixtureDisplayName(f, idx)} · ${getProfileShortName(getFixtureProfile(f))}`;
      syncSelectionUI();
      if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
      persist();
    };
  }
  $("#fxTypeSelect").onchange = (e) => {
    if (guardLiveLocked("Ganti Tipe Lampu")) { syncFadersAndRig(); return; }
    const actFx = state.fx[getActiveIdx()];
    if (!actFx) return;
    pushUndo();
    const newType = TYPE_META[e.target.value] ? e.target.value : "beam";
    const defProf = getProfileById(defaultProfileIdForType(newType), newType);
    actFx.type = newType;
    actFx.profileId = defProf.id;
    actFx.beamAngle = defProf.defaultAngle || TYPE_META[newType].defaultAngle;
    applyLocateToFixture(actFx);
    ensureProfileBankIntegrity();
    if (patTargets) { patTargets = patTargets.filter((i) => state.fx[i] && state.fx[i].type === "beam"); if (!patTargets.length) patTargets = null; }
    if (parPatTargets) { parPatTargets = parPatTargets.filter((i) => state.fx[i] && state.fx[i].type === "par"); if (!parPatTargets.length) { parPatTargets = null; parPatActive = false; } }
    if (strobePatTargets) { strobePatTargets = strobePatTargets.filter((i) => state.fx[i] && state.fx[i].type === "strobe"); if (!strobePatTargets.length) { strobePatTargets = null; strobePatActive = false; } }
    if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
    if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
    syncPatternUI();
    renderedFaderMode = ""; rebuild3D(); renderColorSwatches(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist();
  };
  if ($("#fxProfileSelect")) {
    $("#fxProfileSelect").onchange = (e) => {
      const autoConv = $("#chkAutoConvertCue") ? $("#chkAutoConvertCue").checked : true;
      assignProfileToSelectedFixtures(e.target.value, autoConv, [getActiveIdx()]);
    };
  }
  const _pushRigMainUndo = () => {
    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
  };
  const _syncRigPhysicalToBlindBase = (idxs, keys) => {
    if (typeof faderBlind === "undefined" || !faderBlind || typeof blindBaseFx === "undefined" || !Array.isArray(blindBaseFx) || blindBaseFx.length !== state.fx.length) return;
    for (let t = 0; t < idxs.length; t++) {
      const idx = idxs[t];
      const f = state.fx[idx];
      const fb = blindBaseFx[idx];
      if (!f || !fb) continue;
      for (let k = 0; k < keys.length; k++) {
        const key = keys[k];
        fb[key] = f[key];
      }
      if (keys.includes("addr") && typeof blindCueBaseline !== "undefined" && Array.isArray(blindCueBaseline) && blindCueBaseline[idx]) {
        blindCueBaseline[idx].addr = f.addr;
      }
    }
  };
  $("#fxBeamAngle").onchange = (e) => {
    if (guardLiveLocked("Ubah Sudut Lensa")) { syncFadersAndRig(); return; }
    const actIdx = getActiveIdx();
    const actFx = state.fx[actIdx];
    if (!actFx) return;
    _pushRigMainUndo();
    const val = safeNum(e.target.value, 1, 120, TYPE_META[actFx.type].defaultAngle);
    actFx.beamAngle = val;
    _syncRigPhysicalToBlindBase([actIdx], ["beamAngle"]);
    e.target.value = String(val); syncFadersAndRig(); persist();
  };
  $("#posAddr").onchange = (e) => {
    if (guardLiveLocked("Ubah Alamat DMX")) { syncFadersAndRig(); return; }
    const actIdx = getActiveIdx();
    const f = state.fx[actIdx];
    if (!f) return;
    _pushRigMainUndo();
    f.addr = Math.round(safeNum(e.target.value, 1, state.maxCh, f.addr));
    _syncRigPhysicalToBlindBase([actIdx], ["addr"]);
    e.target.value = String(f.addr);
    syncFadersAndRig();
    if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
    renderTestRawUI(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist();
  };

  // Posisi 3D X / Y / Z (Fader Konsol Horizontal) + Bracket + Auto-Susun 4 Mode
  [["posXTrack", "x", -7, 7], ["posYTrack", "y", 0.2, 8.5], ["posZTrack", "z", -6, 6]].forEach(([tid, key, defMn, defMx]) => {
    const tr = $("#" + tid);
    if (!tr || typeof bindHorizontalFaderTrack !== "function") return;
    bindHorizontalFaderTrack(
      tr,
      1000,
      false,
      () => { if (guardLiveLocked("Ubah Posisi Rig")) return; _pushRigMainUndo(); },
      (vNorm) => {
        if (liveLocked) return;
        const mn = Number(tr.dataset.min ?? defMn);
        const mx = Number(tr.dataset.max ?? defMx);
        const realVal = Number((mn + (vNorm / 1000) * (mx - mn)).toFixed(1));
        const actIdx = getActiveIdx();
        state.fx[actIdx][key] = clamp(realVal, mn, mx);
        _syncRigPhysicalToBlindBase([actIdx], [key]);
        syncFadersAndRig();
        persist();
      },
      () => { if (liveLocked) syncFadersAndRig(); }
    );
  });
  [["brkPanTrack", "pan"], ["brkTiltTrack", "tilt"]].forEach(([tid, key]) => {
    const tr = $("#" + tid);
    if (!tr || typeof bindHorizontalFaderTrack !== "function") return;
    bindHorizontalFaderTrack(
      tr,
      255,
      true,
      () => { if (guardLiveLocked("Ubah Posisi Rig")) return; pushUndo(); },
      (v) => { if (liveLocked) return; state.fx[getActiveIdx()][key] = v; syncFadersAndRig(); persist(); },
      () => { if (liveLocked) syncFadersAndRig(); }
    );
  });
  $("#btnBracketCenter").onclick = () => { if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; } aimFixtureAtPoint(state.fx[getActiveIdx()], 0, state.aimY, 0); syncFadersAndRig(); persist(); };
  $$(".rig-arrange-btn").forEach((b) => { b.onclick = () => autoArrangeFixtures(b.dataset.arr); });

  // Kalibrasi Fisik (Multi-Seleksi: berlaku ke semua unit terpilih di sel + sinkron DMX & ESP32)
  const getCalTargets = (beamOnly = false) => {
    const arr = Array.from(sel).filter((i) => state.fx[i] && (!beamOnly || state.fx[i].type === "beam"));
    if (arr.length) return arr;
    const act = getActiveIdx();
    return (state.fx[act] && (!beamOnly || state.fx[act].type === "beam")) ? [act] : [];
  };
  const finishCalEdit = () => {
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncFadersAndRig();
    markDmxDirty();
    sendFailsafeConfigToEsp32();
    persist();
  };

  $("#fxMount").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(false);
    if (!targets.length) return;
    _pushRigMainUndo();
    const nextMount = e.target.value === "standing" ? "standing" : "hanging";
    const deckY = Number((clamp(Number((state.stage && state.stage.deckH) || 0), 0, 1.5) + 0.3).toFixed(1));
    const trussY = Math.max(0.5, Number(((state.stage && state.stage.trussH ? state.stage.trussH : 5.5) - 0.15).toFixed(1)));
    targets.forEach((i) => {
      const f = state.fx[i];
      f.mount = nextMount;
      if (f.mount === "standing" && f.y > 2.5) f.y = deckY;
      if (f.mount === "hanging" && f.y < 1.5) f.y = trussY;
    });
    _syncRigPhysicalToBlindBase(targets, ["mount", "y"]);
    finishCalEdit();
  };
  $("#fxBaseYaw").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(false);
    if (!targets.length) return;
    _pushRigMainUndo();
    const yv = [0, 90, 180, 270].includes(Number(e.target.value)) ? Number(e.target.value) : 0;
    targets.forEach((i) => { state.fx[i].baseYaw = yv; });
    _syncRigPhysicalToBlindBase(targets, ["baseYaw"]);
    finishCalEdit();
  };
  $("#btnInvPan").onclick = () => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    _pushRigMainUndo();
    const refIdx = (state.fx[getActiveIdx()] && state.fx[getActiveIdx()].type === "beam") ? getActiveIdx() : targets[0];
    const nextVal = !state.fx[refIdx].invertPan;
    targets.forEach((i) => { state.fx[i].invertPan = nextVal; });
    _syncRigPhysicalToBlindBase(targets, ["invertPan"]);
    finishCalEdit();
  };
  $("#btnInvTilt").onclick = () => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    _pushRigMainUndo();
    const refIdx = (state.fx[getActiveIdx()] && state.fx[getActiveIdx()].type === "beam") ? getActiveIdx() : targets[0];
    const nextVal = !state.fx[refIdx].invertTilt;
    targets.forEach((i) => { state.fx[i].invertTilt = nextVal; });
    _syncRigPhysicalToBlindBase(targets, ["invertTilt"]);
    finishCalEdit();
  };
  $("#fxPanRange").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    _pushRigMainUndo();
    const rv = safeNum(e.target.value, 180, 630, 540);
    targets.forEach((i) => { state.fx[i].panRange = rv; });
    _syncRigPhysicalToBlindBase(targets, ["panRange"]);
    finishCalEdit();
  };
  $("#fxTiltRange").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    _pushRigMainUndo();
    const rv = safeNum(e.target.value, 90, 270, 270);
    targets.forEach((i) => { state.fx[i].tiltRange = rv; });
    _syncRigPhysicalToBlindBase(targets, ["tiltRange"]);
    finishCalEdit();
  };
  $("#fxPanTrim").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    _pushRigMainUndo();
    const tv = safeNum(e.target.value, -45, 45, 0);
    targets.forEach((i) => { state.fx[i].panTrim = tv; });
    _syncRigPhysicalToBlindBase(targets, ["panTrim"]);
    finishCalEdit();
  };
  $("#fxTiltTrim").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    _pushRigMainUndo();
    const tv = safeNum(e.target.value, -45, 45, 0);
    targets.forEach((i) => { state.fx[i].tiltTrim = tv; });
    _syncRigPhysicalToBlindBase(targets, ["tiltTrim"]);
    finishCalEdit();
  };
  $$(".cal-test-btn").forEach((b) => {
    b.onclick = () => {
      if (guardLiveLocked("Tes Kalibrasi Rig")) return;
      if (typeof faderBlind !== "undefined" && faderBlind) {
        if (typeof rigCalTest !== "undefined") rigCalTest.active = false;
        syncFadersAndRig();
        showToast("⚠ Matikan Mode Blind dulu agar Tes Cepat 3D ↔ Fisik tampil serentak di 3D dan lampu fisik.", "warn");
        return;
      }
      const mode = b.dataset.caltest || "front";
      if (rigCalTest.active && rigCalTest.mode === mode) {
        rigCalTest.active = false;
      } else {
        rigCalTest.active = true;
        rigCalTest.mode = mode;
      }
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncFadersAndRig();
      markDmxDirty();
    };
  });
  $$(".cal-dir-btn").forEach((b) => {
    b.onclick = () => {
      if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
      if (!(typeof rigCalTest !== "undefined" && rigCalTest.active && rigCalTest.mode === "front")) return;
      const targets = getCalTargets(true);
      if (!targets.length) return;
      const physDir = Number(b.dataset.caldir) || 0;
      pushUndo();
      targets.forEach((i) => {
        const f = state.fx[i];
        const by = Number(f.baseYaw) || 0;
        f.headYaw = ((physDir - by) % 360 + 360) % 360;
      });
      finishCalEdit();
      const dLbl = { 0: "Depan", 90: "Kanan", 180: "Belakang", 270: "Kiri" }[physDir] || (physDir + "°");
      showToast(`🧭 Arah 3D diselaraskan ke ${dLbl} untuk ${targets.length} Beam!`, "ok");
    };
  });
  $$(".cal-trim-step").forEach((b) => {
    b.onclick = () => {
      if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
      const targets = getCalTargets(true);
      if (!targets.length) return;
      const key = b.dataset.trim === "tiltTrim" ? "tiltTrim" : "panTrim";
      const step = Number(b.dataset.step) || 0;
      pushUndo();
      const refIdx = (state.fx[getActiveIdx()] && state.fx[getActiveIdx()].type === "beam") ? getActiveIdx() : targets[0];
      const baseVal = Number(state.fx[refIdx][key]) || 0;
      const nextVal = safeNum(Number((baseVal + step).toFixed(1)), -45, 45, 0);
      targets.forEach((i) => { state.fx[i][key] = nextVal; });
      finishCalEdit();
    };
  });
  $("#btnResetCal").onclick = () => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(false);
    if (!targets.length) return;
    pushUndo();
    if (typeof rigCalTest !== "undefined") rigCalTest.active = false;
    targets.forEach((i) => {
      Object.assign(state.fx[i], { mount: "hanging", baseYaw: 0, headYaw: 0, invertPan: false, invertTilt: false, panRange: 540, tiltRange: 270, panTrim: 0, tiltTrim: 0 });
    });
    finishCalEdit();
    showToast(`↺ Kalibrasi ${targets.length} lampu direset.`);
  };
}
