"use strict";
/* ============================================================================
   Zaskia3D — 12g-ui-stage3d.js: Paused 3D Lamp Strip, Fullscreen Monitor 3D & Lazy-Mount Studio Edit 3D
   ============================================================================ */
/* ============================================================================
   13C. ZASKIA3D v7.4.0: FADER ACTIVE TRACK FILL, 3D PAUSE MINI STRIP,
        FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D (AUTO-OFF RAM)
   ============================================================================ */

// Mini Live Lamp Strip when 3D is Paused (0% WebGL GPU load!)
let lastPausedStripMs = 0;
function renderPausedFixtureStrip(tmSec) {
  if (!pause3D) return;
  const host = $("#pausedFixtureDots") || $("#pausedFixtureStrip");
  if (!host) return;
  const nowMs = activeNowMs || performance.now();
  if ((nowMs - lastPausedStripMs) < 65) return;
  lastPausedStripMs = nowMs;

  if (host.children.length !== state.fx.length) {
    host.innerHTML = "";
    state.fx.forEach((f, i) => {
      const chip = document.createElement("span");
      chip.className = "paused-fx-dot";
      chip.innerHTML = `<span class="pfx-orb"></span><span>L${i + 1}</span>`;
      host.appendChild(chip);
    });
  }

  const fxTime = getFxTimeSec(tmSec);
  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const chip = host.children[i];
    if (!chip) continue;
    let eff;
    if (testRaw.active) {
      eff = makeFixtureState(f);
    } else if (typeof faderBlind !== "undefined" && faderBlind && typeof resolveStagePreviewFixtureOutput === "function") {
      eff = resolveStagePreviewFixtureOutput(i, f, fxTime);
    } else {
      eff = computeEffectiveFixtureOutput(i, f, fxTime);
    }
    const bri = clamp((eff.dim || 0) / 255, 0, 1);
    const orb = chip.firstChild;
    const colCss = (eff.isBlinder || eff.isStrobeFlash)
      ? "#ffffff"
      : fixtureColorToCss({ type: f.type, profileId: f.profileId, col: eff.col, r: eff.r, g: eff.g, b: eff.b, w: eff.w });
    const bg = bri > 0.03 ? colCss : "#1f1b2e";
    const op = String(bri > 0.03 ? Number(clamp(0.32 + bri * 0.68, 0.32, 1).toFixed(2)) : 0.45);
    const sh = bri > 0.12 ? `0 0 ${Math.round(4 + bri * 8)}px ${colCss}` : "none";
    if (orb._pBg !== bg) { orb._pBg = bg; orb.style.backgroundColor = bg; }
    if (orb._pOp !== op) { orb._pOp = op; orb.style.opacity = op; }
    if (orb._pSh !== sh) { orb._pSh = sh; orb.style.boxShadow = sh; }
  }
}

/* ============================================================================
   FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D
   ============================================================================ */
function isLandscapeEditSplit() {
  return window.innerWidth >= 560 && window.innerWidth > window.innerHeight;
}

function syncEdit3DFoldUI() {
  const wrap = $("#stageWrap");
  if (wrap) wrap.classList.toggle("is-drawer-folded", stageMode === "edit" && !!edit3dDrawerFolded);
  if ($("#e3dDrawerBody")) $("#e3dDrawerBody").classList.toggle("hidden", !!edit3dDrawerFolded);
  const fb = $("#btnE3dFold");
  if (fb) {
    const land = isLandscapeEditSplit();
    fb.textContent = edit3dDrawerFolded ? (land ? "◀ Panel" : "▲ Buka") : (land ? "▶ Lipat" : "▼ Lipat");
  }
  setTimeout(fitCanvas, 45);
  setTimeout(fitCanvas, 180);
}

function setStageWrapFullscreen(on, isEdit = false) {
  const wrap = $("#stageWrap");
  if (!wrap) return;
  wrap.classList.toggle("is-fullscreen", !!on);
  wrap.classList.toggle("is-edit-mode", !!on && !!isEdit);
  if (!on || !isEdit) wrap.classList.remove("is-drawer-folded");
  if (on && pause3D) {
    pause3D = false;
    syncMasterBarUI();
  }
  const hudTop = $("#stageTopRightBar");
  if (hudTop) hudTop.classList.toggle("hidden", !!on);
  const hint = $("#stageHint");
  if (hint) hint.classList.toggle("hidden", !!on);
  if (typeof applyQuickDockLayout === "function") applyQuickDockLayout();
  setTimeout(fitCanvas, 60);
  setTimeout(fitCanvas, 220);
}

function openMonitor3D() {
  if (typeof setOneClickMappingMode === "function" && typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) {
    setOneClickMappingMode(false, true);
  }
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof toggleLayout2dMode === "function") toggleLayout2dMode(false);
  if (stageMode === "edit") closeStage3DMode(false);
  stageMode = "monitor";
  monitorCleanView = false;
  setStageWrapFullscreen(true, false);
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  mountMonitor3DOverlay();
  syncMonitor3DOverlayUI();
}

const EDIT3D_CAM_ORDER = ["foh", "top", "side", "3d"];
const EDIT3D_CAM_LABELS = { foh: "🎥 FOH", top: "🎥 Atas", side: "🎥 Smp", "3d": "🎥 3D" };
const EDIT3D_LIGHTING_CYCLE = ["dark", "work", "daylight"];
const edit3dLiveSliderRefs = {
  kind: "",
  idx: -1,
  xInp: null, xOut: null, xFmt: null,
  yInp: null, yOut: null, yFmt: null,
  zInp: null, zOut: null, zFmt: null,
  mountBtn: null
};

function clearEdit3DLiveSliderRefs() {
  edit3dLiveSliderRefs.kind = "";
  edit3dLiveSliderRefs.idx = -1;
  edit3dLiveSliderRefs.xInp = null; edit3dLiveSliderRefs.xOut = null; edit3dLiveSliderRefs.xFmt = null;
  edit3dLiveSliderRefs.yInp = null; edit3dLiveSliderRefs.yOut = null; edit3dLiveSliderRefs.yFmt = null;
  edit3dLiveSliderRefs.zInp = null; edit3dLiveSliderRefs.zOut = null; edit3dLiveSliderRefs.zFmt = null;
  edit3dLiveSliderRefs.mountBtn = null;
}

function syncEdit3DLiveSlidersInPlace(kind, idx) {
  const r = edit3dLiveSliderRefs;
  if (r.kind !== kind || r.idx !== idx) return;
  let obj = null;
  if (kind === "fx") obj = state.fx && state.fx[idx];
  else if (kind === "truss") obj = state.stage && state.stage.trusses && state.stage.trusses[idx];
  if (!obj) return;

  const updateOne = (inp, out, fmt, val) => {
    if (!inp) return;
    const num = Number(val) || 0;
    const sVal = String(num);
    if (inp.value !== sVal) {
      inp.value = sVal;
      if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
    }
    if (out) {
      const txt = fmt ? fmt(num) : (num.toFixed(2) + "m");
      if (out.textContent !== txt) out.textContent = txt;
    }
  };
  updateOne(r.xInp, r.xOut, r.xFmt, obj.x);
  updateOne(r.yInp, r.yOut, r.yFmt, obj.y);
  updateOne(r.zInp, r.zOut, r.zFmt, obj.z);
  if (kind === "fx" && r.mountBtn) {
    const mTxt = obj.mount === "standing" ? "⬆ Berdiri" : "⬇ Gantung";
    if (r.mountBtn.textContent !== mTxt) r.mountBtn.textContent = mTxt;
  }
}

function _reconcileAllAfterEdit3DRigCountChange() {
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("sync");
  if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
  if (typeof invalidateDmxLabelCache === "function") invalidateDmxLabelCache();
}

function _notifyEdit3DPosCommit() {
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  if (typeof markDmxDirty === "function") markDmxDirty();
}

function syncStage3DDaylightUI() {
  const on = !!(typeof stage3dDaylight !== "undefined" && stage3dDaylight);
  const wrap = $("#stageWrap");
  if (wrap) wrap.classList.toggle("is-edit-daylight", on || (stageMode === "edit" && edit3dLightingMode === "daylight"));
  const hBtn = $("#btnStage3DDaylight");
  if (hBtn) {
    hBtn.setAttribute("aria-pressed", String(on));
    const ico = $("#stage3dDaylightIco");
    const val = $("#stage3dDaylightVal");
    if (ico) ico.textContent = on ? "☀️" : "🌙";
    if (val) val.textContent = on ? "Siang" : "Gelap";
  }
  const mBtn = $("#btnMonDaylight");
  if (mBtn) {
    mBtn.setAttribute("aria-pressed", String(on));
    mBtn.textContent = on ? "☀️ Siang" : "🌙 Gelap";
  }
  syncEdit3DWorklightButton();
}

function setStage3DDaylight(on, persistPref = true, toastIt = false) {
  stage3dDaylight = !!on;
  if (persistPref) {
    try { localStorage.setItem(STAGE3D_DAYLIGHT_KEY, stage3dDaylight ? "1" : "0"); } catch (e) {}
  }
  if (stageMode === "edit") {
    edit3dLightingMode = stage3dDaylight ? "daylight" : (edit3dLightingMode === "daylight" ? "dark" : edit3dLightingMode);
    edit3dWorklight = (edit3dLightingMode !== "dark");
  }
  syncStage3DDaylightUI();
  rebuildStageEnvironment();
  if (typeof applyStage3DBeamBlendingMode === "function") applyStage3DBeamBlendingMode(true);
  if (toastIt) {
    showToast(stage3dDaylight ? "☀️ Latar 3D: Mode Siang Terang (warna sorot lampu akurat)." : "🌙 Latar 3D: Mode Gelap Malam.", "info");
  }
}

function syncEdit3DWorklightButton() {
  const wrap = $("#stageWrap");
  const isDay = (typeof stage3dDaylight !== "undefined" && stage3dDaylight) || (stageMode === "edit" && edit3dLightingMode === "daylight");
  if (wrap) wrap.classList.toggle("is-edit-daylight", isDay);
  const btn = $("#btnE3dWorklight");
  if (!btn) return;
  if (edit3dLightingMode === "daylight") {
    btn.textContent = "☀️ Siang";
    btn.setAttribute("aria-pressed", "true");
    btn.classList.add("is-daylight");
    btn.title = "Mode Siang Terang aktif (tetap aktif setelah keluar Edit 3D). Ketuk untuk pindah ke Gelap.";
  } else if (edit3dLightingMode === "work") {
    btn.textContent = "💡 Kerja";
    btn.setAttribute("aria-pressed", "true");
    btn.classList.remove("is-daylight");
    btn.title = "Lampu Kerja Edit 3D aktif. Ketuk untuk pindah ke Mode ☀️ Siang Terang.";
  } else {
    btn.textContent = "🌙 Gelap";
    btn.setAttribute("aria-pressed", "false");
    btn.classList.remove("is-daylight");
    btn.title = "Mode Gelap Malam aktif. Ketuk untuk nyalakan Lampu Kerja.";
  }
}

function setEdit3DLightingMode(mode) {
  edit3dLightingMode = (mode === "daylight" || mode === "work") ? mode : "dark";
  edit3dWorklight = (edit3dLightingMode !== "dark");
  // Persist Daylight preference so exiting Edit 3D keeps Daylight ON when selected, and returns to Dark when Dark/Work is selected
  stage3dDaylight = (edit3dLightingMode === "daylight");
  try { localStorage.setItem(STAGE3D_DAYLIGHT_KEY, stage3dDaylight ? "1" : "0"); } catch (e) {}
  syncStage3DDaylightUI();
  rebuildStageEnvironment();
  if (typeof applyStage3DBeamBlendingMode === "function") applyStage3DBeamBlendingMode(true);
}

function cycleEdit3DLightingMode() {
  const idx = EDIT3D_LIGHTING_CYCLE.indexOf(edit3dLightingMode);
  const next = EDIT3D_LIGHTING_CYCLE[(idx + 1) % EDIT3D_LIGHTING_CYCLE.length];
  setEdit3DLightingMode(next);
  if (next === "daylight") showToast("☀️ Latar 3D Siang Terang aktif (tetap aktif di Live Show & warna sorot akurat)!", "ok");
  else if (next === "work") showToast("💡 Mode Lampu Kerja Edit 3D aktif (balik gelap saat keluar).", "info");
  else showToast("🌙 Latar 3D Gelap Malam aktif.", "info");
}

function syncEdit3DGestureButtons() {
  $$("#stage3DOverlayHost .e3d-gmode-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.gmode === edit3dGestureMode));
  });
}

function setEdit3DGestureMode(mode) {
  edit3dGestureMode = (mode === "xz" || mode === "y") ? mode : "orbit";
  if (typeof cancelEdit3DDragIfActive === "function") cancelEdit3DDragIfActive();
  syncEdit3DGestureButtons();
}

function syncEdit3DCamButton() {
  const btn = $("#btnE3dCamCycle");
  if (!btn) return;
  btn.textContent = EDIT3D_CAM_LABELS[edit3dCamPreset] || "🎥 3D";
}

function cycleEdit3DCameraPreset() {
  const curIdx = EDIT3D_CAM_ORDER.indexOf(edit3dCamPreset);
  const next = EDIT3D_CAM_ORDER[(curIdx + 1) % EDIT3D_CAM_ORDER.length];
  edit3dCamPreset = next;
  setCameraPreset(next);
  syncEdit3DCamButton();
}

function captureEdit3DLocalSnapshot() {
  return JSON.stringify({
    stage: state.stage,
    fx: state.fx,
    cues: state.cues,
    cueBanks: state.cueBanks,
    customGroups: state.customGroups,
    customLooks: state.customLooks,
    layout2d: state.layout2d,
    cueDraftSteps,
    sel: Array.from(sel),
    edit3dSelectedTrussIdx
  });
}

function syncEdit3DUndoButton() {
  const btn = $("#btnE3dUndo");
  if (!btn) return;
  const n = edit3dUndoStack.length;
  btn.disabled = n === 0;
  btn.title = n > 0 ? `Undo 1 langkah di Studio Edit 3D (${n} riwayat)` : "Belum ada langkah untuk di-Undo";
}

function pushEdit3DUndoCheckpoint() {
  if (stageMode !== "edit") return;
  try {
    const snap = captureEdit3DLocalSnapshot();
    if (edit3dUndoStack.length && edit3dUndoStack[edit3dUndoStack.length - 1] === snap) return;
    edit3dUndoStack.push(snap);
    if (edit3dUndoStack.length > EDIT3D_MAX_UNDO) edit3dUndoStack.shift();
    syncEdit3DUndoButton();
  } catch (e) {}
}

function doEdit3DLocalUndo() {
  if (stageMode !== "edit" || !edit3dUndoStack.length) return false;
  if (typeof cancelEdit3DDragIfActive === "function") cancelEdit3DDragIfActive();
  const snapStr = edit3dUndoStack.pop();
  try {
    const prevLen = state.fx.length;
    const bak = JSON.parse(snapStr);
    state.stage = sanitizeStageData(bak.stage);
    state.fx = bak.fx;
    state.cues = bak.cues;
    state.cueBanks = bak.cueBanks;
    if (Array.isArray(bak.customGroups)) state.customGroups = bak.customGroups;
    if (bak.customLooks && typeof bak.customLooks === "object") state.customLooks = bak.customLooks;
    if (bak.layout2d && typeof bak.layout2d === "object") state.layout2d = bak.layout2d;
    cueDraftSteps = Array.isArray(bak.cueDraftSteps) ? bak.cueDraftSteps : [];
    const restoredSel = Array.isArray(bak.sel)
      ? bak.sel.filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length)
      : [];
    sel = new Set(restoredSel.length ? restoredSel : (state.fx.length ? [0] : []));
    const trLen = (state.stage.trusses || []).length;
    edit3dSelectedTrussIdx = trLen ? clamp(Number(bak.edit3dSelectedTrussIdx) || 0, 0, trLen - 1) : 0;
    if (state.fx.length !== prevLen) {
      liveOverride.color = null;
      liveBuskBlend = null;
      if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
      _reconcileAllAfterEdit3DRigCountChange();
      rebuild3D();
    } else {
      if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
    }
    rebuildStageEnvironment();
    _notifyEdit3DPosCommit();
    syncSelectionUI();
    syncFadersAndRig();
    renderEdit3DDrawerBody();
    syncEdit3DUndoButton();
    showToast(`↶ Undo lokal Edit 3D (sisa ${edit3dUndoStack.length}).`, "info");
    return true;
  } catch (e) {
    syncEdit3DUndoButton();
    return false;
  }
}

function openEdit3D() {
  if (guardLiveLocked("Studio Edit 3D")) return;
  if (typeof faderBlind !== "undefined" && faderBlind) {
    showToast("🕶 Mode Blind sedang aktif — Terapkan atau Batalkan Blind dulu sebelum membuka Studio Edit 3D.", "warn");
    return;
  }
  if (typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed) {
    showToast("🎭 Scene Master sedang ARMED — Commit atau Batalkan dulu sebelum membuka Studio Edit 3D.", "warn");
    return;
  }
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof toggleLayout2dMode === "function") toggleLayout2dMode(false);
  if (typeof setOneClickMappingMode === "function" && typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) {
    setOneClickMappingMode(false, true);
  }
  if (stageMode === "edit") return;
  edit3dBackupSnapshot = JSON.stringify({ stage: state.stage, fx: state.fx, cues: state.cues, cueBanks: state.cueBanks, customGroups: state.customGroups, customLooks: state.customLooks, layout2d: state.layout2d, cueDraftSteps });
  edit3dUndoStack = [];
  clearEdit3DLiveSliderRefs();
  stageMode = "edit";
  monitorAutoOrbit = false;
  monitorCleanView = false;
  edit3dLightingMode = stage3dDaylight ? "daylight" : "work";
  edit3dWorklight = true;
  edit3dGestureMode = "orbit";
  edit3dCamPreset = "3d";
  edit3dDrawerFolded = false;
  if (edit3dSelectedTrussIdx >= (state.stage.trusses || []).length) {
    edit3dSelectedTrussIdx = Math.max(0, (state.stage.trusses || []).length - 1);
  }
  setStageWrapFullscreen(true, true);
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  rebuildStageEnvironment();
  mountEdit3DOverlay();
  showToast("✎ Studio Edit 3D Pro aktif — pilih Geser XZ / Y untuk seret langsung, atau 💡→☀️ untuk Mode Siang CAD.", "info");
}

function closeStage3DMode(saveEdit = true) {
  const prevMode = stageMode;
  if (prevMode === "normal") return;

  if (typeof cancelEdit3DDragIfActive === "function") cancelEdit3DDragIfActive();
  clearEdit3DLiveSliderRefs();

  if (prevMode === "edit") {
    if (saveEdit) {
      // Simpan pre-edit ke Undo Stack agar 1 sesi Edit 3D bisa di-Undo 1 klik!
      if (edit3dBackupSnapshot) {
        try {
          const prevSnapObj = JSON.parse(captureUndoSnapshot());
          const bak = JSON.parse(edit3dBackupSnapshot);
          prevSnapObj.stage = bak.stage;
          prevSnapObj.fx = bak.fx;
          prevSnapObj.cues = bak.cues;
          prevSnapObj.cueBanks = bak.cueBanks;
          if (Array.isArray(bak.customGroups)) prevSnapObj.customGroups = bak.customGroups;
          if (bak.customLooks && typeof bak.customLooks === "object") prevSnapObj.customLooks = bak.customLooks;
          if (bak.layout2d && typeof bak.layout2d === "object") prevSnapObj.layout2d = bak.layout2d;
          undoStack.push(JSON.stringify(prevSnapObj));
          if (undoStack.length > MAX_UNDO) undoStack.shift();
          redoStack = [];
          syncUndoButtons();
        } catch (e) {}
      }
      persist(true);
      pushSystemLog(`Studio Edit 3D disimpan (${state.stage.width}×${state.stage.depth}m · ${(state.stage.trusses || []).length} truss).`);
      showToast("✓ Custom Panggung & Rig disimpan — Editor 3D dimatikan (0% beban RAM)!", "ok");
    } else if (edit3dBackupSnapshot) {
      try {
        const prevLen = state.fx.length;
        const bak = JSON.parse(edit3dBackupSnapshot);
        state.stage = sanitizeStageData(bak.stage);
        state.fx = bak.fx;
        state.cues = bak.cues;
        state.cueBanks = bak.cueBanks;
        if (Array.isArray(bak.customGroups)) state.customGroups = bak.customGroups;
        if (bak.customLooks && typeof bak.customLooks === "object") state.customLooks = bak.customLooks;
        if (bak.layout2d && typeof bak.layout2d === "object") state.layout2d = bak.layout2d;
        cueDraftSteps = Array.isArray(bak.cueDraftSteps) ? bak.cueDraftSteps : [];
        sel = new Set(Array.from(sel).filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length));
        if (!sel.size && state.fx.length > 0) sel.add(0);
        if (state.fx.length !== prevLen) {
          liveOverride.color = null;
          liveBuskBlend = null;
          if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
          _reconcileAllAfterEdit3DRigCountChange();
        } else {
          if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
          if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
        }
        if (typeof markDmxDirty === "function") markDmxDirty();
        rebuild3D();
        if (typeof renderCueList === "function") renderCueList();
        if (typeof renderCueDraftUI === "function") renderCueDraftUI();
      } catch (e) {}
      showToast("Perubahan Edit 3D dibatalkan.");
    }
    edit3dBackupSnapshot = null;
    edit3dUndoStack = [];
  }

  stageMode = "normal";
  edit3dLightingMode = stage3dDaylight ? "daylight" : "work";
  edit3dWorklight = false;
  edit3dGestureMode = "orbit";
  monitorAutoOrbit = false;
  monitorCleanView = false;
  // LAZY UNMOUNT: Kosongkan total DOM overlay editor/monitor dari RAM!
  const host = $("#stage3DOverlayHost");
  if (host) {
    host.innerHTML = "";
    host.classList.add("hidden");
  }
  setStageWrapFullscreen(false, false);
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  syncStage3DDaylightUI();
  rebuildStageEnvironment(); // Hapus hitbox edit, matikan worklight, pertahankan pilihan Latar 3D Gelap/Siang!
  if (typeof applyStage3DBeamBlendingMode === "function") applyStage3DBeamBlendingMode(true);
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncSelectionUI();
  syncFadersAndRig();
  syncRigStageSummaryUI();
  if (typeof renderIndikatorRigSpecCard === "function" && activeTab === "indikator") renderIndikatorRigSpecCard();
  markDmxDirty();
}

function mountMonitor3DOverlay() {
  const host = $("#stage3DOverlayHost");
  if (!host) return;
  host.classList.remove("hidden");
  host.innerHTML =
    `<div id="monTopBar" class="s3d-mon-bar">` +
      `<div class="flex flex-wrap items-center gap-1">` +
        `<button type="button" class="btn btn-xs mon-cam-btn" data-cam="foh">FOH</button>` +
        `<button type="button" class="btn btn-xs mon-cam-btn" data-cam="audience">Penonton</button>` +
        `<button type="button" class="btn btn-xs mon-cam-btn" data-cam="back">Belakang</button>` +
        `<button type="button" class="btn btn-xs mon-cam-btn" data-cam="top">Atas</button>` +
        `<button type="button" class="btn btn-xs mon-cam-btn" data-cam="side">Smp</button>` +
        `<button type="button" class="btn btn-xs mon-cam-btn" data-cam="3d">3D</button>` +
      `</div>` +
      `<div class="flex flex-wrap items-center gap-1">` +
        `<button id="btnMonOrbit" type="button" class="btn btn-xs" aria-pressed="false">↻ Orbit</button>` +
        `<button id="btnMonDaylight" type="button" class="btn btn-xs" aria-pressed="${stage3dDaylight}" title="Ganti latar panggung 3D: Gelap Malam / Siang Terang">${stage3dDaylight ? "☀️ Siang" : "🌙 Gelap"}</button>` +
        `<button id="btnMonLabels" type="button" class="btn btn-xs" aria-pressed="false">🏷 Label</button>` +
        `<button id="btnMonLabelCh" type="button" class="btn btn-xs" aria-pressed="false" title="Tampilkan Address DMX pada label lampu 3D (contoh: L1 Add 001)">🔢 +Ch</button>` +
        `<select id="monQualitySel" class="inp inp-sm font-mono" style="min-height:26px;padding:1px 5px;font-size:10.5px" title="Kualitas Render 3D">` +
          `<option value="low">3D: Hemat</option>` +
          `<option value="med">3D: Standar</option>` +
          `<option value="high">3D: Ultra</option>` +
        `</select>` +
        `<button id="btnMonBlackout" type="button" class="btn btn-xs font-bold">BO</button>` +
        `<button id="btnMonPhoto" type="button" class="btn btn-xs btn-cyan" title="Simpan tangkapan layar 3D bersih (PNG)">📸 Foto</button>` +
        `<button id="btnMonClean" type="button" class="btn btn-xs" title="Sembunyikan tombol untuk rekam layar / klien">👁 Clean</button>` +
        `<button id="btnMonClose" type="button" class="btn btn-xs btn-acc font-bold">✕ Tutup</button>` +
      `</div>` +
    `</div>` +
    `<button id="btnMonCleanExit" type="button" class="s3d-clean-restore hidden" title="Tampilkan kembali tombol Monitor">👁</button>`;

  $$("#monTopBar .mon-cam-btn").forEach((b) => { b.onclick = () => setCameraPreset(b.dataset.cam); });
  $("#btnMonOrbit").onclick = () => { monitorAutoOrbit = !monitorAutoOrbit; syncMonitor3DOverlayUI(); };
  $("#btnMonDaylight").onclick = () => { setStage3DDaylight(!stage3dDaylight, true, true); };
  $("#btnMonLabels").onclick = () => { monitorLabelsOn = !monitorLabelsOn; syncMonitor3DOverlayUI(); };
  $("#btnMonLabelCh").onclick = () => {
    state.stage.labelShowCh = !state.stage.labelShowCh;
    if (state.stage.labelShowCh && !monitorLabelsOn) monitorLabelsOn = true;
    refreshFixture3DLabels();
    syncMonitor3DOverlayUI();
    persist();
    showToast(state.stage.labelShowCh ? "🔢 Label 3D: tampilkan Address (contoh: L1 Add 001)." : "Label 3D kembali ke nomor lampu (L1–L16).");
  };
  $("#monQualitySel").value = (state.stage && state.stage.quality3d) || "med";
  $("#monQualitySel").onchange = (e) => {
    state.stage.quality3d = e.target.value;
    applyQuality3D();
    persist();
    showToast(`Kualitas 3D: ${e.target.options[e.target.selectedIndex].text}`, "ok");
  };
  $("#btnMonBlackout").onclick = () => { blackout = !blackout; syncMasterBarUI(); syncMonitor3DOverlayUI(); };
  $("#btnMonPhoto").onclick = () => {
    const b64 = captureStage3DPngBase64();
    if (!b64) { showToast("Gagal mengambil foto 3D.", "bad"); return; }
    const fname = `zaskia3d-stage3d_${new Date().toISOString().slice(0, 10)}_${Date.now().toString().slice(-4)}.png`;
    saveToZaskiaFolder("Denah", fname, b64, "image/png", true);
  };
  $("#btnMonClean").onclick = () => { monitorCleanView = true; syncMonitor3DOverlayUI(); };
  $("#btnMonCleanExit").onclick = () => { monitorCleanView = false; syncMonitor3DOverlayUI(); };
  $("#btnMonClose").onclick = () => closeStage3DMode(false);
}

function syncMonitor3DOverlayUI() {
  if (stageMode !== "monitor") return;
  if ($("#btnMonOrbit")) $("#btnMonOrbit").setAttribute("aria-pressed", String(monitorAutoOrbit));
  if ($("#btnMonDaylight")) {
    $("#btnMonDaylight").setAttribute("aria-pressed", String(!!stage3dDaylight));
    $("#btnMonDaylight").textContent = stage3dDaylight ? "☀️ Siang" : "🌙 Gelap";
  }
  if ($("#btnMonLabels")) $("#btnMonLabels").setAttribute("aria-pressed", String(monitorLabelsOn));
  if ($("#btnMonLabelCh")) $("#btnMonLabelCh").setAttribute("aria-pressed", String(!!(state.stage && state.stage.labelShowCh)));
  if ($("#btnMonBlackout")) {
    $("#btnMonBlackout").setAttribute("aria-pressed", String(blackout));
    $("#btnMonBlackout").classList.toggle("btn-blackout-on", blackout);
  }
  if ($("#monTopBar")) $("#monTopBar").classList.toggle("hidden", monitorCleanView);
  if ($("#btnMonCleanExit")) $("#btnMonCleanExit").classList.toggle("hidden", !monitorCleanView);
}

/* ============================================================================
   STUDIO EDIT 3D PRO (2-ROW TOP BAR + DIRECT DRAG + FLOATING XYZ HUD + LOCAL UNDO + DAYLIGHT CAD)
   ============================================================================ */
function mountEdit3DOverlay() {
  const host = $("#stage3DOverlayHost");
  if (!host) return;
  host.classList.remove("hidden");
  host.innerHTML =
    `<div class="s3d-edit-top">` +
      `<div class="s3d-top-row">` +
        `<div class="s3d-top-group">` +
          `<button id="btnE3dWorklight" type="button" class="btn btn-xs" aria-pressed="${edit3dWorklight}">💡 Kerja</button>` +
          `<button id="btnE3dSnap" type="button" class="btn btn-xs" aria-pressed="${edit3dSnap}" title="Snap grid 0.25m &amp; Magnet Truss otomatis">🧲 .25</button>` +
          `<button id="btnE3dLabelCh" type="button" class="btn btn-xs" aria-pressed="${!!(state.stage && state.stage.labelShowCh)}" title="Tampilkan Address DMX pada label lampu 3D (contoh: L1 Add 001)">🔢+Ch</button>` +
          `<button id="btnE3dUndo" type="button" class="btn btn-xs" disabled title="Undo 1 langkah di Studio Edit 3D">↶</button>` +
        `</div>` +
        `<div class="s3d-top-group shrink-0">` +
          `<button id="btnE3dCancel" type="button" class="btn btn-xs btn-danger">✕ Batal</button>` +
          `<button id="btnE3dSave" type="button" class="btn btn-xs btn-acc font-bold">✓ Simpan</button>` +
        `</div>` +
      `</div>` +
      `<div class="s3d-top-row">` +
        `<div class="s3d-gmode-group" role="group" aria-label="Mode gestur 3D">` +
          `<button id="btnE3dModeOrbit" type="button" class="btn btn-xs e3d-gmode-btn" data-gmode="orbit" aria-pressed="true" title="Putar kamera 3D">🎥 Putar</button>` +
          `<button id="btnE3dModeXZ" type="button" class="btn btn-xs e3d-gmode-btn" data-gmode="xz" aria-pressed="false" title="Seret langsung lampu/truss kiri-kanan (X) &amp; depan-belakang (Z)">✋ Geser XZ</button>` +
          `<button id="btnE3dModeY" type="button" class="btn btn-xs e3d-gmode-btn" data-gmode="y" aria-pressed="false" title="Seret langsung tinggi atas-bawah (Y)">↕ Geser Y</button>` +
        `</div>` +
        `<button id="btnE3dCamCycle" type="button" class="btn btn-xs btn-cyan shrink-0" title="Siklus sudut kamera: FOH → Atas → Samping → 3D">🎥 3D</button>` +
      `</div>` +
    `</div>` +
    `<div id="edit3dDragHud" class="e3d-drag-hud hidden" aria-live="off">` +
      `<div class="e3d-hud-title"><span id="e3dHudTitleTxt">L1·B</span><span id="e3dHudMag" class="e3d-hud-magnet hidden"></span></div>` +
      `<div class="e3d-hud-coords">` +
        `<span id="e3dHudX" class="e3d-hud-axis">↔ X 0.00m (Tengah)</span>` +
        `<span id="e3dHudY" class="e3d-hud-axis">↕ Y 0.00m (Tinggi)</span>` +
        `<span id="e3dHudZ" class="e3d-hud-axis">⇕ Z 0.00m (Tengah)</span>` +
      `</div>` +
    `</div>` +
    `<div id="e3dDrawer" class="s3d-edit-drawer">` +
      `<div class="s3d-edit-tabs">` +
        `<button type="button" class="btn btn-xs e3d-tab-btn" data-etab="truss">🏗 Truss</button>` +
        `<button type="button" class="btn btn-xs e3d-tab-btn" data-etab="stage">📐 Panggung</button>` +
        `<button type="button" class="btn btn-xs e3d-tab-btn" data-etab="props">🎬 Properti</button>` +
        `<button type="button" class="btn btn-xs e3d-tab-btn" data-etab="lamps">💡 Lampu</button>` +
        `<button id="btnE3dFold" type="button" class="btn btn-xs ml-auto">▼ Lipat</button>` +
      `</div>` +
      `<div id="e3dDrawerBody" class="s3d-edit-body thin-scroll"></div>` +
    `</div>`;

  $("#btnE3dWorklight").onclick = () => cycleEdit3DLightingMode();
  $("#btnE3dSnap").onclick = () => {
    edit3dSnap = !edit3dSnap;
    $("#btnE3dSnap").setAttribute("aria-pressed", String(edit3dSnap));
    renderEdit3DDrawerBody();
  };
  $("#btnE3dUndo").onclick = () => doEdit3DLocalUndo();
  $("#btnE3dCancel").onclick = () => closeStage3DMode(false);
  $("#btnE3dSave").onclick = () => closeStage3DMode(true);
  $("#btnE3dLabelCh").onclick = () => {
    state.stage.labelShowCh = !state.stage.labelShowCh;
    $("#btnE3dLabelCh").setAttribute("aria-pressed", String(!!state.stage.labelShowCh));
    refreshFixture3DLabels();
    persist();
    showToast(state.stage.labelShowCh ? "🔢 Label 3D: tampilkan Address (contoh: L1 Add 001)." : "Info Address disembunyikan.");
  };
  $$("#stage3DOverlayHost .e3d-gmode-btn").forEach((b) => {
    b.onclick = () => setEdit3DGestureMode(b.dataset.gmode);
  });
  $("#btnE3dCamCycle").onclick = () => cycleEdit3DCameraPreset();
  $("#btnE3dFold").onclick = () => {
    edit3dDrawerFolded = !edit3dDrawerFolded;
    syncEdit3DFoldUI();
  };
  $$("#stage3DOverlayHost .e3d-tab-btn").forEach((b) => {
    b.onclick = () => {
      edit3dTab = b.dataset.etab;
      if (edit3dDrawerFolded) {
        edit3dDrawerFolded = false;
        syncEdit3DFoldUI();
      }
      syncEdit3DTabButtons();
      renderEdit3DDrawerBody();
    };
  });

  syncEdit3DWorklightButton();
  syncEdit3DGestureButtons();
  syncEdit3DCamButton();
  syncEdit3DUndoButton();
  syncEdit3DFoldUI();
  syncEdit3DTabButtons();
  renderEdit3DDrawerBody();
}

function syncEdit3DTabButtons() {
  $$("#stage3DOverlayHost .e3d-tab-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.etab === edit3dTab));
  });
}

function makeEdit3DSliderRow(label, min, max, step, val, unit, onVal, isCyan = false, opts = null) {
  const row = document.createElement("div");
  row.className = "e3d-slider-row grid grid-cols-[92px_1fr_50px] items-center gap-2 text-[11px]";
  const l = document.createElement("span");
  l.className = "t-mute truncate font-medium";
  l.textContent = label;
  const finePos = !!(opts && opts.posCoord);
  const inp = document.createElement("input");
  inp.type = "range";
  inp.min = String(min);
  inp.max = String(max);
  // Position X/Y/Z sliders use 0.01 DOM step so magnet-snapped (e.g. 5.34m) & 0.01m values never get browser-quantized off-grid
  inp.step = finePos ? "0.01" : String(step);
  inp.value = String(val);
  inp.className = "fader" + (isCyan ? " fader-cyan" : "");
  inp.style.height = "20px";
  const out = document.createElement("output");
  out.className = "font-mono text-right t-ink font-semibold";
  const fmt = finePos
    ? (v) => Number(v).toFixed(2) + unit
    : (v) => (step < 1 ? Number(v).toFixed(step <= 0.1 ? 1 : 2) : String(Math.round(v))) + unit;
  out.textContent = fmt(val);
  updateFaderTrackFill(inp);

  let undoCaptured = false;
  const captureOnce = () => {
    if (undoCaptured) return;
    undoCaptured = true;
    pushEdit3DUndoCheckpoint();
    if (opts && typeof opts.onStart === "function") opts.onStart();
  };
  const endSession = () => {
    undoCaptured = false;
    if (opts && typeof opts.onEnd === "function") opts.onEnd();
  };
  inp.addEventListener("pointerdown", captureOnce);
  inp.addEventListener("pointerup", endSession);
  inp.addEventListener("pointercancel", endSession);
  inp.onchange = endSession;
  inp.oninput = (e) => {
    captureOnce();
    let v = Number(e.target.value);
    if (finePos) {
      if (edit3dSnap) v = Math.round(v * 4) / 4;
      else v = Math.round(v * 100) / 100;
      v = clamp(v, Number(min), Number(max));
      if (String(v) !== e.target.value) inp.value = String(v);
    }
    out.textContent = fmt(v);
    updateFaderTrackFill(inp);
    onVal(v);
  };
  row.append(l, inp, out);
  row._inp = inp;
  row._out = out;
  row._fmt = fmt;
  return row;
}

function resolveEdit3DArrangeTargets(targetKey) {
  const key = targetKey || "sel";
  if (key === "sel") {
    const arr = Array.from(sel).filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length).sort((a, b) => a - b);
    return arr.length ? arr : (state.fx.length ? [getActiveIdx()] : []);
  }
  if (key === "beam") return getBeamIndicesSorted();
  if (key === "par") return getParIndicesSorted();
  if (key === "strobe") return getStrobeIndicesSorted();
  if (key === "all") return state.fx.map((_, i) => i);
  if (key.startsWith("grp:")) {
    const gid = key.slice(4);
    const grp = (state.customGroups || []).find((g) => g && g.id === gid);
    const rawList = grp ? (Array.isArray(grp.indices) ? grp.indices : (Array.isArray(grp.ids) ? grp.ids : null)) : null;
    if (!rawList) return [];
    const seen = new Set();
    const out = [];
    rawList.forEach((id) => {
      if (Number.isInteger(id) && id >= 0 && id < state.fx.length && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out;
  }
  return [];
}

function arrangeFixturesOnTruss(trussIdx, targetIndices) {
  const trs = state.stage.trusses || [];
  const tr = trs[trussIdx];
  const validTargets = Array.isArray(targetIndices)
    ? targetIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length)
    : [];
  if (!tr || !validTargets.length) return;
  const n = validTargets.length;
  const deckH = clamp(Number(state.stage.deckH) || 0, 0, 1.5);
  const trLen = Math.max(1.0, Number(tr.len) || 6.0);
  const endMargin = clamp(0.45 / Math.max(1.5, trLen), 0.06, 0.16);

  validTargets.forEach((fxIdx, rank) => {
    const f = state.fx[fxIdx];
    if (!f) return;
    let u;
    if (tr.shape === "tower") {
      u = n === 1 ? 1.0 : (0.45 + (rank / (n - 1)) * 0.55);
    } else if (tr.shape === "circle") {
      u = rank / n;
    } else {
      u = n === 1 ? 0.5 : (endMargin + (rank / (n - 1)) * (1 - 2 * endMargin));
    }
    const pt = samplePointOnTruss(tr, u);
    const isStanding = tr.shape === "tower"
      ? (u >= 0.92 || pt.y <= deckH + 1.05)
      : (pt.y < Math.max(1.6, deckH + 1.2));
    f.mount = isStanding ? "standing" : "hanging";
    f.x = pt.x;
    f.y = isStanding
      ? Number((pt.y + 0.08).toFixed(2))
      : Number(Math.max(0.25, pt.y - 0.16).toFixed(2));
    f.z = pt.z;
    if (f.type === "beam") aimFixtureAtPoint(f, f.x * 0.25, state.aimY + deckH, 0.5);
  });
  _notifyEdit3DPosCommit();
  syncFadersAndRig();
  showToast(`🧲 ${n} lampu disusun rapi mengikuti Truss T${trussIdx + 1}!`, "ok");
}

function renderEdit3DDrawerBody() {
  if (stageMode !== "edit") return;
  const body = $("#e3dDrawerBody");
  if (!body) return;
  body.innerHTML = "";
  clearEdit3DLiveSliderRefs();
  const st = state.stage;
  const stepPos = edit3dSnap ? 0.25 : 0.1;

  // === SUB-TAB 1: TRUSS MODULAR ===
  if (edit3dTab === "truss") {
    const trs = Array.isArray(st.trusses) ? st.trusses : (st.trusses = []);
    if (edit3dSelectedTrussIdx >= trs.length) edit3dSelectedTrussIdx = Math.max(0, trs.length - 1);

    // 6 Template Rigging 1-Klik
    const tplRow = document.createElement("div");
    tplRow.className = "flex flex-wrap items-center gap-1 pb-2 border-b t-line";
    tplRow.innerHTML = '<span class="text-[10px] font-bold uppercase t-mute mr-1">Template:</span>';
    [
      ["box4", "Box 4"], ["arch", "Lengkung"], ["circle", "Circle Halo"],
      ["vwing", "V-Wing"], ["tenda", "Tenda"], ["empty", "Kosong"]
    ].forEach(([k, txt]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-xs"; b.textContent = txt;
      b.onclick = () => {
        pushEdit3DUndoCheckpoint();
        st.trusses = makeDefaultTrusses(st.width, st.depth, st.trussH, k);
        if (k === "tenda" && st.roofType === "none") st.roofType = "arch";
        edit3dSelectedTrussIdx = 0;
        rebuildStageEnvironment();
        renderEdit3DDrawerBody();
      };
      tplRow.appendChild(b);
    });
    body.appendChild(tplRow);

    // Warna Rangka & CRUD Truss + Mirror X
    const actRow = document.createElement("div");
    actRow.className = "flex flex-wrap items-center gap-1 py-1.5 border-b t-line";

    const bCol = document.createElement("button");
    bCol.type = "button"; bCol.className = "btn btn-xs";
    bCol.textContent = st.trussColor === "black" ? "🎨 Hitam" : "🎨 Perak";
    bCol.onclick = () => {
      pushEdit3DUndoCheckpoint();
      st.trussColor = st.trussColor === "black" ? "silver" : "black";
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
    };

    const bAdd = document.createElement("button");
    bAdd.type = "button"; bAdd.className = "btn btn-xs btn-cyan"; bAdd.textContent = "+ Truss";
    bAdd.onclick = () => {
      if (trs.length >= MAX_TRUSSES) { showToast(`Maksimal ${MAX_TRUSSES} segmen truss.`, "warn"); return; }
      pushEdit3DUndoCheckpoint();
      trs.push(sanitizeTrussItem({ shape: "straight", x: 0, y: st.trussH, z: 0, len: Math.min(8, st.width - 1), archH: 1.5, yaw: 0, tilt: 0 }, trs.length));
      edit3dSelectedTrussIdx = trs.length - 1;
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
    };

    const bDup = document.createElement("button");
    bDup.type = "button"; bDup.className = "btn btn-xs"; bDup.textContent = "Duplikat";
    bDup.disabled = !trs.length;
    bDup.onclick = () => {
      if (!trs.length || trs.length >= MAX_TRUSSES) return;
      pushEdit3DUndoCheckpoint();
      const cur = trs[edit3dSelectedTrussIdx];
      trs.push(sanitizeTrussItem(Object.assign({}, cur, { id: "tr_" + Date.now(), z: clamp(cur.z + 1.0, -14, 14) }), trs.length));
      edit3dSelectedTrussIdx = trs.length - 1;
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
    };

    const bMir = document.createElement("button");
    bMir.type = "button"; bMir.className = "btn btn-xs btn-acc"; bMir.textContent = "⇄ Mirror X";
    bMir.disabled = !trs.length;
    bMir.title = "Duplikat simetris ke sisi berlawanan (-X, -Yaw)";
    bMir.onclick = () => {
      if (!trs.length || trs.length >= MAX_TRUSSES) { showToast(`Maksimal ${MAX_TRUSSES} segmen truss.`, "warn"); return; }
      pushEdit3DUndoCheckpoint();
      const cur = trs[edit3dSelectedTrussIdx];
      trs.push(sanitizeTrussItem(Object.assign({}, cur, {
        id: "tr_mir_" + Date.now(),
        x: Number((-cur.x).toFixed(2)),
        yaw: -cur.yaw
      }), trs.length));
      edit3dSelectedTrussIdx = trs.length - 1;
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
      showToast("⇄ Truss duplikat simetris (Mirror X) dibuat!", "ok");
    };

    const bDel = document.createElement("button");
    bDel.type = "button"; bDel.className = "btn btn-xs btn-danger ml-auto"; bDel.textContent = "× Hapus";
    bDel.disabled = !trs.length;
    bDel.onclick = () => {
      if (!trs.length) return;
      pushEdit3DUndoCheckpoint();
      trs.splice(edit3dSelectedTrussIdx, 1);
      edit3dSelectedTrussIdx = Math.max(0, edit3dSelectedTrussIdx - 1);
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
    };
    actRow.append(bCol, bAdd, bDup, bMir, bDel);
    body.appendChild(actRow);

    // Chip Selector T1..Tn
    const shapeShort = { straight: "Lurus", arch: "Lengkung", circle: "Circle", vwing: "V-Wing", tower: "Tiang" };
    const chipRow = document.createElement("div");
    chipRow.className = "flex flex-wrap gap-1 py-1.5";
    trs.forEach((t, idx) => {
      const c = document.createElement("button");
      c.type = "button"; c.className = "btn btn-xs";
      c.setAttribute("aria-pressed", String(idx === edit3dSelectedTrussIdx));
      c.textContent = `T${idx + 1}·${shapeShort[t.shape] || t.shape}`;
      c.onclick = () => { edit3dSelectedTrussIdx = idx; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
      chipRow.appendChild(c);
    });
    if (!trs.length) chipRow.innerHTML = '<span class="text-[11px] t-mute italic">Belum ada truss. Klik + Truss atau pilih Template di atas.</span>';
    body.appendChild(chipRow);

    // Controls for Active Truss
    const curTr = trs[edit3dSelectedTrussIdx];
    if (curTr) {
      const curIdx = edit3dSelectedTrussIdx;
      const shapeRow = document.createElement("div");
      shapeRow.className = "flex flex-wrap items-center gap-1 pb-2";
      [
        ["straight", "━ Lurus"], ["arch", "⌒ Lengkung"], ["circle", "◯ Lingkaran"],
        ["vwing", "∨ Sayap V"], ["tower", "┃ Tiang/Totem"]
      ].forEach(([sh, lbl]) => {
        const sb = document.createElement("button");
        sb.type = "button"; sb.className = "btn btn-xs";
        sb.setAttribute("aria-pressed", String(curTr.shape === sh));
        sb.textContent = lbl;
        sb.onclick = () => {
          pushEdit3DUndoCheckpoint();
          curTr.shape = sh;
          if (sh === "tower" && curTr.y > 2) curTr.y = Number(st.deckH || 0);
          else if (sh !== "tower" && curTr.y < 1) curTr.y = st.trussH;
          if (sh === "arch" && Math.abs(curTr.archH) < 0.3) curTr.archH = 1.8;
          if (sh === "vwing" && Math.abs(curTr.archH) < 0.3) curTr.archH = 1.4;
          rebuildStageEnvironment(); renderEdit3DDrawerBody();
        };
        shapeRow.appendChild(sb);
      });
      body.appendChild(shapeRow);

      const slWrap = document.createElement("div");
      slWrap.className = "space-y-1.5";
      const lenLbl = curTr.shape === "circle" ? "Diameter" : (curTr.shape === "tower" ? "Tinggi" : "Panjang");
      const trHudEnd = () => { if (typeof hideEdit3DDragHud === "function") hideEdit3DDragHud(950); };
      const rX = makeEdit3DSliderRow("Posisi X", -14, 14, stepPos, curTr.x, "m", (v) => {
        curTr.x = v;
        rebuildStageEnvironment();
        if (typeof showEdit3DManualHud === "function") showEdit3DManualHud("truss", curIdx, "x");
      }, false, { onEnd: trHudEnd, posCoord: true });
      const rY = makeEdit3DSliderRow("Tinggi Y", 0, 12, stepPos, curTr.y, "m", (v) => {
        curTr.y = v;
        rebuildStageEnvironment();
        if (typeof showEdit3DManualHud === "function") showEdit3DManualHud("truss", curIdx, "y");
      }, false, { onEnd: trHudEnd, posCoord: true });
      const rZ = makeEdit3DSliderRow("Posisi Z", -14, 14, stepPos, curTr.z, "m", (v) => {
        curTr.z = v;
        rebuildStageEnvironment();
        if (typeof showEdit3DManualHud === "function") showEdit3DManualHud("truss", curIdx, "z");
      }, false, { onEnd: trHudEnd, posCoord: true });

      edit3dLiveSliderRefs.kind = "truss";
      edit3dLiveSliderRefs.idx = curIdx;
      edit3dLiveSliderRefs.xInp = rX._inp; edit3dLiveSliderRefs.xOut = rX._out; edit3dLiveSliderRefs.xFmt = rX._fmt;
      edit3dLiveSliderRefs.yInp = rY._inp; edit3dLiveSliderRefs.yOut = rY._out; edit3dLiveSliderRefs.yFmt = rY._fmt;
      edit3dLiveSliderRefs.zInp = rZ._inp; edit3dLiveSliderRefs.zOut = rZ._out; edit3dLiveSliderRefs.zFmt = rZ._fmt;

      slWrap.append(
        rX, rY, rZ,
        makeEdit3DSliderRow(lenLbl, 1.0, 22.0, stepPos, curTr.len, "m", (v) => { curTr.len = v; rebuildStageEnvironment(); }, true)
      );
      if (curTr.shape === "arch" || curTr.shape === "vwing") {
        slWrap.append(
          makeEdit3DSliderRow(curTr.shape === "arch" ? "Lengkung" : "Sudut V (±)", curTr.shape === "arch" ? 0.4 : -3.5, 4.5, 0.1, curTr.archH, "m", (v) => { curTr.archH = v; rebuildStageEnvironment(); }, true)
        );
      }
      if (curTr.shape !== "tower") {
        slWrap.append(
          makeEdit3DSliderRow("Putar Yaw", -180, 180, 5, curTr.yaw, "°", (v) => { curTr.yaw = v; rebuildStageEnvironment(); }),
          makeEdit3DSliderRow("Miring Tilt", -45, 45, 1, curTr.tilt, "°", (v) => { curTr.tilt = v; rebuildStageEnvironment(); })
        );
      }
      body.appendChild(slWrap);
    }

    // Preset Panggung Pribadi (Save / Load / Delete)
    const prRow = document.createElement("div");
    prRow.className = "flex flex-wrap items-center gap-1.5 pt-2 mt-2 border-t t-line";
    const prSel = document.createElement("select");
    prSel.className = "inp inp-sm flex-1 min-w-[120px] text-[11px]";
    const prs = Array.isArray(state.stagePresets) ? state.stagePresets : (state.stagePresets = []);
    if (!prs.length) prSel.add(new Option("Belum ada preset panggung pribadi", ""));
    else prs.forEach((p) => prSel.add(new Option(`★ ${p.name} (${p.stage.width}×${p.stage.depth}m)`, p.id)));

    const bLoadPr = document.createElement("button");
    bLoadPr.type = "button"; bLoadPr.className = "btn btn-xs btn-cyan"; bLoadPr.textContent = "Muat";
    bLoadPr.disabled = !prs.length;
    bLoadPr.onclick = () => {
      const hit = prs.find((p) => p.id === prSel.value);
      if (!hit) return;
      pushEdit3DUndoCheckpoint();
      state.stage = sanitizeStageData(JSON.parse(JSON.stringify(hit.stage)));
      edit3dSelectedTrussIdx = 0;
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
      showToast(`Preset panggung "${hit.name}" dimuat!`, "ok");
    };

    const bSavePr = document.createElement("button");
    bSavePr.type = "button"; bSavePr.className = "btn btn-xs"; bSavePr.textContent = "+ Simpan Preset";
    bSavePr.onclick = () => {
      const nm = prompt("Simpan bentuk panggung & truss ini sebagai preset:", `Panggung ${st.width}×${st.depth}m`);
      if (!nm || !nm.trim()) return;
      prs.push({ id: "sp_" + Date.now(), name: nm.trim().slice(0, 28), stage: sanitizeStageData(JSON.parse(JSON.stringify(state.stage))) });
      if (prs.length > 12) prs.shift();
      renderEdit3DDrawerBody();
      showToast(`★ Preset "${nm.trim()}" disimpan!`, "ok");
    };

    const bDelPr = document.createElement("button");
    bDelPr.type = "button"; bDelPr.className = "btn btn-xs btn-danger"; bDelPr.textContent = "×";
    bDelPr.disabled = !prs.length;
    bDelPr.onclick = () => {
      const idx = prs.findIndex((p) => p.id === prSel.value);
      if (idx >= 0) { prs.splice(idx, 1); renderEdit3DDrawerBody(); }
    };
    prRow.append(prSel, bLoadPr, bSavePr, bDelPr);
    body.appendChild(prRow);
    return;
  }

  // === SUB-TAB 2: PANGGUNG, DECK, ATAP & BATAS KELILING ===
  if (edit3dTab === "stage") {
    const wrap = document.createElement("div");
    wrap.className = "space-y-2";
    wrap.append(
      makeEdit3DSliderRow("Lebar (X)", 3, 24, 0.5, st.width, "m", (v) => { st.width = v; rebuildStageEnvironment(); }),
      makeEdit3DSliderRow("Dalam (Z)", 3, 20, 0.5, st.depth, "m", (v) => { st.depth = v; rebuildStageEnvironment(); }),
      makeEdit3DSliderRow("Tinggi Truss", 2.5, 12, 0.25, st.trussH, "m", (v) => { st.trussH = v; rebuildStageEnvironment(); }),
      makeEdit3DSliderRow("Tinggi Deck", 0, 1.5, 0.1, st.deckH || 0, "m", (v) => { st.deckH = v; rebuildStageEnvironment(); }, true)
    );

    const optRow = document.createElement("div");
    optRow.className = "grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t t-line text-[11px]";

    const cwLbl = document.createElement("label");
    cwLbl.className = "flex items-center gap-1.5 px-2 py-1 rounded-lg t-bg border t-line cursor-pointer";
    const cwChk = document.createElement("input");
    cwChk.type = "checkbox"; cwChk.checked = !!st.catwalk; cwChk.className = "accent-amber-400";
    cwChk.onchange = (e) => { pushEdit3DUndoCheckpoint(); st.catwalk = e.target.checked; rebuildStageEnvironment(); };
    cwLbl.append(cwChk, document.createTextNode("Catwalk (T)"));

    const flSel = document.createElement("select");
    flSel.className = "inp inp-sm text-[11px]";
    [["grid", "Lantai: Grid"], ["matte", "Lantai: Doff"], ["reflective", "Lantai: Reflektif"]].forEach(([v, t]) => flSel.add(new Option(t, v)));
    flSel.value = st.floorStyle || "grid";
    flSel.onchange = (e) => { pushEdit3DUndoCheckpoint(); st.floorStyle = e.target.value; rebuildStageEnvironment(); };

    const rfSel = document.createElement("select");
    rfSel.className = "inp inp-sm text-[11px]";
    [["none", "Atap: Mati"], ["flat", "Atap: Datar"], ["arch", "Atap: Lengkung"]].forEach(([v, t]) => rfSel.add(new Option(t, v)));
    rfSel.value = st.roofType || "none";
    rfSel.onchange = (e) => { pushEdit3DUndoCheckpoint(); st.roofType = e.target.value; rebuildStageEnvironment(); };

    const qSel = document.createElement("select");
    qSel.className = "inp inp-sm text-[11px]";
    [["low", "3D: Hemat"], ["med", "3D: Standar"], ["high", "3D: Ultra"]].forEach(([v, t]) => qSel.add(new Option(t, v)));
    qSel.value = st.quality3d || "med";
    qSel.onchange = (e) => { st.quality3d = e.target.value; applyQuality3D(); };

    optRow.append(cwLbl, flSel, rfSel, qSel);
    wrap.appendChild(optRow);

    // Batas Ruangan Keliling (ON/OFF Manual)
    const enc = st.enclosure || (st.enclosure = { enabled: false, pad: 3.5, height: 8.5 });
    const encBox = document.createElement("div");
    encBox.className = "p-2 rounded-lg t-bg border t-line space-y-1.5";
    const encHead = document.createElement("label");
    encHead.className = "flex items-center justify-between gap-2 text-[11px] font-bold cursor-pointer";
    const encChk = document.createElement("input");
    encChk.type = "checkbox"; encChk.checked = !!enc.enabled; encChk.className = "accent-amber-400";
    encChk.onchange = (e) => { pushEdit3DUndoCheckpoint(); enc.enabled = e.target.checked; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
    const encLeft = document.createElement("span");
    encLeft.className = "inline-flex items-center gap-1.5";
    encLeft.append(encChk, document.createTextNode("🧱 Batas Ruangan Keliling (Sinar tidak tembus keluar)"));
    encHead.appendChild(encLeft);
    encBox.appendChild(encHead);
    if (enc.enabled) {
      encBox.append(
        makeEdit3DSliderRow("Jarak Dinding", 1.0, 12.0, 0.5, enc.pad, "m", (v) => { enc.pad = v; rebuildStageEnvironment(); }, true),
        makeEdit3DSliderRow("Tinggi Plafon", 4.0, 16.0, 0.5, enc.height, "m", (v) => { enc.height = v; rebuildStageEnvironment(); }, true)
      );
    }
    wrap.appendChild(encBox);
    body.appendChild(wrap);
    return;
  }

  // === SUB-TAB 3: BACKDROP & PROPERTI ===
  if (edit3dTab === "props") {
    const wrap = document.createElement("div");
    wrap.className = "space-y-2 text-[11px]";

    const bdRow = document.createElement("div");
    bdRow.className = "flex flex-wrap items-center gap-1.5";
    bdRow.innerHTML = '<span class="t-mute font-semibold">Backdrop (-Z):</span>';
    [["none", "Kosong"], ["curtain", "Tirai Hitam"], ["led", "📺 LED Videotron"]].forEach(([k, txt]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-xs";
      b.setAttribute("aria-pressed", String(st.backdrop === k));
      b.textContent = txt;
      b.onclick = () => { pushEdit3DUndoCheckpoint(); st.backdrop = k; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
      bdRow.appendChild(b);
    });
    wrap.appendChild(bdRow);

    if (st.backdrop === "led") {
      wrap.appendChild(makeEdit3DSliderRow("Terang LED", 0, 100, 5, st.backdropBri ?? 35, "%", (v) => { st.backdropBri = v; rebuildStageEnvironment(); }, true));
    }

    const chkRow = document.createElement("div");
    chkRow.className = "flex flex-wrap items-center gap-2 pt-1.5 border-t t-line";
    const mkChk = (txt, checked, cb) => {
      const l = document.createElement("label");
      l.className = "inline-flex items-center gap-1.5 px-2 py-1 rounded-lg t-bg border t-line cursor-pointer";
      const c = document.createElement("input");
      c.type = "checkbox"; c.checked = !!checked; c.className = "accent-amber-400";
      c.onchange = (e) => { pushEdit3DUndoCheckpoint(); cb(e.target.checked); rebuildStageEnvironment(); };
      l.append(c, document.createTextNode(txt));
      return l;
    };
    chkRow.append(
      mkChk("Wing Kiri–Kanan", st.wings, (v) => { st.wings = v; }),
      mkChk("Subwoofer & Line Array", st.speakers, (v) => { st.speakers = v; })
    );
    wrap.appendChild(chkRow);

    const hRow = document.createElement("div");
    hRow.className = "flex flex-wrap items-center gap-1.5 pt-1.5 border-t t-line";
    hRow.innerHTML = '<span class="t-mute font-semibold">Siluet 1.7m:</span>';
    [0, 1, 3, 5].forEach((n) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-xs";
      b.setAttribute("aria-pressed", String((st.humanCount ?? 1) === n));
      b.textContent = n === 0 ? "Mati" : `${n} Orang`;
      b.onclick = () => { pushEdit3DUndoCheckpoint(); st.humanCount = n; st.showHuman = n > 0; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
      hRow.appendChild(b);
    });
    wrap.appendChild(hRow);

    const pRow = document.createElement("div");
    pRow.className = "flex flex-wrap items-center gap-1.5 pt-1.5 border-t t-line";
    pRow.innerHTML = '<span class="t-mute font-semibold">Properti Tengah:</span>';
    [["none", "Polos"], ["dj", "🎧 Booth DJ"], ["band", "🎸 Set Band"]].forEach(([k, txt]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-xs";
      b.setAttribute("aria-pressed", String((st.propMode || "none") === k));
      b.textContent = txt;
      b.onclick = () => { pushEdit3DUndoCheckpoint(); st.propMode = k; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
      pRow.appendChild(b);
    });
    wrap.appendChild(pRow);

    body.appendChild(wrap);
    return;
  }

  // === SUB-TAB 4: TATA LETAK LAMPU PRO & AUTO-SUSUN FLEKSIBEL KE TRUSS ===
  const wrap = document.createElement("div");
  wrap.className = "space-y-2";

  const fxRow = document.createElement("div");
  fxRow.className = "flex flex-wrap gap-1";
  state.fx.forEach((f, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn btn-xs";
    b.setAttribute("aria-pressed", String(sel.has(i)));
    b.textContent = `L${i + 1}·${TYPE_META[f.type].short}`;
    b.onclick = () => { sel = new Set([i]); syncSelectionUI(); renderEdit3DDrawerBody(); };
    fxRow.appendChild(b);
  });
  wrap.appendChild(fxRow);

  const actIdx = getActiveIdx();
  const f = state.fx[actIdx];
  if (f) {
    const fxHudEnd = () => {
      _notifyEdit3DPosCommit();
      if (typeof hideEdit3DDragHud === "function") hideEdit3DDragHud(950);
    };
    const rFxX = makeEdit3DSliderRow(`L${actIdx + 1} Posisi X`, -(st.width / 2 + 2), st.width / 2 + 2, stepPos, f.x, "m", (v) => {
      f.x = v;
      if (typeof showEdit3DManualHud === "function") showEdit3DManualHud("fx", actIdx, "x");
    }, false, { onEnd: fxHudEnd, posCoord: true });
    const rFxY = makeEdit3DSliderRow(`L${actIdx + 1} Tinggi Y`, 0.2, st.trussH + 3, stepPos, f.y, "m", (v) => {
      f.y = v;
      if (typeof showEdit3DManualHud === "function") showEdit3DManualHud("fx", actIdx, "y");
    }, false, { onEnd: fxHudEnd, posCoord: true });
    const rFxZ = makeEdit3DSliderRow(`L${actIdx + 1} Posisi Z`, -(st.depth / 2 + 2), st.depth / 2 + 2, stepPos, f.z, "m", (v) => {
      f.z = v;
      if (typeof showEdit3DManualHud === "function") showEdit3DManualHud("fx", actIdx, "z");
    }, false, { onEnd: fxHudEnd, posCoord: true });
    wrap.append(rFxX, rFxY, rFxZ);

    const mRow = document.createElement("div");
    mRow.className = "flex flex-wrap items-center gap-1.5 pt-1 border-t t-line text-[11px]";
    const bMnt = document.createElement("button");
    bMnt.type = "button"; bMnt.className = "btn btn-xs";
    bMnt.textContent = f.mount === "standing" ? "⬆ Berdiri" : "⬇ Gantung";
    bMnt.onclick = () => {
      pushEdit3DUndoCheckpoint();
      f.mount = f.mount === "standing" ? "hanging" : "standing";
      if (f.mount === "standing" && f.y > 2.5) f.y = Number((st.deckH + 0.15).toFixed(2));
      else if (f.mount === "hanging" && f.y < 1.5) f.y = Number((st.trussH - 0.15).toFixed(2));
      _notifyEdit3DPosCommit();
      renderEdit3DDrawerBody();
    };

    edit3dLiveSliderRefs.kind = "fx";
    edit3dLiveSliderRefs.idx = actIdx;
    edit3dLiveSliderRefs.xInp = rFxX._inp; edit3dLiveSliderRefs.xOut = rFxX._out; edit3dLiveSliderRefs.xFmt = rFxX._fmt;
    edit3dLiveSliderRefs.yInp = rFxY._inp; edit3dLiveSliderRefs.yOut = rFxY._out; edit3dLiveSliderRefs.yFmt = rFxY._fmt;
    edit3dLiveSliderRefs.zInp = rFxZ._inp; edit3dLiveSliderRefs.zOut = rFxZ._out; edit3dLiveSliderRefs.zFmt = rFxZ._fmt;
    edit3dLiveSliderRefs.mountBtn = bMnt;

    const ySel = document.createElement("select");
    ySel.className = "inp inp-sm font-mono text-[11px]";
    [0, 90, 180, 270].forEach((deg) => ySel.add(new Option(`Yaw ${deg}°`, String(deg))));
    ySel.value = String(f.baseYaw || 0);
    ySel.onchange = (e) => {
      pushEdit3DUndoCheckpoint();
      f.baseYaw = Number(e.target.value) || 0;
      _notifyEdit3DPosCommit();
    };

    const invLbl = document.createElement("label");
    invLbl.className = "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md t-bg border t-line cursor-pointer text-[10.5px]";
    invLbl.title = "Saat Mirror X pada Beam, otomatis balik invertPan agar gerakan kiri-kanan simetris";
    const invChk = document.createElement("input");
    invChk.id = "chkE3dMirrorInvPan";
    invChk.type = "checkbox";
    invChk.checked = !!edit3dMirrorAutoInvertPan;
    invChk.className = "accent-amber-400";
    invChk.onchange = (e) => { edit3dMirrorAutoInvertPan = !!e.target.checked; };
    invLbl.append(invChk, document.createTextNode("Auto Invert Pan"));

    const bMirFx = document.createElement("button");
    bMirFx.id = "btnE3dMirrorFx";
    bMirFx.type = "button"; bMirFx.className = "btn btn-xs btn-acc ml-auto";
    bMirFx.textContent = "⇄ Mirror X (+Lampu)";
    bMirFx.title = "Duplikat lampu ini secara simetris di sisi kanan/kiri (-X, cermin Yaw & opsi Auto Invert Pan)";
    bMirFx.onclick = () => {
      const capM = getRigCapacitySummary();
      const needM = getFixtureBlockSize(f);
      const fp = getFixtureFootprint(f);
      if (state.fx.length >= MAX_FIXTURES || capM.usedCh + needM > capM.maxCh) {
        showToast(`Kapasitas blok DMX penuh (${capM.usedCh}/${capM.maxCh} Ch, maks ${MAX_FIXTURES} lampu). Naikkan batas channel di Tab DMX.`, "warn");
        return;
      }
      const nextAddr = typeof findNextFreeDmxAddr === "function"
        ? findNextFreeDmxAddr(fp, 1, state.maxCh)
        : 0;
      const addrConflict = !nextAddr || (nextAddr + fp - 1 > state.maxCh) || state.fx.some((x) => {
        const s = Math.max(1, Number(x.addr) || 1);
        const e = s + getFixtureFootprint(x) - 1;
        return nextAddr <= e && (nextAddr + fp - 1) >= s;
      });
      if (addrConflict) {
        showToast(`Tidak ada alamat DMX kosong untuk ${fp} Ch di batas ${state.maxCh} Ch.`, "warn");
        return;
      }

      pushEdit3DUndoCheckpoint();
      const origBaseYaw = ((Number(f.baseYaw) || 0) % 360 + 360) % 360;
      const mirBaseYaw = (360 - origBaseYaw) % 360;
      const mirHeadYaw = f.headYaw ? -Number(f.headYaw) : 0;
      const nextInvertPan = (f.type === "beam" && edit3dMirrorAutoInvertPan) ? !f.invertPan : !!f.invertPan;
      const twin = Object.assign({}, f, {
        x: Number((-f.x).toFixed(2)),
        baseYaw: mirBaseYaw,
        headYaw: mirHeadYaw,
        invertPan: nextInvertPan,
        addr: nextAddr,
        rawCh: Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : new Array(16).fill(0)
      });
      state.fx.push(twin);
      const newIdx = state.fx.length - 1;
      const cloneMirState = (srcSt) => srcSt
        ? Object.assign({}, srcSt, Array.isArray(srcSt.rawCh) ? { rawCh: srcSt.rawCh.slice(0, 32) } : {})
        : makeFixtureState(twin);
      state.cues.forEach((q) => q.state.push(cloneMirState(q.state[actIdx])));
      state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((stItem) => stItem.state.push(cloneMirState(stItem.state[actIdx])))));
      if (state.customLooks && typeof state.customLooks === "object") {
        Object.values(state.customLooks).forEach((lk) => {
          if (lk && Array.isArray(lk.state)) lk.state.push(cloneMirState(lk.state[actIdx]));
        });
      }
      cueDraftSteps.forEach((stItem) => { if (Array.isArray(stItem.state)) stItem.state.push(makeFixtureState(twin)); });
      sel = new Set([newIdx]);

      if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("add", [newIdx]);
      if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
      if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
      if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
      if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
      if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
      if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
      if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
      if (typeof invalidateDmxLabelCache === "function") invalidateDmxLabelCache();
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();

      rebuild3D();
      syncSelectionUI();
      renderEdit3DDrawerBody();
      const invTxt = (f.type === "beam" && edit3dMirrorAutoInvertPan) ? ` · InvPan:${twin.invertPan ? "ON" : "OFF"}` : "";
      showToast(`⇄ L${state.fx.length} duplikat simetris (X=${twin.x}m, Yaw ${twin.baseYaw}°${invTxt}, Ch ${twin.addr}) ditambahkan!`, "ok");
    };
    mRow.append(bMnt, ySel, invLbl, bMirFx);
    wrap.appendChild(mRow);
  }

  // Auto-Susun Lampu Fleksibel (Lampu Aktif / Tipe / Semua / Custom Group) ke Truss Aktif
  const trs = st.trusses || [];
  const snapRow = document.createElement("div");
  snapRow.className = "flex flex-wrap items-center gap-1.5 pt-1.5 border-t t-line";

  const trSel = document.createElement("select");
  trSel.id = "e3dArrangeTrussSel";
  trSel.className = "inp inp-sm flex-1 min-w-[104px] text-[11px]";
  if (!trs.length) trSel.add(new Option("Belum ada Truss", ""));
  else trs.forEach((t, idx) => trSel.add(new Option(`T${idx + 1} · ${t.shape.toUpperCase()} (${t.len}m)`, String(idx))));
  if (trs.length) trSel.value = String(clamp(edit3dSelectedTrussIdx, 0, trs.length - 1));
  trSel.onchange = (e) => { edit3dSelectedTrussIdx = Number(e.target.value) || 0; rebuildStageEnvironment(); };

  const tgtSel = document.createElement("select");
  tgtSel.id = "e3dArrangeTargetSel";
  tgtSel.className = "inp inp-sm flex-1 min-w-[116px] text-[11px]";
  const beams = getBeamIndicesSorted();
  const pars = getParIndicesSorted();
  const strobes = getStrobeIndicesSorted();
  tgtSel.add(new Option(sel.size > 1 ? `Lampu Terpilih (${sel.size})` : `Lampu Aktif (L${actIdx + 1})`, "sel"));
  tgtSel.add(new Option(`Semua Beam (${beams.length})`, "beam"));
  tgtSel.add(new Option(`Semua Par (${pars.length})`, "par"));
  tgtSel.add(new Option(`Semua Strobe (${strobes.length})`, "strobe"));
  tgtSel.add(new Option(`Semua Lampu (${state.fx.length})`, "all"));
  (state.customGroups || []).forEach((g) => {
    if (!g || !g.id) return;
    const rawList = Array.isArray(g.indices) ? g.indices : (Array.isArray(g.ids) ? g.ids : []);
    const cnt = rawList.filter((id) => Number.isInteger(id) && id >= 0 && id < state.fx.length).length;
    if (cnt > 0) tgtSel.add(new Option(`Grup: ${g.name || g.id} (${cnt})`, `grp:${g.id}`));
  });
  const hasPrevTgt = Array.from(tgtSel.options).some((op) => op.value === edit3dArrangeTarget);
  if (!hasPrevTgt) edit3dArrangeTarget = "sel";
  tgtSel.value = edit3dArrangeTarget;
  tgtSel.onchange = (e) => { edit3dArrangeTarget = e.target.value || "sel"; };

  const bSnapGo = document.createElement("button");
  bSnapGo.id = "btnE3dArrangeGo";
  bSnapGo.type = "button"; bSnapGo.className = "btn btn-xs btn-cyan font-semibold";
  bSnapGo.textContent = "🧲 Susun ke Truss";
  bSnapGo.disabled = !trs.length;
  bSnapGo.onclick = () => {
    const targets = resolveEdit3DArrangeTargets(tgtSel.value);
    if (!targets.length) { showToast("Target lampu kosong.", "warn"); return; }
    pushEdit3DUndoCheckpoint();
    arrangeFixturesOnTruss(Number(trSel.value) || 0, targets);
    renderEdit3DDrawerBody();
  };

  snapRow.append(trSel, tgtSel, bSnapGo);
  wrap.appendChild(snapRow);

  body.appendChild(wrap);
}
