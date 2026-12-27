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
    if (typeof drawFxMiniPath2D === "function") { fxLast2dDrawMs = 0; drawFxMiniPath2D(activeNowSec); }
  } else if (tabName === "cue") {
    renderCueList();
    syncCueMibUI(false);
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
        (state.cueBanks || []).forEach((bk) => (bk.buttons || []).forEach((btn) => {
          if (btn.target === delKey) btn.target = "all";
          if (btn.dynamicFx && btn.dynamicFx.phaser && btn.dynamicFx.phaser.target === delKey) btn.dynamicFx.phaser.target = "all";
        }));
        if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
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
  if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
  syncCustomBoardActiveStates();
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
      const eff = (!testRaw.active && typeof computeEffectiveFixtureOutput === "function")
        ? computeEffectiveFixtureOutput(idx, f, getFxTimeSec(activeNowSec))
        : applyPanTiltLimiter(f, f.pan, f.tilt);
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
  $("#motorBadge").classList.toggle("hidden", !state.simMotor);
  $("#btnMirrorPan").setAttribute("aria-pressed", String(state.mirrorPan));

  $("#btnBlackout").setAttribute("aria-pressed", String(blackout));
  $("#btnBlackout").classList.toggle("btn-blackout-on", blackout);
  $("#blackoutBadge").classList.toggle("hidden", !blackout);

  $("#btnFreeze").setAttribute("aria-pressed", String(fxFrozen));
  $("#freezeBadge").classList.toggle("hidden", !fxFrozen);

  const mibOn = !!(state.mibCfg && state.mibCfg.enabled);
  if ($("#btnMasterMib")) $("#btnMasterMib").setAttribute("aria-pressed", String(mibOn));
  if ($("#mibBadge")) $("#mibBadge").classList.toggle("hidden", !mibOn);

  $("#btnPause3D").setAttribute("aria-pressed", String(pause3D));
  $("#btnPause3D").textContent = pause3D ? "3D OFF" : "3D";
  $("#pause3dBadge").classList.toggle("hidden", !pause3D);
  const showPaused3d = !!(pause3D && !(typeof layout2dActive !== "undefined" && layout2dActive));
  $("#stageWrap").classList.toggle("is-paused", showPaused3d);
  if ($("#pausedFixtureStrip")) $("#pausedFixtureStrip").classList.toggle("hidden", !showPaused3d);

  if ($("#transFadeSec")) $("#transFadeSec").value = String(state.buskFadeSec || 0);
  syncSpeedMulUI();

  $("#btnAimMode").setAttribute("aria-pressed", String(aimMode));
  $("#aimBadge").classList.toggle("hidden", !aimMode);
  const tapY = Number(state.tapAimY ?? 0);
  $("#aimBadgeY").textContent = tapY.toFixed(1);
  if ($("#aimQuickYLabel")) $("#aimQuickYLabel").textContent = tapY.toFixed(1);
  $("#aimHeightPreset").value = String(tapY);
  $("#stageCanvas").classList.toggle("aim-cursor", aimMode);

  $$(".univ-btn").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.ch) === state.maxCh)));
  updateHeaderMeta();
  syncCustomBoardActiveStates();
  updateAllFaderTracks();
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
