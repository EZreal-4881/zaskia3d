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
  const host = $("#pausedFixtureStrip");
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
  setTimeout(fitCanvas, 60);
  setTimeout(fitCanvas, 220);
}

function openMonitor3D() {
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof toggleLayout2dMode === "function") toggleLayout2dMode(false);
  if (stageMode === "edit") closeStage3DMode(false);
  stageMode = "monitor";
  monitorCleanView = false;
  setStageWrapFullscreen(true, false);
  mountMonitor3DOverlay();
  syncMonitor3DOverlayUI();
}

function openEdit3D() {
  if (guardLiveLocked("Studio Edit 3D")) return;
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof toggleLayout2dMode === "function") toggleLayout2dMode(false);
  if (stageMode === "edit") return;
  edit3dBackupSnapshot = JSON.stringify({ stage: state.stage, fx: state.fx, cues: state.cues, cueBanks: state.cueBanks, customGroups: state.customGroups, customLooks: state.customLooks, cueDraftSteps });
  stageMode = "edit";
  monitorAutoOrbit = false;
  monitorCleanView = false;
  edit3dWorklight = true;
  edit3dDrawerFolded = false;
  if (edit3dSelectedTrussIdx >= (state.stage.trusses || []).length) {
    edit3dSelectedTrussIdx = Math.max(0, (state.stage.trusses || []).length - 1);
  }
  setStageWrapFullscreen(true, true);
  rebuildStageEnvironment();
  mountEdit3DOverlay();
  showToast("✎ Studio Edit 3D aktif — ketuk truss/lampu di layar untuk atur manual.", "info");
}

function closeStage3DMode(saveEdit = true) {
  const prevMode = stageMode;
  if (prevMode === "normal") return;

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
        if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
        if (bak.customLooks && typeof bak.customLooks === "object") state.customLooks = bak.customLooks;
        cueDraftSteps = Array.isArray(bak.cueDraftSteps) ? bak.cueDraftSteps : [];
        sel = new Set(Array.from(sel).filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length));
        if (!sel.size && state.fx.length > 0) sel.add(0);
        if (state.fx.length !== prevLen) {
          liveOverride.color = null;
          liveBuskBlend = null;
          if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
        }
        if (typeof markDmxDirty === "function") markDmxDirty();
        rebuild3D();
        if (typeof renderCueList === "function") renderCueList();
        if (typeof renderCueDraftUI === "function") renderCueDraftUI();
      } catch (e) {}
      showToast("Perubahan Edit 3D dibatalkan.");
    }
    edit3dBackupSnapshot = null;
  }

  stageMode = "normal";
  monitorAutoOrbit = false;
  monitorCleanView = false;
  // LAZY UNMOUNT: Kosongkan total DOM overlay editor/monitor dari RAM!
  const host = $("#stage3DOverlayHost");
  if (host) {
    host.innerHTML = "";
    host.classList.add("hidden");
  }
  setStageWrapFullscreen(false, false);
  rebuildStageEnvironment(); // Hapus hitbox edit, matikan worklight, balik gelap show!
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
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
   STUDIO EDIT 3D (TRUSS MODULAR + PANGGUNG/BATAS + PROPERTI + TATA LETAK LAMPU)
   ============================================================================ */
function mountEdit3DOverlay() {
  const host = $("#stage3DOverlayHost");
  if (!host) return;
  host.classList.remove("hidden");
  host.innerHTML =
    `<div class="s3d-edit-top">` +
      `<div class="flex items-center gap-1.5 min-w-0">` +
        `<span class="text-xs font-bold text-white truncate">✎ Studio Edit 3D</span>` +
        `<button id="btnE3dWorklight" type="button" class="btn btn-xs" aria-pressed="${edit3dWorklight}">💡 Terang</button>` +
        `<button id="btnE3dSnap" type="button" class="btn btn-xs" aria-pressed="${edit3dSnap}">🧲 0.25m</button>` +
        `<button id="btnE3dLabelCh" type="button" class="btn btn-xs" aria-pressed="${!!(state.stage && state.stage.labelShowCh)}" title="Tampilkan Address DMX pada label lampu 3D (contoh: L1 Add 001)">🔢 +Ch</button>` +
      `</div>` +
      `<div class="flex items-center gap-1 shrink-0">` +
        `<button type="button" class="btn btn-xs e3d-cam-btn" data-cam="foh">FOH</button>` +
        `<button type="button" class="btn btn-xs e3d-cam-btn" data-cam="top">Atas</button>` +
        `<button type="button" class="btn btn-xs e3d-cam-btn" data-cam="3d">3D</button>` +
        `<button id="btnE3dCancel" type="button" class="btn btn-xs btn-danger">✕ Batal</button>` +
        `<button id="btnE3dSave" type="button" class="btn btn-xs btn-acc font-bold">✓ Simpan</button>` +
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

  $$("#stage3DOverlayHost .e3d-cam-btn").forEach((b) => { b.onclick = () => setCameraPreset(b.dataset.cam); });
  $("#btnE3dWorklight").onclick = () => {
    edit3dWorklight = !edit3dWorklight;
    $("#btnE3dWorklight").setAttribute("aria-pressed", String(edit3dWorklight));
    rebuildStageEnvironment();
  };
  $("#btnE3dSnap").onclick = () => {
    edit3dSnap = !edit3dSnap;
    $("#btnE3dSnap").setAttribute("aria-pressed", String(edit3dSnap));
    renderEdit3DDrawerBody();
  };
  $("#btnE3dCancel").onclick = () => closeStage3DMode(false);
  $("#btnE3dSave").onclick = () => closeStage3DMode(true);
  $("#btnE3dLabelCh").onclick = () => {
    state.stage.labelShowCh = !state.stage.labelShowCh;
    $("#btnE3dLabelCh").setAttribute("aria-pressed", String(!!state.stage.labelShowCh));
    refreshFixture3DLabels();
    persist();
    showToast(state.stage.labelShowCh ? "🔢 Label 3D: tampilkan Address (contoh: L1 Add 001)." : "Info Address disembunyikan.");
  };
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

  syncEdit3DFoldUI();
  syncEdit3DTabButtons();
  renderEdit3DDrawerBody();
}

function syncEdit3DTabButtons() {
  $$("#stage3DOverlayHost .e3d-tab-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.etab === edit3dTab));
  });
}

function makeEdit3DSliderRow(label, min, max, step, val, unit, onVal, isCyan = false) {
  const row = document.createElement("div");
  row.className = "e3d-slider-row grid grid-cols-[92px_1fr_50px] items-center gap-2 text-[11px]";
  const l = document.createElement("span");
  l.className = "t-mute truncate font-medium";
  l.textContent = label;
  const inp = document.createElement("input");
  inp.type = "range";
  inp.min = String(min);
  inp.max = String(max);
  inp.step = String(step);
  inp.value = String(val);
  inp.className = "fader" + (isCyan ? " fader-cyan" : "");
  inp.style.height = "20px";
  const out = document.createElement("output");
  out.className = "font-mono text-right t-ink font-semibold";
  const fmt = (v) => (step < 1 ? Number(v).toFixed(step <= 0.1 ? 1 : 2) : String(Math.round(v))) + unit;
  out.textContent = fmt(val);
  updateFaderTrackFill(inp);
  inp.oninput = (e) => {
    const v = Number(e.target.value);
    out.textContent = fmt(v);
    updateFaderTrackFill(inp);
    onVal(v);
  };
  row.append(l, inp, out);
  return row;
}

function arrangeFixturesOnTruss(trussIdx, targetIndices) {
  const trs = state.stage.trusses || [];
  const tr = trs[trussIdx];
  if (!tr || !targetIndices.length) return;
  const n = targetIndices.length;
  targetIndices.forEach((fxIdx, rank) => {
    const f = state.fx[fxIdx];
    if (!f) return;
    let u;
    if (tr.shape === "tower") {
      u = 1.0; // Taruh di puncak tiang totem
      f.mount = "standing";
    } else if (tr.shape === "circle") {
      u = rank / n;
      f.mount = "hanging";
    } else {
      u = n === 1 ? 0.5 : (0.1 + (rank / (n - 1)) * 0.8);
      f.mount = "hanging";
    }
    const pt = samplePointOnTruss(tr, u);
    f.x = pt.x;
    f.y = tr.shape === "tower" ? Number((pt.y + 0.08).toFixed(2)) : Number(Math.max(0.3, pt.y - 0.16).toFixed(2));
    f.z = pt.z;
    if (f.type === "beam") aimFixtureAtPoint(f, f.x * 0.25, state.aimY + (state.stage.deckH || 0), 0.5);
  });
  syncFadersAndRig();
  showToast(`🧲 ${n} lampu disusun rapi mengikuti Truss T${trussIdx + 1}!`, "ok");
}

function renderEdit3DDrawerBody() {
  if (stageMode !== "edit") return;
  const body = $("#e3dDrawerBody");
  if (!body) return;
  body.innerHTML = "";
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
      st.trussColor = st.trussColor === "black" ? "silver" : "black";
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
    };

    const bAdd = document.createElement("button");
    bAdd.type = "button"; bAdd.className = "btn btn-xs btn-cyan"; bAdd.textContent = "+ Truss";
    bAdd.onclick = () => {
      if (trs.length >= MAX_TRUSSES) { showToast(`Maksimal ${MAX_TRUSSES} segmen truss.`, "warn"); return; }
      trs.push(sanitizeTrussItem({ shape: "straight", x: 0, y: st.trussH, z: 0, len: Math.min(8, st.width - 1), archH: 1.5, yaw: 0, tilt: 0 }, trs.length));
      edit3dSelectedTrussIdx = trs.length - 1;
      rebuildStageEnvironment(); renderEdit3DDrawerBody();
    };

    const bDup = document.createElement("button");
    bDup.type = "button"; bDup.className = "btn btn-xs"; bDup.textContent = "Duplikat";
    bDup.disabled = !trs.length;
    bDup.onclick = () => {
      if (!trs.length || trs.length >= MAX_TRUSSES) return;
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
      slWrap.append(
        makeEdit3DSliderRow("Posisi X", -14, 14, stepPos, curTr.x, "m", (v) => { curTr.x = v; rebuildStageEnvironment(); }),
        makeEdit3DSliderRow("Tinggi Y", 0, 12, stepPos, curTr.y, "m", (v) => { curTr.y = v; rebuildStageEnvironment(); }),
        makeEdit3DSliderRow("Posisi Z", -14, 14, stepPos, curTr.z, "m", (v) => { curTr.z = v; rebuildStageEnvironment(); }),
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
    cwChk.onchange = (e) => { st.catwalk = e.target.checked; rebuildStageEnvironment(); };
    cwLbl.append(cwChk, document.createTextNode("Catwalk (T)"));

    const flSel = document.createElement("select");
    flSel.className = "inp inp-sm text-[11px]";
    [["grid", "Lantai: Grid"], ["matte", "Lantai: Doff"], ["reflective", "Lantai: Reflektif"]].forEach(([v, t]) => flSel.add(new Option(t, v)));
    flSel.value = st.floorStyle || "grid";
    flSel.onchange = (e) => { st.floorStyle = e.target.value; rebuildStageEnvironment(); };

    const rfSel = document.createElement("select");
    rfSel.className = "inp inp-sm text-[11px]";
    [["none", "Atap: Mati"], ["flat", "Atap: Datar"], ["arch", "Atap: Lengkung"]].forEach(([v, t]) => rfSel.add(new Option(t, v)));
    rfSel.value = st.roofType || "none";
    rfSel.onchange = (e) => { st.roofType = e.target.value; rebuildStageEnvironment(); };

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
    encChk.onchange = (e) => { enc.enabled = e.target.checked; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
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
      b.onclick = () => { st.backdrop = k; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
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
      c.onchange = (e) => { cb(e.target.checked); rebuildStageEnvironment(); };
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
      b.onclick = () => { st.humanCount = n; st.showHuman = n > 0; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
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
      b.onclick = () => { st.propMode = k; rebuildStageEnvironment(); renderEdit3DDrawerBody(); };
      pRow.appendChild(b);
    });
    wrap.appendChild(pRow);

    body.appendChild(wrap);
    return;
  }

  // === SUB-TAB 4: TATA LETAK LAMPU & AUTO-SUSUN KE TRUSS ===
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
    wrap.append(
      makeEdit3DSliderRow(`L${actIdx + 1} Posisi X`, -(st.width / 2 + 2), st.width / 2 + 2, stepPos, f.x, "m", (v) => { f.x = v; }),
      makeEdit3DSliderRow(`L${actIdx + 1} Tinggi Y`, 0.2, st.trussH + 3, stepPos, f.y, "m", (v) => { f.y = v; }),
      makeEdit3DSliderRow(`L${actIdx + 1} Posisi Z`, -(st.depth / 2 + 2), st.depth / 2 + 2, stepPos, f.z, "m", (v) => { f.z = v; })
    );

    const mRow = document.createElement("div");
    mRow.className = "flex flex-wrap items-center gap-1.5 pt-1 border-t t-line text-[11px]";
    const bMnt = document.createElement("button");
    bMnt.type = "button"; bMnt.className = "btn btn-xs";
    bMnt.textContent = f.mount === "standing" ? "⬆ Berdiri" : "⬇ Gantung";
    bMnt.onclick = () => {
      f.mount = f.mount === "standing" ? "hanging" : "standing";
      if (f.mount === "standing" && f.y > 2.5) f.y = Number((st.deckH + 0.15).toFixed(2));
      else if (f.mount === "hanging" && f.y < 1.5) f.y = Number((st.trussH - 0.15).toFixed(2));
      renderEdit3DDrawerBody();
    };

    const ySel = document.createElement("select");
    ySel.className = "inp inp-sm font-mono text-[11px]";
    [0, 90, 180, 270].forEach((deg) => ySel.add(new Option(`Yaw ${deg}°`, String(deg))));
    ySel.value = String(f.baseYaw || 0);
    ySel.onchange = (e) => { f.baseYaw = Number(e.target.value) || 0; };

    const bMirFx = document.createElement("button");
    bMirFx.type = "button"; bMirFx.className = "btn btn-xs btn-acc ml-auto";
    bMirFx.textContent = "⇄ Mirror X (+Lampu)";
    bMirFx.title = "Duplikat lampu ini secara simetris di sisi kanan/kiri (-X)";
    bMirFx.onclick = () => {
      const capM = getRigCapacitySummary();
      const needM = getFixtureBlockSize(f);
      if (state.fx.length >= MAX_FIXTURES || capM.usedCh + needM > capM.maxCh) {
        showToast(`Kapasitas blok DMX penuh (${capM.usedCh}/${capM.maxCh} Ch). Naikkan batas channel di Tab DMX.`, "warn");
        return;
      }
      const maxEnd = state.fx.reduce((m, x) => Math.max(m, (x.addr || 1) + getFixtureFootprint(x) - 1), 0);
      const twin = Object.assign({}, f, {
        x: Number((-f.x).toFixed(2)),
        baseYaw: f.baseYaw || 0,
        addr: typeof findNextFreeDmxAddr === "function" ? findNextFreeDmxAddr(getFixtureFootprint(f), 1, state.maxCh) : clamp(maxEnd + 1, 1, state.maxCh),
        rawCh: Array.isArray(f.rawCh) ? f.rawCh.slice(0, 32) : new Array(16).fill(0)
      });
      state.fx.push(twin);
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
      sel = new Set([state.fx.length - 1]);
      if (typeof markDmxDirty === "function") markDmxDirty();
      rebuild3D();
      renderEdit3DDrawerBody();
      showToast(`⇄ L${state.fx.length} duplikat simetris (X=${twin.x}m, Ch ${twin.addr}) ditambahkan!`, "ok");
    };
    mRow.append(bMnt, ySel, bMirFx);
    wrap.appendChild(mRow);
  }

  // Auto-Susun Lampu ke Truss Aktif
  const trs = st.trusses || [];
  const snapRow = document.createElement("div");
  snapRow.className = "flex flex-wrap items-center gap-1.5 pt-1.5 border-t t-line";
  const trSel = document.createElement("select");
  trSel.className = "inp inp-sm flex-1 min-w-[110px] text-[11px]";
  if (!trs.length) trSel.add(new Option("Belum ada Truss", ""));
  else trs.forEach((t, idx) => trSel.add(new Option(`T${idx + 1} · ${t.shape.toUpperCase()} (${t.len}m)`, String(idx))));
  if (trs.length) trSel.value = String(clamp(edit3dSelectedTrussIdx, 0, trs.length - 1));
  trSel.onchange = (e) => { edit3dSelectedTrussIdx = Number(e.target.value) || 0; rebuildStageEnvironment(); };

  const bSnapSel = document.createElement("button");
  bSnapSel.type = "button"; bSnapSel.className = "btn btn-xs btn-cyan"; bSnapSel.textContent = "🧲 Susun L" + (actIdx + 1);
  bSnapSel.disabled = !trs.length;
  bSnapSel.onclick = () => {
    arrangeFixturesOnTruss(Number(trSel.value) || 0, Array.from(sel));
    renderEdit3DDrawerBody();
  };

  const bSnapBeams = document.createElement("button");
  bSnapBeams.type = "button"; bSnapBeams.className = "btn btn-xs btn-acc"; bSnapBeams.textContent = "🧲 Susun Semua Beam";
  bSnapBeams.disabled = !trs.length;
  bSnapBeams.onclick = () => {
    const beams = getBeamIndicesSorted();
    if (!beams.length) { showToast("Tidak ada Beam.", "warn"); return; }
    arrangeFixturesOnTruss(Number(trSel.value) || 0, beams);
    renderEdit3DDrawerBody();
  };
  snapRow.append(trSel, bSnapSel, bSnapBeams);
  wrap.appendChild(snapRow);

  body.appendChild(wrap);
}
