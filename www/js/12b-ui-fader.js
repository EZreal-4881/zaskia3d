"use strict";
/* ============================================================================
   Zaskia3D — 12b-ui-fader.js: Context Faders, Track Widgets, Color Swatches & Fader/Rig Sync
   ============================================================================ */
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
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Warna Swatch")) return;
      pushUndo();
      if (!(typeof faderBlind !== "undefined" && faderBlind)) stopPlayback(false, false);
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

function isFanSupportedKey(key) {
  return key === "pan" || key === "tilt" || key === "dim" || key === "zoom";
}

function getChannelTargetsSorted(key) {
  const base = Array.from(sel)
    .filter((idx) => {
      const f = state.fx[idx];
      if (!f) return false;
      if (!key) return true;
      if ((key === "pan" || key === "tilt") && f.type !== "beam") return false;
      if (key === "dim" || key === "pan" || key === "tilt") return true;
      const p = getFixtureProfile(f);
      return !!(p && p.offs && p.offs[key] > 0);
    })
    .sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
  if (typeof hasActiveLayoutOrder === "function" && hasActiveLayoutOrder(false) && typeof orderFixtureIndicesByLayout === "function") {
    return orderFixtureIndicesByLayout(base, false);
  }
  return base;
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
  if (typeof liveLocked !== "undefined" && liveLocked) return;
  const val = clamp(Number(rawVal) || 0, 0, 255);
  const refFx = getPrimaryFixtureForChannel(key);
  const refProf = refFx ? getFixtureProfile(refFx) : null;
  const refSide = getFixtureMirrorSide(refFx);

  const ordered = (!forceAbsolute && faderDragSnap && faderDragSnap.key === key)
    ? faderDragSnap.ordered
    : getChannelTargetsSorted(key);
  const useFan = !forceAbsolute && faderFanMode !== "off" && isFanSupportedKey(key) && ordered.length > 1;
  const useRel = !forceAbsolute && !useFan && faderRelMode && ordered.length > 1;

  if (useFan || useRel) {
    const snap = (faderDragSnap && faderDragSnap.key === key)
      ? faderDragSnap
      : captureFaderDragBaseline(key, refFx ? Number(refFx[key] ?? 0) : val);
    snap.lastSliderVal = val;
    const delta = val - snap.startSliderVal;
    const n = snap.ordered.length;
    const fanParts = (typeof faderFanParts === "number") ? faderFanParts : 1;

    snap.ordered.forEach((idx, rank) => {
      const f = state.fx[idx];
      if (!f) return;
      const base = snap.baseVals[idx] ?? Number(f[key] ?? 0);
      if (useFan) {
        const fac = computeFanAlignFactor(faderFanMode, rank, n, fanParts);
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
  if (typeof faderBlind !== "undefined" && faderBlind) {
    if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
    if (typeof syncBlindBarUI === "function") syncBlindBarUI();
  } else {
    persist();
  }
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
        bindVerticalFaderTrack(track, false, () => {
          if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader Raw Ch ${c}`)) return;
          pushUndo();
        }, (v) => {
          if (typeof liveLocked !== "undefined" && liveLocked) return;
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
        bindHorizontalFaderTrack(track, 255, false, () => {
          if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader Raw Ch ${c}`)) return;
          pushUndo();
        }, (v) => {
          if (typeof liveLocked !== "undefined" && liveLocked) return;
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
        () => {
          if (typeof guardLiveLocked === "function" && guardLiveLocked(`Dimmer L${fi + 1}`)) return;
          pushUndo();
        },
        (v) => {
          if (typeof liveLocked !== "undefined" && liveLocked) return;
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
      if (typeof liveLocked !== "undefined" && liveLocked) return;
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
            if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader ${label}`)) return;
            pushUndo();
            const fCur = getPrimaryFixtureForChannel(key);
            const useFanKey = faderFanMode !== "off" && isFanSupportedKey(key);
            captureFaderDragBaseline(key, (faderRelMode || useFanKey) ? vStart : (fCur ? Number(fCur[key] ?? 0) : vStart));
          },
          (v) => applyFaderChannelValue(key, v, false),
          () => { faderDragSnap = null; syncFadersAndRig(); }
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
          () => {
            if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader ${entry.name}`)) return;
            pushUndo();
          },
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
            if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader ${label}`)) return;
            pushUndo();
            const fCur = getPrimaryFixtureForChannel(key);
            const useFanKey = faderFanMode !== "off" && isFanSupportedKey(key);
            captureFaderDragBaseline(key, (faderRelMode || useFanKey) ? vStart : (fCur ? Number(fCur[key] ?? 0) : vStart));
          },
          (v) => applyFaderChannelValue(key, v, false),
          () => { faderDragSnap = null; syncFadersAndRig(); }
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
          () => {
            if (typeof guardLiveLocked === "function" && guardLiveLocked(`Fader ${entry.name}`)) return;
            pushUndo();
          },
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
          if (typeof guardLiveLocked === "function" && guardLiveLocked(`Kontrol Cepat ${title}`)) return;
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
      rfHint.textContent = "v16.0.0 · Stabilitas & Fix Bug Lintas Modul v13–v15";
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
        const isDragTrackOverride = !!(
          faderDragSnap &&
          faderDragSnap.key === k &&
          faderDragSnap.lastSliderVal !== undefined &&
          (faderRelMode || (faderFanMode !== "off" && isFanSupportedKey(k)))
        );
        const trackVal = isDragTrackOverride ? faderDragSnap.lastSliderVal : rawVal;
        if (ctrl.tagName === "INPUT") ctrl.value = String(trackVal);
        else if (ctrl.classList.contains("hfader-track")) setHorizontalTrackVisual(ctrl, trackVal, 255);
        else setVerticalTrackVisual(ctrl, trackVal);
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

    // Fixture Limits (Global / Per-Fixture / Per-Group + Dimmer Floor/Ceiling)
    if (typeof syncPtLimitControlsUI === "function") {
      syncPtLimitControlsUI();
    } else if ($("#chkPtLimit")) {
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
        const fxT = getFxTimeSec(activeNowSec);
        const effOut = testRaw.active
          ? applyPanTiltLimiter(f, f.pan, f.tilt, idx)
          : ((typeof faderBlind !== "undefined" && faderBlind && typeof resolveStagePreviewFixtureOutput === "function")
              ? resolveStagePreviewFixtureOutput(idx, f, fxT)
              : (typeof computeEffectiveFixtureOutput === "function"
                  ? computeEffectiveFixtureOutput(idx, f, fxT)
                  : applyPanTiltLimiter(f, f.pan, f.tilt, idx)));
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
  if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
  if (typeof faderBlind !== "undefined" && faderBlind && typeof syncBlindBarUI === "function") syncBlindBarUI();
}
