"use strict";
/* ============================================================================
   Zaskia3D — 12-ui-core.js: Core UI Builders & Synchronizers (Tabs, Faders, Profiles, Master Bar, FX, Chase, Cue)
   ============================================================================ */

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

function renderColorSwatches() {
  const swHost = $("#colorSwatches");
  if (!swHost) return;
  swHost.innerHTML = "";
  const actFx = state.fx[getActiveIdx()];
  const actProf = actFx && actFx.type === "beam" ? getFixtureProfile(actFx) : getProfileById(null, "beam");
  const wheel = (actProf && Array.isArray(actProf.wheel) && actProf.wheel.length) ? actProf.wheel : DEFAULT_BEAM_WHEEL;

  wheel.forEach((slot, sIdx) => {
    const b = document.createElement("button");
    b.className = "swatch";
    b.dataset.pinKey = "swatch:" + sIdx;
    b.dataset.pinLabel = "Warna " + slot.name;
    b.style.background = slot.css;
    b.title = `${slot.name} (DMX ${slot.dmx} · Auto-cocok lintas merek)`;
    b.setAttribute("aria-label", `Warna ${slot.name}`);
    b.onclick = () => {
      pushUndo();
      stopPlayback(false);
      sel.forEach((i) => {
        const f = state.fx[i];
        if (!f) return;
        const prof = getFixtureProfile(f);
        if (f.type === "beam") {
          f.col = mapColorNameToFixtureDmx(slot.name, prof, slot.dmx);
        } else {
          f.r = slot.rgb[0]; f.g = slot.rgb[1]; f.b = slot.rgb[2];
          if (f.type === "par" || f.type === "strobe") {
            f.w = (slot.name === "Putih") ? 255 : (slot.name === "Warm" ? 180 : 0);
          }
        }
      });
      syncFadersAndRig();
      markDmxDirty();
      persist();
    };
    swHost.appendChild(b);
  });
  renderSplitColorSelects();
}

let renderedFaderMode = "";
const FADER_MASTER_ORDER = [
  ["dim",     "Terang (Dim)",   "",           "dim",   "Dim"],
  ["pan",     "Pan",            "",           "pos",   "Pan"],
  ["tilt",    "Tilt",           "",           "pos",   "Tilt"],
  ["col",     "Color Wheel",    "",           "col",   "Color"],
  ["r",       "Merah (R)",      "fader-r",    "col",   "R"],
  ["g",       "Hijau (G)",      "fader-g",    "col",   "G"],
  ["b",       "Biru (B)",       "fader-b",    "col",   "B"],
  ["w",       "Putih (W)",      "fader-w",    "col",   "W"],
  ["strobe",  "Kedip / Strobe", "fader-cyan", "dim",   "Strobe"],
  ["gobo",    "Gobo Wheel",     "fader-cyan", "beam",  "Gobo"],
  ["prism",   "Prisma",         "fader-cyan", "beam",  "Prism"],
  ["prot",    "Putar Prisma",   "fader-cyan", "beam",  "P.Rot"],
  ["prism2",  "Prisma 2",       "fader-cyan", "beam",  "Pris2"],
  ["ringDim", "Ring LED Dim",   "fader-cyan", "col",   "R.Dim"],
  ["ringCol", "Ring LED Warna", "fader-cyan", "col",   "R.Col"],
  ["ringFx",  "Ring LED Efek",  "fader-cyan", "col",   "R.FX"],
  ["fx",      "Effect/Rainbow", "fader-cyan", "beam",  "FX"],
  ["zoom",    "Frost / Zoom",   "fader-cyan", "beam",  "Zoom"],
  ["focus",   "Focus",          "fader-cyan", "beam",  "Focus"],
  ["ptSpeed", "PT Speed",       "",           "pos",   "PT.Spd"],
  ["macro",   "Auto / Macro",   "fader-cyan", "other", "Macro"],
  ["speed",   "Speed FX",       "fader-cyan", "other", "Speed"],
  ["aux1",    "Aux / Fitur",    "fader-cyan", "other", "Aux"],
  ["reset",   "Reset / Macro",  "",           "other", "Reset"],
  ["lamp",    "Lamp Control",   "",           "other", "Lamp"]
];

function getChannelTargetsSorted(key) {
  return Array.from(sel)
    .filter((idx) => {
      const f = state.fx[idx];
      if (!f) return false;
      if ((key === "pan" || key === "tilt") && f.type !== "beam") return false;
      if (key === "dim" || key === "pan" || key === "tilt") return true;
      const p = getFixtureProfile(f);
      return !!(p && p.offs && p.offs[key] > 0);
    })
    .sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
}

function getPrimaryFixtureForChannel(key) {
  const ordered = getChannelTargetsSorted(key);
  const actIdx = getActiveIdx();
  if (ordered.includes(actIdx)) return state.fx[actIdx];
  return ordered.length ? state.fx[ordered[0]] : state.fx[actIdx];
}

function getFixtureMirrorSide(f) {
  if (!f) return 0;
  const x = Number(f.x) || 0;
  if (x > 0.05) return 1;
  if (x < -0.05) return -1;
  return 0;
}

function captureFaderDragBaseline(key, startSliderVal) {
  const ordered = getChannelTargetsSorted(key);
  const baseVals = {};
  ordered.forEach((idx) => { baseVals[idx] = Number(state.fx[idx][key] ?? 0); });
  const activeIdx = getActiveIdx();
  const activeFx = getPrimaryFixtureForChannel(key);
  faderDragSnap = {
    key,
    startSliderVal: Number(startSliderVal),
    ordered,
    baseVals,
    activeIdx,
    activeSide: getFixtureMirrorSide(activeFx)
  };
  return faderDragSnap;
}

function applyFaderChannelValue(key, rawVal, forceAbsolute = false) {
  const val = clamp(Number(rawVal) || 0, 0, 255);
  const refFx = getPrimaryFixtureForChannel(key);
  const refProf = refFx ? getFixtureProfile(refFx) : null;
  const refSide = getFixtureMirrorSide(refFx);

  const ordered = (!forceAbsolute && faderDragSnap && faderDragSnap.key === key)
    ? faderDragSnap.ordered
    : getChannelTargetsSorted(key);
  const useFan = !forceAbsolute && faderFanMode !== "off" && ordered.length > 1;
  const useRel = !forceAbsolute && !useFan && faderRelMode && ordered.length > 1;

  if (useFan || useRel) {
    const snap = (faderDragSnap && faderDragSnap.key === key)
      ? faderDragSnap
      : captureFaderDragBaseline(key, refFx ? Number(refFx[key] ?? 0) : val);
    const delta = val - snap.startSliderVal;
    const n = snap.ordered.length;

    snap.ordered.forEach((idx, rank) => {
      const f = state.fx[idx];
      if (!f) return;
      const base = snap.baseVals[idx] ?? Number(f[key] ?? 0);
      if (useFan) {
        const fac = computeFanAlignFactor(faderFanMode, rank, n);
        const next = clamp(base + delta * fac, 0, 255);
        f[key] = (key === "pan" || key === "tilt") ? Number(next.toFixed(2)) : Math.round(next);
      } else {
        let dir = 1;
        if (key === "pan" && state.mirrorPan) {
          const fSide = getFixtureMirrorSide(f);
          dir = (fSide !== 0 && snap.activeSide !== 0 && fSide !== snap.activeSide) ? -1 : 1;
        }
        const next = clamp(base + delta * dir, 0, 255);
        f[key] = (key === "pan" || key === "tilt") ? Number(next.toFixed(2)) : Math.round(next);
      }
    });
  } else {
    ordered.forEach((idx) => {
      const f = state.fx[idx];
      if (!f) return;
      const p = getFixtureProfile(f);
      if (key === "pan" && !forceAbsolute && state.mirrorPan && ordered.length > 1) {
        const fSide = getFixtureMirrorSide(f);
        f.pan = (fSide !== 0 && refSide !== 0 && fSide !== refSide) ? Number((255 - val).toFixed(2)) : val;
      } else if (key === "col" && f.type === "beam" && refProf && p && refProf.id !== p.id && refProf.useColorWheel && p.useColorWheel) {
        f.col = mapColorDmxBetweenProfiles(val, refProf, p);
      } else {
        f[key] = (key === "pan" || key === "tilt") ? Number(val.toFixed(2)) : Math.round(val);
      }
    });
  }

  if (key === "strobe" || key === "dim") triggerBeamFxRefresh(null, 175);
  syncFadersAndRig();
  markDmxDirty();
  persist();
}

function setVerticalTrackVisual(trackEl, val) {
  if (!trackEl) return;
  const numVal = Number(val || 0);
  if (trackEl._lastVal === numVal) return;
  trackEl._lastVal = numVal;
  const pct = clamp((numVal / 255) * 100, 0, 100);
  const fill = trackEl._fillEl || (trackEl._fillEl = trackEl.querySelector(".vfader-fill"));
  const cap = trackEl._capEl || (trackEl._capEl = trackEl.querySelector(".vfader-cap"));
  if (fill) fill.style.height = `calc((100% - 16px) * ${(pct / 100).toFixed(4)})`;
  if (cap)  cap.style.bottom  = `calc(8px + (100% - 16px) * ${(pct / 100).toFixed(4)})`;
  trackEl.dataset.val = String(val);
}

function bindVerticalFaderTrack(trackEl, stepFine, onStart, onMove, onEnd) {
  let activePid = null;
  const calcVal = (clientY) => {
    const rect = trackEl.getBoundingClientRect();
    const usable = Math.max(10, rect.height - 16);
    const ratio = clamp(1 - (clientY - rect.top - 8) / usable, 0, 1);
    const raw = ratio * 255;
    return stepFine ? Number((Math.round(raw * 4) / 4).toFixed(2)) : Math.round(raw);
  };
  // Kunci keras touchstart/touchmove pada rel fader agar WebView Android tidak membocorkan gesture ke scroll layar/rack
  trackEl.addEventListener("touchstart", (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }, { passive: false });
  trackEl.addEventListener("touchmove", (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }, { passive: false });
  trackEl.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    activePid = e.pointerId;
    try { trackEl.setPointerCapture(e.pointerId); } catch (err) {}
    const v = calcVal(e.clientY);
    if (onStart) onStart(v);
    if (onMove) onMove(v);
  });
  trackEl.addEventListener("pointermove", (e) => {
    if (activePid !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    if (onMove) onMove(calcVal(e.clientY));
  });
  const finish = (e) => {
    if (activePid !== e.pointerId) return;
    activePid = null;
    if (onEnd) onEnd();
  };
  trackEl.addEventListener("pointerup", finish);
  trackEl.addEventListener("pointercancel", finish);
  trackEl.addEventListener("lostpointercapture", finish);
}

function setHorizontalTrackVisual(trackEl, val, maxVal = 255) {
  if (!trackEl) return;
  const mx = Math.max(1, Number(maxVal) || 255);
  const numVal = Number(val || 0);
  if (trackEl._lastVal === numVal && trackEl._lastMax === mx) return;
  trackEl._lastVal = numVal;
  trackEl._lastMax = mx;
  const ratio = clamp((numVal / mx), 0, 1);
  const fill = trackEl._fillEl || (trackEl._fillEl = trackEl.querySelector(".hfader-fill"));
  const cap = trackEl._capEl || (trackEl._capEl = trackEl.querySelector(".hfader-cap"));
  if (fill) fill.style.width = `calc((100% - 20px) * ${ratio.toFixed(4)})`;
  if (cap)  cap.style.left   = `calc(10px + (100% - 20px) * ${ratio.toFixed(4)})`;
  trackEl.dataset.val = String(val);
}

function bindHorizontalFaderTrack(trackEl, maxVal, stepFine, onStart, onMove, onEnd, opts = null) {
  if (!trackEl || trackEl.dataset.hfBound === "1") return;
  trackEl.dataset.hfBound = "1";
  const mx = Math.max(1, Number(maxVal) || 255);
  const noTapJump = !!(opts && opts.noTapJump);
  let activePid = null;
  let startX = 0, startY = 0;
  let touchStartX = 0, touchStartY = 0;
  let lockedDir = null; // null | "h" | "v"
  let started = false;

  const calcVal = (clientX) => {
    const rect = trackEl.getBoundingClientRect();
    const usable = Math.max(10, rect.width - 20);
    const ratio = clamp((clientX - rect.left - 10) / usable, 0, 1);
    const raw = ratio * mx;
    return stepFine ? Number((Math.round(raw * 4) / 4).toFixed(2)) : Math.round(raw);
  };

  // Directional touch lock dini di fase touchstart/touchmove (sebelum compositor Android WebView mulai scroll vertikal!)
  trackEl.addEventListener("touchstart", (e) => {
    if (typeof customPickMode !== "undefined" && customPickMode) return;
    if (e.touches && e.touches.length) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  trackEl.addEventListener("touchmove", (e) => {
    if (typeof customPickMode !== "undefined" && customPickMode) return;
    if (lockedDir === null && e.touches && e.touches.length) {
      const tdx = e.touches[0].clientX - touchStartX;
      const tdy = e.touches[0].clientY - touchStartY;
      if (Math.hypot(tdx, tdy) >= 6) {
        if (Math.abs(tdy) > Math.abs(tdx) * 1.15) {
          lockedDir = "v";
          activePid = null;
          return;
        }
        lockedDir = "h";
      }
    }
    if (lockedDir === "h" && e.cancelable) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, { passive: false });

  trackEl.addEventListener("pointerdown", (e) => {
    if (typeof customPickMode !== "undefined" && customPickMode) return;
    if (e.button && e.button !== 0) return;
    activePid = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    touchStartX = e.clientX;
    touchStartY = e.clientY;
    lockedDir = (e.pointerType === "mouse") ? "h" : null;
    started = false;
    if (lockedDir === "h") {
      e.preventDefault();
      e.stopPropagation();
      started = true;
      trackEl.classList.add("is-dragging");
      try { trackEl.setPointerCapture(e.pointerId); } catch (err) {}
      const v = calcVal(e.clientX);
      if (onStart) onStart(v);
      if (onMove) onMove(v);
    }
  });

  trackEl.addEventListener("pointermove", (e) => {
    if (activePid !== e.pointerId || lockedDir === "v") return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (lockedDir === null) {
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        lockedDir = "v";
        activePid = null;
        return;
      }
      lockedDir = "h";
    }
    if (lockedDir === "h") {
      if (!started) {
        started = true;
        trackEl.classList.add("is-dragging");
        try { trackEl.setPointerCapture(e.pointerId); } catch (err) {}
        const v0 = calcVal(e.clientX);
        if (onStart) onStart(v0);
      }
      e.preventDefault();
      if (onMove) onMove(calcVal(e.clientX));
    }
  });

  const finish = (e) => {
    if (activePid !== e.pointerId) return;
    const wasTap = !noTapJump && !started && lockedDir === null && Math.hypot(e.clientX - startX, e.clientY - startY) < 8 && e.type === "pointerup";
    activePid = null;
    trackEl.classList.remove("is-dragging");
    if (wasTap) {
      const v = calcVal(e.clientX);
      if (onStart) onStart(v);
      if (onMove) onMove(v);
      if (onEnd) onEnd();
    } else if (started) {
      if (onEnd) onEnd();
    }
    lockedDir = null;
    started = false;
  };
  trackEl.addEventListener("pointerup", finish);
  trackEl.addEventListener("pointercancel", finish);
  trackEl.addEventListener("lostpointercapture", finish);
}

function getPrimaryFixtureForCustomCh(chNum) {
  const k = String(chNum);
  const act = state.fx[getActiveIdx()];
  if (act) {
    const ap = getFixtureProfile(act);
    if (ap && ap.customCh && ap.customCh[k]) return act;
  }
  for (const si of sel) {
    const fx = state.fx[si];
    if (!fx) continue;
    const p = getFixtureProfile(fx);
    if (p && p.customCh && p.customCh[k]) return fx;
  }
  return act || state.fx[0] || null;
}

function buildContextFaders(fxType) {
  const selList = Array.from(sel).map((i) => state.fx[i]).filter(Boolean);
  const activeSel = selList.length ? selList : (state.fx[0] ? [state.fx[0]] : []);
  const activePrimaryProf = activeSel[0] ? getFixtureProfile(activeSel[0]) : null;
  const isRawDirectSel = activeSel.length > 0 && activeSel.every((f) => { const p = getFixtureProfile(f); return !!(p && p.isRawDirect); });
  const hasBeam = activeSel.some((f) => f.type === "beam");
  const hasNonBeam = activeSel.some((f) => f.type !== "beam");

  // Gabungan (union) semua channel aktif dari seluruh lampu yang sedang dipilih (Multi-Select Cerdas!)
  const activeKeys = new Set();
  const customChMap = new Map();
  activeSel.forEach((f) => {
    const p = getFixtureProfile(f);
    const usedOffs = new Set();
    Object.keys((p && p.offs) || {}).forEach((k) => {
      const offVal = Number(p.offs[k] || 0);
      if (offVal > 0) {
        activeKeys.add(k);
        usedOffs.add(offVal);
      }
    });
    if (p && p.customCh && typeof p.customCh === "object") {
      Object.entries(p.customCh).forEach(([chKey, entry]) => {
        const ch = Number(chKey);
        if (!Number.isInteger(ch) || ch < 1 || ch > 32 || usedOffs.has(ch)) return;
        if (!customChMap.has(ch)) {
          customChMap.set(ch, {
            ch,
            name: (entry && typeof entry.name === "string" && entry.name.trim()) ? entry.name.trim() : ("Ch " + ch),
            bo: !(entry && entry.bo === false)
          });
        }
      });
    }
  });
  const customChEntries = Array.from(customChMap.values()).sort((a, b) => a.ch - b.ch);
  if (activeKeys.size === 0 && customChEntries.length === 0) activeKeys.add("dim");

  const customSig = customChEntries.map((e) => e.ch + ":" + e.name).join(",");
  const fxSig = faderViewMode === "dimbank"
    ? state.fx.map((f, idx) => `${idx}:${f.type}:${sel.has(idx) ? 1 : 0}`).join("|")
    : `${Array.from(activeKeys).sort().join(",")};${customSig}`;
  const modeSig = `${isRawDirectSel ? "RAW" + (activePrimaryProf ? activePrimaryProf.footprint : 16) + "@" + (activeSel[0] ? activeSel[0].addr : 1) : ""}|${faderViewMode}|${faderAttrBank}|${hasBeam ? "B" : ""}${hasNonBeam ? "N" : ""}|${fxSig}`;
  if (renderedFaderMode === modeSig) return;
  renderedFaderMode = modeSig;

  const fadHost = $("#liveFaders");
  if (!fadHost) return;
  fadHost.innerHTML = "";

  // Toggle sub-bars for Dimmer Bank vs Channel Faders
  if ($("#faderAttrBar")) $("#faderAttrBar").classList.toggle("hidden", faderViewMode === "dimbank");
  if ($("#faderFanBar")) $("#faderFanBar").classList.toggle("hidden", faderViewMode === "dimbank");
  if ($("#faderDimBankBar")) $("#faderDimBankBar").classList.toggle("hidden", faderViewMode !== "dimbank");

  if (isRawDirectSel && faderViewMode !== "dimbank") {
    const fp = clamp(Math.round((activePrimaryProf && activePrimaryProf.footprint) || 16), 1, 32);
    const actF = activeSel[0];
    if (!Array.isArray(actF.rawCh)) actF.rawCh = new Array(fp).fill(0);
    if (faderViewMode === "console") {
      const rack = document.createElement("div");
      rack.className = "vfader-rack thin-scroll";
      for (let c = 1; c <= fp; c++) {
        const cIdx = c - 1;
        const strip = document.createElement("div");
        strip.className = "vfader-strip";
        const lbl = document.createElement("div");
        lbl.className = "vfader-lbl";
        lbl.textContent = `Ch ${c}`;
        const track = document.createElement("div");
        track.id = "fad_raw_" + c;
        track.className = "vfader-track vcol-cyan";
        track.innerHTML = '<div class="vfader-groove"></div><div class="vfader-fill"></div><div class="vfader-cap"></div>';
        const curV = Number(actF.rawCh[cIdx] || 0);
        setVerticalTrackVisual(track, curV);
        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.id = "out_raw_" + c;
        outBtn.className = "fader-val-btn no-pin";
        outBtn.style.minWidth = "42px";
        outBtn.style.justifyContent = "center";
        outBtn.textContent = String(Math.round(curV));
        outBtn.onclick = () => openFaderPrecisionPopover({ mode: "raw", chIdx: cIdx, label: `Raw Ch ${c}` });
        bindVerticalFaderTrack(track, false, () => pushUndo(), (v) => {
          sel.forEach((si) => {
            const fx = state.fx[si];
            if (!fx) return;
            if (!Array.isArray(fx.rawCh)) fx.rawCh = new Array(fp).fill(0);
            while (fx.rawCh.length < fp) fx.rawCh.push(0);
            fx.rawCh[cIdx] = Math.round(v);
          });
          syncFadersAndRig(); markDmxDirty(); persist();
        }, null);
        strip.append(lbl, track, outBtn);
        rack.appendChild(strip);
      }
      fadHost.appendChild(rack);
    } else {
      for (let c = 1; c <= fp; c++) {
        const cIdx = c - 1;
        const row = document.createElement("div");
        row.className = "grid grid-cols-[96px_1fr_48px] items-center gap-2";
        const lbl = document.createElement("span");
        lbl.className = "text-xs font-mono font-semibold truncate";
        lbl.textContent = `Raw Ch ${c} (${formatDmxChShort(actF.addr + cIdx)})`;
        const track = document.createElement("div");
        track.id = "fad_raw_" + c;
        track.className = "hfader-track hcol-cyan";
        track.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
        const curV = Number(actF.rawCh[cIdx] || 0);
        setHorizontalTrackVisual(track, curV, 255);
        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.id = "out_raw_" + c;
        outBtn.className = "fader-val-btn no-pin";
        outBtn.textContent = String(Math.round(curV));
        outBtn.onclick = () => openFaderPrecisionPopover({ mode: "raw", chIdx: cIdx, label: `Raw Ch ${c}` });
        bindHorizontalFaderTrack(track, 255, false, () => pushUndo(), (v) => {
          sel.forEach((si) => {
            const fx = state.fx[si];
            if (!fx) return;
            if (!Array.isArray(fx.rawCh)) fx.rawCh = new Array(fp).fill(0);
            while (fx.rawCh.length < fp) fx.rawCh.push(0);
            fx.rawCh[cIdx] = Math.round(v);
          });
          syncFadersAndRig(); markDmxDirty(); persist();
        }, null);
        row.append(lbl, track, outBtn);
        fadHost.appendChild(row);
      }
    }
  } else   if (faderViewMode === "dimbank") {
    // MODE 3: BANK DIMMER VERTIKAL SEMUA UNIT (L1..Ln)
    const rack = document.createElement("div");
    rack.className = "vfader-rack thin-scroll";
    state.fx.forEach((fxItem, fi) => {
      const strip = document.createElement("div");
      strip.className = "vfader-strip" + (sel.has(fi) ? " is-selected" : "");
      strip.dataset.dimFx = String(fi);

      const hdrBtn = document.createElement("button");
      hdrBtn.type = "button";
      hdrBtn.className = "vfader-hdr-btn no-pin";
      hdrBtn.title = `Pilih L${fi + 1} (${getProfileShortName(getFixtureProfile(fxItem))})`;
      const dot = document.createElement("span");
      dot.className = "dimbank-dot";
      dot.style.cssText = `width:8px;height:8px;border-radius:999px;background:${fixtureColorToCss(fxItem)};border:1px solid rgba(255,255,255,0.35)`;
      const lTxt = document.createElement("span");
      lTxt.className = "vfader-lbl";
      lTxt.style.color = "var(--ink)";
      lTxt.textContent = `L${fi + 1}`;
      hdrBtn.append(dot, lTxt);
      hdrBtn.onclick = () => {
        sel = new Set([fi]);
        renderedFaderMode = "";
        renderColorSwatches();
        syncSelectionUI();
        syncFadersAndRig();
      };

      const track = document.createElement("div");
      track.id = "dimbank_tr_" + fi;
      track.className = "vfader-track";
      track.innerHTML = '<div class="vfader-groove"></div><div class="vfader-fill"></div><div class="vfader-cap"></div>';
      setVerticalTrackVisual(track, fxItem.dim ?? 0);

      const outBtn = document.createElement("button");
      outBtn.type = "button";
      outBtn.id = "dimbank_out_" + fi;
      outBtn.className = "fader-val-btn no-pin";
      outBtn.style.minWidth = "40px";
      outBtn.style.justifyContent = "center";
      outBtn.textContent = String(Math.round(fxItem.dim ?? 0));
      outBtn.title = `Ketuk untuk atur angka DMX presisi L${fi + 1} Dimmer`;
      outBtn.onclick = () => openFaderPrecisionPopover({ mode: "dimbank", fxIdx: fi, label: `L${fi + 1} Dimmer` });

      bindVerticalFaderTrack(
        track,
        false,
        () => { pushUndo(); },
        (v) => {
          state.fx[fi].dim = v;
          triggerBeamFxRefresh([fi], 175);
          syncFadersAndRig();
          markDmxDirty();
          persist();
        },
        null
      );

      strip.append(hdrBtn, track, outBtn);
      rack.appendChild(strip);
    });
    fadHost.appendChild(rack);
  } else {
    const defs = FADER_MASTER_ORDER.filter(([k, , , bank]) => activeKeys.has(k) && (faderAttrBank === "all" || bank === faderAttrBank));
    const visCustomEntries = (faderAttrBank === "all" || faderAttrBank === "other") ? customChEntries : [];
    const applyCustomChValue = (ch, v) => {
      const chKey = String(ch);
      const cIdx = ch - 1;
      const rv = clamp(Math.round(v), 0, 255);
      sel.forEach((si) => {
        const fx = state.fx[si];
        if (!fx) return;
        const p = getFixtureProfile(fx);
        if (!p || !p.customCh || !p.customCh[chKey]) return;
        if (!Array.isArray(fx.rawCh)) fx.rawCh = new Array(32).fill(0);
        while (fx.rawCh.length < 32) fx.rawCh.push(0);
        fx.rawCh[cIdx] = rv;
      });
      syncFadersAndRig();
      markDmxDirty();
      persist();
    };

    if (!defs.length && !visCustomEntries.length) {
      const empty = document.createElement("div");
      empty.className = "p-3 rounded-lg t-bg border border-dashed t-line text-center text-[11px] t-mute space-y-1.5";
      empty.innerHTML = '<div>Tidak ada channel pada kategori ini untuk lampu yang dipilih.</div>';
      const bAll = document.createElement("button");
      bAll.type = "button";
      bAll.className = "btn btn-xs btn-cyan no-pin";
      bAll.textContent = "Tampilkan Semua Channel";
      bAll.onclick = () => { faderAttrBank = "all"; renderedFaderMode = ""; syncFaderProUI(); syncFadersAndRig(); };
      empty.appendChild(bAll);
      fadHost.appendChild(empty);
    } else if (faderViewMode === "console") {
      // MODE 2: KONSOL VERTIKAL ALA MIXER FISIK
      const rack = document.createElement("div");
      rack.className = "vfader-rack thin-scroll";
      defs.forEach(([key, label, extraCls, , shortLbl]) => {
        const pFx = getPrimaryFixtureForChannel(key);
        const strip = document.createElement("div");
        strip.className = "vfader-strip";

        const lbl = document.createElement("div");
        lbl.className = "vfader-lbl";
        lbl.textContent = shortLbl || label;
        lbl.title = label;

        const vColCls = extraCls === "fader-cyan" ? " vcol-cyan"
          : (extraCls === "fader-r" ? " vcol-r"
          : (extraCls === "fader-g" ? " vcol-g"
          : (extraCls === "fader-b" ? " vcol-b"
          : (extraCls === "fader-w" ? " vcol-w" : ""))));
        const track = document.createElement("div");
        track.id = "fad_" + key;
        track.className = "vfader-track" + vColCls;
        track.innerHTML = '<div class="vfader-groove"></div><div class="vfader-fill"></div><div class="vfader-cap"></div>';
        const curVal = pFx ? Number(pFx[key] ?? 0) : 0;
        setVerticalTrackVisual(track, curVal);

        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.id = "out_" + key;
        outBtn.className = "fader-val-btn no-pin";
        outBtn.style.minWidth = "42px";
        outBtn.style.justifyContent = "center";
        outBtn.textContent = (key === "pan" || key === "tilt") ? curVal.toFixed(1) : String(Math.round(curVal));
        outBtn.title = `Ketuk untuk atur presisi ${label}`;
        outBtn.onclick = () => openFaderPrecisionPopover({ mode: "channel", key, label });

        bindVerticalFaderTrack(
          track,
          key === "pan" || key === "tilt",
          (vStart) => {
            pushUndo();
            const fCur = getPrimaryFixtureForChannel(key);
            captureFaderDragBaseline(key, (faderRelMode || faderFanMode !== "off") ? vStart : (fCur ? Number(fCur[key] ?? 0) : vStart));
          },
          (v) => applyFaderChannelValue(key, v, false),
          () => { faderDragSnap = null; }
        );

        strip.append(lbl, track, outBtn);
        rack.appendChild(strip);
      });
      visCustomEntries.forEach((entry) => {
        const ch = entry.ch;
        const pFx = getPrimaryFixtureForCustomCh(ch);
        const curVal = (pFx && Array.isArray(pFx.rawCh)) ? Number(pFx.rawCh[ch - 1] || 0) : 0;
        const strip = document.createElement("div");
        strip.className = "vfader-strip";

        const lbl = document.createElement("div");
        lbl.className = "vfader-lbl";
        lbl.textContent = entry.name;
        lbl.title = `${entry.name} (Custom Ch ${ch})`;

        const track = document.createElement("div");
        track.id = "fad_cch_" + ch;
        track.className = "vfader-track vcol-cyan";
        track.innerHTML = '<div class="vfader-groove"></div><div class="vfader-fill"></div><div class="vfader-cap"></div>';
        setVerticalTrackVisual(track, curVal);

        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.id = "out_cch_" + ch;
        outBtn.className = "fader-val-btn no-pin";
        outBtn.style.minWidth = "42px";
        outBtn.style.justifyContent = "center";
        outBtn.textContent = String(Math.round(curVal));
        outBtn.title = `Ketuk untuk atur presisi ${entry.name}`;
        outBtn.onclick = () => openFaderPrecisionPopover({ mode: "cch", chNum: ch, chIdx: ch - 1, label: entry.name });

        bindVerticalFaderTrack(
          track,
          false,
          () => pushUndo(),
          (v) => applyCustomChValue(ch, v),
          null
        );

        strip.append(lbl, track, outBtn);
        rack.appendChild(strip);
      });
      fadHost.appendChild(rack);
    } else {
      // MODE 1: BARIS HORIZONTAL GAYA FADER KONSOL (v7.8.0 · Directional Lock + Tombol Presisi)
      defs.forEach(([key, label, extraCls]) => {
        const pFx = getPrimaryFixtureForChannel(key);
        const row = document.createElement("div");
        row.className = "grid grid-cols-[96px_1fr_48px] items-center gap-2";

        const lbl = document.createElement("span");
        lbl.className = "text-xs font-medium truncate";
        lbl.textContent = label;
        lbl.title = label;

        const hColCls = extraCls === "fader-cyan" ? " hcol-cyan"
          : (extraCls === "fader-r" ? " hcol-r"
          : (extraCls === "fader-g" ? " hcol-g"
          : (extraCls === "fader-b" ? " hcol-b"
          : (extraCls === "fader-w" ? " hcol-w" : ""))));
        const track = document.createElement("div");
        track.id = "fad_" + key;
        track.className = "hfader-track" + hColCls;
        track.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
        const curVal = pFx ? Number(pFx[key] ?? 0) : 0;
        setHorizontalTrackVisual(track, curVal, 255);

        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.id = "out_" + key;
        outBtn.className = "fader-val-btn no-pin";
        outBtn.title = `Ketuk untuk atur presisi ${label} (0–255)`;
        outBtn.onclick = () => openFaderPrecisionPopover({ mode: "channel", key, label });

        bindHorizontalFaderTrack(
          track,
          255,
          key === "pan" || key === "tilt",
          (vStart) => {
            pushUndo();
            const fCur = getPrimaryFixtureForChannel(key);
            captureFaderDragBaseline(key, (faderRelMode || faderFanMode !== "off") ? vStart : (fCur ? Number(fCur[key] ?? 0) : vStart));
          },
          (v) => applyFaderChannelValue(key, v, false),
          () => { faderDragSnap = null; }
        );

        row.append(lbl, track, outBtn);
        fadHost.appendChild(row);
      });
      visCustomEntries.forEach((entry) => {
        const ch = entry.ch;
        const pFx = getPrimaryFixtureForCustomCh(ch);
        const curVal = (pFx && Array.isArray(pFx.rawCh)) ? Number(pFx.rawCh[ch - 1] || 0) : 0;
        const row = document.createElement("div");
        row.className = "grid grid-cols-[96px_1fr_48px] items-center gap-2";

        const lbl = document.createElement("span");
        lbl.className = "text-xs font-medium truncate";
        lbl.textContent = entry.name;
        lbl.title = `${entry.name} (Custom Ch ${ch})`;

        const track = document.createElement("div");
        track.id = "fad_cch_" + ch;
        track.className = "hfader-track hcol-cyan";
        track.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
        setHorizontalTrackVisual(track, curVal, 255);

        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.id = "out_cch_" + ch;
        outBtn.className = "fader-val-btn no-pin";
        outBtn.textContent = String(Math.round(curVal));
        outBtn.title = `Ketuk untuk atur presisi ${entry.name} (0–255)`;
        outBtn.onclick = () => openFaderPrecisionPopover({ mode: "cch", chNum: ch, chIdx: ch - 1, label: entry.name });

        bindHorizontalFaderTrack(
          track,
          255,
          false,
          () => pushUndo(),
          (v) => applyCustomChValue(ch, v),
          null
        );

        row.append(lbl, track, outBtn);
        fadHost.appendChild(row);
      });
    }
  }

  const qfx = $("#quickFxPresets");
  if (qfx) {
    qfx.innerHTML = "";
    const presetRows = [];
    if (hasBeam && activeKeys.has("gobo")) presetRows.push(["gobo", "Gobo", GOBO_SLOTS.map((g) => [g.name, g.dmx])]);
    if (hasBeam && activeKeys.has("prism")) presetRows.push(["prism", "Prisma", [["Mati", 0], ["3 Sisi", 45], ["5 Sisi", 125], ["8 Sisi", 210]]]);
    if (activeKeys.has("strobe")) presetRows.push(["strobe", "Kedip", [["Diam", 0], ["Pelan", 55], ["Sedang", 140], ["Cepat", 240]]]);

    presetRows.forEach(([key, title, opts]) => {
      const wrap = document.createElement("div");
      wrap.className = "flex flex-wrap items-center gap-1.5";
      const sp = document.createElement("span");
      sp.className = "text-xs t-mute w-14 font-medium";
      sp.textContent = title + ":";
      wrap.appendChild(sp);
      opts.forEach(([txt, val]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-xs";
        b.textContent = txt;
        b.dataset.pinKey = `qfx:${key}:${val}`;
        b.dataset.pinLabel = `${title}: ${txt}`;
        b.onclick = () => {
          pushUndo();
          sel.forEach((i) => {
            if ((key === "prism" || key === "gobo") && state.fx[i].type !== "beam") return;
            state.fx[i][key] = val;
          });
          if (key === "strobe") triggerBeamFxRefresh(null, 140);
          syncFadersAndRig();
          markDmxDirty();
          persist();
        };
        wrap.appendChild(b);
      });
      qfx.appendChild(wrap);
    });
    if (hasBeam) {
      const rfRow = document.createElement("div");
      rfRow.className = "flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t t-line";
      const rfHint = document.createElement("span");
      rfHint.className = "text-[10.5px] t-mute";
      rfHint.textContent = "v13.0.0 · grandMA3 Core: MAtricks, Playback, Recipes & Phasers";
      const rfBtn = document.createElement("button");
      rfBtn.type = "button";
      rfBtn.id = "btnBeamFxRefresh";
      rfBtn.className = "btn btn-xs btn-cyan";
      rfBtn.dataset.pinKey = "id:btnBeamFxRefresh";
      rfBtn.dataset.pinLabel = "↻ Refresh FX Beam";
      rfBtn.textContent = "↻ Refresh FX";
      rfBtn.onclick = () => {
        triggerBeamFxRefresh(null, 0);
        showToast("↻ Sinyal Refresh Color/Gobo/Prisma dikirim ke Beam!", "ok");
      };
      rfRow.append(rfHint, rfBtn);
      qfx.appendChild(rfRow);
    }
  }
}

// Cache indikator bentrok/overflow DMX inline di Tab Rig (dihitung ulang hanya saat signature berubah)
let _rigDmxSig = "";
let _rigConflictSet = new Set();
let _rigOverflowSet = new Set();

function renderProfileEditor() {
  ensureProfileBankIntegrity();
  const host = $("#profileEditorHost");
  if (!host) return;
  host.innerHTML = "";

  const pType = activeProfTab;
  const typeProfiles = state.profileBank.filter((p) => p.type === pType);
  let prof = typeProfiles.find((p) => p.id === activeProfEditId) || typeProfiles[0] || getProfileById(null, pType);
  if (!prof) return;
  activeProfEditId = prof.id;
  const sh = prof.shutter || (prof.shutter = cloneProfileObj({ type: pType }).shutter);
  if (!prof.locate) prof.locate = makeDefaultLocateForType(pType);

  $$(".prof-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ptype === pType)));

  // 0. Pilih Profil Spesifik yang Diedit + Tombol Duplikat
  const selBar = document.createElement("div");
  selBar.className = "flex flex-wrap items-center gap-1.5 pb-2 border-b t-line";
  const pSel = document.createElement("select");
  pSel.id = "profEditSelect";
  pSel.className = "inp inp-sm flex-1 min-w-[140px] font-semibold";
  typeProfiles.forEach((p) => pSel.add(new Option(`${p.name} (${p.footprint}CH)`, p.id)));
  pSel.value = prof.id;
  pSel.onchange = (e) => { activeProfEditId = e.target.value; renderProfileEditor(); };

  const btnDupP = document.createElement("button");
  btnDupP.type = "button";
  btnDupP.className = "btn btn-xs btn-cyan no-pin";
  btnDupP.textContent = "+ Duplikat";
  btnDupP.title = "Duplikat profil ini jadi profil merek baru";
  btnDupP.onclick = () => duplicateProfileById(prof.id);

  const btnApplyEditP = document.createElement("button");
  btnApplyEditP.type = "button";
  btnApplyEditP.className = "btn btn-xs btn-acc no-pin";
  btnApplyEditP.textContent = "Pakai di Pilihan";
  btnApplyEditP.title = "Terapkan profil ini ke lampu yang sedang dipilih";
  btnApplyEditP.onclick = () => assignProfileToSelectedFixtures(prof.id, true);

  const btnDelP = document.createElement("button");
  btnDelP.type = "button";
  btnDelP.className = "btn btn-xs btn-danger no-pin";
  btnDelP.textContent = "🗑";
  btnDelP.title = prof.builtin ? "Profil bawaan tidak dapat dihapus" : "Hapus profil custom ini";
  btnDelP.disabled = !!prof.builtin;
  btnDelP.onclick = () => {
    if (guardLiveLocked("Hapus Profil")) return;
    if (prof.builtin) return;
    const idx = state.profileBank.findIndex((p) => p.id === prof.id);
    if (idx < 0) return;
    const delName = state.profileBank[idx].name;
    pushUndo();
    state.profileBank.splice(idx, 1);
    ensureProfileBankIntegrity();
    const firstSame = state.profileBank.find((p) => p.type === pType);
    if (firstSame) activeProfEditId = firstSame.id;
    renderedFaderMode = "";
    renderProfileEditor(); syncSelectionUI(); syncFadersAndRig(); renderDMX(true); renderTestRawUI(); persist(true);
    showToast(`Profil custom "${delName}" dihapus.`);
  };
  selBar.append(pSel, btnDupP, btnApplyEditP, btnDelP);
  host.appendChild(selBar);

  // 1. Nama Profil, Footprint, Sudut Lensa Default & Sakelar Karakter Hardware per Profil
  const metaGrid = document.createElement("div");
  metaGrid.className = "grid grid-cols-1 sm:grid-cols-3 gap-2 pb-2 border-b t-line";

  const nmLbl = document.createElement("label");
  nmLbl.className = "flex flex-col gap-0.5 text-[11px] t-mute";
  nmLbl.innerHTML = '<span>Nama Profil</span>';
  const nmInp = document.createElement("input");
  nmInp.type = "text"; nmInp.maxLength = 44; nmInp.value = prof.name || "";
  nmInp.className = "inp inp-sm w-full font-semibold";
  nmInp.onchange = (e) => {
    if (guardLiveLocked("Edit Nama Profil")) { e.target.value = prof.name; return; }
    prof.name = e.target.value.trim().slice(0, 44) || prof.name;
    prof.presetName = prof.name;
    renderPresetLibraryUI(); renderProfileEditor(); syncSelectionUI(); syncFadersAndRig(); updateHeaderMeta(); persist();
  };
  nmLbl.appendChild(nmInp);

  const fpLbl = document.createElement("label");
  fpLbl.className = "flex flex-col gap-0.5 text-[11px] t-mute";
  fpLbl.innerHTML = '<span>Footprint (Ch)</span>';
  const fpInp = document.createElement("input");
  fpInp.type = "number"; fpInp.min = "1"; fpInp.max = "32"; fpInp.value = String(prof.footprint);
  fpInp.className = "inp inp-sm font-mono w-full text-center";
  fpInp.onchange = (e) => {
    if (guardLiveLocked("Edit Profil")) { e.target.value = String(prof.footprint); return; }
    prof.footprint = Math.round(safeNum(e.target.value, 1, 32, prof.footprint));
    e.target.value = String(prof.footprint);
    _rigDmxSig = "";
    renderPresetLibraryUI(); syncFadersAndRig(); if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
    if (typeof testRaw !== "undefined") testRaw.mappedSampleSig = "";
    if (typeof renderTestRawUI === "function") renderTestRawUI();
    renderDMX(true); persist();
  };
  fpLbl.appendChild(fpInp);

  const angLbl = document.createElement("label");
  angLbl.className = "flex flex-col gap-0.5 text-[11px] t-mute";
  angLbl.innerHTML = '<span>Sudut Lensa Default (°)</span>';
  const angInp = document.createElement("input");
  angInp.type = "number"; angInp.min = "1"; angInp.max = "120"; angInp.step = "0.5";
  angInp.value = String(prof.defaultAngle ?? TYPE_META[pType].defaultAngle);
  angInp.className = "inp inp-sm font-mono w-full text-center";
  angInp.onchange = (e) => {
    if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
    prof.defaultAngle = safeNum(e.target.value, 1, 120, TYPE_META[pType].defaultAngle);
    e.target.value = String(prof.defaultAngle);
    persist();
  };
  angLbl.appendChild(angInp);
  metaGrid.append(nmLbl, fpLbl, angLbl);
  host.appendChild(metaGrid);

  // Sakelar Karakter Hardware per Profil
  const flagsRow = document.createElement("div");
  flagsRow.className = "flex flex-wrap items-center gap-x-3 gap-y-1.5 pb-2 border-b t-line text-xs";
  const mkFlag = (txt, checked, title, cb) => {
    const l = document.createElement("label");
    l.className = "inline-flex items-center gap-1.5 cursor-pointer select-none";
    if (title) l.title = title;
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = !!checked; c.className = "accent-amber-400";
    c.onchange = (e) => {
      if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
      cb(e.target.checked); renderDMX(true); persist();
    };
    l.append(c, document.createTextNode(txt));
    return l;
  };
  flagsRow.append(
    mkFlag("Ikut Look Instan & AI", prof.followLookAi !== false, "Matikan jika unit ini tidak ingin ikut berubah saat Look Instan atau AI Auto-Director aktif", (v) => { prof.followLookAi = v; })
  );
  if (pType === "beam") {
    flagsRow.append(
      mkFlag("Color Wheel Bertahap", !!prof.useColorWheel, "", (v) => { prof.useColorWheel = v; syncFadersAndRig(); }),
      mkFlag("Anti-Reset Beam (Auto-Nudge)", prof.antiResetNudge === true, "Khusus Beam yang warna/gobonya reset jika dimmer turun (Redsun 271)", (v) => { prof.antiResetNudge = v; }),
      mkFlag("Kunci Dimmer 255 (On/Off)", prof.lockDim255 === true, "Khusus Beam yang wajib Dimmer 255 agar Color/Gobo/Prisma hidup", (v) => { prof.lockDim255 = v; })
    );
  }
  host.appendChild(flagsRow);

  // Penyelaras Motor & Home Position per Profil (khusus Beam)
  if (pType === "beam") {
    const motorRow = document.createElement("div");
    motorRow.className = "grid grid-cols-3 gap-2 pb-2 border-b t-line";
    [
      ["ptSpeedDefault", "PT Speed Default", 0, 255, 1, prof.ptSpeedDefault ?? 0],
      ["homePan",        "Home Pan (Locate)", 0, 255, 0.5, prof.homePan ?? 127.5],
      ["homeTilt",       "Home Tilt (Locate)", 0, 255, 0.5, prof.homeTilt ?? 108]
    ].forEach(([k, lblTxt, mn, mx, stp, val]) => {
      const lb = document.createElement("label");
      lb.className = "flex flex-col gap-0.5 text-[11px] t-mute";
      lb.innerHTML = `<span>${lblTxt}</span>`;
      const inp = document.createElement("input");
      inp.type = "number"; inp.min = String(mn); inp.max = String(mx); inp.step = String(stp); inp.value = String(val);
      inp.className = "inp inp-sm font-mono w-full text-center";
      inp.onchange = (e) => {
        if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
        prof[k] = safeNum(e.target.value, mn, mx, val);
        e.target.value = String(prof[k]);
        renderDMX(true); persist();
      };
      lb.appendChild(inp);
      motorRow.appendChild(lb);
    });
    host.appendChild(motorRow);
  }

  // 2. Kalibrasi Shutter / Strobe per Profil
  const shBox = document.createElement("div");
  shBox.className = "p-2.5 rounded-lg t-bg border t-line space-y-2";
  const shHdr = document.createElement("div");
  shHdr.className = "flex flex-wrap items-center justify-between gap-2";
  shHdr.innerHTML = '<span class="text-[11px] font-bold uppercase tracking-wider" style="color:var(--cyan)">Kalibrasi Shutter / Strobe</span>';

  const shFlags = document.createElement("div");
  shFlags.className = "flex flex-wrap items-center gap-2 text-[11px]";
  const mkShChk = (txt, checked, cb) => {
    const l = document.createElement("label");
    l.className = "inline-flex items-center gap-1 cursor-pointer select-none";
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = !!checked; c.className = "accent-amber-400";
    c.onchange = (e) => {
      if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
      cb(e.target.checked); renderDMX(true); persist();
    };
    l.append(c, document.createTextNode(txt));
    return l;
  };
  if (pType === "beam") {
    shFlags.append(mkShChk("Software Strobe", sh.softStrobe === true, (v) => { sh.softStrobe = v; }));
  }
  shFlags.append(
    mkShChk("Balik Kurva (Invert)", sh.invert, (v) => { sh.invert = v; }),
    mkShChk("Raw 0–255 Langsung", sh.rawMode, (v) => { sh.rawMode = v; })
  );
  shHdr.appendChild(shFlags);
  shBox.appendChild(shHdr);

  const shGrid = document.createElement("div");
  shGrid.className = "grid grid-cols-2 sm:grid-cols-4 gap-2";
  [["open", "Open / Diam"], ["closed", "Tutup / Closed"], ["slow", "Strobe Pelan"], ["fast", "Strobe Cepat"]].forEach(([k, lblTxt]) => {
    const lb = document.createElement("label");
    lb.className = "flex flex-col gap-1 text-[11px] t-mute";
    const sp = document.createElement("span"); sp.textContent = lblTxt;
    const inp = document.createElement("input");
    inp.type = "number"; inp.min = "0"; inp.max = "255"; inp.value = String(sh[k] ?? 0);
    inp.className = "inp inp-sm font-mono w-full text-center";
    inp.onchange = (e) => {
      if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
      sh[k] = Math.round(safeNum(e.target.value, 0, 255, sh[k]));
      e.target.value = String(sh[k]);
      sendFailsafeConfigToEsp32();
      renderDMX(true); persist();
    };
    lb.append(sp, inp);
    shGrid.appendChild(lb);
  });
  shBox.appendChild(shGrid);
  host.appendChild(shBox);

  // 3. Pemetaan Offset Channel (termasuk Prisma 2 & Ring LED opsional)
  const grid = document.createElement("div");
  grid.className = "grid grid-cols-2 sm:grid-cols-4 gap-2";
  Object.keys(prof.offs).forEach((k) => {
    const box = document.createElement("label");
    box.className = "flex flex-col gap-1 text-[11px] t-mute";
    const sp = document.createElement("span");
    sp.textContent = CHANNEL_LABELS[k] || k;
    const inp = document.createElement("input");
    inp.type = "number"; inp.min = "0"; inp.max = "32"; inp.value = String(prof.offs[k] || 0);
    inp.className = "inp inp-sm font-mono w-full";
    inp.onchange = (e) => {
      if (guardLiveLocked("Edit Channel Profil")) { e.target.value = String(prof.offs[k] || 0); return; }
      prof.offs[k] = Math.round(safeNum(e.target.value, 0, 32, prof.offs[k] || 0));
      e.target.value = String(prof.offs[k]);
      if (k === "dim" && prof.offs[k] === 0) {
        state.fx.forEach((fx) => {
          if (fx && fx.profileId === prof.id) fx.dim = 255;
        });
      }
      _rigDmxSig = "";
      renderedFaderMode = "";
      syncFadersAndRig();
      if (typeof testRaw !== "undefined") testRaw.mappedSampleSig = "";
      if (typeof renderTestRawUI === "function") renderTestRawUI();
      renderDMX(true);
      sendFailsafeConfigToEsp32();
      persist();
    };
    box.append(sp, inp);
    grid.appendChild(box);
  });
  host.appendChild(grid);

  // 3b. Channel Custom per Profil (Beam / Par / Strobe)
  const customEntries = Object.entries(prof.customCh || {})
    .map(([ck, entry]) => [Number(ck), entry])
    .filter(([ch]) => Number.isInteger(ch) && ch >= 1 && ch <= 32)
    .sort((a, b) => a[0] - b[0]);
  if (customEntries.length > 0) {
    const cnt = customEntries.length;
    const cDet = document.createElement("details");
    cDet.className = "ai-tuning-box";
    const cSum = document.createElement("summary");
    cSum.className = "ai-tuning-summary";
    cSum.style.cssText = "padding:5px 8px;font-size:10.5px";
    cSum.innerHTML = `<span>✏ Channel Custom (${cnt})</span>`;
    cDet.appendChild(cSum);

    const cBox = document.createElement("div");
    cBox.className = "p-2 space-y-1.5 border-t t-line";
    const commitCustomEdit = (rerenderEditor = false) => {
      _rigDmxSig = "";
      renderedFaderMode = "";
      if (typeof testRaw !== "undefined") testRaw.mappedSampleSig = "";
      if (rerenderEditor) renderProfileEditor();
      syncFadersAndRig();
      if (typeof renderTestRawUI === "function") renderTestRawUI();
      renderDMX(true);
      persist();
    };

    customEntries.forEach(([ch, entry]) => {
      const chKey = String(ch);
      const row = document.createElement("div");
      row.className = "flex items-center gap-1.5";

      const badge = document.createElement("span");
      badge.className = "text-[11px] font-mono font-semibold w-10 shrink-0";
      badge.textContent = `Ch ${ch}`;

      const nm = document.createElement("input");
      nm.type = "text";
      nm.maxLength = 18;
      nm.value = (entry && entry.name) || ("Ch " + ch);
      nm.className = "inp inp-sm flex-1 min-w-0 text-[11px]";
      nm.onchange = (e) => {
        const cur = prof.customCh[chKey];
        if (guardLiveLocked("Edit Channel Custom")) { e.target.value = (cur && cur.name) || ("Ch " + ch); return; }
        const nextName = e.target.value.trim().slice(0, 18) || ("Ch " + ch);
        prof.customCh[chKey] = { name: nextName, bo: !(cur && cur.bo === false) };
        e.target.value = nextName;
        commitCustomEdit(false);
      };

      const boBtn = document.createElement("button");
      boBtn.type = "button";
      const syncBtn = () => {
        const cur = prof.customCh[chKey];
        const isBo = !(cur && cur.bo === false);
        boBtn.textContent = isBo ? "🌑 BO: Mati" : "🔒 BO: Tahan";
        boBtn.className = "btn btn-xs shrink-0 no-pin" + (isBo ? "" : " btn-cyan");
      };
      syncBtn();
      boBtn.onclick = () => {
        if (guardLiveLocked("Edit Channel Custom")) return;
        const cur = prof.customCh[chKey] || { name: "Ch " + ch, bo: true };
        cur.bo = !(cur.bo !== false);
        prof.customCh[chKey] = cur;
        syncBtn();
        commitCustomEdit(false);
      };

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-xs btn-danger shrink-0 no-pin";
      delBtn.textContent = "×";
      delBtn.title = `Hapus Ch ${ch} Custom`;
      delBtn.onclick = () => {
        if (guardLiveLocked("Hapus Channel Custom")) return;
        pushUndo();
        delete prof.customCh[chKey];
        commitCustomEdit(true);
      };

      row.append(badge, nm, boBtn, delBtn);
      cBox.appendChild(row);
    });

    cDet.appendChild(cBox);
    host.appendChild(cDet);
  }

  // 4. Nilai Awal (Locate Defaults) per Profil — Dilipat rapi agar Editor ringkas
  const locDet = document.createElement("details");
  locDet.className = "ai-tuning-box";
  const locSum = document.createElement("summary");
  locSum.className = "ai-tuning-summary";
  locSum.style.cssText = "padding:5px 8px;font-size:10.5px";
  locSum.innerHTML = '<span>🎯 Nilai Awal (Locate / Default Profil)</span>';
  locDet.appendChild(locSum);
  const locBox = document.createElement("div");
  locBox.className = "p-2 space-y-1.5 border-t t-line";
  const locHdr = document.createElement("div");
  locHdr.className = "flex flex-wrap items-center justify-between gap-1.5";
  locHdr.innerHTML = '<span class="text-[10.5px] t-mute">Nilai saat tombol Locate ditekan:</span>';
  const btnCapLoc = document.createElement("button");
  btnCapLoc.type = "button";
  btnCapLoc.className = "btn btn-xs btn-cyan no-pin";
  btnCapLoc.textContent = "Ambil dari Lampu Aktif";
  btnCapLoc.onclick = () => {
    if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
    const f = state.fx[getActiveIdx()];
    if (!f || f.type !== pType) { showToast(`Pilih dulu 1 lampu tipe ${TYPE_META[pType].label}.`, "warn"); return; }
    Object.keys(prof.locate).forEach((k) => { if (f[k] !== undefined) prof.locate[k] = Math.round(f[k]); });
    if (pType === "beam") { prof.homePan = Number(f.pan.toFixed(1)); prof.homeTilt = Number(f.tilt.toFixed(1)); }
    renderProfileEditor(); persist(true);
    showToast(`Nilai Locate profil "${prof.name}" diperbarui dari L${getActiveIdx() + 1}!`, "ok");
  };
  locHdr.appendChild(btnCapLoc);
  locBox.appendChild(locHdr);

  const locKeys = Object.keys(prof.locate).filter((k) => k === "dim" || (prof.offs[k] || 0) > 0);
  const locGrid = document.createElement("div");
  locGrid.className = "grid grid-cols-3 sm:grid-cols-5 gap-1.5";
  locKeys.forEach((k) => {
    const lb = document.createElement("label");
    lb.className = "flex flex-col gap-0.5 text-[10.5px] t-mute";
    lb.innerHTML = `<span class="truncate">${CHANNEL_LABELS[k] || k}</span>`;
    const inp = document.createElement("input");
    inp.type = "number"; inp.min = "0"; inp.max = "255"; inp.value = String(Math.round(prof.locate[k] ?? 0));
    inp.className = "inp inp-sm font-mono w-full text-center";
    inp.style.minHeight = "24px";
    inp.onchange = (e) => {
      if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
      prof.locate[k] = Math.round(safeNum(e.target.value, 0, 255, prof.locate[k] ?? 0));
      e.target.value = String(prof.locate[k]);
      persist();
    };
    lb.appendChild(inp);
    locGrid.appendChild(lb);
  });
  locBox.appendChild(locGrid);
  locDet.appendChild(locBox);
  host.appendChild(locDet);

  // 5. Editable Color Wheel DMX table for Beam — Dilipat rapi agar Editor ringkas
  if (pType === "beam" && Array.isArray(prof.wheel)) {
    const whDet = document.createElement("details");
    whDet.className = "ai-tuning-box";
    const whSum = document.createElement("summary");
    whSum.className = "ai-tuning-summary";
    whSum.style.cssText = "padding:5px 8px;font-size:10.5px";
    whSum.innerHTML = `<span>🎨 Kalibrasi Color Wheel (${prof.name})</span>`;
    whDet.appendChild(whSum);
    const wheelBox = document.createElement("div");
    wheelBox.className = "p-2 space-y-1.5 border-t t-line";

    const wGrid = document.createElement("div");
    wGrid.className = "grid grid-cols-2 sm:grid-cols-5 gap-1.5";
    prof.wheel.forEach((slot) => {
      const item = document.createElement("label");
      item.className = "flex items-center gap-1.5 p-1 rounded-lg t-bg border t-line text-[11px]";
      const dot = document.createElement("span");
      dot.style.cssText = `width:12px;height:12px;border-radius:4px;flex:none;background:${slot.css};border:1px solid rgba(255,255,255,0.25)`;
      const nm = document.createElement("span");
      nm.className = "truncate flex-1"; nm.textContent = slot.name;
      const inp = document.createElement("input");
      inp.type = "number"; inp.min = "0"; inp.max = "255"; inp.value = String(slot.dmx);
      inp.className = "inp inp-sm w-12 font-mono text-center";
      inp.style.minHeight = "24px";
      inp.onchange = (e) => {
        if (guardLiveLocked("Edit Profil")) { renderProfileEditor(); return; }
        slot.dmx = Math.round(safeNum(e.target.value, 0, 255, slot.dmx));
        e.target.value = String(slot.dmx);
        if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
        renderColorSwatches();
        syncFadersAndRig();
        persist();
      };
      item.append(dot, nm, inp);
      wGrid.appendChild(item);
    });
    wheelBox.appendChild(wGrid);
    whDet.appendChild(wheelBox);
    host.appendChild(whDet);
  }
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

let faderUiDirty = true;
let rigUiDirty = true;

function syncFadersAndRig() {
  const idx = getActiveIdx();
  const f = state.fx[idx];
  if (!f) return;

  const onCtrl = (activeTab === "ctrl");
  const onRig  = (activeTab === "rig");

  if (onCtrl) {
    faderUiDirty = false;
    buildContextFaders(f.type);

    const selList = Array.from(sel).map((i) => state.fx[i]).filter(Boolean);
    const activeSel = selList.length ? selList : (state.fx[0] ? [state.fx[0]] : []);
    const isRawDirectSel = activeSel.length > 0 && activeSel.every((fxItem) => { const p = getFixtureProfile(fxItem); return !!(p && p.isRawDirect); });

    if (faderViewMode === "dimbank") {
      state.fx.forEach((fxItem, fi) => {
        const tr = $("#dimbank_tr_" + fi);
        const ob = $("#dimbank_out_" + fi);
        if (tr) setVerticalTrackVisual(tr, fxItem.dim ?? 0);
        if (ob) {
          const vTxt = String(Math.round(fxItem.dim ?? 0));
          if (ob.textContent !== vTxt) ob.textContent = vTxt;
        }
        const strip = tr ? tr.closest(".vfader-strip") : null;
        if (strip) {
          strip.classList.toggle("is-selected", sel.has(fi));
          const dot = strip.querySelector(".dimbank-dot");
          if (dot) dot.style.background = fixtureColorToCss(fxItem);
        }
      });
    } else if (isRawDirectSel) {
      const actF = activeSel[0];
      const fp = clamp(Math.round((getFixtureProfile(actF) && getFixtureProfile(actF).footprint) || 16), 1, 32);
      if (!Array.isArray(actF.rawCh)) actF.rawCh = new Array(fp).fill(0);
      for (let c = 1; c <= fp; c++) {
        const ctrl = $("#fad_raw_" + c);
        const out = $("#out_raw_" + c);
        if (!ctrl || !out) continue;
        const rv = Number(actF.rawCh[c - 1] || 0);
        if (ctrl.classList.contains("hfader-track")) setHorizontalTrackVisual(ctrl, rv, 255);
        else setVerticalTrackVisual(ctrl, rv);
        const vTxt = String(Math.round(rv));
        if (out.textContent !== vTxt) out.textContent = vTxt;
      }
    } else {
      ["dim", "pan", "tilt", "col", "strobe", "gobo", "prism", "prot", "prism2", "ringDim", "ringCol", "ringFx", "fx", "zoom", "focus", "ptSpeed", "reset", "lamp", "r", "g", "b", "w", "macro", "speed", "aux1"].forEach((k) => {
        const ctrl = $("#fad_" + k);
        const out = $("#out_" + k);
        if (!ctrl || !out) return;
        const pFx = getPrimaryFixtureForChannel(k);
        const rawVal = pFx ? (pFx[k] ?? 0) : 0;
        if (ctrl.tagName === "INPUT") ctrl.value = String(rawVal);
        else if (ctrl.classList.contains("hfader-track")) setHorizontalTrackVisual(ctrl, rawVal, 255);
        else setVerticalTrackVisual(ctrl, rawVal);
        const vTxt = (k === "pan" || k === "tilt") ? Number(rawVal).toFixed(1) : String(Math.round(rawVal));
        if (out.textContent !== vTxt) out.textContent = vTxt;
      });
      const customChSet = new Set();
      activeSel.forEach((fxItem) => {
        const p = getFixtureProfile(fxItem);
        if (!p || !p.customCh) return;
        Object.keys(p.customCh).forEach((ck) => {
          const ch = Number(ck);
          if (Number.isInteger(ch) && ch >= 1 && ch <= 32) customChSet.add(ch);
        });
      });
      if (customChSet.size > 0) {
        customChSet.forEach((ch) => {
          const ctrl = $("#fad_cch_" + ch);
          const out = $("#out_cch_" + ch);
          if (!ctrl || !out) return;
          const pFx = getPrimaryFixtureForCustomCh(ch);
          const rv = (pFx && Array.isArray(pFx.rawCh)) ? Number(pFx.rawCh[ch - 1] || 0) : 0;
          if (ctrl.classList.contains("hfader-track")) setHorizontalTrackVisual(ctrl, rv, 255);
          else setVerticalTrackVisual(ctrl, rv);
          const vTxt = String(Math.round(rv));
          if (out.textContent !== vTxt) out.textContent = vTxt;
        });
      }
    }
    if (typeof drawFaderXyPad === "function" && faderDeckTab === "pos") {
      drawFaderXyPad();
    }

    const actProf = getFixtureProfile(f);
    const colLbl = $("#activeColorLabel");
    if (colLbl) {
      let nextColTxt;
      if (f.type === "beam") {
        const slot = resolveBeamWheelSlot(f.col, actProf);
        nextColTxt = (actProf && actProf.useColorWheel)
          ? `${slot.name} (DMX ${Math.round(f.col)})`
          : `Spektrum DMX ${Math.round(f.col)}`;
      } else {
        nextColTxt = `R${Math.round(f.r)} G${Math.round(f.g)} B${Math.round(f.b)} W${Math.round(f.w || 0)}`;
      }
      if (colLbl.textContent !== nextColTxt) colLbl.textContent = nextColTxt;
    }

    const liveDots = $$("#fixtureChips button span:first-child");
    for (let i = 0; i < state.fx.length; i++) {
      if (liveDots[i]) liveDots[i].style.background = fixtureColorToCss(state.fx[i]);
    }
  } else {
    faderUiDirty = true;
  }

  if (onRig) {
    rigUiDirty = false;
    const actProf = getFixtureProfile(f);
    syncRigStageSummaryUI();

    // Pan/Tilt Limiter inputs
    if ($("#chkPtLimit")) {
      $("#chkPtLimit").checked = !!state.ptLimit.enabled;
      $("#limPanMin").value = String(state.ptLimit.panMin);
      $("#limPanMax").value = String(state.ptLimit.panMax);
      $("#limTiltMin").value = String(state.ptLimit.tiltMin);
      $("#limTiltMax").value = String(state.ptLimit.tiltMax);
    }

    if ($("#rigActiveName")) {
      const selCnt = sel ? sel.size : 1;
      $("#rigActiveName").textContent = selCnt > 1
        ? `${getFixtureDisplayName(f, idx)} (+${selCnt - 1} lain · Edit Massal Kalibrasi)`
        : `${getFixtureDisplayName(f, idx)} · ${getProfileShortName(actProf)}`;
    }
    $("#fxTypeSelect").value = f.type;
    const profSel = $("#fxProfileSelect");
    if (profSel) {
      const profSig = f.type + "|" + (state.profileBank || []).filter((p) => p && p.type === f.type).map((p) => `${p.id}:${p.name}:${p.footprint}`).join(",");
      if (profSel.dataset.sig !== profSig) {
        ensureProfileBankIntegrity();
        profSel.innerHTML = "";
        state.profileBank.filter((p) => p.type === f.type).forEach((p) => {
          profSel.add(new Option(`${p.name} (${p.footprint}CH)`, p.id));
        });
        profSel.dataset.sig = profSig;
      }
      profSel.value = actProf.id;
    }
    $("#fxBeamAngle").value = String(f.beamAngle);
    if ($("#fxLabelInp") && document.activeElement !== $("#fxLabelInp")) {
      $("#fxLabelInp").value = f.label || "";
    }
    const setPosTrack = (id, val, minFallback, maxFallback) => {
      const tr = $("#" + id);
      if (!tr || typeof setHorizontalTrackVisual !== "function") return;
      const mn = Number(tr.dataset.min ?? minFallback);
      const mx = Number(tr.dataset.max ?? maxFallback);
      setHorizontalTrackVisual(tr, clamp(Number(val) - mn, 0, Math.max(0.1, mx - mn)), Math.max(0.1, mx - mn));
    };
    setPosTrack("posXTrack", f.x, -7, 7);
    if ($("#posXOut")) $("#posXOut").textContent = Number(f.x).toFixed(1) + "m";
    setPosTrack("posYTrack", f.y, 0.2, 8.5);
    if ($("#posYOut")) $("#posYOut").textContent = Number(f.y).toFixed(1) + "m";
    setPosTrack("posZTrack", f.z, -6, 6);
    if ($("#posZOut")) $("#posZOut").textContent = Number(f.z).toFixed(1) + "m";

    const addrInp = $("#posAddr");
    if (addrInp) {
      addrInp.max = String(state.maxCh);
      if (document.activeElement !== addrInp) addrInp.value = String(f.addr);
    }
    const fp = getFixtureFootprint(f);
    if ($("#addrFootprint")) {
      const dmxSig = state.maxCh + "|" + state.fx.map((x) => x.addr + ":" + x.profileId + ":" + getFixtureFootprint(x)).join(",");
      if (dmxSig !== _rigDmxSig) {
        _rigConflictSet = new Set();
        _rigOverflowSet = new Set();
        try {
          analyzeDmxChannels(state.fx).entries.forEach((r) => {
            const li = Number(r.l) - 1;
            if (!Number.isFinite(li) || li < 0) return;
            if (r.conflict) _rigConflictSet.add(li);
            if (r.overflow) _rigOverflowSet.add(li);
          });
        } catch (err) {}
        _rigDmxSig = dmxSig;
      }
      const fpEl = $("#addrFootprint");
      let fpTxt = state.maxCh > 512
        ? `${formatDmxChShort(f.addr)} (${fp}CH)`
        : `Ch ${f.addr}–${f.addr + fp - 1}`;
      const isConflict = _rigConflictSet.has(idx);
      const isOverflow = _rigOverflowSet.has(idx);
      if (isConflict) fpTxt += " · ⚠ Bentrok";
      if (isOverflow) fpTxt += " · ⚠ Overflow";
      fpEl.textContent = fpTxt;
      fpEl.style.color = (isConflict || isOverflow) ? "var(--bad)" : "var(--cyan)";
    }

    $("#fxMount").value = f.mount || "hanging";
    $("#fxBaseYaw").value = String(f.baseYaw || 0);

    const isBeam = f.type === "beam";
    $("#beamCalBox").classList.toggle("hidden", !isBeam);
    $("#staticBracketBox").classList.toggle("hidden", isBeam);

    if (isBeam) {
      $("#btnInvPan").setAttribute("aria-pressed", String(!!f.invertPan));
      $("#btnInvTilt").setAttribute("aria-pressed", String(!!f.invertTilt));
      $("#fxPanRange").value = String(f.panRange || 540);
      $("#fxTiltRange").value = String(f.tiltRange || 270);
      $("#fxPanTrim").value = String(f.panTrim || 0);
      $("#fxTiltTrim").value = String(f.tiltTrim || 0);

      // Sinkron status Tes Cepat, Kompas 4-arah (hanya tampil saat Tes ① Depan), & Readout DMX Fisik
      const calActive = !!(typeof rigCalTest !== "undefined" && rigCalTest.active);
      const calMode = (typeof rigCalTest !== "undefined" && rigCalTest.mode) || "front";
      $$(".cal-test-btn").forEach((b) => b.setAttribute("aria-pressed", String(calActive && b.dataset.caltest === calMode)));
      const stEl = $("#rigCalTestStatus");
      if (stEl) {
        const mNames = { front: "TES DEPAN AKTIF", right: "TES KANAN AKTIF", up: "TES ATAS AKTIF" };
        stEl.textContent = calActive ? (mNames[calMode] || "TES AKTIF") : "Mati (Fader Normal)";
        stEl.style.color = calActive ? "var(--cyan)" : "";
      }
      if ($("#rigCalDirBox")) $("#rigCalDirBox").classList.toggle("hidden", !(calActive && calMode === "front"));
      const effDir = (((Number(f.baseYaw) || 0) + (Number(f.headYaw) || 0)) % 360 + 360) % 360;
      $$(".cal-dir-btn").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.caldir) === effDir)));

      const roEl = $("#rigCalReadout");
      if (roEl) {
        if (calActive && typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        const effOut = (!testRaw.active && typeof computeEffectiveFixtureOutput === "function")
          ? computeEffectiveFixtureOutput(idx, f, getFxTimeSec(activeNowSec))
          : applyPanTiltLimiter(f, f.pan, f.tilt);
        const pRaw = (f.invertPan ? (255 - effOut.pan) : effOut.pan) + (f.panTrim || 0);
        const tRaw = (f.invertTilt ? (255 - effOut.tilt) : effOut.tilt) + (f.tiltTrim || 0);
        const pt = computePhysicalDmxPanTilt(f, effOut.pan, effOut.tilt);
        const clipped = (pRaw < -0.01 || pRaw > 255.01 || tRaw < -0.01 || tRaw > 255.01);
        const flags = [f.invertPan ? "InvP" : "", f.invertTilt ? "InvT" : "", clipped ? "⚠ MENTOK" : ""].filter(Boolean).join("·");
        roEl.textContent = `Logis P:${effOut.pan.toFixed(1)} T:${effOut.tilt.toFixed(1)} → DMX P:${pt.panFloat.toFixed(1)} T:${pt.tiltFloat.toFixed(1)}${flags ? " (" + flags + ")" : ""}`;
        roEl.style.color = clipped ? "var(--warn, #ffb347)" : "";
      }
    } else {
      if ($("#brkPanTrack") && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual($("#brkPanTrack"), f.pan, 255);
      if ($("#brkPanOut")) $("#brkPanOut").textContent = Math.round(((f.pan / 255) - 0.5) * 540) + "°";
      if ($("#brkTiltTrack") && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual($("#brkTiltTrack"), f.tilt, 255);
      if ($("#brkTiltOut")) $("#brkTiltOut").textContent = Math.round(((f.tilt / 255) - 0.5) * 270) + "°";
    }
    if (typeof drawPtLimiterCanvas === "function") drawPtLimiterCanvas();

    const rigDots = $$("#rigChips button span:first-child");
    for (let i = 0; i < state.fx.length; i++) {
      if (rigDots[i]) rigDots[i].style.background = fixtureColorToCss(state.fx[i]);
    }
  } else {
    rigUiDirty = true;
  }

  syncTelemetryUI();
  if (typeof faderBlind !== "undefined" && faderBlind && typeof syncBlindBarUI === "function") syncBlindBarUI();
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

const FX_SUBCAT_DEFS = {
  beam: [
    ["pop",  "★ Populer"],
    ["hype", "⚡ Hype/Drop"],
    ["slow", "🌊 Slow/Elegan"],
    ["geo",  "🔷 Geometri"],
    ["all",  "Semua (60)"]
  ],
  par: [
    ["all",     "Semua (45)"],
    ["standby", "🎤 Standby"],
    ["wash",    "🌊 Halus/Wash"],
    ["party",   "🥁 Dangdut/Party"],
    ["color",   "🎨 Efek Warna"]
  ],
  strobe: [
    ["all",     "Semua (45)"],
    ["standby", "🎤 Standby"],
    ["dangdut", "🥁 Dangdut"],
    ["hype",    "⚡ Hype/Drop"],
    ["chase",   "✨ Chase/Sparkle"],
    ["rgb",     "🌈 RGB/Blinder"]
  ]
};

function getPatternListForFxTab(typeKey, catKey) {
  if (typeKey === "par") {
    return Object.entries(PAR_PATTERNS_DEF)
      .filter(([, def]) => catKey === "all" || def.cat === catKey)
      .map(([k, def]) => ({ key: k, name: def.name }));
  }
  if (typeKey === "strobe") {
    return Object.entries(STROBE_PATTERNS_DEF)
      .filter(([, def]) => catKey === "all" || def.cat === catKey)
      .map(([k, def]) => ({ key: k, name: def.name }));
  }
  // Beam (60 pola)
  const keys = (catKey === "all" || !BEAM_PAT_GROUPS[catKey])
    ? Object.keys(PATTERNS_DEF)
    : BEAM_PAT_GROUPS[catKey].filter((k) => PATTERNS_DEF[k]);
  return keys.map((k) => ({ key: k, name: PATTERNS_DEF[k][0] }));
}

function applySavedFxPreset(p, autoStart = false) {
  if (!p) return;
  if (typeof toggleSavedFxPreset === "function") {
    toggleSavedFxPreset(p, autoStart);
  }
}

function syncPatternUI() {
  const tp = fxActiveTab || "beam";
  const beamRunning = !!(patTargets && patTargets.length > 0 && !fxStopping.beam);
  const parRunning = !!(parPatActive && !fxStopping.par);
  const strRunning = !!(strobePatActive && !fxStopping.strobe);
  const anyFxRunning = beamRunning || parRunning || strRunning;

  // Update HUD FX badge (selalu diperbarui meski tidak di Tab FX)
  const fxBadge = $("#patBadge");
  if (fxBadge) {
    fxBadge.classList.toggle("hidden", !anyFxRunning);
    const activeNames = [beamRunning ? "BEAM" : "", parRunning ? "PAR" : "", strRunning ? "STR" : ""].filter(Boolean);
    if (activeNames.length) fxBadge.textContent = "FX: " + activeNames.join("+");
  }
  syncLiveQuickButtons();
  if (activeTab !== "fx") return;

  // FX Master Bar (Size Master + Soft Start/Stop)
  if (!state.fxMaster) state.fxMaster = { sizeMul: 100, softSec: 0 };
  if ($("#fxSizeMaster")) $("#fxSizeMaster").value = String(state.fxMaster.sizeMul ?? 100);
  if ($("#fxSizeMasterOut")) $("#fxSizeMasterOut").textContent = Math.round(state.fxMaster.sizeMul ?? 100) + "%";
  if ($("#fxSoftSec")) $("#fxSoftSec").value = String(state.fxMaster.softSec || 0);

  // Update 3 Type Tabs & active green dots
  $$(".fx-type-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fxtype === tp)));
  if ($("#fxDotBeam"))   $("#fxDotBeam").classList.toggle("hidden", !beamRunning);
  if ($("#fxDotPar"))    $("#fxDotPar").classList.toggle("hidden", !parRunning);
  if ($("#fxDotStrobe")) $("#fxDotStrobe").classList.toggle("hidden", !strRunning);

  // Active config object & active pattern key
  const curCfg = tp === "par" ? state.ppPar : (tp === "strobe" ? state.ppStrobe : state.pp);
  const curKey = curCfg.type;
  const grpSig = (state.customGroups || []).map((g) => `${g.id}:${g.name}`).join("|");

  // Show Beam-only vs Color-only advanced boxes inside foldout
  if ($("#fxBeamAdvBox"))   $("#fxBeamAdvBox").classList.toggle("hidden", tp !== "beam");
  if ($("#fxColorMetaRow")) $("#fxColorMetaRow").classList.toggle("hidden", tp === "beam");
  if ($("#fxColorWaveBox")) $("#fxColorWaveBox").classList.toggle("hidden", tp === "beam");

  // Populate Target dropdown for active FX type (cached by type + customGroups)
  const tgtSel = $("#fxPatTargetSel");
  if (tgtSel) {
    const tgtSig = tp + "|" + grpSig;
    if (tgtSel.dataset.sig !== tgtSig) {
      tgtSel.dataset.sig = tgtSig;
      const typeLbl = tp === "par" ? "Par" : (tp === "strobe" ? "Strobe" : "Beam");
      tgtSel.innerHTML = "";
      tgtSel.add(new Option(`Semua ${typeLbl}`, "all"));
      tgtSel.add(new Option(`${typeLbl} Terpilih`, "selected"));
      (state.customGroups || []).forEach((g) => tgtSel.add(new Option(`★ ${g.name}`, "grp:" + g.id)));
    }
    const wantTgt = curCfg.target || "all";
    if (!Array.from(tgtSel.options).some((o) => o.value === wantTgt)) curCfg.target = "all";
    tgtSel.value = curCfg.target || "all";
  }

  // Render sub-category chips (rebuild only when FX type changes)
  const curCat = fxSubCat[tp] || (tp === "beam" ? "pop" : "all");
  const subHost = $("#fxSubCatBar");
  if (subHost) {
    if (subHost.dataset.tp !== tp) {
      subHost.dataset.tp = tp;
      subHost.innerHTML = "";
      const subFrag = document.createDocumentFragment();
      (FX_SUBCAT_DEFS[tp] || []).forEach(([ck, lbl]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-xs no-pin";
        b.dataset.cat = ck;
        b.setAttribute("aria-pressed", String(curCat === ck));
        b.textContent = lbl;
        b.onclick = () => { fxSubCat[tp] = ck; syncPatternUI(); };
        subFrag.appendChild(b);
      });
      subHost.appendChild(subFrag);
    } else {
      Array.from(subHost.children).forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.cat === curCat));
      });
    }
  }

  // Render compact 2-column Pattern Picker Grid (rebuild only when type/category changes; toggle .is-picked in-place!)
  const grid = $("#fxPatGrid");
  if (grid) {
    const gridSig = tp + "|" + curCat;
    if (grid.dataset.sig !== gridSig) {
      grid.dataset.sig = gridSig;
      grid.innerHTML = "";
      const gridFrag = document.createDocumentFragment();
      const items = getPatternListForFxTab(tp, curCat);
      items.forEach(({ key, name }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.patKey = key;
        b.className = "fx-pat-btn no-pin" + (key === curKey ? " is-picked" : "");
        b.textContent = name;
        b.title = name;
        b.onclick = () => {
          const activeCfg = fxActiveTab === "par" ? state.ppPar : (fxActiveTab === "strobe" ? state.ppStrobe : state.pp);
          activeCfg.type = key;
          syncPatternUI();
          persist();
        };
        gridFrag.appendChild(b);
      });
      grid.appendChild(gridFrag);
    } else {
      Array.from(grid.children).forEach((b) => {
        b.classList.toggle("is-picked", b.dataset.patKey === curKey);
      });
    }
  }

  // Update active pattern title, target info, Play & One-Shot buttons
  let activeTitle = "";
  if (tp === "beam") activeTitle = (PATTERNS_DEF[curKey] && PATTERNS_DEF[curKey][0]) || curKey;
  else if (tp === "par") activeTitle = (PAR_PATTERNS_DEF[curKey] && PAR_PATTERNS_DEF[curKey].name) || curKey;
  else activeTitle = (STROBE_PATTERNS_DEF[curKey] && STROBE_PATTERNS_DEF[curKey].name) || curKey;
  if ($("#fxActivePatName")) $("#fxActivePatName").textContent = activeTitle;

  const isRunningTab = tp === "beam" ? beamRunning : (tp === "par" ? parRunning : strRunning);
  const isOneShotTab = !!fxOneShot[tp];
  const runLbl = tp === "beam" ? "Pola Beam" : (tp === "par" ? "Pola Par" : "Pola Strobe");
  const pinTypeLbl = tp === "par" ? "Par" : (tp === "strobe" ? "Strobe" : "Beam");
  if ($("#btnPatToggle")) {
    $("#btnPatToggle").textContent = isRunningTab ? `■ Stop ${runLbl}` : `▶ Jalankan ${runLbl}`;
    $("#btnPatToggle").setAttribute("aria-pressed", String(isRunningTab));
    $("#btnPatToggle").dataset.pinKey = "fxtoggle:" + tp;
    $("#btnPatToggle").dataset.pinLabel = "▶ Pola " + pinTypeLbl;
  }
  if ($("#btnPatOneShot")) {
    $("#btnPatOneShot").setAttribute("aria-pressed", String(isOneShotTab));
    $("#btnPatOneShot").dataset.pinKey = "fxoneshot:" + tp;
    $("#btnPatOneShot").dataset.pinLabel = "1× Pola " + pinTypeLbl;
  }

  if ($("#patTargetInfo")) {
    const tgPreview = resolvePatternTargetsForType(tp, curCfg.target || "all");
    if (tp === "beam") {
      $("#patTargetInfo").textContent = beamRunning
        ? `${isOneShotTab ? "1× " : ""}Aktif di: ${patTargets.map((i) => "L" + (i + 1)).join(", ")}`
        : `Siap untuk ${tgPreview.length} unit Beam`;
    } else if (tp === "par") {
      const actList = (parPatTargets && parPatTargets.length) ? parPatTargets : tgPreview;
      $("#patTargetInfo").textContent = parRunning
        ? `${isOneShotTab ? "1× " : ""}Aktif di ${actList.length} Par LED`
        : `Siap untuk ${tgPreview.length} unit Par LED`;
    } else {
      const actList = (strobePatTargets && strobePatTargets.length) ? strobePatTargets : tgPreview;
      $("#patTargetInfo").textContent = strRunning
        ? `${isOneShotTab ? "1× " : ""}Aktif di ${actList.length} Strobe (Macro=0)`
        : `Siap untuk ${tgPreview.length} unit Strobe`;
    }
  }

  // Update Main Sliders (Size / Intensity, Period / Beats, Spread) + Phase Chips
  const szInp = $("#patSize");
  if (szInp) {
    if (tp === "beam") {
      if ($("#patSizeLabel")) $("#patSizeLabel").textContent = "Ukuran (DMX)";
      szInp.min = "5"; szInp.max = "127"; szInp.step = "1";
      szInp.value = String(state.pp.size);
      if ($("#patSizeOut")) $("#patSizeOut").textContent = String(Math.round(state.pp.size));
    } else {
      if ($("#patSizeLabel")) $("#patSizeLabel").textContent = "Intensitas (%)";
      szInp.min = "10"; szInp.max = "100"; szInp.step = "5";
      szInp.value = String(curCfg.intensity ?? 100);
      if ($("#patSizeOut")) $("#patSizeOut").textContent = Math.round(curCfg.intensity ?? 100) + "%";
    }
  }

  const perInp = $("#patPeriod");
  if (perInp) {
    if (state.bpmSync) {
      $("#patPeriodLabel").textContent = "Siklus (ketukan)";
      perInp.min = "1"; perInp.max = "16"; perInp.step = "1";
      perInp.value = String(clamp(Math.round(curCfg.beats || 4), 1, 16));
      const effSec = tp === "beam" ? getEffectivePeriodSec() : (tp === "par" ? getParEffectivePeriodSec() : getStrobeEffectivePeriodSec());
      $("#patPeriodOut").textContent = `${perInp.value} beat (${effSec.toFixed(1)}s)`;
    } else {
      $("#patPeriodLabel").textContent = "Siklus (detik)";
      perInp.min = tp === "strobe" ? "0.25" : "0.5";
      perInp.max = tp === "strobe" ? "12" : "20";
      perInp.step = tp === "strobe" ? "0.25" : "0.5";
      perInp.value = String(curCfg.period || 4);
      $("#patPeriodOut").textContent = Number(curCfg.period || 4).toFixed(tp === "strobe" ? 2 : 1) + "s";
    }
  }

  const spVal = Math.round(curCfg.spread || 0);
  if ($("#patSpread")) $("#patSpread").value = String(spVal);
  if ($("#patSpreadOut")) $("#patSpreadOut").textContent = spVal + "%";
  $$(".fx-phase-chip").forEach((ch) => {
    ch.setAttribute("aria-pressed", String(Number(ch.dataset.spread) === spVal));
  });

  // Update Foldout Advanced Controls (Pan/Tilt Size, Rotation, Colors, MAtricks)
  if (tp === "beam") {
    const pSz = Math.round(state.pp.panSize ?? state.pp.size ?? 42);
    const tSz = Math.round(state.pp.tiltSize ?? state.pp.size ?? 42);
    const rot = Math.round(state.pp.rotate || 0);
    if ($("#patPanSize")) $("#patPanSize").value = String(pSz);
    if ($("#patPanSizeOut")) $("#patPanSizeOut").textContent = String(pSz);
    if ($("#patTiltSize")) $("#patTiltSize").value = String(tSz);
    if ($("#patTiltSizeOut")) $("#patTiltSizeOut").textContent = String(tSz);
    if ($("#patRotate")) $("#patRotate").value = String(rot);
    if ($("#patRotateOut")) $("#patRotateOut").textContent = rot + "°";
  } else {
    const recColors = (state && state.colorRecipes) ? state.colorRecipes : null;
    if ($("#fxPatColA")) $("#fxPatColA").value = (curCfg.useRecipeA && recColors) ? recColors.colA : (curCfg.colA || "#ffffff");
    if ($("#fxPatColB")) $("#fxPatColB").value = (curCfg.useRecipeB && recColors) ? recColors.colB : (curCfg.colB || "#00e5ff");
    if ($("#btnFxPatRecipeA")) {
      $("#btnFxPatRecipeA").setAttribute("aria-pressed", String(!!curCfg.useRecipeA));
      $("#btnFxPatRecipeA").classList.toggle("is-toggle-cyan", !!curCfg.useRecipeA);
    }
    if ($("#btnFxPatRecipeB")) {
      $("#btnFxPatRecipeB").setAttribute("aria-pressed", String(!!curCfg.useRecipeB));
      $("#btnFxPatRecipeB").classList.toggle("is-toggle-cyan", !!curCfg.useRecipeB);
    }
    if ($("#btnFxPatRecipeAB")) {
      const bothOn = !!(curCfg.useRecipeA && curCfg.useRecipeB);
      $("#btnFxPatRecipeAB").setAttribute("aria-pressed", String(bothOn));
      $("#btnFxPatRecipeAB").classList.toggle("is-toggle-cyan", bothOn);
    }
    const wfVal = ["off", "snap", "smooth", "meteor", "ramp"].includes(curCfg.waveform) ? curCfg.waveform : "off";
    const wVal = Math.round(curCfg.width ?? 35);
    const flVal = Math.round(curCfg.floor ?? 0);
    if ($("#fxPatWaveform")) $("#fxPatWaveform").value = wfVal;
    if ($("#fxPatWidthRow")) $("#fxPatWidthRow").classList.toggle("hidden", wfVal === "off");
    if ($("#fxPatWidth")) $("#fxPatWidth").value = String(wVal);
    if ($("#fxPatWidthOut")) $("#fxPatWidthOut").textContent = wVal + "%";
    if ($("#fxPatFloor")) $("#fxPatFloor").value = String(flVal);
    if ($("#fxPatFloorOut")) $("#fxPatFloorOut").textContent = flVal + "%";
  }

  const dirVal = curCfg.dirMode || (curCfg.rev ? "rev" : "fwd");
  const wgVal = typeof resolveMatricksWings === "function" ? resolveMatricksWings(curCfg) : (curCfg.mirror ? 2 : 0);
  if ($("#fxPatDirSel")) $("#fxPatDirSel").value = dirVal;
  if ($("#fxPatBlockSel")) $("#fxPatBlockSel").value = String(curCfg.block || 1);
  if ($("#fxPatGroupSel")) $("#fxPatGroupSel").value = String(curCfg.group || 0);
  if ($("#btnPatMirror")) {
    $("#btnPatMirror").setAttribute("aria-pressed", String(wgVal >= 2));
    $("#btnPatMirror").textContent = wgVal >= 2 ? `⇄ Wings: ${wgVal}` : "⇄ Wings: Off";
    $("#btnPatMirror").dataset.pinKey = "fxmirror:" + tp;
    $("#btnPatMirror").dataset.pinLabel = "⇄ Wings " + pinTypeLbl;
  }
  if ($("#btnPatShuffle")) $("#btnPatShuffle").setAttribute("aria-pressed", String(!!curCfg.shuffle));
  if ($("#btnPatReshuffle")) $("#btnPatReshuffle").classList.toggle("hidden", !curCfg.shuffle);
  const patMtDirty = dirVal !== "fwd" || (curCfg.block || 1) > 1 || (curCfg.group || 0) >= 2 || wgVal !== 0 || !!curCfg.shuffle;
  if ($("#btnPatMatricksReset")) $("#btnPatMatricksReset").classList.toggle("hidden", !patMtDirty);

  // Compact Summary badge on Foldout header
  if ($("#fxAdvSummaryTxt")) {
    const tags = [];
    if (tp === "beam") {
      const pSz = Math.round(state.pp.panSize ?? state.pp.size);
      const tSz = Math.round(state.pp.tiltSize ?? state.pp.size);
      if (pSz !== tSz) tags.push(`P${pSz}/T${tSz}`);
      if (state.pp.rotate) tags.push(`${state.pp.rotate}°`);
    } else {
      const wfVal = ["off", "snap", "smooth", "meteor", "ramp"].includes(curCfg.waveform) ? curCfg.waveform : "off";
      const wVal = Math.round(curCfg.width ?? 35);
      const flVal = Math.round(curCfg.floor ?? 0);
      const wfLblMap = { snap: "Snap", smooth: "Smooth", meteor: "Meteor", ramp: "Ramp" };
      if (wfVal !== "off") {
        tags.push(wfLblMap[wfVal]);
        tags.push(`W:${wVal}%`);
      }
      if (flVal > 0) tags.push(`Fl:${flVal}%`);
      if (curCfg.useRecipeA || curCfg.useRecipeB) tags.push(curCfg.useRecipeA && curCfg.useRecipeB ? "🎨Rec A/B" : (curCfg.useRecipeA ? "🎨Rec A" : "🎨Rec B"));
    }
    if (dirVal !== "fwd") tags.push(dirVal === "bounce" ? "Bounce" : "Mundur");
    if ((curCfg.block || 1) > 1) tags.push(`Blk${curCfg.block}`);
    if ((curCfg.group || 0) >= 2) tags.push(`Grp${curCfg.group}`);
    if (wgVal >= 2) tags.push(`W${wgVal}`);
    if (curCfg.shuffle) tags.push("Acak");
    $("#fxAdvSummaryTxt").textContent = tags.length
      ? `⚙ Lanjutan & MAtricks (${tags.join(" · ")})`
      : (tp === "beam" ? "⚙ Lanjutan Pola & MAtricks (Pan/Tilt · Rotasi · Wings · Shuffle)" : "⚙ Lanjutan Warna, Gelombang & MAtricks (Warna A/B · Wings · Shuffle)");
  }

  // Saved Patterns, Combo & Chase Presets List (cached by signature so slider drags do 0 DOM rebuild!)
  const ul = $("#patList");
  if (ul) {
    const patListSig = `${state.bpmSync ? 1 : 0}|${grpSig}|` + (state.patterns || []).map((p, idx) => {
      if (!p) return "";
      if (!p.id) p.id = "pat_" + idx + "_" + Date.now();
      const on = (typeof isSavedFxPresetActive === "function" && isSavedFxPresetActive(p.id)) ? 1 : 0;
      const fk = p.fxKind || "beam";
      if (fk === "combo") return `${p.id}:${p.name}:c:${p.beamOn?1:0}${p.parOn?1:0}${p.strobeOn?1:0}${p.chaseOn?1:0}:${on}`;
      if (fk === "chase") {
        const ch = p.chase || {};
        return `${p.id}:${p.name}:ch:${ch.target}:${ch.dimMode}:${ch.waveform}:${ch.colMode}:${ch.beats}:${ch.period}:${on}`;
      }
      return `${p.id}:${p.name}:${fk}:${p.type}:${p.period}:${p.spread}:${on}`;
    }).join(";");

    if (ul.dataset.sig !== patListSig) {
      ul.dataset.sig = patListSig;
      ul.innerHTML = "";
      if (!state.patterns.length) {
        ul.innerHTML = '<li class="text-xs t-mute italic py-2">Belum ada preset pola/kombo/chase tersimpan.</li>';
      } else {
        const frag = document.createDocumentFragment();
        const groups = [
          { label: "🌀 Pola Otomatis & Kombo", tint: "div-tint-cyan", items: state.patterns.filter((p) => p && (p.fxKind || "beam") !== "chase") },
          { label: "⚡ Dimmer FX & Color Chase Pro", tint: "div-tint-violet", items: state.patterns.filter((p) => p && p.fxKind === "chase") }
        ].filter((g) => g.items.length > 0);

        const chTgtMap = { beam: "Beam", all: "Semua", both: "Par+Str", par: "Par", strobe: "Strobe" };
        const chDimMap = { chase_lr: "L→R", chase_rl: "R→L", wings_in: "Wings In", wings_out: "Wings Out", odd_even: "Ganjil-Genap", sparkle: "Sparkle" };
        const chWfMap  = { smooth: "Smooth", meteor: "Meteor", ramp: "Ramp" };
        const chColMap = { swap2: "2-Warna", swap3: "3-Warna", swap4: "4-Warna", rainbow: "Rainbow" };

        groups.forEach((grp, gIdx) => {
          const divLi = document.createElement("li");
          divLi.className = `custom-divider ${grp.tint} list-none${gIdx > 0 ? " pt-1" : ""}`;
          const lineL = document.createElement("span");
          lineL.className = "custom-divider-line";
          const lblEl = document.createElement("span");
          lblEl.className = "custom-divider-lbl";
          lblEl.textContent = grp.label;
          const lineR = document.createElement("span");
          lineR.className = "custom-divider-line";
          divLi.append(lineL, lblEl, lineR);
          frag.appendChild(divLi);

          grp.items.forEach((p) => {
            if (!p.id) p.id = "pat_" + state.patterns.indexOf(p) + "_" + Date.now();
            const li = document.createElement("li");
            li.className = "flex flex-wrap items-center gap-2 p-2 rounded-xl border t-panel-2";
            const info = document.createElement("div");
            info.className = "flex-1 min-w-[120px]";
            const fxKind = p.fxKind || "beam";
            let subDesc = "";
            if (fxKind === "combo") {
              const parts = [
                p.beamOn ? "Beam" : "",
                p.parOn ? "Par" : "",
                p.strobeOn ? "Strobe" : "",
                p.chaseOn ? "Chase" : ""
              ].filter(Boolean);
              subDesc = `★ KOMBO · ${parts.join(" + ") || "Kosong"}`;
            } else if (fxKind === "chase") {
              const ch = (p.chase && typeof p.chase === "object") ? p.chase : makeDefaultChase();
              let tgtTxt = chTgtMap[ch.target] || "Beam";
              if (typeof ch.target === "string" && ch.target.startsWith("grp:")) {
                const gid = ch.target.slice(4);
                const g = (state.customGroups || []).find((x) => x && x.id === gid);
                tgtTxt = g ? ("★ " + g.name) : "Grup";
              }
              const parts = [tgtTxt];
              if (ch.dimMode && ch.dimMode !== "none") {
                const dm = chDimMap[ch.dimMode] || ch.dimMode;
                const wf = ch.waveform && ch.waveform !== "snap" ? (" " + (chWfMap[ch.waveform] || ch.waveform)) : "";
                parts.push(dm + wf);
              }
              if (ch.colMode && ch.colMode !== "none") {
                parts.push(chColMap[ch.colMode] || ch.colMode);
              }
              parts.push(state.bpmSync ? `${ch.beats || 2}B` : `${Number(ch.period || 2).toFixed(1)}s`);
              subDesc = parts.join(" · ");
            } else {
              const pLabel = fxKind === "par"
                ? ((PAR_PATTERNS_DEF[p.type] && PAR_PATTERNS_DEF[p.type].name) || p.type)
                : (fxKind === "strobe"
                    ? ((STROBE_PATTERNS_DEF[p.type] && STROBE_PATTERNS_DEF[p.type].name) || p.type)
                    : ((PATTERNS_DEF[p.type] && PATTERNS_DEF[p.type][0]) || p.type));
              subDesc = `[${fxKind.toUpperCase()}] ${pLabel} · ${p.period}s · Fase ${p.spread}%`;
            }
            info.innerHTML = `<div class="text-xs font-semibold flex items-center gap-1.5"></div><div class="text-[11px] t-mute"></div>`;
            if (fxKind === "combo") {
              const bdg = document.createElement("span");
              bdg.className = "fx-combo-badge";
              bdg.textContent = "KOMBO";
              info.firstChild.append(bdg, document.createTextNode(p.name));
            } else {
              info.firstChild.textContent = p.name;
            }
            info.lastChild.textContent = subDesc;

            const isPresetOn = typeof isSavedFxPresetActive === "function" && isSavedFxPresetActive(p.id);
            const btnUse = document.createElement("button");
            btnUse.className = "btn btn-xs " + (isPresetOn ? "btn-acc font-bold" : "btn-cyan");
            btnUse.setAttribute("aria-pressed", String(isPresetOn));
            btnUse.textContent = isPresetOn ? "■ Stop" : "▶ Pakai";
            btnUse.dataset.pinKey = "patpreset:" + p.id;
            btnUse.dataset.pinLabel = fxKind === "combo" ? ("⭐ " + p.name) : (fxKind === "chase" ? ("⚡ " + p.name) : ("Pola: " + p.name));
            btnUse.onclick = () => applySavedFxPreset(p, true);
            const btnDel = document.createElement("button");
            btnDel.className = "btn btn-xs btn-danger no-pin"; btnDel.textContent = "Hapus";
            btnDel.onclick = () => {
              if (guardLiveLocked("Hapus Preset Pola")) return;
              pushUndo();
              if (typeof isSavedFxPresetActive === "function" && isSavedFxPresetActive(p.id)) {
                applySavedFxPreset(p, true);
              }
              const realIdx = state.patterns.indexOf(p);
              if (realIdx >= 0) state.patterns.splice(realIdx, 1);
              persist(true); syncPatternUI();
            };
            li.append(info, btnUse, btnDel);
            frag.appendChild(li);
          });
        });
        ul.appendChild(frag);
      }
    }
  }
  ["#fxSizeMaster", "#patSize", "#patPeriod", "#patSpread", "#patPanSize", "#patTiltSize", "#patRotate", "#fxPatWidth", "#fxPatFloor"].forEach((s) => {
    const el = $(s);
    if (el) updateFaderTrackFill(el);
  });
  if (typeof drawFxMiniPath2D === "function" && activeTab === "fx") {
    fxLast2dDrawMs = 0;
    drawFxMiniPath2D(activeNowSec);
  }
}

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

function bindCueFlashButtonEvents(el, btnId) {
  el.classList.add("is-flash-pad");
  let activePid = null;
  let holdT0 = 0;
  let relTimer = null;
  const forceReleaseNow = () => {
    if (relTimer) { clearTimeout(relTimer); relTimer = null; }
    if (activePid === null) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    stopCueSlotByBtnId(btnId, false, true);
    if (typeof flushArtNetNow === "function") flushArtNetNow();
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
    startCueButton(btnId, "button", 0, 0, null, true);
    if (typeof flushArtNetNow === "function") flushArtNetNow();
  };
  const endHold = (e) => {
    if (activePid === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== activePid) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    const remMs = (e && (e.type === "pointercancel" || e.type === "lostpointercapture")) ? 0 : Math.max(0, 120 - (performance.now() - holdT0));
    if (remMs > 12) {
      relTimer = setTimeout(() => {
        relTimer = null;
        if (activePid === null) {
          stopCueSlotByBtnId(btnId, false, true);
          if (typeof flushArtNetNow === "function") flushArtNetNow();
        }
      }, remMs);
    } else {
      stopCueSlotByBtnId(btnId, false, true);
      if (typeof flushArtNetNow === "function") flushArtNetNow();
    }
  };
  el.addEventListener("pointerdown", startHold);
  el.addEventListener("pointerup", endHold);
  el.addEventListener("pointercancel", endHold);
  el.addEventListener("lostpointercapture", endHold);
}

function bindCueSwopButtonEvents(el, btnId) {
  el.classList.add("is-swop-pad");
  let activePid = null;
  let holdT0 = 0;
  let relTimer = null;
  const forceReleaseNow = () => {
    if (relTimer) { clearTimeout(relTimer); relTimer = null; }
    if (activePid === null) return;
    activePid = null;
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    stopCueSlotByBtnId(btnId, false, true);
    if (typeof flushArtNetNow === "function") flushArtNetNow();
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
    if (typeof _momentaryTouchReleaseSet !== "undefined") _momentaryTouchReleaseSet.delete(forceReleaseNow);
    const remMs = (e && (e.type === "pointercancel" || e.type === "lostpointercapture")) ? 0 : Math.max(0, 120 - (performance.now() - holdT0));
    if (remMs > 12) {
      relTimer = setTimeout(() => {
        relTimer = null;
        if (activePid === null) {
          stopCueSlotByBtnId(btnId, false, true);
          if (typeof flushArtNetNow === "function") flushArtNetNow();
        }
      }, remMs);
    } else {
      stopCueSlotByBtnId(btnId, false, true);
      if (typeof flushArtNetNow === "function") flushArtNetNow();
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
  // Mode Live: update .is-running & progress bar in-place (NEVER destroys held Flash/Swop/Temp!)
  host.querySelectorAll(".cue-pad-card[data-cuebtn-id]").forEach((card) => {
    const bid = card.dataset.cuebtnId;
    const slot = getCueSlotByBtnId(bid);
    const isRun = !!slot;
    card.classList.toggle("is-running", isRun);
    const prog = card.querySelector(".cue-pad-prog");
    if (prog) prog.style.width = isRun ? Math.round((slot.progress || 0) * 100) + "%" : "0%";
  });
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
      const stompBits = stompModeToBits(btn.stomp);
      const tgtLbl = getCueTargetShortLabel(btn.target);

      const appendMetaBadges = (rowEl) => {
        if (prio !== "ltp") {
          const pp = document.createElement("span");
          pp.className = `cue-meta-pill is-${prio}`;
          pp.textContent = prio.toUpperCase();
          rowEl.appendChild(pp);
        }
        if (mkBits !== ATTR_BIT_ALL) {
          const fp = document.createElement("span");
          fp.className = "cue-meta-pill is-filt";
          fp.textContent = formatAttrBitsShort(mkBits);
          rowEl.appendChild(fp);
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
        card.className = `cue-temp-card tag-${btn.color || "amber"}${curPct > 0 ? " is-running" : ""}`;
        card.dataset.cuebtnId = btn.id;
        card.dataset.pinKey = "cuebtn:" + btn.id;
        card.dataset.pinLabel = btn.name;

        const topRow = document.createElement("div");
        topRow.className = "flex items-center justify-between gap-1 w-full";
        const nameSpan = document.createElement("span");
        nameSpan.className = "text-[11.5px] font-bold truncate flex-1";
        nameSpan.textContent = "🎚 " + btn.name;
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
      const isSwop = pMode === "swop";
      const card = document.createElement("button");
      card.type = "button";
      card.className = `cue-pad-card tag-${btn.color || "amber"}${isRun ? " is-running" : ""}`;
      card.dataset.cuebtnId = btn.id;
      card.dataset.pinKey = "cuebtn:" + btn.id;
      card.dataset.pinLabel = btn.name;

      const trigIcon = isSwop ? "☀Solo" : (isFlash ? "⚡Tahan" : (btn.trigger === "go" ? "👆GO" : (btn.trigger === "beat" ? `🎵${btn.beats}B` : `⏱${btn.steps[0].time}s`)));
      const loopIcon = btn.steps.length > 1 ? (btn.loop ? "🔁" : "1×") : "";
      const dfx = btn.dynamicFx;
      const fxTag = (btn.mask && btn.mask.fx && dfx && (dfx.patActive || dfx.parPatActive || dfx.strobePatActive || dfx.chaseActive || dfx.phaserActive))
        ? (dfx.phaserActive ? " · PHASER" : " · FX")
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
      topRow.append(led, rightPills);

      const titleDiv = document.createElement("div");
      titleDiv.className = "text-xs font-bold truncate leading-tight w-full mt-1";
      titleDiv.textContent = (isSwop ? "☀ " : (isFlash ? "⚡ " : "")) + btn.name;

      const subDiv = document.createElement("div");
      subDiv.className = "text-[10.5px] t-mute truncate mt-0.5 font-mono w-full";
      subDiv.textContent = `${loopIcon ? loopIcon + " " : ""}${stepTag} · ${trigIcon}${fxTag}`;

      const prog = document.createElement("div");
      prog.className = "cue-pad-prog";
      prog.style.width = isRun ? Math.round((slot.progress || 0) * 100) + "%" : "0%";

      card.append(topRow, titleDiv, subDiv, prog);
      if (isSwop) {
        bindCueSwopButtonEvents(card, btn.id);
      } else if (isFlash) {
        bindCueFlashButtonEvents(card, btn.id);
      } else if (typeof bindFastLiveTap === "function") {
        bindFastLiveTap(card, () => toggleCueButton(btn.id), { mode: "tap" });
      } else {
        card.onclick = () => toggleCueButton(btn.id);
      }
      cueFrag.appendChild(card);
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
      [["toggle","Toggle"],["flash","⚡ Flash"],["swop","☀ Swop"],["temp","🎚 Temp"]].forEach(([v,t]) => modeSel.add(new Option(t, v)));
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

      r2.append(tgtSel, modeSel, lpBtn, trSel, aiSel, recSel);

      // Row 3: Editor Per-Step (Chip S1, S2, S3... untuk Pratinjau, Timpa Step & Hapus Step!)
      const rStep = document.createElement("div");
      rStep.className = "p-1.5 rounded-lg t-bg border t-line space-y-1.5";
      const chipBar = document.createElement("div");
      chipBar.className = "flex flex-wrap items-center gap-1";
      btn.steps.forEach((stItem, sIdx) => {
        const sc = document.createElement("button");
        sc.type = "button";
        sc.className = "btn btn-xs cue-step-chip no-pin" + (sIdx === selStepIdx ? " is-sel" : "");
        sc.textContent = `S${sIdx + 1}`;
        sc.title = `Pilih Step ${sIdx + 1} (Fade ${stItem.time}s · Tahan ${stItem.hold ?? 0}s)`;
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
        pushUndo();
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
        [1, 2, 4, 8].forEach((n) => bSel.add(new Option(n + "B", String(n))));
        bSel.value = String(btn.beats || 2);
        bSel.onchange = (e) => { btn.beats = Number(e.target.value) || 2; persist(); };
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
      bPull.className = "btn btn-xs no-pin";
      bPull.textContent = "✎ Ke Fader";
      bPull.title = `Muat nilai Step S${selStepIdx + 1} ke Tab Fader secara langsung (Live)`;
      bPull.onclick = () => {
        pushUndo();
        if (typeof clearEditStepPreview === "function") clearEditStepPreview();
        if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(false);
        if (isCueBtnRunning(btn.id)) stopCueSlotByBtnId(btn.id, false, false);
        const tIdxs = resolveCueTargetIndices(btn.target || "all");
        tIdxs.forEach((fi) => {
          if (state.fx[fi] && curStepObj.state && curStepObj.state[fi]) {
            const prevRaw = Array.isArray(state.fx[fi].rawCh) ? state.fx[fi].rawCh : new Array(16).fill(0);
            Object.assign(state.fx[fi], curStepObj.state[fi]);
            state.fx[fi].rawCh = Array.isArray(curStepObj.state[fi].rawCh) ? curStepObj.state[fi].rawCh.slice(0, 32) : prevRaw;
            state.fx[fi].reset = 0;
            state.fx[fi].lamp = 0;
          }
        });
        syncFadersAndRig(); markDmxDirty(); persist(); renderCueList();
        showToast(`Step S${selStepIdx + 1} dimuat ke Fader — atur lalu tekan "Timpa S${selStepIdx + 1}".`, "ok");
      };

      const bUpdSt = document.createElement("button");
      bUpdSt.type = "button";
      bUpdSt.className = "btn btn-xs btn-acc no-pin";
      bUpdSt.textContent = `Timpa S${selStepIdx + 1}`;
      bUpdSt.title = `Simpan posisi lampu sekarang menimpa Step S${selStepIdx + 1}`;
      bUpdSt.onclick = () => {
        pushUndo();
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
          pushUndo();
          clearEditStepPreview();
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
      const curStomp = normalizeCueStompMode(btn.stomp);
      const advTags = [
        curPrio.toUpperCase(),
        btn.offOnOverwrite === false ? "OoO:Off" : "",
        curStomp ? ("🛑" + formatStompBitsShort(stompModeToBits(curStomp))) : "",
        curMkBits !== ATTR_BIT_ALL ? formatAttrBitsShort(curMkBits) : "",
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
      prioSel.onchange = (e) => { btn.priority = normalizeCuePriority(e.target.value); persist(); renderCueList(); };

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

      advBody.append(execRow, filtRow, timingRow);
      advDet.append(advSum, advBody);

      rStep.append(chipBar, stepActRow, advDet);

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

  const hasBeam = hasBeamUnit && !!(patTargets && patTargets.length);
  const hasPar = hasParUnit && !!parPatActive;
  const hasStr = hasStrUnit && !!strobePatActive;
  const hasCh = chaseRunning && chaseOverlaps;
  const hasPh = phActiveNow && phOverlaps;
  if (!hasBeam && !hasPar && !hasStr && !hasCh && !hasPh) return null;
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
    phaser: hasPh && typeof clonePhaserObj === "function" ? clonePhaserObj(state.phaser) : null
  };
}

function moveCue(idx, delta) {
  const bk = getActiveCueBank();
  const target = idx + delta;
  if (target < 0 || target >= bk.buttons.length) return;
  pushUndo();
  const tmp = bk.buttons[idx]; bk.buttons[idx] = bk.buttons[target]; bk.buttons[target] = tmp;
  persist(); renderCueList();
}

function deleteCue(idx) {
  const bk = getActiveCueBank();
  const btn = bk.buttons[idx];
  if (!btn) return;
  pushUndo();
  if (typeof clearEditStepPreview === "function") clearEditStepPreview();
  if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
  if (isCueBtnRunning(btn.id)) stopCueSlotByBtnId(btn.id, false, false);
  bk.buttons.splice(idx, 1);
  persist(); renderCueList(); renderCustomBoard();
}


function syncChaseUI() {
  const ch = state.chase;
  const chOn = !!(chaseRunning && !fxStopping.chase);
  const badge = $("#chaseBadge");
  if (badge) badge.classList.toggle("hidden", !chOn);
  syncLiveQuickButtons();
  if (activeTab !== "fx") return;

  const ct = $("#chaseTarget");
  if (ct) {
    const ctSig = (state.customGroups || []).map((g) => `${g.id}:${g.name}:${g.indices.length}`).join("|");
    if (ct.dataset.sig !== ctSig) {
      ct.dataset.sig = ctSig;
      ct.innerHTML = "";
      [
        ["beam", "Beam Saja"],
        ["all", "Semua Lampu"],
        ["both", "Par LED + Strobe"],
        ["par", "Par LED Saja"],
        ["strobe", "Strobe Saja"]
      ].forEach(([v, t]) => ct.add(new Option(t, v)));
      (state.customGroups || []).forEach((g) => ct.add(new Option(`★ Grup: ${g.name} (${g.indices.length})`, "grp:" + g.id)));
    }
    if (!Array.from(ct.options).some((o) => o.value === ch.target)) ch.target = "beam";
    ct.value = ch.target;
  }
  if ($("#chaseDimMode")) $("#chaseDimMode").value = ch.dimMode;
  if ($("#chaseColMode")) $("#chaseColMode").value = ch.colMode;
  if ($("#chaseWaveform")) $("#chaseWaveform").value = ch.waveform || "snap";
  if ($("#chaseDirMode")) $("#chaseDirMode").value = ch.dirMode || "fwd";
  if ($("#chaseBlock")) $("#chaseBlock").value = String(ch.block || 1);
  if ($("#chaseWidth")) $("#chaseWidth").value = String(ch.width ?? 35);
  if ($("#chaseWidthOut")) $("#chaseWidthOut").textContent = Math.round(ch.width ?? 35) + "%";
  if ($("#chaseFloor")) $("#chaseFloor").value = String(ch.floor ?? 0);
  if ($("#chaseFloorOut")) $("#chaseFloorOut").textContent = Math.round(ch.floor ?? 0) + "%";
  const chWg = typeof resolveMatricksWings === "function" ? resolveMatricksWings(ch) : (Number(ch.wings) || 0);
  if ($("#btnChaseWings")) {
    $("#btnChaseWings").setAttribute("aria-pressed", String(chWg >= 2));
    $("#btnChaseWings").textContent = chWg >= 2 ? `⇄ Wings: ${chWg}` : "⇄ Wings: Off";
  }
  if ($("#btnChaseShuffle")) $("#btnChaseShuffle").setAttribute("aria-pressed", String(!!ch.shuffle));
  if ($("#btnChaseReshuffle")) $("#btnChaseReshuffle").classList.toggle("hidden", !ch.shuffle);
  const chMtDirty = (ch.dirMode && ch.dirMode !== "fwd") || (ch.block || 1) > 1 || chWg >= 2 || !!ch.shuffle;
  if ($("#btnChaseMatricksReset")) $("#btnChaseMatricksReset").classList.toggle("hidden", !chMtDirty);

  const recC = (state && state.colorRecipes) ? state.colorRecipes : null;
  if ($("#chaseColA")) $("#chaseColA").value = (ch.useRecipeA && recC) ? recC.colA : (ch.colA || "#ffffff");
  if ($("#chaseColB")) $("#chaseColB").value = (ch.useRecipeB && recC) ? recC.colB : (ch.colB || "#00e5ff");
  if ($("#chaseColC")) $("#chaseColC").value = ch.colC || "#ffb347";
  if ($("#chaseColD")) $("#chaseColD").value = ch.colD || "#ff2ea6";
  if ($("#btnChaseRecipeA")) {
    $("#btnChaseRecipeA").setAttribute("aria-pressed", String(!!ch.useRecipeA));
    $("#btnChaseRecipeA").classList.toggle("is-toggle-cyan", !!ch.useRecipeA);
  }
  if ($("#btnChaseRecipeB")) {
    $("#btnChaseRecipeB").setAttribute("aria-pressed", String(!!ch.useRecipeB));
    $("#btnChaseRecipeB").classList.toggle("is-toggle-cyan", !!ch.useRecipeB);
  }
  if ($("#btnChaseRecipeAB")) {
    const bothCh = !!(ch.useRecipeA && ch.useRecipeB);
    $("#btnChaseRecipeAB").setAttribute("aria-pressed", String(bothCh));
    $("#btnChaseRecipeAB").classList.toggle("is-toggle-cyan", bothCh);
  }
  const isCustomCol = ["swap2", "swap3", "swap4"].includes(ch.colMode);
  if ($("#chaseSwapColorsWrap")) $("#chaseSwapColorsWrap").classList.toggle("hidden", !isCustomCol);
  if ($("#chaseColCWrap")) $("#chaseColCWrap").classList.toggle("hidden", !(ch.colMode === "swap3" || ch.colMode === "swap4"));
  if ($("#chaseColDWrap")) $("#chaseColDWrap").classList.toggle("hidden", ch.colMode !== "swap4");

  if ($("#chaseAdvSummaryTxt")) {
    const wfLbl = { snap: "Snap", smooth: "Smooth", meteor: "Meteor", ramp: "Ramp" }[ch.waveform || "snap"] || "Snap";
    const parts = [wfLbl, `W:${Math.round(ch.width ?? 35)}%`];
    if ((ch.floor || 0) > 0) parts.push(`Fl:${ch.floor}%`);
    if (ch.dirMode && ch.dirMode !== "fwd") parts.push(ch.dirMode === "bounce" ? "Bounce" : "Mundur");
    if ((ch.block || 1) > 1) parts.push(`Blk${ch.block}`);
    if (chWg >= 2) parts.push(`W${chWg}`);
    if (ch.shuffle) parts.push("Acak");
    if (isCustomCol) parts.push(ch.colMode === "swap4" ? "4-Warna" : (ch.colMode === "swap3" ? "3-Warna" : "2-Warna"));
    if (ch.useRecipeA || ch.useRecipeB) parts.push("🎨Rec");
    $("#chaseAdvSummaryTxt").textContent = `⚙ Lanjutan Chase Pro (${parts.join(" · ")})`;
  }

  const sp = $("#chaseSpeed");
  if (sp) {
    if (state.bpmSync) {
      $("#chaseSpeedLabel").textContent = "Siklus (ketukan)";
      sp.min = "0.5"; sp.max = "8"; sp.step = "0.5"; sp.value = String(ch.beats);
      $("#chaseSpeedOut").textContent = `${ch.beats} beat`;
    } else {
      $("#chaseSpeedLabel").textContent = "Siklus (detik)";
      sp.min = "0.2"; sp.max = "8"; sp.step = "0.2"; sp.value = String(ch.period);
      $("#chaseSpeedOut").textContent = Number(ch.period).toFixed(1) + "s";
    }
  }
  const btn = $("#btnChaseToggle");
  if (btn) {
    btn.textContent = chOn ? "■ Stop Chase" : "▶ Jalankan Chase";
    btn.setAttribute("aria-pressed", String(chOn));
  }
  ["#chaseWidth", "#chaseFloor", "#chaseSpeed"].forEach((s) => {
    const el = $(s);
    if (el) updateFaderTrackFill(el);
  });
}



/* ============================================================================
   13C. ZASKIA3D v7.4.0: FADER ACTIVE TRACK FILL, 3D PAUSE MINI STRIP,
        FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D (AUTO-OFF RAM)
   ============================================================================ */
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


/* ============================================================================
   13D. ZASKIA3D v7.7.0: TAB FADER PRO (HL · BLIND · STEP ‹/› · X-Y PAD ·
        HSI + KELVIN · POPOVER PRESISI · COPY ATRIBUT)
   ============================================================================ */
function toggleFaderHighlight(forceState = null) {
  const next = forceState !== null ? !!forceState : !faderHighlight;
  if (next === faderHighlight) return;
  faderHighlight = next;
  syncFaderProUI();
  if (activeTab === "indikator" && typeof renderIndikatorTab === "function") renderIndikatorTab(true);
  pushSystemLog(faderHighlight ? "💡 Highlight (HL) AKTIF — lampu terpilih putih terang." : "💡 Highlight (HL) dimatikan.");
}

function stepFixtureSelection(delta) {
  if (!state.fx.length) return;
  const cur = getActiveIdx();
  const nextIdx = (cur + delta + state.fx.length) % state.fx.length;
  sel = new Set([nextIdx]);
  renderedFaderMode = "";
  renderColorSwatches();
  syncSelectionUI();
  syncFadersAndRig();
}

function syncBlindDirtyChips() {
  const chips = $$("#fixtureChips button");
  if (!chips.length) return;
  const isOn = !!(typeof faderBlind !== "undefined" && faderBlind);
  const mask = (isOn && typeof getBlindDirtyFixtureMask === "function") ? getBlindDirtyFixtureMask() : null;
  for (let i = 0; i < chips.length; i++) {
    chips[i].classList.toggle("is-blind-dirty", !!(mask && mask[i]));
  }
}

function syncBlindBarUI() {
  const isOn = !!(typeof faderBlind !== "undefined" && faderBlind);
  const mode = (typeof faderBlindMode !== "undefined" && faderBlindMode === "freeze") ? "freeze" : "live";
  const view = (typeof faderBlindView !== "undefined" && faderBlindView === "live") ? "live" : "blind";
  const fadeSec = typeof faderBlindFadeSec !== "undefined" ? Number(faderBlindFadeSec) : 1;
  const cueTgt = (typeof blindCueTarget !== "undefined") ? blindCueTarget : null;

  if ($("#blindControlBar")) $("#blindControlBar").classList.toggle("hidden", !isOn);
  if ($("#blindStagePill")) $("#blindStagePill").classList.toggle("hidden", !isOn);
  if ($("#stageWrap")) {
    $("#stageWrap").classList.toggle("is-blind-active", isOn);
    $("#stageWrap").classList.toggle("is-blind-preview", isOn && view === "blind");
  }

  const badge = $("#blindBadge");
  if (badge) {
    badge.classList.toggle("hidden", !isOn);
    if (isOn) {
      if (view === "live") {
        badge.textContent = mode === "freeze" ? "👁 INTIP LIVE (FREEZE)" : "👁 INTIP LIVE";
      } else if (cueTgt) {
        badge.textContent = `🕶 EDIT CUE: ${cueTgt.btnName} S${cueTgt.stepIdx + 1}`;
      } else {
        badge.textContent = mode === "freeze" ? "🕶 BLIND · FREEZE" : "🕶 BLIND · LIVE";
      }
    }
  }
  syncBlindDirtyChips();
  if (!isOn) return;

  const dirtyMask = typeof getBlindDirtyFixtureMask === "function" ? getBlindDirtyFixtureMask() : [];
  const dirty = dirtyMask.reduce((acc, v) => acc + (v ? 1 : 0), 0);
  const dirtyEl = $("#blindDirtyBadge");
  if (dirtyEl) {
    if (cueTgt) {
      dirtyEl.textContent = dirty > 0
        ? `🕶 ${cueTgt.btnName} S${cueTgt.stepIdx + 1} (${dirty})`
        : `🕶 ${cueTgt.btnName} S${cueTgt.stepIdx + 1}`;
    } else {
      dirtyEl.textContent = dirty > 0 ? `🕶 ${dirty} ubah` : "🕶 Blind";
    }
    dirtyEl.style.color = dirty > 0 ? "#fde68a" : "#ede9fe";
  }

  const modeBtn = $("#btnBlindModeToggle");
  if (modeBtn) {
    modeBtn.textContent = mode === "freeze" ? "❄️ Freeze" : "🟢 Live";
    modeBtn.classList.toggle("is-freeze", mode === "freeze");
  }

  const fadeBtn = $("#btnBlindFadeCycle");
  if (fadeBtn) {
    fadeBtn.classList.toggle("hidden", !!cueTgt);
    fadeBtn.textContent = fadeSec > 0.02 ? `⏱${fadeSec % 1 ? fadeSec.toFixed(1) : fadeSec}s` : "⏱Snap";
  }

  const viewBtn = $("#btnBlindViewToggle");
  if (viewBtn) {
    viewBtn.textContent = view === "live" ? "🕶 Blind" : "👁 Live";
    viewBtn.classList.toggle("is-active", view === "live");
  }

  const clearBtn = $("#btnBlindClearSel");
  if (clearBtn) {
    const selDirty = !!(sel && Array.from(sel).some((idx) => dirtyMask[idx]));
    clearBtn.classList.toggle("hidden", !selDirty);
  }

  const commitBtn = $("#btnBlindCommit");
  if (commitBtn) {
    commitBtn.classList.toggle("is-cue-update", !!cueTgt);
    if (cueTgt) {
      commitBtn.textContent = "💾 Update Cue";
      commitBtn.title = `Simpan editan Blind ke "${cueTgt.btnName}" Step S${cueTgt.stepIdx + 1} tanpa mengubah panggung`;
    } else {
      commitBtn.textContent = "🚀 Terapkan";
      commitBtn.title = fadeSec > 0.02
        ? `Terapkan perubahan Blind ke panggung Live dengan Fade ${fadeSec}s`
        : "Terapkan perubahan Blind ke panggung Live secara instan (Snap)";
    }
  }
}

function syncFaderProUI() {
  // Highlight & Blind buttons + HUD Badges
  if ($("#btnFaderHighlight")) $("#btnFaderHighlight").setAttribute("aria-pressed", String(!!faderHighlight));
  if ($("#hlBadge")) $("#hlBadge").classList.toggle("hidden", !faderHighlight);
  if ($("#btnFaderBlind")) $("#btnFaderBlind").setAttribute("aria-pressed", String(!!faderBlind));
  syncBlindBarUI();

  // Relative, Fan, View, Attribute Bank, Fine
  if ($("#btnFaderRel")) $("#btnFaderRel").setAttribute("aria-pressed", String(!!faderRelMode));
  if ($("#btnFaderXyFine")) $("#btnFaderXyFine").setAttribute("aria-pressed", String(!!faderXyFine));
  $$(".fader-fan-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fan === faderFanMode)));
  $$(".fader-view-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fview === faderViewMode)));
  $$(".fader-attr-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.abank === faderAttrBank)));

  // 3-in-1 Flip Deck tabs & panes
  $$(".fader-deck-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dtab === faderDeckTab)));
  if ($("#faderDeckPos")) $("#faderDeckPos").classList.toggle("hidden", faderDeckTab !== "pos");
  if ($("#faderDeckCol")) $("#faderDeckCol").classList.toggle("hidden", faderDeckTab !== "col");
  if ($("#faderDeckPal")) $("#faderDeckPal").classList.toggle("hidden", faderDeckTab !== "pal");

  // Color Sub-tabs (Swatch vs 2D HSI + Kelvin)
  $$(".fader-col-sub").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.csub === faderColorSub)));
  if ($("#faderSwatchBox")) $("#faderSwatchBox").classList.toggle("hidden", faderColorSub !== "swatch");
  if ($("#faderHsiBox")) $("#faderHsiBox").classList.toggle("hidden", faderColorSub !== "hsi");

  if (activeTab === "ctrl") {
    if (faderDeckTab === "pos") drawFaderXyPad();
    if (faderDeckTab === "col" && faderColorSub === "hsi") drawFaderHsiCanvas();
  }
  syncCustomBoardActiveStates();
}

// --- 2D PAN/TILT X-Y PAD ---
function drawFaderXyPad() {
  const cv = $("#faderXyPad");
  if (!cv) return;
  const selBeams = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === "beam");
  const hint = $("#faderXyNoBeamHint");
  if (hint) hint.classList.toggle("hidden", selBeams.length > 0);

  const actIdx = getActiveIdx();
  const actFx = state.fx[actIdx];
  const ro = $("#faderXyReadout");
  if (ro) {
    if (actFx && actFx.type === "beam") {
      ro.textContent = `P:${Number(actFx.pan).toFixed(1)} · T:${Number(actFx.tilt).toFixed(1)}${faderXyFine ? " · FINE" : ""}`;
    } else if (selBeams.length) {
      const bf = state.fx[selBeams[0]];
      ro.textContent = `P:${Number(bf.pan).toFixed(1)} · T:${Number(bf.tilt).toFixed(1)}${faderXyFine ? " · FINE" : ""}`;
    } else {
      ro.textContent = "Non-Beam";
    }
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(200, Math.round(cv.clientWidth || 280));
  const cssH = Math.max(120, Math.round(cv.clientHeight || 148));
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#0d0a15";
  ctx.fillRect(0, 0, cssW, cssH);

  // Grid lines (quarters)
  ctx.strokeStyle = "rgba(155, 146, 173, 0.16)";
  ctx.lineWidth = 1;
  for (let g = 1; g < 4; g++) {
    const gx = (cssW * g) / 4;
    const gy = (cssH * g) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, 0); ctx.lineTo(gx, cssH);
    ctx.moveTo(0, gy); ctx.lineTo(cssW, gy);
    ctx.stroke();
  }
  // Center crosshair
  ctx.strokeStyle = "rgba(155, 146, 173, 0.34)";
  ctx.beginPath();
  ctx.moveTo(cssW / 2, 0); ctx.lineTo(cssW / 2, cssH);
  ctx.moveTo(0, cssH / 2); ctx.lineTo(cssW, cssH / 2);
  ctx.stroke();

  // Pan/Tilt Limiter safe zone box
  if (state.ptLimit && state.ptLimit.enabled) {
    const lx0 = (Math.min(state.ptLimit.panMin, state.ptLimit.panMax) / 255) * cssW;
    const lx1 = (Math.max(state.ptLimit.panMin, state.ptLimit.panMax) / 255) * cssW;
    const ly0 = (Math.min(state.ptLimit.tiltMin, state.ptLimit.tiltMax) / 255) * cssH;
    const ly1 = (Math.max(state.ptLimit.tiltMin, state.ptLimit.tiltMax) / 255) * cssH;
    ctx.save();
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = "rgba(255, 179, 71, 0.72)";
    ctx.fillStyle = "rgba(255, 179, 71, 0.06)";
    ctx.fillRect(lx0, ly0, lx1 - lx0, ly1 - ly0);
    ctx.strokeRect(lx0, ly0, lx1 - lx0, ly1 - ly0);
    ctx.restore();
  }

  // Axis labels
  ctx.fillStyle = "rgba(155, 146, 173, 0.55)";
  ctx.font = "600 9px 'JetBrains Mono', monospace";
  ctx.fillText("PAN 0", 5, 11);
  ctx.textAlign = "right";
  ctx.fillText("PAN 255", cssW - 5, 11);
  ctx.textAlign = "left";
  ctx.fillText("TILT 255", 5, cssH - 5);
  if (faderXyFine) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("FINE 0.1×", cssW - 5, cssH - 5);
  }

  // Draw all selected Beams
  selBeams.forEach((bi) => {
    const f = state.fx[bi];
    const px = (clamp(f.pan, 0, 255) / 255) * cssW;
    const py = (clamp(f.tilt, 0, 255) / 255) * cssH;
    const isAct = (bi === actIdx);

    if (isAct) {
      ctx.strokeStyle = "rgba(255, 179, 71, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, 0); ctx.lineTo(px, cssH);
      ctx.moveTo(0, py); ctx.lineTo(cssW, py);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(px, py, isAct ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = isAct ? "#ffb347" : "#38bdf8";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "700 8.5px 'JetBrains Mono', monospace";
    ctx.fillText(`L${bi + 1}`, px, py - 9);
  });

  ctx.restore();
}

function setupFaderXyPadEvents() {
  const cv = $("#faderXyPad");
  if (!cv || cv.dataset.xyBound === "1") return;
  cv.dataset.xyBound = "1";

  let dragPid = null;
  let startX = 0, startY = 0;
  let orderedBeams = [];
  let basePt = {};
  let activeSide = 0;

  const applyDrag = (clientX, clientY) => {
    if (!orderedBeams.length) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const useRelativeLike = faderXyFine || faderRelMode || (faderFanMode !== "off" && orderedBeams.length > 1);
    const n = orderedBeams.length;

    if (useRelativeLike) {
      const scale = faderXyFine ? 0.16 : 1.0;
      const dPan = ((clientX - startX) / rect.width) * 255 * scale;
      const dTilt = ((clientY - startY) / rect.height) * 255 * scale;

      orderedBeams.forEach((bi, rank) => {
        const f = state.fx[bi];
        const b = basePt[bi];
        if (!f || !b) return;
        let nextP, nextT;
        if (faderFanMode !== "off" && n > 1) {
          const fac = computeFanAlignFactor(faderFanMode, rank, n);
          nextP = clamp(b.pan + dPan * fac, 0, 255);
          nextT = clamp(b.tilt + dTilt * fac, 0, 255);
        } else {
          const fSide = getFixtureMirrorSide(f);
          const pDir = (state.mirrorPan && n > 1 && fSide !== 0 && activeSide !== 0 && fSide !== activeSide) ? -1 : 1;
          nextP = clamp(b.pan + dPan * pDir, 0, 255);
          nextT = clamp(b.tilt + dTilt, 0, 255);
        }
        f.pan = Number(nextP.toFixed(2));
        f.tilt = Number(nextT.toFixed(2));
      });
    } else {
      const targetPan = clamp(((clientX - rect.left) / rect.width) * 255, 0, 255);
      const targetTilt = clamp(((clientY - rect.top) / rect.height) * 255, 0, 255);
      orderedBeams.forEach((bi) => {
        const f = state.fx[bi];
        if (!f) return;
        const fSide = getFixtureMirrorSide(f);
        f.pan = (state.mirrorPan && n > 1 && fSide !== 0 && activeSide !== 0 && fSide !== activeSide)
          ? Number((255 - targetPan).toFixed(2))
          : Number(targetPan.toFixed(2));
        f.tilt = Number(targetTilt.toFixed(2));
      });
    }

    syncFadersAndRig();
    markDmxDirty();
    persist();
  };

  cv.addEventListener("pointerdown", (e) => {
    orderedBeams = Array.from(sel)
      .filter((i) => state.fx[i] && state.fx[i].type === "beam")
      .sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
    if (!orderedBeams.length) return;
    e.preventDefault();
    dragPid = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pushUndo();
    stopPlayback(false);
    startX = e.clientX;
    startY = e.clientY;
    basePt = {};
    orderedBeams.forEach((bi) => {
      basePt[bi] = { pan: Number(state.fx[bi].pan || 0), tilt: Number(state.fx[bi].tilt || 0) };
    });
    const actIdx = getActiveIdx();
    const actFx = orderedBeams.includes(actIdx) ? state.fx[actIdx] : state.fx[orderedBeams[0]];
    activeSide = getFixtureMirrorSide(actFx);
    applyDrag(e.clientX, e.clientY);
  });

  cv.addEventListener("pointermove", (e) => {
    if (dragPid !== e.pointerId) return;
    e.preventDefault();
    applyDrag(e.clientX, e.clientY);
  });
  const endDrag = (e) => {
    if (dragPid !== e.pointerId) return;
    dragPid = null;
  };
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);
  cv.addEventListener("lostpointercapture", endDrag);
}

// --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
function drawFaderHsiCanvas() {
  const cv = $("#faderHsiCanvas");
  if (!cv) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(200, Math.round(cv.clientWidth || 280));
  const cssH = Math.max(90, Math.round(cv.clientHeight || 108));
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Horizontal full rainbow hue gradient
  const gHue = ctx.createLinearGradient(0, 0, cssW, 0);
  gHue.addColorStop(0.00, "#ff0000");
  gHue.addColorStop(0.17, "#ffff00");
  gHue.addColorStop(0.33, "#00ff00");
  gHue.addColorStop(0.50, "#00ffff");
  gHue.addColorStop(0.67, "#0000ff");
  gHue.addColorStop(0.83, "#ff00ff");
  gHue.addColorStop(1.00, "#ff0000");
  ctx.fillStyle = gHue;
  ctx.fillRect(0, 0, cssW, cssH);

  // Vertical desaturation gradient (top = saturated color, bottom = pure white)
  const gSat = ctx.createLinearGradient(0, 0, 0, cssH);
  gSat.addColorStop(0.0, "rgba(255,255,255,0)");
  gSat.addColorStop(0.85, "rgba(255,255,255,0.88)");
  gSat.addColorStop(1.0, "rgba(255,255,255,1)");
  ctx.fillStyle = gSat;
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.restore();
}

function applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "") {
  sel.forEach((idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const prof = getFixtureProfile(f);
    if (f.type === "beam") {
      f.col = beamNameHint
        ? mapColorNameToFixtureDmx(beamNameHint, prof, rgbToNearestBeamWheelDmx(r, g, b, prof))
        : rgbToNearestBeamWheelDmx(r, g, b, prof);
    } else {
      f.r = clamp(Math.round(r), 0, 255);
      f.g = clamp(Math.round(g), 0, 255);
      f.b = clamp(Math.round(b), 0, 255);
      if (f.type === "par" || f.type === "strobe") f.w = clamp(Math.round(w), 0, 255);
    }
  });
  syncFadersAndRig();
  markDmxDirty();
  persist();
}

function applyKelvinPreset(kelvin) {
  const k = Number(kelvin);
  const map = {
    2700: { rgbw: [255, 168, 82, 140],  beam: "Warm",  label: "2700K Warm Tungsten" },
    3200: { rgbw: [255, 202, 136, 195], beam: "Warm",  label: "3200K Warm Studio"   },
    5600: { rgbw: [255, 250, 245, 255], beam: "Putih", label: "5600K Daylight"      },
    8000: { rgbw: [200, 228, 255, 215], beam: "Putih", label: "8000K Cool Ice"      }
  };
  const hit = map[k];
  if (!hit) return;
  pushUndo();
  stopPlayback(false);
  applyRgbwToSelectedFixtures(hit.rgbw[0], hit.rgbw[1], hit.rgbw[2], hit.rgbw[3], hit.beam);
  showToast(`🎨 Suhu Putih: ${hit.label}`);
}

function setupFaderHsiEvents() {
  const cv = $("#faderHsiCanvas");
  if (!cv || cv.dataset.hsiBound === "1") return;
  cv.dataset.hsiBound = "1";
  let dragPid = null;

  const pickAt = (clientX, clientY) => {
    const rect = cv.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const hx = clamp((clientX - rect.left) / rect.width, 0, 0.999);
    const hy = clamp((clientY - rect.top) / rect.height, 0, 1);
    const sat = 1 - hy;
    const [r0, g0, b0] = hslToRgb255(hx, 1, 0.5);
    const r = Math.round(r0 + (255 - r0) * hy);
    const g = Math.round(g0 + (255 - g0) * hy);
    const b = Math.round(b0 + (255 - b0) * hy);
    const w = hy > 0.65 ? Math.round(((hy - 0.65) / 0.35) * 255) : 0;
    applyRgbwToSelectedFixtures(r, g, b, w, sat < 0.14 ? "Putih" : "");
  };

  cv.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dragPid = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pushUndo();
    stopPlayback(false);
    pickAt(e.clientX, e.clientY);
  });
  cv.addEventListener("pointermove", (e) => {
    if (dragPid !== e.pointerId) return;
    e.preventDefault();
    pickAt(e.clientX, e.clientY);
  });
  const endPick = (e) => { if (dragPid === e.pointerId) dragPid = null; };
  cv.addEventListener("pointerup", endPick);
  cv.addEventListener("pointercancel", endPick);
  cv.addEventListener("lostpointercapture", endPick);
}

// --- PRECISION NUMERIC POPOVER ---
function openFaderPrecisionPopover(target) {
  if (!target) return;
  faderPrecTarget = target;
  const modal = $("#faderPrecModal");
  if (!modal) return;
  let curVal = 0;
  let isFine = false;
  if (target.mode === "raw") {
    const fx = state.fx[getActiveIdx()];
    curVal = (fx && Array.isArray(fx.rawCh)) ? Math.round(fx.rawCh[target.chIdx] || 0) : 0;
  } else if (target.mode === "cch") {
    const fx = getPrimaryFixtureForCustomCh(target.chNum);
    curVal = (fx && Array.isArray(fx.rawCh)) ? Math.round(fx.rawCh[target.chIdx] || 0) : 0;
  } else if (target.mode === "dimbank") {
    const fx = state.fx[target.fxIdx];
    curVal = fx ? Math.round(fx.dim ?? 0) : 0;
  } else {
    const fx = getPrimaryFixtureForChannel(target.key);
    curVal = fx ? Number(fx[target.key] ?? 0) : 0;
    isFine = (target.key === "pan" || target.key === "tilt");
  }
  if ($("#faderPrecTitle")) $("#faderPrecTitle").textContent = target.label || "Presisi DMX";
  if ($("#faderPrecSub")) {
    $("#faderPrecSub").textContent = target.mode === "dimbank"
      ? `Nilai eksak untuk L${target.fxIdx + 1} (0–255)`
      : `Nilai eksak untuk ${sel.size} lampu terpilih (0–255)`;
  }
  const inp = $("#faderPrecValInp");
  if (inp) {
    inp.step = isFine ? "0.25" : "1";
    inp.value = isFine ? String(Number(Number(curVal).toFixed(2))) : String(Math.round(curVal));
  }
  modal.classList.remove("hidden");
  if (inp) setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 40);
}

function closeFaderPrecisionPopover() {
  faderPrecTarget = null;
  if ($("#faderPrecModal")) $("#faderPrecModal").classList.add("hidden");
}

function commitFaderPrecisionValue(rawVal, closeAfter = false) {
  if (!faderPrecTarget) return;
  const v = clamp(Number(rawVal) || 0, 0, 255);
  const inp = $("#faderPrecValInp");
  if (inp) {
    const isFine = faderPrecTarget.mode === "channel" && (faderPrecTarget.key === "pan" || faderPrecTarget.key === "tilt");
    inp.value = isFine ? String(Number(v.toFixed(2))) : String(Math.round(v));
  }
  pushUndo();
  if (faderPrecTarget.mode === "raw") {
    const needLen = Math.max(32, (faderPrecTarget.chIdx || 0) + 1);
    sel.forEach((si) => {
      const f = state.fx[si];
      if (!f) return;
      if (!Array.isArray(f.rawCh)) f.rawCh = new Array(needLen).fill(0);
      while (f.rawCh.length < needLen) f.rawCh.push(0);
      f.rawCh[faderPrecTarget.chIdx] = Math.round(v);
    });
    syncFadersAndRig(); markDmxDirty(); persist();
  } else if (faderPrecTarget.mode === "cch") {
    const chKey = String(faderPrecTarget.chNum);
    const cIdx = faderPrecTarget.chIdx;
    const rv = Math.round(v);
    sel.forEach((si) => {
      const f = state.fx[si];
      if (!f) return;
      const p = getFixtureProfile(f);
      if (!p || !p.customCh || !p.customCh[chKey]) return;
      if (!Array.isArray(f.rawCh)) f.rawCh = new Array(32).fill(0);
      while (f.rawCh.length < 32) f.rawCh.push(0);
      f.rawCh[cIdx] = rv;
    });
    syncFadersAndRig(); markDmxDirty(); persist();
  } else if (faderPrecTarget.mode === "dimbank") {
    const f = state.fx[faderPrecTarget.fxIdx];
    if (f) {
      f.dim = Math.round(v);
      triggerBeamFxRefresh([faderPrecTarget.fxIdx], 175);
      syncFadersAndRig();
      markDmxDirty();
      persist();
    }
  } else {
    applyFaderChannelValue(faderPrecTarget.key, v, true);
  }
  if (closeAfter) closeFaderPrecisionPopover();
}

// --- COPY ATTRIBUTES BETWEEN FIXTURES ---
function openCopyAttrModal() {
  if (!state.fx.length) return;
  const modal = $("#copyAttrModal");
  const selEl = $("#copyAttrSrcSel");
  if (!modal || !selEl) return;

  selEl.innerHTML = "";
  state.fx.forEach((f, i) => {
    selEl.add(new Option(`L${i + 1} · ${getProfileShortName(getFixtureProfile(f))} (Ch ${f.addr})`, String(i)));
  });
  const act = getActiveIdx();
  const nonSel = state.fx.findIndex((_, i) => !sel.has(i));
  selEl.value = String(nonSel >= 0 ? nonSel : act);

  if ($("#copyAttrTargetTxt")) {
    const tList = Array.from(sel).sort((a, b) => a - b).map((i) => `L${i + 1}`).join(", ");
    $("#copyAttrTargetTxt").textContent = `Target (${sel.size} terpilih): ${tList}`;
  }
  modal.classList.remove("hidden");
}

function closeCopyAttrModal() {
  if ($("#copyAttrModal")) $("#copyAttrModal").classList.add("hidden");
}

function executeCopyAttributes() {
  const srcIdx = Number(($("#copyAttrSrcSel") && $("#copyAttrSrcSel").value) || 0);
  const src = state.fx[srcIdx];
  if (!src) return;
  const srcProf = getFixtureProfile(src);

  const doPos   = !!($("#chkCopyPos") && $("#chkCopyPos").checked);
  const doMir   = !!($("#chkCopyMirror") && $("#chkCopyMirror").checked);
  const doCol   = !!($("#chkCopyCol") && $("#chkCopyCol").checked);
  const doDim   = !!($("#chkCopyDim") && $("#chkCopyDim").checked);
  const doBeam  = !!($("#chkCopyBeam") && $("#chkCopyBeam").checked);
  const doOther = !!($("#chkCopyOther") && $("#chkCopyOther").checked);

  if (!doPos && !doCol && !doDim && !doBeam && !doOther) {
    showToast("Centang minimal 1 kategori atribut untuk disalin.", "warn");
    return;
  }

  const dstIndices = Array.from(sel).filter((dstIdx) => dstIdx !== srcIdx && state.fx[dstIdx]);
  if (!dstIndices.length) {
    closeCopyAttrModal();
    showToast("Pilih lampu tujuan selain lampu sumber dulu.", "warn");
    return;
  }

  let copied = 0;
  pushUndo();
  stopPlayback(false);

  dstIndices.forEach((dstIdx) => {
    const dst = state.fx[dstIdx];
    const dstProf = getFixtureProfile(dst);

    if (srcProf && srcProf.isRawDirect && dstProf && dstProf.isRawDirect) {
      dst.rawCh = Array.isArray(src.rawCh)
        ? src.rawCh.slice(0, 32)
        : new Array(clamp(Math.round(dstProf.footprint || 16), 1, 32)).fill(0);
    }

    if (doDim) dst.dim = src.dim;
    if (doPos && src.type === "beam" && dst.type === "beam") {
      dst.pan = doMir ? Number((255 - src.pan).toFixed(2)) : src.pan;
      dst.tilt = src.tilt;
      dst.ptSpeed = src.ptSpeed || 0;
    }
    if (doCol) {
      if (src.type === "beam" && dst.type === "beam") {
        dst.col = mapColorDmxBetweenProfiles(src.col, srcProf, dstProf);
      } else if (src.type === "beam" && dst.type !== "beam") {
        const sl = resolveBeamWheelSlot(src.col, srcProf);
        dst.r = sl.rgb[0]; dst.g = sl.rgb[1]; dst.b = sl.rgb[2];
        dst.w = sl.name === "Putih" ? 255 : (sl.name === "Warm" ? 180 : 0);
      } else if (src.type !== "beam" && dst.type === "beam") {
        dst.col = rgbToNearestBeamWheelDmx(src.r, src.g, src.b, dstProf);
      } else {
        dst.r = src.r; dst.g = src.g; dst.b = src.b; dst.w = src.w;
      }
    }
    if (doBeam && src.type === "beam" && dst.type === "beam") {
      dst.gobo = src.gobo || 0;
      dst.prism = src.prism || 0;
      dst.prot = src.prot || 0;
      dst.prism2 = src.prism2 || 0;
      dst.fx = src.fx || 0;
      dst.zoom = src.zoom || 0;
      dst.focus = src.focus ?? 128;
    }
    if (doOther) {
      dst.strobe = src.strobe || 0;
      if (src.type === "beam" && dst.type === "beam") {
        dst.ringDim = src.ringDim || 0;
        dst.ringCol = src.ringCol || 0;
        dst.ringFx = src.ringFx || 0;
      } else if (src.type !== "beam" && dst.type !== "beam") {
        dst.macro = src.macro || 0;
        dst.speed = src.speed || 0;
        dst.aux1 = src.aux1 || 0;
      }
      if (srcProf && srcProf.customCh && dstProf && dstProf.customCh) {
        const srcKeys = Object.keys(srcProf.customCh);
        if (srcKeys.length > 0) {
          if (!Array.isArray(dst.rawCh)) dst.rawCh = new Array(32).fill(0);
          while (dst.rawCh.length < 32) dst.rawCh.push(0);
          srcKeys.forEach((chKey) => {
            if (!dstProf.customCh[chKey]) return;
            const ch = Number(chKey);
            if (!Number.isInteger(ch) || ch < 1 || ch > 32) return;
            dst.rawCh[ch - 1] = Array.isArray(src.rawCh) ? Math.round(safeNum(src.rawCh[ch - 1], 0, 255, 0)) : 0;
          });
        }
      }
    }
    copied++;
  });

  closeCopyAttrModal();
  if (copied === 0) {
    showToast("Pilih lampu tujuan selain lampu sumber dulu.", "warn");
    return;
  }
  syncFadersAndRig();
  markDmxDirty();
  persist();
  showToast(`📋 Atribut L${srcIdx + 1} disalin ke ${copied} lampu terpilih! (Bisa di-Undo)`, "ok");
}


/* ============================================================================
   TAB RIG PRO FINAL BUILD UI (v8.0.0 — Flip 3-in-1 · Visual 2D Limiter · Modals)
   ============================================================================ */
function syncRigProUI() {
  $$(".rig-edit-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.retab === rigEditTab)));
  if ($("#rigPaneInfo")) $("#rigPaneInfo").classList.toggle("hidden", rigEditTab !== "info");
  if ($("#rigPanePos"))  $("#rigPanePos").classList.toggle("hidden", rigEditTab !== "pos");
  if ($("#rigPaneCal"))  $("#rigPaneCal").classList.toggle("hidden", rigEditTab !== "cal");
  $$(".rig-edit-ctrl").forEach((el) => el.classList.toggle("hidden", !!liveLocked));
  if (activeTab === "rig") {
    renderRigTemplatesUI();
    drawPtLimiterCanvas();
  }
}

function renderRigTemplatesUI() {
  const host = $("#rigTplList");
  const sum = $("#rigTplSummary");
  const list = Array.isArray(state.rigTemplates) ? state.rigTemplates : [];
  if (sum) sum.textContent = `💾 Template Rig Pribadi (${list.length} tersimpan · Folder Zaskia3D/Rig/)`;
  if (!host) return;
  host.innerHTML = "";
  if (!list.length) {
    host.innerHTML = '<div class="text-[10.5px] t-mute italic">Belum ada Template Rig Pribadi. Susun lampumu lalu tekan "💾 Simpan Rig Ini".</div>';
    return;
  }
  list.forEach((tpl) => {
    const row = document.createElement("div");
    row.className = "rig-tpl-row";
    const info = document.createElement("div");
    info.className = "min-w-0 flex-1";
    info.innerHTML = `<div class="text-[11px] font-bold t-ink truncate">${tpl.name}</div><div class="text-[9.5px] font-mono t-mute">${tpl.fx.length} Unit · ${tpl.maxCh || 256} Ch${tpl.savedAt ? " · " + tpl.savedAt : ""}</div>`;
    const acts = document.createElement("div");
    acts.className = "flex items-center gap-1 shrink-0";
    const bLoad = document.createElement("button");
    bLoad.type = "button";
    bLoad.className = "btn btn-xs btn-cyan font-bold no-pin";
    bLoad.textContent = "Muat";
    bLoad.disabled = !!liveLocked;
    bLoad.onclick = () => loadRigTemplateById(tpl.id);
    const bDel = document.createElement("button");
    bDel.type = "button";
    bDel.className = "btn btn-xs btn-danger no-pin";
    bDel.textContent = "✕";
    bDel.disabled = !!liveLocked;
    bDel.onclick = () => deleteRigTemplateById(tpl.id);
    acts.append(bLoad, bDel);
    row.append(info, acts);
    host.appendChild(row);
  });
}

function drawPtLimiterCanvas() {
  const cv = $("#ptLimitCanvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const W = cv.width, H = cv.height;
  const lim = state.ptLimit || { enabled: false, panMin: 20, panMax: 235, tiltMin: 25, tiltMax: 220 };

  if ($("#ptLimitSummary")) {
    $("#ptLimitSummary").textContent = `${lim.enabled ? "AKTIF · " : "OFF · "}Pan ${lim.panMin}–${lim.panMax} · Tilt ${lim.tiltMin}–${lim.tiltMax}`;
  }

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0e0b16";
  ctx.fillRect(0, 0, W, H);

  // Grid & crosshairs (127.5 center)
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
  ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
  ctx.stroke();

  const x0 = (lim.panMin / 255) * W;
  const x1 = (lim.panMax / 255) * W;
  const y0 = (lim.tiltMin / 255) * H;
  const y1 = (lim.tiltMax / 255) * H;

  // Shaded blocked danger zone outside limits
  ctx.fillStyle = lim.enabled ? "rgba(239,68,68,0.22)" : "rgba(148,163,184,0.10)";
  ctx.fillRect(0, 0, W, y0);
  ctx.fillRect(0, y1, W, H - y1);
  ctx.fillRect(0, y0, x0, y1 - y0);
  ctx.fillRect(x1, y0, W - x1, y1 - y0);

  // Safe zone rectangle
  ctx.fillStyle = lim.enabled ? "rgba(52,211,153,0.16)" : "rgba(56,189,248,0.12)";
  ctx.fillRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
  ctx.strokeStyle = lim.enabled ? "#34d399" : "#38bdf8";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));

  // Plot all Beam current Pan/Tilt dots (active Beam highlighted in amber)
  const actIdx = getActiveIdx();
  state.fx.forEach((f, i) => {
    if (f.type !== "beam") return;
    const bx = (clamp(f.pan, 0, 255) / 255) * W;
    const by = (clamp(f.tilt, 0, 255) / 255) * H;
    ctx.beginPath();
    ctx.arc(bx, by, i === actIdx ? 5 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = i === actIdx ? "#ffb347" : "#38bdf8";
    ctx.fill();
    if (i === actIdx) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  });

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "9px JetBrains Mono, monospace";
  ctx.fillText("PAN 0→255", 5, H - 4);
  ctx.fillText("TILT", 5, 11);
}

function populateRigAddProfiles() {
  const tSel = $("#rigAddType");
  const pSel = $("#rigAddProf");
  const info = $("#rigAddCapInfo");
  if (!tSel || !pSel) return;
  const t = TYPE_META[tSel.value] ? tSel.value : "beam";
  const profs = (state.profileBank || []).filter((p) => p.type === t);
  const prevProfId = pSel.value;
  pSel.innerHTML = "";
  profs.forEach((p) => pSel.add(new Option(`${p.name} (${p.footprint}CH · blok ${getBlockSizeForFootprint(p.footprint)})`, p.id)));
  if (prevProfId && profs.some((p) => p.id === prevProfId)) pSel.value = prevProfId;
  const cap = getRigCapacitySummary();
  const selProf = getProfileById(pSel.value, t);
  const blk = getBlockSizeForFootprint(selProf ? selProf.footprint : 16);
  const canAdd = Math.max(0, Math.min(16, MAX_FIXTURES - state.fx.length, Math.floor(cap.remCh / blk)));
  if (info) info.textContent = `Terpakai ${cap.usedCh}/${cap.maxCh} Ch · Bisa tambah hingga ${canAdd} unit (${blk}Ch/blok)`;
}

function openRigAddModal() {
  if (guardLiveLocked("Tambah Lampu")) return;
  const m = $("#rigAddModal");
  if (!m) return;
  populateRigAddProfiles();
  if ($("#rigAddQty")) $("#rigAddQty").value = "1";
  m.classList.remove("hidden");
}

function openRigSwapModal() {
  if (guardLiveLocked("Tukar Unit Lampu")) return;
  if (state.fx.length < 2) { showToast("Minimal harus ada 2 lampu untuk ditukar.", "warn"); return; }
  const m = $("#rigSwapModal"), sA = $("#rigSwapA"), sB = $("#rigSwapB");
  if (!m || !sA || !sB) return;
  sA.innerHTML = ""; sB.innerHTML = "";
  state.fx.forEach((f, i) => {
    const optTxt = `${getFixtureDisplayName(f, i)} (${formatDmxChShort(f.addr)})`;
    sA.add(new Option(optTxt, String(i)));
    sB.add(new Option(optTxt, String(i)));
  });
  const act = getActiveIdx();
  sA.value = String(act);
  sB.value = String((act + 1) % state.fx.length);
  m.classList.remove("hidden");
}

function openRigBatchModal(defaultCalOnly = false) {
  if (guardLiveLocked("Batch Edit Rig")) return;
  if (state.fx.length < 2) { showToast("Minimal 2 lampu untuk menyamakan setelan.", "warn"); return; }
  const m = $("#rigBatchModal");
  if (!m) return;
  const act = getActiveIdx();
  if ($("#rigBatchSrcInfo")) $("#rigBatchSrcInfo").textContent = `Sumber: ${getFixtureDisplayName(state.fx[act], act)} (${TYPE_META[state.fx[act].type].label})`;
  if ($("#chkBatchProf"))  $("#chkBatchProf").checked = !defaultCalOnly;
  if ($("#chkBatchYZ"))    $("#chkBatchYZ").checked = !defaultCalOnly;
  if ($("#chkBatchAngle")) $("#chkBatchAngle").checked = !defaultCalOnly;
  if ($("#chkBatchCal"))   $("#chkBatchCal").checked = true;
  m.classList.remove("hidden");
}
