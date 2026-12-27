"use strict";
/* ============================================================================
   Zaskia3D — 12d-ui-rig-profile.js: Profile Editor & Tab Rig Pro UI (Templates, 2D P/T Limiter, Modals)
   ============================================================================ */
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
