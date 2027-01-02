"use strict";
/* ============================================================================
   Zaskia3D — 21-macros-setlist.js: Live Macros & Concert Set List (v14.0.0 Fase 4)
   - Live Macros: 1-tap multi-step sequences via Direct Engine API (0 DOM .click())
     with Anti-Recursion Guard (sync + async chain) & Managed Timer Pool cleanup.
   - Set List: 1-tap concert song switcher (BPM + Cue Bank + Custom Page + Trigger
     Cue/Macro + Stage Notes) with safe index clamping & 0px hidden nav bar.
   ============================================================================ */

/* ============================================================================
   1. LIVE MACROS ENGINE
   ============================================================================ */
const MAX_MACRO_DEPTH = 4;
const _macroTimers = new Set();
const _macroPendingCount = new Map();
const _macroPulseUntil = new Map();
let _macroEditId = null;
let _inMacroStepExecDepth = 0;

const MACRO_STEP_TYPE_OPTIONS = [
  { type: "cue_start",     label: "▶ Nyalakan Cue",        argMode: "cue" },
  { type: "cue_stop",      label: "■ Matikan Cue",         argMode: "cue" },
  { type: "cue_toggle",    label: "⏯ Toggle Cue",          argMode: "cue" },
  { type: "stop_all_cues", label: "■ Stop Semua Cue",      argMode: "none" },
  { type: "stop_all_fx",   label: "⏹ Stop Semua FX",       argMode: "none" },
  { type: "fx_start",      label: "⚡ Start FX/Pixel",      argMode: "fxkind" },
  { type: "fx_stop",       label: "⏹ Stop FX/Pixel",       argMode: "fxkind" },
  { type: "pos_pal",       label: "🎯 Palette Posisi",     argMode: "pospal" },
  { type: "col_pal",       label: "🎨 Palette Warna",      argMode: "colpal" },
  { type: "recipe_apply",  label: "🌈 Recipe Warna A/B",   argMode: "recipe" },
  { type: "look",          label: "⚡ Quick Look Instan",  argMode: "look" },
  { type: "freeze_toggle", label: "❄ Freeze FX (Toggle)",  argMode: "freeze" },
  { type: "pixel_preset",  label: "🎨 Pixel Map Preset",   argMode: "pixel" },
  { type: "phaser_preset", label: "〰 Phaser Preset",      argMode: "phaser" },
  { type: "group_master",  label: "🎚 Group Master (%)",   argMode: "grpmstr" },
  { type: "pin",           label: "📌 Custom Pin Key",     argMode: "text" },
  { type: "macro",         label: "🔗 Panggil Macro Lain", argMode: "macro" }
];

function findLiveMacroById(macroId) {
  if (!macroId || !state || !Array.isArray(state.macros)) return null;
  for (let i = 0; i < state.macros.length; i++) {
    if (state.macros[i] && state.macros[i].id === macroId) return state.macros[i];
  }
  return null;
}

function getActiveMacroTimerCount() {
  return _macroTimers.size;
}

function isLiveMacroActive(macroId) {
  if (!macroId) return false;
  if ((_macroPendingCount.get(macroId) || 0) > 0) return true;
  const until = _macroPulseUntil.get(macroId) || 0;
  return (activeNowMs || performance.now()) < until;
}

function cancelAllLiveMacros(silent = false) {
  const had = _macroTimers.size > 0 || _macroPendingCount.size > 0;
  _macroTimers.forEach((h) => { try { clearTimeout(h); } catch (e) {} });
  _macroTimers.clear();
  _macroPendingCount.clear();
  _macroPulseUntil.clear();
  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (had && !silent && typeof showToast === "function") {
    showToast("⏹ Semua antrean Live Macro dibatalkan.", "info");
  }
  return had;
}

function executeMacroStepAction(step, ctx = null) {
  if (!step || !step.type) return false;
  _inMacroStepExecDepth++;
  try {
    return _executeMacroStepActionInner(step, ctx);
  } finally {
    _inMacroStepExecDepth--;
  }
}

function _executeMacroStepActionInner(step, ctx = null) {
  const t = step.type;
  const arg = typeof step.arg === "string" ? step.arg.trim() : "";

  if (t === "cue_start") {
    if (!arg || typeof startCueButton !== "function") return false;
    return !!startCueButton(arg, "button", 0);
  }
  if (t === "cue_stop") {
    if (!arg || typeof stopCueSlotByBtnId !== "function") return false;
    stopCueSlotByBtnId(arg, true, true);
    return true;
  }
  if (t === "cue_toggle") {
    if (!arg || typeof toggleCueButton !== "function") return false;
    toggleCueButton(arg);
    return true;
  }
  if (t === "stop_all_cues") {
    if (typeof stopPlayback === "function") stopPlayback(true, true);
    return true;
  }
  if (t === "stop_all_fx") {
    if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(false);
    return true;
  }
  const isBlindNow = typeof faderBlind !== "undefined" && faderBlind;
  if (t === "fx_start") {
    if (isBlindNow && (arg === "phaser" || arg === "pixelMap")) return false;
    if (["beam", "par", "strobe", "chase", "phaser", "pixelMap"].includes(arg) && typeof requestFxStart === "function") {
      return !!requestFxStart(arg, false);
    }
    return false;
  }
  if (t === "fx_stop") {
    if (isBlindNow && (arg === "phaser" || arg === "pixelMap")) return false;
    if (["beam", "par", "strobe", "chase", "phaser", "pixelMap"].includes(arg) && typeof requestFxStop === "function") {
      requestFxStop(arg, false);
      return true;
    }
    return false;
  }
  if (t === "pos_pal") {
    if (isBlindNow) return false;
    if (typeof applyPosPalette !== "function") return false;
    const pal = (state.palettes && Array.isArray(state.palettes.pos))
      ? state.palettes.pos.find((p) => p && (p.id === arg || p.preset === arg))
      : null;
    if (pal) { applyPosPalette(pal, true); return true; }
    if (arg) { applyPosPalette({ preset: arg }, true); return true; }
    return false;
  }
  if (t === "col_pal") {
    if (isBlindNow) return false;
    if (typeof applyColPalette !== "function") return false;
    const pal = (state.palettes && Array.isArray(state.palettes.col))
      ? state.palettes.col.find((p) => p && (p.id === arg || p.name === arg))
      : null;
    if (pal) { applyColPalette(pal); return true; }
    return false;
  }
  if (t === "recipe_apply") {
    if (isBlindNow) return false;
    if (arg === "swap" && typeof swapLiveRecipeColors === "function") { swapLiveRecipeColors(); return true; }
    if ((arg === "A" || arg === "B" || arg === "AB") && typeof applyLiveRecipeOverride === "function") {
      applyLiveRecipeOverride(arg); return true;
    }
    if (arg.startsWith("pair:") && typeof applyRecipePresetPair === "function") {
      applyRecipePresetPair(arg.slice(5)); return true;
    }
    return false;
  }
  if (t === "look") {
    if (arg === "clear" && typeof clearLiveLookOverride === "function") { clearLiveLookOverride(false); return true; }
    if (arg && typeof applyQuickLook === "function") { applyQuickLook(arg); return true; }
    return false;
  }
  if (t === "freeze_toggle") {
    if (typeof toggleFxFreeze === "function") {
      if (arg === "on") toggleFxFreeze(true);
      else if (arg === "off") toggleFxFreeze(false);
      else toggleFxFreeze();
      return true;
    }
    return false;
  }
  if (t === "pixel_preset") {
    if (isBlindNow) return false;
    if (arg && typeof loadPixelMapPresetById === "function") {
      const ok = loadPixelMapPresetById(arg, false);
      if (ok && typeof requestFxStart === "function") requestFxStart("pixelMap", false);
      return !!ok;
    }
    return false;
  }
  if (t === "phaser_preset") {
    if (isBlindNow) return false;
    if (arg && typeof loadPhaserPresetById === "function") {
      const ok = loadPhaserPresetById(arg, false);
      if (ok && typeof requestFxStart === "function") requestFxStart("phaser", false);
      return !!ok;
    }
    return false;
  }
  if (t === "group_master") {
    const parts = arg.split(":");
    const pct = Number(parts.pop());
    const key = parts.join(":");
    if (key && Number.isFinite(pct) && typeof setGroupMaster === "function") {
      setGroupMaster(key, clamp(pct, 0, 100));
      return true;
    }
    return false;
  }
  if (t === "macro") {
    if (!arg) return false;
    const res = runLiveMacro(arg, ctx);
    return !!(res && res.ok);
  }
  if (t === "pin") {
    if (!arg) return false;
    if (arg.startsWith("macro:")) {
      const res = runLiveMacro(arg.slice(6), ctx);
      return !!(res && res.ok);
    }
    if (typeof executeCustomPin === "function") {
      executeCustomPin(arg);
      return true;
    }
    return false;
  }
  return false;
}

function runLiveMacro(macroId, _internalCtx = null) {
  const mac = findLiveMacroById(macroId);
  if (!mac) {
    if (!_internalCtx && typeof showToast === "function") showToast("Live Macro ini tidak ditemukan / sudah dihapus.", "warn");
    return { ok: false, reason: "missing", executed: 0, scheduled: 0 };
  }

  const prevChain = (_internalCtx && Array.isArray(_internalCtx.chain)) ? _internalCtx.chain : [];
  const depth = (_internalCtx && Number.isFinite(_internalCtx.depth)) ? _internalCtx.depth : 0;

  // PAGAR ANTI-REKURSI (mencegah Macro A -> Macro B -> Macro A baik sinkron maupun asinkron!)
  if (prevChain.includes(macroId) || depth >= MAX_MACRO_DEPTH) {
    if (typeof pushSystemLog === "function") {
      pushSystemLog(`Anti-Rekursi Macro memblokir pemanggilan berulang "${mac.name}" (depth=${depth}).`, "warn", "MACRO-LOOP");
    }
    return { ok: false, reason: "recursion", executed: 0, scheduled: 0 };
  }

  const nextCtx = { chain: prevChain.concat([macroId]), depth: depth + 1 };
  const steps = Array.isArray(mac.steps) ? mac.steps : [];
  if (!steps.length) return { ok: true, executed: 0, scheduled: 0 };

  let accDelayMs = 0;
  let executed = 0;
  let scheduled = 0;

  const nowMs = (typeof activeNowMs !== "undefined" && activeNowMs) ? activeNowMs : performance.now();
  _macroPulseUntil.set(macroId, nowMs + 300);

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const stepDelay = clamp(Math.round(Number(st.delayMs) || 0), 0, 30000);
    accDelayMs += stepDelay;
    if (accDelayMs <= 0) {
      executeMacroStepAction(st, nextCtx);
      executed++;
    } else {
      scheduled++;
      _macroPendingCount.set(macroId, (_macroPendingCount.get(macroId) || 0) + 1);
      const fireDelay = accDelayMs;
      const stepCopy = { type: st.type, arg: st.arg, delayMs: stepDelay };
      const handle = setTimeout(() => {
        _macroTimers.delete(handle);
        const rem = (_macroPendingCount.get(macroId) || 1) - 1;
        if (rem <= 0) _macroPendingCount.delete(macroId);
        else _macroPendingCount.set(macroId, rem);
        try {
          executeMacroStepAction(stepCopy, nextCtx);
        } catch (err) {
          if (typeof pushSystemLog === "function") pushSystemLog("Macro step error: " + (err && err.message || err), "err");
        }
        if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
        if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
        if (typeof flushArtNetNow === "function") flushArtNetNow();
      }, fireDelay);
      _macroTimers.add(handle);
    }
  }

  if (typeof syncCustomBoardActiveStates === "function") syncCustomBoardActiveStates();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof flushArtNetNow === "function") flushArtNetNow();
  return { ok: true, executed, scheduled };
}

function pinMacroToCustomBoard(macroId) {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Sematkan Macro")) return false;
  const mac = findLiveMacroById(macroId);
  if (!mac) return false;
  if (typeof pinInfoToActiveCustomPage === "function") {
    pinInfoToActiveCustomPage({
      pinKey: "macro:" + mac.id,
      label: mac.name,
      sub: `⚡ Macro (${(mac.steps || []).length})`,
      haloColor: mac.haloColor || "",
      iconKey: mac.iconKey || ""
    });
    return true;
  }
  return false;
}

/* --- LIVE MACRO MANAGER MODAL UI --- */
function _buildMacroArgControl(step, onChangeArg) {
  const meta = MACRO_STEP_TYPE_OPTIONS.find((o) => o.type === step.type) || { argMode: "none" };
  if (meta.argMode === "none") {
    const sp = document.createElement("span");
    sp.className = "text-[10.5px] t-mute italic";
    sp.textContent = "(tanpa parameter)";
    return sp;
  }
  if (meta.argMode === "text" || meta.argMode === "grpmstr") {
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "inp inp-sm flex-1 min-w-[110px] font-mono text-[11px]";
    inp.placeholder = meta.argMode === "grpmstr" ? "beam:50 / par:100" : "lcol:Merah / stomp:all";
    inp.value = step.arg || "";
    inp.onchange = (e) => onChangeArg(e.target.value.trim());
    return inp;
  }
  const selEl = document.createElement("select");
  selEl.className = "inp inp-sm flex-1 min-w-[110px] text-[11px]";
  const addOpt = (v, t) => selEl.add(new Option(t, v));
  if (meta.argMode === "cue") {
    addOpt("", "-- Pilih Cue --");
    (state.cueBanks || []).forEach((bk) => (bk.buttons || []).forEach((b) => addOpt(b.id, `${bk.name}: ${b.name}`)));
  } else if (meta.argMode === "fxkind") {
    [["beam","Beam FX"],["par","Par FX"],["strobe","Strobe FX"],["chase","Chase"],["phaser","Phaser"],["pixelMap","2D Pixel Map"]].forEach(([v,t]) => addOpt(v, t));
  } else if (meta.argMode === "pospal") {
    addOpt("", "-- Pilih Pos Palette --");
    ((state.palettes && state.palettes.pos) || []).forEach((p) => addOpt(p.id, p.name));
  } else if (meta.argMode === "colpal") {
    addOpt("", "-- Pilih Color Palette --");
    ((state.palettes && state.palettes.col) || []).forEach((p) => addOpt(p.id, p.name));
  } else if (meta.argMode === "recipe") {
    [["A","Terapkan Recipe A"],["B","Terapkan Recipe B"],["AB","Split Recipe A|B"],["swap","Tukar Recipe A↔B"]].forEach(([v,t]) => addOpt(v, t));
  } else if (meta.argMode === "look") {
    [["mc","MC"],["foto","Foto"],["slow","Slow"],["mid","Asik/Mid"],["hype","Hype"],["park","Safe Park"],["clear","Lepas Look"]].forEach(([v,t]) => addOpt(v, t));
  } else if (meta.argMode === "freeze") {
    [["","Toggle Freeze"],["on","Aktifkan Freeze"],["off","Lepas Freeze"]].forEach(([v,t]) => addOpt(v, t));
  } else if (meta.argMode === "pixel") {
    addOpt("", "-- Pilih Pixel Preset --");
    (typeof getAllPixelMapPresets === "function" ? getAllPixelMapPresets() : []).forEach((p) => addOpt(p.id, p.name));
  } else if (meta.argMode === "phaser") {
    addOpt("", "-- Pilih Phaser Preset --");
    (typeof getAllPhaserPresets === "function" ? getAllPhaserPresets() : []).forEach((p) => addOpt(p.id, p.name));
  } else if (meta.argMode === "macro") {
    addOpt("", "-- Pilih Macro --");
    (state.macros || []).forEach((m) => { if (m.id !== _macroEditId) addOpt(m.id, m.name); });
  }
  selEl.value = step.arg || "";
  if (!(typeof liveLocked !== "undefined" && liveLocked) && selEl.value !== (step.arg || "") && selEl.options.length > 0) {
    step.arg = selEl.options[0].value;
    if (typeof persist === "function") persist();
  }
  selEl.onchange = (e) => onChangeArg(e.target.value);
  return selEl;
}

function openMacroMgrModal(editId = null) {
  const modal = $("#macroMgrModal");
  if (!modal) return;
  if (!Array.isArray(state.macros)) state.macros = [];
  _macroEditId = editId || (state.macros[0] ? state.macros[0].id : null);
  modal.classList.remove("hidden");
  renderMacroMgrModal();
}

function closeMacroMgrModal() {
  const modal = $("#macroMgrModal");
  if (modal) modal.classList.add("hidden");
}

function renderMacroMgrModal() {
  const listEl = $("#macroMgrList");
  const editEl = $("#macroMgrEditor");
  if (!listEl || !editEl) return;
  if (!Array.isArray(state.macros)) state.macros = [];

  listEl.innerHTML = "";
  if (!state.macros.length) {
    listEl.innerHTML = '<div class="text-[11px] t-mute text-center py-2">Belum ada Live Macro. Ketuk "+ Macro Baru" untuk membuat rangkaian aksi 1-ketuk.</div>';
  } else {
    state.macros.forEach((m) => {
      const row = document.createElement("div");
      const isSel = m.id === _macroEditId;
      row.className = "flex items-center gap-1.5 p-1.5 rounded-lg border t-line" + (isSel ? " border-cyan-400/70 bg-cyan-500/10" : " t-bg");
      const glyph = typeof getStageIconGlyph === "function" ? getStageIconGlyph(m.iconKey) : "";
      const btnSel = document.createElement("button");
      btnSel.type = "button";
      btnSel.className = "flex-1 text-left text-xs font-semibold truncate";
      btnSel.textContent = `${glyph || "⚡"} ${m.name} (${(m.steps || []).length} langkah)`;
      btnSel.onclick = () => { _macroEditId = m.id; renderMacroMgrModal(); };

      const btnRun = document.createElement("button");
      btnRun.type = "button";
      btnRun.className = "btn btn-xs btn-cyan no-pin";
      btnRun.textContent = "▶";
      btnRun.title = "Tes jalankan Macro ini sekarang";
      btnRun.onclick = () => { runLiveMacro(m.id); showToast(`⚡ Macro "${m.name}" dijalankan.`, "ok"); };

      const btnPin = document.createElement("button");
      btnPin.type = "button";
      btnPin.className = "btn btn-xs no-pin";
      btnPin.textContent = "📌";
      btnPin.title = "Sematkan ke halaman Tab Custom aktif";
      btnPin.onclick = () => { pinMacroToCustomBoard(m.id); };

      row.append(btnSel, btnRun, btnPin);
      listEl.appendChild(row);
    });
  }

  editEl.innerHTML = "";
  const cur = findLiveMacroById(_macroEditId);
  if (!cur) return;

  const top = document.createElement("div");
  top.className = "flex flex-wrap items-center gap-1.5";
  const nameInp = document.createElement("input");
  nameInp.type = "text"; nameInp.maxLength = 32;
  nameInp.className = "inp inp-sm flex-1 min-w-[130px] font-semibold";
  nameInp.value = cur.name;
  nameInp.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Macro")) { renderMacroMgrModal(); return; }
    pushUndo();
    cur.name = e.target.value.trim().slice(0, 32) || "Macro";
    persist(); renderMacroMgrModal(); renderCustomBoard();
  };
  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "btn btn-xs btn-danger no-pin";
  delBtn.textContent = "Hapus";
  delBtn.onclick = () => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Macro")) return;
    pushUndo();
    state.macros = state.macros.filter((x) => x.id !== cur.id);
    _macroEditId = state.macros[0] ? state.macros[0].id : null;
    persist(); renderMacroMgrModal(); renderCustomBoard();
  };
  top.append(nameInp, delBtn);

  // Halo + Ikon Visual (Fase 1)
  const visRow = document.createElement("div");
  visRow.className = "flex flex-wrap items-center gap-1.5 pt-1 border-t t-line text-[11px]";
  const hLbl = document.createElement("span");
  hLbl.className = "t-mute font-semibold";
  hLbl.textContent = "Halo:";
  visRow.appendChild(hLbl);
  if (typeof CUSTOM_TILE_COLORS !== "undefined" && Array.isArray(CUSTOM_TILE_COLORS)) {
    CUSTOM_TILE_COLORS.forEach((cObj) => {
      const cKey = cObj.key === "default" ? "" : cObj.key;
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "cue-halo-dot no-pin" + ((cur.haloColor || "") === cKey ? " is-picked" : "");
      dot.style.backgroundColor = cKey ? cObj.hex : "transparent";
      dot.onclick = () => {
        if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Macro")) return;
        cur.haloColor = cKey; persist(); renderMacroMgrModal(); renderCustomBoard();
      };
      visRow.appendChild(dot);
    });
  }
  const icoSel = document.createElement("select");
  icoSel.className = "inp inp-sm ml-auto text-[11px]";
  icoSel.style.minHeight = "24px";
  if (typeof STAGE_TILE_ICONS !== "undefined" && Array.isArray(STAGE_TILE_ICONS)) {
    STAGE_TILE_ICONS.forEach((ic) => icoSel.add(new Option(ic.glyph ? `${ic.glyph} ${ic.label}` : "Ikon: ⚡", ic.key)));
  }
  icoSel.value = cur.iconKey || "";
  icoSel.onchange = (e) => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Macro")) { renderMacroMgrModal(); return; }
    cur.iconKey = e.target.value; persist(); renderMacroMgrModal(); renderCustomBoard();
  };
  visRow.appendChild(icoSel);

  // Daftar Langkah
  const stepsWrap = document.createElement("div");
  stepsWrap.className = "space-y-1.5 pt-1 border-t t-line";
  (cur.steps || []).forEach((st, idx) => {
    const sRow = document.createElement("div");
    sRow.className = "flex flex-wrap items-center gap-1 p-1.5 rounded-lg t-bg border t-line";

    const typeSel = document.createElement("select");
    typeSel.className = "inp inp-sm text-[11px] font-semibold";
    typeSel.style.minHeight = "24px";
    MACRO_STEP_TYPE_OPTIONS.forEach((o) => typeSel.add(new Option(o.label, o.type)));
    typeSel.value = st.type;
    typeSel.onchange = (e) => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Langkah Macro")) { renderMacroMgrModal(); return; }
      st.type = e.target.value;
      st.arg = "";
      persist(); renderMacroMgrModal();
    };

    const argCtrl = _buildMacroArgControl(st, (val) => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Langkah Macro")) { renderMacroMgrModal(); return; }
      st.arg = val; persist();
    });

    const delWrap = document.createElement("label");
    delWrap.className = "inline-flex items-center gap-0.5 text-[10px] t-mute shrink-0";
    const dInp = document.createElement("input");
    dInp.type = "number"; dInp.min = "0"; dInp.max = "30000"; dInp.step = "50";
    dInp.className = "inp inp-sm w-14 font-mono text-center text-[10.5px]";
    dInp.style.minHeight = "24px";
    dInp.value = String(st.delayMs || 0);
    dInp.onchange = (e) => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Langkah Macro")) { renderMacroMgrModal(); return; }
      st.delayMs = Math.round(clamp(Number(e.target.value) || 0, 0, 30000)); persist();
    };
    delWrap.append(document.createTextNode("+"), dInp, document.createTextNode("ms"));

    const rmBtn = document.createElement("button");
    rmBtn.type = "button";
    rmBtn.className = "btn btn-xs btn-danger no-pin";
    rmBtn.textContent = "×";
    rmBtn.onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Langkah Macro")) return;
      pushUndo();
      cur.steps.splice(idx, 1);
      persist(); renderMacroMgrModal(); renderCustomBoard();
    };

    sRow.append(typeSel, argCtrl, delWrap, rmBtn);
    stepsWrap.appendChild(sRow);
  });

  const addStBtn = document.createElement("button");
  addStBtn.type = "button";
  addStBtn.className = "btn btn-xs btn-cyan w-full font-semibold no-pin";
  addStBtn.textContent = "+ Tambah Langkah Aksi";
  addStBtn.onclick = () => {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Tambah Langkah Macro")) return;
    if ((cur.steps || []).length >= 16) { showToast("Maksimal 16 langkah per Macro.", "warn"); return; }
    pushUndo();
    if (!Array.isArray(cur.steps)) cur.steps = [];
    cur.steps.push({ type: "cue_start", arg: "", delayMs: 0 });
    persist(); renderMacroMgrModal(); renderCustomBoard();
  };

  editEl.append(top, visRow, stepsWrap, addStBtn);
}

/* ============================================================================
   2. CONCERT SET LIST ENGINE (DAFTAR LAGU 1-KETUK · 0px SAAT KOSONG/TERTUTUP)
   ============================================================================ */
let _setListEditIdx = -1;

function ensureSetListState() {
  if (!state.setList || typeof state.setList !== "object") {
    state.setList = makeDefaultSetList();
  }
  if (!Array.isArray(state.setList.songs)) state.setList.songs = [];
  return state.setList;
}

function activateSetListSong(idx, opts = null) {
  const sl = ensureSetListState();
  if (!sl.songs.length) return false;
  const safeIdx = clamp(Math.round(Number(idx) || 0), 0, sl.songs.length - 1);
  const song = sl.songs[safeIdx];
  if (!song) return false;

  sl.activeIdx = safeIdx;
  sl.visible = true;

  // 1. Sync Master BPM jika diisi
  if (song.bpm !== null && song.bpm !== undefined && Number.isFinite(Number(song.bpm))) {
    const cleanBpm = Math.round(clamp(Number(song.bpm), 40, 240));
    state.bpm = cleanBpm;
    if ($("#bpmInput")) $("#bpmInput").value = String(cleanBpm);
  }

  // 2. Pindah Cue Bank dengan safe index clamping
  if (Number.isInteger(song.cueBankIdx) && song.cueBankIdx >= 0 && Array.isArray(state.cueBanks) && state.cueBanks.length) {
    const safeBankIdx = clamp(song.cueBankIdx, 0, state.cueBanks.length - 1);
    const targetBank = state.cueBanks[safeBankIdx];
    if (targetBank && targetBank.id) {
      state.activeCueBankId = targetBank.id;
      if (typeof renderCueList === "function") renderCueList();
    }
  }

  // 3. Pindah Halaman Custom dengan safe index clamping
  if (Number.isInteger(song.customPageIdx) && song.customPageIdx >= 0 && Array.isArray(state.customPages) && state.customPages.length) {
    const safePageIdx = clamp(song.customPageIdx, 0, state.customPages.length - 1);
    const targetPage = state.customPages[safePageIdx];
    if (targetPage && targetPage.id) {
      state.activeCustomPageId = targetPage.id;
      if (typeof renderCustomBoard === "function") renderCustomBoard();
    }
  }

  // 4. Trigger aksi pembuka opsional (Cue atau Live Macro via Direct API)
  const skipTrigger = !!(opts && opts.skipTrigger);
  if (!skipTrigger && song.triggerType && song.triggerId) {
    if (song.triggerType === "cue" && typeof startCueButton === "function") {
      if (typeof findCueButtonAnywhere === "function" && findCueButtonAnywhere(song.triggerId)) {
        startCueButton(song.triggerId, "button", 0);
      }
    } else if (song.triggerType === "macro") {
      runLiveMacro(song.triggerId);
    }
  }

  if (typeof syncMasterBarUI === "function") syncMasterBarUI();
  syncSetListNavBarUI();
  if (typeof persist === "function") persist();

  if (!(opts && opts.silent) && typeof showToast === "function") {
    const bpmTag = song.bpm ? ` · ${song.bpm} BPM` : "";
    const noteTag = song.notes ? ` — ${song.notes}` : "";
    showToast(`🎵 #${safeIdx + 1} ${song.title}${bpmTag}${noteTag}`, "ok");
  }
  return true;
}

function setListPrev() {
  const sl = ensureSetListState();
  if (!sl.songs.length) return false;
  const next = sl.activeIdx <= 0 ? (sl.songs.length - 1) : (sl.activeIdx - 1);
  return activateSetListSong(next);
}

function setListNext() {
  const sl = ensureSetListState();
  if (!sl.songs.length) return false;
  const next = (sl.activeIdx < 0 || sl.activeIdx + 1 >= sl.songs.length) ? 0 : (sl.activeIdx + 1);
  return activateSetListSong(next);
}

function setSetListBarVisible(vis) {
  const sl = ensureSetListState();
  sl.visible = sl.songs.length > 0 ? !!vis : false;
  syncSetListNavBarUI();
  persist();
}

function syncSetListNavBarUI() {
  const sl = ensureSetListState();
  const bar = $("#setListNavBar");
  if (!bar) return;
  const hasSongs = sl.songs.length > 0;
  const show = hasSongs && !!sl.visible;
  bar.classList.toggle("hidden", !show);
  if (!show) return;

  const idx = (sl.activeIdx >= 0 && sl.activeIdx < sl.songs.length) ? sl.activeIdx : 0;
  const song = sl.songs[idx];
  const titleEl = $("#setListNavTitle");
  if (titleEl && song) {
    const bpmTxt = song.bpm ? ` · ${song.bpm} BPM` : "";
    titleEl.textContent = `#${idx + 1}/${sl.songs.length} · ${song.title}${bpmTxt}`;
  }
  const noteEl = $("#setListNavNote");
  if (noteEl && song) {
    const hasNote = !!(song.notes && song.notes.trim());
    noteEl.classList.toggle("hidden", !hasNote);
    noteEl.textContent = hasNote ? ("📝 " + song.notes) : "";
  }
}

/* --- SET LIST CRUD MODAL UI --- */
function openSetListModal() {
  const modal = $("#setListModal");
  if (!modal) return;
  _setListEditIdx = -1;
  modal.classList.remove("hidden");
  renderSetListModal();
}

function closeSetListModal() {
  const modal = $("#setListModal");
  if (modal) modal.classList.add("hidden");
}

function _populateSetListFormSelects() {
  const bSel = $("#slFormBank");
  if (bSel) {
    bSel.innerHTML = "";
    bSel.add(new Option("-- Tidak ubah Bank --", "-1"));
    (state.cueBanks || []).forEach((bk, i) => bSel.add(new Option(`${i + 1}. ${bk.name}`, String(i))));
  }
  const pSel = $("#slFormPage");
  if (pSel) {
    pSel.innerHTML = "";
    pSel.add(new Option("-- Tidak ubah Halaman --", "-1"));
    (state.customPages || []).forEach((pg, i) => pSel.add(new Option(`${i + 1}. ${pg.name}`, String(i))));
  }
  const tSel = $("#slFormTrigger");
  if (tSel) {
    tSel.innerHTML = "";
    tSel.add(new Option("-- Tanpa Trigger Pembuka --", ""));
    (state.macros || []).forEach((m) => tSel.add(new Option(`⚡ Macro: ${m.name}`, "macro:" + m.id)));
    (state.cueBanks || []).forEach((bk) => {
      (bk.buttons || []).forEach((b) => tSel.add(new Option(`🎬 Cue: ${bk.name} / ${b.name}`, "cue:" + b.id)));
    });
  }
}

function _fillSetListForm(song) {
  _populateSetListFormSelects();
  if ($("#slFormTitle")) $("#slFormTitle").value = song ? (song.title || "") : "";
  if ($("#slFormBpm")) $("#slFormBpm").value = (song && song.bpm) ? String(song.bpm) : "";
  if ($("#slFormBank")) $("#slFormBank").value = song ? String(song.cueBankIdx ?? -1) : "-1";
  if ($("#slFormPage")) $("#slFormPage").value = song ? String(song.customPageIdx ?? -1) : "-1";
  if ($("#slFormTrigger")) $("#slFormTrigger").value = (song && song.triggerType && song.triggerId) ? `${song.triggerType}:${song.triggerId}` : "";
  if ($("#slFormNotes")) $("#slFormNotes").value = song ? (song.notes || "") : "";
  if ($("#btnSlFormSave")) $("#btnSlFormSave").textContent = _setListEditIdx >= 0 ? "💾 Simpan Perubahan" : "+ Tambah ke Set List";
}

function renderSetListModal() {
  const sl = ensureSetListState();
  const listEl = $("#setListSongList");
  const barChk = $("#chkSetListShowBar");
  if (barChk) barChk.checked = !!sl.visible;
  _fillSetListForm(_setListEditIdx >= 0 ? sl.songs[_setListEditIdx] : null);
  if (!listEl) return;

  listEl.innerHTML = "";
  if (!sl.songs.length) {
    listEl.innerHTML = '<div class="text-[11px] t-mute text-center py-3">Set List masih kosong. Tambahkan urutan lagu konser di formulir atas.</div>';
    return;
  }

  sl.songs.forEach((sg, i) => {
    const row = document.createElement("div");
    const isAct = i === sl.activeIdx;
    row.className = "p-2 rounded-xl border t-line space-y-1" + (isAct ? " border-amber-400/80 bg-amber-500/10" : " t-bg");
    const top = document.createElement("div");
    top.className = "flex items-center gap-1.5";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "btn btn-xs " + (isAct ? "btn-acc" : "btn-cyan") + " no-pin shrink-0";
    playBtn.textContent = isAct ? "▶ AKTIF" : `▶ #${i + 1}`;
    playBtn.onclick = () => { activateSetListSong(i); renderSetListModal(); };

    const info = document.createElement("div");
    info.className = "min-w-0 flex-1";
    const metaBits = [];
    if (sg.bpm) metaBits.push(sg.bpm + " BPM");
    if (sg.cueBankIdx >= 0 && state.cueBanks[sg.cueBankIdx]) metaBits.push("Bank: " + state.cueBanks[sg.cueBankIdx].name);
    if (sg.customPageIdx >= 0 && state.customPages[sg.customPageIdx]) metaBits.push("Hal: " + state.customPages[sg.customPageIdx].name);
    if (sg.triggerType === "macro") metaBits.push("⚡ Macro");
    else if (sg.triggerType === "cue") metaBits.push("🎬 Cue");
    const titleDiv = document.createElement("div");
    titleDiv.className = "text-xs font-bold truncate";
    titleDiv.textContent = sg.title;
    const metaDiv = document.createElement("div");
    metaDiv.className = "text-[10px] t-mute truncate";
    metaDiv.textContent = metaBits.join(" · ") || "Catatan panggung";
    info.append(titleDiv, metaDiv);

    const bUp = document.createElement("button");
    bUp.type = "button"; bUp.className = "btn btn-xs no-pin"; bUp.textContent = "▲";
    bUp.disabled = i === 0;
    bUp.onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Urutkan Set List")) return;
      pushUndo();
      const tmp = sl.songs[i - 1]; sl.songs[i - 1] = sl.songs[i]; sl.songs[i] = tmp;
      if (sl.activeIdx === i) sl.activeIdx = i - 1;
      else if (sl.activeIdx === i - 1) sl.activeIdx = i;
      if (_setListEditIdx === i) _setListEditIdx = i - 1;
      else if (_setListEditIdx === i - 1) _setListEditIdx = i;
      persist(); syncSetListNavBarUI(); renderSetListModal();
    };

    const bDn = document.createElement("button");
    bDn.type = "button"; bDn.className = "btn btn-xs no-pin"; bDn.textContent = "▼";
    bDn.disabled = i === sl.songs.length - 1;
    bDn.onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Urutkan Set List")) return;
      pushUndo();
      const tmp = sl.songs[i + 1]; sl.songs[i + 1] = sl.songs[i]; sl.songs[i] = tmp;
      if (sl.activeIdx === i) sl.activeIdx = i + 1;
      else if (sl.activeIdx === i + 1) sl.activeIdx = i;
      if (_setListEditIdx === i) _setListEditIdx = i + 1;
      else if (_setListEditIdx === i + 1) _setListEditIdx = i;
      persist(); syncSetListNavBarUI(); renderSetListModal();
    };

    const bEd = document.createElement("button");
    bEd.type = "button"; bEd.className = "btn btn-xs no-pin"; bEd.textContent = "✎";
    bEd.onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Edit Set List")) return;
      _setListEditIdx = i; renderSetListModal();
    };

    const bDel = document.createElement("button");
    bDel.type = "button"; bDel.className = "btn btn-xs btn-danger no-pin"; bDel.textContent = "×";
    bDel.onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Hapus Lagu Set List")) return;
      pushUndo();
      sl.songs.splice(i, 1);
      if (sl.activeIdx === i) sl.activeIdx = sl.songs.length ? Math.min(i, sl.songs.length - 1) : -1;
      else if (sl.activeIdx > i) sl.activeIdx--;
      if (!sl.songs.length) sl.visible = false;
      if (_setListEditIdx === i) _setListEditIdx = -1;
      else if (_setListEditIdx > i) _setListEditIdx--;
      persist(); syncSetListNavBarUI(); renderSetListModal();
    };

    top.append(playBtn, info, bUp, bDn, bEd, bDel);
    row.appendChild(top);
    if (sg.notes) {
      const n = document.createElement("div");
      n.className = "text-[10.5px] t-mute pl-1 truncate";
      n.textContent = "📝 " + sg.notes;
      row.appendChild(n);
    }
    listEl.appendChild(row);
  });
}

function saveSetListFormSong() {
  if (typeof guardLiveLocked === "function" && guardLiveLocked("Simpan Set List")) return;
  const sl = ensureSetListState();
  const title = ($("#slFormTitle") ? $("#slFormTitle").value : "").trim().slice(0, 48);
  if (!title) { showToast("Isi judul lagu terlebih dahulu.", "warn"); return; }
  const rawBpm = $("#slFormBpm") ? $("#slFormBpm").value.trim() : "";
  const bpm = rawBpm !== "" && Number.isFinite(Number(rawBpm)) ? Math.round(clamp(Number(rawBpm), 40, 240)) : null;
  const cueBankIdx = $("#slFormBank") ? Number($("#slFormBank").value) : -1;
  const customPageIdx = $("#slFormPage") ? Number($("#slFormPage").value) : -1;
  const rawTrig = $("#slFormTrigger") ? $("#slFormTrigger").value : "";
  let triggerType = "";
  let triggerId = "";
  if (rawTrig.startsWith("cue:")) { triggerType = "cue"; triggerId = rawTrig.slice(4); }
  else if (rawTrig.startsWith("macro:")) { triggerType = "macro"; triggerId = rawTrig.slice(6); }
  const notes = ($("#slFormNotes") ? $("#slFormNotes").value : "").trim().slice(0, 120);

  pushUndo();
  if (_setListEditIdx >= 0 && sl.songs[_setListEditIdx]) {
    Object.assign(sl.songs[_setListEditIdx], { title, bpm, cueBankIdx, customPageIdx, triggerType, triggerId, notes });
    _setListEditIdx = -1;
  } else {
    if (sl.songs.length >= 64) { showToast("Maksimal 64 lagu per Set List.", "warn"); return; }
    sl.songs.push({
      id: "song_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      title, bpm, cueBankIdx, customPageIdx, triggerType, triggerId, notes
    });
    if (sl.activeIdx < 0) sl.activeIdx = 0;
    sl.visible = true;
  }
  persist();
  syncSetListNavBarUI();
  renderSetListModal();
}

function bindFase4MacroSetListEvents() {
  if ($("#btnCustomMacroMgr")) $("#btnCustomMacroMgr").onclick = () => openMacroMgrModal();
  if ($("#btnCloseMacroMgr")) $("#btnCloseMacroMgr").onclick = closeMacroMgrModal;
  if ($("#btnMacroMgrNew")) {
    $("#btnMacroMgrNew").onclick = () => {
      if (typeof guardLiveLocked === "function" && guardLiveLocked("Buat Macro Baru")) return;
      if (!Array.isArray(state.macros)) state.macros = [];
      if (state.macros.length >= 32) { showToast("Maksimal 32 Live Macro.", "warn"); return; }
      pushUndo();
      const m = {
        id: "mac_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        name: "Macro " + (state.macros.length + 1),
        haloColor: "cyan",
        iconKey: "drop",
        steps: []
      };
      state.macros.push(m);
      _macroEditId = m.id;
      persist();
      renderMacroMgrModal();
    };
  }
  if ($("#btnMacroCancelAll")) $("#btnMacroCancelAll").onclick = () => cancelAllLiveMacros(false);

  if ($("#btnCueSetList")) $("#btnCueSetList").onclick = openSetListModal;
  if ($("#btnCustomSetList")) $("#btnCustomSetList").onclick = openSetListModal;
  if ($("#btnCloseSetList")) $("#btnCloseSetList").onclick = closeSetListModal;
  if ($("#btnSlFormSave")) $("#btnSlFormSave").onclick = saveSetListFormSong;
  if ($("#chkSetListShowBar")) {
    $("#chkSetListShowBar").onchange = (e) => setSetListBarVisible(e.target.checked);
  }
  if ($("#btnSetListPrev")) $("#btnSetListPrev").onclick = setListPrev;
  if ($("#btnSetListNext")) $("#btnSetListNext").onclick = setListNext;
  if ($("#btnSetListOpenFromBar")) $("#btnSetListOpenFromBar").onclick = openSetListModal;
  if ($("#btnSetListHideBar")) $("#btnSetListHideBar").onclick = () => setSetListBarVisible(false);
}

function initFase4MacroSetListUI() {
  bindFase4MacroSetListEvents();
  syncSetListNavBarUI();
}
