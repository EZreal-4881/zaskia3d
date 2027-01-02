"use strict";
/* ============================================================================
   Zaskia3D — 15d-events-dmx-net-io.js: Event Listeners (Tab DMX Pro, Palettes, Audio Bar, Plot 2D, Art-Net & ESP32)
   ============================================================================ */

function bindEventsDmx() {
  // TAB 7: DMX PRO FINAL BUILD (FLIP CARDS · 2048CH · PATCH MAP · PARK · DIP · MERGE PRESET)
  $$(".dmx-net-tab").forEach((b) => {
    b.onclick = () => { dmxNetTab = b.dataset.dntab || "artnet"; syncDmxProUI(); };
  });
  $$(".dmx-patch-tab").forEach((b) => {
    b.onclick = () => { dmxPatchTab = b.dataset.dptab || "map"; syncDmxProUI(); };
  });
  $$(".dmx-prof-tab").forEach((b) => {
    b.onclick = () => {
      dmxProfTab = b.dataset.dproftab || "editor";
      syncDmxProUI();
      if (dmxProfTab === "io") refreshZaskiaFolderList("Preset", "#presetFolderList");
    };
  });

  // Batas Konsol: 256 / 512 / 1024 / 2048 Ch
  $$(".univ-btn").forEach((btn) => {
    btn.onclick = () => {
      if (guardLiveLocked("Ubah Batas DMX")) return;
      const ch = Number(btn.dataset.ch);
      state.maxCh = [256, 512, 1024, 2048].includes(ch) ? ch : 256;
      syncMasterBarUI(); syncFadersAndRig(); markDmxDirty(); syncDmxProUI(); persist();
      showToast(`Batas DMX diset ke ${state.maxCh} Ch (${Math.ceil(state.maxCh / 512)} Universe).`);
    };
  });

  // Auto-Patch 4 Mode
  if ($("#btnAutoPatch16"))    $("#btnAutoPatch16").onclick = () => autoPatchDmx("block16");
  if ($("#btnAutoPatch32"))    $("#btnAutoPatch32").onclick = () => autoPatchDmx("block32");
  if ($("#btnAutoPatchGroup")) $("#btnAutoPatchGroup").onclick = () => autoPatchDmx("bygroup");
  if ($("#btnAutoPatchTight")) $("#btnAutoPatchTight").onclick = () => autoPatchDmx("tight");

  // Patch Map Quick Inspector (Ubah Alamat & Kedip Cek Unit 2 dtk)
  if ($("#btnDmxPiApply")) {
    $("#btnDmxPiApply").onclick = () => {
      if (guardLiveLocked("Ubah Alamat DMX")) return;
      const f = state.fx[dmxPatchSelectedFx];
      const inp = $("#dmxPiAddrInp");
      if (!f || !inp) return;
      const isB = typeof faderBlind !== "undefined" && faderBlind;
      const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
      const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
      pushUndo(isB, safeFx, safeEx);
      f.addr = Math.round(safeNum(inp.value, 1, state.maxCh, f.addr));
      if (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx[dmxPatchSelectedFx]) {
        blindBaseFx[dmxPatchSelectedFx].addr = f.addr;
      }
      if (isB && typeof blindCueBaseline !== "undefined" && Array.isArray(blindCueBaseline) && blindCueBaseline[dmxPatchSelectedFx]) {
        blindCueBaseline[dmxPatchSelectedFx].addr = f.addr;
      }
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      syncFadersAndRig();
      if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
      renderTestRawUI(); renderDMX(true); if (dmxPatchTab === "tbl") renderDipSwitchCalculator(); persist(true);
      showToast(`Alamat L${dmxPatchSelectedFx + 1} diubah ke ${formatDmxChShort(f.addr)}.`, "ok");
    };
  }
  if ($("#btnDmxPiIdentify")) {
    $("#btnDmxPiIdentify").onclick = () => triggerDmxUnitIdentify(dmxPatchSelectedFx);
  }

  // Smart Monitor & DMX Channel Park Modal
  if ($("#dmxMonRange")) $("#dmxMonRange").onchange = () => { if ($("#dmxLiveMonGrid")) $("#dmxLiveMonGrid").dataset.sig = ""; renderLiveDmxMonitor(); };
  if ($("#dmxMonUnivSel")) $("#dmxMonUnivSel").onchange = (e) => { dmxMonUniv = clamp(Number(e.target.value) || 0, 0, 3); if ($("#dmxLiveMonGrid")) $("#dmxLiveMonGrid").dataset.sig = ""; renderLiveDmxMonitor(); };
  if ($("#chkDmxMonLabels")) $("#chkDmxMonLabels").onchange = (e) => { dmxMonShowLabels = e.target.checked; if ($("#dmxLiveMonGrid")) $("#dmxLiveMonGrid").dataset.sig = ""; renderLiveDmxMonitor(); };
  if ($("#btnDmxUnparkAll")) $("#btnDmxUnparkAll").onclick = () => clearAllDmxParks(true);

  if ($("#btnDmxParkClose")) $("#btnDmxParkClose").onclick = closeDmxParkModal;
  if ($("#dmxParkModal")) $("#dmxParkModal").onclick = (e) => { if (e.target === $("#dmxParkModal")) closeDmxParkModal(); };
  if ($("#dmxParkSlider")) {
    $("#dmxParkSlider").oninput = (e) => {
      if ($("#dmxParkNum")) $("#dmxParkNum").value = e.target.value;
    };
  }
  if ($("#dmxParkNum")) {
    $("#dmxParkNum").oninput = (e) => {
      const v = clamp(Math.round(Number(e.target.value) || 0), 0, 255);
      const sl = $("#dmxParkSlider");
      if (sl) {
        sl.value = String(v);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(sl);
      }
    };
  }
  $$(".dpark-preset").forEach((b) => {
    b.onclick = () => {
      const v = Number(b.dataset.val);
      const sl = $("#dmxParkSlider");
      if (sl) {
        sl.value = String(v);
        if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(sl);
      }
      if ($("#dmxParkNum")) $("#dmxParkNum").value = String(v);
    };
  });
  if ($("#btnDmxParkSave")) {
    $("#btnDmxParkSave").onclick = () => {
      const v = Number(($("#dmxParkNum") && $("#dmxParkNum").value) || 0);
      applyDmxPark(dmxParkEditCh, v);
      closeDmxParkModal();
    };
  }
  if ($("#btnDmxParkRelease")) {
    $("#btnDmxParkRelease").onclick = () => {
      releaseDmxPark(dmxParkEditCh);
      closeDmxParkModal();
    };
  }

  // Kalkulator DIP Switch 9-Pin
  if ($("#dipFxSelect")) {
    $("#dipFxSelect").onchange = (e) => {
      if (e.target.value === "manual") return;
      const f = state.fx[Number(e.target.value)];
      if (f) {
        if ($("#dipAddrInp")) $("#dipAddrInp").value = String(f.addr);
        renderDipSwitchCalculator();
      }
    };
  }
  if ($("#dipAddrInp")) {
    $("#dipAddrInp").oninput = (e) => renderDipSwitchCalculator(Number(e.target.value));
  }

  // Tabel DMX & Editor Profil
  if ($("#dmxSource")) $("#dmxSource").onchange = () => renderDMX(true);
  $$(".prof-tab").forEach((btn) => {
    btn.onclick = () => {
      activeProfTab = btn.dataset.ptype;
      const firstOfType = state.profileBank.find((p) => p.type === activeProfTab);
      if (firstOfType) activeProfEditId = firstOfType.id;
      renderProfileEditor();
    };
  });
  if ($("#btnCopyDmx")) $("#btnCopyDmx").onclick = () => { renderDMX(true, true); const ok = copyToClipboard(dmxTxtCache); showToast(ok ? "Tabel DMX tersalin!" : "Gagal menyalin.", ok ? "ok" : "bad"); };

  // Ekspor Per-Tipe & Impor Merge Anti-Timpa Multi-File
  if ($("#btnExportPreset")) {
    $("#btnExportPreset").onclick = () => {
      const scope = ($("#presetExportScope") && $("#presetExportScope").value) || "active";
      exportPresetsByScope(scope);
    };
  }
  if ($("#btnBrowsePresetFolder")) {
    $("#btnBrowsePresetFolder").onclick = () => refreshZaskiaFolderList("Preset", "#presetFolderList");
  }
  if ($("#impPresetFile")) {
    $("#impPresetFile").onchange = async (e) => {
      const files = Array.from((e.target && e.target.files) || []);
      e.target.value = "";
      if (!files.length) return;
      const flt = ($("#presetImportFilter") && $("#presetImportFilter").value) || "auto";
      try {
        const entries = await Promise.all(files.map((f) => new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve({ name: f.name, text: String(r.result || "") });
          r.onerror = () => reject(new Error("Gagal membaca " + f.name));
          r.readAsText(f);
        })));
        const res = importPresetTextsNonDestructive(entries, flt);
        if ($("#presetImportSummary")) $("#presetImportSummary").textContent = res.msg;
        showToast(res.msg, res.ok ? "ok" : "warn");
      } catch (err) {
        const msg = "Gagal impor preset: " + (err.message || err);
        if ($("#presetImportSummary")) $("#presetImportSummary").textContent = msg;
        showToast(msg, "bad");
      }
    };
  }

  // Dedicated Folder Documents/Zaskia3D Proyek Export (1-Klik Otomatis Segar!) & Import
  if ($("#btnRefreshFolder")) $("#btnRefreshFolder").onclick = () => refreshZaskiaFolderList("Proyek", "#folderProyekList");
  const makeExport = () => { $("#expText").value = buildExportText($("#expFormat").value); $("#expStatus").textContent = "Teks ekspor siap."; };
  if ($("#btnExpMake")) $("#btnExpMake").onclick = makeExport;
  if ($("#expFormat")) $("#expFormat").onchange = makeExport;
  if ($("#btnExpCopy")) {
    $("#btnExpCopy").onclick = () => {
      const fresh = buildExportText($("#expFormat").value);
      $("#expText").value = fresh;
      const ok = copyToClipboard(fresh);
      showToast(ok ? "Data ekspor terbaru tersalin!" : "Gagal menyalin.", ok ? "ok" : "bad");
    };
  }
  if ($("#btnExpDownload")) {
    $("#btnExpDownload").onclick = () => {
      const fmt = $("#expFormat").value;
      const content = buildExportText(fmt);
      $("#expText").value = content;
      const stamp = new Date().toISOString().slice(0, 10);
      if (fmt === "json") saveToZaskiaFolder("Proyek", `zaskia3d-proyek_${stamp}.json`, content, "application/json");
      else if (fmt === "csv") saveToZaskiaFolder("Proyek", `zaskia3d-dmx_${stamp}.csv`, content, "text/csv");
      else saveToZaskiaFolder("Proyek", `zaskia3d-cue_${stamp}.txt`, content, "text/plain");
    };
  }
  if ($("#btnImpText")) $("#btnImpText").onclick = () => { const res = importProjectJson($("#expText").value); $("#expStatus").textContent = res.msg; showToast(res.msg, res.ok ? "ok" : "bad"); };
  if ($("#impFile")) {
    $("#impFile").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const txt = String(reader.result || "");
        $("#expText").value = txt;
        const res = importProjectJson(txt);
        $("#expStatus").textContent = res.msg;
        showToast(res.msg, res.ok ? "ok" : "bad");
      };
      reader.readAsText(file);
    };
  }
}

function bindEventsAuxAndNet() {
  // Tab Indikator: Flip Kesehatan HP <-> Izin Aplikasi Android
  $$(".ind-health-tab").forEach((b) => {
    b.onclick = () => { indHealthTab = b.dataset.ihtab || "health"; syncIndHealthFlipUI(); };
  });
  if ($("#btnPermGrantAll"))     $("#btnPermGrantAll").onclick = requestAllAppPermissions;
  if ($("#btnPermRefresh"))      $("#btnPermRefresh").onclick = () => checkAppPermissionsUI(true);
  if ($("#btnPermOpenSettings")) $("#btnPermOpenSettings").onclick = openNativeAppSettings;
  window.addEventListener("zaskia_app_resume", () => {
    if (typeof checkAppPermissionsUI === "function") checkAppPermissionsUI(false);
    if (typeof refreshCustomKeyboardStatus === "function") refreshCustomKeyboardStatus();
  });

  // Palettes Save
  $("#btnSavePosPal").onclick = () => {
    if (guardLiveLocked("Simpan Palette")) return;
    const name = prompt("Nama Palette Posisi:", "Posisi " + (state.palettes.pos.length + 1));
    if (!name || !name.trim()) return;
    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
    state.palettes.pos.push({ id: "pos_" + Date.now() + "_" + Math.floor(Math.random() * 999), name: name.trim().slice(0, 18), values: state.fx.map((f) => ({ pan: Number(f.pan.toFixed(2)), tilt: Number(f.tilt.toFixed(2)) })) });
    renderPalettes(); persist(); showToast(`Palette "${name.trim()}" disimpan.`, "ok");
  };
  $("#btnSaveColPal").onclick = () => {
    if (guardLiveLocked("Simpan Palette")) return;
    const name = prompt("Nama Palette Warna:", "Warna " + (state.palettes.col.length + 1));
    if (!name || !name.trim()) return;
    const isB = typeof faderBlind !== "undefined" && faderBlind;
    const safeFx = (isB && typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) && blindBaseFx.length === state.fx.length) ? blindBaseFx : null;
    const safeEx = (isB && typeof getBlindSafeUndoOverrides === "function") ? getBlindSafeUndoOverrides() : null;
    pushUndo(isB, safeFx, safeEx);
    const fxToRgbw = (fx) => {
      if (!fx) return [255, 255, 255, 0];
      if (fx.type === "beam") {
        const p = getFixtureProfile(fx);
        if (p && p.useColorWheel) {
          const sl = resolveBeamWheelSlot(fx.col, p);
          return [sl.rgb[0], sl.rgb[1], sl.rgb[2], sl.name === "Putih" ? 255 : (sl.name === "Warm" ? 180 : 0)];
        }
        return legacyColToRgbw(fx.col);
      }
      return [Math.round(fx.r), Math.round(fx.g), Math.round(fx.b), Math.round(fx.w || 0)];
    };
    const act = state.fx[getActiveIdx()];
    state.palettes.col.push({
      id: "col_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      name: name.trim().slice(0, 18),
      col: act ? act.col : 0,
      rgbw: fxToRgbw(act),
      perFx: state.fx.map((f) => ({ col: f.col, rgbw: fxToRgbw(f) }))
    });
    renderPalettes(); persist(); showToast(`Palette "${name.trim()}" disimpan.`, "ok");
  };

  // Audio Bar
  $("#btnAudioBar").onclick = () => {
    const bar = $("#audioBarWrap");
    const hidden = bar.classList.toggle("hidden");
    $("#btnAudioBar").setAttribute("aria-pressed", String(!hidden));
    if (!hidden) {
      if (typeof isMasterBarCollapsed === "function" && isMasterBarCollapsed() && typeof setMasterBarCollapsed === "function") {
        setMasterBarCollapsed(false, true);
      }
      if (typeof closeHeaderMenu === "function") closeHeaderMenu();
    }
    if (typeof syncHeaderMenuIndicator === "function") syncHeaderMenuIndicator();
    setTimeout(fitCanvas, 50);
  };
  $("#audioFileInp").onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; loadAudioFile(f); };
  $("#btnAudioPlay").onclick = () => {
    if (!audioEl || !audioEl.src) return;
    if (audioEl.paused) {
      if (appPlayerAudioBridge.ctx && appPlayerAudioBridge.ctx.state === "suspended") {
        try { appPlayerAudioBridge.ctx.resume(); } catch (e) {}
      }
      $("#btnAudioPlay").textContent = "⏸ Jeda"; $("#btnAudioPlay").setAttribute("aria-pressed", "true");
      const playP = audioEl.play();
      if (playP && typeof playP.catch === "function") {
        playP.catch(() => {
          $("#btnAudioPlay").textContent = "▶ Putar";
          $("#btnAudioPlay").setAttribute("aria-pressed", "false");
          showToast("Gagal memutar lagu (ketuk ulang atau cek file audio).", "warn");
        });
      }
    } else {
      audioEl.pause();
      $("#btnAudioPlay").textContent = "▶ Putar"; $("#btnAudioPlay").setAttribute("aria-pressed", "false");
    }
  };
  $("#btnAudioSyncCue").onclick = () => {
    if (!audioEl || !audioEl.src) return;
    if (typeof isSuperScenePlaying === "function" && isSuperScenePlaying() && typeof stopSuperScene === "function") {
      if (!stopSuperScene(true, false)) return;
    }
    autoShowPlaying = false;
    autoShowActiveSegIdx = -1;
    lastTimecodeSec = -0.001;
    audioEl.currentTime = 0;
    if (appPlayerAudioBridge.ctx && appPlayerAudioBridge.ctx.state === "suspended") { try { appPlayerAudioBridge.ctx.resume(); } catch (e) {} }
    audioEl.play().catch(() => {});
    $("#btnAudioPlay").textContent = "⏸ Jeda"; $("#btnAudioPlay").setAttribute("aria-pressed", "true");
    const bk = getActiveCueBank();
    const hasTimecode = bk.buttons.some((b) => b.timecodeSec !== null);
    if (hasTimecode) {
      stopPlayback(false, false);
      showToast("▶ Lagu diputar sinkron Cue Timecode.", "ok");
    } else if (bk.buttons.length) {
      startCueBank(0);
    }
  };
  $("#audioSeek").oninput = (e) => {
    if (audioEl && audioEl.duration) {
      const nextT = Number(e.target.value);
      audioEl.currentTime = nextT;
      lastTimecodeSec = nextT;
      if (typeof isSuperScenePlaying === "function" && isSuperScenePlaying() && typeof scrubSuperSceneTo === "function") {
        scrubSuperSceneTo(nextT);
      }
    }
  };
  $("#audioVol").oninput = (e) => { if (audioEl) audioEl.volume = clamp(Number(e.target.value) / 100, 0, 1); };
  $("#btnAudioTap").onclick = () => $("#btnTapBpm").click();

  // 2D Rig Plot Modal & Save PNG to Documents/Zaskia3D/Denah/
  const openPlotModal = () => {
    if (typeof closeHeaderMenu === "function") closeHeaderMenu();
    renderRigPlot2D();
    $("#plotModal").classList.remove("hidden");
  };
  $("#btnOpenPlot").onclick = openPlotModal;
  $("#btnOpenPlotRig").onclick = openPlotModal;
  $("#btnPlotClose").onclick = () => $("#plotModal").classList.add("hidden");
  $("#plotModal").onclick = (e) => { if (e.target === $("#plotModal")) $("#plotModal").classList.add("hidden"); };
  $("#btnPlotDownload").onclick = () => {
    renderRigPlot2D();
    const dataUrl = $("#rigPlotCanvas").toDataURL("image/png");
    const b64 = dataUrl.split(",")[1] || "";
    const fname = `zaskia3d-denah-rig_${new Date().toISOString().slice(0, 10)}.png`;
    saveToZaskiaFolder("Denah", fname, b64, "image/png", true);
  };

  // Art-Net Settings
  $("#artnetIp").onchange = (e) => {
    state.artnet.ip = e.target.value.trim().slice(0, 45) || "192.168.4.1";
    e.target.value = state.artnet.ip;
    if (state.artnet.enabled) {
      const plugin = getNativeArtNetPlugin();
      if (plugin && typeof plugin.startBackground === "function") {
        try {
          Promise.resolve(plugin.startBackground({
            ip: state.artnet.ip,
            port: state.artnet.port || 6454,
            hz: state.artnet.hz || 35
          })).catch(() => {});
        } catch (err) {}
      }
    }
    syncArtNetUI();
    persist();
  };
  $("#artnetUniv").onchange = (e) => { state.artnet.universe = Math.round(safeNum(e.target.value, 0, 15, 0)); e.target.value = String(state.artnet.universe); initArtNetHeader(); syncArtNetUI(); persist(); };
  $("#artnetHz").onchange = (e) => {
    const hz = Number(e.target.value);
    state.artnet.hz = [25, 30, 35, 40].includes(hz) ? hz : 35;
    if (state.artnet.enabled) {
      stopBackgroundJsFallback();
      startBackgroundJsFallback();
      const plugin = getNativeArtNetPlugin();
      if (plugin && typeof plugin.startBackground === "function") {
        try {
          Promise.resolve(plugin.startBackground({
            ip: state.artnet.ip || "192.168.4.1",
            port: state.artnet.port || 6454,
            hz: state.artnet.hz
          })).catch(() => {});
        } catch (err) {}
      }
    }
    persist();
  };
  $("#chkWakeLock").onchange = (e) => { state.artnet.wakeLock = e.target.checked; applyWakeLock(state.artnet.wakeLock); persist(); };
  if ($("#chkArtNetFailsafe")) $("#chkArtNetFailsafe").onchange = (e) => { state.artnet.failsafeEnabled = e.target.checked; initArtNetHeader(false); sendFailsafeConfigToEsp32(); syncArtNetUI(); persist(); showToast(state.artnet.failsafeEnabled ? `🛡 Failsafe Auto-Lanjut Gerak ON (${state.artnet.failsafeTimeoutSec}s)` : "Failsafe Auto-Lanjut Gerak dimatikan."); };
  if ($("#artnetFsTimeout")) $("#artnetFsTimeout").onchange = (e) => { state.artnet.failsafeTimeoutSec = safeNum(e.target.value, 0.5, 60, 2.5); initArtNetHeader(false); sendFailsafeConfigToEsp32(); syncArtNetUI(); persist(); };
  if ($("#artnetFsMode")) {
    $("#artnetFsMode").onchange = (e) => {
      const m = Number(e.target.value);
      state.artnet.failsafeMode = [0, 1, 2].includes(m) ? m : 1;
      sendFailsafeConfigToEsp32();
      syncArtNetUI();
      persist();
      const lbls = ["Hold Last Look (Diam Rapi)", "Replay Loop Buffer (Ikut Cue)", "Sync Safe Sweep (Ayun Kompak)"];
      showToast("🛡 Mode Failsafe ESP32: " + lbls[state.artnet.failsafeMode], "ok");
    };
  }
  if ($("#chkArtNetAutoStart")) {
    $("#chkArtNetAutoStart").onchange = (e) => {
      state.artnet.autoStart = e.target.checked;
      syncArtNetUI();
      persist();
      showToast(state.artnet.autoStart ? "⚡ Auto-Start Art-Net ON — otomatis kirim saat app dibuka." : "Auto-Start Art-Net dimatikan.");
    };
  }

  // ESP32 Pro Control Events (TX Power, Kanal, Timing DMX, Dual Wi-Fi, SSID/Hidden, OTA & Monitor On/Off)
  if ($("#btnEsp32MonToggle")) $("#btnEsp32MonToggle").onclick = toggleEsp32Monitor;
  if ($("#btnIndEsp32MonToggle")) $("#btnIndEsp32MonToggle").onclick = toggleEsp32Monitor;
  if ($("#btnEsp32PingOnce")) $("#btnEsp32PingOnce").onclick = () => pollEsp32StatusNow(true);
  if ($("#btnIndEsp32PingOnce")) $("#btnIndEsp32PingOnce").onclick = () => pollEsp32StatusNow(true);

  if ($("#esp32TxMode")) {
    $("#esp32TxMode").onchange = (e) => {
      if (guardLiveLocked("Ubah TX Power ESP32")) { syncEsp32ControlUI(); return; }
      state.esp32Cfg.txMode = clamp(Number(e.target.value) || 0, 0, 4);
      persist(); syncEsp32ControlUI();
      sendEsp32Config(0x01, { txMode: state.esp32Cfg.txMode }, "TX Power " + ESP32_TX_LABELS[state.esp32Cfg.txMode]);
    };
  }
  if ($("#esp32WifiCh")) {
    $("#esp32WifiCh").onchange = (e) => {
      if (guardLiveLocked("Ubah Kanal Wi-Fi ESP32")) { syncEsp32ControlUI(); return; }
      const ch = [1, 6, 11].includes(Number(e.target.value)) ? Number(e.target.value) : 6;
      state.esp32Cfg.wifiChannel = ch;
      persist(); syncEsp32ControlUI();
      sendEsp32Config(0x02, { wifiChannel: ch }, "Kanal Wi-Fi Ch " + ch);
    };
  }
  if ($("#esp32DmxTiming")) {
    $("#esp32DmxTiming").onchange = (e) => {
      if (guardLiveLocked("Ubah Timing DMX ESP32")) { syncEsp32ControlUI(); return; }
      state.esp32Cfg.dmxTiming = Number(e.target.value) === 1 ? 1 : 0;
      persist(); syncEsp32ControlUI();
      sendEsp32Config(0x04, { dmxTiming: state.esp32Cfg.dmxTiming }, state.esp32Cfg.dmxTiming === 1 ? "DMX Out Aman (25Hz)" : "DMX Out Standar (40Hz)");
    };
  }
  if ($("#esp32WifiMode")) {
    $("#esp32WifiMode").onchange = (e) => {
      if (guardLiveLocked("Ubah Mode Wi-Fi ESP32")) { syncEsp32ControlUI(); return; }
      state.esp32Cfg.wifiMode = Number(e.target.value) === 1 ? 1 : 0;
      persist(); syncEsp32ControlUI();
    };
  }
  if ($("#btnEsp32SaveNet")) {
    $("#btnEsp32SaveNet").onclick = () => {
      if (guardLiveLocked("Simpan Jaringan ESP32")) return;
      const apSsid = ($("#esp32ApSsid") && $("#esp32ApSsid").value || "").trim().slice(0, 32);
      const apPass = ($("#esp32ApPass") && $("#esp32ApPass").value || "").slice(0, 32);
      const staSsid = ($("#esp32StaSsid") && $("#esp32StaSsid").value || "").trim().slice(0, 32);
      const staPass = ($("#esp32StaPass") && $("#esp32StaPass").value || "").slice(0, 32);
      const apHidden = !!($("#chkEsp32Hidden") && $("#chkEsp32Hidden").checked);
      const wifiMode = ($("#esp32WifiMode") && Number($("#esp32WifiMode").value) === 1) ? 1 : 0;

      if (apSsid.length < 1) { showToast("Nama SSID AP tidak boleh kosong.", "warn"); return; }
      if (apPass.length < 8) { showToast("Sandi Wi-Fi AP minimal 8 karakter.", "warn"); return; }
      if (wifiMode === 1 && staSsid.length < 1) { showToast("Isi nama SSID Router dulu untuk mode Router.", "warn"); return; }

      Object.assign(state.esp32Cfg, { apSsid, apPass, staSsid, staPass, apHidden, wifiMode });
      persist(true); syncEsp32ControlUI();
      sendEsp32Config(0x10 | 0x20, state.esp32Cfg, wifiMode === 1 ? "Mode Router STA (+Fallback AP)" : "Setelan SSID/Hidden AP");
    };
  }
  if ($("#btnEsp32ResetWifi")) {
    $("#btnEsp32ResetWifi").onclick = () => {
      if (guardLiveLocked("Reset Wi-Fi ESP32")) return;
      if (!confirm("Kembalikan setelan Wi-Fi ESP32 ke pabrik (Zaskia lighting / zaskialighting / Ch 6 / TX Default)?")) return;
      state.esp32Cfg = { txMode: 0, wifiChannel: 6, dmxTiming: 0, wifiMode: 0, apHidden: false, apSsid: "Zaskia lighting", apPass: "zaskialighting", staSsid: "", staPass: "" };
      persist(true); syncEsp32ControlUI();
      sendEsp32Config(0x80, state.esp32Cfg, "Reset Pabrik Wi-Fi ESP32");
    };
  }
  if ($("#btnEsp32OtaToggle")) {
    $("#btnEsp32OtaToggle").onclick = () => {
      if (guardLiveLocked("OTA Wi-Fi ESP32")) return;
      const nextOta = !(esp32Monitor.status && esp32Monitor.status.otaEnabled);
      sendEsp32Config(0x08, { otaEnabled: nextOta }, nextOta ? "OTA Wi-Fi ON" : "OTA Wi-Fi OFF");
    };
  }
  if ($("#btnEsp32OtaOpen")) $("#btnEsp32OtaOpen").onclick = openEsp32OtaBrowser;
  if ($("#btnEsp32ClearWarn")) {
    $("#btnEsp32ClearWarn").onclick = () => {
      if (guardLiveLocked("Bersihkan Peringatan ESP32")) return;
      sendEsp32Config(0x40, {}, "Bersihkan Tanda Brownout/Fallback");
    };
  }
}
