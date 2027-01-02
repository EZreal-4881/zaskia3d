"use strict";
/* ============================================================================
   Zaskia3D — 15e-events-system-boot.js: System Lifecycle Events, bindEvents Orchestrator, 60FPS Animation Loop & Safe Startup (window.onload)
   ============================================================================ */

function bindEventsSystem() {
  // Undo/Redo & Keyboard Shortcuts (Prioritas 7-Langkah + Custom Keyboard + Tester)
  $("#btnUndo").onclick = doUndo;
  $("#btnRedo").onclick = doRedo;

  const isAnyBlockingOverlayOpen = () => {
    if (typeof lockMode !== "undefined" && lockMode === "full") return true;
    if ($("#encyOverlay") && $("#encyOverlay").classList.contains("is-open")) return true;
    if (stageMode === "edit") return true;
    const modalIds = ["#plotModal", "#mixerGuideModal", "#faderPrecModal", "#copyAttrModal", "#rigAddModal", "#rigSwapModal", "#rigBatchModal", "#dmxParkModal", "#customItemEditModal", "#customWidgetAddModal", "#customKbdMapModal", "#macroMgrModal", "#setListModal"];
    return modalIds.some((id) => $(id) && !$(id).classList.contains("hidden"));
  };
  const isTypingTarget = (el) => {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const tp = (el.type || "text").toLowerCase();
      return !["range", "checkbox", "radio", "color", "button", "submit"].includes(tp);
    }
    return !!el.isContentEditable;
  };

  window.addEventListener("keydown", (e) => {
    // 0. Full Screen Lock memblokir seluruh pintasan keyboard sampai kunci dibuka
    if (typeof lockMode !== "undefined" && lockMode === "full") {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // 0.5 One-Click Mapping Mode (MIDI + Keyboard) menangkap tombol 1-ketuk
    if (typeof handleMidiMapModeKeyDown === "function" && handleMidiMapModeKeyDown(e)) {
      return;
    }
    // 1. Mode Rekam (Learn) Keyboard Custom
    if (typeof kbdRuntime !== "undefined" && kbdRuntime.learnTarget) {
      e.preventDefault();
      e.stopPropagation();
      if (!kbdRuntime.nativeSupported && !kbdRuntime.browserFallbackConnected) {
        kbdRuntime.browserFallbackConnected = true;
        kbdRuntime.lastKeyActivityMs = performance.now();
        if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
      }
      if (!e.repeat && typeof handleKbdLearnKey === "function") {
        const code = normalizeKbdCode(e);
        handleKbdLearnKey(code, formatKbdShortLabel(code, e.key), e);
      }
      return;
    }

    // 2. Escape menutup modal / overlay / popover / mode stage
    if (e.key === "Escape") {
      if (typeof isHeaderMenuOpen === "function" && isHeaderMenuOpen()) {
        e.preventDefault();
        if (typeof closeHeaderMenu === "function") closeHeaderMenu();
        return;
      }
      if ($("#customWidgetAddModal") && !$("#customWidgetAddModal").classList.contains("hidden")) {
        e.preventDefault();
        if (typeof closeCustomWidgetAddModal === "function") closeCustomWidgetAddModal();
        return;
      }
      if ($("#customItemEditModal") && !$("#customItemEditModal").classList.contains("hidden")) {
        e.preventDefault();
        if (typeof closeCustomItemEditModal === "function") closeCustomItemEditModal();
        return;
      }
      if (typeof customMoveSourceId !== "undefined" && customMoveSourceId) {
        e.preventDefault();
        if (typeof cancelCustomTwoTapMove === "function") cancelCustomTwoTapMove();
        return;
      }
      if (typeof encyOpen !== "undefined" && encyOpen && typeof closeEncyclopedia === "function") {
        e.preventDefault();
        closeEncyclopedia();
        return;
      }
      if ($("#faderPrecModal") && !$("#faderPrecModal").classList.contains("hidden")) {
        e.preventDefault();
        closeFaderPrecisionPopover();
        return;
      }
      const rigOpenModal = ["#rigAddModal", "#rigSwapModal", "#rigBatchModal"].find((s) => $(s) && !$(s).classList.contains("hidden"));
      if (rigOpenModal) {
        e.preventDefault();
        $(rigOpenModal).classList.add("hidden");
        return;
      }
      if ($("#dmxParkModal") && !$("#dmxParkModal").classList.contains("hidden")) {
        e.preventDefault();
        closeDmxParkModal();
        return;
      }
      if ($("#copyAttrModal") && !$("#copyAttrModal").classList.contains("hidden")) {
        e.preventDefault();
        closeCopyAttrModal();
        return;
      }
      if ($("#macroMgrModal") && !$("#macroMgrModal").classList.contains("hidden")) {
        e.preventDefault();
        if (typeof closeMacroMgrModal === "function") closeMacroMgrModal();
        return;
      }
      if ($("#setListModal") && !$("#setListModal").classList.contains("hidden")) {
        e.preventDefault();
        if (typeof closeSetListModal === "function") closeSetListModal();
        return;
      }
      if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") {
        e.preventDefault();
        closeMixerGuideModal();
        return;
      }
      if (stageMode !== "normal" && typeof closeStage3DMode === "function") {
        e.preventDefault();
        closeStage3DMode(false);
        return;
      }
    }

    // 3. Fallback deteksi keyboard fisik pada browser non-native
    if (typeof kbdRuntime !== "undefined" && !kbdRuntime.nativeSupported && !kbdRuntime.browserFallbackConnected) {
      kbdRuntime.browserFallbackConnected = true;
      kbdRuntime.lastKeyActivityMs = performance.now();
      if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
      if (customEditMode && typeof renderCustomBoard === "function") renderCustomBoard();
      if (kbdRuntime.testerMounted && typeof updateKeyboardTesterConnStatus === "function") updateKeyboardTesterConnStatus();
    }

    // 4. Visual Keyboard Tester (Mode Aman bypass lampu jika aktif)
    if (typeof kbdRuntime !== "undefined" && kbdRuntime.testerMounted) {
      if (typeof handleKeyboardTesterEvent === "function") handleKeyboardTesterEvent(e, true);
      if (kbdRuntime.testerSafeBypass) {
        e.preventDefault();
        return;
      }
    }

    // 5. Abaikan saat fokus di elemen ketik atau overlay/modal pemblokir terbuka
    if (isTypingTarget(e.target) || isAnyBlockingOverlayOpen()) return;

    // 6. Undo / Redo (wajib return agar tidak tembus ke Custom Pin)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) doRedo(); else doUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      doRedo();
      return;
    }

    // 7. Eksekusi Keyboard Custom & Wake Key
    if (state.customKbd && state.customKbd.enabled && typeof normalizeKbdCode === "function") {
      const wasIdle = typeof isCustomKbdIdleNow === "function" && isCustomKbdIdleNow();
      kbdRuntime.lastKeyActivityMs = performance.now();
      if (wasIdle && typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();

      const code = normalizeKbdCode(e);
      if (code && code === state.customKbd.wakeKeyCode) {
        e.preventDefault();
        if (!e.repeat && typeof triggerCustomWakeKeyFeedback === "function") triggerCustomWakeKeyFeedback();
        return;
      }
      const isPureMod = ["ControlLeft", "ControlRight", "AltLeft", "AltRight"].includes(code);
      if (!isPureMod && (e.ctrlKey || e.metaKey || e.altKey)) return;

      if (code && typeof findCustomItemByHotkey === "function" && findCustomItemByHotkey(code)) {
        e.preventDefault();
        if (e.repeat) return;
        executeCustomPinKeyDown(code);
        return;
      }
      if (code && typeof hasMidiKbdBinding === "function" && hasMidiKbdBinding(code)) {
        e.preventDefault();
        if (!e.repeat && typeof executeMidiKbdKeyDown === "function") executeMidiKbdKeyDown(code);
      } else if (code && typeof executeMidiKbdKeyDown === "function") {
        if (!e.repeat && executeMidiKbdKeyDown(code)) {
          e.preventDefault();
        }
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (typeof kbdRuntime !== "undefined" && kbdRuntime.testerMounted && typeof handleKeyboardTesterEvent === "function") {
      handleKeyboardTesterEvent(e, false);
    }
    if (typeof normalizeKbdCode === "function") {
      const upCode = normalizeKbdCode(e);
      if (typeof executeCustomPinKeyUp === "function") executeCustomPinKeyUp(upCode);
      if (typeof executeMidiKbdKeyUp === "function") executeMidiKbdKeyUp(upCode);
    }
  });

  window.addEventListener("blur", () => {
    if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
    if (typeof releaseAllHeldMidiActions === "function") releaseAllHeldMidiActions();
    if (typeof releaseAllMomentaryTouchAndSlots === "function") releaseAllMomentaryTouchAndSlots();
  });

  // Global Error Catcher -> Catat error merah ke Tab Indikator Log
  window.addEventListener("error", (ev) => {
    const msg = String((ev && ev.message) || "Kesalahan JavaScript tak terduga");
    if (/ResizeObserver loop/i.test(msg)) return;
    const src = ev && ev.filename ? (" (" + ev.filename.split("/").pop() + ":" + (ev.lineno || 0) + ")") : "";
    pushSystemLog(msg + src, "err", "JS-ERR");
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const reason = ev && ev.reason;
    const msg = reason && reason.message ? String(reason.message) : String(reason || "Promise ditolak tanpa handler");
    pushSystemLog(msg, "err", "ASYNC-ERR");
  });

  // Visibility handler: saat keluar aplikasi tanpa menutup (background), jalankan fallback JS timer
  // berdampingan dengan native ArtNetForegroundService agar Art-Net & pola FX tetap jalan!
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
      if (typeof releaseAllHeldMidiActions === "function") releaseAllHeldMidiActions();
      if (typeof releaseAllMomentaryTouchAndSlots === "function") releaseAllMomentaryTouchAndSlots();
      if (state.artnet.enabled) startBackgroundJsFallback();
    } else {
      if (state.artnet.enabled) {
        if (state.artnet.wakeLock) applyWakeLock(true);
        startBackgroundJsFallback();
      } else {
        stopBackgroundJsFallback();
      }
    }
  });

  // Anti-Salin Teks (Blokir menu konteks & seleksi teks tekan lama di luar kolom ketik)
  const isEditableField = (el) => {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    if (tag === "TEXTAREA") return true;
    if (tag === "INPUT") {
      const tp = (el.type || "text").toLowerCase();
      return !["range", "checkbox", "radio", "color", "button", "submit"].includes(tp);
    }
    return !!el.isContentEditable;
  };
  document.addEventListener("contextmenu", (e) => {
    if (isEditableField(e.target)) return;
    e.preventDefault();
  });
  document.addEventListener("selectstart", (e) => {
    if (isEditableField(e.target)) return;
    e.preventDefault();
  });

  // Tab Indikator Controls
  if ($("#btnIndMicTest")) $("#btnIndMicTest").onclick = toggleMicMonitor;
  if ($("#btnIndMicStopAll")) $("#btnIndMicStopAll").onclick = () => {
    stopAiDirector();
    stopMicBeat();
    stopMicMonitor();
    renderIndikatorTab(true);
    showToast("Semua jalur mikrofon dimatikan.");
  };
  if ($("#btnIndAnToggle")) $("#btnIndAnToggle").onclick = () => { toggleArtNetEnabled(); renderIndikatorTab(true); };
  if ($("#btnIndAnRefresh")) $("#btnIndAnRefresh").onclick = () => { checkNativeArtNetStatus(); renderIndikatorTab(true); showToast("Status Wi-Fi & Art-Net diperbarui."); };
  if ($("#btnIndRamToggle")) $("#btnIndRamToggle").onclick = toggleRamMonitor;
  if ($("#btnIndRamRefresh")) $("#btnIndRamRefresh").onclick = () => { pollRamStatsNow(); showToast("Pembacaan RAM diperbarui."); };
  if ($("#btnIndRunLampDiag")) $("#btnIndRunLampDiag").onclick = () => {
    if (typeof runLampConnectionDiagnostic === "function") runLampConnectionDiagnostic();
    showToast("🩺 Diagnosa jalur DMX & lampu diperbarui.", "ok");
  };
  $$(".ind-log-filter").forEach((b) => {
    b.onclick = () => {
      indLogFilter = b.dataset.lfilt || "all";
      if (typeof renderIndikatorLogs === "function") renderIndikatorLogs();
    };
  });
  if ($("#btnIndCopyLog")) $("#btnIndCopyLog").onclick = () => {
    const lines = systemEventLogs.map((entry) => {
      if (typeof entry === "string") return entry;
      const c = entry.code ? `[${entry.code}] ` : "";
      return `[${entry.ts}] ${(entry.level || "info").toUpperCase()} ${c}${entry.msg}`;
    });
    const txt = lines.length ? lines.join("\n") : "(Log kosong)";
    if (typeof copyToClipboard === "function") {
      copyToClipboard(txt);
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    showToast(`📋 ${lines.length} baris log disalin ke clipboard.`, "ok");
  };
  if ($("#btnIndClearLog")) $("#btnIndClearLog").onclick = () => {
    systemEventLogs.length = 0;
    if (typeof syncIndLogErrBadge === "function") syncIndLogErrBadge();
    renderIndikatorLogs();
  };

  // Reset Universal Pabrik (Wajib Tahan 5 Detik Penuh)
  $$(".btn-factory-reset-trigger").forEach((btn) => {
    bindCountdownHoldReset(btn, 5000, performUniversalFactoryReset);
  });

  let _lastResizeW = window.innerWidth || 0;
  const onViewportResize = () => {
    const curW = window.innerWidth || 0;
    if (Math.abs(curW - _lastResizeW) >= 24) {
      _lastResizeW = curW;
      if (typeof closeHeaderMenu === "function") closeHeaderMenu();
    }
    if (activeTab === "ctrl" && typeof syncFaderProUI === "function") syncFaderProUI();
    if (stageMode === "edit" && typeof syncEdit3DFoldUI === "function") syncEdit3DFoldUI();
    else {
      fitCanvas();
      setTimeout(fitCanvas, 120);
    }
  };
  window.addEventListener("pagehide", () => {
    if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
    if (typeof releaseAllMomentaryTouchAndSlots === "function") releaseAllMomentaryTouchAndSlots();
    if (typeof flushPersistNow === "function") flushPersistNow();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && typeof flushPersistNow === "function") flushPersistNow();
  });
  window.addEventListener("resize", onViewportResize);
  window.addEventListener("orientationchange", () => {
    if (typeof closeHeaderMenu === "function") closeHeaderMenu();
    setTimeout(onViewportResize, 120);
    setTimeout(onViewportResize, 280);
  });
}

function bindEvents() {
  bindEventsShell();
  bindEventsLive();
  bindEventsAi();
  bindEventsCustom();
  bindEventsFader();
  bindEventsFxChase();
  bindEventsCue();
  bindEventsTestRaw();
  bindEventsRig();
  bindEventsDmx();
  bindEventsAuxAndNet();
  bindEventsSystem();
}

/* ============================================================================
   17. MAIN 60FPS ANIMATION LOOP & SAFE INITIALIZATION
   ============================================================================ */
let fpsFrames = 0;
let fps3dFrames = 0;
let last3dRenderMs = 0;
let fpsLastTime = 0;
let telemetryTick = 0;

let lastAnimateErrLogMs = 0;
function animateLoop(nowMs) {
  try {
    lastRafNowMs = nowMs;
    activeNowMs = nowMs;
    activeNowSec = nowMs * 0.001;
    const dtSec = prevFrameSec > 0 ? clamp(activeNowSec - prevFrameSec, 0.001, 0.1) : 0.016;
    prevFrameSec = activeNowSec;

    if (typeof tickFxEnvelopesAndOneShot === "function") tickFxEnvelopesAndOneShot(activeNowSec, dtSec);
    if (typeof tickMidiEngine === "function") tickMidiEngine(nowMs);
    if (typeof tickSceneMaster === "function") tickSceneMaster(nowMs);
    if (cueSlots.length || cueReleaseTransitions.length) tickPlayback(nowMs);
    if (smoothTrans) tickSmoothTransition(nowMs);
    tickAutoBusk(nowMs);
    tickMicBeat(nowMs);
    tickAiDirector(nowMs);
    tickMicMonitor(nowMs);
    tickSafeCmd(nowMs);
    if (typeof tickSuperScene === "function") tickSuperScene(nowMs);
    tickAutoShowPlayback();
    tickCueTimecode();

    // Demand-driven DMX Universe compute:
    // - Art-Net ON  -> hitung tepat pada jadwal Hz Art-Net (10–44 Hz), terpisah dari cap FPS 3D!
    // - Art-Net OFF -> hitung 8 Hz khusus saat Tab DMX Monitor aktif, atau 1 Hz untuk badge Ch Aktif.
    if (state.artnet.enabled) {
      tickArtNetOutput(nowMs, true);
    }

    if (typeof layout2dActive !== "undefined" && layout2dActive) {
      if (typeof drawLayout2D === "function") drawLayout2D(activeNowSec, nowMs, false);
    } else if (hasWebGL && !pause3D) {
      // Cap FPS khusus visual 3D WebGL (Hemat ~25fps · Standar ~30fps · Ultra ~60fps) tanpa memengaruhi Art-Net/Cue/Audio!
      const q3dMode = (state.stage && state.stage.quality3d) || "med";
      const min3dMs = q3dMode === "low" ? 40 : (q3dMode === "high" ? 16 : 32);
      if (last3dRenderMs === 0 || (nowMs - last3dRenderMs) >= min3dMs) {
        const dt3dSec = last3dRenderMs > 0 ? clamp((nowMs - last3dRenderMs) * 0.001, 0.001, 0.1) : dtSec;
        last3dRenderMs = nowMs;
        update3D(activeNowSec, dt3dSec);
        updateCamera();
        renderer.render(scene, camera);
        fps3dFrames++;
      }
    } else if (pause3D && typeof renderPausedFixtureStrip === "function") {
      renderPausedFixtureStrip(activeNowSec);
    }

    if (activeTab === "dmx" && dmxPatchTab === "mon" && nowMs - lastMonTickMs > 125) {
      lastMonTickMs = nowMs;
      if (nowMs - lastDmxComputeMs > 90) computeLiveDmxUniverse(activeNowSec);
      renderLiveDmxMonitor();
    }
    if (activeTab === "fx") {
      if (typeof drawFxMiniPath2D === "function") drawFxMiniPath2D(activeNowSec);
      if (typeof drawPhaserCurveCanvas === "function") drawPhaserCurveCanvas(activeNowSec, false);
    }
    if (activeTab === "indikator") {
      renderIndikatorTab(false);
    }
    if (activeTab === "custom" && typeof syncCustomLayerBadgeAndDrawer === "function") {
      syncCustomLayerBadgeAndDrawer(false);
    }
    if (typeof tickEsp32Monitor === "function") {
      tickEsp32Monitor(nowMs);
    }

    if (nowMs - telemetryTick > 160) {
      telemetryTick = nowMs;
      syncTelemetryUI();
    }
    if (typeof tickQuickDockLiveDots === "function") {
      tickQuickDockLiveDots(activeNowSec, nowMs);
    }

    fpsFrames++;
    if (nowMs - fpsLastTime >= 1000) {
      const badge = $("#fpsBadge");
      if (badge) badge.textContent = (typeof layout2dActive !== "undefined" && layout2dActive) ? "2D VIEW" : (pause3D ? "3D OFF" : (fps3dFrames + " FPS"));
      artNetPps = artNetSentCount;
      artNetSentCount = 0;
      if (nowMs - lastDmxComputeMs > 500) computeLiveDmxUniverse(activeNowSec);
      const statsEl = $("#artnetStats");
      if (statsEl) statsEl.textContent = `${artNetPps} pkt/dtk · Ch Aktif: ${lastActiveChCount}`;
      if (state.artnet.enabled) syncArtNetUI(true);
      if (activeTab === "custom" && typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
      fpsFrames = 0;
      fps3dFrames = 0;
      fpsLastTime = nowMs;
    }
  } catch (err) {
    const errNow = performance.now();
    if (errNow - lastAnimateErrLogMs > 3000) {
      lastAnimateErrLogMs = errNow;
      const msg = (err && err.message) ? err.message : String(err || "Kesalahan loop utama");
      if (typeof pushSystemLog === "function") pushSystemLog("animateLoop: " + msg, "err", "LOOP-ERR");
    }
  } finally {
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    requestAnimationFrame(animateLoop);
  }
}

window.onload = function () {
  loadLocalStorage();
  ensureProfileBankIntegrity();
  buildStaticUI();
  initThree();
  initAudioPlayer();
  setupCanvasInteractions();
  bindEvents();

  rebuild3D();
  syncMasterBarUI();
  syncLiveLockUI();
  syncSelectionUI();
  syncFadersAndRig();
  syncPatternUI();
  syncChaseUI();
  syncAutoBuskUI();
  loadMicConfigIntoRuntime();
  syncMicBeatUI();
  syncLiveOverrideUI();
  renderPalettes();
  renderTestRawUI();
  syncUndoButtons();
  initArtNetHeader();
  checkNativeArtNetStatus();
  applyWakeLock(state.artnet.wakeLock);
  if (typeof loadCachedAiModels === "function") loadCachedAiModels();
  renderEq16ControlsUI();
  syncAiDirectorUI();
  syncAiGenUI();
  refreshAiAudioDevices();
  renderCueDraftUI();
  renderCueList();
  syncCueMibUI(true);
  if (typeof syncPlaybackExecUI === "function") syncPlaybackExecUI();
  renderCustomBoard();
  renderDMX(true);
  renderLiveDmxMonitor();
  initCollapsibleCards();
  if (typeof initMasterBarCollapse === "function") initMasterBarCollapse();
  if (typeof initQuickDock === "function") initQuickDock();
  initBatteryMonitor();
  if (typeof syncEsp32ControlUI === "function") syncEsp32ControlUI();
  if (typeof bindEncyclopediaEvents === "function") bindEncyclopediaEvents();
  if (typeof updateAllFaderTracks === "function") updateAllFaderTracks();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof renderLiveColorGrid === "function") renderLiveColorGrid();
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof setupLayout2dInteractions === "function") setupLayout2dInteractions();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof initPhaserUI === "function") initPhaserUI();
  if (typeof initPixelMapUI === "function") initPixelMapUI();
  if (typeof initSceneMasterUI === "function") initSceneMasterUI();
  if (typeof initFase4MacroSetListUI === "function") initFase4MacroSetListUI();
  if (typeof initMidiEngine === "function") initMidiEngine(false);
  if (typeof initSuperSceneUI === "function") initSuperSceneUI();
  if (typeof syncDmxProUI === "function") syncDmxProUI();
  if (typeof syncIndHealthFlipUI === "function") syncIndHealthFlipUI();
  if (typeof checkAppPermissionsUI === "function") checkAppPermissionsUI(false);
  if (typeof syncRigProUI === "function") syncRigProUI();
  if (typeof initCustomKeyboardBridge === "function") initCustomKeyboardBridge();
  if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
  if (typeof syncIndLogErrBadge === "function") syncIndLogErrBadge();
  pushSystemLog("Zaskia3D v16.0.0 (Stabilitas & Fix Bug Lintas Modul v13–v15) siap digunakan.");
  if (state.artnet && state.artnet.autoStart && !state.artnet.enabled) {
    setTimeout(() => {
      if (state.artnet && state.artnet.autoStart && !state.artnet.enabled) {
        toggleArtNetEnabled();
      }
    }, 450);
  }
  fitCanvas();

  fpsLastTime = performance.now();
  activeNowMs = fpsLastTime;
  requestAnimationFrame(animateLoop);
};
