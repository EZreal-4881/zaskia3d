"use strict";
/* ============================================================================
   Zaskia3D — ency/14-ai-helper.js: Asisten AI Ensiklopedia (v16.0.0)
   - Terintegrasi 1 Pintu ke Universal AI Hub (Gemini Native / OpenRouter.ai / Termux / Offline)
   - Animasi Proses Berpikir Ringan (Pure CSS Dots + Shimmer + Live Stepper & Timer)
   - Kotak Lipat "🧠 Proses Berpikir AI" (Reasoning asli / Konteks Rig & Kartu yang dibaca)
   - Timeout Manual (15-60 dtk), Tombol Batal, Audit Setup 1-Klik, Latihan 3 Soal & Foto Manual DMX
   ============================================================================ */

let encyAiMessages = []; // { role:"user"|"ai", text, badge, thoughtTitle, thoughtText, actions:[], quiz:null, manualPreview:null }
let encyAiStyle = "ringkas"; // "ringkas" | "detail"
let encyAiBusy = false;
let encyAiAbortCtrl = null;
let encyAiReqSeq = 0;
let encyAiCardContext = null;
let encyAiStepText = "";
let encyAiStartedAtMs = 0;
let encyAiTimerHandle = null;

const ENCY_AI_QUICK_CHIPS = [
  "Urutan setup Beam dari 0 sampai siap pakai?",
  "Kenapa fader warna atau posisi tidak mau berubah?",
  "Cara pakai OpenRouter.ai & pilih model manual?",
  "Cara pakai Kunci Fase Manual & Tuning Parameter AI Director?",
  "Sinyal Wi-Fi ESP32 lemah atau putus, cek apa dulu?"
];

const ENCY_QUIZ_BANK = [
  {
    q: "Lampu Beam tidak mau berubah saat kamu geser fader di Tab Fader. Apa langkah tercepat untuk mengecek penyebabnya?",
    opts: [
      "Uninstall aplikasi lalu install ulang",
      "Buka Tab Indikator → Radar Prioritas Layer untuk melihat layer aktif (Test Raw / Look / Cue)",
      "Matikan Wi-Fi HP lalu nyalakan lagi"
    ],
    ans: 1,
    why: "Radar Prioritas Layer di Tab Indikator langsung menunjukkan lapisan mana yang menindih Fader Dasar dan menyediakan tombol ✕ 1 klik.",
    cardId: "sol_layers"
  },
  {
    q: "Saat jeda doa, kamu hanya ingin mematikan sorotan Beam tanpa memadamkan lampu Par LED panggung. Tombol mana yang tepat?",
    opts: ["BLACKOUT", "🅿 Safe Park", "Lamp OFF (tahan 3 dtk)"],
    ans: 1,
    why: "Safe Park hanya memadamkan & memarkir Beam (Dim 0, Pan/Tilt netral) tanpa mengubah Par LED maupun Strobo.",
    cardId: "lv_safepark"
  },
  {
    q: "Setelah selesai mengetes channel lampu baru di Tab Test Manual Raw, hal apa yang WAJIB dilakukan sebelum acara live?",
    opts: [
      "Biarkan Output Test menyala saja",
      "Matikan Output Test agar mesin Live tidak dibypass, lalu aktifkan Live Lock",
      "Tekan Reset Universal 5 detik"
    ],
    ans: 1,
    why: "Selama Output Test Raw menyala, seluruh mesin Live (Fader, FX, Cue, AI) sengaja dibypass total.",
    cardId: "tst_raw"
  },
  {
    q: "Bagaimana cara membuka kembali kunci pengaman Live Lock (🔒 Locked) di header kanan atas?",
    opts: [
      "Klik 1 kali cepat",
      "Tahan tombol 🔒 Locked selama 1.5 detik sampai bar penuh",
      "Tutup paksa aplikasi"
    ],
    ans: 1,
    why: "Live Lock dikunci dengan 1 klik, dan dibuka dengan ditahan 1.5 detik agar tidak terbuka tidak sengaja saat acara.",
    cardId: "m_livelock"
  },
  {
    q: "Apa fungsi opsi MIB (Move-In-Black) saat membuat Tombol Cue?",
    opts: [
      "Mengubah warna semua lampu menjadi hitam",
      "Menggerakkan kepala Beam ke posisi tujuan saat masih gelap, baru menyalakan cahaya setelah sampai",
      "Menyalakan strobo otomatis saat blackout"
    ],
    ans: 1,
    why: "MIB memakai 60% waktu fade pertama untuk memutar Pan/Tilt dalam kondisi gelap (Dim 0), lalu 40% sisanya membuka cahaya.",
    cardId: "cue_mib"
  },
  {
    q: "Warna atau Gobo di Redsun Beam 271 tiba-tiba balik jadi putih polos setelah redup. Pelindung apa yang harus aktif di Editor Profil Redsun?",
    opts: [
      "Dim 255-Lock, Auto-Nudge, dan Software Strobe",
      "OTA Wi-Fi dan Hidden SSID",
      "Pause 3D dan Invert Pan"
    ],
    ans: 0,
    why: "Tiga pelindung tersebut menjaga agar Redsun 271 tidak mereset Color/Gobo Wheel saat dimmer turun atau strobe berubah.",
    cardId: "sol_reset_color"
  },
  {
    q: "Jika kamu lupa sandi Wi-Fi ESP32 setelah menggantinya dari aplikasi, bagaimana cara meresetnya langsung di lapangan tanpa laptop?",
    opts: [
      "Tahan tombol fisik BOOT (GPIO 0) di board ESP32 selama 5 detik",
      "Cabut kabel XLR lampu",
      "Ganti tema aplikasi ke Terang"
    ],
    ans: 0,
    why: "Menahan tombol fisik BOOT selama 5 detik langsung mengembalikan Wi-Fi ESP32 ke Zaskia lighting / zaskialighting / Ch 6 / TX Default.",
    cardId: "dmx_esp32_ssid_boot"
  },
  {
    q: "Saat memakai mode TX Power 19.5 dBm di ESP32 dan muncul peringatan BROWNOUT, apa artinya dan apa tindakan terbaik?",
    opts: [
      "Sinyal terlalu kuat, harus menjauhkan HP",
      "Suplai daya 5V drop saat pancar penuh — turunkan ke 17.0 / 15.0 dBm atau pasang kapasitor 470-1000µF di 5V-GND",
      "Bohlam Beam perlu diganti"
    ],
    ans: 1,
    why: "ESP32 otomatis menurunkan TX 1 tingkat jika terjadi brownout saat boot agar tidak restart berulang saat acara.",
    cardId: "dmx_esp32_brownout"
  }
];

/* ============================================================================
   LIVE STEPPER & TIMER FOR THINKING ANIMATION (PURE CSS + LIGHTWEIGHT TIMER)
   ============================================================================ */
function startEncyAiLoadingTicker(initialStep) {
  encyAiStepText = initialStep || "Memindai kartu Zaskia3D & kondisi rig...";
  encyAiStartedAtMs = performance.now();
  if (encyAiTimerHandle) clearInterval(encyAiTimerHandle);
  encyAiTimerHandle = setInterval(() => {
    if (!encyAiBusy) {
      clearInterval(encyAiTimerHandle);
      encyAiTimerHandle = null;
      return;
    }
    const elapsedSec = ((performance.now() - encyAiStartedAtMs) / 1000).toFixed(1);
    const maxSec = Math.round((typeof getAiTimeoutMs === "function" ? getAiTimeoutMs() : 30000) / 1000);
    const tEl = $("#encyAiLiveTimer");
    const sEl = $("#encyAiLiveStep");
    if (tEl) tEl.textContent = `${elapsedSec} dtk / ${maxSec} dtk`;
    if (sEl) sEl.textContent = encyAiStepText;
  }, 200);
}

function updateEncyAiStep(stepMsg) {
  encyAiStepText = stepMsg || encyAiStepText;
  const sEl = $("#encyAiLiveStep");
  if (sEl) sEl.textContent = encyAiStepText;
}

function stopEncyAiLoadingTicker() {
  if (encyAiTimerHandle) {
    clearInterval(encyAiTimerHandle);
    encyAiTimerHandle = null;
  }
}

/* ============================================================================
   REAL-TIME LIVE SNAPSHOT & 1-CLICK SETUP AUDIT (100% OFFLINE ENGINE)
   ============================================================================ */
function buildEncyLiveSnapshot() {
  const fxList = state.fx || [];
  const brandMap = {};
  fxList.forEach((f) => {
    const nm = getProfileShortName(getFixtureProfile(f));
    brandMap[nm] = (brandMap[nm] || 0) + 1;
  });
  const brandSummary = Object.entries(brandMap).map(([k, v]) => `${v}x ${k}`).join(", ") || "0 lampu";

  const activeLayers = [];
  if (testRaw && testRaw.active) activeLayers.push("Test Raw AKTIF (bypass mesin Live!)");
  if (blackout) activeLayers.push("BLACKOUT AKTIF");
  if (typeof faderBlind !== "undefined" && faderBlind) activeLayers.push("Blind Edit AKTIF (Art-Net ditahan di frame lama!)");
  if (typeof dmxPark !== "undefined" && Object.keys(dmxPark).length) activeLayers.push(`DMX Park AKTIF (${Object.keys(dmxPark).length} Ch dikunci!)`);
  if (typeof faderHighlight !== "undefined" && faderHighlight) {
    const llOn = typeof isFaderLowlightActive === "function" && isFaderLowlightActive();
    activeLayers.push(llOn ? "Highlight + Lowlight (HL+LL) AKTIF (terpilih putih terang, non-terpilih redup/padam!)" : "Highlight (HL) AKTIF (terpilih putih terang, lainnya padam!)");
  }
  if (liveOverride && liveOverride.color) activeLayers.push(`Warna Override (${liveOverride.color.key})`);
  if (typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics()) activeLayers.push("Optik Override Live AKTIF");
  if (typeof getActiveSubDimSummary === "function" && getActiveSubDimSummary().anyReduced) {
    const sb = getActiveSubDimSummary();
    const gmDesc = (sb.items && sb.items.length)
      ? sb.items.map((it) => { const p = []; if (it.mute) p.push("MUTE"); else if (it.pct < 100) p.push(`${it.pct}%${it.mode === "limit" ? " LIM" : ""}`); if (it.hue) p.push(`H${it.hue > 0 ? "+" : ""}${it.hue}°`); if (it.sat < 100) p.push(`SAT ${it.sat}%`); if (it.strobe > 0) p.push(`STR ${it.strobe}`); return `${it.name} ${p.length ? p.join(" ") : (it.pct + "%")}`; }).join(", ")
      : `Beam ${sb.b}%, Par ${sb.p}%, Str ${sb.s}%`;
    activeLayers.push(`Group Master aktif (${gmDesc})`);
  }
  if (liveOverride && liveOverride.look) activeLayers.push(`Look Instan (${LOOK_LABELS[liveOverride.look] || liveOverride.look})`);
  if (typeof cueSlots !== "undefined" && cueSlots.length) activeLayers.push(`Cue Aktif (${cueSlots.map((s) => s.curBtn ? s.curBtn.name : "").filter(Boolean).join(" + ")})`);
  if (aiDir && aiDir.active) activeLayers.push(`AI Auto-Director (${aiDir.manualPhase ? "LOCK " : ""}${aiDir.phase}, ${aiDir.isPhoneSpeaker ? "SpeakerHP, " : ""}Gain=${Number((state.aiDirector && state.aiDirector.audioGain) ?? 1).toFixed(1)}x, EQ16=${((state.aiDirector && state.aiDirector.eq16Gains) || []).filter((x) => Math.abs(x) >= 0.1).length}b, AutoFreeze=${state.aiDirector.autoFreeze ? "ON" : "OFF"})`);
  if ((patTargets && patTargets.length) || parPatActive || strobePatActive) activeLayers.push(`FX Pola (${[patTargets && patTargets.length ? "B:" + state.pp.type : "", parPatActive ? "P:" + state.ppPar.type : "", strobePatActive ? "S:" + state.ppStrobe.type : ""].filter(Boolean).join("+")})`);
  if (chaseRunning) activeLayers.push("Chase AKTIF");

  const dmxCheck = (typeof analyzeDmxChannels === "function") ? analyzeDmxChannels(state.fx) : { conflictCount: 0, overflowCount: 0 };
  const e32 = (typeof esp32Monitor !== "undefined" && esp32Monitor.status) ? esp32Monitor.status : null;
  const e32Txt = e32
    ? `TX=${ESP32_TX_LABELS[e32.txMode]} (${e32.actualTxDbm}dBm), Ch=${e32.wifiChannel}, RSSI=${e32.rssi}dBm, Mode=${e32.activeWifiMode === 1 ? "Router" : (e32.fallbackAp ? "FallbackAP" : "AP")}, DMX=${e32.dmxTiming === 1 ? "Aman25Hz" : "Standar40Hz"}, OTA=${e32.otaEnabled ? "ON!" : "OFF"}, Brownout=${e32.brownout ? "YA!" : "Tidak"}`
    : `Belum diping (Setelan lokal: TX=${ESP32_TX_LABELS[(state.esp32Cfg && state.esp32Cfg.txMode) || 0]}, Ch=${(state.esp32Cfg && state.esp32Cfg.wifiChannel) || 6})`;

  return {
    summaryText:
      `Rig: ${fxList.length} unit (${brandSummary}) · Panggung ${state.stage.width}×${state.stage.depth}m (${(state.stage.trusses || []).length} truss, Batas3D=${(state.stage.enclosure && state.stage.enclosure.enabled) ? "ON" : "OFF"}) · ${state.maxCh}Ch · Master ${masterDim}% · LiveLock=${liveLocked ? "ON" : "OFF"} · Pause3D=${pause3D ? "ON" : "OFF"}\n` +
      `Layer Aktif: ${activeLayers.length ? activeLayers.join(" | ") : "Fader Dasar saja"}\n` +
      `DMX: bentrok=${dmxCheck.conflictCount}, overflow=${dmxCheck.overflowCount} · Art-Net=${state.artnet.enabled ? "LIVE (" + artNetPps + "Hz)" : "STOP"} · Failsafe=${state.artnet.failsafeEnabled !== false ? "ON" : "OFF"}${artNetLastErr ? " · Err=" + artNetLastErr : ""}\n` +
      `ESP32: ${e32Txt}`,
    activeLayers,
    dmxCheck,
    e32
  };
}

function buildContextSummaryNote(topCards, liveSnap) {
  const cardNames = (topCards || []).map((c, i) => `${i + 1}. ${c.title} (${c.badge})`).join("\n");
  return `Kartu yang dirujuk:\n${cardNames || "(Tidak ada kartu cocok)"}\n\nKondisi aplikasi terbaca:\n${liveSnap.summaryText}`;
}

function runLocalSetupAudit() {
  const snap = buildEncyLiveSnapshot();
  const issues = [];
  const oks = [];
  const actions = [];

  if (testRaw && testRaw.active) {
    issues.push("🔴 Output Test Raw masih AKTIF (seluruh Fader, Cue, FX, dan AI sedang dibypass).");
    actions.push({ label: "Matikan Test Raw", kind: "safe_act", act: "stop_test" });
  } else {
    oks.push("Output Test Raw mati (Mesin Live aktif).");
  }

  if (typeof dmxPark !== "undefined" && Object.keys(dmxPark).length) {
    issues.push(`🔴 DMX Channel Park mengunci ${Object.keys(dmxPark).length} channel fisik (kebal Cue/FX/Blackout).`);
    actions.push({ label: "Lepas Semua DMX Park", kind: "safe_act", act: "clear_dmx_park" });
  }
  if (typeof faderBlind !== "undefined" && faderBlind) {
    issues.push("🟣 Blind Edit sedang AKTIF (output Art-Net fisik ditahan di frame lama, tidak mengikuti edit 3D).");
    actions.push({ label: "Matikan Blind Edit", kind: "safe_act", act: "stop_blind" });
  }
  if (typeof faderHighlight !== "undefined" && faderHighlight) {
    const llOn = typeof isFaderLowlightActive === "function" && isFaderLowlightActive();
    issues.push(llOn ? "🟡 Highlight + Lowlight (HL+LL) sedang AKTIF (lampu terpilih putih terang, lainnya redup/padam)." : "🟡 Highlight (HL) sedang AKTIF (hanya lampu terpilih yang menyala putih terang).");
    actions.push({ label: "Matikan Highlight", kind: "safe_act", act: "stop_hl" });
  }
  if (blackout) {
    issues.push("🟠 BLACKOUT sedang aktif (semua cahaya dipaksa 0).");
    actions.push({ label: "Matikan Blackout", kind: "safe_act", act: "stop_blackout" });
  }
  if (masterDim < 10) issues.push(`🟠 Master Dimmer sangat rendah (${masterDim}%).`);
  if (typeof getActiveSubDimSummary === "function" && getActiveSubDimSummary().anyReduced) {
    const sb = getActiveSubDimSummary();
    const gmDesc = (sb.items && sb.items.length)
      ? sb.items.map((it) => { const p = []; if (it.mute) p.push("MUTE"); else if (it.pct < 100) p.push(`${it.pct}%${it.mode === "limit" ? " LIM" : ""}`); if (it.hue) p.push(`H${it.hue > 0 ? "+" : ""}${it.hue}°`); if (it.sat < 100) p.push(`SAT ${it.sat}%`); if (it.strobe > 0) p.push(`STR ${it.strobe}`); return `${it.name} ${p.length ? p.join(" ") : (it.pct + "%")}`; }).join(" · ")
      : `Beam ${sb.b}% · Par ${sb.p}% · Strobe ${sb.s}%`;
    issues.push(`🟡 Group Master / Live Mixer aktif (${gmDesc}).`);
    actions.push({ label: "Reset Group Master 100%", kind: "safe_act", act: "reset_subdim" });
  }
  if (typeof hasActiveLiveOptics === "function" && hasActiveLiveOptics()) {
    issues.push("🟡 Optik Override Live sedang aktif (menimpa Gobo/Prisma/Frost/Strobe).");
    actions.push({ label: "Lepas Optik Override", kind: "safe_act", act: "stop_optics" });
  }
  if (liveOverride && liveOverride.look) {
    issues.push(`🟡 Look Instan "${LOOK_LABELS[liveOverride.look] || liveOverride.look}" sedang aktif (menahan Fader/Cue).`);
    actions.push({ label: "Lepas Look Aktif", kind: "safe_act", act: "stop_look" });
  }

  if (snap.dmxCheck.conflictCount > 0 || snap.dmxCheck.overflowCount > 0) {
    issues.push(`🔴 Alamat DMX bermasalah: ${snap.dmxCheck.conflictCount} bentrok, ${snap.dmxCheck.overflowCount} melebihi batas ${state.maxCh} Ch.`);
    actions.push({ label: "Buka Tab DMX →", kind: "tab", tab: "dmx" });
  } else {
    oks.push(`Alamat DMX seluruh ${state.fx.length} lampu rapi tanpa bentrok.`);
  }

  let redsunWarn = false, strobeWarn = false;
  (state.fx || []).forEach((f) => {
    const p = getFixtureProfile(f);
    if (!p) return;
    if (p.id === "builtin_redsun_271" && (!p.lockDim255 || !p.antiResetNudge)) redsunWarn = true;
    if (f.type === "strobe" && p.locate && Number(p.locate.macro || 0) > 0) strobeWarn = true;
  });
  if (redsunWarn) {
    issues.push("🟡 Profil Redsun 271 mematikan Dim 255-Lock atau Auto-Nudge (rawan warna/gobo reset ke putih).");
    actions.push({ label: "📖 Kartu Solusi Reset", kind: "card", cardId: "sol_reset_color" });
  }
  if (strobeWarn) {
    issues.push("🟡 Profil Strobo memiliki Locate Macro > 0 (rawan terkunci huruf/simbol random).");
    actions.push({ label: "📖 Kartu Strobo", kind: "card", cardId: "sol_strobe_symbol" });
  }

  if (state.artnet.failsafeEnabled === false) issues.push("🟡 Failsafe Auto-Lanjut Gerak ESP32 sedang OFF.");
  else oks.push(`Failsafe ESP32 ON (${state.artnet.failsafeTimeoutSec || 2.5} dtk).`);

  if (artNetLastErr) {
    issues.push(`🔴 Art-Net error terakhir: ${artNetLastErr}`);
    actions.push({ label: "Buka Tab Indikator →", kind: "tab", tab: "indikator" });
  }

  if (snap.e32) {
    if (snap.e32.otaEnabled) {
      issues.push("🔴 OTA Wi-Fi ESP32 masih AKTIF! Matikan sebelum mulai acara live.");
      actions.push({ label: "Buka Tab DMX →", kind: "tab", tab: "dmx" });
    }
    if (snap.e32.brownout) {
      issues.push("🔴 ESP32 baru mengalami BROWNOUT (suplai 5V drop). Pakai 15–17 dBm atau cek kabel/power bank.");
      actions.push({ label: "📖 Kartu Brownout", kind: "card", cardId: "dmx_esp32_brownout" });
    }
    if (snap.e32.rssi && snap.e32.rssi < -80) {
      issues.push(`🟠 Sinyal Wi-Fi ESP32 lemah (${snap.e32.rssi} dBm). Coba ganti Kanal 1/6/11 atau dekatkan/tinggikan box.`);
      actions.push({ label: "📖 Solusi Sinyal Lemah", kind: "card", cardId: "sol_wifi_weak" });
    } else if (snap.e32.rssi && snap.e32.rssi < 0) {
      oks.push(`Sinyal ESP32 terukur ${snap.e32.rssi} dBm (${describeRssi(snap.e32.rssi).label}).`);
    }
  }

  if (!liveLocked) issues.push("ℹ Live Lock masih Bebas (jangan lupa kunci 🔒 Locked sebelum acara mulai).");
  else oks.push("Live Lock aktif (Tab Test & edit terkunci aman).");

  const lines = [];
  if (issues.length) {
    lines.push(`Ditemukan ${issues.length} catatan dari pengecekan kondisi aplikasi sekarang:`);
    issues.forEach((s) => lines.push("• " + s));
  } else {
    lines.push("✅ Setup panggungmu terlihat bersih dan siap manggung!");
  }
  if (oks.length) {
    lines.push("\nKondisi aman:");
    oks.slice(0, 4).forEach((s) => lines.push("✓ " + s));
  }

  const seenAct = new Set();
  const uniqActions = actions.filter((a) => {
    const k = a.kind + ":" + (a.act || a.tab || a.cardId);
    if (seenAct.has(k)) return false;
    seenAct.add(k);
    return true;
  }).slice(0, 4);

  return { text: lines.join("\n"), actions: uniqActions, thoughtTitle: "🔎 Data Audit Real-Time", thoughtText: snap.summaryText };
}

/* ============================================================================
   OFFLINE FALLBACK ANSWER ENGINE (INSTAN, 0% ERROR SAAT OFFLINE / TIMEOUT)
   ============================================================================ */
function buildOfflineEncyAiAnswer(question, reasonNote = "") {
  const qLow = normSearchText(question);
  const snap = buildEncyLiveSnapshot();
  const topCards = findTopEncyCardsForQuery(question, 3);
  const actions = [];
  const lines = [];

  if (/(macet|tidak berubah|nggak berubah|ga berubah|tidak gerak|ga gerak|mati|gelap|kenapa)/.test(qLow)) {
    const liveHints = [];
    if (testRaw && testRaw.active) {
      liveHints.push("• Output Test Raw sedang AKTIF (mem-bypass Fader/Cue/FX). Matikan dulu!");
      actions.push({ label: "Matikan Test Raw", kind: "safe_act", act: "stop_test" });
    }
    if (typeof faderBlind !== "undefined" && faderBlind) {
      liveHints.push("• Blind Edit (🕶 Blind) sedang AKTIF — lampu fisik sengaja ditahan di frame lama sementara 3D bisa diedit.");
      actions.push({ label: "Matikan Blind Edit", kind: "safe_act", act: "stop_blind" });
    }
    if (typeof faderHighlight !== "undefined" && faderHighlight) {
      liveHints.push("• Highlight (💡 HL) sedang AKTIF — lampu non-terpilih dipadamkan sementara.");
      actions.push({ label: "Matikan Highlight", kind: "safe_act", act: "stop_hl" });
    }
    if (blackout) {
      liveHints.push("• BLACKOUT sedang aktif.");
      actions.push({ label: "Matikan Blackout", kind: "safe_act", act: "stop_blackout" });
    }
    if (liveOverride && liveOverride.look) {
      liveHints.push(`• Look Instan "${LOOK_LABELS[liveOverride.look] || liveOverride.look}" sedang menindih Fader Dasar.`);
      actions.push({ label: "Lepas Look Aktif", kind: "safe_act", act: "stop_look" });
    }
    if (snap.dmxCheck.conflictCount > 0) {
      liveHints.push(`• Ada ${snap.dmxCheck.conflictCount} channel DMX bentrok — jalankan Auto-Patch di Tab DMX.`);
      actions.push({ label: "Buka Tab DMX →", kind: "tab", tab: "dmx" });
    }
    if (liveHints.length) {
      lines.push("Diagnosa langsung dari kondisi Zaskia3D saat ini:");
      liveHints.forEach((h) => lines.push(h));
      lines.push("");
    }
  }

  if (topCards.length) {
    const c0 = topCards[0];
    lines.push(`📌 ${c0.title} (${c0.badge})`);
    lines.push(stripEncyMarkup(c0.front));
    if (encyAiStyle === "detail") {
      lines.push("\n• Kapan dipakai: " + stripEncyMarkup(c0.when));
      lines.push("• Efek nyata: " + stripEncyMarkup(c0.effect));
      lines.push("• Catatan aman: " + stripEncyMarkup(c0.safety));
    } else {
      lines.push("• Praktik: " + stripEncyMarkup(c0.effect));
    }
    if (topCards.length > 1) {
      lines.push("\nTopik terkait lainnya: " + topCards.slice(1).map((x) => x.title).join(" · "));
    }
    topCards.slice(0, 2).forEach((c) => {
      actions.push({ label: `📖 ${c.title.replace(/^\d+\.\s*/, "").slice(0, 22)}`, kind: "card", cardId: c.id });
    });
    if (c0.tab) {
      actions.push({ label: `Buka Tab ${c0.tab.toUpperCase()} →`, kind: "tab", tab: c0.tab });
    }
  } else {
    lines.push("Belum menemukan kartu yang persis cocok. Coba sebutkan nama tombol/tab (misal: OpenRouter, MIB, Locate, Failsafe, TX Power, Brownout, Lunar, atau Strobo).");
  }

  if (reasonNote) lines.push(`\n(${reasonNote})`);
  return {
    text: lines.join("\n"),
    badge: "⚡ Mode Offline Lokal",
    thoughtTitle: "🔎 Konteks Lokal yang Dibaca (Instan)",
    thoughtText: buildContextSummaryNote(topCards, snap),
    actions: actions.slice(0, 4)
  };
}

/* ============================================================================
   ONLINE AI INTEGRATION VIA UNIVERSAL AI HUB (GEMINI / OPENROUTER / TERMUX)
   ============================================================================ */
function buildEncyAiSystemInstruction(topCards, liveSnap) {
  const styleRule = encyAiStyle === "ringkas"
    ? "Gaya RINGKAS (Live): jawab maksimal 3-4 poin singkat, langsung ke tombol/langkah nyata tanpa basa-basi."
    : "Gaya DETAIL (Belajar): jelaskan bertahap, mudah dipahami pemula/kru baru, lugas tanpa kiasan aneh.";

  const ctxCards = topCards.map((c, idx) =>
    `[${idx + 1}] ${c.title} (${c.badge}${c.tab ? ", Tab " + c.tab : ""}): ${stripEncyMarkup(c.front)} | Kapan: ${stripEncyMarkup(c.when)} | Efek: ${stripEncyMarkup(c.effect)} | Aman: ${stripEncyMarkup(c.safety)}`
  ).join("\n");

  return (
    "Kamu adalah Asisten Ensiklopedia di dalam aplikasi Zaskia3D v16.0.0 (kontroler lighting panggung Android + ESP32 Art-Net DMX512). " +
    "Jawab dalam Bahasa Indonesia yang santai, jelas, dan akurat. HANYA rujuk nama tab/tombol yang benar-benar ada di Zaskia3D. " +
    styleRule + "\n\n" +
    "KONDISI APLIKASI SAAT INI:\n" + liveSnap.summaryText + "\n\n" +
    "REFERENSI KARTU ENSIKLOPEDIA RELEVAN:\n" + ctxCards
  );
}

function buildEncyRecentHistoryText() {
  const recent = encyAiMessages
    .filter((m) => (m.role === "user" || m.role === "ai") && !m.quiz && !m.manualPreview)
    .slice(-8);
  if (!recent.length) return "";
  return "RIWAYAT CHAT SINGKAT:\n" + recent.map((m) =>
    `${m.role === "user" ? "Operator" : "AI"}: ${String(m.text || "").slice(0, 220)}`
  ).join("\n") + "\n\n";
}

function abortEncyAiRequest(silent = false) {
  encyAiReqSeq++;
  if (encyAiAbortCtrl) {
    try { encyAiAbortCtrl.abort(); } catch (e) {}
    encyAiAbortCtrl = null;
  }
  stopEncyAiLoadingTicker();
  if (encyAiBusy) {
    encyAiBusy = false;
    syncEncyAiControls();
    renderEncyAiChat();
    if (!silent) showToast("Permintaan AI dibatalkan.", "info");
  }
}

async function sendEncyAiQuestion(rawText) {
  const question = String(rawText || "").trim();
  if (!question || encyAiBusy) return;

  const recentHistoryTxt = buildEncyRecentHistoryText();
  encyAiMessages.push({ role: "user", text: question });
  if ($("#encyAiInp")) $("#encyAiInp").value = "";
  encyAiBusy = true;
  const reqId = ++encyAiReqSeq;
  const extCtrl = new AbortController();
  encyAiAbortCtrl = extCtrl;
  startEncyAiLoadingTicker(`🔍 Memindai ${ENCY_CARDS.length} kartu & membaca status rig/DMX/ESP32...`);
  syncEncyAiControls();
  renderEncyAiChat();

  const topCards = findTopEncyCardsForQuery(question, 5);
  if (encyAiCardContext && !topCards.some((c) => c.id === encyAiCardContext.id)) {
    topCards.unshift(encyAiCardContext);
    if (topCards.length > 5) topCards.pop();
  }
  encyAiCardContext = null;

  const snap = buildEncyLiveSnapshot();
  const prov = getActiveOnlineProvider();
  const hasKey = prov === "termux" || !!getAiProviderKey(prov);

  const defaultActions = [];
  if (testRaw && testRaw.active) defaultActions.push({ label: "Matikan Test Raw", kind: "safe_act", act: "stop_test" });
  if (liveOverride && liveOverride.look) defaultActions.push({ label: "Lepas Look Aktif", kind: "safe_act", act: "stop_look" });
  topCards.slice(0, 2).forEach((c) => {
    defaultActions.push({ label: `📖 ${c.title.replace(/^\d+\.\s*/, "").slice(0, 22)}`, kind: "card", cardId: c.id });
  });
  if (topCards[0] && topCards[0].tab) {
    defaultActions.push({ label: `Buka Tab ${topCards[0].tab.toUpperCase()} →`, kind: "tab", tab: topCards[0].tab });
  }

  try {
    let replyObj = null;
    if (prov !== "offline" && hasKey && (prov === "termux" || navigator.onLine !== false)) {
      const sysP = buildEncyAiSystemInstruction(topCards, snap);
      const usrP = recentHistoryTxt + "Pertanyaan sekarang: " + question;
      const out = await callUniversalAiChat({
        provider: prov,
        feature: "Tanya AI Ensiklopedia",
        systemPrompt: sysP,
        userPrompt: usrP,
        temperature: 0.35,
        maxTokens: encyAiStyle === "ringkas" ? 2048 : 3072,
        externalSignal: extCtrl.signal,
        countsAsFallback: true,
        onStep: (m) => updateEncyAiStep("🧠 " + m)
      });
      const secTxt = (out.latencyMs / 1000).toFixed(1) + " dtk";
      const icon = prov === "openrouter" ? "🔀" : (prov === "termux" ? "📱" : "🌐");
      const hasReasoning = !!(out.reasoning && out.reasoning.length > 0);
      replyObj = {
        text: out.text,
        badge: `${icon} ${getAiProviderLabel(prov)} · ${out.model} (${secTxt})`,
        thoughtTitle: hasReasoning ? `🧠 Proses Berpikir AI (${secTxt})` : `🔎 Konteks yang Dibaca AI (${secTxt})`,
        thoughtText: hasReasoning
          ? out.reasoning + "\n\n---\n" + buildContextSummaryNote(topCards, snap)
          : buildContextSummaryNote(topCards, snap),
        actions: defaultActions.slice(0, 4)
      };
    } else {
      const note = prov === "offline" || !hasKey
        ? "Menjawab lokal offline — isi API Key Gemini / OpenRouter di Tab AI bila ingin jawaban bebas online."
        : "Sedang offline (tanpa internet) — dijawab otomatis oleh mesin lokal.";
      replyObj = buildOfflineEncyAiAnswer(question, note);
    }
    if (reqId !== encyAiReqSeq) return;
    encyAiMessages.push({ role: "ai", ...replyObj });
  } catch (err) {
    if (reqId !== encyAiReqSeq) return;
    const isCancel = err && err.name === "AbortError" && !err.isTimeout;
    const rawMsg = (err && err.message) ? err.message : String(err);
    const note = isCancel
      ? "Permintaan dibatalkan — sementara dijawab lokal offline:"
      : `${rawMsg} — otomatis dialihkan ke jawaban lokal offline.`;
    const fb = buildOfflineEncyAiAnswer(question, note);
    fb.badge = isCancel ? "⏹ Dibatalkan · Offline Lokal" : "⚠ Fallback Offline (Cek Tab Indikator)";
    encyAiMessages.push({ role: "ai", ...fb });
  } finally {
    if (reqId === encyAiReqSeq) {
      stopEncyAiLoadingTicker();
      encyAiBusy = false;
      encyAiAbortCtrl = null;
      syncEncyAiControls();
      renderEncyAiChat();
    }
  }
}

/* ============================================================================
   INTERACTIVE 3-QUESTION QUIZ FOR NEW CREW (100% OFFLINE)
   ============================================================================ */
function startEncyCrewQuiz() {
  if (encyAiBusy) return;
  const pool = ENCY_QUIZ_BANK.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
  }
  const picked = pool.slice(0, 3).map((item) => Object.assign({}, item, { chosen: -1 }));
  encyAiMessages.push({
    role: "ai",
    badge: "🎯 Latihan Kru Baru (3 Soal)",
    text: "Jawab 3 soal singkat ini untuk mengecek kesiapan pegang panggung Zaskia3D:",
    quiz: { items: picked }
  });
  renderEncyAiChat();
}

/* ============================================================================
   FOTO MANUAL DMX -> KOMPRESI CANVAS -> UNIVERSAL AI HUB -> PRATINJAU & SIMPAN
   ============================================================================ */
function compressImageFileToJpegBase64(file, maxDim = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width || 1000;
        let h = img.naturalHeight || img.height || 1000;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const cv = document.createElement("canvas");
        cv.width = tw;
        cv.height = th;
        const ctx = cv.getContext("2d");
        ctx.drawImage(img, 0, 0, tw, th);
        const dataUrl = cv.toDataURL("image/jpeg", quality);
        cv.width = 0; cv.height = 0;
        URL.revokeObjectURL(url);
        const b64 = dataUrl.split(",")[1] || "";
        resolve({ base64: b64, width: tw, height: th, approxKb: Math.round((b64.length * 3) / 4 / 1024) });
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal membaca file foto."));
    };
    img.src = url;
  });
}

async function handleEncyManualPhotoUpload(file) {
  if (!file || encyAiBusy) return;
  const prov = getActiveOnlineProvider();
  if (prov === "offline" || prov === "termux" || !getAiProviderKey(prov)) {
    showToast("Fitur Foto Manual DMX butuh Gemini Native atau OpenRouter.ai (model Vision) di Tab AI.", "warn");
    encyAiMessages.push({
      role: "ai",
      badge: "📷 Foto Manual DMX",
      text: "Untuk membaca foto kertas manual DMX, pilih Gemini Native atau OpenRouter.ai (model bertanda 👁 Vision) dan isi API Key di Tab AI saat HP tersambung internet. Jika sedang offline, pakai Live Profile Mapper di Tab Test!",
      actions: [
        { label: "Buka Tab AI →", kind: "tab", tab: "ai" },
        { label: "📖 Live Profile Mapper", kind: "card", cardId: "tst_live_mapper" }
      ]
    });
    renderEncyAiChat();
    return;
  }
  if (navigator.onLine === false) {
    showToast("HP sedang offline — sambungkan internet dulu untuk membaca foto manual DMX.", "warn");
    return;
  }

  encyAiBusy = true;
  const reqId = ++encyAiReqSeq;
  const extCtrl = new AbortController();
  encyAiAbortCtrl = extCtrl;
  encyAiMessages.push({ role: "user", text: `📷 Menganalisa foto manual DMX: ${file.name}` });
  startEncyAiLoadingTicker("📷 Mengompresi foto manual DMX agar ringan di RAM...");
  syncEncyAiControls();
  renderEncyAiChat();

  try {
    const comp = await compressImageFileToJpegBase64(file, 1280, 0.78);
    if (reqId !== encyAiReqSeq || extCtrl.signal.aborted) return;
    updateEncyAiStep(`🧠 Mengirim foto (${comp.approxKb} KB) ke ${getAiProviderLabel(prov)}...`);

    const prompt =
      "Baca tabel DMX channel pada foto manual lampu panggung ini. Balas HANYA 1 objek JSON valid tanpa markdown dengan format:\n" +
      '{"name":"Nama Lampu","type":"beam|par|strobe","footprint":16,"channels":[{"ch":1,"label":"Color Wheel","key":"col"}],"notes":"catatan singkat"}\n' +
      'Daftar nilai "key" yang valid: pan, panFine, tilt, tiltFine, col, dim, strobe, gobo, prism, prot, prism2, fx, zoom, focus, ptSpeed, reset, lamp, ringDim, ringCol, ringFx, r, g, b, w, macro, speed, aux1, atau "" jika tidak cocok.';

    const out = await callUniversalAiChat({
      provider: prov,
      feature: "Foto Manual DMX",
      userPrompt: prompt,
      imageBase64: comp.base64,
      imageMime: "image/jpeg",
      temperature: 0.15,
      expectJson: true,
      timeoutMs: Math.max(30000, getAiTimeoutMs()),
      externalSignal: extCtrl.signal,
      onStep: (m) => updateEncyAiStep("📷 " + m)
    });
    if (reqId !== encyAiReqSeq) return;

    const clean = out.text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
    const parsed = JSON.parse(s >= 0 && e > s ? clean.slice(s, e + 1) : clean);

    if (!parsed || !Array.isArray(parsed.channels) || !parsed.channels.length) {
      throw new Error("Tabel channel tidak terbaca jelas dari foto. Pastikan tulisan fokus dan terang.");
    }

    const type = ["beam", "par", "strobe"].includes(parsed.type) ? parsed.type : "beam";
    const channels = parsed.channels
      .filter((c) => c && Number(c.ch) >= 1 && Number(c.ch) <= 32)
      .map((c) => {
        const guessed = c.key || (typeof guessChannelKey === "function" ? guessChannelKey(c.label) : "") || "";
        return { ch: Math.round(Number(c.ch)), label: String(c.label || ("Ch " + c.ch)).slice(0, 32), key: guessed };
      })
      .sort((a, b) => a.ch - b.ch);
    if (!channels.length) throw new Error("Nomor channel valid (1–32) tidak ditemukan pada foto.");

    const footprint = clamp(Math.max(Number(parsed.footprint) || 0, channels.length ? channels[channels.length - 1].ch : 16), 1, 32);
    const previewData = {
      name: String(parsed.name || "Lampu dari Foto").slice(0, 44),
      type,
      footprint,
      channels,
      notes: String(parsed.notes || "").slice(0, 140),
      saved: false
    };

    const secTxt = (out.latencyMs / 1000).toFixed(1) + " dtk";
    encyAiMessages.push({
      role: "ai",
      badge: `📷 Terbaca · ${out.model} (${comp.approxKb} KB · ${secTxt})`,
      thoughtTitle: out.reasoning ? `🧠 Proses Pembacaan Foto (${secTxt})` : "",
      thoughtText: out.reasoning || "",
      text: `Tabel DMX berhasil dibaca (${previewData.footprint}CH · ${TYPE_META[type].label}). Periksa pemetaan di bawah lalu klik Simpan jika sudah cocok:`,
      manualPreview: previewData
    });
  } catch (err) {
    if (reqId !== encyAiReqSeq) return;
    const msg = (err && err.message) ? err.message : String(err);
    encyAiMessages.push({
      role: "ai",
      badge: "⚠ Foto Manual DMX Gagal",
      text: msg + "\n\nAlternatif 100% offline: pakai Live Profile Mapper di Tab Test untuk memetakan channel langsung dari lampu fisik.",
      actions: [
        { label: "Buka Tab AI →", kind: "tab", tab: "ai" },
        { label: "📖 Live Profile Mapper", kind: "card", cardId: "tst_live_mapper" }
      ]
    });
  } finally {
    if (reqId === encyAiReqSeq) {
      stopEncyAiLoadingTicker();
      encyAiBusy = false;
      encyAiAbortCtrl = null;
      syncEncyAiControls();
      renderEncyAiChat();
    }
  }
}

function saveManualPreviewAsProfile(preview) {
  if (guardLiveLocked("Simpan Profil dari Foto")) return;
  if (!preview || preview.saved || !Array.isArray(preview.channels) || !preview.channels.length) return;
  const newOffs = {};
  Object.keys(makeDefaultOffsForType(preview.type)).forEach((k) => { newOffs[k] = 0; });
  preview.channels.forEach((row) => {
    if (row.key && newOffs.hasOwnProperty(row.key)) newOffs[row.key] = row.ch;
  });
  pushUndo();
  const created = addProfileToBank({
    id: "prof_" + preview.type + "_" + Date.now(),
    name: preview.name || ("Profil Foto " + preview.footprint + "CH"),
    type: preview.type,
    builtin: false,
    footprint: preview.footprint,
    useColorWheel: preview.type === "beam",
    lockDim255: false,
    antiResetNudge: false,
    followLookAi: true,
    offs: newOffs,
    locate: makeDefaultLocateForType(preview.type)
  });
  preview.saved = true;
  renderPresetLibraryUI();
  renderProfileEditor();
  syncFadersAndRig();
  persist(true);
  renderEncyAiChat();
  showToast(`✓ Profil "${created.name}" (${created.footprint}CH) tersimpan di Bank Profil!`, "ok");
}

/* ============================================================================
   UI RENDERER & SAFE ACTION DISPATCHER
   ============================================================================ */
function executeEncyAiAction(act) {
  if (!act) return;
  if (act.kind === "card" && act.cardId) {
    jumpToEncyCardById(act.cardId);
    return;
  }
  if (act.kind === "tab" && act.tab) {
    closeEncyclopedia();
    if (typeof switchTab === "function") switchTab(act.tab);
    return;
  }
  if (act.kind === "safe_act") {
    if (act.act === "stop_test") {
      testRaw.active = false;
      renderTestRawUI();
      showToast("✓ Output Test Raw dimatikan — Mesin Live aktif kembali!", "ok");
    } else if (act.act === "stop_blackout") {
      blackout = false;
      syncMasterBarUI();
      showToast("✓ BLACKOUT dimatikan.", "ok");
    } else if (act.act === "clear_dmx_park") {
      if (typeof clearAllDmxParks === "function") clearAllDmxParks(true);
    } else if (act.act === "stop_blind") {
      if (typeof revertFaderBlind === "function") revertFaderBlind();
      else if (typeof toggleFaderBlind === "function") toggleFaderBlind(false);
    } else if (act.act === "stop_hl") {
      if (typeof toggleFaderHighlight === "function") toggleFaderHighlight(false);
    } else if (act.act === "reset_subdim") {
      if (typeof resetGroupSubDims === "function") resetGroupSubDims(true);
    } else if (act.act === "stop_optics") {
      if (typeof clearLiveOpticsOverride === "function") clearLiveOpticsOverride();
      showToast("✓ Optik Override Live dilepas.", "ok");
    } else if (act.act === "stop_look") {
      if (typeof clearLiveLookOverride === "function") clearLiveLookOverride(false);
      else { liveOverride.look = null; syncLiveOverrideUI(); }
      showToast("✓ Look Instan dilepas — kembali ke Fader/Cue.", "ok");
    }
  }
}

function syncEncyAiControls() {
  const sendBtn = $("#btnEncyAiSend");
  const cancelBtn = $("#btnEncyAiCancel");
  const inp = $("#encyAiInp");
  const photoLbl = $("#lblEncyAiPhoto");
  const photoInp = $("#encyAiPhotoInp");
  if (sendBtn) sendBtn.classList.toggle("hidden", encyAiBusy);
  if (cancelBtn) cancelBtn.classList.toggle("hidden", !encyAiBusy);
  if (inp) inp.disabled = encyAiBusy;
  if (photoInp) photoInp.disabled = encyAiBusy;
  if (photoLbl) {
    photoLbl.classList.toggle("opacity-50", encyAiBusy);
    photoLbl.classList.toggle("pointer-events-none", encyAiBusy);
  }

  const stBtn = $("#btnEncyAiStyle");
  if (stBtn) {
    stBtn.textContent = encyAiStyle === "ringkas" ? "⚡ Ringkas" : "📘 Detail";
    stBtn.setAttribute("aria-pressed", String(encyAiStyle === "detail"));
  }
  const modePill = $("#encyAiEnginePill");
  if (modePill) {
    const prov = getActiveOnlineProvider();
    const hasKey = prov === "termux" || !!getAiProviderKey(prov);
    const tSec = Math.round((typeof getAiTimeoutMs === "function" ? getAiTimeoutMs() : 30000) / 1000);
    if (prov === "termux") modePill.textContent = `📱 Termux · ${tSec}s`;
    else if (prov === "openrouter" && hasKey && navigator.onLine !== false) modePill.textContent = `🔀 OpenRouter · ${tSec}s`;
    else if (prov === "gemini" && hasKey && navigator.onLine !== false) modePill.textContent = `🌐 Gemini · ${tSec}s`;
    else modePill.textContent = "⚡ Offline Lokal (Siap)";
  }
}

function renderEncyAiChat() {
  const host = $("#encyAiChatList");
  const empty = $("#encyAiEmpty");
  if (!host) return;
  host.innerHTML = "";
  if (empty) empty.classList.toggle("hidden", encyAiMessages.length > 0);

  encyAiMessages.forEach((msg) => {
    const wrap = document.createElement("div");
    wrap.className = "ency-ai-msg " + (msg.role === "user" ? "is-user" : "is-ai");

    if (msg.badge) {
      const b = document.createElement("div");
      b.className = "text-[10px] font-bold uppercase tracking-wider mb-1";
      b.style.color = "var(--cyan)";
      b.textContent = msg.badge;
      wrap.appendChild(b);
    }

    // Collapsible Thinking / Context Process block
    if (msg.thoughtTitle && msg.thoughtText) {
      const det = document.createElement("details");
      det.className = "ency-ai-thought mb-2";
      const sum = document.createElement("summary");
      sum.textContent = msg.thoughtTitle;
      const body = document.createElement("div");
      body.className = "ency-ai-thought-body whitespace-pre-wrap";
      body.textContent = msg.thoughtText;
      det.append(sum, body);
      wrap.appendChild(det);
    }

    const p = document.createElement("div");
    p.className = "text-xs leading-relaxed whitespace-pre-wrap";
    p.textContent = msg.text || "";
    wrap.appendChild(p);

    // Interactive 3-Question Quiz block
    if (msg.quiz && Array.isArray(msg.quiz.items)) {
      const qWrap = document.createElement("div");
      qWrap.className = "space-y-2 mt-2";
      msg.quiz.items.forEach((item, qIdx) => {
        const card = document.createElement("div");
        card.className = "p-2 rounded-lg t-bg border t-line space-y-1.5";
        const qt = document.createElement("div");
        qt.className = "text-[11.5px] font-semibold t-ink";
        qt.textContent = `${qIdx + 1}. ${item.q}`;
        card.appendChild(qt);

        const optBox = document.createElement("div");
        optBox.className = "flex flex-col gap-1";
        item.opts.forEach((optTxt, oIdx) => {
          const ob = document.createElement("button");
          ob.type = "button";
          ob.className = "btn btn-xs text-left justify-start whitespace-normal h-auto py-1.5";
          if (item.chosen >= 0) {
            if (oIdx === item.ans) { ob.style.borderColor = "var(--ok)"; ob.style.background = "var(--ok-bg)"; }
            else if (oIdx === item.chosen) { ob.style.borderColor = "var(--bad)"; ob.style.background = "var(--bad-bg)"; }
          }
          ob.textContent = optTxt;
          ob.onclick = () => {
            if (item.chosen >= 0) return;
            item.chosen = oIdx;
            renderEncyAiChat();
          };
          optBox.appendChild(ob);
        });
        card.appendChild(optBox);

        if (item.chosen >= 0) {
          const exp = document.createElement("div");
          exp.className = "text-[11px] pt-1 border-t t-line flex flex-wrap items-center justify-between gap-1";
          const ok = item.chosen === item.ans;
          exp.innerHTML = `<span style="color:${ok ? "var(--ok)" : "var(--bad)"}">${ok ? "✓ Benar!" : "✕ Belum tepat."} ${escapeEncyHtml(item.why)}</span>`;
          if (item.cardId) {
            const cb = document.createElement("button");
            cb.type = "button";
            cb.className = "btn btn-xs btn-cyan";
            cb.textContent = "📖 Baca Kartu";
            cb.onclick = () => jumpToEncyCardById(item.cardId);
            exp.appendChild(cb);
          }
          card.appendChild(exp);
        }
        qWrap.appendChild(card);
      });
      wrap.appendChild(qWrap);
    }

    // Editable Manual DMX Photo Preview block
    if (msg.manualPreview) {
      const mp = msg.manualPreview;
      const box = document.createElement("div");
      box.className = "mt-2 p-2 rounded-lg t-bg border t-line space-y-2";

      const head = document.createElement("div");
      head.className = "flex flex-wrap items-center gap-1.5";
      const nmInp = document.createElement("input");
      nmInp.type = "text"; nmInp.value = mp.name; nmInp.className = "inp inp-sm flex-1 min-w-[120px] font-semibold";
      nmInp.disabled = !!mp.saved;
      nmInp.onchange = (e) => { mp.name = e.target.value.trim().slice(0, 44) || mp.name; };
      const tpSel = document.createElement("select");
      tpSel.className = "inp inp-sm";
      [["beam","Beam"],["par","Par LED"],["strobe","Strobe"]].forEach(([v,t]) => tpSel.add(new Option(t, v)));
      tpSel.value = mp.type;
      tpSel.disabled = !!mp.saved;
      tpSel.onchange = (e) => { mp.type = e.target.value; renderEncyAiChat(); };
      head.append(nmInp, tpSel);
      box.appendChild(head);

      const validKeys = Object.keys(makeDefaultOffsForType(mp.type));
      const rows = document.createElement("div");
      rows.className = "space-y-1 max-h-[180px] overflow-y-auto thin-scroll";
      mp.channels.forEach((chObj) => {
        const r = document.createElement("div");
        r.className = "flex items-center gap-1.5 text-[11px]";
        r.innerHTML = `<span class="font-mono font-bold w-9 shrink-0">Ch${chObj.ch}</span><span class="truncate flex-1 t-mute">${escapeEncyHtml(chObj.label)}</span>`;
        const ks = document.createElement("select");
        ks.className = "inp inp-sm font-mono text-[10.5px]";
        ks.style.minHeight = "24px";
        ks.add(new Option("— Lewati", ""));
        validKeys.forEach((k) => ks.add(new Option(CHANNEL_LABELS[k] || k, k)));
        ks.value = validKeys.includes(chObj.key) ? chObj.key : "";
        ks.disabled = !!mp.saved;
        ks.onchange = (e) => {
          const nextK = e.target.value;
          if (nextK) {
            mp.channels.forEach((other) => { if (other !== chObj && other.key === nextK) other.key = ""; });
          }
          chObj.key = nextK;
          renderEncyAiChat();
        };
        r.appendChild(ks);
        rows.appendChild(r);
      });
      box.appendChild(rows);

      const foot = document.createElement("div");
      foot.className = "flex items-center justify-between gap-2 pt-1 border-t t-line";
      const info = document.createElement("span");
      info.className = "text-[10.5px] t-mute truncate";
      info.textContent = mp.notes || `Footprint: ${mp.footprint} CH`;
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-xs btn-acc font-bold shrink-0";
      saveBtn.disabled = !!mp.saved;
      saveBtn.textContent = mp.saved ? "✓ Tersimpan di Bank" : "💾 Simpan Jadi Profil Baru";
      saveBtn.onclick = () => saveManualPreviewAsProfile(mp);
      foot.append(info, saveBtn);
      box.appendChild(foot);
      wrap.appendChild(box);
    }

    // Action Chips
    if (Array.isArray(msg.actions) && msg.actions.length) {
      const aRow = document.createElement("div");
      aRow.className = "flex flex-wrap gap-1.5 mt-2 pt-1.5 border-t t-line";
      msg.actions.forEach((act) => {
        const ab = document.createElement("button");
        ab.type = "button";
        ab.className = "btn btn-xs " + (act.kind === "safe_act" ? "btn-acc" : (act.kind === "tab" ? "btn-cyan" : ""));
        ab.textContent = act.label;
        ab.onclick = () => executeEncyAiAction(act);
        aRow.appendChild(ab);
      });
      wrap.appendChild(aRow);
    }

    host.appendChild(wrap);
  });

  // Animated Thinking Bubble (Pure CSS Bouncing Dots + Shimmer Bar + Live Stepper & Timer)
  if (encyAiBusy) {
    const elapsedSec = encyAiStartedAtMs ? ((performance.now() - encyAiStartedAtMs) / 1000).toFixed(1) : "0.0";
    const maxSec = Math.round((typeof getAiTimeoutMs === "function" ? getAiTimeoutMs() : 30000) / 1000);
    const ld = document.createElement("div");
    ld.className = "ency-ai-msg is-ai ency-ai-thinking-card space-y-1.5";
    ld.innerHTML =
      `<div class="flex items-center justify-between gap-2">` +
        `<div class="flex items-center gap-2">` +
          `<span class="ency-ai-dots" aria-hidden="true"><span></span><span></span><span></span></span>` +
          `<span class="text-[11px] font-bold" style="color:var(--cyan)">AI sedang berpikir...</span>` +
        `</div>` +
        `<span id="encyAiLiveTimer" class="text-[10.5px] font-mono t-mute shrink-0">${elapsedSec} dtk / ${maxSec} dtk</span>` +
      `</div>` +
      `<div id="encyAiLiveStep" class="text-[11.5px] t-ink opacity-90">${escapeEncyHtml(encyAiStepText || "Memindai kartu Zaskia3D...")}</div>` +
      `<div class="ency-ai-shimmer" aria-hidden="true"></div>`;
    host.appendChild(ld);
  }

  requestAnimationFrame(() => { host.scrollTop = host.scrollHeight; });
}

function renderEncyAiPanel() {
  syncEncyAiControls();
  const qHost = $("#encyAiQuickChips");
  if (qHost && !qHost.children.length) {
    ENCY_AI_QUICK_CHIPS.forEach((qTxt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-xs whitespace-normal text-left h-auto py-1";
      b.textContent = qTxt;
      b.onclick = () => sendEncyAiQuestion(qTxt);
      qHost.appendChild(b);
    });
  }
  renderEncyAiChat();
}

function askEncyAiAboutCard(card) {
  encyAiCardContext = card || null;
  setEncyViewMode("ai");
  if (card && $("#encyAiInp")) {
    $("#encyAiInp").value = `Jelaskan cara pakai "${card.title.replace(/^\d+\.\s*/, "")}" dan contoh praktiknya di panggung`;
    $("#encyAiInp").focus();
  }
}

function bindEncyAiEvents() {
  const sendBtn = $("#btnEncyAiSend");
  const inp = $("#encyAiInp");
  if (sendBtn) sendBtn.onclick = () => sendEncyAiQuestion(inp ? inp.value : "");
  if (inp) {
    inp.onkeydown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendEncyAiQuestion(inp.value);
      }
    };
  }
  if ($("#btnEncyAiCancel")) $("#btnEncyAiCancel").onclick = () => abortEncyAiRequest(false);

  if ($("#btnEncyAiAudit")) {
    $("#btnEncyAiAudit").onclick = () => {
      if (encyAiBusy) return;
      const res = runLocalSetupAudit();
      encyAiMessages.push({
        role: "ai",
        badge: "🩺 Audit Setup Real-Time (Offline Instan)",
        thoughtTitle: res.thoughtTitle,
        thoughtText: res.thoughtText,
        text: res.text,
        actions: res.actions
      });
      renderEncyAiChat();
    };
  }
  if ($("#btnEncyAiQuiz")) $("#btnEncyAiQuiz").onclick = startEncyCrewQuiz;

  if ($("#btnEncyAiStyle")) {
    $("#btnEncyAiStyle").onclick = () => {
      encyAiStyle = encyAiStyle === "ringkas" ? "detail" : "ringkas";
      syncEncyAiControls();
    };
  }
  if ($("#btnEncyAiClear")) {
    $("#btnEncyAiClear").onclick = () => {
      abortEncyAiRequest(true);
      encyAiMessages = [];
      renderEncyAiChat();
    };
  }
  if ($("#encyAiPhotoInp")) {
    $("#encyAiPhotoInp").onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (f) handleEncyManualPhotoUpload(f);
    };
  }
}
