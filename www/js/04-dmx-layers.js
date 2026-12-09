"use strict";
/* ============================================================================
   Zaskia3D — 04-dmx-layers.js: DMX Channel Mapping, Conflict Detector, Table & 6-Layer Non-Destructive Stack
   ============================================================================ */

/* ============================================================================
   7. PER-TYPE DMX ENGINE (CALIBRATED SHUTTER + FULL 16CH + CONFLICT DETECTOR)
   ============================================================================ */
function mapBeamDimmerDmx(rawDim) {
  const v = clamp(Math.round(rawDim ?? 0), 0, 255);
  if (state.profiles.beam && state.profiles.beam.lockDim255 !== false) {
    return v >= 15 ? 255 : 0;
  }
  return v;
}

function getFixtureChannels(f, fxIdx, srcState, shutterOverrideMode = null) {
  const prof = state.profiles[f.type] || state.profiles.beam;
  const offs = prof.offs;
  const st = srcState || f;
  const rows = [];

  const dmxShutter = mapShutterDmx(f.type, st.strobe ?? 0, shutterOverrideMode);

  if (f.type === "beam") {
    const lim = applyPanTiltLimiter(f, st.pan ?? f.pan, st.tilt ?? f.tilt);
    const pt = computePhysicalDmxPanTilt(f, lim.pan, lim.tilt);
    const mapVals = {
      pan: pt.panCoarse,
      panFine: pt.panFine,
      tilt: pt.tiltCoarse,
      tiltFine: pt.tiltFine,
      col: Math.round(st.col ?? f.col),
      dim: mapBeamDimmerDmx(st.dim ?? f.dim),
      strobe: dmxShutter,
      gobo: Math.round(st.gobo ?? 0),
      prism: Math.round(st.prism ?? 0),
      prot: Math.round(st.prot ?? 0),
      fx: Math.round(st.fx ?? 0),
      zoom: Math.round(st.zoom ?? 0),
      focus: Math.round(st.focus ?? 128),
      ptSpeed: Math.round(st.ptSpeed ?? 0),
      reset: Math.round(st.reset ?? 0),
      lamp: Math.round(st.lamp ?? 0)
    };
    Object.keys(offs).forEach((k) => {
      const offVal = offs[k];
      if (!offVal || offVal <= 0) return;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k,
        ch: f.addr + offVal - 1,
        fn: CHANNEL_LABELS[k] || k,
        v: clamp(mapVals[k] ?? 0, 0, 255)
      });
    });
  } else if (f.type === "par") {
    const mapVals = {
      dim: Math.round(st.dim ?? f.dim),
      r: Math.round(st.r ?? f.r),
      g: Math.round(st.g ?? f.g),
      b: Math.round(st.b ?? f.b),
      w: Math.round(st.w ?? f.w),
      strobe: dmxShutter,
      macro: Math.round(st.macro ?? 0),
      speed: Math.round(st.speed ?? 0)
    };
    Object.keys(offs).forEach((k) => {
      const offVal = offs[k];
      if (!offVal || offVal <= 0) return;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k,
        ch: f.addr + offVal - 1,
        fn: CHANNEL_LABELS[k] || k,
        v: clamp(mapVals[k] ?? 0, 0, 255)
      });
    });
  } else {
    const mapVals = {
      dim: Math.round(st.dim ?? f.dim),
      strobe: dmxShutter,
      r: Math.round(st.r ?? f.r),
      g: Math.round(st.g ?? f.g),
      b: Math.round(st.b ?? f.b),
      w: Math.round(st.w ?? 0),
      macro: Math.round(st.macro ?? 0),
      speed: Math.round(st.speed ?? 0),
      aux1: Math.round(st.aux1 ?? 0)
    };
    Object.keys(offs).forEach((k) => {
      const offVal = offs[k];
      if (!offVal || offVal <= 0) return;
      rows.push({
        l: fxIdx + 1,
        type: f.type,
        k,
        ch: f.addr + offVal - 1,
        fn: CHANNEL_LABELS[k] || k,
        v: clamp(mapVals[k] ?? 0, 0, 255)
      });
    });
  }

  return rows.sort((a, b) => a.ch - b.ch);
}

function getFixtureFootprint(type) {
  const prof = state.profiles[type] || state.profiles.beam;
  const maxOff = Math.max(1, ...Object.values(prof.offs).map((v) => Number(v) || 0));
  return Math.max(prof.footprint || 1, maxOff);
}

function analyzeDmxChannels(srcArr) {
  const entries = [];
  const chCount = new Map();
  let overflowCount = 0;
  let conflictCount = 0;

  state.fx.forEach((f, i) => {
    const st = srcArr ? srcArr[i] : f;
    if (!st) return;
    const rows = getFixtureChannels(f, i, st);
    rows.forEach((r) => {
      entries.push(r);
      chCount.set(r.ch, (chCount.get(r.ch) || 0) + 1);
    });
  });

  entries.forEach((r) => {
    r.conflict = chCount.get(r.ch) > 1;
    r.overflow = r.ch > state.maxCh || r.ch < 1;
    if (r.conflict) conflictCount++;
    if (r.overflow) overflowCount++;
  });

  return { entries, conflictCount, overflowCount };
}

function autoPatchDmx(mode = "block16") {
  if (guardLiveLocked("Auto-Patch DMX")) return;
  let cursor = 1;
  state.fx.forEach((f, idx) => {
    if (mode === "block16") {
      f.addr = clamp(1 + idx * 16, 1, state.maxCh);
    } else {
      const fp = getFixtureFootprint(f.type);
      f.addr = clamp(cursor, 1, state.maxCh);
      cursor = f.addr + fp;
    }
  });
  syncFadersAndRig();
  renderTestRawUI();
  renderDMX(true);
  persist(true);
  showToast(
    mode === "block16"
      ? "Auto-Patch Blok 16 Ch selesai (Ch 1, 17, 33, 49...)."
      : "Auto-Patch Rapat selesai sesuai footprint masing-masing lampu.",
    "ok"
  );
}

function markDmxDirty() {
  lastDmxSignature = "";
  if (activeTab === "dmx") renderDMX(true);
}

function renderDMX(force = false) {
  const srcSelect = $("#dmxSource");
  const val = srcSelect ? srcSelect.value : "live";
  let cueObj = null;
  if (val.startsWith("cb:")) {
    const fBtn = findCueButtonAnywhere(val.slice(3));
    if (fBtn && fBtn.btn.steps && fBtn.btn.steps[0]) {
      cueObj = { name: fBtn.btn.name, state: fBtn.btn.steps[0].state };
    }
  } else if (val !== "live" && state.cues[Number(val)]) {
    cueObj = state.cues[Number(val)];
  }
  const stArr = cueObj ? cueObj.state : state.fx;

  let sig = `${val}|${state.maxCh}|${state.fx.length}|`;
  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const s = stArr[i];
    if (!s) continue;
    sig += `${f.addr}:${f.type}:${Math.round(s.dim)},${(s.pan||0).toFixed(1)},${(s.tilt||0).toFixed(1)},${Math.round(s.col||0)},${Math.round(s.strobe||0)},${Math.round(s.gobo||0)},${Math.round(s.prism||0)}|`;
  }
  if (!force && sig === lastDmxSignature) return;
  lastDmxSignature = sig;

  const { entries, conflictCount, overflowCount } = analyzeDmxChannels(stArr);

  const alertEl = $("#dmxAlert");
  if (alertEl) {
    if (conflictCount > 0 || overflowCount > 0) {
      const parts = [];
      if (conflictCount > 0) parts.push(`${conflictCount} channel bentrok`);
      if (overflowCount > 0) parts.push(`${overflowCount} channel melebihi ${state.maxCh} Ch`);
      alertEl.textContent = "⚠️ Peringatan DMX: " + parts.join(" & ") + ". Gunakan Auto-Patch di atas.";
      alertEl.style.background = "var(--bad-bg)";
      alertEl.style.color = "var(--bad)";
      alertEl.classList.remove("hidden");
    } else {
      alertEl.textContent = `✓ Semua channel DMX rapi (${entries.length} channel aktif dalam batas ${state.maxCh} Ch).`;
      alertEl.style.background = "var(--ok-bg)";
      alertEl.style.color = "var(--ok)";
      alertEl.classList.remove("hidden");
    }
  }

  const wrap = $("#dmxTableWrap");
  if (!wrap) return;
  const table = document.createElement("table");
  table.className = "dmx-table";

  const thead = document.createElement("thead");
  const trH = document.createElement("tr");
  ["Lampu", "Ch", "Fungsi", "Nilai", "Status"].forEach((txt) => {
    const th = document.createElement("th");
    th.textContent = txt;
    trH.appendChild(th);
  });
  thead.appendChild(trH);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  let txt = `Zaskia3D by Ipnu — ${cueObj ? cueObj.name : "Sekarang (Live)"}\n`;

  entries.forEach((r) => {
    const tr = document.createElement("tr");
    if (r.conflict || r.overflow) tr.className = "row-bad";

    const tdL = document.createElement("td");
    tdL.textContent = `L${r.l} (${TYPE_META[r.type].short})`;
    const tdC = document.createElement("td");
    tdC.textContent = String(r.ch);
    const tdF = document.createElement("td");
    tdF.textContent = r.fn;
    const tdV = document.createElement("td");
    tdV.textContent = String(r.v);
    const tdS = document.createElement("td");
    tdS.textContent = r.overflow ? `>${state.maxCh}` : r.conflict ? "Bentrok" : "OK";

    tr.append(tdL, tdC, tdF, tdV, tdS);
    tbody.appendChild(tr);
    txt += `Lampu ${r.l} (${TYPE_META[r.type].label}) ch${r.ch} ${r.fn} = ${r.v}\n`;
  });

  table.appendChild(tbody);
  wrap.innerHTML = "";
  wrap.appendChild(table);
  dmxTxtCache = txt;
  updateHeaderMeta();
}


/* ============================================================================
   7B. UNIFIED NON-DESTRUCTIVE LIVE LAYER STACK (FADER -> CUE -> COLOR -> LOOK -> FLASH)
   ============================================================================ */

function evalLookOverrideForBeam(fxIdx, f, lookKey, fxTime) {
  const beams = getBeamIndicesSorted();
  const r = beams.indexOf(fxIdx);
  if (r < 0) return null;
  const halfW = state.stage.width / 2;
  const halfD = state.stage.depth / 2;
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
  const findCol = (nm, fb) => (wheel.find((w) => w.name.toLowerCase() === nm) || { dmx: fb }).dmx;
  const norm = beams.length > 1 ? (r / (beams.length - 1)) * 2 - 1 : 0;
  const calcAim = (tx, ty, tz) => {
    const tmp = Object.assign({}, f);
    aimFixtureAtPoint(tmp, tx, ty, tz);
    return { pan: tmp.pan, tilt: tmp.tilt };
  };

  if (lookKey === "park") {
    return { pan: 127.5, tilt: 127.5, dim: 0, col: 0, strobe: 0, gobo: 0, prism: 0, prot: 0, zoom: 0, fx: 0, dimMul: 1 };
  }
  if (lookKey === "mc") {
    const pt = calcAim(0, state.aimY, halfD * 0.15);
    return { ...pt, dim: 235, col: findCol("putih", 0), strobe: 0, gobo: 0, prism: 0, prot: 0, zoom: 60, fx: 0, dimMul: 1 };
  }
  if (lookKey === "foto") {
    const pt = calcAim(norm * halfW * 0.45, state.aimY, halfD * 0.2);
    return { ...pt, dim: 255, col: findCol("warm", 85), strobe: 0, gobo: 0, prism: 0, prot: 0, zoom: 90, fx: 0, dimMul: 1 };
  }
  if (lookKey === "slow") {
    const pt = calcAim(norm * halfW * 0.65, state.aimY, halfD * 0.35);
    const ev = evalCustomPatternForFixture(fxIdx, r, beams.length, fxTime, { type: "tiltwave", size: 28, period: 6.5, beats: 8, spread: 35, rev: false, mirror: true });
    return {
      pan: clamp(pt.pan + ev.panOff, 0, 255), tilt: clamp(pt.tilt + ev.tiltOff, 0, 255),
      dim: 200, col: r % 2 === 0 ? findCol("biru", 75) : findCol("cyan", 35),
      strobe: 0, gobo: 85, prism: 45, prot: 25, zoom: 0, fx: 0, dimMul: ev.dimMul
    };
  }
  if (lookKey === "mid") {
    const pt = calcAim(norm * halfW * 0.85, state.aimY, halfD * 0.35);
    const ev = evalCustomPatternForFixture(fxIdx, r, beams.length, fxTime, { type: "ballyhoo", size: 44, period: 4.0, beats: 4, spread: 30, rev: false, mirror: true });
    return {
      pan: clamp(pt.pan + ev.panOff, 0, 255), tilt: clamp(pt.tilt + ev.tiltOff, 0, 255),
      dim: 240, col: (r === 0 || r === beams.length - 1) ? findCol("putih", 0) : findCol("kuning", 55),
      strobe: 0, gobo: 40, prism: 125, prot: 65, zoom: 0, fx: 0, dimMul: ev.dimMul
    };
  }
  if (lookKey === "hype") {
    const pt = calcAim(f.x * 0.45, Math.max(1.2, state.aimY), halfD + 1.2);
    const ev = evalCustomPatternForFixture(fxIdx, r, beams.length, fxTime, { type: "flyout", size: 56, period: 2.0, beats: 2, spread: 25, rev: false, mirror: true });
    const ch = evalCustomChaseForFixture(fxIdx, fxTime, { target: "beam", dimMode: "wings_out", colMode: "none", period: 1.4, beats: 2 });
    return {
      pan: clamp(pt.pan + ev.panOff, 0, 255), tilt: clamp(pt.tilt + ev.tiltOff, 0, 255),
      dim: 255, col: r % 2 === 0 ? findCol("putih", 0) : findCol("merah", 15),
      strobe: 0, gobo: 130, prism: 210, prot: 140, zoom: 0, fx: 0, dimMul: ev.dimMul * (ch ? ch.dimMul : 1)
    };
  }
  return null;
}

/**
 * Resolves the final non-destructive live output for fixture i (shared by 3D & DMX).
 * NEVER mutates state.fx sliders!
 */
function computeEffectiveFixtureOutput(i, f, fxTime) {
  const masterFactor = blackout ? 0 : (masterDim / 100);
  const wheelWhiteDmx = (state.profiles.beam.wheel && state.profiles.beam.wheel[0]) ? state.profiles.beam.wheel[0].dmx : 0;

  // LAYER 1: Base Fader state
  let out = {
    dim: f.dim, pan: f.pan, tilt: f.tilt, col: f.col,
    r: f.r ?? 255, g: f.g ?? 255, b: f.b ?? 255, w: f.w ?? 0,
    strobe: f.strobe || 0, gobo: f.gobo || 0, prism: f.prism || 0, prot: f.prot || 0,
    fx: f.fx || 0, zoom: f.zoom || 0, focus: f.focus ?? 128,
    ptSpeed: f.ptSpeed || 0, reset: f.reset || 0, lamp: f.lamp || 0,
    macro: f.macro || 0, speed: f.speed || 0, aux1: f.aux1 || 0
  };
  let dimMul = 1;

  // Base Pattern FX + Base Chase (applied when no Look Override and no Cue Dynamic FX replacing it)
  const cueBtnObj = (cueRunner && cueRunner.curBtn) ? cueRunner.curBtn : null;
  const cueReplacesFx = !!(cueBtnObj && cueBtnObj.mask && cueBtnObj.mask.fx && cueBtnObj.dynamicFx);

  // LAYER 1.5: AI Auto-Director (100% Offline, Non-Destruktif, Hormati 4 Izin Co-Pilot!)
  const aiHasMotion = aiDir.active && state.aiDirector.auth.motion;
  const aiHasDim = aiDir.active && state.aiDirector.auth.dim;

  if (!liveOverride.look && !cueReplacesFx && !aiHasMotion) {
    if (f.type === "beam" && patTargets && patTargets.length) {
      const rank = patTargets.indexOf(i);
      if (rank >= 0) {
        const ev = evalBeamFxForFixture(i, rank, patTargets.length, fxTime);
        out.pan = clamp(out.pan + ev.panOff, 0, 255);
        out.tilt = clamp(out.tilt + ev.tiltOff, 0, 255);
        dimMul *= ev.dimMul;
      }
    }
    if (chaseRunning && !aiHasDim) {
      const ch = evalChaseForFixture(i, fxTime, false);
      if (ch) {
        dimMul *= ch.dimMul;
        if (f.type === "beam" && ch.beamCol !== null) out.col = ch.beamCol;
        else if (f.type !== "beam" && ch.rgbw) {
          out.r = ch.rgbw[0]; out.g = ch.rgbw[1]; out.b = ch.rgbw[2];
          if (f.type === "par") out.w = ch.rgbw[3];
        }
      }
    }
  }

  // Apply AI Auto-Director Layer (underneath User Cue / Look Instan / Color Override / Flash!)
  if (aiDir.active && !liveOverride.look && !cueRunner) {
    const aiOut = evalAiDirectorForFixture(i, f, fxTime);
    if (aiOut) {
      const auth = state.aiDirector.auth;
      if (auth.motion && f.type === "beam") {
        out.pan = aiOut.pan;
        out.tilt = aiOut.tilt;
      }
      if (auth.dim) {
        out.dim = aiOut.dim;
        out.strobe = aiOut.strobe;
        dimMul = aiOut.dimMul;
      }
      if (auth.color) {
        if (f.type === "beam") out.col = aiOut.col;
        else { out.r = aiOut.r; out.g = aiOut.g; out.b = aiOut.b; out.w = aiOut.w; }
      }
      if (auth.gobo && f.type === "beam") {
        out.gobo = aiOut.gobo;
        out.prism = aiOut.prism;
        out.prot = aiOut.prot;
        out.zoom = aiOut.zoom;
      }
    }
  }

  // LAYER 2: Active Tombol Cue Mandiri / Bank Runner (Partial Mask + Dynamic FX!)
  if (cueRunner && cueRunner.curOutput && cueRunner.curOutput[i] && !liveOverride.look) {
    const cs = cueRunner.curOutput[i];
    const mk = (cueBtnObj && cueBtnObj.mask) ? cueBtnObj.mask : { pos: true, col: true, dim: true, gobo: true, fx: true };
    if (mk.dim) { out.dim = cs.dim; out.strobe = Math.max(cs.strobe || 0, f.strobe || 0); }
    if (mk.pos && f.type === "beam") { out.pan = cs.pan; out.tilt = cs.tilt; }
    if (mk.col) {
      if (f.type === "beam") out.col = cs.col;
      else { out.r = cs.r; out.g = cs.g; out.b = cs.b; out.w = cs.w; }
    }
    if (mk.gobo && f.type === "beam") {
      out.gobo = cs.gobo ?? 0; out.prism = cs.prism ?? 0; out.prot = cs.prot ?? 0;
      out.zoom = cs.zoom ?? out.zoom; out.focus = cs.focus ?? out.focus; out.fx = cs.fx ?? 0;
    }
    // Dynamic FX recipe embedded inside this Cue Button!
    if (cueReplacesFx) {
      const dfx = cueBtnObj.dynamicFx;
      if (dfx.patActive && dfx.pp && f.type === "beam") {
        const beams = getBeamIndicesSorted();
        const rank = beams.indexOf(i);
        if (rank >= 0) {
          const ev = evalCustomPatternForFixture(i, rank, beams.length, fxTime, dfx.pp);
          out.pan = clamp(out.pan + ev.panOff, 0, 255);
          out.tilt = clamp(out.tilt + ev.tiltOff, 0, 255);
          dimMul *= ev.dimMul;
        }
      }
      if (dfx.chaseActive && dfx.chase) {
        const ch = evalCustomChaseForFixture(i, fxTime, dfx.chase);
        if (ch) {
          dimMul *= ch.dimMul;
          if (f.type === "beam" && ch.beamCol !== null) out.col = ch.beamCol;
          else if (f.type !== "beam" && ch.rgbw) {
            out.r = ch.rgbw[0]; out.g = ch.rgbw[1]; out.b = ch.rgbw[2];
            if (f.type === "par") out.w = ch.rgbw[3];
          }
        }
      }
    }
  }

  // LAYER 3: Look Instan Non-Destructive Override (MC / Foto / Slow / Mid / Hype / Safe Park)
  if (liveOverride.look && f.type === "beam") {
    const lk = evalLookOverrideForBeam(i, f, liveOverride.look, fxTime);
    if (lk) {
      out.pan = lk.pan; out.tilt = lk.tilt; out.dim = lk.dim; out.col = lk.col;
      out.strobe = lk.strobe; out.gobo = lk.gobo; out.prism = lk.prism;
      out.prot = lk.prot; out.zoom = lk.zoom; out.fx = lk.fx;
      dimMul = lk.dimMul;
    }
  }

  // LAYER 4: Color Override (Pasangan Warna Kontras / Split Warna 4 Beam — Toggle ON/OFF)
  if (liveOverride.color && liveOverride.color.cols && liveOverride.color.cols[i] !== undefined && f.type === "beam") {
    if (liveOverride.look !== "park") {
      out.col = liveOverride.color.cols[i];
    }
  }

  // LAYER 4b: Mic Beat Dimmer Pump
  if (micBeat.active && micBeat.action === "pump" && micBeat.pumpLevel > 0.01 && liveOverride.look !== "park") {
    dimMul = clamp(dimMul * (0.28 + 0.72 * micBeat.pumpLevel), 0, 1);
  }

  // LAYER 5: Safe Lamp / Motor Reset 5-sec Pulse
  if (f.type === "beam" && safeCmdOverride.active) {
    if (safeCmdOverride.key === "reset") out.reset = safeCmdOverride.value;
    if (safeCmdOverride.key === "lamp") out.lamp = safeCmdOverride.value;
  }

  // LAYER 6: Momentary Flash / Bump (Highest Priority — Pierces Blackout!)
  const isBlinder = isFlashActive("blinder");
  const isStrobeFlash = isFlashActive("strobe");
  const isAiDropFlash = aiDir.active && state.aiDirector.autoDropFlash && activeNowMs < aiDir.dropFlashUntilMs && liveOverride.look !== "park";
  const isBeamHit = (isFlashActive("beamhit") || isAiDropFlash) && f.type === "beam";
  const isFlashingThis = isBlinder || isStrobeFlash || isBeamHit;

  let shutterOverride = null;
  if (isStrobeFlash) shutterOverride = "fast";
  else if (isBlinder || isBeamHit) shutterOverride = "open";

  const finalDim = isFlashingThis ? 255 : Math.round(clamp(out.dim * dimMul * masterFactor, 0, 255));
  const lim = applyPanTiltLimiter(f, out.pan, out.tilt);

  const forceWhite = isBlinder || isStrobeFlash;

  return {
    dim: finalDim,
    pan: lim.pan,
    tilt: lim.tilt,
    col: forceWhite ? wheelWhiteDmx : Math.round(out.col || 0),
    r: forceWhite ? 255 : Math.round(out.r ?? 255),
    g: forceWhite ? 255 : Math.round(out.g ?? 255),
    b: forceWhite ? 255 : Math.round(out.b ?? 255),
    w: forceWhite ? ((f.type === "par" || f.type === "strobe") ? 255 : 0) : Math.round(out.w ?? 0),
    strobe: Math.round(out.strobe || 0),
    gobo: forceWhite ? 0 : Math.round(out.gobo || 0),
    prism: forceWhite ? 0 : Math.round(out.prism || 0),
    prot: forceWhite ? 0 : Math.round(out.prot || 0),
    fx: forceWhite ? 0 : Math.round(out.fx || 0),
    zoom: Math.round(out.zoom || 0),
    focus: Math.round(out.focus ?? 128),
    ptSpeed: Math.round(out.ptSpeed || 0),
    reset: Math.round(out.reset || 0),
    lamp: Math.round(out.lamp || 0),
    macro: Math.round(out.macro || 0),
    speed: Math.round(out.speed || 0),
    aux1: Math.round(out.aux1 || 0),
    shutterOverride,
    isBlinder,
    isStrobeFlash,
    isBeamHit,
    isFlashingThis
  };
}

