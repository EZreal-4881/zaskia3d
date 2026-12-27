"use strict";
/* ============================================================================
   Zaskia3D — 08-ai-director.js: AI Auto-Director Pro (v7.2.2)
   - Kunci Fase Manual (AUTO / Intro / Build / Reff-Drop / Break / MC / Standby)
   - 3 Pengaman Co-Pilot Baru (Auto-Freeze default OFF, Auto-Standby, Auto-BPM)
   - Panel Tuning Parameter Lengkap + 3 Preset Cepat (Indoor / Lapangan / MP3)
   - Kalibrasi Ruangan Fleksibel (<= 30 dtk, klik selesai kapan saja + anti-lonjakan)
   - Optimasi Tanpa Throttle FFT (60 FPS penuh): Cache Per-Frame, Smooth Start, &
     Dukungan Penuh Cue Tag AI (Beam + RGBW Par/Strobe + Dynamic FX)
   - Fix AI Hybrid Online (genre->profil, Mood vs Mood+Profil, TTL 120s, patuh kunci fase)
   ============================================================================ */

const HYBRID_HINT_TTL_MS = 120000;

const AI_TUNING_PRESETS = {
  indoor: {
    label: "Indoor / Mic Dekat",
    audioGain: 0.85,
    dropBassMin: 0.40,
    dropRatio: 1.40,
    calmRelease: 0.86,
    phaseLockSec: 7,
    patternLockSec: 8,
    standbySec: 5,
    mcHoldSec: 3.2,
    speedScale: 0.95,
    sizeScale: 0.95,
    crossfadeMs: 550,
    slowBalladOverride: true,
    fatigueAutoRest: true
  },
  lapangan: {
    label: "Lapangan / Sound Keras",
    audioGain: 0.70,
    dropBassMin: 0.44,
    dropRatio: 1.32,
    calmRelease: 0.88,
    phaseLockSec: 6,
    patternLockSec: 8,
    standbySec: 6,
    mcHoldSec: 3.8,
    speedScale: 1.05,
    sizeScale: 1.05,
    crossfadeMs: 450,
    slowBalladOverride: false,
    fatigueAutoRest: true
  },
  mp3: {
    label: "Lagu Internal MP3",
    audioGain: 1.15,
    dropBassMin: 0.30,
    dropRatio: 1.24,
    calmRelease: 0.84,
    phaseLockSec: 6,
    patternLockSec: 8,
    standbySec: 4,
    mcHoldSec: 3.5,
    speedScale: 1.0,
    sizeScale: 1.0,
    crossfadeMs: 500,
    slowBalladOverride: true,
    fatigueAutoRest: true
  }
};

const AI_DNA_PROFILES = {
  formal: {
    label: "Formal",
    speedMul: 0.55,
    sizeScale: 0.65,
    allowStrobe: false,
    allowDropFlash: false,
    prismChance: 0.22,
    mcHoldMs: 3200,
    mcRatioMul: 0.92,
    patterns: {
      intro: ["tiltwave", "skysearch", "fansweep"],
      build: ["fansweep", "circle", "helix"],
      drop:  ["ballyhoo", "fansweep", "circle", "vwing"],
      break: ["skysearch"]
    },
    palettes: [
      { id: "warm_white", a: "Warm",  b: "Putih",  split: "inout" },
      { id: "blue_white", a: "Biru",  b: "Putih",  split: "inout" },
      { id: "gold_warm",  a: "Kuning",b: "Warm",   split: "lr"    },
      { id: "cyan_blue",  a: "Cyan",  b: "Biru",   split: "inout" }
    ]
  },
  akustik: {
    label: "Akustik",
    speedMul: 0.80,
    sizeScale: 0.80,
    allowStrobe: false,
    allowDropFlash: false,
    prismChance: 0.40,
    mcHoldMs: 4800,
    mcRatioMul: 1.25,
    patterns: {
      intro: ["tiltwave", "fansweep", "skysearch"],
      build: ["helix", "fig8tilt", "vwing"],
      drop:  ["ballyhoo", "fig8tilt", "crowdscan", "vwing"],
      break: ["tiltwave"]
    },
    palettes: [
      { id: "amber_blue", a: "Kuning",b: "Biru",   split: "inout" },
      { id: "warm_purp",  a: "Warm",  b: "Ungu",   split: "lr"    },
      { id: "cyan_white", a: "Cyan",  b: "Putih",  split: "inout" },
      { id: "pink_blue",  a: "Pink",  b: "Biru",   split: "oddeven" }
    ]
  },
  koplo: {
    label: "Koplo",
    speedMul: 1.15,
    sizeScale: 1.0,
    allowStrobe: false,
    allowDropFlash: true,
    prismChance: 0.72,
    mcHoldMs: 3500,
    mcRatioMul: 1.0,
    patterns: {
      intro: ["tiltwave", "skysearch", "fansweep", "circle"],
      build: ["helix", "vwing", "crossx", "crowdscan"],
      drop:  ["flyout", "dropslam", "cancan", "ballyhoo", "fig8tilt", "beatkick"],
      break: ["skysearch"]
    },
    palettes: [
      { id: "red_white",  a: "Merah", b: "Putih",  split: "oddeven" },
      { id: "cyan_pink",  a: "Cyan",  b: "Pink",   split: "inout"   },
      { id: "yel_blue",   a: "Kuning",b: "Biru",   split: "lr"      },
      { id: "white_cyan", a: "Putih", b: "Cyan",   split: "oddeven" },
      { id: "org_purp",   a: "Oranye",b: "Ungu",   split: "inout"   }
    ]
  },
  party: {
    label: "Party/DJ",
    speedMul: 1.45,
    sizeScale: 1.15,
    allowStrobe: true,
    allowDropFlash: true,
    prismChance: 0.85,
    mcHoldMs: 3500,
    mcRatioMul: 1.05,
    patterns: {
      intro: ["skysearch", "circle", "fansweep"],
      build: ["helix", "crossx", "snap2", "vwing"],
      drop:  ["flyout", "dropslam", "snap4", "cancan", "beatkick", "fig8tilt"],
      break: ["skysearch"]
    },
    palettes: [
      { id: "cyan_pink",  a: "Cyan",  b: "Pink",   split: "oddeven" },
      { id: "red_white",  a: "Merah", b: "Putih",  split: "inout"   },
      { id: "grn_pink",   a: "Hijau", b: "Pink",   split: "oddeven" },
      { id: "purp_cyan",  a: "Ungu",  b: "Cyan",   split: "lr"      },
      { id: "yel_red",    a: "Kuning",b: "Merah",  split: "inout"   }
    ]
  }
};

// Markov Transition Probability Map (anti-monoton antar-pola)
const AI_MARKOV_MAP = {
  tiltwave:  { fansweep: 0.45, skysearch: 0.30, circle: 0.25 },
  skysearch: { tiltwave: 0.40, fansweep: 0.35, circle: 0.25 },
  fansweep:  { ballyhoo: 0.40, fig8tilt: 0.30, tiltwave: 0.30 },
  circle:    { fansweep: 0.35, helix: 0.35, ballyhoo: 0.30 },
  helix:     { vwing: 0.40, crossx: 0.35, crowdscan: 0.25 },
  crossx:    { fansweep: 0.45, fig8tilt: 0.30, vwing: 0.25 },
  vwing:     { ballyhoo: 0.40, flyout: 0.35, crossx: 0.25 },
  ballyhoo:  { flyout: 0.35, fig8tilt: 0.35, cancan: 0.30 },
  fig8tilt:  { ballyhoo: 0.35, dropslam: 0.35, crowdscan: 0.30 },
  flyout:    { dropslam: 0.35, cancan: 0.35, beatkick: 0.30 },
  dropslam:  { flyout: 0.35, snap4: 0.35, cancan: 0.30 },
  cancan:    { flyout: 0.35, ballyhoo: 0.35, beatkick: 0.30 },
  beatkick:  { flyout: 0.40, dropslam: 0.35, snap4: 0.25 },
  snap4:     { flyout: 0.40, dropslam: 0.35, cancan: 0.25 },
  crowdscan: { ballyhoo: 0.40, fig8tilt: 0.35, vwing: 0.25 }
};

function getAiTuning() {
  if (!state.aiDirector.tuning || typeof state.aiDirector.tuning !== "object") {
    state.aiDirector.tuning = makeDefaultAiTuning();
  }
  return state.aiDirector.tuning;
}

function getActiveHybridHint(nowMs = activeNowMs || performance.now()) {
  const h = aiDir.hybridHint;
  if (!h) return null;
  if (h.atMs && (nowMs - h.atMs) > HYBRID_HINT_TTL_MS) {
    aiDir.hybridHint = null;
    return null;
  }
  return h;
}

function mapHybridGenreToProfile(genreRaw) {
  const g = String(genreRaw || "").toLowerCase().trim();
  if (g === "koplo" || g === "dangdut") return "koplo";
  if (g === "dj" || g === "edm" || g === "party" || g === "remix") return "party";
  if (g === "akustik" || g === "acoustic" || g === "band") return "akustik";
  if (g === "formal" || g === "pop" || g === "ballad" || g === "slow") return "formal";
  return "";
}

function getAiDna() {
  const cfg = state.aiDirector || {};
  const hint = getActiveHybridHint();
  if (cfg.hybridEnabled && cfg.hybridApplyProfile && hint && hint.profile && AI_DNA_PROFILES[hint.profile]) {
    return AI_DNA_PROFILES[hint.profile];
  }
  const key = cfg.profile || "koplo";
  return AI_DNA_PROFILES[key] || AI_DNA_PROFILES.koplo;
}

function getAiTempoZone() {
  const bpm = aiDir.estBpm || state.bpm || 120;
  return bpm < 115 ? "slow" : "fast";
}

function isAiSlowBalladOverride() {
  const tun = getAiTuning();
  if (tun.slowBalladOverride === false) return false;
  if (aiDir.manualPhase) return false; // Kunci fase manual tidak pernah diturunkan oleh Slow Ballad Override
  const prof = (state.aiDirector && state.aiDirector.profile) || "koplo";
  if (prof !== "koplo" && prof !== "party") return false;
  const bpm = aiDir.estBpm || state.bpm || 120;
  return bpm < 100 && aiDir.longEnergy < 0.22;
}

function getAiWheelDmxByName(name, fallback = 0, profOrFx = null) {
  return mapColorNameToFixtureDmx(name, profOrFx, fallback);
}

function getAiRlScore(profile, phase, key) {
  const root = state.aiDirector.rlScores || {};
  const zoneKey = `${profile}:${getAiTempoZone()}`;
  const vZone = root[zoneKey] && root[zoneKey][phase] && root[zoneKey][phase][key];
  if (Number.isFinite(Number(vZone))) return clamp(Number(vZone), 0.2, 5.0);
  const vBase = root[profile] && root[profile][phase] && root[profile][phase][key];
  return Number.isFinite(Number(vBase)) ? clamp(Number(vBase), 0.2, 5.0) : 1.0;
}

function adjustAiRlScore(profile, phase, key, delta) {
  if (!key) return;
  if (!state.aiDirector.rlScores || typeof state.aiDirector.rlScores !== "object") state.aiDirector.rlScores = {};
  const root = state.aiDirector.rlScores;
  const zoneKey = `${profile}:${getAiTempoZone()}`;
  [zoneKey, profile].forEach((bucket, bIdx) => {
    if (!root[bucket]) root[bucket] = {};
    if (!root[bucket][phase]) root[bucket][phase] = {};
    const cur = Number.isFinite(Number(root[bucket][phase][key])) ? Number(root[bucket][phase][key]) : 1.0;
    const step = bIdx === 0 ? delta : delta * 0.45;
    root[bucket][phase][key] = Number(clamp(cur + step, 0.2, 5.0).toFixed(2));
  });
  persist();
  updateAiRlStatsUI();
}

function rewardOrPenalizeCurrentAiBundle(delta) {
  const prof = state.aiDirector.profile;
  const ph = aiDir.phase;
  if (aiDir.currentItemKey) adjustAiRlScore(prof, ph, aiDir.currentItemKey, delta);
  if (aiDir.currentPaletteKey) adjustAiRlScore(prof, ph, aiDir.currentPaletteKey, delta * 0.75);
  if (aiDir.currentGoboKey) adjustAiRlScore(prof, ph, aiDir.currentGoboKey, delta * 0.6);
}

function countAiRlEntries() {
  const root = (state.aiDirector && state.aiDirector.rlScores) || {};
  let total = 0;
  Object.values(root).forEach((phMap) => {
    if (!phMap || typeof phMap !== "object") return;
    Object.values(phMap).forEach((itemMap) => {
      if (itemMap && typeof itemMap === "object") total += Object.keys(itemMap).length;
    });
  });
  return total;
}

function updateAiRlStatsUI() {
  const el = $("#aiRlStats");
  if (!el) return;
  const nfPct = Math.round(((state.aiDirector && state.aiDirector.noiseFloor) || 0.04) * 100);
  const zoneLbl = getAiTempoZone() === "slow" ? "Slow" : "Fast";
  el.textContent = `Memori AI: ${countAiRlEntries()} (${zoneLbl}) · Noise: ${nfPct}%`;
}

function notifyAiOperatorOverride(actionTag) {
  if (!aiDir.active || !aiDir.currentItemKey) return;
  const nowMs = activeNowMs || performance.now();
  if ((nowMs - aiDir.choiceStartedMs) < 2200) {
    rewardOrPenalizeCurrentAiBundle(-0.35);
    if (actionTag && actionTag.startsWith("cuebtn:")) {
      adjustAiRlScore(state.aiDirector.profile, aiDir.phase, actionTag, +0.35);
    }
  }
}

function getTaggedCueButtonsForPhase(phase) {
  const res = [];
  (state.cueBanks || []).forEach((bk) => {
    (bk.buttons || []).forEach((btn) => {
      if (btn.aiTag === phase) res.push(btn);
    });
  });
  return res;
}

function getPaletteMoodBonus(pal) {
  if (!pal) return 1.0;
  const names = `${pal.a} ${pal.b}`.toLowerCase();
  const isWarm = /(warm|biru|ungu|oranye|orange|amber)/.test(names);
  const isBright = /(putih|cyan|merah|pink|kuning|hijau)/.test(names);
  let mul = 1.0;
  if (aiDir.spectralCentroidHz < 950 && isWarm) mul *= 1.32;
  else if (aiDir.spectralCentroidHz > 1450 && isBright) mul *= 1.32;
  const hint = getActiveHybridHint();
  if (hint && hint.mood) {
    const hm = hint.mood;
    if ((hm === "warm" || hm === "chill") && isWarm) mul *= 1.45;
    if ((hm === "bright" || hm === "hype") && isBright) mul *= 1.45;
  }
  return mul;
}

function pickWeightedCandidate(candidates, profile, phase, prevKey) {
  if (!candidates.length) return null;
  const markovRow = AI_MARKOV_MAP[aiDir.currentPattern] || {};
  const scored = candidates.map((c) => {
    let w = getAiRlScore(profile, phase, c.key);
    if (c.kind === "pat" && markovRow[c.val]) w *= (1.0 + markovRow[c.val] * 1.4);
    if (c.kind === "pal" && c.palObj) w *= getPaletteMoodBonus(c.palObj);
    if (c.key === prevKey && candidates.length > 1) w *= 0.12;
    if (c.kind === "cue") w *= 1.35;
    return { c, w: Math.max(0.05, w) };
  });
  const totalW = scored.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * totalW;
  for (let i = 0; i < scored.length; i++) {
    r -= scored[i].w;
    if (r <= 0) return scored[i].c;
  }
  return scored[scored.length - 1].c;
}

function snapshotAiCrossfadeFrom(nowMs, durMs) {
  if (durMs <= 20 || !aiDir.lastOutputCache.length) {
    aiDir.crossfadeFrom = null;
    return;
  }
  aiDir.crossfadeFrom = aiDir.lastOutputCache.map((x) => x ? { pan: x.pan, tilt: x.tilt } : null);
  aiDir.crossfadeT0Ms = nowMs;
  aiDir.crossfadeDurMs = durMs;
}

function applyAiDirectorChoice(phase, nowMs, instant = false, forceBypassLock = false) {
  const tun = getAiTuning();
  const patLockMs = clamp(Number(tun.patternLockSec) || 8, 4, 16) * 1000;
  if (!forceBypassLock && !instant && nowMs < aiDir.patternLockedUntilMs && aiDir.currentItemKey) {
    return;
  }
  const dna = getAiDna();
  const profKey = state.aiDirector.profile;
  const slowOverride = isAiSlowBalladOverride();
  const effectivePhase = slowOverride && phase === "drop" ? "intro" : phase;
  const patPool = dna.patterns[effectivePhase] || dna.patterns.intro;
  const taggedCues = getTaggedCueButtonsForPhase(effectivePhase);

  const candidates = patPool.map((p) => ({ kind: "pat", val: p, key: "pat:" + p }));
  taggedCues.forEach((btn) => candidates.push({ kind: "cue", val: btn.id, key: "cuebtn:" + btn.id, name: btn.name }));

  const picked = pickWeightedCandidate(candidates, profKey, effectivePhase, aiDir.currentItemKey);
  const cfgFadeMs = clamp(Number(tun.crossfadeMs ?? 500), 0, 1200);
  const fadeDur = instant
    ? Math.min(cfgFadeMs, 260)
    : (effectivePhase === "drop" ? Math.round(cfgFadeMs * 0.5) : cfgFadeMs);
  snapshotAiCrossfadeFrom(nowMs, fadeDur);

  if (picked && picked.kind === "cue") {
    aiDir.currentCueBtnId = picked.val;
    aiDir.currentItemKey = picked.key;
    aiDir.currentPattern = patPool.find((p) => p !== aiDir.currentPattern) || patPool[0] || "ballyhoo";
  } else {
    aiDir.currentCueBtnId = null;
    aiDir.currentPattern = (picked && picked.val) ? picked.val : "ballyhoo";
    aiDir.currentItemKey = "pat:" + aiDir.currentPattern;
  }

  const barGap = aiDir.totalBars - aiDir.lastColorChangeBar;
  if (instant || forceBypassLock || effectivePhase === "drop" || effectivePhase === "mc" || effectivePhase === "break" || barGap >= 4) {
    const palList = dna.palettes;
    const palCands = palList.map((pl, idx) => ({ kind: "pal", val: idx, key: "pal:" + pl.id, palObj: pl }));
    const prevPalKey = palList[aiDir.currentPaletteIdx] ? ("pal:" + palList[aiDir.currentPaletteIdx].id) : "";
    const pickedPal = pickWeightedCandidate(palCands, profKey, effectivePhase, prevPalKey);
    if (pickedPal) {
      aiDir.currentPaletteIdx = pickedPal.val;
      aiDir.currentPaletteKey = pickedPal.key;
      aiDir.currentSplit = palList[pickedPal.val].split || "inout";
    }
    aiDir.lastColorChangeBar = aiDir.totalBars;
  }

  aiDir.patternLockedUntilMs = nowMs + patLockMs;
  aiDir.choiceStartedMs = nowMs;
  aiDir.rewardedCurrent = false;
}

function enterAiPhase(newPhase, nowMs, instant = false) {
  if (aiDir.phase === newPhase && !instant) return;
  const tun = getAiTuning();
  const phaseLockMs = clamp(Number(tun.phaseLockSec) || 7, 2, 12) * 1000;
  const cfgFadeMs = clamp(Number(tun.crossfadeMs ?? 500), 0, 1200);
  const prevPhase = aiDir.phase;
  const prevEnteredMs = aiDir.phaseEnteredMs;

  aiDir.phase = newPhase;
  aiDir.phaseEnteredMs = nowMs;
  aiDir.pendingSwitch = null;
  aiDir.dropCandSinceMs = 0;
  aiDir.dropBeatHits = 0;
  aiDir.buildCandSinceMs = 0;
  aiDir.dropCalmSinceMs = 0;

  if (newPhase === "break") {
    aiDir.frozenOutput = aiDir.lastOutputCache.map((x) => x ? Object.assign({}, x) : null);
  } else {
    aiDir.frozenOutput = null;
  }

  if (newPhase === "drop") {
    aiDir.barInPhrase = 1;
    aiDir.beatInBar = 1;
    aiDir.phaseLockedUntilMs = nowMs + phaseLockMs + 1500;
    const dna = getAiDna();
    if (state.aiDirector.autoDropFlash && dna.allowDropFlash && prevPhase !== "drop" && !isAiSlowBalladOverride()) {
      aiDir.dropFlashUntilMs = nowMs + 180;
    }
    applyAiDirectorChoice("drop", nowMs, true, true);
  } else if (newPhase === "intro" || newPhase === "build") {
    aiDir.phaseLockedUntilMs = nowMs + phaseLockMs;
    const briefRecover = !aiDir.manualPhase && (prevPhase === "break" || prevPhase === "standby") && (nowMs - prevEnteredMs) < 3000 && aiDir.currentItemKey && nowMs < aiDir.patternLockedUntilMs;
    if (!briefRecover) {
      applyAiDirectorChoice(newPhase, nowMs, instant, !!aiDir.manualPhase);
    }
    if ((prevPhase === "standby" || prevPhase === "mc") && state.aiDirector.hybridEnabled) {
      maybeTriggerAiHybrid("song", nowMs);
    }
  } else if (newPhase === "mc") {
    aiDir.phaseLockedUntilMs = nowMs + Math.min(phaseLockMs, 4000);
    snapshotAiCrossfadeFrom(nowMs, Math.max(cfgFadeMs, 350));
    const mcCues = getTaggedCueButtonsForPhase("mc");
    aiDir.currentCueBtnId = mcCues.length ? mcCues[0].id : null;
    aiDir.currentItemKey = aiDir.currentCueBtnId ? ("cuebtn:" + aiDir.currentCueBtnId) : "phase:mc";
    aiDir.choiceStartedMs = nowMs;
  } else if (newPhase === "standby") {
    aiDir.phaseLockedUntilMs = nowMs + 1500;
    snapshotAiCrossfadeFrom(nowMs, Math.max(cfgFadeMs, 400));
    aiDir.currentCueBtnId = null;
    aiDir.currentItemKey = "phase:standby";
  }

  syncAiPhaseBadges();
}

function setAiManualPhase(targetPhase) {
  const valid = ["intro", "build", "drop", "break", "mc", "standby"];
  const nowMs = activeNowMs || performance.now();
  const lblMap = { intro: "Intro/Verse", build: "Build-Up", drop: "🔥 Reff/Drop", break: "❄ Break Freeze", mc: "🎤 Mode MC", standby: "Standby" };

  // Lepas kunci manual jika klik AUTO atau klik ulang tombol fase yang sedang terkunci
  if (!targetPhase || targetPhase === "auto" || aiDir.manualPhase === targetPhase) {
    const wasLocked = aiDir.manualPhase;
    aiDir.manualPhase = null;
    syncAiPhaseBadges();
    syncCustomBoardActiveStates();
    if (wasLocked) {
      showToast("🤖 Kunci fase dilepas — kembali ke deteksi otomatis (AUTO).", "ok");
      pushSystemLog("AI Director: Kunci fase dilepas (mode AUTO).");
    }
    return;
  }

  if (!valid.includes(targetPhase)) return;
  aiDir.manualPhase = targetPhase;
  if (aiDir.active) {
    enterAiPhase(targetPhase, nowMs, true);
    showToast(`🔒 Fase AI dikunci: ${lblMap[targetPhase]} (klik lagi / AUTO untuk lepas).`, "ok");
  } else {
    syncAiPhaseBadges();
    showToast(`🔒 Kunci fase disiapkan: ${lblMap[targetPhase]} — aktifkan AI untuk menjalankan.`, "info");
  }
  pushSystemLog(`AI Director: Kunci fase manual → ${lblMap[targetPhase]}`);
  syncCustomBoardActiveStates();
}

function applyAiTuningPreset(presetKey) {
  const p = AI_TUNING_PRESETS[presetKey];
  if (!p) return;
  const tun = getAiTuning();
  tun.dropBassMin = p.dropBassMin;
  tun.dropRatio = p.dropRatio;
  tun.calmRelease = p.calmRelease;
  tun.phaseLockSec = p.phaseLockSec;
  tun.patternLockSec = p.patternLockSec;
  tun.standbySec = p.standbySec;
  tun.mcHoldSec = p.mcHoldSec;
  tun.speedScale = p.speedScale;
  tun.sizeScale = p.sizeScale;
  tun.crossfadeMs = p.crossfadeMs;
  tun.slowBalladOverride = p.slowBalladOverride;
  tun.fatigueAutoRest = p.fatigueAutoRest;
  if (typeof applyAudioInputGainRealtime === "function") applyAudioInputGainRealtime(p.audioGain);
  persist();
  syncAiDirectorUI();
  showToast(`✓ Preset Tuning "${p.label}" diterapkan!`, "ok");
}

function resetAiTuningToDefault() {
  if (guardLiveLocked("Reset Parameter AI")) return;
  state.aiDirector.tuning = makeDefaultAiTuning();
  if (typeof applyAudioInputGainRealtime === "function") applyAudioInputGainRealtime(1.0);
  persist(true);
  syncAiDirectorUI();
  showToast("↺ Semua parameter tuning AI dikembalikan ke standar.", "ok");
}

function getActiveParDarkColorBias() {
  for (let idx = 0; idx < state.fx.length; idx++) {
    const fxItem = state.fx[idx];
    if (!fxItem || fxItem.type !== "par") continue;
    if ((fxItem.dim || 0) < 40) continue;
    const r = fxItem.r || 0, g = fxItem.g || 0, b = fxItem.b || 0, w = fxItem.w || 0;
    if (w < 60 && g < 75 && (b > 110 || r > 130)) return true;
  }
  return false;
}

function evalAiDirectorForFixture(i, f, fxTime, mScale = 1, cScale = 1, dScale = 1) {
  const prof = getFixtureProfile(f);
  if (prof && prof.followLookAi === false) return null;

  // Optimasi Cache Per-Frame: hitung urutan Beam & status Par Gelap 1x saja per frame (bukan berulang per unit lampu)
  if (aiDir.frameCacheMs !== activeNowMs) {
    aiDir.frameCacheMs = activeNowMs;
    aiDir.frameBeams = getBeamIndicesSorted();
    aiDir.frameParDark = getActiveParDarkColorBias();
  }

  const dna = getAiDna();
  const tun = getAiTuning();
  const phase = aiDir.phase;
  const beams = aiDir.frameBeams;
  const r = beams.indexOf(i);
  const halfW = state.stage.width / 2;
  const halfD = state.stage.depth / 2;
  const norm = beams.length > 1 ? (r / Math.max(1, beams.length - 1)) * 2 - 1 : 0;
  const slowOverride = isAiSlowBalladOverride();
  const allowFatigueRest = (tun.fatigueAutoRest !== false) && !aiDir.manualPhase;

  const calcAim = (tx, ty, tz) => {
    const pt = calcAimScratch(f, tx, ty, tz);
    return { pan: pt.pan, tilt: pt.tilt };
  };

  const pal = dna.palettes[aiDir.currentPaletteIdx % dna.palettes.length] || dna.palettes[0];
  let dmxA = getAiWheelDmxByName(pal.a, 0, prof);
  let dmxB = getAiWheelDmxByName(pal.b, 35, prof);

  if (f.type === "beam" && aiDir.frameParDark && (phase === "drop" || phase === "build")) {
    dmxA = getAiWheelDmxByName("Putih", 0, prof);
    dmxB = getAiWheelDmxByName("Kuning", getAiWheelDmxByName("Cyan", dmxB, prof), prof);
  }

  let useA = true;
  if (r >= 0) {
    if (aiDir.currentSplit === "inout") useA = (r === 0 || r === beams.length - 1);
    else if (aiDir.currentSplit === "lr") useA = (r < beams.length / 2);
    else if (aiDir.currentSplit === "oddeven") useA = (r % 2 === 0);
  } else {
    useA = (i % 2 === 0);
  }
  const beamColDmx = useA ? dmxA : dmxB;
  const rgbwPal = mapColorNameToRgbw(useA ? pal.a : pal.b);
  const rgb = rgbwPal.slice(0, 3);

  let out = {
    pan: f.pan, tilt: f.tilt, dim: 225, dimMul: 1,
    col: beamColDmx, r: rgb[0], g: rgb[1], b: rgb[2], w: rgbwPal[3],
    strobe: 0, gobo: 0, prism: 0, prot: 0, zoom: 0,
    ringDim: 0, ringCol: 0, ringFx: 0, macro: 0
  };

  if (phase === "break") {
    const fr = aiDir.frozenOutput && aiDir.frozenOutput[i];
    if (fr) {
      out.pan = fr.pan; out.tilt = fr.tilt;
    } else if (f.type === "beam") {
      const pt = calcAim(norm * halfW * 0.5, state.aimY, halfD * 0.25);
      out.pan = pt.pan; out.tilt = pt.tilt;
    }
    if (f.type === "strobe") {
      out.dim = 0; out.r = 0; out.g = 0; out.b = 0; out.w = 0; out.macro = 0;
    } else {
      out.dim = 185;
    }
    out.col = dmxA;
    out.gobo = 85;
    out.prism = 0; out.prot = 0; out.strobe = 0;
  } else if (phase === "mc") {
    let usedMcCue = false;
    if (aiDir.currentCueBtnId) {
      const fCue = findCueButtonAnywhere(aiDir.currentCueBtnId);
      const mcCueTargets = fCue ? resolveCueTargetIndices(fCue.btn.target || "all") : [];
      if (fCue && mcCueTargets.includes(i) && fCue.btn.steps && fCue.btn.steps[0] && fCue.btn.steps[0].state[i]) {
        const st = fCue.btn.steps[0].state[i];
        out.pan = st.pan; out.tilt = st.tilt; out.dim = Math.min(185, st.dim); out.col = st.col;
        if (f.type !== "beam") {
          out.r = st.r ?? out.r; out.g = st.g ?? out.g; out.b = st.b ?? out.b; out.w = st.w ?? out.w;
        }
        usedMcCue = true;
      }
    }
    if (!usedMcCue) {
      if (f.type === "beam") {
        const pt = calcAim(norm * halfW * 0.55, state.stage.trussH + 1.4, halfD * 0.65);
        out.pan = pt.pan; out.tilt = pt.tilt;
        out.dim = 128;
        out.col = getAiWheelDmxByName("Warm", 85, prof);
        out.zoom = 75;
      } else if (f.type === "par") {
        out.dim = 175; out.r = 255; out.g = 225; out.b = 175; out.w = 180;
      } else if (f.type === "strobe") {
        out.dim = 0; out.r = 0; out.g = 0; out.b = 0; out.w = 0; out.macro = 0;
      }
    }
    out.strobe = 0; out.prism = 0; out.prot = 0; out.gobo = 0;
  } else if (phase === "standby") {
    const rawBreath = 0.28 + 0.34 * (0.5 + 0.5 * Math.sin(fxTime * 0.9 + i * 0.35));
    const breath = (1 - dScale) * 0.72 + dScale * rawBreath;
    if (f.type === "beam") {
      const pt = calcAim(norm * halfW * 0.6, state.aimY + 0.5, halfD * 0.35);
      out.pan = pt.pan + Math.sin(fxTime * 0.35 + i) * 5 * mScale;
      out.tilt = pt.tilt + Math.cos(fxTime * 0.35) * 4 * mScale;
      out.col = r % 2 === 0 ? getAiWheelDmxByName("Biru", 75, prof) : getAiWheelDmxByName("Warm", 85, prof);
    }
    if (f.type === "strobe") {
      out.dim = 0; out.r = 0; out.g = 0; out.b = 0; out.w = 0; out.macro = 0;
    } else {
      out.dim = Math.round(255 * breath);
      if (f.type === "par") {
        const isWarm = i % 2 === 1;
        out.r = isWarm ? 255 : 35; out.g = isWarm ? 210 : 90; out.b = isWarm ? 145 : 255; out.w = isWarm ? 90 : 0;
      }
    }
    out.gobo = 85; out.prism = 0; out.strobe = 0;
  } else {
    const bar = aiDir.barInPhrase || 1;
    const beat = aiDir.beatInBar || 1;
    let usedTaggedCue = false;

    // Optimasi Cue Bertag AI: salin penuh Beam + RGBW Par/Strobe + jalankan Dynamic FX di dalamnya!
    if (aiDir.currentCueBtnId) {
      const fCue = findCueButtonAnywhere(aiDir.currentCueBtnId);
      const aiCueTargets = fCue ? resolveCueTargetIndices(fCue.btn.target || "all") : [];
      if (fCue && aiCueTargets.includes(i) && fCue.btn.steps && fCue.btn.steps.length) {
        const steps = fCue.btn.steps;
        const stIdx = steps.length > 1 ? (Math.max(0, (((aiDir.barInPhrase || 1) - 1) * 4) + ((aiDir.beatInBar || 1) - 1)) % steps.length) : 0;
        const cs = steps[stIdx].state[i];
        if (cs) {
          out.dim = cs.dim;
          out.strobe = cs.strobe || 0;
          if (f.type === "beam") {
            out.pan = cs.pan; out.tilt = cs.tilt; out.col = cs.col;
            out.gobo = cs.gobo || 0; out.prism = cs.prism || 0; out.prot = cs.prot || 0; out.zoom = cs.zoom || 0;
            out.ringDim = cs.ringDim || 0; out.ringCol = cs.ringCol || 0; out.ringFx = cs.ringFx || 0;
          } else {
            out.r = cs.r ?? out.r; out.g = cs.g ?? out.g; out.b = cs.b ?? out.b; out.w = cs.w ?? 0;
            out.macro = cs.macro || 0;
          }
          const dfx = fCue.btn.dynamicFx;
          if (dfx && fCue.btn.mask && fCue.btn.mask.fx !== false) {
            if (dfx.patActive && dfx.pp && f.type === "beam" && r >= 0) {
              const evC = evalCustomPatternForFixture(i, r, beams.length, fxTime, dfx.pp);
              out.pan = clamp(out.pan + evC.panOff * mScale, 0, 255);
              out.tilt = clamp(out.tilt + evC.tiltOff * mScale, 0, 255);
              out.dimMul *= (1 - dScale) + dScale * evC.dimMul;
            }
            if (dfx.parPatActive && dfx.ppPar && f.type === "par" && typeof evalParPatternForFixture === "function") {
              const pars = getParIndicesSorted();
              const pRank = pars.indexOf(i);
              if (pRank >= 0) {
                const ep = evalParPatternForFixture(i, pRank, pars.length, fxTime, dfx.ppPar);
                if (ep) {
                  if (dScale > 0.002) { out.dim = Math.max(out.dim, 235); out.dimMul *= (1 - dScale) + dScale * ep.dimMul; }
                  if (cScale > 0.002) { out.r = out.r + (ep.r - out.r) * cScale; out.g = out.g + (ep.g - out.g) * cScale; out.b = out.b + (ep.b - out.b) * cScale; out.w = out.w + (ep.w - out.w) * cScale; }
                }
              }
            }
            if (dfx.strobePatActive && dfx.ppStrobe && f.type === "strobe" && typeof evalStrobePatternForFixture === "function") {
              const strs = getStrobeIndicesSorted();
              const sRank = strs.indexOf(i);
              if (sRank >= 0) {
                const es = evalStrobePatternForFixture(i, sRank, strs.length, fxTime, dfx.ppStrobe);
                if (es) {
                  if (dScale > 0.002) { out.dim = Math.max(out.dim, 245); out.dimMul *= (1 - dScale) + dScale * es.dimMul; out.strobe = dScale > 0.25 ? es.strobe : 0; out.macro = 0; }
                  if (cScale > 0.002) { out.r = out.r + (es.r - out.r) * cScale; out.g = out.g + (es.g - out.g) * cScale; out.b = out.b + (es.b - out.b) * cScale; out.w = out.w + (es.w - out.w) * cScale; }
                }
              }
            }
            if (dfx.chaseActive && dfx.chase) {
              const chC = evalCustomChaseForFixture(i, fxTime, dfx.chase);
              if (chC) {
                out.dimMul *= (1 - dScale) + dScale * chC.dimMul;
                if (cScale > 0.2) {
                  if (f.type === "beam" && chC.beamCol !== null) out.col = chC.beamCol;
                  else if (f.type !== "beam" && chC.rgbw) {
                    out.r = chC.rgbw[0]; out.g = chC.rgbw[1]; out.b = chC.rgbw[2];
                    if (f.type === "par") out.w = chC.rgbw[3];
                    else if (f.type === "strobe") out.w = 0;
                  }
                }
              }
            }
          }
          usedTaggedCue = true;
        }
      }
    }

    if (!usedTaggedCue && f.type === "beam" && r >= 0) {
      let basePt;
      if (phase === "drop" && !slowOverride) {
        basePt = calcAim(f.x * 0.52, Math.max(1.15, state.aimY - 0.1), halfD + 1.0);
      } else if (phase === "build" && !slowOverride) {
        basePt = calcAim(norm * halfW * 0.68, state.aimY + 0.45, halfD * 0.55);
      } else {
        basePt = calcAim(norm * halfW * 0.48, state.aimY + 0.85, halfD * 0.28);
      }

      const slowSpdMul = slowOverride ? 0.65 : 1.0;
      const slowSizeMul = slowOverride ? 0.62 : 1.0;
      const fatigueTrim = (allowFatigueRest && aiDir.fatigueScore > 0.72) ? 0.80 : 1.0;
      const userSpd = clamp(Number(tun.speedScale) || 1.0, 0.5, 1.8);
      const userSz = clamp(Number(tun.sizeScale) || 1.0, 0.5, 1.5);

      const phaseSpd = (phase === "drop" ? 1.32 : (phase === "build" ? 1.05 : 0.60)) * slowSpdMul * userSpd;
      const effBeats = clamp(Math.round(4 / (dna.speedMul * phaseSpd)), 1, 16);
      const effSize = clamp(Math.round((phase === "drop" ? 54 : (phase === "build" ? 36 : 26)) * dna.sizeScale * userSz * slowSizeMul * fatigueTrim), 10, 95);

      const ev = evalCustomPatternForFixture(i, r, beams.length, fxTime, {
        type: aiDir.currentPattern || "ballyhoo",
        size: effSize,
        period: clamp(4 / (dna.speedMul * phaseSpd), 0.9, 12),
        beats: effBeats,
        spread: phase === "drop" ? 25 : 35,
        rev: bar >= 9 && bar <= 12,
        mirror: true
      });

      out.pan = clamp(basePt.pan + ev.panOff * mScale, 0, 255);
      out.tilt = clamp(basePt.tilt + ev.tiltOff * mScale, 0, 255);
      out.dimMul = (1 - dScale) + dScale * ev.dimMul;

      if (phase === "build" && !slowOverride) {
        const buildProg = clamp((activeNowMs - aiDir.phaseEnteredMs) / 5000, 0, 1);
        out.tilt = typeof applyTiltRaiseDelta === "function" ? applyTiltRaiseDelta(f, out.tilt, buildProg * 28 * mScale) : clamp(out.tilt - buildProg * 28 * mScale, 0, 255);
        out.dim = Math.round(195 + buildProg * 60);
      } else if (phase === "drop" && !slowOverride) {
        out.dim = 255;
      } else {
        out.dim = 195;
      }

      if (phase === "drop" && !slowOverride) {
        if (allowFatigueRest && aiDir.fatigueScore > 0.75 && bar >= 13) {
          out.prism = 0; out.prot = 0; out.gobo = 0;
        } else if (bar <= 8) {
          out.prism = 0; out.prot = 0;
          out.gobo = bar >= 5 ? 40 : 0;
        } else {
          out.prism = 195;
          out.prot = 120;
          out.gobo = bar >= 13 ? 130 : 40;
        }

        if (bar >= 13 && bar <= 15 && dScale > 0.002) {
          const ch = evalCustomChaseForFixture(i, fxTime, { target: "beam", dimMode: "wings_out", colMode: "none", period: 1.2, beats: 2 });
          if (ch) out.dimMul *= (1 - dScale) + dScale * ch.dimMul;
        }
        if ((bar === 8 || bar === 16) && beat === 4 && mScale > 0.002) {
          out.tilt = typeof applyTiltRaiseDelta === "function" ? applyTiltRaiseDelta(f, out.tilt, 20 * mScale) : clamp(out.tilt - 20 * mScale, 0, 255);
        }
        out.strobe = 0;
        aiDir.currentGoboKey = `gobo:${out.gobo > 0 ? 1 : 0}_pr:${out.prism > 0 ? 1 : 0}`;
      } else if (phase === "build" && !slowOverride) {
        out.prism = bar >= 5 ? 125 : 0;
        out.prot = out.prism ? 85 : 0;
        if (dScale > 0.002) {
          const ch = evalCustomChaseForFixture(i, fxTime, { target: "beam", dimMode: "chase_lr", colMode: "none", period: 1.0, beats: 1 });
          if (ch) out.dimMul *= (1 - dScale) + dScale * (0.35 + 0.65 * ch.dimMul);
        }
        out.strobe = 0;
      } else {
        out.gobo = bar >= 5 ? 85 : 0;
        if (!slowOverride && bar >= 9 && dna.prismChance >= 0.4) { out.prism = 45; out.prot = 25; }
        out.strobe = 0;
      }
      if (prof && prof.offs && (prof.offs.ringDim > 0 || prof.offs.ringCol > 0 || prof.offs.ringFx > 0)) {
        if (phase === "drop" && !slowOverride) {
          out.ringDim = 255; out.ringCol = (bar % 2 === 0) ? 140 : 20; out.ringFx = bar >= 9 ? 130 : 0;
        } else if (phase === "build" && !slowOverride) {
          out.ringDim = 185; out.ringCol = 85; out.ringFx = 0;
        } else {
          out.ringDim = 110; out.ringCol = 175; out.ringFx = 0;
        }
      }
    } else if (!usedTaggedCue && f.type === "par") {
      if (phase === "drop" && !slowOverride) {
        out.dim = 255;
        if (dScale > 0.002) {
          const ch = evalCustomChaseForFixture(i, fxTime, { target: "par", dimMode: bar >= 9 ? "odd_even" : "none", colMode: "none", period: 1.0, beats: 1 });
          if (ch) out.dimMul *= (1 - dScale) + dScale * (0.45 + 0.55 * ch.dimMul);
        }
      } else if (phase === "build" && !slowOverride) {
        const buildProg = clamp((activeNowMs - aiDir.phaseEnteredMs) / 5000, 0, 1);
        out.dim = Math.round(170 + buildProg * 85);
        if (dScale > 0.002) {
          const ch = evalCustomChaseForFixture(i, fxTime, { target: "par", dimMode: "chase_lr", colMode: "none", period: 1.0, beats: 1 });
          if (ch) out.dimMul *= (1 - dScale) + dScale * (0.4 + 0.6 * ch.dimMul);
        }
      } else {
        out.dim = 185;
      }
      out.strobe = 0;
    } else if (!usedTaggedCue && f.type === "strobe") {
      out.macro = 0;
      if (phase === "drop" && !slowOverride) {
        const ch = dScale > 0.002 ? evalCustomChaseForFixture(i, fxTime, { target: "strobe", dimMode: "sparkle", colMode: "none", period: 0.9, beats: 1 }) : null;
        out.dim = (allowFatigueRest && aiDir.fatigueScore > 0.75) ? 140 : 240;
        out.dimMul = ch ? ((1 - dScale) + dScale * (0.25 + 0.75 * ch.dimMul)) : 1;
        out.strobe = dScale > 0.25 ? ((dna.allowStrobe && bar >= 9) ? 165 : (bar === 1 || bar === 9 ? 130 : 0)) : 0;
      } else if (phase === "build" && !slowOverride && bar >= 5) {
        const ch = dScale > 0.002 ? evalCustomChaseForFixture(i, fxTime, { target: "strobe", dimMode: "chase_lr", colMode: "none", period: 0.8, beats: 1 }) : null;
        out.dim = 170;
        out.dimMul = ch ? ((1 - dScale) + dScale * ch.dimMul) : 1;
        out.strobe = 0;
      } else {
        out.dim = 0; out.strobe = 0;
      }
    }
  }

  // Smooth Pan/Tilt Crossfade (Durasi dapat diatur di Panel Tuning 0-1200ms)
  if (aiDir.crossfadeFrom && aiDir.crossfadeDurMs > 0) {
    const p = clamp((activeNowMs - aiDir.crossfadeT0Ms) / aiDir.crossfadeDurMs, 0, 1);
    if (p >= 1) {
      aiDir.crossfadeFrom = null;
    } else if (f.type === "beam" && aiDir.crossfadeFrom[i]) {
      const ease = p * p * (3 - 2 * p);
      out.pan = aiDir.crossfadeFrom[i].pan + (out.pan - aiDir.crossfadeFrom[i].pan) * ease;
      out.tilt = aiDir.crossfadeFrom[i].tilt + (out.tilt - aiDir.crossfadeFrom[i].tilt) * ease;
    }
  }

  aiDir.lastOutputCache[i] = { pan: out.pan, tilt: out.tilt, dim: out.dim, col: out.col };
  return out;
}

async function refreshAiAudioDevices() {
  const selEl = $("#aiAudioDeviceSel");
  if (!selEl) return;
  const prev = state.aiDirector.deviceId || "";
  selEl.innerHTML =
    '<option value="">Default (Mic HP / USB OTG otomatis)</option>' +
    '<option value="__phone_speaker__">🔊 Speaker HP (Semua Aplikasi · via Mic)</option>' +
    '<option value="__app_player__">🎵 Pemutar Lagu Aplikasi (MP3/WAV)</option>';
  if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      const inputs = devs.filter((d) => d.kind === "audioinput");
      inputs.forEach((d, idx) => {
        const label = d.label || `Audio Input ${idx + 1}`;
        selEl.add(new Option(label, d.deviceId));
      });
    } catch (e) {}
  }
  if (prev && Array.from(selEl.options).some((o) => o.value === prev)) {
    selEl.value = prev;
  }
}

function finalizeAiCalibration(manualFinish = false) {
  const eArr = (aiDir.calEnergySamples || []).slice();
  const vArr = (aiDir.calVocalSamples || []).slice();
  const durSec = aiDir.calStartMs ? Math.max(0.1, ((activeNowMs || performance.now()) - aiDir.calStartMs) / 1000) : 0;

  aiDir.calibratingUntilMs = 0;
  aiDir.calStartMs = 0;
  aiDir.calEnergySamples = [];
  aiDir.calVocalSamples = [];
  if ($("#btnAiCalibrate")) {
    $("#btnAiCalibrate").textContent = "🎚 Kalibrasi (≤30 dtk)";
    $("#btnAiCalibrate").setAttribute("aria-pressed", "false");
  }

  if (eArr.length < 3) {
    if (manualFinish) showToast("Kalibrasi dibatalkan (tunggu minimal 1 detik agar sampel terbaca).", "warn");
    return;
  }

  // Filter Anti-Lonjakan Kaget: buang 15% sampel tertinggi (batuk/geser kursi/suara kaget) sebelum merata-ratakan
  eArr.sort((a, b) => a - b);
  vArr.sort((a, b) => a - b);
  const keepE = Math.max(1, Math.floor(eArr.length * 0.85));
  const keepV = Math.max(1, Math.floor(vArr.length * 0.85));
  let sumE = 0, sumV = 0;
  for (let i = 0; i < keepE; i++) sumE += eArr[i];
  for (let i = 0; i < keepV; i++) sumV += vArr[i];
  const avgE = sumE / keepE;
  const avgV = sumV / keepV;

  state.aiDirector.noiseFloor = clamp(avgE * 1.45, 0.02, 0.28);
  state.aiDirector.vocalBaseRatio = clamp(avgV * 1.15, 1.0, 3.2);
  persist();
  updateAiRlStatsUI();
  const nfPct = Math.round(state.aiDirector.noiseFloor * 100);
  pushSystemLog(`Kalibrasi Mic AI selesai (${durSec.toFixed(1)} dtk · Noise ${nfPct}%)`);
  showToast(`✓ Kalibrasi tersimpan (${durSec.toFixed(1)} dtk)! Noise floor: ${nfPct}%.`, "ok");
}

async function toggleAiCalibration() {
  if ((state.aiDirector && state.aiDirector.deviceId) === "__app_player__") {
    showToast("Kalibrasi ruangan khusus Mic/USB OTG (Pemutar Lagu internal sudah bersih otomatis).", "info");
    return;
  }
  // Jika sedang berjalan, klik kedua langsung menyelesaikan & menyimpan sampel yang sudah terkumpul!
  if (aiDir.calibratingUntilMs > 0) {
    finalizeAiCalibration(true);
    return;
  }
  if (!aiDir.active) {
    await toggleAiDirector();
    if (!aiDir.active) return;
  }
  const nowMs = activeNowMs || performance.now();
  aiDir.calStartMs = nowMs;
  aiDir.calLastSampleMs = 0;
  aiDir.calEnergySamples = [];
  aiDir.calVocalSamples = [];
  aiDir.calibratingUntilMs = nowMs + 30000; // Fleksibel maksimal 30 detik
  if ($("#btnAiCalibrate")) $("#btnAiCalibrate").setAttribute("aria-pressed", "true");
  showToast("🎚 Kalibrasi berjalan (maks 30 dtk) — klik tombol lagi kapan saja untuk simpan cepat!", "info");
}

let aiDirStarting = false;

async function toggleAiDirector() {
  if (aiDir.active) {
    stopAiDirector();
    return;
  }
  if (aiDirStarting) return;
  aiDirStarting = true;
  acquireMicOwner("ai");
  if (autoBusk.active) { autoBusk.active = false; syncAutoBuskUI(); }

  try {
    const devId = (state.aiDirector && state.aiDirector.deviceId) || "";
    const isAppPlayer = (devId === "__app_player__");
    const isPhoneSpeaker = (devId === "__phone_speaker__");
    let ctx, stream = null, gainNode = null, eqFilters = null, analyser, devLabel;

    if (isAppPlayer) {
      const bridge = ensureAppPlayerAudioGraph();
      ctx = bridge.ctx;
      gainNode = bridge.gainNode;
      eqFilters = bridge.eqFilters;
      analyser = bridge.analyser;
      devLabel = "Pemutar Lagu Aplikasi (MP3/WAV)";
    } else {
      const opened = await openWebViewMicAudio(devId);
      ctx = opened.ctx;
      stream = opened.stream;
      gainNode = opened.gainNode;
      eqFilters = opened.eqFilters;
      devLabel = opened.devLabel;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;
      opened.src.connect(analyser);
      analyser.connect(opened.silentGain);
    }

    const nowMs = activeNowMs || performance.now();
    const tun = getAiTuning();
    const phaseLockMs = clamp(Number(tun.phaseLockSec) || 7, 2, 12) * 1000;

    // Optimasi Smooth Start: seed cache dari posisi fader saat ini agar Beam meluncur halus tanpa sentak awal!
    aiDir.lastOutputCache = state.fx.map((f) => ({ pan: f.pan, tilt: f.tilt, dim: f.dim, col: f.col }));

    aiDir.isAppPlayer = isAppPlayer;
    aiDir.isPhoneSpeaker = isPhoneSpeaker;
    aiDir.stream = stream;
    aiDir.ctx = ctx;
    aiDir.gainNode = gainNode;
    aiDir.eqFilters = eqFilters;
    aiDir.analyser = analyser;
    aiDir.freqBuf = new Uint8Array(analyser.frequencyBinCount);
    aiDir.timeBuf = new Uint8Array(analyser.fftSize);
    aiDir.prevMag = new Float32Array(analyser.frequencyBinCount);
    aiDir.active = true;
    aiDir.lastAudioMs = nowMs;
    aiDir.phaseEnteredMs = nowMs;
    aiDir.phaseLockedUntilMs = nowMs + phaseLockMs;
    aiDir.patternLockedUntilMs = 0;
    aiDir.dropCandSinceMs = 0;
    aiDir.dropBeatHits = 0;
    aiDir.buildCandSinceMs = 0;
    aiDir.dropCalmSinceMs = 0;
    aiDir.musicConfirmSinceMs = 0;
    aiDir.wakeBeatCount = 0;
    aiDir.missedBeats = 0;
    aiDir.fatigueScore = 0;
    aiDir.midEnvHistory = [];
    aiDir.beatInBar = 1;
    aiDir.barInPhrase = 1;
    aiDir.totalBars = 0;
    aiDir.onsetTimes = [];
    aiDir.beatIntervals = [];
    aiDir.estBpm = state.bpm || 120;
    aiDir.beatPeriodMs = clamp(60000 / aiDir.estBpm, 320, 950);
    aiDir.nextBeatPredMs = nowMs + aiDir.beatPeriodMs;
    aiDir.shortEnergy = 0.05;
    aiDir.longEnergy = 0.08;
    aiDir.rollingBassAvg = 0.08;
    aiDir.rollingBassPeak = 0.25;

    if (aiDir.manualPhase) {
      enterAiPhase(aiDir.manualPhase, nowMs, false);
      showToast(`🤖 AI Auto-Director AKTIF (🔒 Terkunci di ${aiDir.manualPhase.toUpperCase()})!`, "ok");
    } else if (isAppPlayer && (!audioEl || !audioEl.src || audioEl.paused || audioEl.ended) && state.aiDirector.autoStandby !== false) {
      enterAiPhase("standby", nowMs, false);
      showToast("🎵 AI siap menyadap Pemutar Lagu — pilih MP3/WAV di atas lalu tekan Putar.", "info");
    } else {
      enterAiPhase("intro", nowMs, false);
      showToast(`🤖 AI Auto-Director AKTIF (${getAiDna().label})!`, "ok");
    }

    micLiveStats.owner = "ai";
    micLiveStats.active = true;
    micLiveStats.isPhoneSpeaker = isPhoneSpeaker;
    micLiveStats.deviceLabel = devLabel;
    micLiveStats.ctxState = ctx.state;

    pushSystemLog(`AI Auto-Director AKTIF (${getAiDna().label} · ${devLabel})`);
    refreshAiAudioDevices();
    syncAiDirectorUI();
  } catch (err) {
    showToast("Gagal membuka audio input: " + (err.message || err), "bad");
  } finally {
    aiDirStarting = false;
  }
}

function stopAiDirector(silent = false) {
  const wasActive = aiDir.active;
  const wasAppPlayer = aiDir.isAppPlayer;
  aiDir.active = false;
  aiDir.isAppPlayer = false;
  aiDir.isPhoneSpeaker = false;
  aiDir.calibratingUntilMs = 0;
  aiDir.calStartMs = 0;
  aiDir.calEnergySamples = [];
  aiDir.calVocalSamples = [];
  aiDir.frozenOutput = null;
  aiDir.crossfadeFrom = null;
  try { if (aiDir.stream) aiDir.stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
  if (!wasAppPlayer) {
    try { if (aiDir.ctx) aiDir.ctx.close(); } catch (e) {}
  }
  aiDir.stream = null; aiDir.ctx = null; aiDir.gainNode = null; aiDir.eqFilters = null; aiDir.analyser = null;
  aiDir.phase = "standby";
  if ($("#btnAiCalibrate")) {
    $("#btnAiCalibrate").textContent = "🎚 Kalibrasi (≤30 dtk)";
    $("#btnAiCalibrate").setAttribute("aria-pressed", "false");
  }
  ["#aiBassBar", "#aiMidBar", "#aiHighBar", "#aiFluxBar"].forEach((s) => { if ($(s)) $(s).style.width = "0%"; });
  resetMicLiveStatsIfIdle();
  syncAiDirectorUI();
  if (wasActive && !silent) pushSystemLog("AI Auto-Director dimatikan.");
}

function syncAiPhaseBadges() {
  const ph = aiDir.active ? aiDir.phase : (aiDir.manualPhase || "standby");
  const isLocked = !!aiDir.manualPhase;
  const lblMap = { intro: "INTRO / VERSE", build: "BUILD-UP", drop: "🔥 DROP / REFF", break: "❄ BREAK FREEZE", mc: "🎤 MODE MC", standby: "STANDBY" };
  const pill = $("#aiPhasePill");
  if (pill) {
    pill.textContent = (isLocked ? "🔒 " : "") + (lblMap[ph] || "STANDBY");
    pill.className = "ai-phase-pill ai-phase-" + ph + (isLocked ? " is-manual-lock" : "");
  }
  const hud = $("#aiDirBadge");
  if (hud) {
    hud.classList.toggle("hidden", !aiDir.active);
    if (aiDir.active) hud.textContent = (isLocked ? "🔒 AI: " : "🤖 AI: ") + (lblMap[ph] || ph.toUpperCase());
  }
  // Sinkronkan 7 tombol Kunci Fase Manual di Tab AI
  $$(".ai-phase-lock-btn").forEach((b) => {
    const pKey = b.dataset.phase;
    const isAct = pKey === "auto" ? !aiDir.manualPhase : (aiDir.manualPhase === pKey);
    b.setAttribute("aria-pressed", String(isAct));
  });
}

function syncAiHybridUI() {
  const cfg = state.aiDirector || {};
  const on = !!cfg.hybridEnabled;
  const btn = $("#btnAiHybridToggle");
  if (btn) {
    btn.textContent = on ? "🌐 AI Hybrid Online: ON" : "🌐 AI Hybrid Online: OFF";
    btn.setAttribute("aria-pressed", String(on));
  }
  if ($("#aiHybridCtrls")) $("#aiHybridCtrls").classList.toggle("hidden", !on);
  if ($("#aiHybridTrigger")) $("#aiHybridTrigger").value = cfg.hybridTrigger || "song";
  if ($("#aiHybridApplyMode")) $("#aiHybridApplyMode").value = cfg.hybridApplyProfile ? "profile" : "mood";
  syncCustomBoardActiveStates();
}

function syncAiTuningUI() {
  const cfg = state.aiDirector || {};
  const tun = getAiTuning();
  const gainVal = clamp(Number(cfg.audioGain ?? 1.0), 0.3, 3.0);

  const setSl = (id, outId, val, fmt) => {
    if ($(id)) $(id).value = String(val);
    if ($(outId)) $(outId).textContent = fmt(val);
  };
  setSl("#aiAudioGain",      "#aiAudioGainOut",     gainVal,              (v) => v.toFixed(1) + "×");
  setSl("#indMicGain",       "#indMicGainOut",      gainVal,              (v) => v.toFixed(1) + "×");
  setSl("#aiTunDropBass",    "#aiTunDropBassOut",   tun.dropBassMin,      (v) => Math.round(v * 100) + "%");
  setSl("#aiTunDropRatio",   "#aiTunDropRatioOut",  tun.dropRatio,        (v) => v.toFixed(2) + "×");
  setSl("#aiTunCalmRel",     "#aiTunCalmRelOut",    tun.calmRelease,      (v) => v.toFixed(2) + "×");
  setSl("#aiTunPhaseLock",   "#aiTunPhaseLockOut",  tun.phaseLockSec,     (v) => v + "s");
  setSl("#aiTunPatLock",     "#aiTunPatLockOut",    tun.patternLockSec,   (v) => v + "s");
  setSl("#aiTunStandbySec",  "#aiTunStandbySecOut", tun.standbySec,       (v) => v + "s");
  setSl("#aiTunMcHold",      "#aiTunMcHoldOut",     tun.mcHoldSec,        (v) => v.toFixed(1) + "s");
  setSl("#aiTunSpeedScale",  "#aiTunSpeedScaleOut", tun.speedScale,       (v) => v.toFixed(2) + "×");
  setSl("#aiTunSizeScale",   "#aiTunSizeScaleOut",  tun.sizeScale,        (v) => v.toFixed(2) + "×");
  setSl("#aiTunCrossfade",   "#aiTunCrossfadeOut",  tun.crossfadeMs,      (v) => v + "ms");

  if ($("#chkAiSlowBallad")) $("#chkAiSlowBallad").checked = tun.slowBalladOverride !== false;
  if ($("#chkAiFatigueRest")) $("#chkAiFatigueRest").checked = tun.fatigueAutoRest !== false;
  if (typeof syncEq16ControlsUI === "function") syncEq16ControlsUI();
}

function syncAiDirectorUI() {
  const cfg = state.aiDirector;
  if (!cfg) return;
  const btn = $("#btnAiDirToggle");
  if (btn) {
    btn.textContent = aiDir.active ? "■ Stop AI" : "▶ Aktifkan AI";
    btn.setAttribute("aria-pressed", String(aiDir.active));
  }
  $$(".ai-dna-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dna === cfg.profile)));
  if ($("#btnAiBypassMc")) $("#btnAiBypassMc").setAttribute("aria-pressed", String(!!cfg.bypassMc));
  if ($("#chkAiAuthMotion")) $("#chkAiAuthMotion").checked = !!cfg.auth.motion;
  if ($("#chkAiAuthColor")) $("#chkAiAuthColor").checked = !!cfg.auth.color;
  if ($("#chkAiAuthDim")) $("#chkAiAuthDim").checked = !!cfg.auth.dim;
  if ($("#chkAiAuthGobo")) $("#chkAiAuthGobo").checked = !!cfg.auth.gobo;
  if ($("#chkAiAutoFreeze")) $("#chkAiAutoFreeze").checked = !!cfg.autoFreeze;
  if ($("#chkAiAutoStandby")) $("#chkAiAutoStandby").checked = cfg.autoStandby !== false;
  if ($("#chkAiAutoBpm")) $("#chkAiAutoBpm").checked = cfg.autoBpm !== false;
  if ($("#chkAiDropFlash")) $("#chkAiDropFlash").checked = !!cfg.autoDropFlash;
  if ($("#aiSensSlider")) $("#aiSensSlider").value = String(cfg.sens);
  if ($("#aiSensOut")) $("#aiSensOut").textContent = cfg.sens + "%";
  $$(".ai-lock-ctrl").forEach((el) => el.classList.toggle("hidden", liveLocked));

  syncAiPhaseBadges();
  syncAiHybridUI();
  syncAiTuningUI();
  updateAiRlStatsUI();
  syncCustomBoardActiveStates();
}

function setAiDirectorProfile(dnaKey) {
  if (!AI_DNA_PROFILES[dnaKey]) return;
  state.aiDirector.profile = dnaKey;
  if (aiDir.hybridHint) aiDir.hybridHint.profile = "";
  if (aiDir.active && (aiDir.phase === "intro" || aiDir.phase === "build" || aiDir.phase === "drop")) {
    applyAiDirectorChoice(aiDir.phase, activeNowMs || performance.now(), false, true);
  }
  persist();
  syncAiDirectorUI();
  showToast(`Profil AI: ${AI_DNA_PROFILES[dnaKey].label}`, "ok");
}

function advanceAiBeatGrid(nowMs, isRealHit) {
  const effBpm = (state.aiDirector.autoBpm !== false ? aiDir.estBpm : state.bpm) || state.bpm || 120;
  aiDir.beatPeriodMs = clamp(60000 / effBpm, 320, 950);
  aiDir.nextBeatPredMs = nowMs + aiDir.beatPeriodMs;
  if (isRealHit) {
    aiDir.missedBeats = 0;
    micLiveStats.beatHitUntilMs = nowMs + 120;
  }
  aiDir.beatInBar++;
  if (aiDir.beatInBar > 4) {
    aiDir.beatInBar = 1;
    aiDir.totalBars++;
    aiDir.barInPhrase = (aiDir.barInPhrase % 16) + 1;

    if (aiDir.phase === "drop" && !isAiSlowBalladOverride()) {
      aiDir.fatigueScore = clamp(aiDir.fatigueScore + 0.055, 0, 1);
    } else {
      aiDir.fatigueScore = clamp(aiDir.fatigueScore - 0.08, 0, 1);
    }

    if (aiDir.pendingSwitch && !aiDir.manualPhase) {
      const nextPh = aiDir.pendingSwitch;
      aiDir.pendingSwitch = null;
      enterAiPhase(nextPh, nowMs, false);
    } else if ((aiDir.phase === "intro" || aiDir.phase === "build" || aiDir.phase === "drop") && (aiDir.barInPhrase === 1 || aiDir.barInPhrase === 9)) {
      if (nowMs >= aiDir.patternLockedUntilMs) {
        applyAiDirectorChoice(aiDir.phase, nowMs, false, false);
      }
    }
  }
}

function tickAiDirector(nowMs) {
  if (!aiDir.active || !aiDir.analyser || !aiDir.freqBuf || testRaw.active) return;
  // Cap 60 Hz agar HP layar 90/120Hz tidak menghitung FFT dobel (tetap 100% identik di 60Hz)
  if (aiDir.lastTickMs && (nowMs - aiDir.lastTickMs) < 15) return;
  aiDir.lastTickMs = nowMs;
  if (aiDir.ctx && aiDir.ctx.state === "suspended") {
    try { aiDir.ctx.resume(); } catch (e) {}
  }

  // Jika sumber dari Pemutar Lagu Aplikasi dan lagu sedang pause / selesai
  if (aiDir.isAppPlayer && (!audioEl || !audioEl.src || audioEl.paused || audioEl.ended)) {
    aiDir.bass = 0; aiDir.mid = 0; aiDir.high = 0; aiDir.flux = 0;
    micLiveStats.volume = 0; micLiveStats.bass = 0; micLiveStats.mid = 0; micLiveStats.high = 0;
    if (micLiveStats.eqBands) micLiveStats.eqBands.fill(0);
    if (!aiDir.manualPhase && state.aiDirector.autoStandby !== false && aiDir.phase !== "standby") {
      enterAiPhase("standby", nowMs, false);
    }
    updateAiDirectorHud(nowMs, getAiDna(), 0, 0, 0, 0);
    return;
  }

  aiDir.analyser.getByteFrequencyData(aiDir.freqBuf);
  aiDir.analyser.getByteTimeDomainData(aiDir.timeBuf);

  let peakAmp = 0;
  for (let i = 0; i < aiDir.timeBuf.length; i += 4) {
    const a = Math.abs(aiDir.timeBuf[i] - 128) / 128;
    if (a > peakAmp) peakAmp = a;
  }
  if (peakAmp > 0.96) aiDir.clippingUntilMs = nowMs + 600;

  const sr = (aiDir.ctx && aiDir.ctx.sampleRate) ? aiDir.ctx.sampleRate : 44100;
  const binHz = sr / aiDir.analyser.fftSize;
  // Mode Speaker HP menggeser jendela Bass ke 125-300Hz (area punch asli speaker HP yg tidak punya sub-bass 40-100Hz)
  const spkMode = !!aiDir.isPhoneSpeaker;
  const b1Start = Math.max(1, Math.floor((spkMode ? 125 : 38) / binHz));
  const b1End   = Math.max(b1Start + 1, Math.ceil((spkMode ? 300 : 155) / binHz));
  const b2Start = Math.floor((spkMode ? 350 : 300) / binHz);
  const b2End   = Math.min(aiDir.freqBuf.length - 1, Math.ceil(3000 / binHz));
  const b3Start = Math.floor(3000 / binHz);
  const b3End   = Math.min(aiDir.freqBuf.length - 1, Math.ceil(8000 / binHz));

  let sBass = 0, sMid = 0, sHigh = 0, flux = 0;
  for (let k = b1Start; k <= b1End; k++) sBass += aiDir.freqBuf[k];
  for (let k = b2Start; k <= b2End; k++) sMid += aiDir.freqBuf[k];
  for (let k = b3Start; k <= b3End; k++) sHigh += aiDir.freqBuf[k];

  const fluxEnd = Math.min(aiDir.freqBuf.length - 1, Math.ceil(5000 / binHz));
  for (let k = 1; k <= fluxEnd; k++) {
    const m = aiDir.freqBuf[k] / 255;
    const diff = m - aiDir.prevMag[k];
    if (diff > 0) flux += diff;
    aiDir.prevMag[k] = m;
  }

  const sfStart = Math.max(1, Math.floor(140 / binHz));
  const sfEnd = Math.min(aiDir.freqBuf.length - 1, Math.ceil(4200 / binHz));
  let logSum = 0, arithSum = 0, weightedFreqSum = 0, sfCount = 0;
  for (let k = sfStart; k <= sfEnd; k++) {
    const v = Math.max(1e-4, aiDir.freqBuf[k] / 255);
    logSum += Math.log(v);
    arithSum += v;
    weightedFreqSum += v * (k * binHz);
    sfCount++;
  }
  const arithMean = sfCount > 0 ? (arithSum / sfCount) : 1e-4;
  const geomMean = sfCount > 0 ? Math.exp(logSum / sfCount) : 1e-4;
  aiDir.spectralFlatness = clamp(geomMean / Math.max(1e-4, arithMean), 0, 1);
  if (arithSum > 0.05) {
    aiDir.spectralCentroidHz = aiDir.spectralCentroidHz * 0.85 + (weightedFreqSum / arithSum) * 0.15;
  }

  const bass = clamp(sBass / ((b1End - b1Start + 1) * 255), 0, 1);
  const mid  = clamp(sMid  / ((b2End - b2Start + 1) * 255), 0, 1);
  const high = clamp(sHigh / ((b3End - b3Start + 1) * 255), 0, 1);
  const normFlux = clamp(flux / (fluxEnd * 0.14), 0, 1);
  const totalEnergy = bass * 0.50 + mid * 0.30 + high * 0.20;

  aiDir.bass = bass; aiDir.mid = mid; aiDir.high = high; aiDir.flux = normFlux;

  aiDir.midEnvHistory.push({ t: nowMs, m: mid, b: bass });
  while (aiDir.midEnvHistory.length && (nowMs - aiDir.midEnvHistory[0].t) > 1600) {
    aiDir.midEnvHistory.shift();
  }

  // Sinkronkan ke monitor Equalizer 16-Band di Tab Indikator (tanpa throttle FFT)
  micLiveStats.owner = "ai";
  micLiveStats.active = true;
  micLiveStats.ctxState = aiDir.ctx ? aiDir.ctx.state : "running";
  micLiveStats.volume = clamp(Math.max(peakAmp, totalEnergy), 0, 1);
  micLiveStats.bass = bass;
  micLiveStats.mid = mid;
  micLiveStats.high = high;
  if (typeof extractEq16Bands === "function") {
    extractEq16Bands(aiDir.freqBuf, sr, aiDir.analyser.fftSize, micLiveStats.eqBands);
  }
  micLiveStats.clipping = nowMs < aiDir.clippingUntilMs;
  micLiveStats.bpm = (state.aiDirector.autoBpm !== false ? aiDir.estBpm : state.bpm) || state.bpm;

  // Kalibrasi Ruangan Fleksibel (maks 30 dtk, klik selesai kapan saja, sampel tiap 100ms + buang lonjakan 15%)
  if (aiDir.calibratingUntilMs > 0) {
    if (nowMs < aiDir.calibratingUntilMs) {
      if ((nowMs - aiDir.calLastSampleMs) >= 100) {
        aiDir.calLastSampleMs = nowMs;
        aiDir.calEnergySamples.push(totalEnergy);
        aiDir.calVocalSamples.push(mid / Math.max(0.02, bass));
      }
      const elapS = Math.max(0.1, (nowMs - aiDir.calStartMs) / 1000);
      if ($("#btnAiCalibrate")) $("#btnAiCalibrate").textContent = `✓ Selesai (${elapS.toFixed(1)}s/30s)`;
    } else {
      finalizeAiCalibration(false);
    }
  }

  aiDir.shortEnergy = aiDir.shortEnergy * 0.93 + totalEnergy * 0.07;
  aiDir.longEnergy  = aiDir.longEnergy  * 0.994 + totalEnergy * 0.006;
  aiDir.rollingBassAvg = aiDir.rollingBassAvg * 0.965 + bass * 0.035;
  if (bass > aiDir.rollingBassPeak) aiDir.rollingBassPeak = aiDir.rollingBassPeak * 0.72 + bass * 0.28;
  else aiDir.rollingBassPeak = Math.max(0.14, aiDir.rollingBassPeak * 0.996);

  if (normFlux > 0.38 && (aiDir.onsetTimes.length === 0 || (nowMs - aiDir.onsetTimes[aiDir.onsetTimes.length - 1]) > 95)) {
    aiDir.onsetTimes.push(nowMs);
  }
  while (aiDir.onsetTimes.length && (nowMs - aiDir.onsetTimes[0]) > 1500) aiDir.onsetTimes.shift();
  const onsetDensity = aiDir.onsetTimes.length;
  aiDir.lastOnsetDensity = onsetDensity;
  aiDir.lastEnergyRatio = aiDir.shortEnergy / Math.max(0.04, aiDir.longEnergy);

  const sens = clamp(state.aiDirector.sens || 65, 20, 95);
  const bassThresh = 1.0 - (sens / 100) * 0.78;
  const normBass = clamp(bass / Math.max(0.15, aiDir.rollingBassPeak), 0, 1);
  const noiseFloor = aiDir.isAppPlayer ? 0.015 : (state.aiDirector.noiseFloor || 0.04);

  // Deteksi Beat + Flywheel Phase-Locked Clock (tetap jalan meski fase dikunci manual!)
  const isBassBeat = totalEnergy > noiseFloor && normBass >= bassThresh && bass > aiDir.rollingBassAvg * 1.18 && (nowMs - aiDir.lastBeatMs) > 280;
  if (isBassBeat) {
    const dtBeat = aiDir.lastBeatMs > 0 ? (nowMs - aiDir.lastBeatMs) : 0;
    aiDir.lastBeatMs = nowMs;

    if (dtBeat >= 320 && dtBeat <= 950) {
      aiDir.beatIntervals.push(dtBeat);
      if (aiDir.beatIntervals.length > 8) aiDir.beatIntervals.shift();
      if (aiDir.beatIntervals.length >= 4) {
        const srt = aiDir.beatIntervals.slice().sort((a, b) => a - b);
        const calcBpm = Math.round(clamp(60000 / srt[Math.floor(srt.length / 2)], 65, 185));
        if (state.aiDirector.autoBpm !== false) {
          aiDir.estBpm = calcBpm;
          if (Math.abs(state.bpm - aiDir.estBpm) >= 2) {
            state.bpm = aiDir.estBpm;
            if ($("#bpmInput")) $("#bpmInput").value = String(state.bpm);
          }
        } else {
          aiDir.estBpm = state.bpm || 120;
        }
      }
    }

    if (aiDir.phase === "standby" || aiDir.phase === "mc") {
      if ((nowMs - aiDir.lastWakeBeatMs) < 1600) aiDir.wakeBeatCount++;
      else aiDir.wakeBeatCount = 1;
      aiDir.lastWakeBeatMs = nowMs;
    } else {
      aiDir.dropBeatHits++;
    }

    advanceAiBeatGrid(nowMs, true);
  } else if (aiDir.phase !== "standby" && aiDir.phase !== "break" && (totalEnergy > noiseFloor || aiDir.manualPhase) && nowMs >= aiDir.nextBeatPredMs && (aiDir.missedBeats < 2 || aiDir.manualPhase)) {
    aiDir.missedBeats++;
    advanceAiBeatGrid(nowMs, false);
  }

  // Reward otomatis jika gaya bertahan > 10 detik tanpa ditolak operator
  if (!aiDir.rewardedCurrent && aiDir.currentItemKey && (aiDir.phase === "intro" || aiDir.phase === "build" || aiDir.phase === "drop")) {
    if ((nowMs - aiDir.choiceStartedMs) > 10000) {
      aiDir.rewardedCurrent = true;
      rewardOrPenalizeCurrentAiBundle(+0.35);
    }
  }

  const dna = getAiDna();
  const tun = getAiTuning();

  // JIKA FASE DIKUNCI MANUAL -> PATUH TOTAL, TIDAK PERNAH LOMPAT FASE SENDIRI!
  if (aiDir.manualPhase) {
    if (aiDir.phase !== aiDir.manualPhase) {
      enterAiPhase(aiDir.manualPhase, nowMs, true);
    }
    if (state.aiDirector.hybridEnabled && state.aiDirector.hybridTrigger === "periodic") {
      maybeTriggerAiHybrid("periodic", nowMs);
    }
    updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux);
    return;
  }

  // === DETEKSI FASE OTOMATIS (MENGIKUTI PARAMETER PANEL TUNING & IZIN CO-PILOT) ===
  const inPhaseMs = nowMs - aiDir.phaseEnteredMs;
  const standbyMs = clamp(Number(tun.standbySec) || 5, 3, 12) * 1000;
  const mcHoldMs = clamp(Number(tun.mcHoldSec) || 3.5, 1.5, 6.0) * 1000;
  const phaseLockMs = clamp(Number(tun.phaseLockSec) || 7, 2, 12) * 1000;
  const dropBassMin = clamp(Number(tun.dropBassMin) || 0.36, 0.15, 0.65);
  const dropRatio = clamp(Number(tun.dropRatio) || 1.35, 1.10, 1.80);
  const calmRelease = clamp(Number(tun.calmRelease) || 0.85, 0.60, 1.05);
  const allowAutoFreeze = !!state.aiDirector.autoFreeze;
  const allowAutoStandby = state.aiDirector.autoStandby !== false;

  const isBroadbandNoise = !aiDir.isAppPlayer && aiDir.spectralFlatness > 0.62 && bass < 0.20;
  const isSilentOrNoise = totalEnergy < noiseFloor || (totalEnergy < noiseFloor * 1.35 && isBroadbandNoise);

  if (isSilentOrNoise) {
    if (!aiDir.silentSinceMs) aiDir.silentSinceMs = nowMs;
    const silentDur = nowMs - aiDir.silentSinceMs;
    aiDir.mcDominantSinceMs = 0;
    aiDir.dropCandSinceMs = 0;
    aiDir.buildCandSinceMs = 0;
    aiDir.musicConfirmSinceMs = 0;

    if (allowAutoFreeze && aiDir.phase === "drop" && totalEnergy < noiseFloor * 0.72 && silentDur >= 1200 && silentDur < 4000) {
      enterAiPhase("break", nowMs, true);
    } else if (aiDir.phase === "break" && (inPhaseMs >= 4000 || silentDur >= standbyMs)) {
      enterAiPhase(allowAutoStandby ? "standby" : "intro", nowMs, false);
    } else if (allowAutoStandby && silentDur >= standbyMs && aiDir.phase !== "standby") {
      enterAiPhase("standby", nowMs, false);
    }
  } else {
    if (aiDir.phase === "standby" || aiDir.phase === "mc") {
      const isHarmonicMusic = aiDir.spectralFlatness < 0.54 && (bass > noiseFloor * 1.3 || mid > noiseFloor * 1.5);
      if (isHarmonicMusic) {
        if (!aiDir.musicConfirmSinceMs) aiDir.musicConfirmSinceMs = nowMs;
      } else {
        aiDir.musicConfirmSinceMs = 0;
        aiDir.wakeBeatCount = 0;
      }
      const sustainedMusicMs = aiDir.musicConfirmSinceMs ? (nowMs - aiDir.musicConfirmSinceMs) : 0;
      const confirmedMusicWake = aiDir.isAppPlayer ? (totalEnergy > noiseFloor) : (sustainedMusicMs >= 1800 || aiDir.wakeBeatCount >= 2);

      if (!confirmedMusicWake) {
        if (allowAutoStandby && aiDir.silentSinceMs && (nowMs - aiDir.silentSinceMs) >= standbyMs && aiDir.phase !== "standby") {
          enterAiPhase("standby", nowMs, false);
        }
        updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux);
        return;
      }
    }

    aiDir.silentSinceMs = 0;
    aiDir.lastAudioMs = nowMs;

    let pauseFrames = 0;
    for (let k = 0; k < aiDir.midEnvHistory.length; k++) {
      if (aiDir.midEnvHistory[k].m < noiseFloor * 1.15) pauseFrames++;
    }
    const pauseRatio = aiDir.midEnvHistory.length > 6 ? (pauseFrames / aiDir.midEnvHistory.length) : 0;
    const vocalRatio = mid / Math.max(0.02, bass);
    const isChoppySpeech = pauseRatio >= 0.22 || aiDir.spectralFlatness > 0.44;
    const mcRatioGate = state.aiDirector.vocalBaseRatio * dna.mcRatioMul * (aiDir.isPhoneSpeaker ? 1.32 : 1.0);
    const mcBassCap = aiDir.isPhoneSpeaker ? 0.16 : 0.22;
    const isVocalOnly = !state.aiDirector.bypassMc && mid > noiseFloor * 1.6 && vocalRatio > mcRatioGate && bass < mcBassCap && isChoppySpeech;

    if (isVocalOnly) {
      if (!aiDir.mcDominantSinceMs) aiDir.mcDominantSinceMs = nowMs;
      if ((nowMs - aiDir.mcDominantSinceMs) >= mcHoldMs && aiDir.phase !== "mc") {
        enterAiPhase("mc", nowMs, false);
      }
    } else {
      aiDir.mcDominantSinceMs = 0;
      const energyRatio = aiDir.lastEnergyRatio;

      const effDropBassMin = aiDir.isPhoneSpeaker ? (dropBassMin * 0.84) : dropBassMin;
      const isDropRaw = bass > effDropBassMin && (bass > aiDir.rollingBassAvg * (dropRatio + 0.08) || energyRatio > dropRatio);
      if (isDropRaw) {
        if (!aiDir.dropCandSinceMs) aiDir.dropCandSinceMs = nowMs;
        aiDir.highEnergyUntilMs = nowMs + phaseLockMs + 1000;
      } else {
        aiDir.dropCandSinceMs = 0;
        aiDir.dropBeatHits = 0;
      }
      const dropConfirmed = aiDir.dropCandSinceMs > 0 && ((nowMs - aiDir.dropCandSinceMs) >= 600 || aiDir.dropBeatHits >= 2);

      const isBuildRaw = (energyRatio > Math.max(1.08, dropRatio - 0.18) && onsetDensity >= 6) || (normFlux > 0.52 && onsetDensity >= 7);
      if (isBuildRaw && !dropConfirmed) {
        if (!aiDir.buildCandSinceMs) aiDir.buildCandSinceMs = nowMs;
      } else {
        aiDir.buildCandSinceMs = 0;
      }
      const buildConfirmed = aiDir.buildCandSinceMs > 0 && (nowMs - aiDir.buildCandSinceMs) >= 1500;

      if (dropConfirmed) {
        aiDir.dropCalmSinceMs = 0;
        const canEnterDrop = aiDir.phase === "build" ? (inPhaseMs >= 2500) : (aiDir.phase === "break" || nowMs >= aiDir.phaseLockedUntilMs);
        if (aiDir.phase !== "drop" && canEnterDrop) {
          enterAiPhase("drop", nowMs, true);
        }
      } else if (buildConfirmed) {
        aiDir.dropCalmSinceMs = 0;
        const canEnterBuild = (aiDir.phase === "intro" && nowMs >= aiDir.phaseLockedUntilMs) || (aiDir.phase === "drop" && inPhaseMs >= phaseLockMs + 1500);
        if (aiDir.phase !== "build" && canEnterBuild) {
          enterAiPhase("build", nowMs, false);
        }
      } else {
        if (aiDir.phase === "standby" || aiDir.phase === "mc" || aiDir.phase === "break") {
          enterAiPhase("intro", nowMs, false);
        } else if (aiDir.phase === "drop" && inPhaseMs >= phaseLockMs && energyRatio < calmRelease) {
          if (!aiDir.dropCalmSinceMs) aiDir.dropCalmSinceMs = nowMs;
          if ((nowMs - aiDir.dropCalmSinceMs) >= 2800) {
            aiDir.pendingSwitch = "intro";
          }
        } else if (aiDir.phase === "build" && inPhaseMs >= phaseLockMs && onsetDensity < 4) {
          aiDir.pendingSwitch = "intro";
        } else {
          aiDir.dropCalmSinceMs = 0;
        }
      }

      if (state.aiDirector.hybridEnabled && state.aiDirector.hybridTrigger === "periodic") {
        maybeTriggerAiHybrid("periodic", nowMs);
      }
    }
  }

  updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux);
}

function updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux) {
  if (activeTab === "ai" && (nowMs - aiDir.lastUiMs) >= 85) {
    aiDir.lastUiMs = nowMs;
    const pB = Math.round(bass * 100), pM = Math.round(mid * 100), pH = Math.round(high * 100), pF = Math.round(normFlux * 100);
    if ($("#aiBassBar")) $("#aiBassBar").style.width = pB + "%";
    if ($("#aiMidBar"))  $("#aiMidBar").style.width  = pM + "%";
    if ($("#aiHighBar")) $("#aiHighBar").style.width = pH + "%";
    if ($("#aiFluxBar")) $("#aiFluxBar").style.width = pF + "%";
    if ($("#aiBassPct")) $("#aiBassPct").textContent = pB + "%";
    if ($("#aiMidPct"))  $("#aiMidPct").textContent  = pM + "%";
    if ($("#aiHighPct")) $("#aiHighPct").textContent = pH + "%";
    if ($("#aiFluxPct")) $("#aiFluxPct").textContent = pF + "%";
    if ($("#aiClipBadge")) $("#aiClipBadge").classList.toggle("hidden", nowMs >= aiDir.clippingUntilMs);
    const slowTag = isAiSlowBalladOverride() ? " · Slow" : "";
    const bpmShown = (state.aiDirector.autoBpm !== false ? aiDir.estBpm : state.bpm) || state.bpm;
    const lockTag = aiDir.manualPhase ? " · 🔒" : "";
    if ($("#aiBarReadout")) $("#aiBarReadout").textContent = `Bar ${aiDir.barInPhrase}/16 · Beat ${aiDir.beatInBar}/4 · ${bpmShown} BPM${slowTag}${lockTag}`;

    // Readout DSP mentah di Panel Tuning (memudahkan pencocokan angka slider saat cek sound)
    const rawEl = $("#aiDspRawReadout");
    if (rawEl) {
      const nfPct = Math.round((aiDir.isAppPlayer ? 0.015 : (state.aiDirector.noiseFloor || 0.04)) * 100);
      const gainVal = Number((state.aiDirector && state.aiDirector.audioGain) ?? 1.0).toFixed(1);
      const spkTag = aiDir.isPhoneSpeaker ? " · Spk125-300Hz" : "";
      rawEl.textContent = `Bass ${pB}% · Ratio ${(aiDir.lastEnergyRatio || 1).toFixed(2)}× · LongE ${Math.round((aiDir.longEnergy || 0) * 100)}% · Noise ${nfPct}% · Onset ${aiDir.lastOnsetDensity || 0} · Gain ${gainVal}×${spkTag}`;
    }

    const patDef = PATTERNS_DEF[aiDir.currentPattern];
    const palObj = dna.palettes[aiDir.currentPaletteIdx % dna.palettes.length];
    let choiceTxt = patDef ? patDef[0].replace(/^★\s*/, "") : aiDir.currentPattern;
    if (aiDir.currentCueBtnId) {
      const fC = findCueButtonAnywhere(aiDir.currentCueBtnId);
      if (fC) choiceTxt = "Cue: " + fC.btn.name;
    } else if (aiDir.phase === "mc") choiceTxt = "Parkir Rapi · Dim 50%";
    else if (aiDir.phase === "standby") choiceTxt = "Breathing Halus";
    else if (aiDir.phase === "break") choiceTxt = "Freeze Dramatis";
    else if (palObj) choiceTxt += ` · ${palObj.a}/${palObj.b}`;
    if ($("#aiChoiceReadout")) $("#aiChoiceReadout").textContent = choiceTxt;
  }
}

// ============================================================================
// AI HYBRID ONLINE ENGINE (UNIVERSAL AI HUB · GENRE->PROFILE · TTL 120s · MANUAL LOCK SAFE)
// ============================================================================
function toggleAiHybridMode() {
  state.aiDirector.hybridEnabled = !state.aiDirector.hybridEnabled;
  persist();
  syncAiHybridUI();
  const on = state.aiDirector.hybridEnabled;
  if (on) {
    const prov = getActiveOnlineProvider();
    const caps = getActiveAiCapabilities(prov);
    if (prov === "offline" || prov === "termux" || !getAiProviderKey(prov)) {
      if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = "⚠ API Key Gemini/OpenRouter kosong — tetap jalan 100% offline sampai API Key diisi di Universal AI Hub.";
      showToast("AI Hybrid ON (isi API Key Gemini atau OpenRouter di kartu bawah).", "warn");
    } else if (prov === "openrouter" && !caps.audio) {
      if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = `⚠ Model OpenRouter aktif (${caps.modelId}) tidak mendukung input audio WAV — pilih model bertanda 🎙 atau Gemini.`;
      showToast("Model OpenRouter aktif belum mendukung audio — pilih model bertanda 🎙.", "warn");
    } else {
      if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = `✓ AI Hybrid Siaga (${getAiProviderLabel(prov)} · timeout ${Math.round(getAiTimeoutMs() / 1000)} dtk · TTL 120 dtk) — fallback otomatis ke offline.`;
      showToast(`🌐 AI Hybrid Online AKTIF (${getAiProviderLabel(prov)}).`, "ok");
      if (aiDir.active && aiDir.phase !== "standby") {
        runAiHybridCheck("manual");
      }
    }
  } else {
    aiDir.hybridHint = null;
    if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = "Mode Offline penuh aktif (0 kuota API).";
    showToast("AI Hybrid Online dimatikan (100% Offline).");
  }
}

function maybeTriggerAiHybrid(reason, nowMs) {
  if (!state.aiDirector.hybridEnabled || !aiDir.active || aiDir.hybridBusy) return;
  const cooldown = reason === "periodic" ? 60000 : 22000;
  if ((nowMs - aiDir.hybridLastCallMs) < cooldown) return;
  if (reason === "song" && aiDir.isAppPlayer && audioEl && audioEl.src) {
    if (audioEl.src === aiDir.hybridLastTrack && (nowMs - aiDir.hybridLastCallMs) < 45000) return;
    aiDir.hybridLastTrack = audioEl.src;
    aiDir.hybridHint = null;
  }
  runAiHybridCheck(reason);
}

function encodeMonoWavBase64(floatSamples, srcRate, targetRate = 8000) {
  const ratio = Math.max(1, srcRate / targetRate);
  const outLen = Math.max(1, Math.floor(floatSamples.length / ratio));
  const dataBytes = outLen * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let pos = 44;
  for (let i = 0; i < outLen; i++) {
    const idx = Math.min(floatSamples.length - 1, Math.floor(i * ratio));
    const s = clamp(floatSamples[idx], -1, 1);
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    pos += 2;
  }
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function captureAiClipWavBase64(durMs = 4500) {
  return new Promise((resolve, reject) => {
    if (!aiDir.active || !aiDir.ctx || !aiDir.analyser) {
      reject(new Error("AI Auto-Director belum aktif."));
      return;
    }
    const ctx = aiDir.ctx;
    const srcAnalyser = aiDir.analyser;
    const sr = ctx.sampleRate || 44100;
    const chunks = [];
    let totalSamples = 0;
    const maxSamples = Math.ceil((durMs / 1000) * sr);
    let done = false;

    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const muteGain = ctx.createGain();
    muteGain.gain.value = 0;

    const finish = () => {
      if (done) return;
      done = true;
      try { srcAnalyser.disconnect(proc); } catch (e) {}
      try { proc.disconnect(); muteGain.disconnect(); } catch (e) {}
      if (!totalSamples) {
        reject(new Error("Sampel audio kosong."));
        return;
      }
      const merged = new Float32Array(totalSamples);
      let off = 0;
      chunks.forEach((c) => { merged.set(c, off); off += c.length; });
      resolve(encodeMonoWavBase64(merged, sr, 8000));
    };

    proc.onaudioprocess = (ev) => {
      if (done) return;
      const inp = ev.inputBuffer.getChannelData(0);
      const copy = new Float32Array(inp.length);
      copy.set(inp);
      chunks.push(copy);
      totalSamples += copy.length;
      if (totalSamples >= maxSamples) finish();
    };

    srcAnalyser.connect(proc);
    proc.connect(muteGain);
    muteGain.connect(ctx.destination);
    setTimeout(finish, durMs + 350);
  });
}

async function runAiHybridCheck(reason = "manual") {
  if (aiDir.hybridBusy) return;
  if (!aiDir.active) {
    if (reason === "manual") showToast("Aktifkan AI Auto-Director dulu.", "warn");
    return;
  }
  const prov = getActiveOnlineProvider();
  if (prov === "offline" || prov === "termux" || !getAiProviderKey(prov)) {
    if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = "⚠ API Key Gemini/OpenRouter belum diisi — berjalan 100% offline.";
    if (reason === "manual") showToast("Isi API Key Gemini atau OpenRouter di Universal AI Hub dulu.", "warn");
    return;
  }

  aiDir.hybridBusy = true;
  aiDir.hybridLastCallMs = activeNowMs || performance.now();
  if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = `🎙 Merekam 4.5 dtk & analisa suasana via ${getAiProviderLabel(prov)}...`;

  try {
    const wavB64 = await captureAiClipWavBase64(4500);
    if (!aiDir.active) return;
    const prompt =
      "Kamu asisten operator lampu panggung Zaskia3D. Dengarkan klip audio 4.5 detik ini dan balas HANYA 1 objek JSON valid tanpa markdown: " +
      '{"kind":"music|mc|silent","mood":"warm|bright|hype|chill","genre":"koplo|pop|dj|akustik|formal|mc","note":"maks 4 kata"}';

    const out = await callUniversalAiChat({
      provider: prov,
      feature: "AI Hybrid Online",
      userPrompt: prompt,
      audioBase64: wavB64,
      audioMime: "audio/wav",
      temperature: 0.2,
      expectJson: true,
      countsAsFallback: true,
      timeoutMs: getAiTimeoutMs(15000),
      onStep: (m) => { if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = "🌐 " + m; }
    });

    const clean = out.text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
    const parsed = JSON.parse(s >= 0 && e > s ? clean.slice(s, e + 1) : clean);
    const mood = ["warm", "bright", "hype", "chill"].includes(parsed.mood) ? parsed.mood : "hype";
    const kind = ["music", "mc", "silent"].includes(parsed.kind) ? parsed.kind : "music";
    const genre = String(parsed.genre || "").toLowerCase().trim().slice(0, 20);
    const mappedProfile = mapHybridGenreToProfile(genre);
    const note = String(parsed.note || genre || mood).slice(0, 36);

    if (!aiDir.active) return;
    aiDir.hybridHint = {
      kind,
      mood,
      genre,
      profile: mappedProfile,
      note,
      atMs: activeNowMs || performance.now(),
      model: out.model
    };

    // Patuh penuh pada Kunci Fase Manual: jangan menyerobot ke MC jika fase sedang dikunci!
    if (kind === "mc" && !aiDir.manualPhase && !state.aiDirector.bypassMc && aiDir.active && aiDir.phase !== "mc") {
      enterAiPhase("mc", activeNowMs || performance.now(), false);
    }

    const profTag = (state.aiDirector.hybridApplyProfile && mappedProfile) ? ` · Gaya ${AI_DNA_PROFILES[mappedProfile].label}` : "";
    const msg = `✓ Hybrid (${out.model} · ${(out.latencyMs / 1000).toFixed(1)}s): ${note} · Mood ${mood.toUpperCase()}${profTag}`;
    if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = msg;
    pushSystemLog("AI Hybrid: " + msg);
  } catch (err) {
    const errMsg = (err && err.message) ? err.message : "Offline";
    if ($("#aiHybridStatus")) $("#aiHybridStatus").textContent = `⚡ Fallback Offline (${errMsg}) — mesin DSP offline tetap jalan.`;
  } finally {
    aiDir.hybridBusy = false;
    if (typeof renderAiDiagnosticCard === "function" && activeTab === "indikator") renderAiDiagnosticCard();
  }
}
