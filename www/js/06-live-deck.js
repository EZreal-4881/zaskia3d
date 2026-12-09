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

function applyQuickLook(lookKey) {
  const beams = getBeamIndicesSorted();
  if (!beams.length) { showToast("Tidak ada Beam di panggung.", "warn"); return; }
  const nowMs = activeNowMs || performance.now();

  // KLIK 2 PADA TOMBOL YANG SAMA -> OFF & OTOMATIS BALIK KE CUE / FX / FADER SEBELUMNYA!
  if (liveOverride.look === lookKey) {
    liveOverride.look = null;
    if (cueRunner && cueRunner.pausedByLook) {
      const pauseDur = Math.max(0, nowMs - cueRunner.lookPauseMs);
      cueRunner.stepT0Ms += pauseDur;
      cueRunner.lastBeatTickMs += pauseDur;
      cueRunner.pausedByLook = false;
    }
    syncLiveOverrideUI();
    showToast(`${LOOK_LABELS[lookKey] || lookKey} OFF — kembali ke kondisi sebelumnya.`);
    return;
  }

  // KLIK 1 (ON) atau pindah antar-Look -> Pause Cue sementara tanpa mereset Fader/FX/Cue!
  if (!liveOverride.look && cueRunner && !cueRunner.pausedByLook) {
    cueRunner.pausedByLook = true;
    cueRunner.lookPauseMs = nowMs;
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
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
  const col = (nm, fb) => (wheel.find((w) => w.name.toLowerCase() === nm) || { dmx: fb }).dmx;

  let colA = col("putih", 0), colB = col("kuning", 55);
  if (pairKey === "par_blue") { colA = col("putih", 0); colB = col("kuning", 55); }
  else if (pairKey === "par_red") { colA = col("cyan", 35); colB = col("putih", 0); }
  else if (pairKey === "par_purple") { colA = col("warm", 85); colB = col("putih", 0); }
  else if (pairKey === "par_green") { colA = col("pink", 65); colB = col("putih", 0); }
  else if (pairKey === "pure_white") { colA = col("putih", 0); colB = col("putih", 0); }
  else if (pairKey === "warm_gold") { colA = col("warm", 85); colB = col("kuning", 55); }

  const cols = {};
  beams.forEach((idx, r) => {
    const isOuter = (r === 0 || r === beams.length - 1);
    cols[idx] = isOuter ? colA : colB;
  });
  notifyAiOperatorOverride("pair:" + pairKey);
  liveOverride.color = { kind: "pair", key: pairKey, cols };
  syncLiveOverrideUI();
}

function applyBeamColorSplit(splitMode) {
  const beams = getBeamIndicesSorted();
  if (!beams.length) return;
  if (liveOverride.color && liveOverride.color.kind === "split" && liveOverride.color.key === splitMode) {
    liveOverride.color = null;
    syncLiveOverrideUI();
    return;
  }
  const cA = Number($("#splitColA").value || 0);
  const cB = Number($("#splitColB").value || 35);
  const cols = {};
  beams.forEach((idx, r) => {
    let useA = true;
    if (splitMode === "inout") useA = (r === 0 || r === beams.length - 1);
    else if (splitMode === "lr") useA = (r < beams.length / 2);
    else if (splitMode === "oddeven") useA = (r % 2 === 0);
    else useA = true;
    cols[idx] = useA ? cA : cB;
  });
  notifyAiOperatorOverride("split:" + splitMode);
  liveOverride.color = { kind: "split", key: splitMode, cols };
  syncLiveOverrideUI();
}

function renderSplitColorSelects() {
  const sA = $("#splitColA"), sB = $("#splitColB");
  if (!sA || !sB) return;
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
  const pA = sA.value, pB = sB.value;
  sA.innerHTML = ""; sB.innerHTML = "";
  wheel.forEach((slot) => {
    sA.add(new Option(slot.name, String(slot.dmx)));
    sB.add(new Option(slot.name, String(slot.dmx)));
  });
  sA.value = pA && Array.from(sA.options).some((o) => o.value === pA) ? pA : String(wheel[0].dmx);
  sB.value = pB && Array.from(sB.options).some((o) => o.value === pB) ? pB : String((wheel[3] || wheel[1] || wheel[0]).dmx);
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
  if (!beams.length) return;
  const wheel = state.profiles.beam.wheel || DEFAULT_BEAM_WHEEL;
  const c = (i) => wheel[i % wheel.length].dmx;

  const pools = {
    pelan: { pats: ["tiltwave", "skysearch", "circle", "fansweep"], cols: [[7, 3], [8, 0], [9, 7]], prism: [0, 45], gobo: [0, 40, 85], size: 28, chase: false },
    asik:  { pats: ["ballyhoo", "crowdscan", "fig8tilt", "vwing", "helix"], cols: [[0, 3], [0, 5], [1, 0], [9, 6]], prism: [45, 125], gobo: [40, 85, 130], size: 44, chase: false },
    hype:  { pats: ["flyout", "dropslam", "cancan", "beatkick", "crossx", "snap4"], cols: [[0, 1], [3, 0], [5, 1], [6, 3]], prism: [125, 210], gobo: [0, 130, 175], size: 58, chase: true }
  };
  const pool = pools[autoBusk.mood] || pools.asik;
  const idx = autoBusk.stepIdx++;

  state.pp.type = pool.pats[idx % pool.pats.length];
  state.pp.size = pool.size;
  state.pp.mirror = true;
  state.pp.spread = (idx % 2 === 0) ? 25 : 40;
  patTargets = beams;

  const pair = pool.cols[idx % pool.cols.length];
  const prismVal = pool.prism[idx % pool.prism.length];
  const goboVal = pool.gobo[idx % pool.gobo.length];
  beams.forEach((bi, r) => {
    const f = state.fx[bi];
    f.dim = 240;
    f.col = (r === 0 || r === beams.length - 1) ? c(pair[0]) : c(pair[1]);
    f.prism = prismVal;
    f.prot = prismVal > 0 ? 75 : 0;
    f.gobo = goboVal;
  });

  if (pool.chase) {
    state.chase.target = "beam";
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

  const prof = state.profiles.beam;
  if (!prof.offs[key] || prof.offs[key] <= 0) {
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

