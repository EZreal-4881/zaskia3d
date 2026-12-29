"use strict";
/* ============================================================================
   Zaskia3D — 12e-ui-fx-chase.js: FX Pattern Grid & Chase UI Synchronizers
   ============================================================================ */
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
      perInp.min = "0.25"; perInp.max = "16"; perInp.step = "0.25";
      const curB = typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(curCfg.beats, 4) : clamp(Number(curCfg.beats || 4), 0.25, 16);
      perInp.value = String(clamp(curB, 0.25, 16));
      const effSec = tp === "beam" ? getEffectivePeriodSec() : (tp === "par" ? getParEffectivePeriodSec() : getStrobeEffectivePeriodSec());
      $("#patPeriodOut").textContent = `${perInp.value} beat (${effSec.toFixed(2)}s)`;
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
      sp.min = "0.25"; sp.max = "16"; sp.step = "0.25";
      const curChB = typeof normalizeBeatFraction === "function" ? normalizeBeatFraction(ch.beats, 2) : clamp(Number(ch.beats || 2), 0.25, 16);
      sp.value = String(clamp(curChB, 0.25, 16));
      $("#chaseSpeedOut").textContent = `${sp.value} beat`;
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
