"use strict";
/* ============================================================================
   Zaskia3D — 15a-events-shell-live.js: Hold Action Helper & Event Listeners (Shell/Master, Tab Live Pro, Tab AI)
   ============================================================================ */

/* ============================================================================
   16. WIRE ALL EVENTS & CONTROLS (AUDITED · ZERO DUPLICATES)
   ============================================================================ */
function bindHoldAction(btn, holdMs, onComplete, fillEl = null) {
  let timer = null;
  let rafId = null;
  let t0 = 0;
  const cancel = () => {
    clearTimeout(timer); timer = null;
    if (rafId) cancelAnimationFrame(rafId); rafId = null;
    if (fillEl) fillEl.style.width = "0%";
  };
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    cancel();
    t0 = performance.now();
    const tickFill = () => {
      const pct = clamp(((performance.now() - t0) / holdMs) * 100, 0, 100);
      if (fillEl) fillEl.style.width = pct + "%";
      if (pct < 100 && timer) rafId = requestAnimationFrame(tickFill);
    };
    timer = setTimeout(() => {
      cancel();
      onComplete();
    }, holdMs);
    rafId = requestAnimationFrame(tickFill);
  });
  btn.addEventListener("pointerup", cancel);
  btn.addEventListener("pointercancel", cancel);
  btn.addEventListener("pointerleave", cancel);
}

function bindEventsShell() {
  // Theme Toggle
  const applyTheme = (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    $("#themeIcon").textContent = theme === "dark" ? "☀️" : "🌙";
    $("#themeLabel").textContent = theme === "dark" ? "Terang" : "Gelap";
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  };
  let savedTheme = "dark";
  try { savedTheme = localStorage.getItem(THEME_KEY) || "dark"; } catch (e) {}
  applyTheme(savedTheme === "light" ? "light" : "dark");
  $("#themeToggle").onclick = () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");

  // 3 Console Accent Themes (Amber Klasik / Cyan Studio / Merah Malam Low-Glare)
  const ACCENTS = [
    { key: "amber", dot: "#ffb347", short: "Amber", name: "Amber Klasik" },
    { key: "cyan",  dot: "#38bdf8", short: "Cyan",  name: "Cyan Studio"  },
    { key: "night", dot: "#ef4444", short: "Malam", name: "Merah Malam (Low-Glare)" }
  ];
  const applyAccent = (accKey, toastIt = false) => {
    const hit = ACCENTS.find((a) => a.key === accKey) || ACCENTS[0];
    document.documentElement.setAttribute("data-accent", hit.key);
    const dot = $("#accentDot");
    if (dot) dot.style.backgroundColor = hit.dot;
    const accLbl = $("#accentNameLabel");
    if (accLbl) accLbl.textContent = hit.short;
    try { localStorage.setItem(ACCENT_KEY, hit.key); } catch (e) {}
    if (toastIt) showToast(`🎨 Aksen Konsol: ${hit.name}`);
  };
  let savedAccent = "amber";
  try { savedAccent = localStorage.getItem(ACCENT_KEY) || "amber"; } catch (e) {}
  applyAccent(savedAccent, false);
  if ($("#accentToggle")) {
    $("#accentToggle").onclick = () => {
      const cur = document.documentElement.getAttribute("data-accent") || "amber";
      const idx = ACCENTS.findIndex((a) => a.key === cur);
      applyAccent(ACCENTS[(idx + 1) % ACCENTS.length].key, true);
    };
  }

  // Monitor Live 3D Fullscreen & Studio Edit 3D Fullscreen Triggers
  if ($("#btnOpenMonitor3D")) $("#btnOpenMonitor3D").onclick = openMonitor3D;
  if ($("#btnOpenEdit3D"))    $("#btnOpenEdit3D").onclick = openEdit3D;
  if ($("#btnRigOpenEdit3D")) $("#btnRigOpenEdit3D").onclick = openEdit3D;
  if ($("#btnIndOpenEdit3D")) $("#btnIndOpenEdit3D").onclick = openEdit3D;
  if ($("#btnIndOpenPlot"))   $("#btnIndOpenPlot").onclick = () => { renderRigPlot2D(); $("#plotModal").classList.remove("hidden"); };

  // Global Active Track Fill updater for ALL .fader range sliders
  document.addEventListener("input", (e) => {
    if (e.target && e.target.type === "range" && e.target.classList.contains("fader")) {
      updateFaderTrackFill(e.target);
    }
  }, true);

  // Header Quick Art-Net (works in BOTH Test and Live!)
  $("#btnArtNetQuick").onclick = toggleArtNetEnabled;
  $("#btnArtNetToggle").onclick = toggleArtNetEnabled;

  // Header Live Lock (v15.0: Off -> tap: Partial Show Lock -> tap: Full Screen Lock · hold 1.5s: Unlock!)
  const lockBtn = $("#btnLiveLock");
  const lockFill = $("#liveLockFill");
  let lockHoldTimer = null, lockHoldRaf = null, lockT0 = 0, lockHoldDone = false;
  const cancelLockHold = () => {
    clearTimeout(lockHoldTimer); lockHoldTimer = null;
    if (lockHoldRaf) cancelAnimationFrame(lockHoldRaf); lockHoldRaf = null;
    if (lockFill) lockFill.style.width = "0%";
  };
  lockBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    lockHoldDone = false;
    const curMode = typeof getLockMode === "function" ? getLockMode() : (liveLocked ? "partial" : "off");
    if (curMode === "off") {
      if (typeof setLockMode === "function") setLockMode("partial");
      else setLiveLocked(true);
      lockHoldDone = true;
      return;
    }
    cancelLockHold();
    lockT0 = performance.now();
    const animFill = () => {
      const pct = clamp(((performance.now() - lockT0) / 1500) * 100, 0, 100);
      if (lockFill) lockFill.style.width = pct + "%";
      if (pct < 100 && lockHoldTimer) lockHoldRaf = requestAnimationFrame(animFill);
    };
    lockHoldTimer = setTimeout(() => {
      lockHoldDone = true;
      cancelLockHold();
      if (typeof setLockMode === "function") setLockMode("off");
      else setLiveLocked(false);
    }, 1500);
    lockHoldRaf = requestAnimationFrame(animFill);
  });
  lockBtn.addEventListener("pointerup", () => {
    const curMode = typeof getLockMode === "function" ? getLockMode() : (liveLocked ? "partial" : "off");
    const heldMs = lockT0 > 0 ? (performance.now() - lockT0) : 9999;
    const wasHeld = !!lockHoldTimer;
    cancelLockHold();
    if (!lockHoldDone && wasHeld && curMode === "partial" && heldMs < 420) {
      if (typeof setLockMode === "function") setLockMode("full");
    }
  });
  lockBtn.addEventListener("pointercancel", cancelLockHold);
  lockBtn.addEventListener("pointerleave", cancelLockHold);

  // Full Screen Lock Overlay Unlock Hold Button (Tahan 1.5 detik)
  if ($("#btnFullLockUnlock")) {
    bindHoldAction($("#btnFullLockUnlock"), 1500, () => {
      if (typeof setLockMode === "function") setLockMode("off");
      else setLiveLocked(false);
    }, $("#fullLockUnlockFill"));
  }

  // Header Utility Popover Menu ☰ (Non-leaking outside pointerdown close)
  const headerMenuBtn = $("#btnHeaderMenu");
  if (headerMenuBtn) {
    headerMenuBtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof toggleHeaderMenu === "function") toggleHeaderMenu();
    };
  }
  document.addEventListener("pointerdown", (e) => {
    if (typeof isHeaderMenuOpen !== "function" || !isHeaderMenuOpen()) return;
    const tgt = e.target;
    if (tgt && typeof tgt.closest === "function" && (tgt.closest("#headerMenuPopover") || tgt.closest("#btnHeaderMenu"))) {
      return;
    }
    if (typeof closeHeaderMenu === "function") closeHeaderMenu();
  }, true);

  // Pause 3D Render (Battery Saver during Live) & Escape Hatch Controls
  const togglePause3dAction = () => {
    pause3D = !pause3D;
    syncMasterBarUI();
    setTimeout(fitCanvas, 120);
    showToast(pause3D ? "3D Previs dijeda (HP lebih adem · Art-Net tetap jalan penuh)." : "3D Previs aktif kembali.");
  };
  $("#btnPause3D").onclick = togglePause3dAction;
  if ($("#btnPausedResume3D")) {
    $("#btnPausedResume3D").onclick = () => {
      if (pause3D) togglePause3dAction();
    };
  }
  if ($("#btnPausedToggleDock")) {
    $("#btnPausedToggleDock").onclick = () => {
      if (typeof toggleQuickDockOpenFromBackup === "function") toggleQuickDockOpenFromBackup();
    };
  }
  if ($("#btnMenuQuickDock")) {
    $("#btnMenuQuickDock").onclick = () => {
      if (typeof toggleQuickDockOpenFromBackup === "function") toggleQuickDockOpenFromBackup();
    };
  }

  // Persistent 3D Stage Background Mode (Dark Night <-> Bright Daylight anti-glare)
  let savedStageDaylight = false;
  try { savedStageDaylight = localStorage.getItem(STAGE3D_DAYLIGHT_KEY) === "1"; } catch (e) {}
  if (typeof setStage3DDaylight === "function") setStage3DDaylight(savedStageDaylight, false, false);
  if ($("#btnStage3DDaylight")) {
    $("#btnStage3DDaylight").onclick = () => {
      if (typeof setStage3DDaylight === "function") setStage3DDaylight(!stage3dDaylight, true, true);
    };
  }

  // Collapsible Master Bar In-Place (Menggantikan tombol ⚙ header lama)
  const mbHead = $("#masterBarHead");
  const mbFoldBtn = $("#btnMasterBarFold");
  if (mbFoldBtn) {
    mbFoldBtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof toggleMasterBarCollapsed === "function") toggleMasterBarCollapsed();
    };
  }
  if (mbHead) {
    mbHead.onclick = () => {
      if (typeof toggleMasterBarCollapsed === "function") toggleMasterBarCollapsed();
    };
  }

  // Stage Height Toggle & Split Width Toggle (↔)
  const sizes = ["sz-md", "sz-lg", "sz-sm"];
  let sizeIdx = 0;
  $("#stageSizeBtn").onclick = () => {
    if (pause3D) { pause3D = false; syncMasterBarUI(); }
    const wrap = $("#stageWrap");
    wrap.classList.remove(sizes[sizeIdx]);
    sizeIdx = (sizeIdx + 1) % sizes.length;
    wrap.classList.add(sizes[sizeIdx]);
    if (typeof applyQuickDockLayout === "function") applyQuickDockLayout();
    setTimeout(fitCanvas, 200);
  };
  if ($("#stageWidthBtn")) {
    $("#stageWidthBtn").onclick = () => {
      if (typeof cycleQuickDockWidth === "function") cycleQuickDockWidth();
    };
  }

  // Tab Navigation
  $$(".tab-btn").forEach((btn) => { btn.onclick = () => switchTab(btn.dataset.tab); });

  // Master Bar Controls
  bindFastLiveTap($("#btnBlackout"), () => { blackout = !blackout; syncMasterBarUI(); }, { mode: "down" });
  $("#masterDim").oninput = (e) => {
    masterDim = Number(e.target.value);
    $("#masterDimOut").textContent = masterDim + "%";
    if (typeof syncMasterBarMiniSummary === "function") syncMasterBarMiniSummary();
  };
  $("#hazeSlider").oninput = (e) => { state.haze = Number(e.target.value); $("#hazeOut").textContent = state.haze + "%"; persist(); };

  // BPM Tap, Sync, Speed Multipliers, Freeze, Sync Beat 1, Transition
  $("#btnTapBpm").onclick = () => {
    const now = performance.now();
    if (tapTimes.length && (now - tapTimes[tapTimes.length - 1]) > 2400) tapTimes = [];
    tapTimes.push(now);
    if (tapTimes.length > 6) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      const avgMs = sum / (tapTimes.length - 1);
      if (avgMs > 0) {
        state.bpm = Math.round(clamp(60000 / avgMs, 40, 240));
        syncMasterBarUI(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); if (typeof syncPixelMapUI === "function") syncPixelMapUI(); persist();
      }
    }
  };
  $("#bpmInput").onchange = (e) => { state.bpm = Math.round(safeNum(e.target.value, 40, 240, 120)); syncMasterBarUI(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); if (typeof syncPixelMapUI === "function") syncPixelMapUI(); persist(); };
  $("#btnBpmSync").onclick = () => { state.bpmSync = !state.bpmSync; syncMasterBarUI(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); if (typeof syncPixelMapUI === "function") syncPixelMapUI(); persist(); };
  $$(".spd-mul-btn").forEach((b) => {
    b.onclick = () => {
      if (typeof setMasterSpeedMul === "function") setMasterSpeedMul(Number(b.dataset.mul) || 1);
      else { fxSpeedMul = Number(b.dataset.mul) || 1; syncSpeedMulUI(); }
    };
  });
  $("#btnFreeze").onclick = () => {
    if (typeof toggleFxFreeze === "function") toggleFxFreeze();
    else {
      fxFrozen = !fxFrozen;
      const nowS = activeNowSec || (performance.now() * 0.001);
      fxClockLastSec = nowS;
      fxFrozenAtSec = nowS;
      syncMasterBarUI();
    }
  };
  if ($("#btnMasterMib")) {
    $("#btnMasterMib").onclick = () => {
      if (!state.mibCfg) state.mibCfg = makeDefaultMibCfg();
      state.mibCfg.enabled = !state.mibCfg.enabled;
      syncMasterBarUI();
      syncCueMibUI(false);
      persist();
      showToast(state.mibCfg.enabled ? "🌑 MIB (Move-In-Black) AKTIF" : "MIB dimatikan.");
    };
  }
  $("#btnSyncBeat1").onclick = () => {
    resetFxPhaseToBeat1(activeNowSec || (performance.now() * 0.001));
    showToast("↻ Fase FX & Chase di-reset ke Ketukan ke-1.");
  };
  if ($("#transFadeSec")) $("#transFadeSec").onchange = (e) => { state.buskFadeSec = Number(e.target.value) || 0; persist(); };
  $("#btnSimMotor").onclick = () => { state.simMotor = !state.simMotor; syncMasterBarUI(); persist(); };

  // Aim Mode 3D 6-Sisi + Auto Pop-Up Mirror Fader Pan/Tilt (Camera POV .cam-preset dikelola di Quick Dock 📷!)
  $("#btnAimMode").onclick = () => {
    if (!aimMode && typeof guardLiveLocked === "function" && guardLiveLocked("Mode Bidik 3D")) return;
    aimMode = !aimMode;
    if (!aimMode && typeof aimReticleGroup !== "undefined" && aimReticleGroup) {
      aimReticleAlpha = 0;
      aimReticleGroup.visible = false;
    }
    syncMasterBarUI();
    if (aimMode) {
      const modeTxt = (typeof aimSurfaceMode === "string" && aimSurfaceMode === "front")
        ? "Depan (Udara Penonton)"
        : `Ruang 3D (Alas ${Number(state.tapAimY ?? 0).toFixed(1)}m)`;
      showToast(`🎯 Mode Bidik aktif (${modeTxt}) — ketuk lantai, dinding, atau langit 3D.`);
    }
  };
  $("#aimHeightPreset").onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Mode Bidik 3D")) { syncMasterBarUI(); return; }
    const rawVal = String(e.target.value || "0");
    if (rawVal === "front" || rawVal.toLowerCase() === "depan") {
      aimSurfaceMode = "front";
    } else {
      aimSurfaceMode = "auto";
      state.tapAimY = safeNum(rawVal, 0, 4, 0);
      persist();
    }
    if (typeof aimLastHitInfo === "object" && aimLastHitInfo) aimLastHitInfo.valid = false;
    syncMasterBarUI();
  };

  // Wiring Mirror Pan & Tilt Pop-Up Bar (#aimPtBar — 100% Single-Source ke mesin Tab Fader!)
  if ($("#btnAimMirrorPan")) {
    $("#btnAimMirrorPan").onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Mirror Pan")) return;
      state.mirrorPan = !state.mirrorPan;
      syncMasterBarUI();
      persist();
    };
  }
  if ($("#btnAimRel")) {
    $("#btnAimRel").onclick = () => {
      faderRelMode = !faderRelMode;
      if (typeof syncFaderProUI === "function") syncFaderProUI();
      if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
      if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
      showToast(faderRelMode ? "± Mode Relatif ON — formasi silang/kipas tetap terjaga saat geser Pan/Tilt." : "Mode Absolut aktif.");
    };
  }
  const bindAimMirrorFader = (key, trackId, outId, label) => {
    const track = $(trackId);
    const outBtn = $(outId);
    if (outBtn) {
      outBtn.onclick = () => {
        if (typeof guardLiveLocked === "function" && guardLiveLocked(`Presisi ${label}`)) return;
        if (typeof openFaderPrecisionPopover === "function") openFaderPrecisionPopover({ mode: "channel", key, label });
      };
    }
    if (track && typeof bindHorizontalFaderTrack === "function") {
      bindHorizontalFaderTrack(
        track,
        255,
        true,
        (vStart) => {
          if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader ${label}`)) return;
          if (!sel || sel.size === 0) {
            const beams = typeof getBeamIndicesSorted === "function" ? getBeamIndicesSorted() : [];
            if (beams.length > 0) {
              beams.forEach((bi) => sel.add(bi));
              if (typeof syncSelectionUI === "function") syncSelectionUI();
            }
          }
          const targets = typeof getChannelTargetsSorted === "function" ? getChannelTargetsSorted(key) : [];
          if (!targets.length) {
            showToast("Pilih minimal 1 lampu Beam untuk menggeser Pan/Tilt.", "warn");
            return;
          }
          pushUndo();
          const fCur = typeof getPrimaryFixtureForChannel === "function" ? getPrimaryFixtureForChannel(key) : null;
          const useFanKey = (typeof faderFanMode === "string" && faderFanMode !== "off" && typeof isFanSupportedKey === "function" && isFanSupportedKey(key));
          if (typeof captureFaderDragBaseline === "function") {
            captureFaderDragBaseline(key, (faderRelMode || useFanKey) ? vStart : (fCur ? Number(fCur[key] ?? 0) : vStart));
          }
        },
        (v) => {
          if (typeof liveLocked !== "undefined" && liveLocked) return;
          const targets = typeof getChannelTargetsSorted === "function" ? getChannelTargetsSorted(key) : [];
          if (!targets.length) return;
          if (typeof applyFaderChannelValue === "function") applyFaderChannelValue(key, v, false);
        },
        () => {
          faderDragSnap = null;
          syncFadersAndRig();
        }
      );
    }
  };
  bindAimMirrorFader("pan", "#fadAimPan", "#outAimPan", "Pan");
  bindAimMirrorFader("tilt", "#fadAimTilt", "#outAimTilt", "Tilt");

  // Momentary Flash / Bump Buttons (FIXED: 140ms minimum hold + touch-safe + Pin Picker safe!)
  $$(".flash-btn").forEach((btn) => { bindFlashButtonEvents(btn, btn.dataset.flash); });
}

function bindEventsLive() {
  // TAB 1: TAB LIVE PRO FINAL BUILD (BAR BUSKING · LOOK CUSTOM · SUBMASTER · DECK 3-IN-1 · AUTO-BUSK PRO)
  if ($("#liveBuskFadeSel")) {
    $("#liveBuskFadeSel").onchange = (e) => {
      const v = Number(e.target.value);
      state.buskFadeSec = [0, 0.5, 1.5, 3].includes(v) ? v : 0;
      if (typeof syncLiveMatricksUI === "function") syncLiveMatricksUI();
      persist();
    };
  }
  if ($("#btnLiveMatricksToggle")) {
    $("#btnLiveMatricksToggle").onclick = () => toggleLiveMatricksPane();
  }
  if ($("#btnMatricksModeDelay")) {
    $("#btnMatricksModeDelay").onclick = () => {
      if (typeof setLiveMatricksTimingMode === "function") setLiveMatricksTimingMode("delay", false);
    };
  }
  if ($("#btnMatricksModeOverlap")) {
    $("#btnMatricksModeOverlap").onclick = () => {
      if (typeof setLiveMatricksTimingMode === "function") setLiveMatricksTimingMode("overlap", false);
    };
  }
  $$(".live-sweep-chip").forEach((b) => {
    b.onclick = () => {
      const v = Number(b.dataset.sweep) || 0;
      const isOv = !!(state.matricks && state.matricks.timingMode === "overlap");
      const cur = (state.matricks && Number(state.matricks.delaySweepSec)) || 0;
      setLiveDelaySweepSec((!isOv && v > 0 && Math.abs(cur - v) < 0.02) ? 0 : v, false);
    };
  });
  $$(".live-overlap-chip").forEach((b) => {
    b.onclick = () => {
      const v = Math.round(Number(b.dataset.overlap ?? 100));
      const isOv = !!(state.matricks && state.matricks.timingMode === "overlap");
      const cur = Math.round(Number((state.matricks && state.matricks.overlapPct) ?? 100));
      if (typeof setLiveMatricksOverlapPct === "function") {
        setLiveMatricksOverlapPct((isOv && v < 100 && cur === v) ? 100 : v, false);
      }
    };
  });
  if ($("#btnLivePaletteTiming")) {
    $("#btnLivePaletteTiming").onclick = () => {
      if (typeof toggleLivePaletteTiming === "function") toggleLivePaletteTiming();
    };
  }
  $$(".live-mwings-chip").forEach((b) => {
    b.onclick = () => {
      const w = Number(b.dataset.mwings) || 0;
      setLiveMatricksWings(w, false);
    };
  });
  if ($("#btnLiveMatricksShuffle")) $("#btnLiveMatricksShuffle").onclick = toggleLiveMatricksShuffle;
  if ($("#btnLiveMatricksReshuffle")) $("#btnLiveMatricksReshuffle").onclick = reshuffleLiveMatricks;
  if ($("#btnLiveMatricksDir")) $("#btnLiveMatricksDir").onclick = cycleLiveMatricksDir;
  if ($("#btnLiveMatricksReset")) $("#btnLiveMatricksReset").onclick = () => resetLiveMatricks(true);

  // Fase 3 grandMA3: Dynamic Color Recipes A/B (Tab Live)
  if ($("#btnLiveRecipeToggle")) $("#btnLiveRecipeToggle").onclick = () => { if (typeof toggleLiveRecipePane === "function") toggleLiveRecipePane(); };
  if ($("#btnRecipeSwap")) $("#btnRecipeSwap").onclick = () => { if (typeof swapLiveRecipeColors === "function") swapLiveRecipeColors(); };
  if ($("#recipeColA")) {
    let _recADragUndoPushed = false;
    $("#recipeColA").onfocus = () => { _recADragUndoPushed = false; };
    $("#recipeColA").oninput = (e) => {
      if (typeof setLiveRecipeColors === "function") {
        setLiveRecipeColors(e.target.value, null, { skipUndo: _recADragUndoPushed, triggerFade: false, skipPersist: true });
        _recADragUndoPushed = true;
      }
    };
    $("#recipeColA").onchange = (e) => {
      if (typeof setLiveRecipeColors === "function") {
        setLiveRecipeColors(e.target.value, null, { skipUndo: _recADragUndoPushed, triggerFade: false, force: true });
      }
      _recADragUndoPushed = false;
    };
  }
  if ($("#recipeColB")) {
    let _recBDragUndoPushed = false;
    $("#recipeColB").onfocus = () => { _recBDragUndoPushed = false; };
    $("#recipeColB").oninput = (e) => {
      if (typeof setLiveRecipeColors === "function") {
        setLiveRecipeColors(null, e.target.value, { skipUndo: _recBDragUndoPushed, triggerFade: false, skipPersist: true });
        _recBDragUndoPushed = true;
      }
    };
    $("#recipeColB").onchange = (e) => {
      if (typeof setLiveRecipeColors === "function") {
        setLiveRecipeColors(null, e.target.value, { skipUndo: _recBDragUndoPushed, triggerFade: false, force: true });
      }
      _recBDragUndoPushed = false;
    };
  }
  if ($("#btnRecipeEditSlotA")) $("#btnRecipeEditSlotA").onclick = () => { liveRecipeEditSlot = "A"; if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI(); };
  if ($("#btnRecipeEditSlotB")) $("#btnRecipeEditSlotB").onclick = () => { liveRecipeEditSlot = "B"; if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI(); };
  $$(".recipe-apply-btn").forEach((b) => {
    b.onclick = () => { if (typeof applyLiveRecipeOverride === "function") applyLiveRecipeOverride(b.dataset.rapply || "A"); };
  });
  if ($("#btnRecipeQuickBindPar")) {
    $("#btnRecipeQuickBindPar").onclick = () => {
      const next = !(state.ppPar.useRecipeA || state.ppPar.useRecipeB);
      state.ppPar.useRecipeA = next; state.ppPar.useRecipeB = next;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); markDmxDirty(); persist();
      showToast(next ? "🌈 Pola Par LED terikat ke Recipe A/B!" : "🌈 Pola Par LED kembali ke warna statis.", "info");
    };
  }
  if ($("#btnRecipeQuickBindStrobe")) {
    $("#btnRecipeQuickBindStrobe").onclick = () => {
      const next = !(state.ppStrobe.useRecipeA || state.ppStrobe.useRecipeB);
      state.ppStrobe.useRecipeA = next; state.ppStrobe.useRecipeB = next;
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncPatternUI(); markDmxDirty(); persist();
      showToast(next ? "⚡ Pola Strobe terikat ke Recipe A/B!" : "⚡ Pola Strobe kembali ke warna statis.", "info");
    };
  }
  if ($("#btnRecipeQuickBindChase")) {
    $("#btnRecipeQuickBindChase").onclick = () => {
      const next = !(state.chase.useRecipeA || state.chase.useRecipeB);
      state.chase.useRecipeA = next; state.chase.useRecipeB = next;
      if (next && state.chase.colMode === "none") state.chase.colMode = "swap2";
      if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
      syncChaseUI(); markDmxDirty(); persist();
      showToast(next ? "🔄 Color Chase Pro terikat ke Recipe A/B!" : "🔄 Color Chase Pro kembali ke warna statis.", "info");
    };
  }

  // Fase 3 grandMA3: 2D Layout View Controls
  if ($("#btnToggleLayout2D")) $("#btnToggleLayout2D").onclick = () => { if (typeof toggleLayout2dMode === "function") toggleLayout2dMode(); };
  if ($("#btnL2dProj")) $("#btnL2dProj").onclick = () => { if (typeof toggleLayout2dProjection === "function") toggleLayout2dProjection(); };
  if ($("#btnL2dMove")) {
    $("#btnL2dMove").onclick = () => {
      if (guardLiveLocked("Geser Posisi 2D")) return;
      layout2dMoveMode = !layout2dMoveMode;
      if (typeof cancelLayout2dGesture === "function") cancelLayout2dGesture();
      if (typeof syncLayout2dUI === "function") syncLayout2dUI();
      if (layout2dActive && typeof drawLayout2D === "function") drawLayout2D(activeNowSec, performance.now(), true);
    };
  }
  if ($("#btnL2dAutoPos")) $("#btnL2dAutoPos").onclick = () => { if (typeof resetLayout2dManualPositions === "function") resetLayout2dManualPositions(); };
  $$(".l2d-sel-btn").forEach((b) => {
    b.onclick = () => { if (typeof selectLayout2dQuick === "function") selectLayout2dQuick(b.dataset.l2dsel || "all"); };
  });
  if ($("#btnL2dReverse")) $("#btnL2dReverse").onclick = () => { if (typeof reverseLayout2dOrder === "function") reverseLayout2dOrder(); };
  if ($("#btnL2dResetOrder")) $("#btnL2dResetOrder").onclick = () => { if (typeof resetLayout2dOrder === "function") resetLayout2dOrder(true); };

  if ($("#btnLiveReleaseAll")) $("#btnLiveReleaseAll").onclick = releaseAllLiveOverrides;
  $$(".impact-btn").forEach((btn) => {
    bindLiveImpactButtonEvents(btn, btn.dataset.impact);
  });

  // Kartu 1: Look Instan Custom + Submaster Grup
  if ($("#btnLookRecMode")) {
    $("#btnLookRecMode").onclick = () => {
      if (guardLiveLocked("Rekam Look Instan")) return;
      lookRecMode = !lookRecMode;
      syncLiveOverrideUI();
      if (lookRecMode) showToast("💾 Ketuk salah satu slot Look untuk merekam kondisi panggung sekarang!", "info");
    };
  }
  if ($("#btnLookResetDef")) $("#btnLookResetDef").onclick = resetAllCustomLooks;
  $$(".quick-look").forEach((b) => { bindFastLiveTap(b, () => applyQuickLook(b.dataset.look), { mode: "tap" }); });

  ["beam", "par", "strobe"].forEach((tKey) => {
    ["#subDimTrack_", "#customSubDimTrack_"].forEach((prefix) => {
      const tr = $(prefix + tKey);
      if (tr && typeof bindHorizontalFaderTrack === "function") {
        bindHorizontalFaderTrack(
          tr,
          100,
          false,
          null,
          (v) => {
            if (typeof setGroupMaster === "function") setGroupMaster(tKey, v, null, true);
            else setGroupSubDim(tKey, v);
          },
          () => { if (typeof persist === "function") persist(); }
        );
      }
    });
    ["#subModeBtn_", "#customSubModeBtn_"].forEach((prefix) => {
      const mb = $(prefix + tKey);
      if (mb) mb.onclick = () => { if (typeof toggleGroupMasterMode === "function") toggleGroupMasterMode(tKey); };
    });
    ["#subMuteBtn_", "#customSubMuteBtn_"].forEach((prefix) => {
      const b = $(prefix + tKey);
      if (b) b.onclick = () => { if (typeof toggleGroupMute === "function") toggleGroupMute(tKey); };
    });
    ["#subBlindBtn_", "#customSubBlindBtn_"].forEach((prefix) => {
      const b = $(prefix + tKey);
      if (b && typeof _bindGroupBlinderButton === "function") _bindGroupBlinderButton(b, tKey);
    });
    ["#subFxToggle_", "#customSubFxToggle_"].forEach((prefix) => {
      const b = $(prefix + tKey);
      if (b) b.onclick = () => { if (typeof toggleGroupMixerExpand === "function") toggleGroupMixerExpand(tKey); };
    });
    ["#subHue_", "#customSubHue_"].forEach((prefix) => {
      const inp = $(prefix + tKey);
      if (inp) {
        inp.oninput = (e) => { if (typeof setGroupMasterFx === "function") setGroupMasterFx(tKey, { hue: Number(e.target.value) }, true); };
        inp.onchange = (e) => { if (typeof setGroupMasterFx === "function") setGroupMasterFx(tKey, { hue: Number(e.target.value) }, false); };
      }
    });
    ["#subSat_", "#customSubSat_"].forEach((prefix) => {
      const inp = $(prefix + tKey);
      if (inp) {
        inp.oninput = (e) => { if (typeof setGroupMasterFx === "function") setGroupMasterFx(tKey, { sat: Number(e.target.value) }, true); };
        inp.onchange = (e) => { if (typeof setGroupMasterFx === "function") setGroupMasterFx(tKey, { sat: Number(e.target.value) }, false); };
      }
    });
    ["#subStr_", "#customSubStr_"].forEach((prefix) => {
      const inp = $(prefix + tKey);
      if (inp) {
        inp.oninput = (e) => { if (typeof setGroupMasterFx === "function") setGroupMasterFx(tKey, { strobe: Number(e.target.value) }, true); };
        inp.onchange = (e) => { if (typeof setGroupMasterFx === "function") setGroupMasterFx(tKey, { strobe: Number(e.target.value) }, false); };
      }
    });
    ["#subFxReset_", "#customSubFxReset_"].forEach((prefix) => {
      const b = $(prefix + tKey);
      if (b) b.onclick = () => { if (typeof resetSingleGroupMixerFx === "function") resetSingleGroupMixerFx(tKey); };
    });
  });
  if ($("#btnSubmasterReset")) $("#btnSubmasterReset").onclick = () => resetGroupSubDims(true);
  if ($("#btnCustomSubmasterReset")) $("#btnCustomSubmasterReset").onclick = () => resetGroupSubDims(true);

  // Split 50/50 Accordion: Submaster Grup <-> Master Speed & Cross (Sinkron Tab Live & Custom)
  $$(".sub-speed-tab").forEach((b) => {
    b.onclick = () => {
      if (typeof toggleSubSpeedDrawer === "function") toggleSubSpeedDrawer(b.dataset.drawer);
    };
  });
  $$(".msc-tgt-btn").forEach((b) => {
    b.onclick = () => {
      if (typeof toggleMasterSpeedCrossTarget === "function") toggleMasterSpeedCrossTarget(b.dataset.msctgt);
    };
  });
  ["live", "custom"].forEach((scope) => {
    const sTr = $("#masterSpeedTrack_" + scope);
    if (sTr && typeof bindHorizontalFaderTrack === "function") {
      bindHorizontalFaderTrack(sTr, 100, false, null, (v) => setMasterSpeedFromSlider(v), null);
    }
    const cTr = $("#masterCrossTrack_" + scope);
    if (cTr && typeof bindHorizontalFaderTrack === "function") {
      bindHorizontalFaderTrack(cTr, 100, false, null, (v) => setMasterCrossPct(v), null);
    }
    const szTr = $("#masterFxSizeTrack_" + scope);
    if (szTr && typeof bindHorizontalFaderTrack === "function") {
      bindHorizontalFaderTrack(szTr, 150, false, null, (v) => {
        if (typeof setMasterFxSizeMul === "function") setMasterFxSizeMul(v, true);
      }, () => {
        if (typeof persist === "function") persist();
      });
    }
    const bSpdR = $("#btnMasterSpeedReset_" + scope);
    if (bSpdR) bSpdR.onclick = () => setMasterSpeedMul(1);
    const bCrR = $("#btnMasterCrossReset_" + scope);
    if (bCrR) bCrR.onclick = () => setMasterCrossPct(null);
    const bSzR = $("#btnMasterFxSizeReset_" + scope);
    if (bSzR) bSzR.onclick = () => { if (typeof setMasterFxSizeMul === "function") setMasterFxSizeMul(100); };
    const bFrz = $("#btnMasterFreeze_" + scope);
    if (bFrz) bFrz.onclick = () => { if (typeof toggleFxFreeze === "function") toggleFxFreeze(); };
    const bAllR = $("#btnMasterSpeedCrossReset_" + scope);
    if (bAllR) bAllR.onclick = () => resetMasterSpeedCross(true);
  });

  // Kartu 2: Deck Busking 3-in-1 (Warna / Optik / Gerak)
  $$(".live-deck-tab").forEach((b) => {
    b.onclick = () => {
      liveDeckTab = b.dataset.ldtab || "col";
      syncLiveDeckProUI();
    };
  });
  $$(".live-col-sub").forEach((b) => {
    b.onclick = () => {
      liveColorSub = b.dataset.lcsub || "grid";
      syncLiveDeckProUI();
    };
  });
  if ($("#btnLiveClearCol")) {
    $("#btnLiveClearCol").onclick = () => {
      const affected = (liveOverride.color && liveOverride.color.cols)
        ? Object.keys(liveOverride.color.cols).map(Number).filter((i) => state.fx[i]).sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b))
        : null;
      captureBuskFadeFrom(affected && affected.length ? affected : null, { colorOnly: true });
      liveOverride.color = null;
      syncLiveOverrideUI();
    };
  }
  $$(".contrast-pair").forEach((b) => { b.onclick = () => applyContrastPair(b.dataset.pair); });
  $$(".beam-split").forEach((b) => { b.onclick = () => applyBeamColorSplit(b.dataset.split); });

  // Optik Non-Destruktif
  if ($("#btnLiveClearOpt")) $("#btnLiveClearOpt").onclick = () => clearLiveOpticsOverride(false);
  $$(".live-opt-btn").forEach((b) => {
    b.onclick = () => applyLiveOpticOverride(b.dataset.optkind, Number(b.dataset.optval));
  });
  if ($("#btnLiveOptSpin")) $("#btnLiveOptSpin").onclick = () => applyLiveOpticOverride("spin");
  if ($("#btnLiveStrobeKill")) $("#btnLiveStrobeKill").onclick = () => applyLiveOpticOverride("kill_strobe");
  if ($("#liveOptStrobeTrack") && typeof bindHorizontalFaderTrack === "function") {
    bindHorizontalFaderTrack(
      $("#liveOptStrobeTrack"),
      255,
      false,
      null,
      (v) => applyLiveOpticOverride("strobe", v),
      null
    );
  }

  // Gerak & FX Cepat
  $$(".live-pos-pad").forEach((b) => { b.onclick = () => applyPosPalette({ preset: b.dataset.pos }, true); });
  $$(".live-fx-pad").forEach((b) => {
    b.onclick = () => {
      const fxKey = b.dataset.fx;
      if (fxKey === "stop") { requestFxStop("beam", false); return; }
      state.pp.type = fxKey;
      if (requestFxStart("beam", false)) persist();
    };
  });
  if ($("#btnLiveChaseQuick")) {
    $("#btnLiveChaseQuick").onclick = () => {
      const chOn = !!(chaseRunning && !fxStopping.chase);
      if (!chOn) {
        if (!getChaseTargetIndices().length) state.chase.target = "beam";
        if (!getChaseTargetIndices().length) state.chase.target = "all";
        requestFxStart("chase", false);
      } else {
        requestFxStop("chase", false);
      }
    };
  }
  if ($("#btnLiveMirrorQuick")) {
    $("#btnLiveMirrorQuick").onclick = () => {
      const curW = typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.pp) : (state.pp.mirror ? 2 : 0);
      const nextW = curW === 0 ? 2 : (curW === 2 ? 4 : 0);
      state.pp.wings = nextW;
      state.pp.mirror = nextW >= 2;
      syncPatternUI();
      persist();
    };
  }

  // Kartu 3: Flip 2-in-1 (Auto-Busk Pro / Sound-to-Light 3-Band)
  $$(".live-auto-tab").forEach((b) => {
    b.onclick = () => {
      liveAutoTab = b.dataset.latab || "busk";
      syncLiveDeckProUI();
      if (liveAutoTab === "mic" && typeof syncMicBeatUI === "function") syncMicBeatUI();
    };
  });
  $("#btnAutoBusk").onclick = () => {
    autoBusk.active = !autoBusk.active;
    autoBusk.lastStepMs = 0;
    if (autoBusk.active && typeof aiDir !== "undefined" && aiDir.active && typeof stopAiDirector === "function") {
      stopAiDirector(true);
      pushSystemLog("Auto-Busk diaktifkan: AI Auto-Director dimatikan otomatis.");
    }
    syncAutoBuskUI();
    if (autoBusk.active) { tickAutoBusk(activeNowMs || performance.now()); showToast(`Auto-Busk AKTIF (Mood: ${autoBusk.mood}).`, "ok"); }
  };
  if ($("#btnAutoBuskNext")) $("#btnAutoBuskNext").onclick = triggerAutoBuskNextNow;
  $("#autoBuskMood").onchange = (e) => { autoBusk.mood = e.target.value; autoBusk.lastStepMs = 0; };
  $("#autoBuskBeats").onchange = (e) => { autoBusk.beats = Number(e.target.value) || 16; };
  [["#chkBuskPat", "pat"], ["#chkBuskCol", "col"], ["#chkBuskOpt", "opt"], ["#chkBuskChase", "chase"]].forEach(([selId, k]) => {
    const el = $(selId);
    if (!el) return;
    el.onchange = (e) => {
      if (!state.autoBuskFilter) state.autoBuskFilter = { pat: true, col: true, opt: true, chase: true };
      state.autoBuskFilter[k] = e.target.checked;
      persist();
    };
  });

  // Sound-to-Light Multi-Band (3-Band Independen) Controls
  $("#btnMicBeat").onclick = toggleMicBeat;
  $$(".stl-band-tab").forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.stlband;
      if (["bass", "mid", "high"].includes(k)) {
        stlActiveBandTab = k;
        syncMicBeatUI();
      }
    };
  });
  const _getActiveStlBandCfg = () => {
    const stl = typeof ensureStlMultiBandState === "function" ? ensureStlMultiBandState() : state.stlMultiBand;
    const k = ["bass", "mid", "high"].includes(stlActiveBandTab) ? stlActiveBandTab : "bass";
    return stl && stl.bands ? stl.bands[k] : null;
  };
  if ($("#chkStlBandEnabled")) {
    $("#chkStlBandEnabled").onchange = (e) => {
      const bc = _getActiveStlBandCfg();
      if (bc) { bc.enabled = !!e.target.checked; saveMicConfigFromRuntime(); syncMicBeatUI(); }
    };
  }
  if ($("#stlBandCueSel")) {
    $("#stlBandCueSel").onchange = (e) => {
      const bc = _getActiveStlBandCfg();
      if (bc) { bc.cueId = e.target.value || ""; saveMicConfigFromRuntime(); syncMicBeatUI(); }
    };
  }
  $("#micAction").onchange = (e) => {
    const bc = _getActiveStlBandCfg();
    if (bc) bc.action = e.target.value;
    if (stlActiveBandTab === "bass") micBeat.action = e.target.value;
    saveMicConfigFromRuntime();
    syncMicBeatUI();
  };
  $("#micDivider").onchange = (e) => {
    const v = [1, 2, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 1;
    const bc = _getActiveStlBandCfg();
    if (bc) bc.divider = v;
    if (stlActiveBandTab === "bass") micBeat.divider = v;
    saveMicConfigFromRuntime();
    syncMicBeatUI();
  };
  $("#micSens").oninput = (e) => {
    const v = clamp(Number(e.target.value) || 65, 15, 95);
    const bc = _getActiveStlBandCfg();
    if (bc) bc.sens = v;
    if (stlActiveBandTab === "bass") micBeat.sens = v;
    saveMicConfigFromRuntime();
    syncMicBeatUI();
  };
  $("#micCool").oninput = (e) => {
    const v = clamp(Number(e.target.value) || 240, 80, 1500);
    const bc = _getActiveStlBandCfg();
    if (bc) bc.cooldownMs = v;
    if (stlActiveBandTab === "bass") micBeat.cooldownMs = v;
    saveMicConfigFromRuntime();
    syncMicBeatUI();
  };
  $("#chkMicBassIso").onchange = (e) => { micBeat.bassIso = e.target.checked; updateMicFilterRouting(); syncMicBeatUI(); saveMicConfigFromRuntime(); };
  $("#chkMicAutoGain").onchange = (e) => { micBeat.autoGain = e.target.checked; saveMicConfigFromRuntime(); };
  $("#chkMicSilentHold").onchange = (e) => { micBeat.silentHold = e.target.checked; saveMicConfigFromRuntime(); };
  $("#chkMicAutoBpm").onchange = (e) => { micBeat.autoBpm = e.target.checked; saveMicConfigFromRuntime(); };
}

function bindEventsAi() {
  // TAB AI: AUTO-DIRECTOR PRO (KUNCI FASE MANUAL, 7 CO-PILOT, PANEL TUNING, GAIN & KALIBRASI FLEKSIBEL)
  $("#btnAiDirToggle").onclick = toggleAiDirector;
  $$(".ai-dna-btn").forEach((b) => { b.onclick = () => setAiDirectorProfile(b.dataset.dna); });
  $$(".ai-phase-lock-btn").forEach((b) => { b.onclick = () => setAiManualPhase(b.dataset.phase); });
  $("#btnAiBypassMc").onclick = () => {
    state.aiDirector.bypassMc = !state.aiDirector.bypassMc;
    if (state.aiDirector.bypassMc && aiDir.active && aiDir.phase === "mc" && !aiDir.manualPhase) {
      enterAiPhase("intro", activeNowMs || performance.now(), false);
    }
    persist(); syncAiDirectorUI();
  };
  $("#btnAiLike").onclick = () => {
    if (!aiDir.active || !aiDir.currentItemKey) { showToast("Aktifkan AI Auto-Director dulu.", "warn"); return; }
    rewardOrPenalizeCurrentAiBundle(+0.70);
    aiDir.rewardedCurrent = true;
    showToast("👍 Disimpan! AI makin sering memakai pola & warna ini di zona " + getAiTempoZone().toUpperCase() + ".", "ok");
  };
  $("#btnAiDislike").onclick = () => {
    if (!aiDir.active) { showToast("Aktifkan AI Auto-Director dulu.", "warn"); return; }
    if (aiDir.phase === "standby" || aiDir.phase === "mc" || aiDir.phase === "break") {
      showToast(`Sedang di fase ${aiDir.phase.toUpperCase()} — ganti kandidat berlaku saat musik (Intro/Build/Drop).`, "info");
      return;
    }
    rewardOrPenalizeCurrentAiBundle(-0.70);
    applyAiDirectorChoice(aiDir.phase, activeNowMs || performance.now(), false, true);
    showToast("👎 Diganti langsung ke kandidat terbaik berikutnya!");
  };
  if ($("#btnAiHybridToggle")) $("#btnAiHybridToggle").onclick = toggleAiHybridMode;
  if ($("#aiHybridTrigger")) $("#aiHybridTrigger").onchange = (e) => { state.aiDirector.hybridTrigger = e.target.value; persist(); };
  if ($("#aiHybridApplyMode")) $("#aiHybridApplyMode").onchange = (e) => {
    state.aiDirector.hybridApplyProfile = (e.target.value === "profile");
    persist();
    showToast(state.aiDirector.hybridApplyProfile ? "AI Hybrid: Mood Warna + Gaya Profil aktif." : "AI Hybrid: Mood Warna Saja (profil tetap terkunci).");
  };
  if ($("#btnAiHybridNow")) $("#btnAiHybridNow").onclick = () => runAiHybridCheck("manual");
  $("#chkAiAuthMotion").onchange = (e) => { state.aiDirector.auth.motion = e.target.checked; persist(); };
  $("#chkAiAuthColor").onchange = (e) => { state.aiDirector.auth.color = e.target.checked; persist(); };
  $("#chkAiAuthDim").onchange = (e) => { state.aiDirector.auth.dim = e.target.checked; persist(); };
  $("#chkAiAuthGobo").onchange = (e) => { state.aiDirector.auth.gobo = e.target.checked; persist(); };
  if ($("#chkAiAutoFreeze")) $("#chkAiAutoFreeze").onchange = (e) => { state.aiDirector.autoFreeze = e.target.checked; persist(); };
  if ($("#chkAiAutoStandby")) $("#chkAiAutoStandby").onchange = (e) => { state.aiDirector.autoStandby = e.target.checked; persist(); };
  if ($("#chkAiAutoBpm")) $("#chkAiAutoBpm").onchange = (e) => {
    state.aiDirector.autoBpm = e.target.checked;
    if (!state.aiDirector.autoBpm) aiDir.estBpm = state.bpm || 120;
    persist();
  };
  $("#chkAiDropFlash").onchange = (e) => { state.aiDirector.autoDropFlash = e.target.checked; persist(); };
  $("#aiSensSlider").oninput = (e) => { state.aiDirector.sens = Number(e.target.value); $("#aiSensOut").textContent = state.aiDirector.sens + "%"; persist(); };

  // Panel Tuning Parameter AI + 3 Preset Cepat + Gain Full-Spectrum 2-Arah
  $$(".ai-tun-preset").forEach((b) => { b.onclick = () => applyAiTuningPreset(b.dataset.preset); });
  if ($("#btnAiTuningReset")) $("#btnAiTuningReset").onclick = resetAiTuningToDefault;
  const onGainInput = (e) => {
    applyAudioInputGainRealtime(Number(e.target.value));
    persist();
  };
  if ($("#aiAudioGain")) $("#aiAudioGain").oninput = onGainInput;
  if ($("#indMicGain")) $("#indMicGain").oninput = onGainInput;

  // 16-Band EQ Presets & Mode Geser Langsung di Grafik RTA
  $$(".eq16-preset-btn").forEach((b) => {
    b.onclick = () => applyEq16Preset(b.dataset.eqPreset);
  });
  if ($("#btnIndEqDrawMode")) {
    $("#btnIndEqDrawMode").onclick = () => {
      indEqDrawMode = !indEqDrawMode;
      $("#btnIndEqDrawMode").setAttribute("aria-pressed", String(indEqDrawMode));
      $("#btnIndEqDrawMode").textContent = indEqDrawMode ? "✓ Selesai Geser" : "✎ Geser di Grafik";
      const cv = $("#indMicEqCanvas");
      if (cv) cv.classList.toggle("is-draw-mode", indEqDrawMode);
      const ro = $("#indEqTouchReadout");
      if (ro) {
        ro.classList.toggle("hidden", !indEqDrawMode);
        if (indEqDrawMode) ro.textContent = "Sentuh & geser naik-turun di batang mana saja (-12 s/d +12 dB)";
      }
      drawIndikatorEq16(activeNowMs || performance.now());
    };
  }
  setupIndikatorEqCanvasTouch();

  const bindTunSlider = (id, key, parseFn) => {
    const el = $(id);
    if (!el) return;
    el.oninput = (e) => {
      const tun = getAiTuning();
      tun[key] = parseFn(e.target.value);
      syncAiTuningUI();
      persist();
    };
  };
  bindTunSlider("#aiTunDropBass",   "dropBassMin",    (v) => Number(safeNum(v, 0.15, 0.65, 0.36).toFixed(2)));
  bindTunSlider("#aiTunDropRatio",  "dropRatio",      (v) => Number(safeNum(v, 1.10, 1.80, 1.35).toFixed(2)));
  bindTunSlider("#aiTunCalmRel",    "calmRelease",    (v) => Number(safeNum(v, 0.60, 1.05, 0.85).toFixed(2)));
  bindTunSlider("#aiTunPhaseLock",  "phaseLockSec",   (v) => Math.round(safeNum(v, 2, 12, 7)));
  bindTunSlider("#aiTunPatLock",    "patternLockSec", (v) => Math.round(safeNum(v, 4, 16, 8)));
  bindTunSlider("#aiTunStandbySec", "standbySec",     (v) => Math.round(safeNum(v, 3, 12, 5)));
  bindTunSlider("#aiTunMcHold",     "mcHoldSec",      (v) => Number(safeNum(v, 1.5, 6.0, 3.5).toFixed(1)));
  bindTunSlider("#aiTunSpeedScale", "speedScale",     (v) => Number(safeNum(v, 0.5, 1.8, 1.0).toFixed(2)));
  bindTunSlider("#aiTunSizeScale",  "sizeScale",      (v) => Number(safeNum(v, 0.5, 1.5, 1.0).toFixed(2)));
  bindTunSlider("#aiTunCrossfade",  "crossfadeMs",    (v) => Math.round(safeNum(v, 0, 1200, 500)));

  if ($("#chkAiSlowBallad")) $("#chkAiSlowBallad").onchange = (e) => { getAiTuning().slowBalladOverride = e.target.checked; persist(); };
  if ($("#chkAiFatigueRest")) $("#chkAiFatigueRest").onchange = (e) => { getAiTuning().fatigueAutoRest = e.target.checked; persist(); };

  $("#aiAudioDeviceSel").onchange = (e) => {
    state.aiDirector.deviceId = e.target.value;
    persist();
    if (aiDir.active) { stopAiDirector(); toggleAiDirector(); }
  };
  $("#btnAiRefreshDev").onclick = () => { refreshAiAudioDevices(); showToast("Daftar perangkat audio diperbarui."); };
  $("#btnAiCalibrate").onclick = toggleAiCalibration;
  $("#btnAiResetRl").onclick = () => {
    if (guardLiveLocked("Reset Memori AI")) return;
    state.aiDirector.rlScores = {};
    persist(true);
    updateAiRlStatsUI();
    showToast("Memori belajar AI direset ke awal.", "ok");
  };

  // Universal AI Hub & AI Cue Generator Events (Gemini + OpenRouter.ai + Termux + Offline)
  $("#aiGenEngine").onchange = (e) => {
    if (guardLiveLocked("Ubah Mesin AI")) { syncAiGenUI(); return; }
    state.aiGen.engine = e.target.value;
    aiModelSearchQuery = "";
    if ($("#aiModelSearchInp")) $("#aiModelSearchInp").value = "";
    persist(); syncAiGenUI();
  };
  $("#aiGeminiKey").oninput = (e) => {
    if (liveLocked) return;
    try { localStorage.setItem(GEMINI_KEY_STORAGE, e.target.value.trim()); } catch (err) {}
  };
  $("#aiGeminiKey").onchange = (e) => {
    if (guardLiveLocked("Ubah API Key Gemini")) return;
    const k = e.target.value.trim();
    try { localStorage.setItem(GEMINI_KEY_STORAGE, k); } catch (err) {}
    geminiLastWorkingModel = "";
    showToast("API Key Gemini disimpan lokal di HP.", "ok");
    if (k.length > 20) fetchAvailableGeminiModels(k, false);
  };
  if ($("#aiOpenRouterKey")) {
    $("#aiOpenRouterKey").oninput = (e) => {
      if (liveLocked) return;
      try { localStorage.setItem(OPENROUTER_KEY_STORAGE, e.target.value.trim()); } catch (err) {}
    };
    $("#aiOpenRouterKey").onchange = (e) => {
      if (guardLiveLocked("Ubah API Key OpenRouter")) return;
      const k = e.target.value.trim();
      try { localStorage.setItem(OPENROUTER_KEY_STORAGE, k); } catch (err) {}
      openrouterLastWorkingModel = "";
      showToast("API Key OpenRouter.ai disimpan lokal di HP.", "ok");
      if (k.length > 15 && !openrouterDiscoveredModels.length) fetchAvailableOpenRouterModels(false);
    };
  }
  if ($("#btnAiCheckModels")) $("#btnAiCheckModels").onclick = () => scanModelsForActiveProvider(true);
  if ($("#btnAiTestModel")) $("#btnAiTestModel").onclick = testActiveAiModelConnection;
  if ($("#aiModelSearchInp")) {
    $("#aiModelSearchInp").oninput = (e) => {
      aiModelSearchQuery = e.target.value || "";
      populateUniversalModelSelect();
    };
  }
  $$(".ai-mfilter-btn").forEach((b) => {
    b.onclick = () => {
      state.aiGen.modelFilter = b.dataset.mfilter || "all";
      persist();
      syncAiGenUI();
    };
  });
  if ($("#aiModelSelect")) {
    $("#aiModelSelect").onchange = (e) => {
      const val = e.target.value || "auto";
      if (state.aiGen.engine === "openrouter") state.aiGen.openrouterModel = val;
      else state.aiGen.geminiModel = val;
      persist();
      const caps = getActiveAiCapabilities();
      if ($("#aiHubQuickStatus")) {
        const capTxt = [caps.vision ? "👁 Vision" : "Teks", caps.audio ? "🎙 Audio" : ""].filter(Boolean).join(" · ");
        $("#aiHubQuickStatus").textContent = `Model dipilih: ${caps.modelId} (${capTxt})`;
      }
      if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
    };
  }
  if ($("#aiTimeoutSec")) {
    $("#aiTimeoutSec").onchange = (e) => {
      const s = Number(e.target.value);
      state.aiGen.timeoutSec = [15, 30, 45, 60].includes(s) ? s : 30;
      persist();
      showToast(`Batas timeout AI diset ke ${state.aiGen.timeoutSec} detik.`, "ok");
      if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
    };
  }
  $("#aiTermuxUrl").onchange = (e) => { state.aiGen.termuxUrl = e.target.value.trim() || "http://127.0.0.1:8080/v1/chat/completions"; persist(); };
  $("#aiTermuxModel").onchange = (e) => { state.aiGen.termuxModel = e.target.value.trim() || "local-model"; persist(); };

  // Tab Indikator: Status & Diagnostik AI Controls
  if ($("#btnIndAiTest")) $("#btnIndAiTest").onclick = testActiveAiModelConnection;
  if ($("#btnIndAiScan")) $("#btnIndAiScan").onclick = () => scanModelsForActiveProvider(true);
  if ($("#btnIndAiReset")) $("#btnIndAiReset").onclick = resetAiTelemetryStats;
  $$(".ai-prompt-chip").forEach((ch) => {
    ch.onclick = () => {
      if ($("#aiPromptInput")) $("#aiPromptInput").value = ch.dataset.prompt || "";
    };
  });
  $("#btnAiGenRun").onclick = runAiCueGenerator;
}
