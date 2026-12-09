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
  activeTab = tabName;
  $$(".tab-btn").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tabName)));
  $$(".tab-panel").forEach((p) => p.classList.toggle("hidden", p.id !== "panel-" + tabName));
  const sc = $("#ctrlScroll");
  if (sc) sc.scrollTop = 0;
  if (tabName !== "indikator" && typeof ramMonitorActive !== "undefined" && ramMonitorActive) {
    stopRamMonitor(true);
  }
  if (tabName === "indikator") {
    renderIndikatorTab(true);
  } else if (tabName === "custom") {
    renderCustomBoard();
  } else if (tabName === "ai") {
    syncAiDirectorUI();
    syncAiGenUI();
  } else if (tabName === "cue") {
    renderCueList();
  } else if (tabName === "dmx") {
    renderDMX(true);
    renderLiveDmxMonitor();
    refreshZaskiaFolderList("Proyek", "#folderProyekList");
  } else if (tabName === "test") {
    renderTestRawUI();
  }
}

function updateHeaderMeta() {
  const el = $("#headerMeta");
  if (!el) return;
  const counts = { beam: 0, par: 0, strobe: 0 };
  state.fx.forEach((f) => { counts[f.type] = (counts[f.type] || 0) + 1; });
  const desc = [];
  if (counts.beam) desc.push(`${counts.beam}B`);
  if (counts.par) desc.push(`${counts.par}P`);
  if (counts.strobe) desc.push(`${counts.strobe}S`);
  const pname = (state.profiles.beam && state.profiles.beam.presetName) ? state.profiles.beam.presetName.split("(")[0].trim() : "Beam";
  el.textContent = `${desc.join("+")} · ${pname} · ${state.maxCh} Ch`;
}

function renderColorSwatches() {
  const swHost = $("#colorSwatches");
  if (!swHost) return;
  swHost.innerHTML = "";
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;

  wheel.forEach((slot, sIdx) => {
    const b = document.createElement("button");
    b.className = "swatch";
    b.dataset.pinKey = "swatch:" + sIdx;
    b.dataset.pinLabel = "Warna " + slot.name;
    b.style.background = slot.css;
    b.title = `${slot.name} (Beam DMX ${slot.dmx})`;
    b.setAttribute("aria-label", `Warna ${slot.name}`);
    b.onclick = () => {
      pushUndo();
      stopPlayback(false);
      sel.forEach((i) => {
        const f = state.fx[i];
        if (!f) return;
        if (f.type === "beam") f.col = slot.dmx;
        else {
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
function buildContextFaders(fxType) {
  const prof = state.profiles[fxType] || state.profiles.beam;
  const modeSig = fxType + ":" + Object.entries(prof.offs).filter(([, v]) => v > 0).map(([k]) => k).join(",");
  if (renderedFaderMode === modeSig) return;
  renderedFaderMode = modeSig;

  const fadHost = $("#liveFaders");
  if (!fadHost) return;
  fadHost.innerHTML = "";

  // Tampilkan semua channel yang aktif (> 0) pada profil tipe lampu ini (termasuk fitur bawaan!)
  let allDefs;
  if (fxType === "beam") {
    allDefs = [
      ["dim",     "Terang (Dim)",   ""],
      ["pan",     "Pan",            ""],
      ["tilt",    "Tilt",           ""],
      ["col",     "Color Wheel",    ""],
      ["strobe",  "Kedip / Strobe", "fader-cyan"],
      ["gobo",    "Gobo Wheel",     "fader-cyan"],
      ["prism",   "Prisma",         "fader-cyan"],
      ["prot",    "Putar Prisma",   "fader-cyan"],
      ["fx",      "Effect/Rainbow", "fader-cyan"],
      ["zoom",    "Frost / Zoom",   "fader-cyan"],
      ["focus",   "Focus",          "fader-cyan"],
      ["ptSpeed", "PT Speed",       ""],
      ["reset",   "Reset / Macro",  ""],
      ["lamp",    "Lamp Control",   ""]
    ];
  } else if (fxType === "par") {
    allDefs = [
      ["dim",    "Terang (Dim)", ""],
      ["r",      "Merah (R)",    "fader-r"],
      ["g",      "Hijau (G)",    "fader-g"],
      ["b",      "Biru (B)",     "fader-b"],
      ["w",      "Putih (W)",    "fader-w"],
      ["strobe", "Kedip/Strobe", "fader-cyan"],
      ["macro",  "Auto / Macro", "fader-cyan"],
      ["speed",  "Speed FX",     "fader-cyan"]
    ];
  } else {
    allDefs = [
      ["dim",    "Terang (Dim)", ""],
      ["strobe", "Kedip/Strobe", "fader-cyan"],
      ["r",      "Merah (R)",    "fader-r"],
      ["g",      "Hijau (G)",    "fader-g"],
      ["b",      "Biru (B)",     "fader-b"],
      ["w",      "Putih (W)",    "fader-w"],
      ["macro",  "Auto / Macro", "fader-cyan"],
      ["speed",  "Speed FX",     "fader-cyan"],
      ["aux1",   "Aux / Fitur",  "fader-cyan"]
    ];
  }

  const defs = allDefs.filter(([k]) => (prof.offs[k] || 0) > 0 || k === "dim" || (fxType === "beam" && (k === "pan" || k === "tilt")));

  defs.forEach(([key, label, extraCls]) => {
    const row = document.createElement("div");
    row.className = "grid grid-cols-[105px_1fr_46px] items-center gap-2";

    const lbl = document.createElement("label");
    lbl.htmlFor = "fad_" + key;
    lbl.className = "text-xs font-medium truncate";
    lbl.textContent = label;

    const inp = document.createElement("input");
    inp.id = "fad_" + key;
    inp.type = "range";
    inp.min = "0";
    inp.max = "255";
    inp.step = (key === "pan" || key === "tilt") ? "0.25" : "1";
    inp.className = "fader " + extraCls;

    const out = document.createElement("output");
    out.id = "out_" + key;
    out.className = "text-xs font-mono text-right t-mute";

    inp.addEventListener("pointerdown", () => pushUndo());
    inp.oninput = (e) => {
      const val = Number(e.target.value);
      const activeFx = state.fx[getActiveIdx()];
      const activeSideRight = activeFx && activeFx.x > 0.05;

      sel.forEach((idx) => {
        const f = state.fx[idx];
        if (!f) return;
        if ((key === "pan" || key === "tilt") && f.type !== "beam") return;
        if (key === "pan" && state.mirrorPan && sel.size > 1) {
          const isRight = f.x > 0.05;
          f.pan = (isRight !== activeSideRight) ? (255 - val) : val;
        } else {
          f[key] = val;
        }
      });
      if (key === "strobe" || key === "dim") triggerBeamFxRefresh(null, 175);
      syncFadersAndRig();
      markDmxDirty();
      persist();
    };

    row.append(lbl, inp, out);
    fadHost.appendChild(row);
  });

  const qfx = $("#quickFxPresets");
  if (qfx) {
    qfx.innerHTML = "";
    const presetRows = fxType === "beam"
      ? [
          ["gobo",   "Gobo",   GOBO_SLOTS.map((g) => [g.name, g.dmx])],
          ["prism",  "Prisma", [["Mati", 0], ["3 Sisi", 45], ["5 Sisi", 125], ["8 Sisi", 210]]],
          ["strobe", "Kedip",  [["Diam", 0], ["Pelan", 55], ["Sedang", 140], ["Cepat", 240]]]
        ]
      : [
          ["strobe", "Kedip",  [["Diam", 0], ["Pelan", 55], ["Sedang", 140], ["Cepat", 240]]]
        ];

    presetRows.forEach(([key, title, opts]) => {
      const wrap = document.createElement("div");
      wrap.className = "flex flex-wrap items-center gap-1.5";
      const sp = document.createElement("span");
      sp.className = "text-xs t-mute w-14 font-medium";
      sp.textContent = title + ":";
      wrap.appendChild(sp);
      opts.forEach(([txt, val]) => {
        const b = document.createElement("button");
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
    if (fxType === "beam") {
      const rfRow = document.createElement("div");
      rfRow.className = "flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t t-line";
      const rfHint = document.createElement("span");
      rfHint.className = "text-[10.5px] t-mute";
      rfHint.textContent = "v6.7 · AI Pro DSP + Hybrid, Jalur Lagu & Cek RAM aktif";
      const rfBtn = document.createElement("button");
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

  if ($("#quickAimBox")) $("#quickAimBox").classList.toggle("hidden", fxType !== "beam");
}

function renderProfileEditor() {
  const host = $("#profileEditorHost");
  if (!host) return;
  host.innerHTML = "";

  const pType = activeProfTab;
  const prof = state.profiles[pType];
  if (!prof) return;
  const sh = prof.shutter || (prof.shutter = makeDefaultProfiles()[pType].shutter);

  $$(".prof-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ptype === pType)));

  // 1. Footprint + Color Wheel Mode
  const topRow = document.createElement("div");
  topRow.className = "flex flex-wrap items-center justify-between gap-2 pb-2 border-b t-line";

  const fpLbl = document.createElement("label");
  fpLbl.className = "inline-flex items-center gap-2 text-xs";
  fpLbl.innerHTML = `<span class="t-mute">Footprint (Ch):</span>`;
  const fpInp = document.createElement("input");
  fpInp.type = "number"; fpInp.min = "1"; fpInp.max = "32";
  fpInp.value = String(prof.footprint);
  fpInp.className = "inp inp-sm w-16 font-mono text-center";
  fpInp.onchange = (e) => {
    if (guardLiveLocked("Edit Profil")) { e.target.value = String(prof.footprint); return; }
    prof.footprint = Math.round(safeNum(e.target.value, 1, 32, prof.footprint));
    e.target.value = String(prof.footprint);
    syncFadersAndRig();
    renderTestRawUI();
    renderDMX(true);
    persist();
  };
  fpLbl.appendChild(fpInp);
  topRow.appendChild(fpLbl);

  if (pType === "beam") {
    const cwLbl = document.createElement("label");
    cwLbl.className = "inline-flex items-center gap-1.5 text-xs cursor-pointer select-none";
    const cwChk = document.createElement("input");
    cwChk.type = "checkbox"; cwChk.checked = !!prof.useColorWheel; cwChk.className = "accent-amber-400";
    cwChk.onchange = (e) => { prof.useColorWheel = e.target.checked; syncFadersAndRig(); persist(); };
    cwLbl.append(cwChk, document.createTextNode("Color Wheel Bertahap"));
    topRow.appendChild(cwLbl);

    const arLbl = document.createElement("label");
    arLbl.className = "inline-flex items-center gap-1.5 text-xs cursor-pointer select-none";
    arLbl.title = "Otomatis kirim denyut mikro ±2 DMX pada Color/Gobo/Prisma setelah Dimmer <255 atau Strobe berubah agar Beam 271 tidak reset ke putih/polos";
    const arChk = document.createElement("input");
    arChk.type = "checkbox"; arChk.checked = prof.antiResetNudge !== false; arChk.className = "accent-amber-400";
    arChk.onchange = (e) => { prof.antiResetNudge = e.target.checked; persist(); };
    arLbl.append(arChk, document.createTextNode("Anti-Reset Beam (Auto-Nudge)"));
    topRow.appendChild(arLbl);

    const ldLbl = document.createElement("label");
    ldLbl.className = "inline-flex items-center gap-1.5 text-xs cursor-pointer select-none";
    ldLbl.title = "Khusus Beam yang wajib Dimmer 255 agar Color/Gobo/Prisma aktif: nyala otomatis kunci ke 255, gelap/Blackout/Safe Park tetap 0";
    const ldChk = document.createElement("input");
    ldChk.type = "checkbox"; ldChk.checked = prof.lockDim255 !== false; ldChk.className = "accent-amber-400";
    ldChk.onchange = (e) => { prof.lockDim255 = e.target.checked; renderDMX(true); persist(); };
    ldLbl.append(ldChk, document.createTextNode("Kunci Dimmer 255 (On/Off)"));
    topRow.appendChild(ldLbl);
  }
  host.appendChild(topRow);

  // 2. Kalibrasi Shutter / Strobe (FIX Strobe Terbalik + Blinder/Beam Hit/Strobe Full!)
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
    c.onchange = (e) => { cb(e.target.checked); renderDMX(true); persist(); };
    l.append(c, document.createTextNode(txt));
    return l;
  };
  if (pType === "beam") {
    shFlags.append(
      mkShChk("Software Strobe (Jaga Warna/Gobo)", sh.softStrobe !== false, (v) => { sh.softStrobe = v; })
    );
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
      sh[k] = Math.round(safeNum(e.target.value, 0, 255, sh[k]));
      e.target.value = String(sh[k]);
      renderDMX(true);
      persist();
    };
    lb.append(sp, inp);
    shGrid.appendChild(lb);
  });
  shBox.appendChild(shGrid);
  host.appendChild(shBox);

  // 3. Channel offset inputs
  const grid = document.createElement("div");
  grid.className = "grid grid-cols-2 sm:grid-cols-4 gap-2";
  Object.keys(prof.offs).forEach((k) => {
    const box = document.createElement("label");
    box.className = "flex flex-col gap-1 text-[11px] t-mute";
    const sp = document.createElement("span");
    sp.textContent = CHANNEL_LABELS[k] || k;
    const inp = document.createElement("input");
    inp.type = "number"; inp.min = "0"; inp.max = "32"; inp.value = String(prof.offs[k]);
    inp.className = "inp inp-sm font-mono w-full";
    inp.onchange = (e) => {
      if (guardLiveLocked("Edit Channel Profil")) { e.target.value = String(prof.offs[k]); return; }
      prof.offs[k] = Math.round(safeNum(e.target.value, 0, 32, prof.offs[k]));
      e.target.value = String(prof.offs[k]);
      renderedFaderMode = "";
      syncFadersAndRig();
      renderTestRawUI();
      renderDMX(true);
      persist();
    };
    box.append(sp, inp);
    grid.appendChild(box);
  });
  host.appendChild(grid);

  // 4. Editable Color Wheel DMX table for Beam
  if (pType === "beam") {
    const wheelBox = document.createElement("div");
    wheelBox.className = "pt-2 border-t t-line space-y-1.5";
    const whTitle = document.createElement("div");
    whTitle.className = "text-[11px] font-semibold t-mute";
    whTitle.textContent = "Kalibrasi Angka DMX Color Wheel Beam:";
    wheelBox.appendChild(whTitle);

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
        slot.dmx = Math.round(safeNum(e.target.value, 0, 255, slot.dmx));
        e.target.value = String(slot.dmx);
        renderColorSwatches();
        syncFadersAndRig();
        persist();
      };
      item.append(dot, nm, inp);
      wGrid.appendChild(item);
    });
    wheelBox.appendChild(wGrid);
    host.appendChild(wheelBox);
  }
}

function buildStaticUI() {
  renderColorSwatches();
  const patSel = $("#patType");
  if (patSel) {
    patSel.innerHTML = "";
    Object.entries(PATTERNS_DEF).forEach(([k, v]) => patSel.add(new Option(v[0], k)));
  }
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
  $("#rigCountLabel").textContent = `${state.fx.length} / ${MAX_FIXTURES}`;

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
      txt.textContent = `L${i + 1}·${TYPE_META[f.type].short}`;

      b.append(dot, txt);
      b.onclick = () => {
        if (singleMode) sel = new Set([i]);
        else {
          if (sel.has(i)) { if (sel.size > 1) sel.delete(i); }
          else sel.add(i);
        }
        syncSelectionUI();
        syncFadersAndRig();
      };
      host.appendChild(b);
    });
  };
  renderChipSet("#fixtureChips", false);
  renderChipSet("#rigChips", true);
}

function syncTelemetryUI() {
  const idx = getActiveIdx();
  const f = state.fx[idx];
  if (!f) return;

  $("#telFixtureInfo").textContent = `L${idx + 1} · ${TYPE_META[f.type].label} (Ch ${f.addr})`;
  if (f.type === "beam") {
    const pt = computePhysicalDmxPanTilt(f, f.pan, f.tilt);
    $("#telDmxPt").textContent = `Pan ${pt.panCoarse}.${String(pt.panFine).padStart(3, "0")} · Tilt ${pt.tiltCoarse}.${String(pt.tiltFine).padStart(3, "0")}`;
  } else {
    $("#telDmxPt").textContent = `RGBW ${Math.round(f.r)},${Math.round(f.g)},${Math.round(f.b)},${Math.round(f.w || 0)}`;
  }
  const distTxt = activeTelemetry.hitFloor ? `${activeTelemetry.dist.toFixed(1)}m` : ">16m";
  const diamTxt = activeTelemetry.hitFloor ? `Ø ${activeTelemetry.diam.toFixed(2)}m` : "--";
  $("#telOptics").textContent = `Jarak ${distTxt} · ${diamTxt}`;

  const hud = $("#hudTelemetry");
  if (hud) hud.textContent = `L${idx + 1} ${TYPE_META[f.type].short} · ${distTxt} · ${diamTxt}`;
}

function syncFadersAndRig() {
  const idx = getActiveIdx();
  const f = state.fx[idx];
  if (!f) return;

  buildContextFaders(f.type);

  ["dim", "pan", "tilt", "col", "strobe", "gobo", "prism", "prot", "fx", "zoom", "focus", "ptSpeed", "reset", "lamp", "r", "g", "b", "w", "macro", "speed", "aux1"].forEach((k) => {
    const inp = $("#fad_" + k);
    const out = $("#out_" + k);
    if (!inp || !out) return;
    const rawVal = f[k] ?? 0;
    inp.value = String(rawVal);
    out.textContent = (k === "pan" || k === "tilt") ? Number(rawVal).toFixed(1) : String(Math.round(rawVal));
  });

  if (f.type === "beam") {
    const slot = resolveBeamWheelSlot(f.col);
    $("#activeColorLabel").textContent = state.profiles.beam.useColorWheel
      ? `${slot.name} (DMX ${Math.round(f.col)})`
      : `Spektrum DMX ${Math.round(f.col)}`;
  } else {
    $("#activeColorLabel").textContent = `R${Math.round(f.r)} G${Math.round(f.g)} B${Math.round(f.b)} W${Math.round(f.w || 0)}`;
  }

  $("#stageW").value = String(state.stage.width);
  $("#stageD").value = String(state.stage.depth);
  $("#stageH").value = String(state.stage.trussH);
  $("#chkShowHuman").checked = !!state.stage.showHuman;

  // Pan/Tilt Limiter inputs
  if ($("#chkPtLimit")) {
    $("#chkPtLimit").checked = !!state.ptLimit.enabled;
    $("#limPanMin").value = String(state.ptLimit.panMin);
    $("#limPanMax").value = String(state.ptLimit.panMax);
    $("#limTiltMin").value = String(state.ptLimit.tiltMin);
    $("#limTiltMax").value = String(state.ptLimit.tiltMax);
  }

  $("#rigActiveName").textContent = `Lampu ${idx + 1} (${TYPE_META[f.type].label})`;
  $("#fxTypeSelect").value = f.type;
  $("#fxBeamAngle").value = String(f.beamAngle);
  $("#posX").value = String(f.x);
  $("#posXOut").textContent = Number(f.x).toFixed(1) + "m";
  $("#posY").value = String(f.y);
  $("#posYOut").textContent = Number(f.y).toFixed(1) + "m";
  $("#posZ").value = String(f.z);
  $("#posZOut").textContent = Number(f.z).toFixed(1) + "m";

  const addrInp = $("#posAddr");
  addrInp.max = String(state.maxCh);
  addrInp.value = String(f.addr);
  const fp = getFixtureFootprint(f.type);
  $("#addrFootprint").textContent = `Ch ${f.addr}–${f.addr + fp - 1}`;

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
  } else {
    $("#brkPan").value = String(f.pan);
    $("#brkPanOut").textContent = Math.round(((f.pan / 255) - 0.5) * 540) + "°";
    $("#brkTilt").value = String(f.tilt);
    $("#brkTiltOut").textContent = Math.round(((f.tilt / 255) - 0.5) * 270) + "°";
  }

  const liveDots = $$("#fixtureChips button span:first-child");
  const rigDots = $$("#rigChips button span:first-child");
  state.fx.forEach((fxItem, i) => {
    const c = fixtureColorToCss(fxItem);
    if (liveDots[i]) liveDots[i].style.background = c;
    if (rigDots[i]) rigDots[i].style.background = c;
  });

  syncTelemetryUI();
}

function syncSpeedMulUI() {
  $$(".spd-mul-btn").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.mul) === fxSpeedMul)));
}

function syncLiveQuickButtons() {
  const bCh = $("#btnLiveChaseQuick");
  if (bCh) bCh.setAttribute("aria-pressed", String(chaseRunning));
  const bMir = $("#btnLiveMirrorQuick");
  if (bMir) bMir.setAttribute("aria-pressed", String(!!state.pp.mirror));
  const anyPrism = state.fx.some((f) => f.type === "beam" && (f.prism || 0) >= 10);
  const bPr = $("#btnLivePrismQuick");
  if (bPr) bPr.setAttribute("aria-pressed", String(anyPrism));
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

  $("#btnPause3D").setAttribute("aria-pressed", String(pause3D));
  $("#btnPause3D").textContent = pause3D ? "3D OFF" : "3D";
  $("#pause3dBadge").classList.toggle("hidden", !pause3D);
  $("#stageWrap").classList.toggle("is-paused", pause3D);

  $("#transFadeSec").value = String(state.transFadeSec || 0);
  syncSpeedMulUI();

  $("#btnAimMode").setAttribute("aria-pressed", String(aimMode));
  $("#aimBadge").classList.toggle("hidden", !aimMode);
  $("#aimBadgeY").textContent = Number(state.aimY).toFixed(1);
  $("#aimQuickYLabel").textContent = Number(state.aimY).toFixed(1);
  $("#aimHeightPreset").value = String(state.aimY);
  $("#stageCanvas").classList.toggle("aim-cursor", aimMode);

  $$(".univ-btn").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.ch) === state.maxCh)));
  updateHeaderMeta();
  syncCustomBoardActiveStates();
}

function syncPatternUI() {
  $("#patType").value = state.pp.type;
  $("#patSize").value = String(state.pp.size);
  $("#patSizeOut").textContent = String(Math.round(state.pp.size));

  const perInp = $("#patPeriod");
  if (state.bpmSync) {
    $("#patPeriodLabel").textContent = "Siklus (ketukan)";
    perInp.min = "1"; perInp.max = "16"; perInp.step = "1";
    perInp.value = String(clamp(Math.round(state.pp.beats || 4), 1, 16));
    $("#patPeriodOut").textContent = `${perInp.value} beat (${getEffectivePeriodSec().toFixed(1)}s)`;
  } else {
    $("#patPeriodLabel").textContent = "Siklus (detik)";
    perInp.min = "0.5"; perInp.max = "20"; perInp.step = "0.5";
    perInp.value = String(state.pp.period);
    $("#patPeriodOut").textContent = Number(state.pp.period).toFixed(1) + "s";
  }

  $("#patSpread").value = String(state.pp.spread);
  $("#patSpreadOut").textContent = Math.round(state.pp.spread) + "%";

  const isRunning = !!patTargets && patTargets.length > 0;
  $("#btnPatToggle").textContent = isRunning ? "Hentikan Pola" : "Jalankan Pola";
  $("#btnPatToggle").setAttribute("aria-pressed", String(isRunning));
  $("#patBadge").classList.toggle("hidden", !isRunning);

  $("#btnPatDir").textContent = state.pp.rev ? "Arah: Mundur ←" : "Arah: Maju →";
  $("#btnPatDir").setAttribute("aria-pressed", String(!!state.pp.rev));

  const btnMir = $("#btnPatMirror");
  if (btnMir) {
    btnMir.setAttribute("aria-pressed", String(!!state.pp.mirror));
    btnMir.textContent = state.pp.mirror ? "⇄ Mirror: ON" : "⇄ Mirror/Wings";
  }

  $("#patTargetInfo").textContent = isRunning
    ? `Aktif pada Beam: ${patTargets.map((i) => "L" + (i + 1)).join(", ")}`
    : "Target: Beam terpilih saat dijalankan";

  const ul = $("#patList");
  ul.innerHTML = "";
  if (!state.patterns.length) {
    ul.innerHTML = '<li class="text-xs t-mute italic py-2">Belum ada preset pola tersimpan.</li>';
    syncLiveQuickButtons();
    return;
  }

  state.patterns.forEach((p, idx) => {
    const li = document.createElement("li");
    li.className = "flex flex-wrap items-center gap-2 p-2 rounded-xl border t-panel-2";
    const info = document.createElement("div");
    info.className = "flex-1 min-w-[120px]";
    const pDef = PATTERNS_DEF[p.type] || PATTERNS_DEF.ballyhoo;
    info.innerHTML = `<div class="text-xs font-semibold"></div><div class="text-[11px] t-mute"></div>`;
    info.firstChild.textContent = p.name;
    info.lastChild.textContent = `${pDef[0]} · Uk ${p.size} · ${p.period}s · Fase ${p.spread}%`;

    const btnUse = document.createElement("button");
    btnUse.className = "btn btn-xs btn-cyan"; btnUse.textContent = "Pakai";
    btnUse.dataset.pinKey = "patpreset:" + idx;
    btnUse.dataset.pinLabel = "Pola: " + p.name;
    btnUse.onclick = () => {
      state.pp = { type: p.type, size: p.size, period: p.period, beats: p.beats || 4, spread: p.spread, rev: !!p.rev, mirror: !!p.mirror };
      persist(); syncPatternUI();
      showToast(`Pola "${p.name}" diterapkan.`);
    };
    const btnDel = document.createElement("button");
    btnDel.className = "btn btn-xs btn-danger no-pin"; btnDel.textContent = "Hapus";
    btnDel.onclick = () => { state.patterns.splice(idx, 1); persist(); syncPatternUI(); };
    li.append(info, btnUse, btnDel);
    ul.appendChild(li);
  });
  syncLiveQuickButtons();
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

function renderCueList() {
  const bk = getActiveCueBank();
  const btns = bk.buttons;

  if ($("#cueCountBadge")) $("#cueCountBadge").textContent = `(${btns.length})`;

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
  $$(".cue-edit-ctrl").forEach((el) => {
    if (el.id === "cueBuilderCard") el.classList.toggle("hidden", liveLocked);
    else el.classList.toggle("hidden", liveLocked);
  });

  // Sync DMX Table Viewer source dropdown
  const dsrc = $("#dmxSource");
  if (dsrc) {
    const prevVal = dsrc.value;
    dsrc.innerHTML = "";
    dsrc.add(new Option("Sekarang (Live)", "live"));
    btns.forEach((b, i) => dsrc.add(new Option(`${i + 1}. ${b.name}`, "cb:" + b.id)));
    const hasPrev = Array.from(dsrc.options).some((o) => o.value === prevVal);
    dsrc.value = hasPrev ? prevVal : "live";
  }

  const host = $("#cueList");
  if (!host) return;
  host.innerHTML = "";

  if (!btns.length) {
    host.className = "space-y-2";
    host.innerHTML = '<div class="text-xs t-mute text-center py-5 rounded-xl border border-dashed t-line">Belum ada Tombol Cue di bank ini. Atur lampu (atau rekam beberapa step) lalu tekan <strong>💾 Simpan Jadi Tombol Cue</strong>.</div>';
    markDmxDirty();
    return;
  }

  if (!isEdit) {
    // MODE LIVE: Grid 2 kolom tombol Cue besar siap pencet (Klik 1 ON, Klik 2 OFF!)
    host.className = "grid grid-cols-2 gap-2";
    btns.forEach((btn, i) => {
      const isRun = !!(cueRunner && cueRunner.btnId === btn.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = `cue-pad-card tag-${btn.color || "amber"}${isRun ? " is-running" : ""}`;
      card.dataset.cuebtnId = btn.id;
      card.dataset.pinKey = "cuebtn:" + btn.id;
      card.dataset.pinLabel = btn.name;

      const trigIcon = btn.trigger === "go" ? "👆GO" : (btn.trigger === "beat" ? `🎵${btn.beats}B` : `⏱${btn.steps[0].time}s`);
      const loopIcon = btn.loop ? "🔁" : "1×";
      const fxTag = (btn.mask && btn.mask.fx && btn.dynamicFx && (btn.dynamicFx.patActive || btn.dynamicFx.chaseActive)) ? " · FX" : "";
      const stepTag = btn.steps.length > 1 ? `${btn.steps.length} Step` : "1 Look";
      const tcTag = btn.timecodeSec !== null ? ` · @${btn.timecodeSec}s` : "";
      const aiTagBadge = btn.aiTag ? ` · 🤖${btn.aiTag.toUpperCase()}` : "";

      const titleDiv = document.createElement("div");
      titleDiv.className = "text-xs font-bold truncate leading-tight";
      titleDiv.textContent = btn.name;

      const subDiv = document.createElement("div");
      subDiv.className = "text-[10.5px] t-mute truncate mt-0.5 font-mono";
      subDiv.textContent = `${loopIcon} ${stepTag} · ${trigIcon}${fxTag}${tcTag}${aiTagBadge}`;

      const prog = document.createElement("div");
      prog.className = "cue-pad-prog";
      prog.style.width = isRun ? Math.round((cueRunner.progress || 0) * 100) + "%" : "0%";

      const led = document.createElement("span");
      led.className = "led-dot";
      led.setAttribute("aria-hidden", "true");
      card.append(led, titleDiv, subDiv, prog);
      card.onclick = () => toggleCueButton(btn.id);
      host.appendChild(card);
    });
  } else {
    // MODE EDIT: Kartu pengaturan lengkap per Tombol Cue
    host.className = "space-y-2.5";
    btns.forEach((btn, i) => {
      const isRun = !!(cueRunner && cueRunner.btnId === btn.id);
      const box = document.createElement("div");
      box.className = `cue-item tag-${btn.color || "amber"} space-y-2` + (isRun ? " is-playing" : "");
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

      // Row 2: Loop per tombol, Trigger, Beats/Fade/Hold
      const r2 = document.createElement("div");
      r2.className = "flex flex-wrap items-center gap-1.5 text-[11px]";

      const lpBtn = document.createElement("button");
      lpBtn.className = "btn btn-xs no-pin" + (btn.loop ? " btn-acc" : "");
      lpBtn.textContent = btn.loop ? "🔁 Loop: ON" : "1× Loop: OFF";
      lpBtn.onclick = () => { btn.loop = !btn.loop; persist(); renderCueList(); };

      const trSel = document.createElement("select");
      trSel.className = "inp inp-sm";
      [["timer","⏱ Timer"],["beat","🎵 Beat"],["go","👆 GO"]].forEach(([v,t]) => trSel.add(new Option(t, v)));
      trSel.value = btn.trigger || "timer";
      trSel.onchange = (e) => { btn.trigger = e.target.value; persist(); renderCueList(); };

      const crvSel = document.createElement("select");
      crvSel.className = "inp inp-sm";
      [["smooth","Smooth"],["linear","Linear"],["snap","Snap"]].forEach(([v,t]) => crvSel.add(new Option(t, v)));
      crvSel.value = btn.curve || "smooth";
      crvSel.onchange = (e) => { btn.curve = e.target.value; persist(); };

      const mibLbl = document.createElement("label");
      mibLbl.className = "inline-flex items-center gap-1 cursor-pointer t-mute";
      const mibChk = document.createElement("input");
      mibChk.type = "checkbox"; mibChk.checked = !!btn.mib; mibChk.className = "accent-amber-400";
      mibChk.onchange = (e) => { btn.mib = e.target.checked; persist(); };
      mibLbl.append(mibChk, document.createTextNode("MIB"));

      const aiSel = document.createElement("select");
      aiSel.className = "inp inp-sm";
      [["","🤖 Off"],["intro","🤖 Intro"],["build","🤖 Build"],["drop","🤖 Drop"],["break","🤖 Break"],["mc","🤖 MC"]].forEach(([v,t]) => aiSel.add(new Option(t, v)));
      aiSel.value = btn.aiTag || "";
      aiSel.onchange = (e) => { btn.aiTag = e.target.value; persist(); };
      r2.append(lpBtn, trSel, crvSel, mibLbl, aiSel);

      // Row 3: Timing (Fade/Hold or Beats + Timecode)
      const r3 = document.createElement("div");
      r3.className = "flex flex-wrap items-center gap-1.5 text-[11px] t-mute";
      const mkNum = (lbl, val, maxV, stepV, onV) => {
        const w = document.createElement("label");
        w.className = "inline-flex items-center gap-1";
        const ni = document.createElement("input");
        ni.type = "number"; ni.min = "0"; ni.max = String(maxV); ni.step = String(stepV);
        ni.value = val === null ? "" : String(val);
        ni.className = "inp inp-sm w-14 font-mono text-center";
        ni.onchange = (e) => { onV(e.target.value); persist(); };
        w.append(document.createTextNode(lbl), ni);
        return w;
      };
      r3.append(
        mkNum("Fade", btn.steps[0].time, 60, 0.1, (v) => { const n = safeNum(v, 0, 60, 1.2); btn.steps.forEach((s) => { s.time = n; }); }),
        mkNum("Tahan", btn.steps[0].hold, 30, 0.1, (v) => { const n = safeNum(v, 0, 30, 0.3); btn.steps.forEach((s) => { s.hold = n; }); }),
        mkNum("TC(s)", btn.timecodeSec, 3600, 0.5, (v) => { btn.timecodeSec = v === "" ? null : Math.max(0, Number(v) || 0); })
      );
      if (btn.trigger === "beat") {
        const bSel = document.createElement("select");
        bSel.className = "inp inp-sm font-mono";
        [1,2,4,8].forEach((n) => bSel.add(new Option(n + "B", String(n))));
        bSel.value = String(btn.beats || 2);
        bSel.onchange = (e) => { btn.beats = Number(e.target.value) || 2; persist(); };
        r3.append(bSel);
      }

      // Row 4: Actions (Test Play, +Step, Update, Duplicate, Delete)
      const r4 = document.createElement("div");
      r4.className = "flex flex-wrap items-center gap-1 pt-1 border-t t-line";

      const bTest = document.createElement("button");
      bTest.className = "btn btn-xs btn-cyan";
      bTest.dataset.pinKey = "cuebtn:" + btn.id;
      bTest.dataset.pinLabel = btn.name;
      bTest.textContent = isRun ? "■ Stop" : `▶ Tes (${btn.steps.length} Step)`;
      bTest.onclick = () => toggleCueButton(btn.id);

      const bAddSt = document.createElement("button");
      bAddSt.className = "btn btn-xs no-pin";
      bAddSt.textContent = "+ Step";
      bAddSt.title = "Tambahkan posisi lampu saat ini sebagai step baru di tombol ini";
      bAddSt.onclick = () => {
        pushUndo();
        const ref = btn.steps[btn.steps.length - 1] || { time: 1.2, hold: 0.3 };
        btn.steps.push({ time: ref.time, hold: ref.hold, state: snapAll(false) });
        persist(); renderCueList();
        showToast(`Step #${btn.steps.length} ditambahkan ke "${btn.name}".`, "ok");
      };

      const bUpd = document.createElement("button");
      bUpd.className = "btn btn-xs no-pin";
      bUpd.textContent = "Perbarui";
      bUpd.onclick = () => {
        pushUndo();
        btn.steps[0].state = snapAll(false);
        if (btn.mask && btn.mask.fx) {
          btn.dynamicFx = (patTargets || chaseRunning)
            ? { patActive: !!(patTargets && patTargets.length), pp: Object.assign({}, state.pp), chaseActive: !!chaseRunning, chase: Object.assign({}, state.chase) }
            : null;
        }
        persist(); renderCueList();
        showToast(`"${btn.name}" diperbarui.`, "ok");
      };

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

      r4.append(bTest, bAddSt, bUpd, bDup, bDel);
      box.append(r1, r2, r3, r4);
      host.appendChild(box);
    });
  }
  markDmxDirty();
  syncCustomBoardActiveStates();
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
  if (cueRunner && cueRunner.btnId === btn.id) stopPlayback(false);
  bk.buttons.splice(idx, 1);
  persist(); renderCueList(); renderCustomBoard();
}


function syncChaseUI() {
  const ch = state.chase;
  if ($("#chaseTarget")) $("#chaseTarget").value = ch.target;
  if ($("#chaseDimMode")) $("#chaseDimMode").value = ch.dimMode;
  if ($("#chaseColMode")) $("#chaseColMode").value = ch.colMode;
  if ($("#chaseColA")) $("#chaseColA").value = ch.colA;
  if ($("#chaseColB")) $("#chaseColB").value = ch.colB;
  if ($("#chaseSwapColorsWrap")) $("#chaseSwapColorsWrap").classList.toggle("hidden", ch.colMode !== "swap2");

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
    btn.textContent = chaseRunning ? "Hentikan Chase" : "Jalankan Chase";
    btn.setAttribute("aria-pressed", String(chaseRunning));
  }
  const badge = $("#chaseBadge");
  if (badge) badge.classList.toggle("hidden", !chaseRunning);
  syncLiveQuickButtons();
}

