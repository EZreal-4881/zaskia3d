"use strict";
/* ============================================================================
   Zaskia3D — 12a-ui-shell.js: Core UI Shell, Navigation, Master Bar, Selection & Shared UI State
   ============================================================================ */
let renderedFaderMode = "";

// Cache indikator bentrok/overflow DMX inline di Tab Rig (dihitung ulang hanya saat signature berubah)
let _rigDmxSig = "";
let _rigConflictSet = new Set();
let _rigOverflowSet = new Set();

let faderUiDirty = true;
let rigUiDirty = true;
let headerMenuOpen = false;
let masterBarCollapsed = false;
const MASTER_BAR_COLLAPSE_CARD_KEY = "__masterBar__";

function isHeaderMenuOpen() {
  return !!headerMenuOpen;
}

function syncHeaderMenuIndicator() {
  const dot = $("#headerMenuDot");
  if (!dot) return;
  const audioBar = $("#audioBarWrap");
  const audioOpen = !!(audioBar && !audioBar.classList.contains("hidden"));
  const active = !!(pause3D || audioOpen);
  dot.classList.toggle("hidden", !active);
}

function setHeaderMenuOpen(open) {
  const isFullLock = typeof lockMode !== "undefined" && lockMode === "full";
  const next = !!open && !isFullLock;
  headerMenuOpen = next;
  const pop = $("#headerMenuPopover");
  if (pop) pop.classList.toggle("hidden", !next);
  const btn = $("#btnHeaderMenu");
  if (btn) {
    btn.setAttribute("aria-expanded", String(next));
    btn.setAttribute("aria-pressed", String(next));
  }
  syncHeaderMenuIndicator();
  return next;
}

function closeHeaderMenu() {
  const pop = $("#headerMenuPopover");
  if (headerMenuOpen || (pop && !pop.classList.contains("hidden"))) {
    setHeaderMenuOpen(false);
  }
}

function toggleHeaderMenu() {
  return setHeaderMenuOpen(!headerMenuOpen);
}

function isMasterBarCollapsed() {
  return !!masterBarCollapsed;
}

function syncMasterBarMiniSummary() {
  const el = $("#masterBarMiniSummary");
  if (!el) return;
  const bpmVal = Math.round(Number((state && state.bpm) || 120));
  const isBo = typeof blackout !== "undefined" && !!blackout;
  const isFrz = typeof fxFrozen !== "undefined" && !!fxFrozen;
  const dimVal = typeof masterDim !== "undefined" ? Math.round(Number(masterDim) || 0) : 100;
  const txt = isBo
    ? `⛔ BLACKOUT · ${bpmVal} BPM`
    : `${dimVal}% · ${bpmVal} BPM${isFrz ? " · ❄" : ""}`;
  if (el.textContent !== txt) el.textContent = txt;
  el.classList.toggle("is-bo", isBo);
}

function setMasterBarCollapsed(collapsed, save = true) {
  masterBarCollapsed = !!collapsed;
  const wrap = $("#masterBarWrap");
  const body = $("#masterBarBody");
  const btn = $("#btnMasterBarFold");
  if (wrap) wrap.classList.toggle("is-collapsed", masterBarCollapsed);
  if (body) body.classList.toggle("hidden", masterBarCollapsed);
  if (btn) {
    btn.textContent = masterBarCollapsed ? "▾" : "▴";
    btn.setAttribute("aria-expanded", String(!masterBarCollapsed));
    btn.title = masterBarCollapsed ? "Buka Master Bar" : "Lipat Master Bar";
  }
  syncMasterBarMiniSummary();
  syncActiveHoldStatusStrip();
  if (save) {
    try {
      if (typeof collapsedCardsMap === "object" && collapsedCardsMap) {
        if (masterBarCollapsed) collapsedCardsMap[MASTER_BAR_COLLAPSE_CARD_KEY] = true;
        else delete collapsedCardsMap[MASTER_BAR_COLLAPSE_CARD_KEY];
        if (typeof saveCollapsedCards === "function") saveCollapsedCards();
      } else if (typeof CARD_COLLAPSE_KEY === "string") {
        let map = {};
        try { map = JSON.parse(localStorage.getItem(CARD_COLLAPSE_KEY) || "{}") || {}; } catch (_) { map = {}; }
        if (masterBarCollapsed) map[MASTER_BAR_COLLAPSE_CARD_KEY] = true;
        else delete map[MASTER_BAR_COLLAPSE_CARD_KEY];
        localStorage.setItem(CARD_COLLAPSE_KEY, JSON.stringify(map));
      }
    } catch (e) {}
  }
  if (typeof fitCanvas === "function") setTimeout(fitCanvas, 50);
  return masterBarCollapsed;
}

function toggleMasterBarCollapsed() {
  if (typeof lockMode !== "undefined" && lockMode === "full") return masterBarCollapsed;
  return setMasterBarCollapsed(!masterBarCollapsed, true);
}

function initMasterBarCollapse() {
  let saved = false;
  try {
    if (typeof collapsedCardsMap === "object" && collapsedCardsMap && Object.prototype.hasOwnProperty.call(collapsedCardsMap, MASTER_BAR_COLLAPSE_CARD_KEY)) {
      saved = !!collapsedCardsMap[MASTER_BAR_COLLAPSE_CARD_KEY];
    } else if (typeof CARD_COLLAPSE_KEY === "string") {
      const raw = localStorage.getItem(CARD_COLLAPSE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) || {};
        saved = !!parsed[MASTER_BAR_COLLAPSE_CARD_KEY];
      }
    }
  } catch (e) { saved = false; }
  setMasterBarCollapsed(saved, false);
}

/* ============================================================================
   13. UI BUILDERS & SYNCHRONIZERS
   ============================================================================ */
function switchTab(tabName) {
  if (tabName === "test" && liveLocked) {
    showToast("🔒 Tab Test terkunci saat Live Lock aktif. Tahan tombol 🔒 1.5 dtk untuk membuka.", "warn");
    return;
  }
  if (activeTab !== tabName && typeof releaseAllMomentaryTouchAndSlots === "function") {
    releaseAllMomentaryTouchAndSlots();
  }
  if (activeTab !== tabName && typeof cancelLayout2dGesture === "function") {
    cancelLayout2dGesture();
  }
  activeTab = tabName;
  $$(".tab-btn").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tabName)));
  $$(".tab-panel").forEach((p) => p.classList.toggle("hidden", p.id !== "panel-" + tabName));
  const sc = $("#ctrlScroll");
  if (sc) sc.scrollTop = 0;
  if (tabName !== "indikator") {
    if (typeof ramMonitorActive !== "undefined" && ramMonitorActive) stopRamMonitor(true);
    if (typeof unmountKeyboardTesterUI === "function") unmountKeyboardTesterUI();
  }
  if (tabName !== "custom") {
    if (typeof cancelKbdLearn === "function") cancelKbdLearn();
    if (typeof onLeaveCustomTab === "function") onLeaveCustomTab();
    if (typeof setCustomLayerDrawerOpen === "function") setCustomLayerDrawerOpen(false);
  }
  if (tabName !== "cue" && typeof clearEditStepPreview === "function") {
    clearEditStepPreview();
  }
  if (tabName !== "rig" && typeof rigCalTest !== "undefined" && rigCalTest.active) {
    rigCalTest.active = false;
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
  }
  if (tabName === "indikator") {
    renderIndikatorTab(true);
    if (typeof syncIndHealthFlipUI === "function") syncIndHealthFlipUI();
    if (typeof checkAppPermissionsUI === "function") checkAppPermissionsUI(false);
  } else if (tabName === "custom") {
    renderCustomBoard();
    if (typeof syncCustomKbdStatusUI === "function") syncCustomKbdStatusUI();
    if (typeof syncCustomLayerBadgeAndDrawer === "function") syncCustomLayerBadgeAndDrawer(true);
  } else if (tabName === "ai") {
    syncAiDirectorUI();
    syncAiGenUI();
  } else if (tabName === "live") {
    if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
    if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  } else if (tabName === "ctrl") {
    if (faderUiDirty) syncFadersAndRig();
    if (typeof syncFaderProUI === "function") syncFaderProUI();
  } else if (tabName === "fx") {
    syncPatternUI();
    syncChaseUI();
    if (typeof syncPhaserUI === "function") syncPhaserUI();
    if (typeof syncPixelMapUI === "function") syncPixelMapUI();
    if (typeof drawFxMiniPath2D === "function") { fxLast2dDrawMs = 0; drawFxMiniPath2D(activeNowSec); }
  } else if (tabName === "cue") {
    renderCueList();
    syncCueMibUI(false);
    if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  } else if (tabName === "rig") {
    if (rigUiDirty) syncFadersAndRig();
    if (typeof syncRigProUI === "function") syncRigProUI();
    refreshZaskiaFolderList("Rig", "#rigFolderList");
  } else if (tabName === "dmx") {
    if (typeof syncDmxProUI === "function") syncDmxProUI();
    else renderDMX(true);
    if (typeof syncEsp32ControlUI === "function") syncEsp32ControlUI();
    refreshZaskiaFolderList("Proyek", "#folderProyekList");
  } else if (tabName === "test") {
    renderTestRawUI();
  }
  if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive() && typeof refreshMidiMapBadges === "function") {
    refreshMidiMapBadges();
  }
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
}

function updateHeaderMeta() {
  const el = $("#headerMeta");
  if (!el) return;
  const brandCounts = new Map();
  state.fx.forEach((f) => {
    const nm = getProfileShortName(getFixtureProfile(f));
    brandCounts.set(nm, (brandCounts.get(nm) || 0) + 1);
  });
  const parts = Array.from(brandCounts.entries()).slice(0, 3).map(([nm, cnt]) => `${cnt}× ${nm}`);
  if (brandCounts.size > 3) parts.push(`+${brandCounts.size - 3}`);
  el.textContent = `${parts.join(" + ")} · ${state.maxCh} Ch`;
}

function buildStaticUI() {
  renderColorSwatches();
  renderPresetLibraryUI();
  renderProfileEditor();
  renderAutoShowTimeline();
}

function syncSelectionUI() {
  const validSel = new Set();
  sel.forEach((i) => { if (i >= 0 && i < state.fx.length) validSel.add(i); });
  if (!validSel.size && state.fx.length > 0) validSel.add(0);
  sel = validSel;

  $("#selCountTxt").textContent = String(sel.size);
  const rigCap = getRigCapacitySummary();
  if ($("#rigCountLabel")) {
    $("#rigCountLabel").textContent = `${rigCap.count} Unit · ${rigCap.usedCh}/${rigCap.maxCh} Ch`;
    $("#rigCountLabel").className = "ind-status-pill font-mono" + (rigCap.usedCh > rigCap.maxCh ? " is-bad" : (rigCap.remCh < 16 ? " is-warn" : " is-ok"));
  }

  // Filter Pilih Lampu per Merek/Profil (otomatis tampil di Tab Fader)
  const brandHost = $("#profileFilterChips");
  if (brandHost) {
    brandHost.innerHTML = "";
    const byProf = new Map();
    state.fx.forEach((f, i) => {
      const p = getFixtureProfile(f);
      if (!byProf.has(p.id)) byProf.set(p.id, { prof: p, indices: [] });
      byProf.get(p.id).indices.push(i);
    });
    byProf.forEach(({ prof, indices }, pid) => {
      const b = document.createElement("button");
      b.type = "button";
      const allSel = indices.length > 0 && indices.every((idx) => sel.has(idx)) && sel.size === indices.length;
      b.className = "btn btn-xs";
      b.setAttribute("aria-pressed", String(allSel));
      b.dataset.pinKey = "profq:" + pid;
      b.dataset.pinLabel = "Pilih " + getProfileShortName(prof);
      b.textContent = `${getProfileShortName(prof)} (${indices.length})`;
      b.onclick = () => {
        sel = new Set(indices);
        renderedFaderMode = "";
        renderColorSwatches();
        syncSelectionUI();
        syncFadersAndRig();
      };
      brandHost.appendChild(b);
    });
  }

  // Grup Lampu Bebas (Custom Groups — pinnable ke Tab Custom!)
  const grpHost = $("#customGroupChips");
  if (grpHost) {
    grpHost.innerHTML = "";
    (state.customGroups || []).forEach((grp, gIdx) => {
      const wrap = document.createElement("span");
      wrap.className = "inline-flex items-center rounded-lg overflow-hidden border t-line";
      const b = document.createElement("button");
      b.type = "button";
      const isAct = grp.indices.length > 0 && grp.indices.every((idx) => sel.has(idx)) && sel.size === grp.indices.length;
      b.className = "btn btn-xs border-0 rounded-none";
      b.setAttribute("aria-pressed", String(isAct));
      b.dataset.pinKey = "fxgrp:" + grp.id;
      b.dataset.pinLabel = "★ " + grp.name;
      b.textContent = `★ ${grp.name} (${grp.indices.length})`;
      b.onclick = () => {
        const valid = grp.indices.filter((idx) => state.fx[idx]);
        if (!valid.length) return;
        sel = new Set(valid);
        renderedFaderMode = "";
        renderColorSwatches();
        syncSelectionUI();
        syncFadersAndRig();
      };
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn btn-xs border-0 rounded-none px-1.5 t-mute no-pin";
      del.textContent = "×";
      del.title = "Hapus grup " + grp.name;
      del.onclick = () => {
        if (guardLiveLocked("Hapus Grup")) return;
        pushUndo();
        const delKey = "grp:" + grp.id;
        state.customGroups.splice(gIdx, 1);
        if (state.pp && state.pp.target === delKey) state.pp.target = "all";
        if (state.ppPar && state.ppPar.target === delKey) state.ppPar.target = "all";
        if (state.ppStrobe && state.ppStrobe.target === delKey) state.ppStrobe.target = "all";
        if (state.chase && state.chase.target === delKey) state.chase.target = "beam";
        if (state.phaser && state.phaser.target === delKey) state.phaser.target = "all";
        (state.customPhasers || []).forEach((cp) => { if (cp && cp.target === delKey) cp.target = "all"; });
        if (state.pixelMap && Array.isArray(state.pixelMap.layers)) {
          state.pixelMap.layers.forEach((l) => { if (l && l.target === delKey) l.target = "all"; });
        }
        (state.customPixelMaps || []).forEach((pm) => {
          if (pm && Array.isArray(pm.layers)) pm.layers.forEach((l) => { if (l && l.target === delKey) l.target = "all"; });
        });
        (state.cueBanks || []).forEach((bk) => (bk.buttons || []).forEach((btn) => {
          if (btn.target === delKey) btn.target = "all";
          if (btn.dynamicFx && btn.dynamicFx.phaser && btn.dynamicFx.phaser.target === delKey) btn.dynamicFx.phaser.target = "all";
          if (btn.dynamicFx && btn.dynamicFx.pixelMap && Array.isArray(btn.dynamicFx.pixelMap.layers)) {
            btn.dynamicFx.pixelMap.layers.forEach((l) => { if (l && l.target === delKey) l.target = "all"; });
          }
        }));
        if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
        if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
        if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
        if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof syncRigProUI === "function") syncRigProUI();
        syncSelectionUI(); syncPatternUI(); syncChaseUI(); renderSplitColorSelects(); renderCueList(); persist();
      };
      wrap.append(b, del);
      grpHost.appendChild(wrap);
    });
  }

  const renderChipSet = (containerId, singleMode = false) => {
    const host = $(containerId);
    if (!host) return;
    host.innerHTML = "";
    state.fx.forEach((f, i) => {
      const b = document.createElement("button");
      const active = sel.has(i);
      b.className = "btn btn-xs";
      b.setAttribute("aria-pressed", String(active));

      const dot = document.createElement("span");
      dot.style.cssText = `width:8px;height:8px;border-radius:999px;background:${fixtureColorToCss(f)};border:1px solid rgba(0,0,0,0.3)`;
      const txt = document.createElement("span");
      txt.textContent = getFixtureDisplayName(f, i);

      b.append(dot, txt);
      b.onclick = () => {
        if (singleMode) sel = new Set([i]);
        else {
          if (sel.has(i)) { if (sel.size > 1) sel.delete(i); }
          else sel.add(i);
        }
        renderedFaderMode = "";
        renderColorSwatches();
        syncSelectionUI();
        syncFadersAndRig();
      };
      host.appendChild(b);
    });
  };
  renderChipSet("#fixtureChips", false);
  renderChipSet("#rigChips", true);
  renderSplitColorSelects();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  else if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
  syncCustomBoardActiveStates();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
}

function syncTelemetryUI() {
  const idx = getActiveIdx();
  const f = state.fx[idx];
  if (!f) return;

  const distTxt = activeTelemetry.hitFloor ? `${activeTelemetry.dist.toFixed(1)}m` : ">16m";
  const diamTxt = activeTelemetry.hitFloor ? `Ø ${activeTelemetry.diam.toFixed(2)}m` : "--";

  const hud = $("#hudTelemetry");
  if (hud) {
    const hudTxt = `L${idx + 1} ${TYPE_META[f.type].short} · ${distTxt} · ${diamTxt}`;
    if (hud.textContent !== hudTxt) hud.textContent = hudTxt;
  }

  if (activeTab !== "ctrl") return;

  const infoEl = $("#telFixtureInfo");
  if (infoEl) {
    const infoTxt = `L${idx + 1} · ${getProfileShortName(getFixtureProfile(f))} (Ch ${f.addr})`;
    if (infoEl.textContent !== infoTxt) infoEl.textContent = infoTxt;
  }
  const ptEl = $("#telDmxPt");
  if (ptEl) {
    let ptTxt;
    if (f.type === "beam") {
      const fxT = getFxTimeSec(activeNowSec);
      const eff = testRaw.active
        ? applyPanTiltLimiter(f, f.pan, f.tilt, idx)
        : ((typeof faderBlind !== "undefined" && faderBlind && typeof resolveStagePreviewFixtureOutput === "function")
            ? resolveStagePreviewFixtureOutput(idx, f, fxT)
            : (typeof computeEffectiveFixtureOutput === "function"
                ? computeEffectiveFixtureOutput(idx, f, fxT)
                : applyPanTiltLimiter(f, f.pan, f.tilt, idx)));
      const pt = computePhysicalDmxPanTilt(f, eff.pan, eff.tilt);
      ptTxt = `Pan ${pt.panCoarse}.${String(pt.panFine).padStart(3, "0")} · Tilt ${pt.tiltCoarse}.${String(pt.tiltFine).padStart(3, "0")}`;
    } else {
      ptTxt = `RGBW ${Math.round(f.r)},${Math.round(f.g)},${Math.round(f.b)},${Math.round(f.w || 0)}`;
    }
    if (ptEl.textContent !== ptTxt) ptEl.textContent = ptTxt;
  }
  const optEl = $("#telOptics");
  if (optEl) {
    const optTxt = `Jarak ${distTxt} · ${diamTxt}`;
    if (optEl.textContent !== optTxt) optEl.textContent = optTxt;
  }
}

function syncSpeedMulUI() {
  const curSpd = typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : fxSpeedMul;
  $$(".spd-mul-btn").forEach((b) => b.setAttribute("aria-pressed", String(Math.abs(Number(b.dataset.mul) - curSpd) < 0.03)));
  if (typeof syncMasterSpeedCrossUI === "function") syncMasterSpeedCrossUI();
  syncCustomBoardActiveStates();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(false);
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
}

function syncLiveQuickButtons() {
  const bCh = $("#btnLiveChaseQuick");
  if (bCh) bCh.setAttribute("aria-pressed", String(!!(chaseRunning && !fxStopping.chase)));
  const bMir = $("#btnLiveMirrorQuick");
  if (bMir) {
    const bw = typeof resolveMatricksWings === "function" ? resolveMatricksWings(state.pp) : (state.pp.mirror ? 2 : 0);
    bMir.setAttribute("aria-pressed", String(bw >= 2));
    bMir.textContent = bw >= 2 ? `⇄ Wings: ${bw}` : "⇄ Wings FX";
  }
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  syncCustomBoardActiveStates();
}

function syncMasterBarUI() {
  $("#masterDim").value = String(masterDim);
  $("#masterDimOut").textContent = masterDim + "%";
  $("#hazeSlider").value = String(state.haze);
  $("#hazeOut").textContent = state.haze + "%";
  $("#bpmInput").value = String(state.bpm);
  $("#btnBpmSync").setAttribute("aria-pressed", String(state.bpmSync));
  $("#btnSimMotor").setAttribute("aria-pressed", String(state.simMotor));
  $("#btnMirrorPan").setAttribute("aria-pressed", String(state.mirrorPan));

  $("#btnBlackout").setAttribute("aria-pressed", String(blackout));
  $("#btnBlackout").classList.toggle("btn-blackout-on", blackout);

  $("#btnFreeze").setAttribute("aria-pressed", String(fxFrozen));

  const mibOn = !!(state.mibCfg && state.mibCfg.enabled);
  if ($("#btnMasterMib")) $("#btnMasterMib").setAttribute("aria-pressed", String(mibOn));

  const p3Btn = $("#btnPause3D");
  if (p3Btn) {
    p3Btn.setAttribute("aria-pressed", String(pause3D));
    const p3Txt = $("#pause3dStateTxt");
    if (p3Txt) p3Txt.textContent = pause3D ? "3D OFF" : "3D";
    else p3Btn.textContent = pause3D ? "3D OFF" : "3D";
  }
  const showPaused3d = !!(pause3D && !(typeof layout2dActive !== "undefined" && layout2dActive));
  if ($("#stageWrap")) $("#stageWrap").classList.toggle("is-paused", showPaused3d);
  if ($("#pausedFixtureStrip")) $("#pausedFixtureStrip").classList.toggle("hidden", !showPaused3d);
  if (typeof applyQuickDockLayout === "function") applyQuickDockLayout();

  if ($("#transFadeSec")) $("#transFadeSec").value = String(state.buskFadeSec || 0);
  syncSpeedMulUI();

  $("#btnAimMode").setAttribute("aria-pressed", String(aimMode));
  const tapY = Number(state.tapAimY ?? 0);
  const surfMode = (typeof aimSurfaceMode === "string") ? aimSurfaceMode : "auto";
  if ($("#aimQuickYLabel")) $("#aimQuickYLabel").textContent = surfMode === "front" ? "Depan" : tapY.toFixed(1);
  if ($("#aimHeightPreset")) {
    $("#aimHeightPreset").value = surfMode === "front" ? "front" : String(tapY);
    $("#aimHeightPreset").classList.toggle("hidden", !aimMode);
  }
  if ($("#stageCanvas")) $("#stageCanvas").classList.toggle("aim-cursor", aimMode);
  syncAimPtBarUI();

  $$(".univ-btn").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.ch) === state.maxCh)));
  updateHeaderMeta();
  syncMasterBarMiniSummary();
  syncHeaderMenuIndicator();
  syncCustomBoardActiveStates();
  syncActiveHoldStatusStrip();
  updateAllFaderTracks();
}

function isAimPtBarVisible() {
  const locked = !!(typeof liveLocked !== "undefined" && liveLocked);
  const inNormalStage = (typeof stageMode === "undefined" || stageMode === "normal");
  const is2d = !!(typeof layout2dActive !== "undefined" && layout2dActive);
  const isPaused3d = !!(typeof pause3D !== "undefined" && pause3D && !is2d);
  return !!(typeof aimMode !== "undefined" && aimMode && !locked && inNormalStage && !is2d && !isPaused3d);
}

function syncAimPtBarUI() {
  const bar = $("#aimPtBar");
  if (!bar) return;
  const show = isAimPtBarVisible();
  const wasHidden = bar.classList.contains("hidden");
  bar.classList.toggle("hidden", !show);
  if (wasHidden !== !show && typeof fitCanvas === "function") {
    setTimeout(fitCanvas, 50);
  }
  if (!show) return;

  // Hitung jumlah Beam terpilih (atau semua lampu terpilih saat di Tab Rig)
  let beamSelCnt = 0;
  let rigSelCnt = 0;
  if (sel && state && Array.isArray(state.fx)) {
    sel.forEach((idx) => {
      const f = state.fx[idx];
      if (!f) return;
      rigSelCnt++;
      if (f.type === "beam") beamSelCnt++;
    });
  }
  const tgtEl = $("#aimPtTargetTxt");
  if (tgtEl) {
    if (beamSelCnt > 0) tgtEl.textContent = `🎯 ${beamSelCnt} Beam`;
    else if (activeTab === "rig" && rigSelCnt > 0) tgtEl.textContent = `🎯 ${rigSelCnt} Rig`;
    else tgtEl.textContent = "🎯 Pilih Beam";
  }

  const infoEl = $("#aimPtInfoTxt");
  if (infoEl) {
    const tapY = Number((state && state.tapAimY) ?? 0);
    const hitOk = (typeof aimLastHitInfo === "object" && aimLastHitInfo && aimLastHitInfo.valid);
    if (hitOk) {
      infoEl.textContent = `${aimLastHitInfo.label} ${Number(aimLastHitInfo.y || 0).toFixed(1)}m`;
    } else if (typeof aimSurfaceMode === "string" && aimSurfaceMode === "front") {
      infoEl.textContent = "Depan · Udara Penonton";
    } else {
      infoEl.textContent = `Ruang 3D · Alas ${tapY.toFixed(1)}m`;
    }
  }

  if ($("#btnAimMirrorPan")) $("#btnAimMirrorPan").setAttribute("aria-pressed", String(!!(state && state.mirrorPan)));
  if ($("#btnAimRel")) $("#btnAimRel").setAttribute("aria-pressed", String(!!(typeof faderRelMode !== "undefined" && faderRelMode)));

  const beamTargets = typeof getChannelTargetsSorted === "function" ? getChannelTargetsSorted("pan") : [];
  const hasBeam = beamTargets.length > 0;
  const panFx = hasBeam && typeof getPrimaryFixtureForChannel === "function" ? getPrimaryFixtureForChannel("pan") : null;
  const tiltFx = hasBeam && typeof getPrimaryFixtureForChannel === "function" ? getPrimaryFixtureForChannel("tilt") : null;
  const pVal = panFx ? clamp(Number(panFx.pan ?? 127.5), 0, 255) : 127.5;
  const tVal = tiltFx ? clamp(Number(tiltFx.tilt ?? 108), 0, 255) : 108.0;
  const isDragAimOverride = (k) => !!(
    typeof faderDragSnap === "object" && faderDragSnap &&
    faderDragSnap.key === k &&
    faderDragSnap.lastSliderVal !== undefined &&
    ((typeof faderRelMode !== "undefined" && faderRelMode) ||
      (typeof faderFanMode === "string" && faderFanMode !== "off" && typeof isFanSupportedKey === "function" && isFanSupportedKey(k)))
  );
  const pTrackVal = isDragAimOverride("pan") ? faderDragSnap.lastSliderVal : pVal;
  const tTrackVal = isDragAimOverride("tilt") ? faderDragSnap.lastSliderVal : tVal;

  const panTr = $("#fadAimPan");
  const tiltTr = $("#fadAimTilt");
  if (panTr) {
    panTr.style.opacity = hasBeam ? "" : "0.45";
    if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(panTr, pTrackVal, 255);
  }
  if (tiltTr) {
    tiltTr.style.opacity = hasBeam ? "" : "0.45";
    if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(tiltTr, tTrackVal, 255);
  }
  if ($("#outAimPan")) $("#outAimPan").textContent = pVal.toFixed(1);
  if ($("#outAimTilt")) $("#outAimTilt").textContent = tVal.toFixed(1);
}

// Single-Source Status Strip (0px saat idle · 0 badge di dalam 3D · 0 rebuild DOM di 60fps · Anti-Layout-Shift Momentary)
let _lastHoldStripSig = "";
let _holdStripDownX = 0;
let _holdStripDragged = false;

function _bindHoldStripDragGuard(host) {
  if (!host || host._dragGuardBound) return;
  host._dragGuardBound = true;
  host.addEventListener("pointerdown", (e) => {
    _holdStripDownX = e.clientX || 0;
    _holdStripDragged = false;
  }, { passive: true });
  host.addEventListener("pointermove", (e) => {
    if (Math.abs((e.clientX || 0) - _holdStripDownX) > 8) _holdStripDragged = true;
  }, { passive: true });
}

function _focusBlindControlBarFromChip() {
  const bar = $("#blindControlBar");
  if (bar && !bar.classList.contains("hidden")) {
    bar.classList.remove("is-focus-pulse");
    void bar.offsetWidth;
    bar.classList.add("is-focus-pulse");
    if (typeof bar.scrollIntoView === "function") {
      try { bar.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
    }
    setTimeout(() => { if (bar) bar.classList.remove("is-focus-pulse"); }, 720);
  }
  showToast("🕶 Blind aktif — gunakan ↩ Batal atau 🚀 Terapkan di Blind Bar.", "info");
}

function syncActiveHoldStatusStrip() {
  const host = $("#activeHoldStatusStrip");
  const wrap = $("#stageWrap");
  const isBo = !!(typeof blackout !== "undefined" && blackout);
  const smArmed = !!(typeof isSceneMasterArmed === "function" && isSceneMasterArmed());
  const flBl = typeof isFlashActive === "function" && isFlashActive("blinder");
  const flSt = typeof isFlashActive === "function" && isFlashActive("strobe");
  const flBh = typeof isFlashActive === "function" && isFlashActive("beamhit");
  const anyFlash = flBl || flSt || flBh;
  const impBo = typeof isLiveImpactActive === "function" && isLiveImpactActive("bohold");
  const impBu = typeof isLiveImpactActive === "function" && isLiveImpactActive("buildup");
  const impDr = typeof isLiveImpactActive === "function" && isLiveImpactActive("drophit");
  const anyImpact = impBo || impBu || impDr;

  // Penanda visual 0px di kanvas 3D (border glow tipis 2px, nol teks/badge)
  if (wrap) {
    wrap.classList.toggle("is-bo-glow", isBo);
    wrap.classList.toggle("is-scene-glow", smArmed && !isBo);
    wrap.classList.toggle("is-flash-glow", anyFlash || anyImpact);
  }

  if (!host) return;
  _bindHoldStripDragGuard(host);

  const isPartialLock = (typeof lockMode !== "undefined" && lockMode === "partial");
  const chips = [];

  if (isBo) {
    chips.push({ id: "bo", cls: "is-bo", label: "⛔ BO ✕", title: "Blackout aktif — ketuk untuk mematikan Blackout" });
  }
  if (typeof testRaw !== "undefined" && testRaw && testRaw.active) {
    chips.push({ id: "raw", cls: "is-raw", label: "🧪 RAW ✕", editOnly: true, lockName: "Matikan Test Raw", title: "Test Raw DMX aktif — ketuk untuk mematikan" });
  }
  if (typeof faderBlind !== "undefined" && faderBlind) {
    const cueTgt = (typeof blindCueTarget !== "undefined") ? blindCueTarget : null;
    chips.push({
      id: "blind",
      cls: "is-blind",
      label: cueTgt ? `🕶 CUE S${cueTgt.stepIdx + 1}` : "🕶 BLIND",
      editOnly: true,
      noCloseMark: true,
      lockName: "Blind Edit",
      title: "Blind Edit aktif — ketuk untuk menyorot Blind Bar (tidak membatalkan editan)"
    });
  }
  if (smArmed) {
    const smPct = Math.round(clamp(((sceneMaster && sceneMaster.xfade) || 0) * 100, 0, 100));
    chips.push({
      id: "scenemaster",
      cls: "is-scene",
      label: smPct > 0 ? `🎭 XFADE ${smPct}%` : "🎭 SCENE",
      title: "Scene Master aktif menahan panggung Art-Net — ketuk untuk buka panel Scene Master"
    });
  }
  if (typeof fxFrozen !== "undefined" && fxFrozen) {
    chips.push({ id: "freeze", cls: "is-freeze", label: "❄ FRZ ✕", title: "Ketuk untuk melepas FREEZE (lanjutkan FX & Cue)" });
  }
  const szPct = Math.round(clamp(Number((state && state.fxMaster && state.fxMaster.sizeMul) ?? 100), 0, 150));
  if (szPct !== 100) {
    chips.push({ id: "fxsize", cls: "is-size", label: `📐 FX ${szPct}% ✕`, title: "Ketuk untuk kembalikan Master FX Size ke 100%" });
  }
  if (state && state.mibCfg && state.mibCfg.enabled) {
    chips.push({ id: "mib", cls: "is-mib", label: "🌑 MIB ✕", editOnly: true, lockName: "Ubah MIB", title: "Move-In-Black aktif — ketuk untuk mematikan" });
  }
  // Tampilkan chip 🎯 di Status Strip saat Master Bar dilipat ATAU #aimPtBar disembunyikan (2D Layout / 3D OFF)
  if (typeof aimMode !== "undefined" && aimMode && (masterBarCollapsed || !isAimPtBarVisible())) {
    const tapY = Number((state && state.tapAimY) ?? 0);
    const hitOk = (typeof aimLastHitInfo === "object" && aimLastHitInfo && aimLastHitInfo.valid);
    const aimLbl = hitOk
      ? `🎯 ${aimLastHitInfo.label} ${Number(aimLastHitInfo.y || 0).toFixed(1)}m ✕`
      : ((typeof aimSurfaceMode === "string" && aimSurfaceMode === "front") ? "🎯 Depan ✕" : `🎯 Y:${tapY.toFixed(1)}m ✕`);
    chips.push({ id: "aim", cls: "is-aim", label: aimLbl, editOnly: true, lockName: "Mode Bidik 3D", title: "Mode Bidik 3D aktif — ketuk untuk keluar" });
  }

  // Migrasi indikator FX, Chase, Cue, Look, Optik, Auto-Busk, AI Director, 2D Order dari dalam 3D
  const beamRun = !!(typeof patTargets !== "undefined" && patTargets && !(typeof fxStopping !== "undefined" && fxStopping && fxStopping.beam));
  const parRun = !!(typeof parPatActive !== "undefined" && parPatActive && !(typeof fxStopping !== "undefined" && fxStopping && fxStopping.par));
  const strRun = !!(typeof strobePatActive !== "undefined" && strobePatActive && !(typeof fxStopping !== "undefined" && fxStopping && fxStopping.strobe));
  if (beamRun || parRun || strRun) {
    const fxTags = (beamRun ? "B" : "") + (parRun ? (beamRun ? "+P" : "P") : "") + (strRun ? ((beamRun || parRun) ? "+S" : "S") : "");
    chips.push({ id: "fx", cls: "is-fx", label: `🌊 FX:${fxTags} ✕`, title: "FX berjalan — ketuk untuk menghentikan FX" });
  }
  if (typeof chaseRunning !== "undefined" && chaseRunning && !(typeof fxStopping !== "undefined" && fxStopping && fxStopping.chase)) {
    chips.push({ id: "chase", cls: "is-chase", label: "✨ CHASE ✕", title: "Chase berjalan — ketuk untuk menghentikan Chase" });
  }
  if (typeof cueSlots !== "undefined" && Array.isArray(cueSlots) && cueSlots.length > 0) {
    const cnt = cueSlots.length;
    const cLbl = (cnt === 1 && cueSlots[0] && cueSlots[0].curBtn && cueSlots[0].curBtn.name)
      ? `🎬 ${cueSlots[0].curBtn.name.slice(0, 10)} ✕`
      : `🎬 CUE(${cnt}) ✕`;
    chips.push({ id: "cue", cls: "is-cue", label: cLbl, title: "Cue Playback aktif — ketuk untuk menghentikan semua Cue" });
  }
  if (typeof liveOverride !== "undefined" && liveOverride && liveOverride.look) {
    const lkKey = liveOverride.look;
    const lkLbl = (typeof LOOK_LABELS === "object" && LOOK_LABELS && LOOK_LABELS[lkKey]) ? LOOK_LABELS[lkKey] : lkKey;
    chips.push({ id: "look", cls: "is-look", label: `👁 ${String(lkLbl).slice(0, 9).toUpperCase()} ✕`, title: "Quick Look aktif — ketuk untuk melepas" });
  }
  if (typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics()) {
    chips.push({ id: "optik", cls: "is-optik", label: "💎 OPTIK ✕", title: "Override Optik Live aktif — ketuk untuk melepas" });
  }
  if (typeof autoBusk !== "undefined" && autoBusk && autoBusk.active) {
    chips.push({ id: "busk", cls: "is-busk", label: "🎲 BUSK ✕", title: "Auto-Busk berjalan — ketuk untuk menghentikan" });
  }
  if (typeof aiDir !== "undefined" && aiDir && aiDir.active) {
    const ph = String(aiDir.phase || "standby").slice(0, 6).toUpperCase();
    chips.push({ id: "ai", cls: "is-ai", label: `🤖 AI:${ph} ✕`, title: "AI Director aktif — ketuk untuk menghentikan" });
  }
  if (typeof micBeat !== "undefined" && micBeat && micBeat.active) {
    const bSum = typeof getStlActiveBandsShortSummary === "function" ? getStlActiveBandsShortSummary() : "ON";
    chips.push({ id: "stl", cls: "is-stl", label: `🎙 S2L ${bSum} ✕`, title: "Ketuk untuk mematikan Sound-to-Light 3-Band" });
  }
  const macCnt = typeof getActiveMacroTimerCount === "function" ? getActiveMacroTimerCount() : 0;
  if (macCnt > 0) {
    chips.push({ id: "macro", cls: "is-macro", label: `⚡ MAC(${macCnt}) ✕`, title: "Ketuk untuk membatalkan antrean langkah Live Macro" });
  }
  if (typeof faderHighlight !== "undefined" && faderHighlight) {
    const llOn = typeof isFaderLowlightActive === "function" && isFaderLowlightActive();
    chips.push({ id: "hl", cls: "is-hl", label: llOn ? "💡 HL+LL ✕" : "💡 HL ✕", editOnly: true, lockName: "Matikan Highlight", title: "Ketuk untuk mematikan Highlight / Lowlight" });
  }
  const gmSum = typeof getActiveSubDimSummary === "function" ? getActiveSubDimSummary() : null;
  if (gmSum && gmSum.activeCount > 0) {
    const tags = [];
    if (gmSum.muteCount > 0) tags.push(`M${gmSum.muteCount}`);
    if (gmSum.hueCount > 0) tags.push("H");
    if (gmSum.satCount > 0) tags.push("S");
    if (gmSum.strobeCount > 0) tags.push("ST");
    if (gmSum.limitCount > 0) tags.push("L");
    const tagStr = tags.length ? (" " + tags.join("·")) : "";
    chips.push({
      id: "grpmstr",
      cls: "is-grpmstr",
      label: `🎚 MIX ${gmSum.activeCount}${tagStr} ✕`,
      title: "Ketuk untuk mengembalikan semua Live Mixer Rack ke normal"
    });
  }
  if (typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder()) {
    const lOrd = typeof getActiveLayoutOrder === "function" ? getActiveLayoutOrder() : [];
    chips.push({ id: "l2dorder", cls: "is-l2d", label: `🔀 2D(${lOrd.length}) ✕`, editOnly: true, lockName: "Reset Urutan 2D", title: "Urutan Usap 2D aktif — ketuk untuk reset ke default Rig" });
  }
  if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive()) {
    chips.push({ id: "midimap", cls: "is-midimap", label: "🎹 MAP ✕", editOnly: true, lockName: "Mapping Mode", title: "One-Click Mapping Mode aktif — ketuk untuk keluar" });
  }
  const parkCount = (typeof dmxPark === "object" && dmxPark) ? Object.keys(dmxPark).length : 0;
  if (parkCount > 0) {
    chips.push({ id: "park", cls: "is-park", label: `🅿 PARK(${parkCount}) ✕`, editOnly: true, lockName: "Lepas DMX Park", title: "Ketuk untuk melepas semua channel DMX Park" });
  }
  const stompB = (typeof playbackStompBits === "number") ? (playbackStompBits & STOMP_BIT_ALL) : 0;
  if (stompB > 0) {
    const sLbl = typeof formatStompBitsShort === "function" ? formatStompBitsShort(stompB) : "ON";
    chips.push({ id: "stomp", cls: "is-stomp", label: `🛑 STOMP:${sLbl} ✕`, title: "Ketuk untuk melepas Stomp FX" });
  }
  const filtB = (typeof playbackAttrFilterBits === "number") ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
  if (filtB !== ATTR_BIT_ALL) {
    const fLbl = typeof formatAttrBitsShort === "function" ? formatAttrBitsShort(filtB) : "CUSTOM";
    chips.push({ id: "filter", cls: "is-filter", label: `🎛 FILT:${fLbl} ✕`, title: "Ketuk untuk kembalikan Filter Atribut ke SEMUA" });
  }
  if (typeof pixelMapRunning !== "undefined" && pixelMapRunning && !(typeof fxStopping !== "undefined" && fxStopping && fxStopping.pixelMap)) {
    const pmName = (state && state.pixelMap && state.pixelMap.name) ? state.pixelMap.name.replace(/^[^\w]+/, "").trim().slice(0, 10) : "ON";
    chips.push({ id: "pixelmap", cls: "is-pixel", label: `🎨 PX:${pmName || "ON"} ✕`, title: "Ketuk untuk mematikan 2D Pixel Mapper" });
  }
  if (typeof isSuperScenePlaying === "function" && isSuperScenePlaying()) {
    const ssSec = typeof getSuperScenePlayheadSec === "function" ? getSuperScenePlayheadSec() : 0;
    const ssM = Math.floor(ssSec / 60);
    const ssS = Math.floor(ssSec - ssM * 60);
    chips.push({
      id: "superscene",
      cls: "is-super",
      label: `🎬 SUP ${String(ssM).padStart(2, "0")}:${String(ssS).padStart(2, "0")} ✕`,
      title: "Super Scene Timeline sedang berjalan — ketuk untuk menghentikan"
    });
  }
  if (isPartialLock) {
    chips.push({
      id: "lock_partial",
      cls: "is-lock",
      label: "🔒 SHOW LOCK",
      title: "Show Lock (Partial) aktif — Live/Cue bebas, aksi edit dikunci. Tahan tombol 🔒 di header 1.5 dtk untuk membuka."
    });
  }

  // ATURAN ANTI-LAYOUT-SHIFT MOMENTARY:
  // FLASH & IMPACT dilarang memunculkan strip dari 0px (hanya ikut tampil bila strip sudah aktif oleh layer lain!)
  if (chips.length > 0) {
    if (anyFlash) {
      chips.push({ id: "flash", cls: "is-flash", label: flBl ? "⚡ BLIND" : (flSt ? "⚡ STRB" : "⚡ HIT"), passive: true, title: "Momentary Flash sedang ditekan" });
    }
    if (anyImpact) {
      chips.push({ id: "impact", cls: "is-impact", label: impBo ? "🌑 BO HOLD" : (impBu ? "📈 BUILD" : "💥 DROP"), passive: true, title: "Momentary Impact sedang ditekan" });
    }
  }

  // Render labels sesuai status Show Lock (chip edit jadi read-only tanpa "✕" saat partial lock)
  for (let i = 0; i < chips.length; i++) {
    const c = chips[i];
    if (isPartialLock && c.editOnly) {
      c._ro = true;
      c._disp = c.label.replace(/\s*✕$/, "");
    } else {
      c._ro = false;
      c._disp = c.label;
    }
  }

  const sig = chips.map((c) => `${c.id}:${c._disp}:${c._ro ? 1 : 0}`).join("|");
  if (sig === _lastHoldStripSig) return;
  _lastHoldStripSig = sig;

  if (!chips.length) {
    host.classList.add("hidden");
    host.innerHTML = "";
    return;
  }

  host.classList.remove("hidden");
  host.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < chips.length; i++) {
    const c = chips[i];
    const b = document.createElement("button");
    b.type = "button";
    b.className = `hold-status-chip no-pin ${c.cls}${c._ro ? " is-readonly" : ""}`;
    b.textContent = c._disp;
    b.title = c.title;
    b.dataset.chipId = c.id;
    b.onclick = () => {
      if (_holdStripDragged) {
        _holdStripDragged = false;
        return;
      }
      if (c.passive) return;
      if (c.id === "blind") {
        if (isPartialLock && typeof guardLiveLocked === "function" && guardLiveLocked("Blind Edit")) return;
        _focusBlindControlBarFromChip();
        return;
      }
      if (c.editOnly && typeof guardLiveLocked === "function" && guardLiveLocked(c.lockName || c._disp)) return;

      if (c.id === "bo") {
        blackout = false;
        syncMasterBarUI();
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
        showToast("💡 Blackout dimatikan.");
      } else if (c.id === "raw") {
        if (typeof testRaw !== "undefined" && testRaw) testRaw.active = false;
        if (typeof syncTestRawValuesUI === "function") syncTestRawValuesUI();
        if (typeof renderTestRawUI === "function") renderTestRawUI();
        if (typeof markDmxDirty === "function") markDmxDirty();
        showToast("🧪 Test Raw dimatikan.");
      } else if (c.id === "freeze") {
        if (typeof toggleFxFreeze === "function") toggleFxFreeze(false);
        else { fxFrozen = false; syncMasterBarUI(); }
        showToast("❄ FREEZE dilepas — FX & Cue lanjut mulus.");
      } else if (c.id === "fxsize") {
        if (typeof setMasterFxSizeMul === "function") setMasterFxSizeMul(100);
        showToast("📐 Master FX Size dikembalikan ke 100%.");
      } else if (c.id === "mib") {
        if (state && state.mibCfg) state.mibCfg.enabled = false;
        syncMasterBarUI();
        if (typeof syncCueMibUI === "function") syncCueMibUI(false);
        if (typeof persist === "function") persist();
        showToast("🌑 MIB dimatikan.");
      } else if (c.id === "aim") {
        aimMode = false;
        if (typeof aimReticleGroup !== "undefined" && aimReticleGroup) {
          aimReticleAlpha = 0;
          aimReticleGroup.visible = false;
        }
        syncMasterBarUI();
        showToast("🎯 Mode Bidik 3D dimatikan.");
      } else if (c.id === "fx") {
        if (typeof requestFxStop === "function") {
          if (typeof patTargets !== "undefined" && patTargets) requestFxStop("beam", false);
          if (typeof parPatActive !== "undefined" && parPatActive) requestFxStop("par", false);
          if (typeof strobePatActive !== "undefined" && strobePatActive) requestFxStop("strobe", false);
        }
        if (typeof syncPatternUI === "function") syncPatternUI();
        showToast("🌊 FX dihentikan.");
      } else if (c.id === "chase") {
        if (typeof requestFxStop === "function") requestFxStop("chase", false);
        if (typeof syncChaseUI === "function") syncChaseUI();
        showToast("✨ Chase dihentikan.");
      } else if (c.id === "cue") {
        if (typeof stopPlayback === "function") stopPlayback(true, true);
      } else if (c.id === "look") {
        if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(true);
      } else if (c.id === "optik") {
        if (typeof clearLiveOpticsOverride === "function") clearLiveOpticsOverride();
        showToast("💎 Override Optik dilepas.");
      } else if (c.id === "busk") {
        if (typeof autoBusk !== "undefined" && autoBusk) autoBusk.active = false;
        if (typeof syncAutoBuskUI === "function") syncAutoBuskUI();
        showToast("🎲 Auto-Busk dihentikan.");
      } else if (c.id === "ai") {
        if (typeof stopAiDirector === "function") stopAiDirector(false);
      } else if (c.id === "scenemaster") {
        if (typeof switchTab === "function") switchTab("live");
        if (typeof toggleSceneMasterPane === "function") toggleSceneMasterPane(true);
      } else if (c.id === "stl") {
        if (typeof stopMicBeat === "function") stopMicBeat(false);
      } else if (c.id === "macro") {
        if (typeof cancelAllLiveMacros === "function") cancelAllLiveMacros(false);
      } else if (c.id === "hl") {
        if (typeof toggleFaderHighlight === "function") toggleFaderHighlight(false);
      } else if (c.id === "grpmstr") {
        if (typeof resetGroupSubDims === "function") resetGroupSubDims(true);
      } else if (c.id === "l2dorder") {
        if (typeof resetLayout2dOrder === "function") resetLayout2dOrder(true);
      } else if (c.id === "lock_partial") {
        showToast("🔒 Show Lock aktif — tahan tombol 🔒 di header selama 1.5 dtk untuk membuka kunci.", "info");
      } else if (c.id === "midimap") {
        if (typeof setOneClickMappingMode === "function") setOneClickMappingMode(false);
      } else if (c.id === "park") {
        if (typeof clearAllDmxParks === "function") clearAllDmxParks(true);
      } else if (c.id === "stomp") {
        if (typeof clearPlaybackStomp === "function") clearPlaybackStomp(true);
      } else if (c.id === "filter") {
        if (typeof resetPlaybackAttrFilter === "function") resetPlaybackAttrFilter(true);
      } else if (c.id === "pixelmap") {
        if (typeof requestFxStop === "function") requestFxStop("pixelMap", false);
        showToast("🎨 2D Pixel Mapper dimatikan.");
      } else if (c.id === "superscene") {
        const stopped = (typeof stopSuperScene === "function") ? stopSuperScene(true, false) : false;
        if (stopped) showToast("🎬 Super Scene dihentikan.");
      }
      if (typeof flushArtNetNow === "function") flushArtNetNow();
    };
    frag.appendChild(b);
  }
  host.appendChild(frag);
}

function updateFaderTrackFill(inp) {
  if (!inp || inp.type !== "range") return;
  const mn = Number(inp.min || 0);
  const mx = Number(inp.max || 100);
  const val = Number(inp.value || 0);
  if (!Number.isFinite(mn) || !Number.isFinite(mx) || mx <= mn) return;

  if (inp.classList.contains("eq16-band-slider") && mn < 0 && mx > 0) {
    const pct = clamp(((val - mn) / (mx - mn)) * 100, 0, 100);
    const lo = Math.min(50, pct);
    const hi = Math.max(50, pct);
    inp.style.setProperty("--eq-lo", lo.toFixed(1) + "%");
    inp.style.setProperty("--eq-hi", hi.toFixed(1) + "%");
    inp.style.setProperty("--eq-col", val >= 0 ? "var(--cyan)" : "var(--bad)");
  } else {
    const pct = clamp(((val - mn) / (mx - mn)) * 100, 0, 100);
    inp.style.setProperty("--fill-pct", pct.toFixed(1) + "%");
  }
}

function updateAllFaderTracks() {
  $$('input[type="range"].fader').forEach(updateFaderTrackFill);
}

function syncRigStageSummaryUI() {
  const el = $("#rigStageQuickSummary");
  if (!el) return;
  const st = state.stage || makeDefaultStage();
  const trCnt = (st.trusses || []).length;
  const encTxt = (st.enclosure && st.enclosure.enabled) ? "Batas ON" : "Terbuka";
  const deckTxt = st.deckH > 0 ? ` · Deck ${st.deckH}m` : "";
  const cwTxt = st.catwalk ? " + Catwalk" : "";
  el.textContent = `${st.width}×${st.depth}m · Truss ${st.trussH}m (${trCnt} seg)${deckTxt}${cwTxt} · ${encTxt}`;
}

/* ============================================================================
   QUICK ACTION DOCK ENGINE (3D SPLIT-WIDTH + MIRROR SINGLE-SOURCE + 60FPS DOTS)
   ============================================================================ */
const QUICK_DOCK_CATALOG = [
  { id: "cam",   icon: "📷", name: "POV Camera",   permanent: true,  editOnly: false },
  { id: "sel",   icon: "🎯", name: "Pilih Lampu",  permanent: false, editOnly: true  },
  { id: "prog",  icon: "🛠", name: "Programmer",   permanent: false, editOnly: true  },
  { id: "looks", icon: "⚡", name: "Quick Looks",  permanent: false, editOnly: false },
  { id: "color", icon: "🎨", name: "Warna/Recipe", permanent: false, editOnly: false },
  { id: "cue",   icon: "🎬", name: "Playback Cue", permanent: false, editOnly: false },
  { id: "fx",    icon: "🌊", name: "FX & Speed",   permanent: false, editOnly: false }
];
const QUICK_DOCK_VALID_PINS = new Set(["sel", "prog", "looks", "color", "cue", "fx"]);
const QUICK_DOCK_SWATCHES = [
  { key: "Putih",   bg: "#f8fafc", fg: "#0f172a" },
  { key: "Merah",   bg: "#ef4444", fg: "#ffffff" },
  { key: "Biru",    bg: "#2563eb", fg: "#ffffff" },
  { key: "Hijau",   bg: "#16a34a", fg: "#ffffff" },
  { key: "Amber",   bg: "#f59e0b", fg: "#0f172a" },
  { key: "Cyan",    bg: "#06b6d4", fg: "#0f172a" },
  { key: "Magenta", bg: "#db2777", fg: "#ffffff" },
  { key: "Ungu",    bg: "#7c3aed", fg: "#ffffff" }
];

let quickDockState = {
  widthMode: "100",
  collapsedWhenNo3d: false,
  pinnedIds: [],
  activeId: "cam",
  pinPickerOpen: false
};

const _qdLastRgbKey = new Int32Array(typeof MAX_FIXTURES === "number" ? MAX_FIXTURES : 128);
_qdLastRgbKey.fill(-1);
let _qdDotEls = [];
let _qdLastDotMs = 0;
let _qdBodySig = "";
let _qdTabsSig = "";
let _qdEventsBound = false;

function _sanitizeQuickDockState(raw) {
  const out = { widthMode: "100", collapsedWhenNo3d: false, pinnedIds: [], activeId: "cam", pinPickerOpen: false };
  if (!raw || typeof raw !== "object") return out;
  if (raw.widthMode === "58" || raw.widthMode === "40" || raw.widthMode === "100") out.widthMode = raw.widthMode;
  out.collapsedWhenNo3d = !!raw.collapsedWhenNo3d;
  if (Array.isArray(raw.pinnedIds)) {
    const seen = new Set();
    raw.pinnedIds.forEach((id) => {
      if (QUICK_DOCK_VALID_PINS.has(id) && !seen.has(id)) {
        seen.add(id);
        out.pinnedIds.push(id);
      }
    });
  }
  const allowedActive = raw.activeId === "cam" || out.pinnedIds.includes(raw.activeId);
  out.activeId = allowedActive ? raw.activeId : "cam";
  return out;
}

function loadQuickDockPrefs() {
  try {
    const key = typeof QUICK_DOCK_KEY === "string" ? QUICK_DOCK_KEY : "zaskia3d_quick_dock_v1";
    const raw = localStorage.getItem(key);
    if (raw) quickDockState = _sanitizeQuickDockState(JSON.parse(raw));
  } catch (_) {}
  return quickDockState;
}

function saveQuickDockPrefs() {
  try {
    const key = typeof QUICK_DOCK_KEY === "string" ? QUICK_DOCK_KEY : "zaskia3d_quick_dock_v1";
    localStorage.setItem(key, JSON.stringify({
      widthMode: quickDockState.widthMode,
      collapsedWhenNo3d: !!quickDockState.collapsedWhenNo3d,
      pinnedIds: quickDockState.pinnedIds,
      activeId: quickDockState.activeId
    }));
  } catch (_) {}
}

function isQuickDockSuppressedByOverlay() {
  if (typeof layout2dActive !== "undefined" && layout2dActive) return true;
  if (typeof stageMode !== "undefined" && stageMode !== "normal") return true;
  return false;
}

function isQuickDockVisibleNow() {
  return quickDockState.widthMode !== "100" && !isQuickDockSuppressedByOverlay();
}

function isQuickDockSplitActive() {
  return isQuickDockVisibleNow() && !(typeof pause3D !== "undefined" && pause3D);
}

function cycleQuickDockWidth() {
  if (isQuickDockSuppressedByOverlay()) return quickDockState.widthMode;
  if (typeof pause3D !== "undefined" && pause3D) {
    quickDockState.widthMode = quickDockState.widthMode === "100" ? "58" : "100";
    if (quickDockState.widthMode !== "100") quickDockState.collapsedWhenNo3d = false;
  } else {
    const order = ["100", "58", "40"];
    const idx = order.indexOf(quickDockState.widthMode);
    quickDockState.widthMode = order[(idx + 1) % order.length];
  }
  saveQuickDockPrefs();
  applyQuickDockLayout();
  syncQuickDockUI(true);
  return quickDockState.widthMode;
}

function toggleQuickDockOpenFromBackup() {
  if (isQuickDockSuppressedByOverlay()) {
    if (typeof layout2dActive !== "undefined" && layout2dActive && typeof toggleLayout2dMode === "function") {
      toggleLayout2dMode(false);
    }
  }
  if (quickDockState.widthMode === "100") {
    quickDockState.widthMode = "58";
    quickDockState.collapsedWhenNo3d = false;
  } else {
    quickDockState.widthMode = "100";
    quickDockState.pinPickerOpen = false;
  }
  saveQuickDockPrefs();
  applyQuickDockLayout();
  syncQuickDockUI(true);
  return quickDockState.widthMode;
}

function toggleQuickDockFoldNo3d() {
  if (!(typeof pause3D !== "undefined" && pause3D)) return false;
  quickDockState.collapsedWhenNo3d = !quickDockState.collapsedWhenNo3d;
  if (quickDockState.collapsedWhenNo3d) quickDockState.pinPickerOpen = false;
  saveQuickDockPrefs();
  applyQuickDockLayout();
  return quickDockState.collapsedWhenNo3d;
}

function setQuickDockActiveTab(modId) {
  if (modId !== "cam" && !quickDockState.pinnedIds.includes(modId)) return false;
  quickDockState.activeId = modId;
  quickDockState.pinPickerOpen = false;
  saveQuickDockPrefs();
  syncQuickDockUI(true);
  return true;
}

function toggleQuickDockPinModule(modId) {
  if (modId === "cam") {
    showToast("📷 POV Camera adalah modul default permanen Quick Dock.", "info");
    return false;
  }
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Atur Pin Quick Dock")) return false;
  if (!QUICK_DOCK_VALID_PINS.has(modId)) return false;
  const idx = quickDockState.pinnedIds.indexOf(modId);
  if (idx >= 0) {
    quickDockState.pinnedIds.splice(idx, 1);
    if (quickDockState.activeId === modId) quickDockState.activeId = "cam";
  } else {
    quickDockState.pinnedIds.push(modId);
    quickDockState.activeId = modId;
  }
  saveQuickDockPrefs();
  syncQuickDockUI(true);
  return true;
}

function toggleQuickDockPinPicker(force = null) {
  const next = force !== null ? !!force : !quickDockState.pinPickerOpen;
  if (next && typeof guardLiveLocked === "function" && guardLiveLocked("Atur Pin Quick Dock")) return false;
  quickDockState.pinPickerOpen = next;
  if (next && typeof pause3D !== "undefined" && pause3D && quickDockState.collapsedWhenNo3d) {
    quickDockState.collapsedWhenNo3d = false;
    saveQuickDockPrefs();
    applyQuickDockLayout();
  }
  renderQuickDockPinPicker();
  const pinBtn = $("#btnQuickDockPin");
  if (pinBtn) pinBtn.setAttribute("aria-pressed", String(quickDockState.pinPickerOpen));
  return quickDockState.pinPickerOpen;
}

function applyQuickDockLayout() {
  const row = $("#stageSplitRow");
  const dock = $("#quickDock");
  const wrap = $("#stageWrap");
  const suppressed = isQuickDockSuppressedByOverlay();
  const isPaused3d = !!(typeof pause3D !== "undefined" && pause3D && !suppressed);
  const wantOpen = quickDockState.widthMode !== "100" && !suppressed;
  const effMode = wantOpen ? quickDockState.widthMode : "100";

  if (row) {
    row.classList.remove("qd-w-100", "qd-w-58", "qd-w-40");
    row.classList.add("qd-w-" + effMode);
    row.classList.toggle("is-paused-stack", isPaused3d);
    if (wrap) {
      row.classList.toggle("sz-sm", wrap.classList.contains("sz-sm"));
      row.classList.toggle("sz-md", wrap.classList.contains("sz-md"));
      row.classList.toggle("sz-lg", wrap.classList.contains("sz-lg"));
    }
  }
  if (dock) {
    dock.classList.toggle("hidden", !wantOpen);
    dock.classList.toggle("is-folded", isPaused3d && !!quickDockState.collapsedWhenNo3d);
  }
  const foldBtn = $("#btnQuickDockFold");
  if (foldBtn) {
    foldBtn.classList.toggle("hidden", !isPaused3d || !wantOpen);
    foldBtn.textContent = quickDockState.collapsedWhenNo3d ? "▾" : "▴";
    foldBtn.setAttribute("aria-expanded", String(!quickDockState.collapsedWhenNo3d));
  }
  const wBtn = $("#stageWidthBtn");
  if (wBtn) {
    wBtn.setAttribute("aria-pressed", String(quickDockState.widthMode !== "100"));
    wBtn.classList.toggle("is-active", quickDockState.widthMode !== "100");
    wBtn.title = quickDockState.widthMode === "100"
      ? "Buka 3D Split & Quick Dock (58/42)"
      : (quickDockState.widthMode === "58" ? "Perlebar Quick Dock (40/60)" : "Kembalikan 3D Penuh (100%)");
  }
  const pDockBtn = $("#btnPausedToggleDock");
  if (pDockBtn) {
    pDockBtn.setAttribute("aria-pressed", String(quickDockState.widthMode !== "100"));
    pDockBtn.classList.toggle("is-active", quickDockState.widthMode !== "100");
  }
  const mDockBtn = $("#btnMenuQuickDock");
  if (mDockBtn) {
    mDockBtn.setAttribute("aria-pressed", String(quickDockState.widthMode !== "100"));
  }
  const mDockVal = $("#menuQuickDockVal");
  if (mDockVal) {
    mDockVal.textContent = quickDockState.widthMode === "100"
      ? "OFF"
      : (isPaused3d ? "100%" : (quickDockState.widthMode === "58" ? "58/42" : "40/60"));
  }
  if (typeof fitCanvas === "function") {
    fitCanvas();
    setTimeout(fitCanvas, 70);
  }
}

function renderQuickDockTabs() {
  const host = $("#quickDockTabs");
  if (!host) return;
  const locked = !!(typeof liveLocked !== "undefined" && liveLocked);
  const ids = ["cam"].concat(quickDockState.pinnedIds);
  const sig = ids.join(",") + "|" + quickDockState.activeId + "|" + (locked ? 1 : 0);
  if (sig === _qdTabsSig) return;
  _qdTabsSig = sig;

  host.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < ids.length; i++) {
    const meta = QUICK_DOCK_CATALOG.find((m) => m.id === ids[i]);
    if (!meta) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "qd-tab-btn no-pin" + (quickDockState.activeId === meta.id ? " is-active" : "");
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(quickDockState.activeId === meta.id));
    b.dataset.dockTab = meta.id;
    b.textContent = meta.icon;
    b.title = meta.name + (meta.permanent ? " (Default Permanen)" : "");
    frag.appendChild(b);
  }
  host.appendChild(frag);

  const pinBtn = $("#btnQuickDockPin");
  if (pinBtn) {
    pinBtn.disabled = locked;
    if (locked && quickDockState.pinPickerOpen) quickDockState.pinPickerOpen = false;
    pinBtn.setAttribute("aria-pressed", String(quickDockState.pinPickerOpen));
  }
}

function renderQuickDockPinPicker() {
  const host = $("#quickDockPinPicker");
  if (!host) return;
  const locked = !!(typeof liveLocked !== "undefined" && liveLocked);
  const show = !!(quickDockState.pinPickerOpen && !locked);
  host.classList.toggle("hidden", !show);
  if (!show) return;

  host.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < QUICK_DOCK_CATALOG.length; i++) {
    const m = QUICK_DOCK_CATALOG[i];
    const pinned = m.permanent || quickDockState.pinnedIds.includes(m.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "qd-pin-opt no-pin" + (pinned ? " is-pinned" : "") + (m.permanent ? " is-locked-perm" : "");
    b.dataset.dockPin = m.id;
    b.disabled = m.permanent;
    const lbl = document.createElement("span");
    lbl.className = "truncate";
    lbl.textContent = `${m.icon} ${m.name}`;
    const st = document.createElement("span");
    st.className = "shrink-0";
    st.textContent = m.permanent ? "🔒" : (pinned ? "✓" : "+");
    b.append(lbl, st);
    frag.appendChild(b);
  }
  host.appendChild(frag);
}

function _qdMakeBtn(text, act, val, extraCls = "", pressed = null, disabled = false, title = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "qd-btn no-pin" + (extraCls ? " " + extraCls : "");
  b.dataset.dockAct = act;
  if (val !== null && val !== undefined) b.dataset.dockVal = String(val);
  if (pressed !== null) b.setAttribute("aria-pressed", String(!!pressed));
  if (disabled) b.disabled = true;
  if (title) b.title = title;
  b.textContent = text;
  return b;
}

function _computeQuickDockBodySig(modId, locked) {
  if (modId === "cam") return "cam";
  if (modId === "sel") {
    const fxLen = (state && Array.isArray(state.fx)) ? state.fx.length : 0;
    const selSig = Array.from(sel || []).sort((a, b) => a - b).join(",");
    const grpSig = (state && Array.isArray(state.customGroups))
      ? state.customGroups.map((g) => `${g.id}:${g.name}:${(g.indices || []).length}`).join(";")
      : "";
    const blindOn = !!(typeof faderBlind !== "undefined" && faderBlind);
    const dirtySig = (blindOn && typeof getBlindDirtyFixtureMask === "function") ? getBlindDirtyFixtureMask().join("") : "";
    return `sel|${locked ? 1 : 0}|${fxLen}|${selSig}|${grpSig}|${dirtySig}`;
  }
  if (modId === "prog") {
    const hl = !!(typeof faderHighlight !== "undefined" && faderHighlight);
    const ll = typeof isFaderLowlightActive === "function" && isFaderLowlightActive();
    const bl = !!(typeof faderBlind !== "undefined" && faderBlind);
    return `prog|${locked ? 1 : 0}|${hl ? 1 : 0}|${ll ? 1 : 0}|${bl ? 1 : 0}`;
  }
  if (modId === "looks") {
    const lk = (typeof liveOverride !== "undefined" && liveOverride && liveOverride.look) || "";
    return `looks|${lk}`;
  }
  if (modId === "color") {
    const rec = (state && state.colorRecipes) ? `${state.colorRecipes.colA}:${state.colorRecipes.colB}` : "";
    const co = (typeof liveOverride !== "undefined" && liveOverride && liveOverride.color)
      ? `${liveOverride.color.kind}:${liveOverride.color.key || liveOverride.color.mode || ""}`
      : "";
    return `color|${rec}|${co}`;
  }
  if (modId === "cue") {
    const cnt = Array.isArray(cueSlots) ? cueSlots.length : 0;
    const paused = Array.isArray(cueSlots) && cueSlots.some((s) => s.paused);
    return `cue|${cnt}|${paused ? 1 : 0}`;
  }
  if (modId === "fx") {
    const spd = typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : fxSpeedMul;
    const anyFx = !!(
      (typeof patTargets !== "undefined" && patTargets) ||
      (typeof parPatActive !== "undefined" && parPatActive) ||
      (typeof strobePatActive !== "undefined" && strobePatActive) ||
      (typeof chaseRunning !== "undefined" && chaseRunning) ||
      (typeof phaserRunning !== "undefined" && phaserRunning) ||
      (typeof pixelMapRunning !== "undefined" && pixelMapRunning)
    );
    return `fx|${spd.toFixed(2)}|${anyFx ? 1 : 0}`;
  }
  return modId;
}

function renderQuickDockBody(force = false) {
  const host = $("#quickDockBody");
  if (!host) return;
  const modId = quickDockState.activeId || "cam";
  const meta = QUICK_DOCK_CATALOG.find((m) => m.id === modId) || QUICK_DOCK_CATALOG[0];
  const locked = !!(typeof liveLocked !== "undefined" && liveLocked);
  const modLocked = !!(locked && meta.editOnly);
  const sig = _computeQuickDockBodySig(modId, modLocked);
  if (!force && sig === _qdBodySig) return;
  _qdBodySig = sig;

  host.classList.toggle("is-mod-locked", modLocked);
  host.innerHTML = "";
  _qdDotEls = [];
  _qdLastRgbKey.fill(-1);

  const frag = document.createDocumentFragment();
  if (modLocked) {
    const note = document.createElement("div");
    note.className = "qd-lock-note";
    note.textContent = "🔒 Terkunci saat Show Lock";
    frag.appendChild(note);
  }

  if (modId === "cam") {
    const grid = document.createElement("div");
    grid.className = "qd-grid qd-grid-cam";
    const cams = [
      { key: "foh",  label: "FOH" },
      { key: "top",  label: "Atas" },
      { key: "side", label: "Smp" },
      { key: "3d",   label: "3D" }
    ];
    cams.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "qd-btn qd-cam-btn cam-preset";
      b.dataset.cam = c.key;
      b.textContent = c.label;
      b.title = "Kamera POV " + c.label;
      grid.appendChild(b);
    });
    frag.appendChild(grid);
  } else if (modId === "sel") {
    const rowTypes = document.createElement("div");
    rowTypes.className = "qd-grid qd-grid-4";
    const fxArr = (state && Array.isArray(state.fx)) ? state.fx : [];
    const checkTypeSel = (t) => {
      const idxs = [];
      for (let i = 0; i < fxArr.length; i++) {
        if (t === "all" || fxArr[i].type === t) idxs.push(i);
      }
      return idxs.length > 0 && sel.size === idxs.length && idxs.every((i) => sel.has(i));
    };
    [
      { k: "all",    l: "ALL" },
      { k: "beam",   l: "BEAM" },
      { k: "par",    l: "PAR" },
      { k: "strobe", l: "STR" }
    ].forEach((t) => {
      rowTypes.appendChild(_qdMakeBtn(t.l, "sel-type", t.k, "", checkTypeSel(t.k), modLocked, "Pilih " + t.l));
    });
    frag.appendChild(rowTypes);

    const grps = (state && Array.isArray(state.customGroups)) ? state.customGroups : [];
    if (grps.length > 0) {
      const rowGrps = document.createElement("div");
      rowGrps.className = "qd-grid qd-grid-adapt";
      grps.forEach((g) => {
        const vIdxs = (g.indices || []).filter((i) => fxArr[i]);
        const isOn = vIdxs.length > 0 && sel.size === vIdxs.length && vIdxs.every((i) => sel.has(i));
        rowGrps.appendChild(_qdMakeBtn("★ " + g.name, "sel-grp", g.id, "is-cyan", isOn, modLocked, "Pilih Grup " + g.name));
      });
      frag.appendChild(rowGrps);
    }

    const rowPat = document.createElement("div");
    rowPat.className = "qd-grid";
    rowPat.style.gridTemplateColumns = "repeat(5, minmax(0, 1fr))";
    [
      { k: "odd",   l: "Gjl", t: "Pilih lampu urutan Ganjil" },
      { k: "even",  l: "Gnp", t: "Pilih lampu urutan Genap" },
      { k: "prev",  l: "‹",   t: "Geser pilihan ke lampu sebelumnya" },
      { k: "next",  l: "›",   t: "Geser pilihan ke lampu berikutnya" },
      { k: "clear", l: "1st", t: "Reset seleksi ke 1 lampu aktif" }
    ].forEach((p) => {
      rowPat.appendChild(_qdMakeBtn(p.l, "sel-pat", p.k, "", null, modLocked, p.t));
    });
    frag.appendChild(rowPat);

    const fxGrid = document.createElement("div");
    fxGrid.className = "qd-grid qd-grid-fx";
    const dirtyMask = (typeof faderBlind !== "undefined" && faderBlind && typeof getBlindDirtyFixtureMask === "function")
      ? getBlindDirtyFixtureMask()
      : null;
    for (let i = 0; i < fxArr.length; i++) {
      const f = fxArr[i];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "qd-btn qd-fx-btn no-pin" + (dirtyMask && dirtyMask[i] ? " is-blind-dirty" : "");
      b.dataset.dockAct = "sel-fx";
      b.dataset.fxIdx = String(i);
      b.setAttribute("aria-pressed", String(sel.has(i)));
      b.disabled = modLocked;
      b.title = `${getFixtureDisplayName(f, i)} · Tap: Toggle · Tahan 0.4s: Solo`;
      const dot = document.createElement("span");
      dot.className = "qd-fx-dot";
      dot.style.backgroundColor = fixtureColorToCss(f);
      const num = document.createElement("span");
      num.textContent = String(i + 1);
      b.append(dot, num);
      fxGrid.appendChild(b);
      _qdDotEls[i] = dot;
    }
    frag.appendChild(fxGrid);
  } else if (modId === "prog") {
    const grid = document.createElement("div");
    grid.className = "qd-grid qd-grid-adapt";
    const hlOn = !!(typeof faderHighlight !== "undefined" && faderHighlight);
    const llOn = typeof isFaderLowlightActive === "function" && isFaderLowlightActive();
    const blOn = !!(typeof faderBlind !== "undefined" && faderBlind);
    grid.append(
      _qdMakeBtn("🎯 Locate", "prog-locate", "", "", null, modLocked, "Locate lampu terpilih"),
      _qdMakeBtn("💡 HL", "prog-hl", "", "", hlOn, modLocked, "Highlight lampu terpilih"),
      _qdMakeBtn("🌙 LL", "prog-ll", "", "is-cyan", llOn, modLocked, "Lowlight lampu lain saat HL"),
      _qdMakeBtn("🕶 Blind", "prog-blind", "", "", blOn, modLocked, "Masuk / keluar Blind Edit"),
      _qdMakeBtn("🧹 Clear", "prog-clear", "", "is-danger", null, modLocked, "Clear semua atribut lampu terpilih"),
      _qdMakeBtn("🔄 Flip", "prog-flip", "", "", null, modLocked, "Flip Pan/Tilt 180° Beam terpilih")
    );
    frag.appendChild(grid);
  } else if (modId === "looks") {
    const grid = document.createElement("div");
    grid.className = "qd-grid qd-grid-adapt";
    const curLk = (typeof liveOverride !== "undefined" && liveOverride && liveOverride.look) || "";
    [
      { k: "mc",   l: "🎤 MC" },
      { k: "foto", l: "📸 Foto" },
      { k: "slow", l: "🌙 Slow" },
      { k: "mid",  l: "🎵 Mid" },
      { k: "hype", l: "🔥 Hype" },
      { k: "park", l: "🅿 Park" }
    ].forEach((item) => {
      grid.appendChild(_qdMakeBtn(item.l, "look-key", item.k, "", curLk === item.k, false, "Quick Look " + item.l));
    });
    grid.appendChild(_qdMakeBtn("✕ Lepas", "look-release", "", "is-danger", null, !curLk, "Lepas Quick Look aktif"));
    frag.appendChild(grid);
  } else if (modId === "color") {
    const rec = (state && state.colorRecipes) || { colA: "#ff8800", colB: "#00d4ff" };
    const recRow = document.createElement("div");
    recRow.className = "qd-grid qd-grid-3";
    const btnA = _qdMakeBtn("Recipe A", "col-recipe", "A", "", false, false, "Terapkan Live Color Recipe A");
    btnA.style.borderColor = rec.colA || "#ff8800";
    const btnB = _qdMakeBtn("Recipe B", "col-recipe", "B", "", false, false, "Terapkan Live Color Recipe B");
    btnB.style.borderColor = rec.colB || "#00d4ff";
    const btnSw = _qdMakeBtn("⇄ Swap", "col-swap", "", "is-cyan", false, false, "Tukar Warna Recipe A ↔ B");
    recRow.append(btnA, btnB, btnSw);
    frag.appendChild(recRow);

    const swGrid = document.createElement("div");
    swGrid.className = "qd-grid qd-grid-4";
    QUICK_DOCK_SWATCHES.forEach((sw) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "qd-swatch no-pin";
      b.dataset.dockAct = "col-single";
      b.dataset.dockVal = sw.key;
      b.style.backgroundColor = sw.bg;
      b.style.color = sw.fg;
      b.textContent = sw.key.slice(0, 3);
      b.title = "Warna Live: " + sw.key;
      swGrid.appendChild(b);
    });
    frag.appendChild(swGrid);
  } else if (modId === "cue") {
    const grid = document.createElement("div");
    grid.className = "qd-grid qd-grid-adapt";
    const anyPaused = Array.isArray(cueSlots) && cueSlots.some((s) => s.paused);
    const anyRun = Array.isArray(cueSlots) && cueSlots.length > 0;
    grid.append(
      _qdMakeBtn("GO ›", "cue-go", "", "is-cyan", false, false, "Cue Berikutnya (GO)"),
      _qdMakeBtn("‹ Back", "cue-back", "", "", false, false, "Cue Sebelumnya (Back)"),
      _qdMakeBtn(anyPaused ? "▶ Lanjut" : "⏸ Jeda", "cue-pause", "", "", anyPaused, !anyRun, "Jeda / lanjut Cue"),
      _qdMakeBtn("■ Stop", "cue-stop", "", "is-danger", false, !anyRun, "Hentikan semua Cue")
    );
    frag.appendChild(grid);
  } else if (modId === "fx") {
    const grid = document.createElement("div");
    grid.className = "qd-grid qd-grid-adapt";
    const curSpd = typeof getMasterSpeedMul === "function" ? getMasterSpeedMul() : fxSpeedMul;
    [
      { v: 0.5, l: "½×" },
      { v: 1,   l: "1×" },
      { v: 2,   l: "2×" }
    ].forEach((s) => {
      grid.appendChild(_qdMakeBtn(s.l, "fx-spd", s.v, "is-cyan", Math.abs(curSpd - s.v) < 0.03, false, "Master FX Speed " + s.l));
    });
    grid.appendChild(_qdMakeBtn("■ Stop FX", "fx-stop", "", "is-danger", false, false, "Hentikan semua FX & Chase"));
    frag.appendChild(grid);
  }

  host.appendChild(frag);
  if (modId === "cam" && typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive() && typeof refreshMidiMapBadges === "function") {
    refreshMidiMapBadges();
  }
}

function syncQuickDockUI(force = false) {
  if (!isQuickDockVisibleNow()) return;
  renderQuickDockTabs();
  renderQuickDockPinPicker();
  renderQuickDockBody(force);
}

// 60fps-safe in-place ~10fps live color dot updater (0 allocations, 0 DOM rebuilds, only runs on tab 🎯)
function tickQuickDockLiveDots(tmSec, nowMs) {
  if (!isQuickDockVisibleNow()) return;
  if (quickDockState.activeId !== "sel") return;
  if (typeof pause3D !== "undefined" && pause3D && quickDockState.collapsedWhenNo3d) return;
  if (!_qdDotEls.length) return;
  if ((nowMs - _qdLastDotMs) < 100) return;
  _qdLastDotMs = nowMs;

  const fxArr = (state && Array.isArray(state.fx)) ? state.fx : null;
  if (!fxArr) return;
  const fxTime = typeof getFxTimeSec === "function" ? getFxTimeSec(tmSec) : tmSec;
  const blindOn = !!(typeof faderBlind !== "undefined" && faderBlind && typeof resolveStagePreviewFixtureOutput === "function");
  const isRaw = !!(typeof testRaw !== "undefined" && testRaw && testRaw.active);
  const n = Math.min(fxArr.length, _qdDotEls.length, _qdLastRgbKey.length);

  for (let i = 0; i < n; i++) {
    const dot = _qdDotEls[i];
    if (!dot) continue;
    const f = fxArr[i];
    let eff;
    if (isRaw) eff = f;
    else if (blindOn) eff = resolveStagePreviewFixtureOutput(i, f, fxTime);
    else if (typeof computeEffectiveFixtureOutput === "function") eff = computeEffectiveFixtureOutput(i, f, fxTime);
    else eff = f;

    const dim = eff ? (eff.dim | 0) : 0;
    const on = dim > 8;
    let r = 31, g = 27, b = 46;
    if (on) {
      if (eff.isBlinder || eff.isStrobeFlash) {
        r = 255; g = 255; b = 255;
      } else if (f.type === "beam") {
        const slot = typeof resolveBeamWheelSlot === "function" ? resolveBeamWheelSlot(eff.col, f) : null;
        if (slot && slot.rgb) {
          r = slot.rgb[0] | 0; g = slot.rgb[1] | 0; b = slot.rgb[2] | 0;
        } else {
          r = 255; g = 255; b = 255;
        }
      } else {
        const w = (eff.w || 0) * 0.65;
        r = Math.min(255, (eff.r || 0) + w) | 0;
        g = Math.min(255, (eff.g || 0) + w) | 0;
        b = Math.min(255, (eff.b || 0) + w) | 0;
      }
    }
    const key = ((on ? 1 : 0) << 24) | ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
    if (_qdLastRgbKey[i] !== key) {
      _qdLastRgbKey[i] = key;
      dot.style.backgroundColor = `rgb(${r},${g},${b})`;
      dot.style.opacity = on ? "1" : "0.45";
    }
  }
}

function _executeQuickDockAction(act, val) {
  const meta = QUICK_DOCK_CATALOG.find((m) => m.id === quickDockState.activeId);
  if (meta && meta.editOnly && typeof guardLiveLocked === "function" && guardLiveLocked("Edit Quick Dock")) return;

  const fxArr = (state && Array.isArray(state.fx)) ? state.fx : [];
  const refreshSel = () => {
    renderedFaderMode = "";
    if (typeof renderColorSwatches === "function") renderColorSwatches();
    syncSelectionUI();
    if (typeof syncFadersAndRig === "function") syncFadersAndRig();
  };

  if (act === "sel-type") {
    const idxs = [];
    for (let i = 0; i < fxArr.length; i++) {
      if (val === "all" || fxArr[i].type === val) idxs.push(i);
    }
    if (!idxs.length) { showToast("Tidak ada unit bertipe " + val.toUpperCase() + ".", "warn"); return; }
    sel = new Set(idxs);
    refreshSel();
  } else if (act === "sel-grp") {
    const grp = (state.customGroups || []).find((g) => g && g.id === val);
    if (!grp) return;
    const valid = (grp.indices || []).filter((i) => fxArr[i]);
    if (!valid.length) return;
    sel = new Set(valid);
    refreshSel();
  } else if (act === "sel-pat") {
    if (!fxArr.length) return;
    if (val === "odd") {
      const idxs = [];
      for (let i = 0; i < fxArr.length; i += 2) idxs.push(i);
      if (idxs.length) sel = new Set(idxs);
      refreshSel();
    } else if (val === "even") {
      const idxs = [];
      for (let i = 1; i < fxArr.length; i += 2) idxs.push(i);
      if (idxs.length) sel = new Set(idxs);
      refreshSel();
    } else if (val === "prev") {
      if (typeof stepFixtureSelection === "function") stepFixtureSelection(-1);
    } else if (val === "next") {
      if (typeof stepFixtureSelection === "function") stepFixtureSelection(1);
    } else if (val === "clear") {
      sel = new Set([getActiveIdx()]);
      refreshSel();
    }
  } else if (act === "prog-locate") {
    const targets = Array.from(sel || []).filter((i) => fxArr[i]);
    if (!targets.length) return;
    if (typeof pushUndo === "function") pushUndo();
    if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof stopPlayback === "function") stopPlayback(false, false);
    targets.forEach((i) => { if (typeof applyLocateToFixture === "function") applyLocateToFixture(fxArr[i]); });
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof syncFadersAndRig === "function") syncFadersAndRig();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof persist === "function") persist();
    showToast(`🎯 Locate diterapkan ke ${targets.length} unit.`);
  } else if (act === "prog-hl") {
    if (typeof toggleFaderHighlight === "function") toggleFaderHighlight();
  } else if (act === "prog-ll") {
    if (typeof toggleFaderLowlight === "function") toggleFaderLowlight();
  } else if (act === "prog-blind") {
    if (typeof toggleFaderBlind === "function") toggleFaderBlind();
  } else if (act === "prog-clear") {
    if (typeof clearSelectedFixtureAttrs === "function") clearSelectedFixtureAttrs("all");
  } else if (act === "prog-flip") {
    const beams = Array.from(sel || []).filter((i) => fxArr[i] && fxArr[i].type === "beam");
    if (!beams.length) { showToast("Pilih minimal 1 Beam untuk Flip 180°.", "warn"); return; }
    if (typeof pushUndo === "function") pushUndo();
    if (!(typeof faderBlind !== "undefined" && faderBlind) && typeof stopPlayback === "function") stopPlayback(false, false);
    beams.forEach((i) => { if (typeof flipBeamHead180 === "function") flipBeamHead180(fxArr[i]); });
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof syncFadersAndRig === "function") syncFadersAndRig();
    if (typeof markDmxDirty === "function") markDmxDirty();
    if (typeof persist === "function") persist();
    showToast(`🔄 Flip 180° diterapkan ke ${beams.length} Beam.`);
  } else if (act === "look-key") {
    if (typeof applyQuickLook === "function") applyQuickLook(val);
  } else if (act === "look-release") {
    if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(true);
  } else if (act === "col-recipe") {
    if (typeof applyLiveRecipeOverride === "function") applyLiveRecipeOverride(val);
  } else if (act === "col-swap") {
    if (typeof swapLiveRecipeColors === "function") swapLiveRecipeColors();
  } else if (act === "col-single") {
    if (typeof applyLiveSingleColor === "function") applyLiveSingleColor(val);
  } else if (act === "cue-go") {
    if (typeof cueGoNext === "function") cueGoNext();
  } else if (act === "cue-back") {
    if (typeof cueGoBack === "function") cueGoBack();
  } else if (act === "cue-pause") {
    if (typeof toggleCuePause === "function") toggleCuePause();
  } else if (act === "cue-stop") {
    if (typeof stopPlayback === "function") stopPlayback(true, true);
  } else if (act === "fx-spd") {
    const mul = Number(val) || 1;
    if (typeof setMasterSpeedMul === "function") setMasterSpeedMul(mul);
    else { fxSpeedMul = mul; syncSpeedMulUI(); }
  } else if (act === "fx-stop") {
    if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(false);
    showToast("🌊 Semua FX & Chase dihentikan.");
  }
  syncQuickDockUI(false);
}

function initQuickDock() {
  loadQuickDockPrefs();
  const dock = $("#quickDock");
  if (dock && !_qdEventsBound) {
    _qdEventsBound = true;

    // Event delegation: Tab switch, Pin picker, Fold, .cam-preset & Mirror actions
    dock.addEventListener("click", (e) => {
      const tabBtn = e.target.closest("[data-dock-tab]");
      if (tabBtn) {
        setQuickDockActiveTab(tabBtn.dataset.dockTab);
        return;
      }
      const pinOpt = e.target.closest("[data-dock-pin]");
      if (pinOpt) {
        toggleQuickDockPinModule(pinOpt.dataset.dockPin);
        return;
      }
      const camBtn = e.target.closest(".cam-preset");
      if (camBtn && camBtn.dataset.cam) {
        if (typeof setCameraPreset === "function") setCameraPreset(camBtn.dataset.cam);
        return;
      }
      const actBtn = e.target.closest("[data-dock-act]");
      if (actBtn) {
        const act = actBtn.dataset.dockAct;
        if (act === "sel-fx") return; // ditangani oleh scroll-safe tap/hold pointer handler
        _executeQuickDockAction(act, actBtn.dataset.dockVal || "");
      }
    });

    // Scroll-safe Tap=Toggle & Hold 0.4s=Solo pada grid 🎯 Pilih Lampu (batal hold jika geser > 8px!)
    let fxHoldTimer = null;
    let fxDownX = 0, fxDownY = 0;
    let fxMoved = false, fxHoldFired = false;
    let fxDownIdx = -1;
    const cancelFxHold = () => {
      if (fxHoldTimer) { clearTimeout(fxHoldTimer); fxHoldTimer = null; }
    };

    const body = $("#quickDockBody");
    if (body) {
      body.addEventListener("pointerdown", (e) => {
        const btn = e.target.closest('[data-dock-act="sel-fx"]');
        if (!btn || btn.disabled) return;
        const idx = Number(btn.dataset.fxIdx);
        if (!Number.isInteger(idx) || idx < 0) return;
        cancelFxHold();
        fxDownX = e.clientX || 0;
        fxDownY = e.clientY || 0;
        fxMoved = false;
        fxHoldFired = false;
        fxDownIdx = idx;
        fxHoldTimer = setTimeout(() => {
          fxHoldTimer = null;
          if (fxMoved || fxDownIdx < 0) return;
          if (typeof guardLiveLocked === "function" && guardLiveLocked("Pilih Lampu")) return;
          fxHoldFired = true;
          sel = new Set([fxDownIdx]);
          renderedFaderMode = "";
          if (typeof renderColorSwatches === "function") renderColorSwatches();
          syncSelectionUI();
          if (typeof syncFadersAndRig === "function") syncFadersAndRig();
          showToast(`🎯 Solo: L${fxDownIdx + 1}`);
        }, 400);
      }, { passive: true });

      body.addEventListener("pointermove", (e) => {
        if (fxDownIdx < 0) return;
        const dx = (e.clientX || 0) - fxDownX;
        const dy = (e.clientY || 0) - fxDownY;
        if ((dx * dx + dy * dy) > 64) {
          fxMoved = true;
          cancelFxHold();
        }
      }, { passive: true });

      body.addEventListener("pointerup", (e) => {
        const idx = fxDownIdx;
        const wasMoved = fxMoved;
        const wasHold = fxHoldFired;
        fxDownIdx = -1;
        cancelFxHold();
        if (idx < 0 || wasMoved || wasHold) return;
        const btn = e.target.closest('[data-dock-act="sel-fx"]');
        if (!btn || btn.disabled || Number(btn.dataset.fxIdx) !== idx) return;
        if (typeof guardLiveLocked === "function" && guardLiveLocked("Pilih Lampu")) return;
        if (sel.has(idx)) {
          if (sel.size > 1) sel.delete(idx);
        } else {
          sel.add(idx);
        }
        renderedFaderMode = "";
        if (typeof renderColorSwatches === "function") renderColorSwatches();
        syncSelectionUI();
        if (typeof syncFadersAndRig === "function") syncFadersAndRig();
      });

      body.addEventListener("pointercancel", () => {
        fxDownIdx = -1;
        fxMoved = true;
        cancelFxHold();
      });
    }

    if ($("#btnQuickDockPin")) {
      $("#btnQuickDockPin").onclick = (e) => {
        e.stopPropagation();
        toggleQuickDockPinPicker();
      };
    }
    if ($("#btnQuickDockFold")) {
      $("#btnQuickDockFold").onclick = (e) => {
        e.stopPropagation();
        toggleQuickDockFoldNo3d();
      };
    }
  }
  applyQuickDockLayout();
  syncQuickDockUI(true);
}
