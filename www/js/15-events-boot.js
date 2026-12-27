"use strict";
/* ============================================================================
   Zaskia3D — 15-events-boot.js: Event Listeners (bindEvents), 60FPS Animation Loop & Safe Startup (window.onload)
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

function bindEvents() {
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
    { key: "amber", dot: "#ffb347", name: "Amber Klasik" },
    { key: "cyan",  dot: "#38bdf8", name: "Cyan Studio"  },
    { key: "night", dot: "#ef4444", name: "Merah Malam (Low-Glare)" }
  ];
  const applyAccent = (accKey, toastIt = false) => {
    const hit = ACCENTS.find((a) => a.key === accKey) || ACCENTS[0];
    document.documentElement.setAttribute("data-accent", hit.key);
    const dot = $("#accentDot");
    if (dot) dot.style.backgroundColor = hit.dot;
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

  // Header Manual Live Lock (1 click to LOCK, hold 1.5s to UNLOCK!)
  const lockBtn = $("#btnLiveLock");
  const lockFill = $("#liveLockFill");
  let lockHoldTimer = null, lockHoldRaf = null, lockT0 = 0;
  const cancelLockHold = () => {
    clearTimeout(lockHoldTimer); lockHoldTimer = null;
    if (lockHoldRaf) cancelAnimationFrame(lockHoldRaf); lockHoldRaf = null;
    if (lockFill) lockFill.style.width = "0%";
  };
  lockBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!liveLocked) {
      setLiveLocked(true);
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
      cancelLockHold();
      setLiveLocked(false);
    }, 1500);
    lockHoldRaf = requestAnimationFrame(animFill);
  });
  lockBtn.addEventListener("pointerup", cancelLockHold);
  lockBtn.addEventListener("pointercancel", cancelLockHold);
  lockBtn.addEventListener("pointerleave", cancelLockHold);

  // Pause 3D Render (Battery Saver during Live)
  $("#btnPause3D").onclick = () => {
    pause3D = !pause3D;
    syncMasterBarUI();
    setTimeout(fitCanvas, 120);
    showToast(pause3D ? "3D Previs dijeda (HP lebih adem · Art-Net tetap jalan penuh)." : "3D Previs aktif kembali.");
  };

  // Mobile Master Bar Collapsible & Stage Height
  $("#btnMasterDrawer").onclick = () => {
    const hidden = $("#masterBarWrap").classList.toggle("hidden");
    $("#btnMasterDrawer").setAttribute("aria-pressed", String(!hidden));
    setTimeout(fitCanvas, 50);
  };
  const sizes = ["sz-md", "sz-lg", "sz-sm"];
  let sizeIdx = 0;
  $("#stageSizeBtn").onclick = () => {
    if (pause3D) { pause3D = false; syncMasterBarUI(); }
    const wrap = $("#stageWrap");
    wrap.classList.remove(sizes[sizeIdx]);
    sizeIdx = (sizeIdx + 1) % sizes.length;
    wrap.classList.add(sizes[sizeIdx]);
    setTimeout(fitCanvas, 200);
  };

  // Tab Navigation
  $$(".tab-btn").forEach((btn) => { btn.onclick = () => switchTab(btn.dataset.tab); });

  // Master Bar Controls
  bindFastLiveTap($("#btnBlackout"), () => { blackout = !blackout; syncMasterBarUI(); }, { mode: "down" });
  $("#masterDim").oninput = (e) => { masterDim = Number(e.target.value); $("#masterDimOut").textContent = masterDim + "%"; };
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
        syncMasterBarUI(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); persist();
      }
    }
  };
  $("#bpmInput").onchange = (e) => { state.bpm = Math.round(safeNum(e.target.value, 40, 240, 120)); syncMasterBarUI(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); persist(); };
  $("#btnBpmSync").onclick = () => { state.bpmSync = !state.bpmSync; syncMasterBarUI(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); persist(); };
  $$(".spd-mul-btn").forEach((b) => {
    b.onclick = () => {
      if (typeof setMasterSpeedMul === "function") setMasterSpeedMul(Number(b.dataset.mul) || 1);
      else { fxSpeedMul = Number(b.dataset.mul) || 1; syncSpeedMulUI(); }
    };
  });
  $("#btnFreeze").onclick = () => {
    fxFrozen = !fxFrozen;
    const nowS = activeNowSec || (performance.now() * 0.001);
    fxClockLastSec = nowS;
    fxFrozenAtSec = nowS;
    syncMasterBarUI();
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

  // Camera & Aim
  $$(".cam-preset").forEach((btn) => { btn.onclick = () => setCameraPreset(btn.dataset.cam); });
  $("#btnAimMode").onclick = () => {
    aimMode = !aimMode; syncMasterBarUI();
    if (aimMode) showToast(`Mode Bidik aktif (Y=${Number(state.tapAimY ?? 0).toFixed(1)}m) — ketuk panggung 3D.`);
  };
  $("#aimHeightPreset").onchange = (e) => { state.tapAimY = safeNum(e.target.value, 0, 4, 0); syncMasterBarUI(); persist(); };

  // Momentary Flash / Bump Buttons (FIXED: 140ms minimum hold + touch-safe + Pin Picker safe!)
  $$(".flash-btn").forEach((btn) => { bindFlashButtonEvents(btn, btn.dataset.flash); });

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
  $$(".live-sweep-chip").forEach((b) => {
    b.onclick = () => {
      const v = Number(b.dataset.sweep) || 0;
      const cur = (state.matricks && Number(state.matricks.delaySweepSec)) || 0;
      setLiveDelaySweepSec((v > 0 && Math.abs(cur - v) < 0.02) ? 0 : v, false);
    };
  });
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
          (v) => setGroupSubDim(tKey, v),
          null
        );
      }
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
    const bSpdR = $("#btnMasterSpeedReset_" + scope);
    if (bSpdR) bSpdR.onclick = () => setMasterSpeedMul(1);
    const bCrR = $("#btnMasterCrossReset_" + scope);
    if (bCrR) bCrR.onclick = () => setMasterCrossPct(null);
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
      captureBuskFadeFrom(affected && affected.length ? affected : null);
      liveOverride.color = null;
      syncLiveOverrideUI();
    };
  }
  $$(".contrast-pair").forEach((b) => { b.onclick = () => applyContrastPair(b.dataset.pair); });
  $$(".beam-split").forEach((b) => { b.onclick = () => applyBeamColorSplit(b.dataset.split); });

  // Optik Non-Destruktif
  if ($("#btnLiveClearOpt")) $("#btnLiveClearOpt").onclick = clearLiveOpticsOverride;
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

  // Kartu 3: Flip 2-in-1 (Auto-Busk Pro / Live Mic Beat Pro)
  $$(".live-auto-tab").forEach((b) => {
    b.onclick = () => {
      liveAutoTab = b.dataset.latab || "busk";
      syncLiveDeckProUI();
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

  // Live Mic Beat Pro Controls
  $("#btnMicBeat").onclick = toggleMicBeat;
  $("#micAction").onchange = (e) => { micBeat.action = e.target.value; syncMicBeatUI(); saveMicConfigFromRuntime(); };
  $("#micDivider").onchange = (e) => { micBeat.divider = [1, 2, 4].includes(Number(e.target.value)) ? Number(e.target.value) : 1; syncMicBeatUI(); saveMicConfigFromRuntime(); };
  $("#micSens").oninput = (e) => { micBeat.sens = Number(e.target.value); syncMicBeatUI(); saveMicConfigFromRuntime(); };
  $("#micCool").oninput = (e) => { micBeat.cooldownMs = Number(e.target.value); syncMicBeatUI(); saveMicConfigFromRuntime(); };
  $("#chkMicBassIso").onchange = (e) => { micBeat.bassIso = e.target.checked; updateMicFilterRouting(); syncMicBeatUI(); saveMicConfigFromRuntime(); };
  $("#chkMicAutoGain").onchange = (e) => { micBeat.autoGain = e.target.checked; saveMicConfigFromRuntime(); };
  $("#chkMicSilentHold").onchange = (e) => { micBeat.silentHold = e.target.checked; saveMicConfigFromRuntime(); };
  $("#chkMicAutoBpm").onchange = (e) => { micBeat.autoBpm = e.target.checked; saveMicConfigFromRuntime(); };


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

  // Safe Hold 3s Lamp ON / Lamp OFF / Motor Reset
  $$(".safe-beam-cmd").forEach((btn) => {
    bindHoldAction(btn, 3000, () => triggerSafeBeamCmd(btn.dataset.cmd), btn.querySelector(".hold-fill"));
  });

  // TAB 2: TAB FADER PRO (PROGRAMMER BAR · DECK 3-IN-1 · 3 MODE FADER · FAN/REL · POPOVER · COPY)
  if ($("#btnSelPrev")) $("#btnSelPrev").onclick = () => stepFixtureSelection(-1);
  if ($("#btnSelNext")) $("#btnSelNext").onclick = () => stepFixtureSelection(1);
  if ($("#btnFaderHighlight")) $("#btnFaderHighlight").onclick = () => toggleFaderHighlight();
  if ($("#btnFaderBlind")) $("#btnFaderBlind").onclick = () => toggleFaderBlind();
  if ($("#btnBlindModeToggle")) $("#btnBlindModeToggle").onclick = () => setFaderBlindMode(faderBlindMode === "freeze" ? "live" : "freeze");
  if ($("#btnBlindFadeCycle")) $("#btnBlindFadeCycle").onclick = () => cycleFaderBlindFade();
  if ($("#btnBlindViewToggle")) $("#btnBlindViewToggle").onclick = () => setFaderBlindView(faderBlindView === "live" ? "blind" : "live");
  if ($("#btnBlindGrabLive")) $("#btnBlindGrabLive").onclick = () => grabLiveToBlind();
  if ($("#btnBlindClearSel")) $("#btnBlindClearSel").onclick = () => clearBlindSelectedFixtures();
  if ($("#btnBlindRevert")) $("#btnBlindRevert").onclick = () => revertFaderBlind();
  if ($("#btnBlindCommit")) $("#btnBlindCommit").onclick = () => commitFaderBlind();
  if ($("#btnCopyAttrOpen")) $("#btnCopyAttrOpen").onclick = openCopyAttrModal;
  if ($("#btnCopyAttrClose")) $("#btnCopyAttrClose").onclick = closeCopyAttrModal;
  if ($("#copyAttrModal")) $("#copyAttrModal").onclick = (e) => { if (e.target === $("#copyAttrModal")) closeCopyAttrModal(); };
  if ($("#btnCopyAttrRun")) $("#btnCopyAttrRun").onclick = executeCopyAttributes;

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
    if (!sel.size) return;
    pushUndo();
    stopPlayback(false);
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
    syncSelectionUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); renderSplitColorSelects(); persist(true);
    showToast(`★ Grup "${nm.trim()}" disimpan (bisa di-Pin ke Tab Custom & dipakai di Chase/Split)!`, "ok");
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
      const beams = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === "beam");
      if (!beams.length) { showToast("Pilih minimal 1 lampu Beam untuk Flip Head 180°.", "warn"); return; }
      pushUndo();
      stopPlayback(false);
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
      faderFanMode = b.dataset.fan || "off";
      syncFaderProUI();
      if (faderFanMode !== "off" && sel.size < 2) {
        showToast("Pilih ≥ 2 lampu agar efek Fan / Align terasa saat menggeser fader.", "info");
      }
    };
  });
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

  // TAB 3: POLA 3-TIPE PRO (60 BEAM · 20 PAR LED · 20 STROBE) & CHASE PRO
  const getActiveFxCfg = () => (fxActiveTab === "par" ? state.ppPar : (fxActiveTab === "strobe" ? state.ppStrobe : state.pp));

  if ($("#fxSizeMaster")) {
    $("#fxSizeMaster").oninput = (e) => {
      if (!state.fxMaster) state.fxMaster = { sizeMul: 100, softSec: 0 };
      state.fxMaster.sizeMul = clamp(Math.round(Number(e.target.value)), 0, 100);
      syncPatternUI(); persist();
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
    if (state.bpmSync) cfg.beats = clamp(Math.round(v), 1, 16);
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
    if (state.bpmSync) state.chase.beats = clamp(v, 0.5, 8);
    else state.chase.period = clamp(v, 0.2, 8);
    syncChaseUI(); persist();
  };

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
    pushUndo();
    if (typeof clearEditStepPreview === "function") clearEditStepPreview();
    if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
    const idx = state.cueBanks.findIndex((b) => b.id === state.activeCueBankId);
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

    pushUndo();
    const newBtn = {
      id: "cb_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      name,
      color: $("#cbColor").value || "amber",
      target,
      pressMode,
      priority,
      offOnOverwrite,
      stomp,
      recipeCol,
      loop: $("#cbLoop").checked,
      trigger: $("#cbTrigger").value || "timer",
      beats: Number($("#cbBeats").value) || 2,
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

  $("#autoShowFileInp").onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; loadAudioFile(f); };
  $("#btnAnalyzeMusic").onclick = () => { if (guardLiveLocked("Analisa Auto-Show")) return; analyzeLoadedAudioFile(); };
  const startMusicAutoShow = () => {
    if (!audioEl || !audioEl.src) { showToast("Pilih file MP3/WAV dulu.", "warn"); return; }
    if (!state.autoShow.segments.length) { showToast("Belum ada segmen show. Tekan Analisa dulu.", "warn"); return; }
    if (typeof aiDir !== "undefined" && aiDir.active && typeof stopAiDirector === "function") stopAiDirector(true);
    stopPlayback(false, false);
    if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(false);
    audioEl.currentTime = 0;
    if (appPlayerAudioBridge.ctx && appPlayerAudioBridge.ctx.state === "suspended") { try { appPlayerAudioBridge.ctx.resume(); } catch (e) {} }
    audioEl.play().catch(() => showToast("Gagal memutar lagu.", "bad"));
    autoShowPlaying = true;
    autoShowActiveSegIdx = -1;
    $("#btnAudioPlay").textContent = "⏸ Jeda";
    $("#btnAudioPlay").setAttribute("aria-pressed", "true");
    showToast("▶ Memutar lagu sinkron Timeline Auto-Show!", "ok");
  };
  $("#btnPlayAutoShow").onclick = startMusicAutoShow;
  $("#btnAudioSyncShow").onclick = startMusicAutoShow;
  $("#btnAddSegment").onclick = () => {
    if (guardLiveLocked("Tambah Segmen Auto-Show")) return;
    const segs = state.autoShow.segments;
    const lastT = segs.length ? segs[segs.length - 1].tSec + 10 : 0;
    segs.push({ tSec: lastT, label: "Segmen " + (segs.length + 1), pat: "ballyhoo", col: 0, chase: false, strobe: false, speed: 1 });
    renderAutoShowTimeline();
    $("#btnPlayAutoShow").disabled = !(audioEl && audioEl.src);
    $("#btnAudioSyncShow").disabled = !(audioEl && audioEl.src);
    persist();
  };

  // TAB 5: TEST MANUAL RAW 16CH EVENTS
  $("#btnTestRawToggle").onclick = () => {
    if (guardLiveLocked("Test Raw")) return;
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

  const onPtLimChange = () => {
    if (guardLiveLocked("Pan/Tilt Limiter")) { syncFadersAndRig(); return; }
    pushUndo();
    const rawLim = {
      enabled: $("#chkPtLimit").checked,
      panMin: Math.round(safeNum($("#limPanMin").value, 0, 245, 20)),
      panMax: Math.round(safeNum($("#limPanMax").value, 10, 255, 235)),
      tiltMin: Math.round(safeNum($("#limTiltMin").value, 0, 245, 25)),
      tiltMax: Math.round(safeNum($("#limTiltMax").value, 10, 255, 220))
    };
    state.ptLimit = typeof sanitizePtLimitObj === "function" ? sanitizePtLimitObj(rawLim) : rawLim;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    syncFadersAndRig();
    drawPtLimiterCanvas();
    markDmxDirty();
    sendFailsafeConfigToEsp32();
    persist();
  };
  $("#chkPtLimit").onchange = onPtLimChange;
  $("#limPanMin").onchange = onPtLimChange;
  $("#limPanMax").onchange = onPtLimChange;
  $("#limTiltMin").onchange = onPtLimChange;
  $("#limTiltMax").onchange = onPtLimChange;

  $$(".ptlim-preset").forEach((b) => {
    b.onclick = () => {
      if (guardLiveLocked("Pan/Tilt Limiter")) { syncFadersAndRig(); return; }
      const k = b.dataset.plim;
      pushUndo();
      const actFx = state.fx[getActiveIdx()];
      const beamsAll = state.fx.filter((x) => x && x.type === "beam");
      const standingCnt = beamsAll.filter((x) => x.mount === "standing").length;
      const isStandingRig = (actFx && actFx.type === "beam") ? (actFx.mount === "standing") : (standingCnt > beamsAll.length / 2);
      if (k === "full")       Object.assign(state.ptLimit, { enabled: true,  panMin: 20,  panMax: 235, tiltMin: 25, tiltMax: 220 });
      else if (k === "front") Object.assign(state.ptLimit, isStandingRig ? { enabled: true, panMin: 55, panMax: 200, tiltMin: 45, tiltMax: 125 } : { enabled: true, panMin: 55, panMax: 200, tiltMin: 55, tiltMax: 125 });
      else if (k === "sky")   Object.assign(state.ptLimit, isStandingRig ? { enabled: true, panMin: 30, panMax: 225, tiltMin: 65, tiltMax: 190 } : { enabled: true, panMin: 30, panMax: 225, tiltMin: 10, tiltMax: 115 });
      else                    Object.assign(state.ptLimit, { enabled: false, panMin: 0,   panMax: 255, tiltMin: 0,  tiltMax: 255 });
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncMasterBarUI(); syncFadersAndRig(); drawPtLimiterCanvas(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
    };
  });
  if ($("#btnPtLimCapMin")) {
    $("#btnPtLimCapMin").onclick = () => {
      if (guardLiveLocked("Pan/Tilt Limiter")) { syncFadersAndRig(); return; }
      const f = state.fx[getActiveIdx()];
      if (!f || f.type !== "beam") { showToast("Pilih 1 lampu Beam dulu.", "warn"); return; }
      pushUndo();
      state.ptLimit.enabled = true;
      state.ptLimit.panMin = clamp(Math.round(f.pan), 0, 245);
      if (state.ptLimit.panMax < state.ptLimit.panMin + 10) state.ptLimit.panMax = clamp(state.ptLimit.panMin + 10, 10, 255);
      state.ptLimit.tiltMin = clamp(Math.round(f.tilt), 0, 245);
      if (state.ptLimit.tiltMax < state.ptLimit.tiltMin + 10) state.ptLimit.tiltMax = clamp(state.ptLimit.tiltMin + 10, 10, 255);
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncMasterBarUI(); syncFadersAndRig(); drawPtLimiterCanvas(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
      showToast(`📍 Batas Min diset dari L${getActiveIdx() + 1} (Pan ${state.ptLimit.panMin} · Tilt ${state.ptLimit.tiltMin}).`, "ok");
    };
  }
  if ($("#btnPtLimCapMax")) {
    $("#btnPtLimCapMax").onclick = () => {
      if (guardLiveLocked("Pan/Tilt Limiter")) { syncFadersAndRig(); return; }
      const f = state.fx[getActiveIdx()];
      if (!f || f.type !== "beam") { showToast("Pilih 1 lampu Beam dulu.", "warn"); return; }
      pushUndo();
      state.ptLimit.enabled = true;
      state.ptLimit.panMax = clamp(Math.round(f.pan), 10, 255);
      if (state.ptLimit.panMin > state.ptLimit.panMax - 10) state.ptLimit.panMin = clamp(state.ptLimit.panMax - 10, 0, 245);
      state.ptLimit.tiltMax = clamp(Math.round(f.tilt), 10, 255);
      if (state.ptLimit.tiltMin > state.ptLimit.tiltMax - 10) state.ptLimit.tiltMin = clamp(state.ptLimit.tiltMax - 10, 0, 245);
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncMasterBarUI(); syncFadersAndRig(); drawPtLimiterCanvas(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
      showToast(`📍 Batas Max diset dari L${getActiveIdx() + 1} (Pan ${state.ptLimit.panMax} · Tilt ${state.ptLimit.tiltMax}).`, "ok");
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
    syncPatternUI();
    renderedFaderMode = ""; rebuild3D(); renderColorSwatches(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist();
  };
  if ($("#fxProfileSelect")) {
    $("#fxProfileSelect").onchange = (e) => {
      const autoConv = $("#chkAutoConvertCue") ? $("#chkAutoConvertCue").checked : true;
      assignProfileToSelectedFixtures(e.target.value, autoConv, [getActiveIdx()]);
    };
  }
  $("#fxBeamAngle").onchange = (e) => {
    if (guardLiveLocked("Ubah Sudut Lensa")) { syncFadersAndRig(); return; }
    const actFx = state.fx[getActiveIdx()];
    if (!actFx) return;
    const val = safeNum(e.target.value, 1, 120, TYPE_META[actFx.type].defaultAngle);
    actFx.beamAngle = val;
    e.target.value = String(val); syncFadersAndRig(); persist();
  };
  $("#posAddr").onchange = (e) => {
    if (guardLiveLocked("Ubah Alamat DMX")) { syncFadersAndRig(); return; }
    const f = state.fx[getActiveIdx()];
    f.addr = Math.round(safeNum(e.target.value, 1, state.maxCh, f.addr));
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
      () => { if (guardLiveLocked("Ubah Posisi Rig")) return; pushUndo(); },
      (vNorm) => {
        if (liveLocked) return;
        const mn = Number(tr.dataset.min ?? defMn);
        const mx = Number(tr.dataset.max ?? defMx);
        const realVal = Number((mn + (vNorm / 1000) * (mx - mn)).toFixed(1));
        state.fx[getActiveIdx()][key] = clamp(realVal, mn, mx);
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
    pushUndo();
    const nextMount = e.target.value === "standing" ? "standing" : "hanging";
    const deckY = Number((clamp(Number((state.stage && state.stage.deckH) || 0), 0, 1.5) + 0.3).toFixed(1));
    const trussY = Math.max(0.5, Number(((state.stage && state.stage.trussH ? state.stage.trussH : 5.5) - 0.15).toFixed(1)));
    getCalTargets(false).forEach((i) => {
      const f = state.fx[i];
      f.mount = nextMount;
      if (f.mount === "standing" && f.y > 2.5) f.y = deckY;
      if (f.mount === "hanging" && f.y < 1.5) f.y = trussY;
    });
    finishCalEdit();
  };
  $("#fxBaseYaw").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    pushUndo();
    const yv = [0, 90, 180, 270].includes(Number(e.target.value)) ? Number(e.target.value) : 0;
    getCalTargets(false).forEach((i) => { state.fx[i].baseYaw = yv; });
    finishCalEdit();
  };
  $("#btnInvPan").onclick = () => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    pushUndo();
    const refIdx = (state.fx[getActiveIdx()] && state.fx[getActiveIdx()].type === "beam") ? getActiveIdx() : targets[0];
    const nextVal = !state.fx[refIdx].invertPan;
    targets.forEach((i) => { state.fx[i].invertPan = nextVal; });
    finishCalEdit();
  };
  $("#btnInvTilt").onclick = () => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    pushUndo();
    const refIdx = (state.fx[getActiveIdx()] && state.fx[getActiveIdx()].type === "beam") ? getActiveIdx() : targets[0];
    const nextVal = !state.fx[refIdx].invertTilt;
    targets.forEach((i) => { state.fx[i].invertTilt = nextVal; });
    finishCalEdit();
  };
  $("#fxPanRange").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    pushUndo();
    const rv = safeNum(e.target.value, 180, 630, 540);
    targets.forEach((i) => { state.fx[i].panRange = rv; });
    finishCalEdit();
  };
  $("#fxTiltRange").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    pushUndo();
    const rv = safeNum(e.target.value, 90, 270, 270);
    targets.forEach((i) => { state.fx[i].tiltRange = rv; });
    finishCalEdit();
  };
  $("#fxPanTrim").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    pushUndo();
    const tv = safeNum(e.target.value, -45, 45, 0);
    targets.forEach((i) => { state.fx[i].panTrim = tv; });
    finishCalEdit();
  };
  $("#fxTiltTrim").onchange = (e) => {
    if (guardLiveLocked("Kalibrasi Rig")) { syncFadersAndRig(); return; }
    const targets = getCalTargets(true);
    if (!targets.length) return;
    pushUndo();
    const tv = safeNum(e.target.value, -45, 45, 0);
    targets.forEach((i) => { state.fx[i].tiltTrim = tv; });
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

  // TAB 7: DMX PRO FINAL BUILD (FLIP CARDS · 2048CH · PATCH MAP · PARK · DIP · MERGE PRESET)
  $$(".dmx-net-tab").forEach((b) => {
    b.onclick = () => { dmxNetTab = b.dataset.dntab || "artnet"; syncDmxProUI(); };
  });
  $$(".dmx-patch-tab").forEach((b) => {
    b.onclick = () => { dmxPatchTab = b.dataset.dptab || "map"; syncDmxProUI(); };
  });
  $$(".dmx-prof-tab").forEach((b) => {
    b.onclick = () => {
      dmxProfTab = b.dataset.dproftab || "editor";
      syncDmxProUI();
      if (dmxProfTab === "io") refreshZaskiaFolderList("Preset", "#presetFolderList");
    };
  });

  // Batas Konsol: 256 / 512 / 1024 / 2048 Ch
  $$(".univ-btn").forEach((btn) => {
    btn.onclick = () => {
      if (guardLiveLocked("Ubah Batas DMX")) return;
      const ch = Number(btn.dataset.ch);
      state.maxCh = [256, 512, 1024, 2048].includes(ch) ? ch : 256;
      syncMasterBarUI(); syncFadersAndRig(); markDmxDirty(); syncDmxProUI(); persist();
      showToast(`Batas DMX diset ke ${state.maxCh} Ch (${Math.ceil(state.maxCh / 512)} Universe).`);
    };
  });

  // Auto-Patch 4 Mode
  if ($("#btnAutoPatch16"))    $("#btnAutoPatch16").onclick = () => autoPatchDmx("block16");
  if ($("#btnAutoPatch32"))    $("#btnAutoPatch32").onclick = () => autoPatchDmx("block32");
  if ($("#btnAutoPatchGroup")) $("#btnAutoPatchGroup").onclick = () => autoPatchDmx("bygroup");
  if ($("#btnAutoPatchTight")) $("#btnAutoPatchTight").onclick = () => autoPatchDmx("tight");

  // Patch Map Quick Inspector (Ubah Alamat & Kedip Cek Unit 2 dtk)
  if ($("#btnDmxPiApply")) {
    $("#btnDmxPiApply").onclick = () => {
      if (guardLiveLocked("Ubah Alamat DMX")) return;
      const f = state.fx[dmxPatchSelectedFx];
      const inp = $("#dmxPiAddrInp");
      if (!f || !inp) return;
      pushUndo();
      f.addr = Math.round(safeNum(inp.value, 1, state.maxCh, f.addr));
      syncFadersAndRig();
      if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
      renderTestRawUI(); renderDMX(true); if (dmxPatchTab === "tbl") renderDipSwitchCalculator(); persist(true);
      showToast(`Alamat L${dmxPatchSelectedFx + 1} diubah ke ${formatDmxChShort(f.addr)}.`, "ok");
    };
  }
  if ($("#btnDmxPiIdentify")) {
    $("#btnDmxPiIdentify").onclick = () => triggerDmxUnitIdentify(dmxPatchSelectedFx);
  }

  // Smart Monitor & DMX Channel Park Modal
  if ($("#dmxMonRange")) $("#dmxMonRange").onchange = () => { if ($("#dmxLiveMonGrid")) $("#dmxLiveMonGrid").dataset.sig = ""; renderLiveDmxMonitor(); };
  if ($("#dmxMonUnivSel")) $("#dmxMonUnivSel").onchange = (e) => { dmxMonUniv = clamp(Number(e.target.value) || 0, 0, 3); if ($("#dmxLiveMonGrid")) $("#dmxLiveMonGrid").dataset.sig = ""; renderLiveDmxMonitor(); };
  if ($("#chkDmxMonLabels")) $("#chkDmxMonLabels").onchange = (e) => { dmxMonShowLabels = e.target.checked; if ($("#dmxLiveMonGrid")) $("#dmxLiveMonGrid").dataset.sig = ""; renderLiveDmxMonitor(); };
  if ($("#btnDmxUnparkAll")) $("#btnDmxUnparkAll").onclick = () => clearAllDmxParks(true);

  if ($("#btnDmxParkClose")) $("#btnDmxParkClose").onclick = closeDmxParkModal;
  if ($("#dmxParkModal")) $("#dmxParkModal").onclick = (e) => { if (e.target === $("#dmxParkModal")) closeDmxParkModal(); };
  if ($("#dmxParkSlider")) {
    $("#dmxParkSlider").oninput = (e) => {
      if ($("#dmxParkNum")) $("#dmxParkNum").value = e.target.value;
    };
  }
  if ($("#dmxParkNum")) {
    $("#dmxParkNum").oninput = (e) => {
      const v = clamp(Math.round(Number(e.target.value) || 0), 0, 255);
      const sl = $("#dmxParkSlider");
      if (sl) {
        sl.value = String(v);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(sl);
      }
    };
  }
  $$(".dpark-preset").forEach((b) => {
    b.onclick = () => {
      const v = Number(b.dataset.val);
      const sl = $("#dmxParkSlider");
      if (sl) {
        sl.value = String(v);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(sl);
      }
      if ($("#dmxParkNum")) $("#dmxParkNum").value = String(v);
    };
  });
  if ($("#btnDmxParkSave")) {
    $("#btnDmxParkSave").onclick = () => {
      const v = Number(($("#dmxParkNum") && $("#dmxParkNum").value) || 0);
      applyDmxPark(dmxParkEditCh, v);
      closeDmxParkModal();
    };
  }
  if ($("#btnDmxParkRelease")) {
    $("#btnDmxParkRelease").onclick = () => {
      releaseDmxPark(dmxParkEditCh);
      closeDmxParkModal();
    };
  }

  // Kalkulator DIP Switch 9-Pin
  if ($("#dipFxSelect")) {
    $("#dipFxSelect").onchange = (e) => {
      if (e.target.value === "manual") return;
      const f = state.fx[Number(e.target.value)];
      if (f) {
        if ($("#dipAddrInp")) $("#dipAddrInp").value = String(f.addr);
        renderDipSwitchCalculator();
      }
    };
  }
  if ($("#dipAddrInp")) {
    $("#dipAddrInp").oninput = (e) => renderDipSwitchCalculator(Number(e.target.value));
  }

  // Tabel DMX & Editor Profil
  if ($("#dmxSource")) $("#dmxSource").onchange = () => renderDMX(true);
  $$(".prof-tab").forEach((btn) => {
    btn.onclick = () => {
      activeProfTab = btn.dataset.ptype;
      const firstOfType = state.profileBank.find((p) => p.type === activeProfTab);
      if (firstOfType) activeProfEditId = firstOfType.id;
      renderProfileEditor();
    };
  });
  if ($("#btnCopyDmx")) $("#btnCopyDmx").onclick = () => { renderDMX(true, true); const ok = copyToClipboard(dmxTxtCache); showToast(ok ? "Tabel DMX tersalin!" : "Gagal menyalin.", ok ? "ok" : "bad"); };

  // Ekspor Per-Tipe & Impor Merge Anti-Timpa Multi-File
  if ($("#btnExportPreset")) {
    $("#btnExportPreset").onclick = () => {
      const scope = ($("#presetExportScope") && $("#presetExportScope").value) || "active";
      exportPresetsByScope(scope);
    };
  }
  if ($("#btnBrowsePresetFolder")) {
    $("#btnBrowsePresetFolder").onclick = () => refreshZaskiaFolderList("Preset", "#presetFolderList");
  }
  if ($("#impPresetFile")) {
    $("#impPresetFile").onchange = async (e) => {
      const files = Array.from((e.target && e.target.files) || []);
      e.target.value = "";
      if (!files.length) return;
      const flt = ($("#presetImportFilter") && $("#presetImportFilter").value) || "auto";
      try {
        const entries = await Promise.all(files.map((f) => new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve({ name: f.name, text: String(r.result || "") });
          r.onerror = () => reject(new Error("Gagal membaca " + f.name));
          r.readAsText(f);
        })));
        const res = importPresetTextsNonDestructive(entries, flt);
        if ($("#presetImportSummary")) $("#presetImportSummary").textContent = res.msg;
        showToast(res.msg, res.ok ? "ok" : "warn");
      } catch (err) {
        const msg = "Gagal impor preset: " + (err.message || err);
        if ($("#presetImportSummary")) $("#presetImportSummary").textContent = msg;
        showToast(msg, "bad");
      }
    };
  }

  // Dedicated Folder Documents/Zaskia3D Proyek Export (1-Klik Otomatis Segar!) & Import
  if ($("#btnRefreshFolder")) $("#btnRefreshFolder").onclick = () => refreshZaskiaFolderList("Proyek", "#folderProyekList");
  const makeExport = () => { $("#expText").value = buildExportText($("#expFormat").value); $("#expStatus").textContent = "Teks ekspor siap."; };
  if ($("#btnExpMake")) $("#btnExpMake").onclick = makeExport;
  if ($("#expFormat")) $("#expFormat").onchange = makeExport;
  if ($("#btnExpCopy")) {
    $("#btnExpCopy").onclick = () => {
      const fresh = buildExportText($("#expFormat").value);
      $("#expText").value = fresh;
      const ok = copyToClipboard(fresh);
      showToast(ok ? "Data ekspor terbaru tersalin!" : "Gagal menyalin.", ok ? "ok" : "bad");
    };
  }
  if ($("#btnExpDownload")) {
    $("#btnExpDownload").onclick = () => {
      const fmt = $("#expFormat").value;
      const content = buildExportText(fmt);
      $("#expText").value = content;
      const stamp = new Date().toISOString().slice(0, 10);
      if (fmt === "json") saveToZaskiaFolder("Proyek", `zaskia3d-proyek_${stamp}.json`, content, "application/json");
      else if (fmt === "csv") saveToZaskiaFolder("Proyek", `zaskia3d-dmx_${stamp}.csv`, content, "text/csv");
      else saveToZaskiaFolder("Proyek", `zaskia3d-cue_${stamp}.txt`, content, "text/plain");
    };
  }
  if ($("#btnImpText")) $("#btnImpText").onclick = () => { const res = importProjectJson($("#expText").value); $("#expStatus").textContent = res.msg; showToast(res.msg, res.ok ? "ok" : "bad"); };
  if ($("#impFile")) {
    $("#impFile").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const txt = String(reader.result || "");
        $("#expText").value = txt;
        const res = importProjectJson(txt);
        $("#expStatus").textContent = res.msg;
        showToast(res.msg, res.ok ? "ok" : "bad");
      };
      reader.readAsText(file);
    };
  }

  // Tab Indikator: Flip Kesehatan HP <-> Izin Aplikasi Android
  $$(".ind-health-tab").forEach((b) => {
    b.onclick = () => { indHealthTab = b.dataset.ihtab || "health"; syncIndHealthFlipUI(); };
  });
  if ($("#btnPermGrantAll"))     $("#btnPermGrantAll").onclick = requestAllAppPermissions;
  if ($("#btnPermRefresh"))      $("#btnPermRefresh").onclick = () => checkAppPermissionsUI(true);
  if ($("#btnPermOpenSettings")) $("#btnPermOpenSettings").onclick = openNativeAppSettings;
  window.addEventListener("zaskia_app_resume", () => {
    if (typeof checkAppPermissionsUI === "function") checkAppPermissionsUI(false);
    if (typeof refreshCustomKeyboardStatus === "function") refreshCustomKeyboardStatus();
  });

  // Palettes Save
  $("#btnSavePosPal").onclick = () => {
    if (guardLiveLocked("Simpan Palette")) return;
    const name = prompt("Nama Palette Posisi:", "Posisi " + (state.palettes.pos.length + 1));
    if (!name || !name.trim()) return;
    pushUndo();
    state.palettes.pos.push({ id: "pos_" + Date.now() + "_" + Math.floor(Math.random() * 999), name: name.trim().slice(0, 18), values: state.fx.map((f) => ({ pan: Number(f.pan.toFixed(2)), tilt: Number(f.tilt.toFixed(2)) })) });
    renderPalettes(); persist(); showToast(`Palette "${name.trim()}" disimpan.`, "ok");
  };
  $("#btnSaveColPal").onclick = () => {
    if (guardLiveLocked("Simpan Palette")) return;
    const name = prompt("Nama Palette Warna:", "Warna " + (state.palettes.col.length + 1));
    if (!name || !name.trim()) return;
    pushUndo();
    const fxToRgbw = (fx) => {
      if (!fx) return [255, 255, 255, 0];
      if (fx.type === "beam") {
        const p = getFixtureProfile(fx);
        if (p && p.useColorWheel) {
          const sl = resolveBeamWheelSlot(fx.col, p);
          return [sl.rgb[0], sl.rgb[1], sl.rgb[2], sl.name === "Putih" ? 255 : (sl.name === "Warm" ? 180 : 0)];
        }
        return legacyColToRgbw(fx.col);
      }
      return [Math.round(fx.r), Math.round(fx.g), Math.round(fx.b), Math.round(fx.w || 0)];
    };
    const act = state.fx[getActiveIdx()];
    state.palettes.col.push({
      id: "col_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      name: name.trim().slice(0, 18),
      col: act ? act.col : 0,
      rgbw: fxToRgbw(act),
      perFx: state.fx.map((f) => ({ col: f.col, rgbw: fxToRgbw(f) }))
    });
    renderPalettes(); persist(); showToast(`Palette "${name.trim()}" disimpan.`, "ok");
  };

  // Audio Bar
  $("#btnAudioBar").onclick = () => {
    const bar = $("#audioBarWrap");
    const hidden = bar.classList.toggle("hidden");
    $("#btnAudioBar").setAttribute("aria-pressed", String(!hidden));
    if (!bar.classList.contains("hidden")) {
      const mb = $("#masterBarWrap");
      if (mb && mb.classList.contains("hidden")) {
        mb.classList.remove("hidden");
        if ($("#btnMasterDrawer")) $("#btnMasterDrawer").setAttribute("aria-pressed", "true");
        setTimeout(fitCanvas, 60);
      }
    }
    setTimeout(fitCanvas, 50);
  };
  $("#audioFileInp").onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; loadAudioFile(f); };
  $("#btnAudioPlay").onclick = () => {
    if (!audioEl || !audioEl.src) return;
    if (audioEl.paused) {
      if (appPlayerAudioBridge.ctx && appPlayerAudioBridge.ctx.state === "suspended") {
        try { appPlayerAudioBridge.ctx.resume(); } catch (e) {}
      }
      $("#btnAudioPlay").textContent = "⏸ Jeda"; $("#btnAudioPlay").setAttribute("aria-pressed", "true");
      const playP = audioEl.play();
      if (playP && typeof playP.catch === "function") {
        playP.catch(() => {
          $("#btnAudioPlay").textContent = "▶ Putar";
          $("#btnAudioPlay").setAttribute("aria-pressed", "false");
          showToast("Gagal memutar lagu (ketuk ulang atau cek file audio).", "warn");
        });
      }
    } else {
      audioEl.pause();
      $("#btnAudioPlay").textContent = "▶ Putar"; $("#btnAudioPlay").setAttribute("aria-pressed", "false");
    }
  };
  $("#btnAudioSyncCue").onclick = () => {
    if (!audioEl || !audioEl.src) return;
    autoShowPlaying = false;
    autoShowActiveSegIdx = -1;
    lastTimecodeSec = -0.001;
    audioEl.currentTime = 0;
    if (appPlayerAudioBridge.ctx && appPlayerAudioBridge.ctx.state === "suspended") { try { appPlayerAudioBridge.ctx.resume(); } catch (e) {} }
    audioEl.play().catch(() => {});
    $("#btnAudioPlay").textContent = "⏸ Jeda"; $("#btnAudioPlay").setAttribute("aria-pressed", "true");
    const bk = getActiveCueBank();
    const hasTimecode = bk.buttons.some((b) => b.timecodeSec !== null);
    if (hasTimecode) {
      stopPlayback(false, false);
      showToast("▶ Lagu diputar sinkron Cue Timecode.", "ok");
    } else if (bk.buttons.length) {
      startCueBank(0);
    }
  };
  $("#audioSeek").oninput = (e) => {
    if (audioEl && audioEl.duration) {
      audioEl.currentTime = Number(e.target.value);
      lastTimecodeSec = audioEl.currentTime;
    }
  };
  $("#audioVol").oninput = (e) => { if (audioEl) audioEl.volume = clamp(Number(e.target.value) / 100, 0, 1); };
  $("#btnAudioTap").onclick = () => $("#btnTapBpm").click();

  // 2D Rig Plot Modal & Save PNG to Documents/Zaskia3D/Denah/
  const openPlotModal = () => { renderRigPlot2D(); $("#plotModal").classList.remove("hidden"); };
  $("#btnOpenPlot").onclick = openPlotModal;
  $("#btnOpenPlotRig").onclick = openPlotModal;
  $("#btnPlotClose").onclick = () => $("#plotModal").classList.add("hidden");
  $("#plotModal").onclick = (e) => { if (e.target === $("#plotModal")) $("#plotModal").classList.add("hidden"); };
  $("#btnPlotDownload").onclick = () => {
    renderRigPlot2D();
    const dataUrl = $("#rigPlotCanvas").toDataURL("image/png");
    const b64 = dataUrl.split(",")[1] || "";
    const fname = `zaskia3d-denah-rig_${new Date().toISOString().slice(0, 10)}.png`;
    saveToZaskiaFolder("Denah", fname, b64, "image/png", true);
  };

  // Art-Net Settings
  $("#artnetIp").onchange = (e) => {
    state.artnet.ip = e.target.value.trim().slice(0, 45) || "192.168.4.1";
    e.target.value = state.artnet.ip;
    if (state.artnet.enabled) {
      const plugin = getNativeArtNetPlugin();
      if (plugin && typeof plugin.startBackground === "function") {
        try {
          Promise.resolve(plugin.startBackground({
            ip: state.artnet.ip,
            port: state.artnet.port || 6454,
            hz: state.artnet.hz || 35
          })).catch(() => {});
        } catch (err) {}
      }
    }
    syncArtNetUI();
    persist();
  };
  $("#artnetUniv").onchange = (e) => { state.artnet.universe = Math.round(safeNum(e.target.value, 0, 15, 0)); e.target.value = String(state.artnet.universe); initArtNetHeader(); syncArtNetUI(); persist(); };
  $("#artnetHz").onchange = (e) => {
    const hz = Number(e.target.value);
    state.artnet.hz = [25, 30, 35, 40].includes(hz) ? hz : 35;
    if (state.artnet.enabled) {
      stopBackgroundJsFallback();
      startBackgroundJsFallback();
      const plugin = getNativeArtNetPlugin();
      if (plugin && typeof plugin.startBackground === "function") {
        try {
          Promise.resolve(plugin.startBackground({
            ip: state.artnet.ip || "192.168.4.1",
            port: state.artnet.port || 6454,
            hz: state.artnet.hz
          })).catch(() => {});
        } catch (err) {}
      }
    }
    persist();
  };
  $("#chkWakeLock").onchange = (e) => { state.artnet.wakeLock = e.target.checked; applyWakeLock(state.artnet.wakeLock); persist(); };
  if ($("#chkArtNetFailsafe")) $("#chkArtNetFailsafe").onchange = (e) => { state.artnet.failsafeEnabled = e.target.checked; initArtNetHeader(false); sendFailsafeConfigToEsp32(); syncArtNetUI(); persist(); showToast(state.artnet.failsafeEnabled ? `🛡 Failsafe Auto-Lanjut Gerak ON (${state.artnet.failsafeTimeoutSec}s)` : "Failsafe Auto-Lanjut Gerak dimatikan."); };
  if ($("#artnetFsTimeout")) $("#artnetFsTimeout").onchange = (e) => { state.artnet.failsafeTimeoutSec = safeNum(e.target.value, 0.5, 60, 2.5); initArtNetHeader(false); sendFailsafeConfigToEsp32(); syncArtNetUI(); persist(); };
  if ($("#artnetFsMode")) {
    $("#artnetFsMode").onchange = (e) => {
      const m = Number(e.target.value);
      state.artnet.failsafeMode = [0, 1, 2].includes(m) ? m : 1;
      sendFailsafeConfigToEsp32();
      syncArtNetUI();
      persist();
      const lbls = ["Hold Last Look (Diam Rapi)", "Replay Loop Buffer (Ikut Cue)", "Sync Safe Sweep (Ayun Kompak)"];
      showToast("🛡 Mode Failsafe ESP32: " + lbls[state.artnet.failsafeMode], "ok");
    };
  }
  if ($("#chkArtNetAutoStart")) {
    $("#chkArtNetAutoStart").onchange = (e) => {
      state.artnet.autoStart = e.target.checked;
      syncArtNetUI();
      persist();
      showToast(state.artnet.autoStart ? "⚡ Auto-Start Art-Net ON — otomatis kirim saat app dibuka." : "Auto-Start Art-Net dimatikan.");
    };
  }

  // ESP32 Pro Control Events (TX Power, Kanal, Timing DMX, Dual Wi-Fi, SSID/Hidden, OTA & Monitor On/Off)
  if ($("#btnEsp32MonToggle")) $("#btnEsp32MonToggle").onclick = toggleEsp32Monitor;
  if ($("#btnIndEsp32MonToggle")) $("#btnIndEsp32MonToggle").onclick = toggleEsp32Monitor;
  if ($("#btnEsp32PingOnce")) $("#btnEsp32PingOnce").onclick = () => pollEsp32StatusNow(true);
  if ($("#btnIndEsp32PingOnce")) $("#btnIndEsp32PingOnce").onclick = () => pollEsp32StatusNow(true);

  if ($("#esp32TxMode")) {
    $("#esp32TxMode").onchange = (e) => {
      if (guardLiveLocked("Ubah TX Power ESP32")) { syncEsp32ControlUI(); return; }
      state.esp32Cfg.txMode = clamp(Number(e.target.value) || 0, 0, 4);
      persist(); syncEsp32ControlUI();
      sendEsp32Config(0x01, { txMode: state.esp32Cfg.txMode }, "TX Power " + ESP32_TX_LABELS[state.esp32Cfg.txMode]);
    };
  }
  if ($("#esp32WifiCh")) {
    $("#esp32WifiCh").onchange = (e) => {
      if (guardLiveLocked("Ubah Kanal Wi-Fi ESP32")) { syncEsp32ControlUI(); return; }
      const ch = [1, 6, 11].includes(Number(e.target.value)) ? Number(e.target.value) : 6;
      state.esp32Cfg.wifiChannel = ch;
      persist(); syncEsp32ControlUI();
      sendEsp32Config(0x02, { wifiChannel: ch }, "Kanal Wi-Fi Ch " + ch);
    };
  }
  if ($("#esp32DmxTiming")) {
    $("#esp32DmxTiming").onchange = (e) => {
      if (guardLiveLocked("Ubah Timing DMX ESP32")) { syncEsp32ControlUI(); return; }
      state.esp32Cfg.dmxTiming = Number(e.target.value) === 1 ? 1 : 0;
      persist(); syncEsp32ControlUI();
      sendEsp32Config(0x04, { dmxTiming: state.esp32Cfg.dmxTiming }, state.esp32Cfg.dmxTiming === 1 ? "DMX Out Aman (25Hz)" : "DMX Out Standar (40Hz)");
    };
  }
  if ($("#esp32WifiMode")) {
    $("#esp32WifiMode").onchange = (e) => {
      if (guardLiveLocked("Ubah Mode Wi-Fi ESP32")) { syncEsp32ControlUI(); return; }
      state.esp32Cfg.wifiMode = Number(e.target.value) === 1 ? 1 : 0;
      persist(); syncEsp32ControlUI();
    };
  }
  if ($("#btnEsp32SaveNet")) {
    $("#btnEsp32SaveNet").onclick = () => {
      if (guardLiveLocked("Simpan Jaringan ESP32")) return;
      const apSsid = ($("#esp32ApSsid") && $("#esp32ApSsid").value || "").trim().slice(0, 32);
      const apPass = ($("#esp32ApPass") && $("#esp32ApPass").value || "").slice(0, 32);
      const staSsid = ($("#esp32StaSsid") && $("#esp32StaSsid").value || "").trim().slice(0, 32);
      const staPass = ($("#esp32StaPass") && $("#esp32StaPass").value || "").slice(0, 32);
      const apHidden = !!($("#chkEsp32Hidden") && $("#chkEsp32Hidden").checked);
      const wifiMode = ($("#esp32WifiMode") && Number($("#esp32WifiMode").value) === 1) ? 1 : 0;

      if (apSsid.length < 1) { showToast("Nama SSID AP tidak boleh kosong.", "warn"); return; }
      if (apPass.length < 8) { showToast("Sandi Wi-Fi AP minimal 8 karakter.", "warn"); return; }
      if (wifiMode === 1 && staSsid.length < 1) { showToast("Isi nama SSID Router dulu untuk mode Router.", "warn"); return; }

      Object.assign(state.esp32Cfg, { apSsid, apPass, staSsid, staPass, apHidden, wifiMode });
      persist(true); syncEsp32ControlUI();
      sendEsp32Config(0x10 | 0x20, state.esp32Cfg, wifiMode === 1 ? "Mode Router STA (+Fallback AP)" : "Setelan SSID/Hidden AP");
    };
  }
  if ($("#btnEsp32ResetWifi")) {
    $("#btnEsp32ResetWifi").onclick = () => {
      if (guardLiveLocked("Reset Wi-Fi ESP32")) return;
      if (!confirm("Kembalikan setelan Wi-Fi ESP32 ke pabrik (Zaskia lighting / zaskialighting / Ch 6 / TX Default)?")) return;
      state.esp32Cfg = { txMode: 0, wifiChannel: 6, dmxTiming: 0, wifiMode: 0, apHidden: false, apSsid: "Zaskia lighting", apPass: "zaskialighting", staSsid: "", staPass: "" };
      persist(true); syncEsp32ControlUI();
      sendEsp32Config(0x80, state.esp32Cfg, "Reset Pabrik Wi-Fi ESP32");
    };
  }
  if ($("#btnEsp32OtaToggle")) {
    $("#btnEsp32OtaToggle").onclick = () => {
      if (guardLiveLocked("OTA Wi-Fi ESP32")) return;
      const nextOta = !(esp32Monitor.status && esp32Monitor.status.otaEnabled);
      sendEsp32Config(0x08, { otaEnabled: nextOta }, nextOta ? "OTA Wi-Fi ON" : "OTA Wi-Fi OFF");
    };
  }
  if ($("#btnEsp32OtaOpen")) $("#btnEsp32OtaOpen").onclick = openEsp32OtaBrowser;
  if ($("#btnEsp32ClearWarn")) {
    $("#btnEsp32ClearWarn").onclick = () => {
      if (guardLiveLocked("Bersihkan Peringatan ESP32")) return;
      sendEsp32Config(0x40, {}, "Bersihkan Tanda Brownout/Fallback");
    };
  }

  // Undo/Redo & Keyboard Shortcuts (Prioritas 7-Langkah + Custom Keyboard + Tester)
  $("#btnUndo").onclick = doUndo;
  $("#btnRedo").onclick = doRedo;

  const isAnyBlockingOverlayOpen = () => {
    if ($("#encyOverlay") && $("#encyOverlay").classList.contains("is-open")) return true;
    if (stageMode === "edit") return true;
    const modalIds = ["#plotModal", "#mixerGuideModal", "#faderPrecModal", "#copyAttrModal", "#rigAddModal", "#rigSwapModal", "#rigBatchModal", "#dmxParkModal", "#customItemEditModal", "#customKbdMapModal"];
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

    // 2. Escape menutup modal / overlay / mode stage
    if (e.key === "Escape") {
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
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (typeof kbdRuntime !== "undefined" && kbdRuntime.testerMounted && typeof handleKeyboardTesterEvent === "function") {
      handleKeyboardTesterEvent(e, false);
    }
    if (typeof executeCustomPinKeyUp === "function" && typeof normalizeKbdCode === "function") {
      executeCustomPinKeyUp(normalizeKbdCode(e));
    }
  });

  window.addEventListener("blur", () => {
    if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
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

  const onViewportResize = () => {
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
    setTimeout(onViewportResize, 120);
    setTimeout(onViewportResize, 280);
  });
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
    if (cueSlots.length || cueReleaseTransitions.length) tickPlayback(nowMs);
    if (smoothTrans) tickSmoothTransition(nowMs);
    tickAutoBusk(nowMs);
    tickMicBeat(nowMs);
    tickAiDirector(nowMs);
    tickMicMonitor(nowMs);
    tickSafeCmd(nowMs);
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
  initBatteryMonitor();
  if (typeof syncEsp32ControlUI === "function") syncEsp32ControlUI();
  if (typeof bindEncyclopediaEvents === "function") bindEncyclopediaEvents();
  if (typeof updateAllFaderTracks === "function") updateAllFaderTracks();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof renderLiveColorGrid === "function") renderLiveColorGrid();
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof setupLayout2dInteractions === "function") setupLayout2dInteractions();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof initPhaserUI === "function") initPhaserUI();
  if (typeof syncDmxProUI === "function") syncDmxProUI();
  if (typeof syncIndHealthFlipUI === "function") syncIndHealthFlipUI();
  if (typeof checkAppPermissionsUI === "function") checkAppPermissionsUI(false);
  if (typeof syncRigProUI === "function") syncRigProUI();
  if (typeof initCustomKeyboardBridge === "function") initCustomKeyboardBridge();
  if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
  if (typeof syncIndLogErrBadge === "function") syncIndLogErrBadge();
  pushSystemLog("Zaskia3D v13.0.0 (grandMA3 Core: MAtricks, Playback, Recipes, 2D & Phasers) siap digunakan.");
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
