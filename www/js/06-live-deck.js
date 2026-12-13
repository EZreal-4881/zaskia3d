"use strict";
/* ============================================================================
   Zaskia3D — 06-live-deck.js: Live Show Deck: Quick Look, Contrast Pairs, 4-Beam Split, Auto-Busk & Safe Cmd
   ============================================================================ */

/* ============================================================================
   12. LIVE SHOW DECK: LOOK INSTAN, CONTRAST, 4-BEAM SPLIT, AUTO-BUSK, MIC BEAT,
       SAFE LAMP/RESET HOLD & MUSIC ANALYZER AUTO-SHOW
   ============================================================================ */

const LOOK_LABELS = {
  mc: "MC / Sambutan",
  foto: "Foto / Cerah",
  slow: "Slow Galau",
  mid: "Asik / Mid",
  hype: "Hype / Drop",
  park: "Safe Park (Dim 0)"
};

function syncLiveOverrideUI() {
  const lk = liveOverride.look;
  $$(".quick-look").forEach((b) => {
    const on = b.dataset.look === lk;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  const lkSt = $("#liveLookStatus");
  if (lkSt) lkSt.textContent = lk ? `AKTIF: ${LOOK_LABELS[lk] || lk} (klik lagi = balik)` : "Siap Live";
  const lkBadge = $("#lookOverrideBadge");
  if (lkBadge) {
    lkBadge.classList.toggle("hidden", !lk);
    if (lk) lkBadge.textContent = "LOOK: " + (LOOK_LABELS[lk] || lk).toUpperCase();
  }

  const co = liveOverride.color;
  $$(".contrast-pair").forEach((b) => {
    const on = !!(co && co.kind === "pair" && co.key === b.dataset.pair);
    b.classList.toggle("is-toggle-on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  $$(".beam-split").forEach((b) => {
    const on = !!(co && co.kind === "split" && co.key === b.dataset.split);
    b.classList.toggle("is-toggle-cyan", on);
    b.setAttribute("aria-pressed", String(on));
  });
  const colSt = $("#colorOverrideStatus");
  if (colSt) colSt.textContent = co ? "Warna aktif (klik lagi = balik)" : "";

  syncCustomBoardActiveStates();
}

function clearLiveLookOverride(showMsg = false) {
  if (!liveOverride.look) return;
  const prevKey = liveOverride.look;
  const nowMs = activeNowMs || performance.now();
  liveOverride.look = null;
  cueSlots.forEach((sl) => {
    if (sl && sl.pausedByLook) {
      if (!sl.paused) {
        const pauseDur = Math.max(0, nowMs - sl.lookPauseMs);
        sl.stepT0Ms += pauseDur;
        sl.lastBeatTickMs += pauseDur;
      }
      sl.pausedByLook = false;
    }
  });
  syncLiveOverrideUI();
  if (showMsg) showToast(`${LOOK_LABELS[prevKey] || prevKey} OFF — kembali ke kondisi sebelumnya.`);
}

function applyQuickLook(lookKey) {
  const beams = getBeamIndicesSorted();
  if (lookKey === "park" && !beams.length) { showToast("Tidak ada Beam di panggung.", "warn"); return; }
  if (!state.fx.length) { showToast("Tidak ada lampu di panggung.", "warn"); return; }
  const nowMs = activeNowMs || performance.now();

  // KLIK 2 PADA TOMBOL YANG SAMA -> OFF & OTOMATIS BALIK KE CUE / FX / FADER SEBELUMNYA!
  if (liveOverride.look === lookKey) {
    clearLiveLookOverride(true);
    return;
  }

  // KLIK 1 (ON) atau pindah antar-Look -> Pause Cue sementara tanpa mereset Fader/FX/Cue!
  if (!liveOverride.look && cueSlots.length) {
    cueSlots.forEach((sl) => {
      if (sl && !sl.pausedByLook) {
        sl.pausedByLook = true;
        sl.lookPauseMs = nowMs;
      }
    });
  }
  notifyAiOperatorOverride("look:" + lookKey);
  liveOverride.look = lookKey;
  liveOverride.lookT0Sec = activeNowSec;
  syncLiveOverrideUI();
}

function applyContrastPair(pairKey) {
  const beams = getBeamIndicesSorted();
  if (!beams.length) return;
  if (liveOverride.color && liveOverride.color.kind === "pair" && liveOverride.color.key === pairKey) {
    liveOverride.color = null;
    syncLiveOverrideUI();
    return;
  }
  let nameA = "putih", nameB = "kuning";
  if (pairKey === "par_blue") { nameA = "putih"; nameB = "kuning"; }
  else if (pairKey === "par_red") { nameA = "cyan"; nameB = "putih"; }
  else if (pairKey === "par_purple") { nameA = "warm"; nameB = "putih"; }
  else if (pairKey === "par_green") { nameA = "pink"; nameB = "putih"; }
  else if (pairKey === "pure_white") { nameA = "putih"; nameB = "putih"; }
  else if (pairKey === "warm_gold") { nameA = "warm"; nameB = "kuning"; }

  const cols = {};
  beams.forEach((idx, r) => {
    const isOuter = (r === 0 || r === beams.length - 1);
    const nm = isOuter ? nameA : nameB;
    const rgbw = mapColorNameToRgbw(nm);
    cols[idx] = { name: nm, rgb: rgbw.slice(0, 3), w: rgbw[3] };
  });
  notifyAiOperatorOverride("pair:" + pairKey);
  liveOverride.color = { kind: "pair", key: pairKey, cols };
  syncLiveOverrideUI();
}

function getSplitTargetIndices() {
  const selEl = $("#splitTargetSel");
  const mode = selEl ? selEl.value : "beam";
  if (mode && mode.startsWith("grp:")) {
    const grp = (state.customGroups || []).find((g) => g.id === mode.slice(4));
    if (grp) return grp.indices.filter((i) => state.fx[i]).sort((a, b) => state.fx[a].x - state.fx[b].x || a - b);
  }
  if (mode === "all") return state.fx.map((f, i) => ({ f, i })).sort((a, b) => a.f.x - b.f.x || a.i - b.i).map((o) => o.i);
  if (mode === "par") return state.fx.map((f, i) => ({ f, i })).filter(({ f }) => f.type === "par").sort((a, b) => a.f.x - b.f.x || a.i - b.i).map((o) => o.i);
  if (mode === "strobe") return state.fx.map((f, i) => ({ f, i })).filter(({ f }) => f.type === "strobe").sort((a, b) => a.f.x - b.f.x || a.i - b.i).map((o) => o.i);
  return getBeamIndicesSorted();
}

function applyBeamColorSplit(splitMode) {
  const targets = getSplitTargetIndices();
  if (!targets.length) { showToast("Tidak ada lampu di target Split Warna.", "warn"); return; }
  if (liveOverride.color && liveOverride.color.kind === "split" && liveOverride.color.key === splitMode) {
    liveOverride.color = null;
    syncLiveOverrideUI();
    return;
  }
  const sA = $("#splitColA"), sB = $("#splitColB");
  const nameA = (sA && sA.value) || "Putih";
  const nameB = (sB && sB.value) || "Cyan";
  const rgbwA = mapColorNameToRgbw(nameA);
  const rgbwB = mapColorNameToRgbw(nameB);
  const cols = {};
  targets.forEach((idx, r) => {
    let useA = true;
    if (splitMode === "inout") useA = (r === 0 || r === targets.length - 1);
    else if (splitMode === "lr") useA = (r < targets.length / 2);
    else if (splitMode === "oddeven") useA = (r % 2 === 0);
    else useA = true;
    const nm = useA ? nameA : nameB;
    const rw = useA ? rgbwA : rgbwB;
    cols[idx] = { name: nm, rgb: rw.slice(0, 3), w: rw[3] };
  });
  notifyAiOperatorOverride("split:" + splitMode);
  liveOverride.color = { kind: "split", key: splitMode, cols };
  syncLiveOverrideUI();
}

function renderSplitColorSelects() {
  const sA = $("#splitColA"), sB = $("#splitColB");
  if (sA && sB) {
    const wheel = DEFAULT_BEAM_WHEEL;
    const pA = sA.value, pB = sB.value;
    sA.innerHTML = ""; sB.innerHTML = "";
    wheel.forEach((slot) => {
      sA.add(new Option(slot.name, slot.name));
      sB.add(new Option(slot.name, slot.name));
    });
    sA.value = pA && Array.from(sA.options).some((o) => o.value === pA) ? pA : wheel[0].name;
    sB.value = pB && Array.from(sB.options).some((o) => o.value === pB) ? pB : (wheel[3] || wheel[1] || wheel[0]).name;
  }
  const tSel = $("#splitTargetSel");
  if (tSel) {
    const prev = tSel.value || "beam";
    tSel.innerHTML = "";
    tSel.add(new Option("Beam", "beam"));
    tSel.add(new Option("Semua", "all"));
    tSel.add(new Option("Par LED", "par"));
    tSel.add(new Option("Strobe", "strobe"));
    (state.customGroups || []).forEach((g) => tSel.add(new Option("★ " + g.name, "grp:" + g.id)));
    tSel.value = Array.from(tSel.options).some((o) => o.value === prev) ? prev : "beam";
  }
}

// Auto-Busk Engine
function syncAutoBuskUI() {
  const btn = $("#btnAutoBusk");
  if (btn) {
    btn.textContent = autoBusk.active ? "■ Stop Auto-Busk" : "▶ Auto-Busk";
    btn.setAttribute("aria-pressed", String(autoBusk.active));
  }
  const b = $("#buskBadge");
  if (b) b.classList.toggle("hidden", !autoBusk.active);
  syncCustomBoardActiveStates();
}

function tickAutoBusk(nowMs) {
  if (!autoBusk.active || testRaw.active) return;
  const beatMs = 60000 / clamp(state.bpm, 40, 240);
  const stepMs = beatMs * (autoBusk.beats || 16);
  if (nowMs - autoBusk.lastStepMs < stepMs) return;
  autoBusk.lastStepMs = nowMs;

  const beams = getBeamIndicesSorted();
  if (!state.fx.length) return;
  const refWheel = DEFAULT_BEAM_WHEEL;
  const slotOf = (i) => refWheel[i % refWheel.length];

  const pools = {
    pelan: { pats: ["tiltwave", "skysearch", "circle", "fansweep"], cols: [[7, 3], [8, 0], [9, 7]], prism: [0, 45], gobo: [0, 40, 85], size: 28, chase: false },
    asik:  { pats: ["ballyhoo", "crowdscan", "fig8tilt", "vwing", "helix"], cols: [[0, 3], [0, 5], [1, 0], [9, 6]], prism: [45, 125], gobo: [40, 85, 130], size: 44, chase: false },
    hype:  { pats: ["flyout", "dropslam", "cancan", "beatkick", "crossx", "snap4"], cols: [[0, 1], [3, 0], [5, 1], [6, 3]], prism: [125, 210], gobo: [0, 130, 175], size: 58, chase: true }
  };
  const pool = pools[autoBusk.mood] || pools.asik;
  const idx = autoBusk.stepIdx++;

  if (beams.length) {
    state.pp.type = pool.pats[idx % pool.pats.length];
    state.pp.size = pool.size;
    state.pp.mirror = true;
    state.pp.spread = (idx % 2 === 0) ? 25 : 40;
    patTargets = beams;
  }

  const pair = pool.cols[idx % pool.cols.length];
  const slotA = slotOf(pair[0]), slotB = slotOf(pair[1]);
  const prismVal = pool.prism[idx % pool.prism.length];
  const goboVal = pool.gobo[idx % pool.gobo.length];
  beams.forEach((bi, r) => {
    const f = state.fx[bi];
    const prof = getFixtureProfile(f);
    if (prof && prof.followLookAi === false) return;
    const sl = (r === 0 || r === beams.length - 1) ? slotA : slotB;
    f.dim = 240;
    f.col = mapColorNameToFixtureDmx(sl.name, prof, sl.dmx);
    f.prism = prismVal;
    f.prot = prismVal > 0 ? 75 : 0;
    f.gobo = goboVal;
  });

  // Ikut kendalikan Par LED & Strobe jika sakelar followLookAi aktif
  state.fx.forEach((f, fi) => {
    if (f.type === "beam") return;
    const prof = getFixtureProfile(f);
    if (prof && prof.followLookAi === false) return;
    const sl = (fi % 2 === 0) ? slotA : slotB;
    if (f.type === "par") {
      f.dim = autoBusk.mood === "pelan" ? 175 : 235;
      f.r = sl.rgb[0]; f.g = sl.rgb[1]; f.b = sl.rgb[2];
      f.w = sl.name === "Putih" ? 200 : (sl.name === "Warm" ? 140 : 0);
      f.strobe = 0;
    } else if (f.type === "strobe") {
      f.macro = 0;
      if (autoBusk.mood === "hype") {
        f.dim = 220; f.r = sl.rgb[0]; f.g = sl.rgb[1]; f.b = sl.rgb[2]; f.w = 0; f.strobe = 120;
      } else if (autoBusk.mood === "asik") {
        f.dim = 135; f.r = sl.rgb[0]; f.g = sl.rgb[1]; f.b = sl.rgb[2]; f.w = 0; f.strobe = 0;
      } else {
        f.dim = 0; f.strobe = 0;
      }
    }
  });

  if (pool.chase) {
    state.chase.target = state.fx.some((f) => f.type !== "beam") ? "all" : "beam";
    state.chase.dimMode = (idx % 2 === 0) ? "wings_out" : "odd_even";
    chaseRunning = true;
  } else {
    chaseRunning = false;
  }

  syncPatternUI();
  syncChaseUI();
  syncFadersAndRig();
  syncLiveQuickButtons();
}

// Live Mic Beat Pro (Isolasi Bass 40-150Hz Anti-MC, Auto-Gain, Divider, Silent Hold & Auto-BPM)

// Safe Hold 3s Lamp ON / Lamp OFF / Motor Reset (Redsun Beam 271)
function triggerSafeBeamCmd(cmd) {
  let key = "lamp", val = 200, label = "Lamp ON";
  if (cmd === "lamp_on") { key = "lamp"; val = 200; label = "Lamp ON (DMX 200)"; }
  else if (cmd === "lamp_off") { key = "lamp"; val = 100; label = "Lamp OFF (DMX 100)"; }
  else { key = "reset"; val = 200; label = "Motor Reset (DMX 200)"; }

  const anyHas = state.fx.some((f) => f.type === "beam" && (getFixtureProfile(f).offs[key] || 0) > 0);
  if (!anyHas) {
    showToast(`Channel ${CHANNEL_LABELS[key]} sedang nonaktif (0) di profil Beam.`, "warn");
    return;
  }
  safeCmdOverride = {
    active: true,
    key,
    value: val,
    untilMs: (activeNowMs || performance.now()) + 5000,
    label
  };
  showToast(`⚡ Mengirim ${label} selama 5 detik (otomatis kembali ke 0)...`, "ok");
}

function tickSafeCmd(nowMs) {
  const st = $("#safeCmdStatus");
  if (!safeCmdOverride.active) {
    if (st && st.textContent !== "Standby") st.textContent = "Standby";
    return;
  }
  const rem = Math.max(0, (safeCmdOverride.untilMs - nowMs) / 1000);
  if (rem <= 0) {
    safeCmdOverride.active = false;
    if (st) st.textContent = "Standby";
    showToast(`${safeCmdOverride.label} selesai — DMX kembali ke 0.`, "ok");
  } else if (st) {
    st.textContent = `${safeCmdOverride.label} · ${rem.toFixed(1)}s`;
  }
}

