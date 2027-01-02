"use strict";
/* ============================================================================
   Zaskia3D — 12f-ui-cue.js: Cue Builder, Playback Executor, MIB UI & Cue List Renderer
   ============================================================================ */
function syncCueBuilderTargetOptions() {
  const selEl = $("#cbTarget");
  if (!selEl) return;
  const prev = selEl.value || "all";
  selEl.innerHTML = "";
  [
    ["all", "Semua Lampu"],
    ["beam", "Beam Saja"],
    ["par", "Par LED Saja"],
    ["strobe", "Strobe Saja"],
    ["par_strobe", "Par + Strobe"],
    ["selected", "Lampu Terpilih Sekarang"]
  ].forEach(([v, t]) => selEl.add(new Option(t, v)));
  (state.customGroups || []).forEach((g) => selEl.add(new Option(`★ Grup: ${g.name} (${g.indices.length})`, "grp:" + g.id)));
  selEl.value = Array.from(selEl.options).some((o) => o.value === prev) ? prev : "all";

  const jmpEl = $("#cbJumpCue");
  if (jmpEl) {
    const prevJ = jmpEl.value || "";
    jmpEl.innerHTML = "";
    jmpEl.add(new Option("Off", ""));
    (state.cueBanks || []).forEach((bk) => {
      (bk.buttons || []).forEach((b) => {
        if (b && b.id) jmpEl.add(new Option(`↳ ${b.name}`, b.id));
      });
    });
    jmpEl.value = Array.from(jmpEl.options).some((o) => o.value === prevJ) ? prevJ : "";
  }
}

function syncCueBuilderTriggerFields() {
  const tr = ($("#cbTrigger") && $("#cbTrigger").value) || "timer";
  if ($("#cbHoldWrap"))  $("#cbHoldWrap").classList.toggle("hidden", tr !== "timer");
  if ($("#cbBeatsWrap")) $("#cbBeatsWrap").classList.toggle("hidden", tr !== "beat");
}

function renderCueDraftUI() {
  const cnt = $("#cbDraftCount");
  if (cnt) cnt.textContent = String(cueDraftSteps.length);
  const clr = $("#btnCbClearDraft");
  if (clr) clr.classList.toggle("hidden", cueDraftSteps.length === 0);
  const host = $("#cbDraftPreview");
  if (!host) return;
  host.classList.toggle("hidden", cueDraftSteps.length === 0);
  host.innerHTML = "";
  cueDraftSteps.forEach((st, idx) => {
    const chip = document.createElement("span");
    chip.className = "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono t-bg border t-line";
    chip.textContent = `Step ${idx + 1} (${st.time}s)`;
    const x = document.createElement("button");
    x.className = "text-red-400 font-bold ml-0.5 no-pin";
    x.textContent = "×";
    x.onclick = () => { cueDraftSteps.splice(idx, 1); renderCueDraftUI(); };
    chip.appendChild(x);
    host.appendChild(chip);
  });
}

const cueEditSelectedStepMap = {}; // { [btnId]: stepIdx }

function bindCueFlashButtonEvents(el, btnId, isTimed = false) {
  el.classList.add(isTimed ? "is-timed-flash-pad" : "is-flash-pad");
  let activePid = null;
  let holdT0 = 0;
  let relTimer = null;
  const stopOnlyIfFlash = () => {
    const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(btnId) : null;
    if (sl && (sl.isFlash || sl.isTimedFlash) && !sl.isSwop) {
      stopCueSlotByBtnId(btnId, !!isTimed, true);
      if (typeof flushArtNetNow === "function") flushArtNetNow();
    }
  };
  const forceReleaseNow = () => {
    const hadPending = activePid !== null || relTimer !== null;
    if (relTimer) { clearTimeout(relTimer); relTimer = null; }
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    if (!hadPending) return;
    stopOnlyIfFlash();
  };
  const startHold = (e) => {
    if (customPickMode) return;
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    if (relTimer) { clearTimeout(relTimer); relTimer = null; }
    activePid = e.pointerId;
    holdT0 = performance.now();
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.add(forceReleaseNow);
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    notifyAiOperatorOverride("cuebtn:" + btnId);
    startCueButton(btnId, "button", 0, 0, null, { isFlash: true, isTimedFlash: !!isTimed });
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  };
  const endHold = (e) => {
    if (activePid === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== activePid) return;
    activePid = null;
    const remMs = (e && (e.type === "pointercancel" || e.type === "lostpointercapture")) ? 0 : Math.max(0, 120 - (performance.now() - holdT0));
    if (remMs > 12) {
      relTimer = setTimeout(() => {
        relTimer = null;
        if (activePid === null) {
          if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
          stopOnlyIfFlash();
        }
      }, remMs);
    } else {
      if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
      stopOnlyIfFlash();
    }
  };
  el.addEventListener("pointerdown", startHold);
  el.addEventListener("pointerup", endHold);
  el.addEventListener("pointercancel", endHold);
  el.addEventListener("lostpointercapture", endHold);
}

function bindCueTimedFlashButtonEvents(el, btnId) {
  return bindCueFlashButtonEvents(el, btnId, true);
}

function bindCueSwopButtonEvents(el, btnId) {
  el.classList.add("is-swop-pad");
  let activePid = null;
  let holdT0 = 0;
  let relTimer = null;
  const stopOnlyIfSwop = () => {
    const sl = typeof getCueSlotByBtnId === "function" ? getCueSlotByBtnId(btnId) : null;
    if (sl && sl.isSwop) {
      stopCueSlotByBtnId(btnId, false, true);
      if (typeof flushArtNetNow === "function") flushArtNetNow();
    }
  };
  const forceReleaseNow = () => {
    const hadPending = activePid !== null || relTimer !== null;
    if (relTimer) { clearTimeout(relTimer); relTimer = null; }
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    if (!hadPending) return;
    stopOnlyIfSwop();
  };
  const startHold = (e) => {
    if (customPickMode) return;
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    if (relTimer) { clearTimeout(relTimer); relTimer = null; }
    activePid = e.pointerId;
    holdT0 = performance.now();
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.add(forceReleaseNow);
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    notifyAiOperatorOverride("cuebtn:" + btnId);
    startCueButton(btnId, "button", 0, 0, null, { isSwop: true });
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  };
  const endHold = (e) => {
    if (activePid === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== activePid) return;
    activePid = null;
    const remMs = (e && (e.type === "pointercancel" || e.type === "lostpointercapture")) ? 0 : Math.max(0, 120 - (performance.now() - holdT0));
    if (remMs > 12) {
      relTimer = setTimeout(() => {
        relTimer = null;
        if (activePid === null) {
          if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
          stopOnlyIfSwop();
        }
      }, remMs);
    } else {
      if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
      stopOnlyIfSwop();
    }
  };
  el.addEventListener("pointerdown", startHold);
  el.addEventListener("pointerup", endHold);
  el.addEventListener("pointercancel", endHold);
  el.addEventListener("lostpointercapture", endHold);
}

function syncCueTempFaderUI(btnId) {
  if (!btnId) return;
  const pct = clamp(Math.round((cueTempValues && cueTempValues[btnId]) || 0), 0, 100);
  const isOn = pct > 0;
  document.querySelectorAll(`.cue-temp-track[data-temp-btn="${btnId}"]`).forEach((trk) => {
    setHorizontalTrackVisual(trk, pct, 100);
  });
  document.querySelectorAll(`.cue-temp-pct[data-temp-btn="${btnId}"]`).forEach((outEl) => {
    outEl.textContent = pct + "%";
  });
  document.querySelectorAll(`.cue-temp-card[data-cuebtn-id="${btnId}"]`).forEach((card) => {
    card.classList.toggle("is-running", isOn);
  });
  document.querySelectorAll(`.custom-tile.is-temp-tile[data-temp-btn="${btnId}"]`).forEach((tile) => {
    tile.classList.toggle("is-active", isOn);
    tile.setAttribute("aria-pressed", String(isOn));
  });
}

function syncPlaybackExecUI() {
  const fBits = (typeof playbackAttrFilterBits === "number") ? (playbackAttrFilterBits & ATTR_BIT_ALL) : ATTR_BIT_ALL;
  const sBits = (typeof playbackStompBits === "number") ? (playbackStompBits & STOMP_BIT_ALL) : 0;
  const filterNarrowed = fBits !== ATTR_BIT_ALL;
  const stompOn = sBits !== 0;

  const btn = $("#btnCueExecTools");
  const pane = $("#cueExecToolsPane");
  if (pane) pane.classList.toggle("hidden", !cueExecToolsOpen);
  if (btn) {
    btn.setAttribute("aria-expanded", String(!!cueExecToolsOpen));
    btn.setAttribute("aria-pressed", String(filterNarrowed || stompOn));
    btn.classList.toggle("btn-danger", stompOn);
    btn.classList.toggle("btn-cyan", !stompOn && filterNarrowed);
    if (stompOn && filterNarrowed) btn.textContent = `🎛 ${formatAttrBitsShort(fBits)} · 🛑${formatStompBitsShort(sBits)}`;
    else if (stompOn) btn.textContent = `🛑 Stomp: ${formatStompBitsShort(sBits)}`;
    else if (filterNarrowed) btn.textContent = `🎛 Filter: ${formatAttrBitsShort(fBits)}`;
    else btn.textContent = "🎛 Filter/Stomp";
  }

  const bitMap = { dim: ATTR_BIT_DIM, pos: ATTR_BIT_POS, col: ATTR_BIT_COL, gobo: ATTR_BIT_BEAM, fx: ATTR_BIT_FX };
  $$("#cueExecToolsPane .cue-pfilt-btn").forEach((b) => {
    const bit = bitMap[b.dataset.pfilt] || 0;
    b.setAttribute("aria-pressed", String(!!(fBits & bit)));
  });
  if ($("#btnPlayAttrFilterReset")) $("#btnPlayAttrFilterReset").classList.toggle("hidden", !filterNarrowed);

  $$("#cueExecToolsPane .cue-stomp-btn").forEach((b) => {
    const sb = stompModeToBits(b.dataset.stomp);
    const on = sb === STOMP_BIT_ALL ? (sBits === STOMP_BIT_ALL) : ((sBits & sb) === sb && sb > 0);
    b.setAttribute("aria-pressed", String(on));
  });
  if ($("#btnPlayStompClear")) $("#btnPlayStompClear").classList.toggle("hidden", !stompOn);

  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof syncCustomLayerBadgeAndDrawer === "function") syncCustomLayerBadgeAndDrawer(false);
}

function syncCueListRunningStates() {
  const host = $("#cueList");
  if (!host) return;
  let needTrayReconcile = false;
  // Mode Live: update .is-running, progress bar & Per-Scene Live expand pill in-place (NEVER destroys held Flash/Swop/Temp!)
  host.querySelectorAll(".cue-pad-card[data-cuebtn-id]").forEach((card) => {
    const bid = card.dataset.cuebtnId;
    const slot = getCueSlotByBtnId(bid);
    const isRun = !!slot;
    card.classList.toggle("is-running", isRun);
    const prog = card.querySelector(".cue-pad-prog");
    if (prog) prog.style.width = isRun ? Math.round((slot.progress || 0) * 100) + "%" : "0%";
    const liveTog = card.querySelector(".cue-live-fx-tog");
    if (liveTog) {
      liveTog.classList.toggle("hidden", !isRun);
      const isMod = isRun && (Math.abs((slot.speedMul ?? 1) - 1) > 0.01 || (slot.sizeMul ?? 1) < 0.99 || (slot.phaseOffsetDeg || 0) > 0 || (slot.playDir && slot.playDir !== (slot.curBtn && slot.curBtn.playDir || "fwd")));
      liveTog.classList.toggle("is-mod", isMod);
    }
  });
  if (typeof cueSlotLiveExpandedId === "string" && cueSlotLiveExpandedId) {
    const expSlot = getCueSlotByBtnId(cueSlotLiveExpandedId);
    if (!expSlot) {
      cueSlotLiveExpandedId = "";
      needTrayReconcile = true;
    } else {
      const tray = host.querySelector(`.cue-slot-live-tray[data-tray-btn="${cueSlotLiveExpandedId}"]`);
      if (!tray) {
        needTrayReconcile = true;
      } else {
        const spOut = tray.querySelector(".cslt-spd-out");
        const szOut = tray.querySelector(".cslt-sz-out");
        const phOut = tray.querySelector(".cslt-ph-out");
        const curSpd = clamp(expSlot.speedMul ?? 1, 0.25, 4.0);
        const curSz = Math.round(clamp((expSlot.sizeMul ?? 1) * 100, 0, 100));
        const curPh = Math.round(clamp(expSlot.phaseOffsetDeg || 0, 0, 360));
        if (spOut) spOut.textContent = curSpd.toFixed(2).replace(/\.00$/, ".0") + "×";
        if (szOut) szOut.textContent = curSz + "%";
        if (phOut) phOut.textContent = curPh + "°";
        const spInp = tray.querySelector(".cslt-spd-inp");
        const szInp = tray.querySelector(".cslt-sz-inp");
        const phInp = tray.querySelector(".cslt-ph-inp");
        if (spInp && document.activeElement !== spInp) { spInp.value = String(curSpd); if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(spInp); }
        if (szInp && document.activeElement !== szInp) { szInp.value = String(curSz); if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(szInp); }
        if (phInp && document.activeElement !== phInp) { phInp.value = String(curPh); if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(phInp); }
        tray.querySelectorAll(".cslt-dir-btn").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.dir === (expSlot.playDir || "fwd")));
        });
      }
    }
  }
  if (needTrayReconcile && activeTab === "cue" && !cueViewEditMode) {
    renderCueList();
    return;
  }
  host.querySelectorAll(".cue-temp-card[data-cuebtn-id]").forEach((card) => {
    syncCueTempFaderUI(card.dataset.cuebtnId);
  });
  // Mode Edit: update .is-playing & Test button label in-place (NEVER breaks active text inputs!)
  host.querySelectorAll(".cue-item[data-cuebtn-id]").forEach((box) => {
    const bid = box.dataset.cuebtnId;
    const isRun = isCueBtnRunning(bid);
    box.classList.toggle("is-playing", isRun);
    const bTest = box.querySelector(".cue-edit-test-btn");
    if (bTest) {
      const stepsCnt = bTest.dataset.stepsCnt || "1";
      bTest.textContent = isRun ? "■ Stop" : `▶ Tes (${stepsCnt}S)`;
    }
  });
}

function syncCueMibUI(forcePopulate = false) {
  const cfg = (state && state.mibCfg) || makeDefaultMibCfg();
  $$(".cue-sub-tab").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.ctab || "main") === cueSubTab)));
  if ($("#cueMainPane")) $("#cueMainPane").classList.toggle("hidden", cueSubTab !== "main");
  if ($("#cueMibPane")) $("#cueMibPane").classList.toggle("hidden", cueSubTab !== "mib");
  if ($("#cueDotMib")) $("#cueDotMib").classList.toggle("hidden", !cfg.enabled);
  if ($("#mibSettingDirtyBadge")) $("#mibSettingDirtyBadge").classList.toggle("hidden", !mibSettingsDirty);
  if (forcePopulate || !mibSettingsDirty) {
    if ($("#mibScopeSel")) $("#mibScopeSel").value = cfg.scope || "all";
    if ($("#mibModeSel")) $("#mibModeSel").value = cfg.mode || "in_park";
    if ($("#mibTimeModeSel")) $("#mibTimeModeSel").value = cfg.timeMode || "auto";
    if ($("#mibFixedSec")) $("#mibFixedSec").value = String(cfg.fixedSec ?? 1.2);
    if ($("#mibShutterPadMs")) $("#mibShutterPadMs").value = String(cfg.shutterPadMs ?? 180);
    if ($("#chkMibOptics")) $("#chkMibOptics").checked = cfg.includeOptics !== false;
    if ($("#mibFixedSecOut")) $("#mibFixedSecOut").textContent = Number(cfg.fixedSec ?? 1.2).toFixed(1) + "s";
    if ($("#mibShutterPadOut")) $("#mibShutterPadOut").textContent = Math.round(cfg.shutterPadMs ?? 180) + "ms";
    if ($("#mibFixedSecWrap")) $("#mibFixedSecWrap").classList.toggle("hidden", (cfg.timeMode || "auto") !== "fixed");
    if (typeof updateFaderTrackFill === "function") {
      if ($("#mibFixedSec")) updateFaderTrackFill($("#mibFixedSec"));
      if ($("#mibShutterPadMs")) updateFaderTrackFill($("#mibShutterPadMs"));
    }
  }
}

function renderCueList() {
  const bk = getActiveCueBank();
  const btns = bk.buttons;

  if (typeof lastCueBarSig !== "undefined") lastCueBarSig = "";

  // Sync DMX Table Viewer source dropdown (selalu sinkron meski tidak sedang di Tab Cue)
  const dsrc = $("#dmxSource");
  if (dsrc) {
    const prevVal = dsrc.value;
    dsrc.innerHTML = "";
    dsrc.add(new Option("Sekarang (Live)", "live"));
    btns.forEach((b, i) => dsrc.add(new Option(`${i + 1}. ${b.name}`, "cb:" + b.id)));
    const hasPrev = Array.from(dsrc.options).some((o) => o.value === prevVal);
    dsrc.value = hasPrev ? prevVal : "live";
  }

  if (activeTab !== "cue") {
    markDmxDirty();
    syncCustomBoardActiveStates();
    return;
  }

  syncCueMibUI(false);

  if ($("#cueCountBadge")) $("#cueCountBadge").textContent = `(${btns.length})`;
  syncCueBuilderTargetOptions();
  syncCueBuilderTriggerFields();

  // Bank selector
  const bkSel = $("#cueBankSelect");
  if (bkSel) {
    bkSel.innerHTML = "";
    state.cueBanks.forEach((b) => bkSel.add(new Option(`${b.name} (${b.buttons.length})`, b.id)));
    bkSel.value = bk.id;
  }

  // Edit mode toggle & Live Lock hiding
  const isEdit = cueViewEditMode && !liveLocked;
  if ($("#btnCueViewMode")) {
    $("#btnCueViewMode").textContent = isEdit ? "✓ Mode Live" : "✎ Edit";
    $("#btnCueViewMode").setAttribute("aria-pressed", String(isEdit));
    $("#btnCueViewMode").classList.toggle("hidden", liveLocked);
  }
  $$(".cue-edit-ctrl").forEach((el) => el.classList.toggle("hidden", liveLocked));

  const host = $("#cueList");
  if (!host) return;
  host.innerHTML = "";

  if (!btns.length) {
    host.className = "space-y-2";
    host.innerHTML = '<div class="text-xs t-mute text-center py-5 rounded-xl border border-dashed t-line">Belum ada Tombol Cue di bank ini. Pakai <strong>⚡ Template</strong>, <strong>📥 Impor Cue</strong>, atau tekan <strong>💾 Simpan Jadi Tombol Cue</strong>.</div>';
    markDmxDirty();
    syncCustomBoardActiveStates();
    return;
  }

  const cueFrag = document.createDocumentFragment();
  if (!isEdit) {
    // MODE LIVE: Grid 2 kolom tombol Cue siap pencet (Toggle · Flash · Swop · Temp Fader!)
    host.className = "grid grid-cols-2 gap-2";
    btns.forEach((btn) => {
      const slot = getCueSlotByBtnId(btn.id);
      const isRun = !!slot;
      const pMode = normalizeCuePressMode(btn.pressMode);
      const prio = normalizeCuePriority(btn.priority);
      const mkBits = attrMaskObjToBits(btn.mask);
      const relBits = typeof normalizeReleaseMaskBits === "function" ? normalizeReleaseMaskBits(btn.releaseMaskBits) : ATTR_BIT_ALL;
      const latchBits = mkBits & (~relBits) & (ATTR_BIT_DIM | ATTR_BIT_POS | ATTR_BIT_COL | ATTR_BIT_BEAM);
      const haloHex = typeof resolveHaloColorHex === "function" ? resolveHaloColorHex(btn.haloColor) : "";
      const iconGlyph = typeof getStageIconGlyph === "function" ? getStageIconGlyph(btn.iconKey) : "";
      const stompBits = stompModeToBits(btn.stomp);
      const tgtLbl = getCueTargetShortLabel(btn.target);

      const appendMetaBadges = (rowEl) => {
        if (prio !== "ltp") {
          const pp = document.createElement("span");
          pp.className = `cue-meta-pill is-${prio}`;
          pp.textContent = prio.toUpperCase();
          rowEl.appendChild(pp);
        }
        if (pMode === "preload") {
          const pr = document.createElement("span");
          pr.className = "cue-meta-pill is-preload";
          pr.textContent = "PRE";
          rowEl.appendChild(pr);
        }
        if (mkBits !== ATTR_BIT_ALL) {
          const fp = document.createElement("span");
          fp.className = "cue-meta-pill is-filt";
          fp.textContent = formatAttrBitsShort(mkBits);
          rowEl.appendChild(fp);
        }
        if (latchBits) {
          const lp = document.createElement("span");
          lp.className = "cue-meta-pill is-latch";
          lp.title = "Release Mask: atribut ini tetap bertahan saat Cue dilepas";
          lp.textContent = "📌" + formatAttrBitsShort(latchBits);
          rowEl.appendChild(lp);
        }
        if (stompBits) {
          const sp = document.createElement("span");
          sp.className = "cue-meta-pill is-stomp";
          sp.textContent = "🛑" + formatStompBitsShort(stompBits);
          rowEl.appendChild(sp);
        }
        const hasStepRec = Array.isArray(btn.steps) && btn.steps.some((st) => st && st.recipeCol && st.recipeCol !== "none");
        if (btn.recipeCol || hasStepRec) {
          const rp = document.createElement("span");
          rp.className = "cue-meta-pill is-recipe";
          rp.textContent = "🎨" + (btn.recipeCol || "A/B");
          rowEl.appendChild(rp);
        }
      };

      if (pMode === "temp") {
        // Temp Fader Card (0% -> 100% multi-atribut proporsional · Pinnable ke Tab Custom!)
        const curPct = clamp(Math.round((cueTempValues && cueTempValues[btn.id]) || 0), 0, 100);
        const card = document.createElement("div");
        card.className = `cue-temp-card tag-${btn.color || "amber"}${haloHex ? " has-halo" : ""}${curPct > 0 ? " is-running" : ""}`;
        if (haloHex) card.style.setProperty("--tile-halo", haloHex);
        card.dataset.cuebtnId = btn.id;
        card.dataset.pinKey = "cuebtn:" + btn.id;
        card.dataset.pinLabel = btn.name;

        const topRow = document.createElement("div");
        topRow.className = "flex items-center justify-between gap-1 w-full";
        const nameSpan = document.createElement("span");
        nameSpan.className = "text-[11.5px] font-bold truncate flex-1";
        nameSpan.textContent = (iconGlyph ? (iconGlyph + " ") : "🎚 ") + btn.name;
        const pctBtn = document.createElement("button");
        pctBtn.type = "button";
        pctBtn.className = "cue-temp-pct no-pin shrink-0";
        pctBtn.dataset.tempBtn = btn.id;
        pctBtn.textContent = curPct + "%";
        pctBtn.title = "Ketuk untuk snap 0% ↔ 100%";
        pctBtn.onclick = (e) => {
          if (customPickMode) return;
          e.stopPropagation();
          const nowP = (cueTempValues && cueTempValues[btn.id]) || 0;
          setCueTempFader(btn.id, nowP > 0 ? 0 : 100);
          if (typeof flushArtNetNow === "function") flushArtNetNow();
        };
        topRow.append(nameSpan, pctBtn);

        const metaRow = document.createElement("div");
        metaRow.className = "flex items-center gap-1 flex-wrap";
        const tgtPill = document.createElement("span");
        tgtPill.className = "cue-tgt-pill";
        tgtPill.textContent = tgtLbl;
        metaRow.appendChild(tgtPill);
        appendMetaBadges(metaRow);

        const track = document.createElement("div");
        track.className = "hfader-track hcol-cyan cue-temp-track no-pin";
        track.dataset.tempBtn = btn.id;
        track.dataset.val = String(curPct);
        track.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
        setHorizontalTrackVisual(track, curPct, 100);
        if (typeof bindHorizontalFaderTrack === "function") {
          bindHorizontalFaderTrack(track, 100, 0, null, (v) => {
            if (customPickMode) return;
            setCueTempFader(btn.id, v);
            if (typeof flushArtNetNow === "function") flushArtNetNow();
          }, null, { noTapJump: true });
        }

        card.append(topRow, metaRow, track);
        cueFrag.appendChild(card);
        return;
      }

      const isFlash = pMode === "flash";
      const isTimedFlash = pMode === "timed_flash";
      const isSwop = pMode === "swop";
      const isPreload = pMode === "preload";
      const card = document.createElement("button");
      card.type = "button";
      card.className = `cue-pad-card tag-${btn.color || "amber"}${haloHex ? " has-halo" : ""}${isRun ? " is-running" : ""}`;
      if (haloHex) card.style.setProperty("--tile-halo", haloHex);
      card.dataset.cuebtnId = btn.id;
      card.dataset.pinKey = "cuebtn:" + btn.id;
      card.dataset.pinLabel = btn.name;

      const trigIcon = isSwop
        ? "☀Solo"
        : (isTimedFlash
            ? "⚡~Ekor"
            : (isFlash
                ? "⚡Tahan"
                : (isPreload
                    ? "🛡NoDim"
                    : (btn.trigger === "go" ? "👆GO" : (btn.trigger === "beat" ? `🎵${btn.beats}B` : `⏱${btn.steps[0].time}s`)))));
      const dirSym = btn.playDir === "rev" ? "◀" : (btn.playDir === "bounce" ? "⇄" : "");
      const loopTag = (btn.loopCount || 0) > 0
        ? `${btn.loopCount}×${btn.jumpToCueId ? "→" : ""}`
        : (btn.steps.length > 1 ? (btn.loop ? "🔁" : (btn.jumpToCueId ? "1×→" : "1×")) : (btn.jumpToCueId ? "→" : ""));
      const dfx = btn.dynamicFx;
      const fxTag = (btn.mask && btn.mask.fx && dfx && (dfx.patActive || dfx.parPatActive || dfx.strobePatActive || dfx.chaseActive || dfx.phaserActive || dfx.pixelMapActive))
        ? (dfx.pixelMapActive ? " · PIXEL" : (dfx.phaserActive ? " · PHASER" : " · FX"))
        : "";
      const stepTag = btn.steps.length > 1 ? `${btn.steps.length} Step` : "1 Look";

      const topRow = document.createElement("div");
      topRow.className = "flex items-center justify-between gap-1 w-full";
      const led = document.createElement("span");
      led.className = "led-dot";
      led.style.marginBottom = "0";
      led.setAttribute("aria-hidden", "true");
      const rightPills = document.createElement("div");
      rightPills.className = "flex items-center gap-0.5 flex-wrap justify-end min-w-0";
      appendMetaBadges(rightPills);
      const tgtPill = document.createElement("span");
      tgtPill.className = "cue-tgt-pill";
      tgtPill.textContent = tgtLbl;
      rightPills.appendChild(tgtPill);
      if (!isFlash && !isTimedFlash && !isSwop) {
        const liveTog = document.createElement("span");
        liveTog.className = "cue-live-fx-tog no-pin" + (isRun ? "" : " hidden") + (cueSlotLiveExpandedId === btn.id ? " is-open" : "");
        liveTog.textContent = "🎛";
        liveTog.title = "Kontrol Live Per-Scene (Speed / Size / Phase / Arah)";
        liveTog.setAttribute("role", "button");
        liveTog.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); });
        liveTog.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          cueSlotLiveExpandedId = (cueSlotLiveExpandedId === btn.id) ? "" : btn.id;
          renderCueList();
        });
        rightPills.appendChild(liveTog);
      }
      topRow.append(led, rightPills);

      const titleDiv = document.createElement("div");
      titleDiv.className = "text-xs font-bold truncate leading-tight w-full mt-1";
      const prefixSym = iconGlyph || (isSwop ? "☀" : (isTimedFlash ? "⚡~" : (isFlash ? "⚡" : (isPreload ? "🛡" : ""))));
      titleDiv.textContent = (prefixSym ? (prefixSym + " ") : "") + btn.name;

      const subDiv = document.createElement("div");
      subDiv.className = "text-[10.5px] t-mute truncate mt-0.5 font-mono w-full";
      subDiv.textContent = `${loopTag ? loopTag + " " : ""}${dirSym ? dirSym + " " : ""}${stepTag} · ${trigIcon}${fxTag}`;

      const prog = document.createElement("div");
      prog.className = "cue-pad-prog";
      prog.style.width = isRun ? Math.round((slot.progress || 0) * 100) + "%" : "0%";

      card.append(topRow, titleDiv, subDiv, prog);
      if (isSwop) {
        bindCueSwopButtonEvents(card, btn.id);
      } else if (isTimedFlash) {
        bindCueTimedFlashButtonEvents(card, btn.id);
      } else if (isFlash) {
        bindCueFlashButtonEvents(card, btn.id, false);
      } else if (typeof bindFastLiveTap === "function") {
        bindFastLiveTap(card, () => toggleCueButton(btn.id), { mode: "tap" });
      } else {
        card.onclick = () => toggleCueButton(btn.id);
      }
      cueFrag.appendChild(card);

      // Per-Scene Live Control Tray (col-span-2 · hanya tampil saat kartu aktif & dibuka via 🎛!)
      if (isRun && slot && cueSlotLiveExpandedId === btn.id) {
        const tray = document.createElement("div");
        tray.className = "cue-slot-live-tray col-span-2 p-2 rounded-xl border t-panel-2 space-y-2 no-pin";
        tray.dataset.trayBtn = btn.id;

        const hdr = document.createElement("div");
        hdr.className = "flex items-center justify-between gap-1.5";
        const hTit = document.createElement("span");
        hTit.className = "text-[11px] font-bold truncate";
        hTit.style.color = "var(--cyan)";
        hTit.textContent = `🎛 Live Slot: ${btn.name}`;
        const hActs = document.createElement("div");
        hActs.className = "flex items-center gap-1 shrink-0";
        const bRst = document.createElement("button");
        bRst.type = "button";
        bRst.className = "btn btn-xs no-pin";
        bRst.textContent = "↺ Reset";
        bRst.onclick = () => { resetCueSlotLiveControls(btn.id); renderCueList(); };
        const bCls = document.createElement("button");
        bCls.type = "button";
        bCls.className = "btn btn-xs no-pin";
        bCls.textContent = "✕";
        bCls.onclick = () => { cueSlotLiveExpandedId = ""; renderCueList(); };
        hActs.append(bRst, bCls);
        hdr.append(hTit, hActs);

        const slGrid = document.createElement("div");
        slGrid.className = "grid grid-cols-3 gap-1.5 text-[10px] t-mute";

        const mkDial = (lblTxt, minV, maxV, stepV, curV, fmtVal, outCls, inpCls, onInp) => {
          const wrap = document.createElement("label");
          wrap.className = "flex flex-col gap-0.5";
          const top = document.createElement("span");
          top.className = "flex justify-between font-mono";
          const s1 = document.createElement("span"); s1.textContent = lblTxt;
          const s2 = document.createElement("span"); s2.className = `font-semibold t-ink ${outCls}`; s2.textContent = fmtVal;
          top.append(s1, s2);
          const inp = document.createElement("input");
          inp.type = "range"; inp.min = String(minV); inp.max = String(maxV); inp.step = String(stepV); inp.value = String(curV);
          inp.className = `fader fader-cyan ${inpCls}`;
          inp.oninput = (ev) => {
            onInp(Number(ev.target.value));
            if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
          };
          if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);
          wrap.append(top, inp);
          return wrap;
        };
        const curSpd = clamp(slot.speedMul ?? 1, 0.25, 4.0);
        const curSz = Math.round(clamp((slot.sizeMul ?? 1) * 100, 0, 100));
        const curPh = Math.round(clamp(slot.phaseOffsetDeg || 0, 0, 360));
        slGrid.append(
          mkDial("⚡ Speed", 0.25, 4, 0.05, curSpd, curSpd.toFixed(2).replace(/\.00$/, ".0") + "×", "cslt-spd-out", "cslt-spd-inp", (v) => setCueSlotLiveSpeed(btn.id, v)),
          mkDial("📐 Size", 0, 100, 5, curSz, curSz + "%", "cslt-sz-out", "cslt-sz-inp", (v) => setCueSlotLiveSize(btn.id, v)),
          mkDial("⟳ Phase", 0, 360, 15, curPh, curPh + "°", "cslt-ph-out", "cslt-ph-inp", (v) => setCueSlotLivePhase(btn.id, v))
        );

        const dirRow = document.createElement("div");
        dirRow.className = "flex items-center gap-1 pt-1 border-t t-line text-[10.5px]";
        const dirLbl = document.createElement("span");
        dirLbl.className = "t-mute font-semibold mr-1";
        dirLbl.textContent = "Arah:";
        dirRow.appendChild(dirLbl);
        [["fwd", "▶ Maju"], ["rev", "◀ Mundur"], ["bounce", "⇄ Bounce"]].forEach(([dk, dl]) => {
          const db = document.createElement("button");
          db.type = "button";
          db.className = "btn btn-xs cslt-dir-btn flex-1 no-pin";
          db.dataset.dir = dk;
          db.setAttribute("aria-pressed", String((slot.playDir || "fwd") === dk));
          db.textContent = dl;
          db.onclick = () => setCueSlotLiveDir(btn.id, dk);
          dirRow.appendChild(db);
        });

        tray.append(hdr, slGrid, dirRow);
        cueFrag.appendChild(tray);
      }
    });
    host.appendChild(cueFrag);
  } else {
    // MODE EDIT: Pengaturan lengkap + Editor Per-Step (S1/S2/S3...) + Target + Flash + Panduan Mixer
    host.className = "space-y-2.5";
    btns.forEach((btn, i) => {
      const isRun = isCueBtnRunning(btn.id);
      const selStepIdx = clamp(cueEditSelectedStepMap[btn.id] || 0, 0, Math.max(0, btn.steps.length - 1));
      cueEditSelectedStepMap[btn.id] = selStepIdx;

      const box = document.createElement("div");
      box.className = `cue-item tag-${btn.color || "amber"} space-y-2` + (isRun ? " is-playing" : "");
      box.dataset.cuebtnId = btn.id;
      box.style.borderLeftWidth = "4px";

      // Row 1: Order, Name, Color, Up/Down
      const r1 = document.createElement("div");
      r1.className = "flex items-center gap-1.5";
      const num = document.createElement("span");
      num.className = "text-[11px] font-mono font-bold px-1.5 py-0.5 rounded t-bg border t-line shrink-0";
      num.textContent = "#" + (i + 1);

      const nmInp = document.createElement("input");
      nmInp.type = "text"; nmInp.maxLength = 36; nmInp.value = btn.name;
      nmInp.className = "inp inp-sm flex-1 min-w-0 font-semibold";
      nmInp.onchange = (e) => {
        btn.name = e.target.value.trim().slice(0, 36) || ("Tombol Cue " + (i + 1));
        e.target.value = btn.name;
        persist(); renderCustomBoard();
      };

      const colSel = document.createElement("select");
      colSel.className = "inp inp-sm w-14 text-center";
      [["amber","🟠"],["cyan","🔵"],["emerald","🟢"],["rose","🔴"],["violet","🟣"],["slate","⚪"]].forEach(([v,t]) => colSel.add(new Option(t, v)));
      colSel.value = btn.color || "amber";
      colSel.onchange = (e) => { btn.color = e.target.value; persist(); renderCueList(); };

      const bUp = document.createElement("button");
      bUp.className = "btn btn-xs no-pin"; bUp.textContent = "↑"; bUp.disabled = i === 0;
      bUp.onclick = () => moveCue(i, -1);
      const bDn = document.createElement("button");
      bDn.className = "btn btn-xs no-pin"; bDn.textContent = "↓"; bDn.disabled = i === btns.length - 1;
      bDn.onclick = () => moveCue(i, 1);
      r1.append(num, nmInp, colSel, bUp, bDn);

      // Row 2: Target Lampu, Mode Toggle/Flash, Loop, Trigger
      const r2 = document.createElement("div");
      r2.className = "flex flex-wrap items-center gap-1.5 text-[11px]";

      const tgtSel = document.createElement("select");
      tgtSel.className = "inp inp-sm font-semibold";
      [["all","🎯 Semua"],["beam","💡 Beam"],["par","🌈 Par"],["strobe","⚡ Strobe"],["par_strobe","🌈+⚡ Par+Str"]].forEach(([v,t]) => tgtSel.add(new Option(t, v)));
      (state.customGroups || []).forEach((g) => tgtSel.add(new Option("★ " + g.name, "grp:" + g.id)));
      if ((btn.target || "").startsWith("sel:")) tgtSel.add(new Option("🎯 " + getCueTargetShortLabel(btn.target), btn.target));
      tgtSel.value = Array.from(tgtSel.options).some((o) => o.value === (btn.target || "all")) ? (btn.target || "all") : "all";
      tgtSel.onchange = (e) => {
        btn.target = e.target.value;
        const sl = getCueSlotByBtnId(btn.id);
        if (sl) {
          sl.targetIndices = resolveCueTargetIndices(btn.target || "all");
          sl.targetSet = new Set(sl.targetIndices);
          if (!sl.targetIndices.length) stopCueSlotByBtnId(btn.id, false, true);
        }
        persist(); renderCueList();
      };

      const modeSel = document.createElement("select");
      modeSel.className = "inp inp-sm";
      [
        ["toggle", "Toggle"],
        ["flash", "⚡ Flash"],
        ["timed_flash", "⚡~ Timed Flash"],
        ["swop", "☀ Swop"],
        ["temp", "🎚 Temp"],
        ["preload", "🛡 Preload (NoDim)"]
      ].forEach(([v, t]) => modeSel.add(new Option(t, v)));
      modeSel.value = normalizeCuePressMode(btn.pressMode);
      modeSel.onchange = (e) => {
        btn.pressMode = normalizeCuePressMode(e.target.value);
        if (isCueBtnRunning(btn.id)) stopCueSlotByBtnId(btn.id, false, false);
        persist(); renderCueList(); renderCustomBoard();
      };

      const lpBtn = document.createElement("button");
      lpBtn.className = "btn btn-xs no-pin" + (btn.loop ? " btn-acc" : "");
      lpBtn.textContent = btn.loop ? "🔁 Loop" : "1×";
      lpBtn.onclick = () => { btn.loop = !btn.loop; persist(); renderCueList(); };

      const dirEditSel = document.createElement("select");
      dirEditSel.className = "inp inp-sm";
      dirEditSel.title = "Arah putar step Cue (Maju / Mundur / Ping-Pong)";
      [["fwd", "▶ Maju"], ["rev", "◀ Mundur"], ["bounce", "⇄ Bounce"]].forEach(([v, t]) => dirEditSel.add(new Option(t, v)));
      dirEditSel.value = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(btn.playDir) : "fwd";
      dirEditSel.onchange = (e) => {
        btn.playDir = typeof normalizeCuePlayDir === "function" ? normalizeCuePlayDir(e.target.value) : "fwd";
        const sl = getCueSlotByBtnId(btn.id);
        if (sl) sl.playDir = btn.playDir;
        persist();
      };

      const lpCntSel = document.createElement("select");
      lpCntSel.className = "inp inp-sm font-mono";
      lpCntSel.title = "Jumlah putaran sebelum berhenti / lompat ke Cue target";
      lpCntSel.add(new Option("∞ Loop", "0"));
      for (let lc = 1; lc <= 16; lc++) lpCntSel.add(new Option(`${lc}×`, String(lc)));
      lpCntSel.value = String(Math.round(safeNum(btn.loopCount, 0, 16, 0)));
      lpCntSel.onchange = (e) => { btn.loopCount = Math.round(safeNum(e.target.value, 0, 16, 0)); persist(); };

      const jmpSel = document.createElement("select");
      jmpSel.className = "inp inp-sm";
      jmpSel.style.maxWidth = "130px";
      jmpSel.title = "Jump-to-Cue otomatis setelah selesai putaran";
      jmpSel.add(new Option("↳ Jump: Off", ""));
      state.cueBanks.forEach((bkIt) => {
        (bkIt.buttons || []).forEach((cand) => {
          if (cand && cand.id && cand.id !== btn.id) {
            jmpSel.add(new Option(`↳ ${cand.name}`, cand.id));
          }
        });
      });
      jmpSel.value = Array.from(jmpSel.options).some((o) => o.value === (btn.jumpToCueId || "")) ? (btn.jumpToCueId || "") : "";
      jmpSel.onchange = (e) => { btn.jumpToCueId = e.target.value || ""; persist(); };

      const trSel = document.createElement("select");
      trSel.className = "inp inp-sm";
      [["timer","⏱ Timer"],["beat","🎵 Beat"],["go","👆 GO"]].forEach(([v,t]) => trSel.add(new Option(t, v)));
      trSel.value = btn.trigger || "timer";
      trSel.onchange = (e) => { btn.trigger = e.target.value; persist(); renderCueList(); };

      const aiSel = document.createElement("select");
      aiSel.className = "inp inp-sm";
      [["","🤖 Off"],["intro","🤖 Intro"],["build","🤖 Build"],["drop","🤖 Drop"],["break","🤖 Break"],["mc","🤖 MC"]].forEach(([v,t]) => aiSel.add(new Option(t, v)));
      aiSel.value = btn.aiTag || "";
      aiSel.onchange = (e) => { btn.aiTag = e.target.value; persist(); };

      const recSel = document.createElement("select");
      recSel.className = "inp inp-sm";
      recSel.title = "Ikat warna Cue ini secara dinamis ke palet Recipe A/B";
      [["","🎨 Statis"],["A","🎨 Rec A"],["B","🎨 Rec B"],["AB","🎨 Split A/B"],["BA","🎨 Split B/A"]].forEach(([v,t]) => recSel.add(new Option(t, v)));
      recSel.value = typeof normalizeRecipeColSlot === "function" ? normalizeRecipeColSlot(btn.recipeCol) : "";
      recSel.onchange = (e) => {
        btn.recipeCol = typeof normalizeRecipeColSlot === "function" ? normalizeRecipeColSlot(e.target.value) : "";
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
        persist(); renderCueList();
      };

      r2.append(tgtSel, modeSel, lpBtn, dirEditSel, lpCntSel, jmpSel, trSel, aiSel, recSel);

      // Row 3: Editor Per-Step (Chip S1, S2, S3... untuk Pratinjau, Timpa Step & Hapus Step!)
      const rStep = document.createElement("div");
      rStep.className = "p-1.5 rounded-lg t-bg border t-line space-y-1.5";
      const chipBar = document.createElement("div");
      chipBar.className = "flex flex-wrap items-center gap-1";
      btn.steps.forEach((stItem, sIdx) => {
        const sc = document.createElement("button");
        sc.type = "button";
        sc.className = "btn btn-xs cue-step-chip no-pin" + (sIdx === selStepIdx ? " is-sel" : "");
        const alCnt = (stItem && Array.isArray(stItem.autoloads)) ? stItem.autoloads.length : 0;
        sc.textContent = alCnt > 0 ? `S${sIdx + 1} 🔗${alCnt}` : `S${sIdx + 1}`;
        sc.title = `Pilih Step ${sIdx + 1} (Fade ${stItem.time}s · Tahan ${stItem.hold ?? 0}s${alCnt ? (" · " + alCnt + " Autoload") : ""})`;
        sc.onclick = () => {
          cueEditSelectedStepMap[btn.id] = sIdx;
          renderCueList();
        };
        chipBar.appendChild(sc);
      });
      const bAddSt = document.createElement("button");
      bAddSt.type = "button";
      bAddSt.className = "btn btn-xs btn-cyan cue-step-chip no-pin";
      bAddSt.textContent = "+ Step";
      bAddSt.onclick = () => {
        const isB = typeof faderBlind !== "undefined" && faderBlind;
        const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
        const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
        pushUndo(isB, safeFx, safeEx);
        const ref = btn.steps[btn.steps.length - 1] || { time: 1.0, hold: 0.3 };
        btn.steps.push({ time: ref.time, hold: ref.hold, state: snapAll(false) });
        cueEditSelectedStepMap[btn.id] = btn.steps.length - 1;
        persist(); renderCueList();
        showToast(`Step S${btn.steps.length} ditambahkan ke "${btn.name}".`, "ok");
      };
      chipBar.appendChild(bAddSt);

      const curStepObj = btn.steps[selStepIdx] || btn.steps[0];
      const stepActRow = document.createElement("div");
      stepActRow.className = "flex flex-wrap items-center gap-1.5 text-[11px] t-mute";
      const mkNum = (lbl, val, maxV, stepV, onV) => {
        const w = document.createElement("label");
        w.className = "inline-flex items-center gap-1";
        const ni = document.createElement("input");
        ni.type = "number"; ni.min = "0"; ni.max = String(maxV); ni.step = String(stepV);
        ni.value = val === null ? "" : String(val);
        ni.className = "inp inp-sm w-14 font-mono text-center";
        ni.style.minHeight = "24px";
        ni.onchange = (e) => { onV(e.target.value); persist(); };
        w.append(document.createTextNode(lbl), ni);
        return w;
      };
      stepActRow.append(
        mkNum(`S${selStepIdx + 1} Fade`, curStepObj.time, 60, 0.1, (v) => { curStepObj.time = safeNum(v, 0, 60, 1.0); }),
        mkNum("Tahan", curStepObj.hold ?? 0.3, 30, 0.1, (v) => { curStepObj.hold = safeNum(v, 0, 30, 0.3); })
      );
      const stRecSel = document.createElement("select");
      stRecSel.className = "inp inp-sm";
      stRecSel.style.minHeight = "24px";
      stRecSel.title = `Warna Recipe khusus Step S${selStepIdx + 1}`;
      [["","🎨 Ikut Cue"],["none","Statis"],["A","Rec A"],["B","Rec B"],["AB","Split A/B"],["BA","Split B/A"]].forEach(([v,t]) => stRecSel.add(new Option(t, v)));
      stRecSel.value = typeof normalizeStepRecipeColSlot === "function" ? normalizeStepRecipeColSlot(curStepObj.recipeCol) : "";
      stRecSel.onchange = (e) => {
        curStepObj.recipeCol = typeof normalizeStepRecipeColSlot === "function" ? normalizeStepRecipeColSlot(e.target.value) : "";
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
        persist();
      };
      stepActRow.append(stRecSel);
      if (btn.trigger === "beat") {
        const bSel = document.createElement("select");
        bSel.className = "inp inp-sm font-mono";
        bSel.style.minHeight = "24px";
        const bOpts = (typeof BEAT_FRACTION_OPTIONS !== "undefined" && Array.isArray(BEAT_FRACTION_OPTIONS))
          ? BEAT_FRACTION_OPTIONS
          : [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 16];
        bOpts.forEach((n) => bSel.add(new Option(n + "B", String(n))));
        const curB = typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(btn.beats, 2) : (Number(btn.beats) || 2);
        if (!bOpts.includes(curB)) bSel.add(new Option(curB + "B", String(curB)));
        bSel.value = String(curB);
        bSel.onchange = (e) => { btn.beats = typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(e.target.value, 2) : (Number(e.target.value) || 2); persist(); };
        stepActRow.append(bSel);
      }

      const isPrevOn = (typeof editStepPreviewKey !== "undefined") && editStepPreviewKey === `${btn.id}:${selStepIdx}`;
      const bEye = document.createElement("button");
      bEye.type = "button";
      bEye.className = "btn btn-xs no-pin ml-auto" + (isPrevOn ? " btn-cyan" : "");
      bEye.textContent = isPrevOn ? `👁 S${selStepIdx + 1} ON` : `👁 Intip`;
      bEye.title = `Lihat wujud Step S${selStepIdx + 1} di layar 3D`;
      bEye.onclick = () => toggleEditStepPreview(btn.id, selStepIdx);

      const isBlindEditingThis = !!(typeof faderBlind !== "undefined" && faderBlind && typeof blindCueTarget !== "undefined" && blindCueTarget && blindCueTarget.btnId === btn.id && blindCueTarget.stepIdx === selStepIdx);
      const bBlindEd = document.createElement("button");
      bBlindEd.type = "button";
      bBlindEd.className = "btn btn-xs no-pin" + (isBlindEditingThis ? " btn-acc" : "");
      bBlindEd.textContent = isBlindEditingThis ? "🕶 Editing..." : "🕶 Edit Blind";
      bBlindEd.title = `Edit Step S${selStepIdx + 1} di layar 3D secara Blind (panggung tetap Live Jalan, tidak terganggu!) lalu klik Update Cue`;
      bBlindEd.onclick = () => {
        if (typeof startBlindEditCueStep === "function") startBlindEditCueStep(btn.id, selStepIdx);
      };

      const bPull = document.createElement("button");
      bPull.type = "button";
      bPull.className = "btn btn-xs btn-cyan no-pin";
      bPull.textContent = "📥 Include";
      bPull.title = `Include Step S${selStepIdx + 1} ke Programmer (hanya target & atribut mask Cue, tanpa mengubah Cue sumber; aman di Live & Blind)`;
      bPull.onclick = () => {
        if (typeof includeCueToProgrammer === "function") {
          includeCueToProgrammer(btn.id, selStepIdx);
        }
      };

      const bUpdSt = document.createElement("button");
      bUpdSt.type = "button";
      bUpdSt.className = "btn btn-xs btn-acc no-pin";
      bUpdSt.textContent = `Timpa S${selStepIdx + 1}`;
      bUpdSt.title = `Simpan posisi lampu sekarang menimpa Step S${selStepIdx + 1}`;
      bUpdSt.onclick = () => {
        const isB = typeof faderBlind !== "undefined" && faderBlind;
        const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
        const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
        pushUndo(isB, safeFx, safeEx);
        btn.steps[selStepIdx].state = snapAll(false);
        if (selStepIdx === 0 && btn.mask && btn.mask.fx) {
          const capFx = captureCurrentDynamicFxRecipe(btn.target || "all");
          if (capFx) btn.dynamicFx = capFx;
        }
        clearEditStepPreview();
        persist(); renderCueList();
        showToast(`Step S${selStepIdx + 1} di "${btn.name}" diperbarui.`, "ok");
      };
      stepActRow.append(bEye, bBlindEd, bPull, bUpdSt);

      if (btn.steps.length > 1) {
        const bDelSt = document.createElement("button");
        bDelSt.type = "button";
        bDelSt.className = "btn btn-xs btn-danger no-pin";
        bDelSt.textContent = `× S${selStepIdx + 1}`;
        bDelSt.onclick = () => {
          const isB = typeof faderBlind !== "undefined" && faderBlind;
          const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
          const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
          pushUndo(isB, safeFx, safeEx);
          clearEditStepPreview();
          if (isB && typeof blindCueTarget !== "undefined" && blindCueTarget && blindCueTarget.btnId === btn.id) {
            if (blindCueTarget.stepIdx === selStepIdx) {
              if (typeof revertFaderBlind === "function") revertFaderBlind(true);
            } else if (selStepIdx < blindCueTarget.stepIdx) {
              blindCueTarget.stepIdx = Math.max(0, blindCueTarget.stepIdx - 1);
              if (typeof syncBlindBarUI === "function") syncBlindBarUI();
            }
          }
          btn.steps.splice(selStepIdx, 1);
          const runSl = getCueSlotByBtnId(btn.id);
          if (runSl) runSl.stepIdx = clamp(runSl.stepIdx, 0, Math.max(0, btn.steps.length - 1));
          cueEditSelectedStepMap[btn.id] = Math.max(0, selStepIdx - 1);
          persist(); renderCueList();
          showToast(`Step S${selStepIdx + 1} dihapus.`, "info");
        };
        stepActRow.append(bDelSt);
      }

      // Lipatan Lanjutan Per Kartu: Priority · OoO · Stomp · Filter Atribut · Kurva · MIB · Timecode
      const advDet = document.createElement("details");
      advDet.className = "ai-tuning-box";
      const advSum = document.createElement("summary");
      advSum.className = "ai-tuning-summary";
      advSum.style.cssText = "padding:4px 8px;font-size:10.5px";
      const curPrio = normalizeCuePriority(btn.priority);
      const curMkBits = attrMaskObjToBits(btn.mask);
      const curRelBits = typeof normalizeReleaseMaskBits === "function" ? normalizeReleaseMaskBits(btn.releaseMaskBits) : ATTR_BIT_ALL;
      const curLatchBits = curMkBits & (~curRelBits) & (ATTR_BIT_DIM | ATTR_BIT_POS | ATTR_BIT_COL | ATTR_BIT_BEAM);
      const curStomp = normalizeCueStompMode(btn.stomp);
      const advTags = [
        curPrio.toUpperCase(),
        btn.offOnOverwrite === false ? "OoO:Off" : "",
        curStomp ? ("🛑" + formatStompBitsShort(stompModeToBits(curStomp))) : "",
        curMkBits !== ATTR_BIT_ALL ? formatAttrBitsShort(curMkBits) : "",
        curLatchBits ? ("📌" + formatAttrBitsShort(curLatchBits)) : "",
        btn.haloColor ? "Halo" : "",
        btn.iconKey ? (getStageIconGlyph(btn.iconKey) || "Ikon") : "",
        btn.curve && btn.curve !== "smooth" ? btn.curve : "",
        btn.mib ? "MIB" : "",
        btn.timecodeSec !== null ? ("@" + btn.timecodeSec + "s") : ""
      ].filter(Boolean).join(" · ");
      advSum.textContent = `⚙ Lanjutan (${advTags || "LTP"})`;
      const advBody = document.createElement("div");
      advBody.className = "p-1.5 space-y-1.5 border-t t-line text-[11px] t-mute";

      const execRow = document.createElement("div");
      execRow.className = "flex flex-wrap items-center gap-1.5";
      const prioSel = document.createElement("select");
      prioSel.className = "inp inp-sm font-semibold"; prioSel.style.minHeight = "24px";
      [["ltp","Prio: LTP"],["htp","Prio: HTP"],["high","Prio: High"],["super","Prio: Super"]].forEach(([v,t]) => prioSel.add(new Option(t, v)));
      prioSel.value = curPrio;
      prioSel.onchange = (e) => {
        btn.priority = normalizeCuePriority(e.target.value);
        const sl = getCueSlotByBtnId(btn.id);
        if (sl) {
          const isSuperNow = getCuePriorityRank(btn.priority) >= 4 || !!sl.isSwop;
          if (isSuperNow && sl.pausedByLook) {
            if (!sl.paused) {
              const dt = Math.max(0, (activeNowMs || performance.now()) - (sl.lookPauseMs || 0));
              sl.stepT0Ms += dt;
              sl.lastBeatTickMs += dt;
              sl.lastTickMs = activeNowMs || performance.now();
            }
            sl.pausedByLook = false;
          } else if (!isSuperNow && typeof liveOverride !== "undefined" && liveOverride && liveOverride.look && !sl.pausedByLook) {
            const touchesBeam = Array.isArray(sl.targetIndices) && sl.targetIndices.some((idx) => state.fx[idx] && state.fx[idx].type === "beam");
            if (liveOverride.look !== "park" || touchesBeam) {
              sl.pausedByLook = true;
              sl.lookPauseMs = activeNowMs || performance.now();
            }
          }
          if (typeof _compareSlotPriorityOrder === "function" && cueSlots.length > 1) {
            cueSlots.sort(_compareSlotPriorityOrder);
          }
          if (typeof syncPrimaryCueRunnerRef === "function") syncPrimaryCueRunnerRef();
          if (typeof syncCueRunnerBadges === "function") syncCueRunnerBadges();
          if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
        }
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        persist(); renderCueList();
      };

      const stompSel = document.createElement("select");
      stompSel.className = "inp inp-sm"; stompSel.style.minHeight = "24px";
      [["","Stomp: Off"],["all","🛑 Semua FX"],["motion","🛑 Gerak PT"],["coldim","🛑 Col+Dim FX"],["color","🛑 Warna FX"],["dim","🛑 Dimmer FX"]].forEach(([v,t]) => stompSel.add(new Option(t, v)));
      stompSel.value = curStomp;
      stompSel.onchange = (e) => { btn.stomp = normalizeCueStompMode(e.target.value); if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache(); persist(); renderCueList(); };

      const oooLbl = document.createElement("label");
      oooLbl.className = "inline-flex items-center gap-1 cursor-pointer t-ink";
      oooLbl.title = "Off-on-Overwritten: otomatis matikan Cue ini jika tertimpa penuh oleh Cue toggle lain";
      const oooChk = document.createElement("input");
      oooChk.type = "checkbox"; oooChk.checked = btn.offOnOverwrite !== false; oooChk.className = "accent-amber-400";
      oooChk.onchange = (e) => { btn.offOnOverwrite = e.target.checked; persist(); renderCueList(); };
      oooLbl.append(oooChk, document.createTextNode("OoO"));
      execRow.append(prioSel, stompSel, oooLbl);

      const filtRow = document.createElement("div");
      filtRow.className = "flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 border-t t-line";
      const filtTitle = document.createElement("span");
      filtTitle.className = "font-semibold t-ink";
      filtTitle.textContent = "Filter:";
      filtRow.appendChild(filtTitle);
      if (!btn.mask || typeof btn.mask !== "object") btn.mask = { pos: true, col: true, dim: true, gobo: true, fx: true };
      [["dim","DIM"],["pos","PT"],["col","COL"],["gobo","OPT"],["fx","FX"]].forEach(([mkKey, mkLbl]) => {
        const ml = document.createElement("label");
        ml.className = "inline-flex items-center gap-0.5 cursor-pointer select-none font-mono text-[10.5px]";
        const mc = document.createElement("input");
        mc.type = "checkbox"; mc.checked = btn.mask[mkKey] !== false; mc.className = "accent-amber-400";
        mc.onchange = (e) => {
          btn.mask[mkKey] = e.target.checked;
          if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
          persist(); renderCueList();
        };
        ml.append(mc, document.createTextNode(mkLbl));
        filtRow.appendChild(ml);
      });

      const timingRow = document.createElement("div");
      timingRow.className = "flex flex-wrap items-center gap-1.5 pt-1 border-t t-line";
      const crvSel = document.createElement("select");
      crvSel.className = "inp inp-sm"; crvSel.style.minHeight = "24px";
      [["smooth","Kurva: Smooth"],["linear","Kurva: Linear"],["snap","Kurva: Snap"]].forEach(([v,t]) => crvSel.add(new Option(t, v)));
      crvSel.value = btn.curve || "smooth";
      crvSel.onchange = (e) => { btn.curve = e.target.value; persist(); renderCueList(); };

      const snSel = document.createElement("select");
      snSel.className = "inp inp-sm font-mono"; snSel.style.minHeight = "24px";
      [["0","Col/Gb 0%"],["0.5","Col/Gb 50%"],["1","Col/Gb 100%"]].forEach(([v,t]) => snSel.add(new Option(t, v)));
      snSel.value = String(Number.isFinite(Number(btn.snapAt)) ? Number(btn.snapAt) : 0.5);
      snSel.onchange = (e) => { btn.snapAt = Number(e.target.value); persist(); };

      const mibLbl = document.createElement("label");
      mibLbl.className = "inline-flex items-center gap-1 cursor-pointer";
      const mibChk = document.createElement("input");
      mibChk.type = "checkbox"; mibChk.checked = !!btn.mib; mibChk.className = "accent-amber-400";
      mibChk.onchange = (e) => { btn.mib = e.target.checked; persist(); renderCueList(); };
      mibLbl.append(mibChk, document.createTextNode("MIB"));

      const tcWrap = mkNum("TC(s)", btn.timecodeSec, 3600, 0.5, (v) => { btn.timecodeSec = v === "" ? null : Math.max(0, Number(v) || 0); });
      timingRow.append(crvSel, snSel, mibLbl, tcWrap);

      const relRow = document.createElement("div");
      relRow.className = "flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 border-t t-line";
      const relTitle = document.createElement("span");
      relTitle.className = "font-semibold t-ink";
      relTitle.title = "Release Mask: centang = lepas halus saat OFF; tidak dicentang = tetap bertahan di posisi terakhir";
      relTitle.textContent = "Lepas:";
      relRow.appendChild(relTitle);
      const curRelMask = typeof normalizeReleaseMaskBits === "function" ? normalizeReleaseMaskBits(btn.releaseMaskBits) : ATTR_BIT_ALL;
      [[ATTR_BIT_DIM, "DIM"], [ATTR_BIT_POS, "PT"], [ATTR_BIT_COL, "COL"], [ATTR_BIT_BEAM, "OPT"]].forEach(([rBit, rLbl]) => {
        const rl = document.createElement("label");
        rl.className = "inline-flex items-center gap-0.5 cursor-pointer select-none font-mono text-[10.5px]";
        const rc = document.createElement("input");
        rc.type = "checkbox";
        rc.checked = !!(curRelMask & rBit);
        rc.className = "accent-cyan-400";
        rc.onchange = (e) => {
          const prev = typeof normalizeReleaseMaskBits === "function" ? normalizeReleaseMaskBits(btn.releaseMaskBits) : ATTR_BIT_ALL;
          btn.releaseMaskBits = e.target.checked ? (prev | rBit) : (prev & ~rBit);
          persist(); renderCueList();
        };
        rl.append(rc, document.createTextNode(rLbl));
        relRow.appendChild(rl);
      });

      const visualRow = document.createElement("div");
      visualRow.className = "flex flex-wrap items-center gap-1.5 pt-1 border-t t-line";
      const haloLbl = document.createElement("span");
      haloLbl.className = "font-semibold t-ink shrink-0";
      haloLbl.textContent = "Halo:";
      visualRow.appendChild(haloLbl);
      const curHalo = typeof normalizeHaloColor === "function" ? normalizeHaloColor(btn.haloColor) : "";
      if (typeof CUSTOM_TILE_COLORS !== "undefined" && Array.isArray(CUSTOM_TILE_COLORS)) {
        CUSTOM_TILE_COLORS.forEach((cObj) => {
          const cKey = cObj.key === "default" ? "" : cObj.key;
          const dot = document.createElement("button");
          dot.type = "button";
          dot.className = "cue-halo-dot no-pin" + (curHalo === cKey ? " is-picked" : "");
          dot.style.backgroundColor = cKey ? cObj.hex : "transparent";
          dot.title = cKey ? ("Halo " + cObj.label) : "Tanpa Halo";
          dot.onclick = () => {
            btn.haloColor = cKey;
            persist(); renderCueList(); renderCustomBoard();
          };
          visualRow.appendChild(dot);
        });
      }
      const icoSel = document.createElement("select");
      icoSel.className = "inp inp-sm ml-auto";
      icoSel.style.minHeight = "24px";
      icoSel.title = "Ikon visual panggung untuk tombol Cue";
      if (typeof STAGE_TILE_ICONS !== "undefined" && Array.isArray(STAGE_TILE_ICONS)) {
        STAGE_TILE_ICONS.forEach((ic) => icoSel.add(new Option(ic.glyph ? `${ic.glyph} ${ic.label}` : "Ikon: Polos", ic.key)));
      }
      icoSel.value = typeof normalizeStageIconKey === "function" ? normalizeStageIconKey(btn.iconKey) : "";
      icoSel.onchange = (e) => {
        btn.iconKey = typeof normalizeStageIconKey === "function" ? normalizeStageIconKey(e.target.value) : "";
        persist(); renderCueList(); renderCustomBoard();
      };
      visualRow.appendChild(icoSel);

      advBody.append(execRow, filtRow, relRow, visualRow, timingRow);
      advDet.append(advSum, advBody);

      // Row 3B: Fase 4 Playback Autoload per Step (picu Cue lain ON/OFF otomatis saat Step aktif)
      const autoloadRow = document.createElement("div");
      autoloadRow.className = "flex flex-wrap items-center gap-1 pt-1 border-t t-line text-[10.5px] t-mute";
      const alTitle = document.createElement("span");
      alTitle.className = "font-semibold t-ink shrink-0";
      alTitle.textContent = `🔗 Autoload S${selStepIdx + 1}:`;
      autoloadRow.appendChild(alTitle);
      if (!Array.isArray(curStepObj.autoloads)) curStepObj.autoloads = [];
      curStepObj.autoloads.forEach((alItem, alIdx) => {
        const fnd = typeof findCueButtonAnywhere === "function" ? findCueButtonAnywhere(alItem.btnId) : null;
        const tName = (fnd && fnd.btn) ? fnd.btn.name : "(Cue terhapus)";
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "btn btn-xs no-pin " + (alItem.action === "off" ? "btn-danger" : "btn-cyan");
        chip.style.minHeight = "22px";
        chip.textContent = `${alItem.action === "off" ? "■" : "▶"} ${tName} ×`;
        chip.title = "Ketuk untuk menghapus Autoload ini";
        chip.onclick = () => {
          pushUndo();
          curStepObj.autoloads.splice(alIdx, 1);
          persist(); renderCueList();
        };
        autoloadRow.appendChild(chip);
      });

      const alSel = document.createElement("select");
      alSel.className = "inp inp-sm text-[10.5px]";
      alSel.style.cssText = "min-height:22px;max-width:140px;padding:1px 4px";
      alSel.add(new Option("+ Target Cue...", ""));
      (state.cueBanks || []).forEach((obk) => {
        (obk.buttons || []).forEach((obtn) => {
          if (obtn.id === btn.id) return;
          alSel.add(new Option(`${obk.name}: ${obtn.name}`, obtn.id));
        });
      });
      const alActSel = document.createElement("select");
      alActSel.className = "inp inp-sm font-mono text-[10.5px]";
      alActSel.style.cssText = "min-height:22px;padding:1px 4px";
      alActSel.add(new Option("ON", "on"));
      alActSel.add(new Option("OFF", "off"));
      const alAddBtn = document.createElement("button");
      alAddBtn.type = "button";
      alAddBtn.className = "btn btn-xs no-pin";
      alAddBtn.style.minHeight = "22px";
      alAddBtn.textContent = "+";
      alAddBtn.title = "Tambah target Playback Autoload ke step ini";
      alAddBtn.onclick = () => {
        const tid = alSel.value;
        if (!tid) return;
        if (curStepObj.autoloads.length >= 8) { showToast("Maksimal 8 Autoload per step.", "warn"); return; }
        pushUndo();
        const act = alActSel.value === "off" ? "off" : "on";
        const ex = curStepObj.autoloads.find((x) => x.btnId === tid);
        if (ex) ex.action = act;
        else curStepObj.autoloads.push({ btnId: tid, action: act });
        persist(); renderCueList();
      };
      autoloadRow.append(alSel, alActSel, alAddBtn);

      rStep.append(chipBar, stepActRow, autoloadRow, advDet);

      // Row 4: Actions (Tes, Panduan Mixer, Ekspor Satuan, Duplikat, Hapus)
      const r4 = document.createElement("div");
      r4.className = "flex flex-wrap items-center gap-1 pt-1 border-t t-line";

      const bTest = document.createElement("button");
      bTest.className = "btn btn-xs btn-cyan cue-edit-test-btn";
      bTest.dataset.stepsCnt = String(btn.steps.length);
      bTest.dataset.pinKey = "cuebtn:" + btn.id;
      bTest.dataset.pinLabel = btn.name;
      bTest.textContent = isRun ? "■ Stop" : `▶ Tes (${btn.steps.length}S)`;
      bTest.onclick = () => toggleCueButton(btn.id);

      const bMix = document.createElement("button");
      bMix.className = "btn btn-xs no-pin";
      bMix.textContent = "📋 Mixer";
      bMix.title = "Buka Panduan Input Manual ke Mixer untuk Cue ini";
      bMix.onclick = () => openMixerGuideModal(btn.id);

      const bExp1 = document.createElement("button");
      bExp1.className = "btn btn-xs no-pin";
      bExp1.textContent = "📤";
      bExp1.title = "Ekspor tombol Cue ini saja (.json)";
      bExp1.onclick = () => exportCueJson("single", btn.id);

      const bDup = document.createElement("button");
      bDup.className = "btn btn-xs no-pin";
      bDup.textContent = "Duplikat";
      bDup.onclick = () => {
        pushUndo();
        const copy = JSON.parse(JSON.stringify(btn));
        copy.id = "cb_" + Date.now() + "_" + Math.floor(Math.random() * 999);
        copy.name = (btn.name + " (Copy)").slice(0, 36);
        btns.splice(i + 1, 0, copy);
        persist(); renderCueList();
        showToast(`"${btn.name}" diduplikat.`, "ok");
      };

      const bDel = document.createElement("button");
      bDel.className = "btn btn-xs btn-danger ml-auto no-pin";
      bDel.textContent = "Hapus";
      bDel.onclick = () => deleteCue(i);

      r4.append(bTest, bMix, bExp1, bDup, bDel);
      box.append(r1, r2, rStep, r4);
      cueFrag.appendChild(box);
    });
    host.appendChild(cueFrag);
  }
  markDmxDirty();
  syncCustomBoardActiveStates();
  if (typeof isOneClickMappingModeActive === "function" && isOneClickMappingModeActive() && typeof refreshMidiMapBadges === "function") {
    refreshMidiMapBadges();
  }
}

function captureCurrentDynamicFxRecipe(targetStr = "all") {
  const tgtIdxs = resolveCueTargetIndices(targetStr);
  const tgtSet = new Set(tgtIdxs);
  const hasBeamUnit = tgtIdxs.some((i) => state.fx[i] && state.fx[i].type === "beam");
  const hasParUnit = tgtIdxs.some((i) => state.fx[i] && state.fx[i].type === "par");
  const hasStrUnit = tgtIdxs.some((i) => state.fx[i] && state.fx[i].type === "strobe");
  const chaseTargets = chaseRunning ? getChaseTargetIndices() : [];
  const chaseOverlaps = chaseTargets.some((i) => tgtSet.has(i));
  const phActiveNow = !!(typeof phaserRunning !== "undefined" && phaserRunning && state.phaser);
  const phTargets = phActiveNow && typeof resolvePhaserTargetIndices === "function" ? resolvePhaserTargetIndices(state.phaser, false) : [];
  const phOverlaps = phActiveNow && phTargets.some((i) => tgtSet.has(i));
  const pmActiveNow = !!(typeof pixelMapRunning !== "undefined" && pixelMapRunning && state.pixelMap);
  const pmTargets = pmActiveNow && typeof resolvePixelMapTargetIndices === "function" ? resolvePixelMapTargetIndices(state.pixelMap, false) : [];
  const pmOverlaps = pmActiveNow && pmTargets.some((i) => tgtSet.has(i));

  const hasBeam = hasBeamUnit && !!(patTargets && patTargets.length);
  const hasPar = hasParUnit && !!parPatActive;
  const hasStr = hasStrUnit && !!strobePatActive;
  const hasCh = chaseRunning && chaseOverlaps;
  const hasPh = phActiveNow && phOverlaps;
  const hasPm = pmActiveNow && pmOverlaps;
  if (!hasBeam && !hasPar && !hasStr && !hasCh && !hasPh && !hasPm) return null;
  return {
    patActive: hasBeam,
    pp: hasBeam ? Object.assign({}, state.pp) : null,
    parPatActive: hasPar,
    ppPar: hasPar ? Object.assign({}, state.ppPar) : null,
    strobePatActive: hasStr,
    ppStrobe: hasStr ? Object.assign({}, state.ppStrobe) : null,
    chaseActive: hasCh,
    chase: hasCh ? Object.assign({}, state.chase) : null,
    phaserActive: hasPh,
    phaser: (() => {
      if (!hasPh || typeof clonePhaserObj !== "function") return null;
      const c = clonePhaserObj(state.phaser);
      if (c.target === "selected") c.target = "all";
      return c;
    })(),
    pixelMapActive: hasPm,
    pixelMap: (() => {
      if (!hasPm || typeof clonePixelMapObj !== "function") return null;
      const c = clonePixelMapObj(state.pixelMap);
      if (Array.isArray(c.layers)) {
        for (let li = 0; li < c.layers.length; li++) {
          if (c.layers[li] && c.layers[li].target === "selected") c.layers[li].target = "all";
        }
      }
      return c;
    })()
  };
}

function moveCue(idx, delta) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Ubah Urutan Cue")) return;
  const bk = getActiveCueBank();
  const target = idx + delta;
  if (target < 0 || target >= bk.buttons.length) return;
  pushUndo();
  const tmp = bk.buttons[idx]; bk.buttons[idx] = bk.buttons[target]; bk.buttons[target] = tmp;
  persist(); renderCueList();
}

function deleteCue(idx) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Cue")) return;
  const bk = getActiveCueBank();
  const btn = bk.buttons[idx];
  if (!btn) return;
  const isB = typeof faderBlind !== "undefined" && faderBlind;
  const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
  const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
  pushUndo(isB, safeFx, safeEx);
  if (isB && typeof blindCueTarget !== "undefined" && blindCueTarget && blindCueTarget.btnId === btn.id && typeof revertFaderBlind === "function") {
    revertFaderBlind(true);
  }
  if (typeof clearEditStepPreview === "function") clearEditStepPreview();
  if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
  if (isCueBtnRunning(btn.id)) stopCueSlotByBtnId(btn.id, false, false);
  if (typeof cueTempValues === "object" && cueTempValues && Object.prototype.hasOwnProperty.call(cueTempValues, btn.id)) {
    delete cueTempValues[btn.id];
  }
  bk.buttons.splice(idx, 1);
  persist(); renderCueList(); renderCustomBoard();
}
