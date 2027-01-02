"use strict";
/* ============================================================================
   Zaskia3D — 10-rig-preset-io.js: Rig CRUD, Palettes, 2D Rig Plot, Preset Library, Folder Zaskia3D, Live Lock & Test Raw
   ============================================================================ */

/* ============================================================================
   9. PRESET LIBRARY & OFFLINE PARSER (.R20 AVOLITES / .QXF QLC+ / .JSON OFL)
   ============================================================================ */
function getAllPresets() {
  ensureProfileBankIntegrity();
  return state.profileBank;
}

function addProfileToBank(rawProf) {
  ensureProfileBankIntegrity();
  const cp = cloneProfileObj(Object.assign({}, rawProf, { builtin: false }));
  if (!cp.id || state.profileBank.some((p) => p.id === cp.id)) {
    cp.id = "prof_" + cp.type + "_" + Date.now() + "_" + Math.floor(Math.random() * 999);
  }
  state.profileBank.push(cp);
  ensureProfileBankIntegrity();
  return cp;
}

function mergeProfileIntoBankNonDestructive(rawProf) {
  ensureProfileBankIntegrity();
  const cp = cloneProfileObj(Object.assign({}, rawProf, { builtin: false }));
  // Cek apakah sudah ada profil custom dengan nama & tipe sama (update in-place tanpa menyentuh tipe lain!)
  const normName = String(cp.name || "").trim().toLowerCase();
  const existingIdx = state.profileBank.findIndex((p) => !p.builtin && p.type === cp.type && String(p.name || "").trim().toLowerCase() === normName);
  if (existingIdx >= 0) {
    cp.id = state.profileBank[existingIdx].id;
    state.profileBank[existingIdx] = cp;
    ensureProfileBankIntegrity();
    return { profile: cp, action: "updated" };
  }
  if (!cp.id || state.profileBank.some((p) => p.id === cp.id)) {
    cp.id = "prof_" + cp.type + "_" + Date.now() + "_" + Math.floor(Math.random() * 999);
  }
  state.profileBank.push(cp);
  ensureProfileBankIntegrity();
  return { profile: cp, action: "added" };
}

function parseImportedPresetList(filename, text) {
  const trimmed = String(text || "").trim();
  const lower = (filename || "").toLowerCase();
  // Support Zaskia3D Multi-Preset Pack JSON ({ app: "zaskia3d_preset_pack", profiles: [...] }) or raw JSON array!
  if (lower.endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const obj = JSON.parse(trimmed);
      if (Array.isArray(obj)) {
        const list = obj.filter((p) => p && typeof p === "object" && p.type && TYPE_META[p.type] && p.offs);
        if (list.length) return list;
      }
      if (obj && Array.isArray(obj.profiles) && obj.profiles.length) {
        const list = obj.profiles.filter((p) => p && typeof p === "object" && p.type && TYPE_META[p.type] && p.offs);
        if (list.length) return list;
      }
      // Juga izinkan mengekstrak profileBank dari file backup proyek penuh!
      if (obj && Array.isArray(obj.profileBank) && obj.profileBank.length) {
        const list = obj.profileBank.filter((p) => p && typeof p === "object" && !p.builtin && p.type && TYPE_META[p.type] && p.offs);
        if (list.length) return list;
      }
    } catch (e) {
      // Lanjut ke parser satuan di bawah
    }
  }
  const single = parseImportedPresetFile(filename, text);
  return single ? [single] : [];
}

function importPresetTextsNonDestructive(fileEntries, typeFilter = "auto") {
  if (guardLiveLocked("Impor Preset")) return { ok: false, msg: "Terkunci oleh Live Lock." };
  ensureProfileBankIntegrity();
  let added = 0, updated = 0, skipped = 0;
  const byType = { beam: 0, par: 0, strobe: 0 };
  let lastProf = null;

  fileEntries.forEach(({ name, text }) => {
    let items = [];
    try {
      items = parseImportedPresetList(name, text);
    } catch (err) {
      skipped++;
      return;
    }
    if (!items.length) { skipped++; return; }
    items.forEach((raw) => {
      if (!raw || !TYPE_META[raw.type]) { skipped++; return; }
      if (typeFilter !== "auto" && raw.type !== typeFilter) { skipped++; return; }
      const res = mergeProfileIntoBankNonDestructive(raw);
      if (res.action === "updated") updated++; else added++;
      byType[res.profile.type] = (byType[res.profile.type] || 0) + 1;
      lastProf = res.profile;
    });
  });

  if (added + updated === 0) {
    const msg = skipped > 0
      ? `0 preset masuk (${skipped} dilewati karena filter tipe "${typeFilter}").`
      : "Tidak ditemukan data preset yang valid di file tersebut.";
    return { ok: false, msg };
  }

  if (lastProf) {
    activeProfTab = lastProf.type;
    activeProfEditId = lastProf.id;
  }
  renderPresetLibraryUI();
  renderProfileEditor();
  syncFadersAndRig();
  persist(true);

  const parts = [];
  if (byType.beam) parts.push(`${byType.beam} Beam`);
  if (byType.par) parts.push(`${byType.par} Par`);
  if (byType.strobe) parts.push(`${byType.strobe} Strobe`);
  const msg = `✓ Merge sukses (+${added} baru, ${updated} diperbarui: ${parts.join(" · ")})${skipped ? ` · ${skipped} dilewati` : ""}. Preset tipe lain tetap utuh!`;
  return { ok: true, msg, lastProf };
}

function exportPresetsByScope(scope = "active") {
  ensureProfileBankIntegrity();
  const stamp = new Date().toISOString().slice(0, 10);
  if (scope === "active") {
    const prof = getProfileById(activeProfEditId, activeProfTab);
    if (!prof) { showToast("Tidak ada profil aktif untuk diekspor.", "warn"); return; }
    const obj = Object.assign({ app: "zaskia3d_preset", version: "7.9.0" }, prof);
    const fname = ((prof.name || "preset").replace(/[^a-zA-Z0-9_-]/g, "_") || "preset") + ".json";
    saveToZaskiaFolder("Preset", fname, JSON.stringify(obj, null, 2), "application/json");
    return;
  }
  const list = scope === "all"
    ? state.profileBank.slice()
    : state.profileBank.filter((p) => p.type === scope);
  if (!list.length) { showToast(`Belum ada preset untuk tipe "${scope}".`, "warn"); return; }
  const payload = {
    app: "zaskia3d_preset_pack",
    version: "7.9.0",
    scope,
    exportedAt: new Date().toISOString(),
    profiles: list
  };
  const scopeLabel = scope === "all" ? "semua_tipe" : scope;
  const fname = `zaskia3d-preset-${scopeLabel}_${stamp}.json`;
  saveToZaskiaFolder("Preset", fname, JSON.stringify(payload, null, 2), "application/json");
}

function duplicateProfileById(id) {
  if (guardLiveLocked("Duplikat Profil")) return null;
  const src = getProfileById(id, activeProfTab);
  if (!src) return null;
  const nm = prompt("Nama Profil Duplikat Baru:", (src.name || "Profil") + " (Copy)");
  if (!nm || !nm.trim()) return null;
  const copy = addProfileToBank(Object.assign({}, JSON.parse(JSON.stringify(src)), {
    id: "prof_" + src.type + "_" + Date.now(),
    name: nm.trim().slice(0, 44),
    presetName: nm.trim().slice(0, 44),
    builtin: false
  }));
  activeProfTab = copy.type;
  activeProfEditId = copy.id;
  renderPresetLibraryUI();
  renderProfileEditor();
  syncFadersAndRig();
  persist(true);
  showToast(`Profil "${copy.name}" berhasil diduplikat!`, "ok");
  return copy;
}

function guessChannelKey(rawName) {
  const s = String(rawName || "").toLowerCase().trim();
  if (!s) return null;
  if (/pan\s*(fine|low|16|lsb)/.test(s)) return "panFine";
  if (/tilt\s*(fine|low|16|lsb)/.test(s)) return "tiltFine";
  if (/\bpan\b|x-axis/.test(s)) return "pan";
  if (/\btilt\b|y-axis/.test(s)) return "tilt";
  if (/p\/?t.*speed|pt\s*speed|motor.*speed|vector/.test(s)) return "ptSpeed";
  if (/ring.*(dim|inten|bright)/.test(s)) return "ringDim";
  if (/ring.*(fx|effect|macro|prog|chase)/.test(s)) return "ringFx";
  if (/ring|halo|led\s*ring/.test(s)) return "ringCol";
  if (/prism.*2|2nd\s*prism|honeycomb/.test(s)) return "prism2";
  if (/colou?r|wheel/.test(s)) return "col";
  if (/shutter|strobe|shut/.test(s)) return "strobe";
  if (/dimmer|inten|master/.test(s)) return "dim";
  if (/gobo/.test(s)) return "gobo";
  if (/prism.*rot|rot.*prism|p\.?rot/.test(s)) return "prot";
  if (/prism/.test(s)) return "prism";
  if (/frost|zoom|beam\s*angle/.test(s)) return "zoom";
  if (/focus/.test(s)) return "focus";
  if (/rainbow|effect|7\s*col|atom/.test(s)) return "fx";
  if (/lamp/.test(s)) return "lamp";
  if (/reset|control|func/.test(s)) return "reset";
  if (/\bred\b|^r$/.test(s)) return "r";
  if (/\bgreen\b|^g$/.test(s)) return "g";
  if (/\bblue\b|^b$/.test(s)) return "b";
  if (/\bwhite\b|^w$/.test(s)) return "w";
  if (/macro|auto|prog|mode/.test(s)) return "macro";
  if (/speed/.test(s)) return "speed";
  return null;
}

function buildPresetFromChannelList(name, chNames) {
  const offsBeam = { col: 0, strobe: 0, dim: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, fx: 0, zoom: 0, focus: 0, pan: 0, panFine: 0, tilt: 0, tiltFine: 0, ptSpeed: 0, reset: 0, lamp: 0, ringDim: 0, ringCol: 0, ringFx: 0 };
  const offsPar  = { dim: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0, macro: 0, speed: 0 };
  const offsStr  = { dim: 0, strobe: 0, r: 0, g: 0, b: 0, w: 0, macro: 0, speed: 0, aux1: 0 };

  let hasPanTilt = false, hasRgb = false, hasStrobeWord = /strobe|blinder/i.test(name);
  const mapped = {};
  chNames.forEach((cn, idx) => {
    const chNum = idx + 1;
    const key = guessChannelKey(cn);
    if (key) {
      if (key === "pan" || key === "tilt") hasPanTilt = true;
      if (key === "r" || key === "g" || key === "b") hasRgb = true;
      if (!mapped[key]) mapped[key] = chNum;
    }
  });

  const type = hasPanTilt ? "beam" : (hasStrobeWord ? "strobe" : (hasRgb ? "par" : "beam"));
  const baseOffs = type === "beam" ? offsBeam : (type === "par" ? offsPar : offsStr);
  Object.keys(baseOffs).forEach((k) => {
    if (mapped[k]) baseOffs[k] = mapped[k];
  });

  return {
    id: "custom_" + Date.now(),
    name: (name || "Preset Impor").slice(0, 44),
    type,
    builtin: false,
    footprint: clamp(chNames.length || 16, 1, 32),
    useColorWheel: type === "beam",
    shutter: type === "beam"
      ? { open: 255, slow: 235, fast: 10, invert: true, rawMode: false }
      : { open: 0, slow: 10, fast: 255, invert: false, rawMode: false },
    offs: baseOffs
  };
}

/**
 * Parser offline untuk file preset lampu dari internet:
 *  - .r20 (Avolites Pearl / King Kong 256A)
 *  - .qxf (QLC+ XML)
 *  - .json (Zaskia3D Preset atau Open Fixture Library)
 */
function parseImportedPresetFile(filename, text) {
  const lower = (filename || "").toLowerCase();
  const baseName = (filename || "Preset").replace(/\.[^.]+$/, "");

  // 1. JSON (Zaskia3D Preset / Open Fixture Library)
  if (lower.endsWith(".json") || text.trim().startsWith("{")) {
    const obj = JSON.parse(text);
    // Format Zaskia3D Preset langsung
    if (obj && obj.type && TYPE_META[obj.type] && obj.offs) {
      return cloneProfileObj(Object.assign({}, obj, {
        id: "custom_" + Date.now(),
        name: String(obj.name || baseName).slice(0, 44),
        builtin: false
      }));
    }
    // Format Open Fixture Library (OFL)
    if (obj && obj.availableChannels && Array.isArray(obj.modes) && obj.modes.length) {
      const mode = obj.modes[0];
      const chNames = (mode.channels || []).map((c) => String(c || ""));
      return buildPresetFromChannelList(obj.name || baseName, chNames);
    }
    throw new Error("Struktur JSON preset tidak dikenali.");
  }

  // 2. QLC+ (.qxf XML)
  if (lower.endsWith(".qxf") || lower.endsWith(".xml") || text.trim().startsWith("<")) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, "application/xml");
    const modelEl = doc.querySelector("Model");
    const mfrEl = doc.querySelector("Manufacturer");
    const title = [mfrEl && mfrEl.textContent, modelEl && modelEl.textContent].filter(Boolean).join(" ") || baseName;

    const modeEl = doc.querySelector("Mode");
    const chNames = [];
    if (modeEl) {
      const chEls = Array.from(modeEl.querySelectorAll("Channel"));
      chEls.sort((a, b) => Number(a.getAttribute("Number") || 0) - Number(b.getAttribute("Number") || 0));
      chEls.forEach((el) => chNames.push(el.textContent || ""));
    }
    if (!chNames.length) {
      Array.from(doc.querySelectorAll("FixtureDefinition > Channel")).forEach((el) => {
        chNames.push(el.getAttribute("Name") || "");
      });
    }
    if (!chNames.length) throw new Error("Tidak ditemukan daftar channel di file .qxf.");
    return buildPresetFromChannelList(title, chNames);
  }

  // 3. Avolites / King Kong 256A (.r20)
  const lines = text.split(/\r?\n/);
  let devName = baseName;
  let inDmx = false;
  const chMap = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].trim();
    if (/^DEVICE\s+/i.test(ln)) {
      devName = ln.replace(/^DEVICE\s+/i, "").replace(/['"]/g, "").trim() || baseName;
    } else if (/^DMX$/i.test(ln)) {
      inDmx = true;
      continue;
    } else if (/^END$/i.test(ln) && inDmx) {
      break;
    }
    if (inDmx && ln && !ln.startsWith(";")) {
      // Baris DMX .r20 umum: "3   61  L   1  100  1N  A  1  "Colour"  0  0  0"
      const mCh = ln.match(/^\d+\s+\d+\s+\S+\s+(\d+)\s+.*?"([^"]+)"/);
      if (mCh) {
        const chIdx = Number(mCh[1]);
        if (chIdx >= 1 && chIdx <= 32) chMap[chIdx - 1] = mCh[2];
      } else {
        const parts = ln.split(/\s+/);
        if (parts.length >= 9 && /^\d+$/.test(parts[3])) {
          const chIdx = Number(parts[3]);
          if (chIdx >= 1 && chIdx <= 32) chMap[chIdx - 1] = parts[8].replace(/"/g, "");
        }
      }
    }
  }
  const cleanNames = [];
  for (let k = 0; k < chMap.length; k++) cleanNames.push(chMap[k] || ("Ch " + (k + 1)));
  if (!cleanNames.length) throw new Error("Blok DMX di file .r20 tidak terbaca.");
  return buildPresetFromChannelList(devName, cleanNames);
}

function renderPresetLibraryUI() {
  const selEl = $("#presetSelect");
  if (!selEl) return;
  const prev = selEl.value;
  selEl.innerHTML = "";
  const all = getAllPresets();
  all.forEach((p) => {
    const tag = p.builtin ? "[Bawaan]" : "[Custom]";
    selEl.add(new Option(`${tag} ${p.name} (${TYPE_META[p.type].label} ${p.footprint}ch)`, p.id));
  });
  if (all.some((p) => p.id === prev)) selEl.value = prev;
  updateHeaderMeta();
}

function autoConvertFixtureCuesAndPalettes(fxIdx, oldProf, newProf) {
  if (!oldProf || !newProf || oldProf.id === newProf.id) return 0;
  if (oldProf.type !== "beam" || newProf.type !== "beam") return 0;
  let count = 0;
  const convState = (st) => {
    if (!st) return;
    const mapped = mapColorDmxBetweenProfiles(st.col, oldProf, newProf);
    if (mapped !== st.col) { st.col = mapped; count++; }
  };
  (state.cueBanks || []).forEach((bk) => {
    (bk.buttons || []).forEach((btn) => {
      (btn.steps || []).forEach((step) => {
        if (Array.isArray(step.state) && step.state[fxIdx]) convState(step.state[fxIdx]);
      });
    });
  });
  (state.cues || []).forEach((q) => {
    if (Array.isArray(q.state) && q.state[fxIdx]) convState(q.state[fxIdx]);
  });
  if (state.palettes && Array.isArray(state.palettes.col)) {
    state.palettes.col.forEach((pal) => {
      if (Array.isArray(pal.perFx) && pal.perFx[fxIdx]) {
        const mapped = mapColorDmxBetweenProfiles(pal.perFx[fxIdx].col, oldProf, newProf);
        if (mapped !== pal.perFx[fxIdx].col) { pal.perFx[fxIdx].col = mapped; count++; }
      }
    });
  }
  if (state.fx[fxIdx]) {
    state.fx[fxIdx].col = mapColorDmxBetweenProfiles(state.fx[fxIdx].col, oldProf, newProf);
  }
  return count;
}

function assignProfileToSelectedFixtures(profileId, autoConvert = true, targetIndices = null) {
  if (guardLiveLocked("Ganti Profil Lampu")) return;
  const newProf = getProfileById(profileId);
  if (!newProf) return;
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  if (typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) {
    if (typeof cancelSceneMaster === "function") cancelSceneMaster(true);
    else if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState();
  }
  pushUndo();
  let applied = 0, converted = 0, typeChanged = false;
  const list = Array.isArray(targetIndices) ? targetIndices : Array.from(sel);
  list.forEach((idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const oldProf = getFixtureProfile(f);
    if (f.type !== newProf.type) {
      f.type = newProf.type;
      applyLocateToFixture(f);
      typeChanged = true;
    }
    f.profileId = newProf.id;
    if (!(newProf.offs && newProf.offs.dim > 0)) f.dim = 255;
    if (newProf.defaultAngle) f.beamAngle = newProf.defaultAngle;
    if (autoConvert && oldProf && oldProf.type === "beam" && newProf.type === "beam") {
      converted += autoConvertFixtureCuesAndPalettes(idx, oldProf, newProf);
    }
    applied++;
  });
  ensureProfileBankIntegrity();
  if (typeChanged) {
    if (patTargets) { patTargets = patTargets.filter((i) => state.fx[i] && state.fx[i].type === "beam"); if (!patTargets.length) patTargets = null; }
    if (parPatTargets) { parPatTargets = parPatTargets.filter((i) => state.fx[i] && state.fx[i].type === "par"); if (!parPatTargets.length) { parPatTargets = null; parPatActive = false; } }
    if (strobePatTargets) { strobePatTargets = strobePatTargets.filter((i) => state.fx[i] && state.fx[i].type === "strobe"); if (!strobePatTargets.length) { strobePatTargets = null; strobePatActive = false; } }
    if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
    if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
    if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
    if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
    if (typeof invalidateDmxLabelCache === "function") invalidateDmxLabelCache();
    if (typeof syncPatternUI === "function") syncPatternUI();
  }
  activeProfTab = newProf.type;
  activeProfEditId = newProf.id;
  renderedFaderMode = "";
  rebuild3D();
  renderColorSwatches();
  renderPresetLibraryUI();
  renderProfileEditor();
  syncSelectionUI();
  syncFadersAndRig();
  renderTestRawUI();
  renderDMX(true);
  sendFailsafeConfigToEsp32();
  persist(true);
  const convTxt = converted > 0 ? ` · ${converted} warna Cue/Palette otomatis dikonversi` : "";
  showToast(`Profil "${newProf.name}" diterapkan ke ${applied} lampu terpilih${convTxt}!`, "ok");
}

function applyPresetById(id) {
  assignProfileToSelectedFixtures(id, true);
}

/* ============================================================================
   10. DEDICATED FOLDER STORAGE (Documents/Zaskia3D/Proyek | Preset | Denah)
   ============================================================================ */
async function saveToZaskiaFolder(subfolder, filename, content, mimeType, isBase64 = false) {
  const plugin = getNativeArtNetPlugin();
  if (plugin && typeof plugin.saveFile === "function") {
    try {
      const res = await plugin.saveFile({ subfolder, filename, content, mimeType, isBase64 });
      showToast(`Tersimpan di ${res.path || ("Documents/Zaskia3D/" + subfolder + "/" + filename)}`, "ok");
      if (subfolder === "Proyek") refreshZaskiaFolderList("Proyek", "#folderProyekList");
      if (subfolder === "Preset") refreshZaskiaFolderList("Preset", "#presetFolderList");
      if (subfolder === "Rig") refreshZaskiaFolderList("Rig", "#rigFolderList");
      return true;
    } catch (err) {
      showToast("Gagal simpan ke folder native: " + (err.message || err), "warn");
    }
  }
  // Browser fallback
  if (isBase64) {
    const bin = atob(content);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    downloadBlob(new Blob([arr], { type: mimeType }), filename);
  } else {
    downloadBlob(new Blob([content], { type: mimeType }), filename);
  }
  return true;
}

function downloadBlob(blob, filename) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(`File ${filename} diunduh.`, "ok");
  } catch (err) {
    showToast("Gagal mengunduh file. Gunakan Salin.", "bad");
  }
}

async function refreshZaskiaFolderList(subfolder, containerSel) {
  const host = $(containerSel);
  if (!host) return;
  const plugin = getNativeArtNetPlugin();
  if (!plugin || typeof plugin.listFiles !== "function") {
    host.innerHTML = `<div class="text-[11px] t-mute italic">Folder otomatis Documents/Zaskia3D/${subfolder}/ aktif saat dijalankan di APK Android.</div>`;
    return;
  }
  try {
    const res = await plugin.listFiles({ subfolder });
    const files = (res && Array.isArray(res.files)) ? res.files : [];
    host.innerHTML = "";
    if (!files.length) {
      host.innerHTML = `<div class="text-[11px] t-mute italic">Belum ada file di Documents/Zaskia3D/${subfolder}/.</div>`;
      return;
    }
    files.slice(0, 15).forEach((item) => {
      const row = document.createElement("div");
      row.className = "flex items-center justify-between gap-2 px-2 py-1 rounded-lg t-bg border t-line text-[11px]";
      const nm = document.createElement("span");
      nm.className = "font-mono truncate flex-1";
      nm.textContent = item.name;
      const btn = document.createElement("button");
      btn.className = "btn btn-xs btn-cyan shrink-0";
      btn.textContent = "Muat";
      btn.onclick = async () => {
        if (subfolder === "Proyek" && guardLiveLocked("Muat Proyek")) return;
        try {
          const rf = await plugin.readFile({ subfolder, filename: item.name });
          if (subfolder === "Proyek") {
            $("#expText").value = rf.content || "";
            const imp = importProjectJson(rf.content || "");
            $("#expStatus").textContent = imp.msg;
            showToast(imp.msg, imp.ok ? "ok" : "bad");
          } else if (subfolder === "Preset") {
            const flt = ($("#presetImportFilter") && $("#presetImportFilter").value) || "auto";
            const res = importPresetTextsNonDestructive([{ name: item.name, text: rf.content || "" }], flt);
            if ($("#presetImportSummary")) $("#presetImportSummary").textContent = res.msg;
            showToast(res.msg, res.ok ? "ok" : "warn");
          } else if (subfolder === "Rig") {
            const res = importRigTemplateText(rf.content || "", item.name);
            showToast(res.msg, res.ok ? "ok" : "bad");
          }
        } catch (err) {
          showToast("Gagal membaca file: " + (err.message || err), "bad");
        }
      };
      row.append(nm, btn);
      host.appendChild(row);
    });
  } catch (err) {
    host.innerHTML = `<div class="text-[11px] t-mute">Gagal membaca folder: ${err.message || err}</div>`;
  }
}

/* ============================================================================
   11. MANUAL LIVE LOCK (OFF / PARTIAL SHOW LOCK / FULL SCREEN LOCK) & TEST RAW
   ============================================================================ */
function getLockMode() {
  return (typeof lockMode === "string" && (lockMode === "partial" || lockMode === "full")) ? lockMode : "off";
}

function guardLiveLocked(actionName = "Edit ini") {
  if (!liveLocked) return false;
  const tag = getLockMode() === "full" ? "Full Lock" : "Show Lock";
  showToast(`🔒 ${tag} aktif! Tahan tombol 🔒 selama 1.5 dtk untuk membuka ${actionName}.`, "warn");
  return true;
}

function setLockMode(nextMode = "off") {
  const cleanMode = (nextMode === "full" || nextMode === "partial") ? nextMode : "off";
  lockMode = cleanMode;
  liveLocked = (cleanMode !== "off");

  if (liveLocked) {
    if (stageMode === "edit" && typeof closeStage3DMode === "function") closeStage3DMode(false);
    if (typeof aimMode !== "undefined" && aimMode) {
      aimMode = false;
      if (typeof aimReticleGroup !== "undefined" && aimReticleGroup) {
        aimReticleAlpha = 0;
        aimReticleGroup.visible = false;
      }
      if (typeof syncMasterBarUI === "function") syncMasterBarUI();
    }
    testRaw.active = false;
    if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") {
      revertFaderBlind(true);
    }
    if (typeof faderHighlight !== "undefined" && faderHighlight) {
      if (typeof toggleFaderHighlight === "function") toggleFaderHighlight(false);
      else {
        faderHighlight = false;
        if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        if (typeof markDmxDirty === "function") markDmxDirty();
      }
    }
    if (typeof rigCalTest !== "undefined" && rigCalTest.active) {
      rigCalTest.active = false;
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      if (typeof markDmxDirty === "function") markDmxDirty();
    }
    if (typeof layout2dMoveMode !== "undefined" && layout2dMoveMode) {
      layout2dMoveMode = false;
      if (typeof syncLayout2dUI === "function") syncLayout2dUI();
    }
    if (typeof setCustomPickMode === "function") setCustomPickMode(false);
    if (typeof setOneClickMappingMode === "function") setOneClickMappingMode(false, true);
    if (typeof toggleQuickDockPinPicker === "function") toggleQuickDockPinPicker(false);
    customEditMode = false;
    cueViewEditMode = false;
    if (typeof clearEditStepPreview === "function") clearEditStepPreview();
    if (activeTab === "test" && typeof switchTab === "function") switchTab("live");
    if (cleanMode === "full") {
      if (typeof closeHeaderMenu === "function") closeHeaderMenu();
      if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
      if (typeof releaseAllMomentaryTouchAndSlots === "function") releaseAllMomentaryTouchAndSlots();
      if (typeof releaseAllHeldMidiActions === "function") releaseAllHeldMidiActions();
      showToast("🔐 FULL LOCK AKTIF — Layar terkunci penuh dari sentuhan tak sengaja (Art-Net/Cue tetap jalan). Tahan 1.5 dtk untuk buka.", "ok");
    } else {
      showToast("🔒 SHOW LOCK (Partial) AKTIF — Live/Cue/Mixer bebas, edit & Test dikunci aman. Ketuk lagi untuk Full Lock.", "ok");
    }
  } else {
    showToast("🔓 Kunci DIBUKA — Semua kontrol, Tab Test & pengaturan bebas diakses.", "info");
  }
  syncLiveLockUI();
  if (typeof renderTestRawUI === "function") renderTestRawUI();
  if (typeof renderCustomBoard === "function") renderCustomBoard();
  if (typeof renderCueList === "function") renderCueList();
  if (typeof syncAiDirectorUI === "function") syncAiDirectorUI();
  if (typeof syncAiGenUI === "function") syncAiGenUI();
  if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
  if (typeof syncRigProUI === "function") syncRigProUI();
  if (typeof syncEsp32ControlUI === "function") syncEsp32ControlUI();
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  return cleanMode;
}

function setLiveLocked(locked) {
  if (locked === "full" || locked === "partial" || locked === "off") {
    return setLockMode(locked);
  }
  return setLockMode(locked ? "partial" : "off");
}

function syncLiveLockUI() {
  const mode = getLockMode();
  const isLocked = mode !== "off";
  const isFull = mode === "full";
  liveLocked = isLocked;
  const btn = $("#btnLiveLock");
  const lbl = $("#liveLockLabel");
  const testTab = $("#tabBtnTest");
  if (btn) {
    btn.setAttribute("aria-pressed", String(isLocked));
    btn.classList.toggle("lock-btn-on", isLocked);
    btn.classList.toggle("lock-btn-full", isFull);
    btn.title = isFull
      ? "Full Screen Lock aktif · Tahan 1.5 dtk untuk Buka Kunci"
      : (isLocked
          ? "Show Lock (Partial) aktif · Ketuk: Full Lock · Tahan 1.5 dtk: Buka Kunci"
          : "Ketuk: Show Lock (Partial) · Ketuk lagi: Full Screen Lock");
  }
  if (lbl) lbl.textContent = isFull ? "🔐 Full" : (isLocked ? "🔒 Show" : "🔓 Bebas");
  if (testTab) {
    testTab.classList.toggle("is-locked", isLocked);
    testTab.textContent = isLocked ? "🔒 Test" : "🧪 Test";
  }
  ["#btnOpenEdit3D", "#btnRigOpenEdit3D", "#btnIndOpenEdit3D"].forEach((s) => {
    const el = $(s);
    if (el) el.disabled = isLocked;
  });
  const ov = $("#fullScreenLockOverlay");
  if (ov) {
    ov.classList.toggle("hidden", !isFull);
    ov.setAttribute("aria-hidden", String(!isFull));
    if (isFull) {
      const stEl = $("#fullLockStatusLine");
      if (stEl) {
        const anOn = !!(state && state.artnet && state.artnet.enabled);
        const runCues = Array.isArray(cueSlots) ? cueSlots.length : 0;
        const bpmTxt = Math.round(Number((state && state.bpm) || 120)) + " BPM";
        stEl.textContent = `${anOn ? "📡 Art-Net LIVE" : "📡 Art-Net Standby"} · ${bpmTxt} · ${runCues} Cue aktif`;
      }
    }
  }
  if (typeof syncUndoButtons === "function") syncUndoButtons();
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (typeof syncQuickDockUI === "function") syncQuickDockUI(true);
}

function getTestTargetFixtureSample() {
  const indices = getTestTargetIndices();
  if (!indices.length) return null;
  return state.fx[indices[0]] || null;
}

function getTestTargetIndices() {
  if (testRaw.targetMode === "all_beam") return state.fx.map((f, i) => f.type === "beam" ? i : -1).filter((i) => i >= 0);
  if (testRaw.targetMode === "all_par") return state.fx.map((f, i) => f.type === "par" ? i : -1).filter((i) => i >= 0);
  if (testRaw.targetMode === "all_strobe") return state.fx.map((f, i) => f.type === "strobe" ? i : -1).filter((i) => i >= 0);
  const idx = clamp(Number(testRaw.targetMode) || 0, 0, state.fx.length - 1);
  return [idx];
}

function getTestScanFootprint(sampleFx) {
  if (testRaw.scanFootprint && testRaw.scanFootprint > 0) return clamp(testRaw.scanFootprint, 1, 32);
  return getFixtureFootprint(sampleFx);
}

function syncTestMapperFromSample(sampleFx, force = false) {
  if (!sampleFx) return;
  const prof = getFixtureProfile(sampleFx);
  const sig = `${sampleFx.type}:${prof.id}`;
  if (!force && testRaw.mappedSampleSig === sig) return;
  testRaw.mappedSampleSig = sig;
  testRaw.mappedOffs = {};
  testRaw.customNames = {};
  testRaw.customBo = {};
  testRaw.customBoManual = {};
  Object.keys(prof.offs || {}).forEach((k) => {
    const ch = Number(prof.offs[k] || 0);
    if (ch > 0 && ch <= 32) testRaw.mappedOffs[ch] = k;
  });
  Object.entries(prof.customCh || {}).forEach(([chKey, entry]) => {
    const ch = Number(chKey);
    if (!Number.isInteger(ch) || ch < 1 || ch > 32 || testRaw.mappedOffs[ch]) return;
    testRaw.mappedOffs[ch] = "__custom__";
    testRaw.customNames[ch] = (entry && typeof entry.name === "string") ? entry.name : ("Ch " + ch);
    testRaw.customBo[ch] = !(entry && entry.bo === false);
    testRaw.customBoManual[ch] = true;
  });
}

function saveLiveMappedProfileFromTest() {
  if (guardLiveLocked("Simpan Profil Test")) return;
  const targets = getTestTargetIndices();
  const sample = getTestTargetFixtureSample();
  if (!targets.length || !sample) {
    showToast("Tidak ada unit target untuk menyimpan profil.");
    return;
  }
  const profBase = getFixtureProfile(sample);
  const fp = (testRaw.scanFootprint && testRaw.scanFootprint > 0)
    ? clamp(testRaw.scanFootprint, 1, 32)
    : clamp(targets.reduce((mx, idx) => Math.max(mx, state.fx[idx] ? getFixtureFootprint(state.fx[idx]) : 0), 0) || getTestScanFootprint(sample), 1, 32);

  const newOffs = {};
  Object.keys(makeDefaultOffsForType(sample.type)).forEach((k) => { newOffs[k] = 0; });
  const customCh = {};
  for (let ch = 1; ch <= fp; ch++) {
    const key = testRaw.mappedOffs[ch];
    if (key === "__custom__") {
      customCh[String(ch)] = {
        name: String(testRaw.customNames[ch] || "").trim().slice(0, 18) || ("Ch " + ch),
        bo: testRaw.customBo[ch] !== false
      };
    } else if (key && key !== "none") {
      newOffs[key] = ch;
    }
  }
  if (Object.values(newOffs).every((v) => !v) && Object.keys(customCh).length === 0) {
    showToast("Tandai minimal 1 channel (standar atau Custom) sebelum menyimpan profil.", "warn");
    return;
  }

  const defName = `${TYPE_META[sample.type].label} Scan ${fp}CH`;
  const name = prompt("Nama Profil Baru hasil Scan Tab Test:", defName);
  if (!name || !name.trim()) return;

  pushUndo();

  const created = addProfileToBank({
    id: "prof_" + sample.type + "_" + Date.now(),
    name: name.trim().slice(0, 44),
    type: sample.type,
    builtin: false,
    footprint: fp,
    defaultAngle: profBase.defaultAngle || TYPE_META[sample.type].defaultAngle,
    useColorWheel: sample.type === "beam" ? true : false,
    lockDim255: false,
    antiResetNudge: false,
    followLookAi: true,
    shutter: Object.assign({}, profBase.shutter),
    offs: newOffs,
    customCh,
    locate: makeDefaultLocateForType(sample.type),
    wheel: sample.type === "beam" && profBase.wheel ? profBase.wheel.map((s) => Object.assign({}, s, { rgb: s.rgb.slice() })) : undefined
  });

  // Terapkan langsung ke lampu target di Tab Test
  targets.forEach((idx) => {
    if (state.fx[idx] && state.fx[idx].type === created.type) {
      state.fx[idx].profileId = created.id;
      if (!(newOffs.dim > 0)) state.fx[idx].dim = 255;
    }
  });
  sel = new Set(targets);
  ensureProfileBankIntegrity();
  activeProfTab = created.type;
  activeProfEditId = created.id;
  renderedFaderMode = "";
  renderPresetLibraryUI();
  renderProfileEditor();
  syncSelectionUI();
  syncFadersAndRig();
  renderTestRawUI();
  renderDMX(true);
  if (typeof sendFailsafeConfigToEsp32 === "function") sendFailsafeConfigToEsp32();
  persist(true);
  showToast(`✓ Profil "${created.name}" (${fp}CH) tersimpan & diterapkan ke target tes!`, "ok");
}

let testRawUiDirty = false;
function syncTestRawValuesUI() {
  const btn = $("#btnTestRawToggle");
  if (btn) {
    btn.textContent = testRaw.active ? "■ Matikan Test Raw" : "▶ Aktifkan Output Test";
    btn.setAttribute("aria-pressed", String(testRaw.active));
  }
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (activeTab !== "test") {
    testRawUiDirty = true;
    return;
  }
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  const shCh = Number(Object.entries(testRaw.mappedOffs).find(([, k]) => k === "strobe")?.[0] || prof.offs.strobe || 2);
  const ro = $("#testShutterReadout");
  if (ro) ro.textContent = `Ch ${shCh} (Shutter) = ${testRaw.values[shCh - 1] || 0}`;

  const host = $("#testRawFaders");
  if (!host || !host._faderRefs) {
    renderTestRawUI();
    return;
  }
  const refs = host._faderRefs;
  for (let i = 0; i < refs.length; i++) {
    const r = refs[i];
    const v = clamp(Math.round(testRaw.values[r.ch - 1] || 0), 0, 255);
    if (r.inp.value !== String(v)) {
      r.inp.value = String(v);
      if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(r.inp);
    }
    if (r.out.textContent !== String(v)) r.out.textContent = String(v);
  }
}

function renderTestRawUI() {
  if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
  if (activeTab !== "test") {
    testRawUiDirty = true;
    return;
  }
  testRawUiDirty = false;

  const selEl = $("#testTargetFx");
  if (selEl) {
    const prev = testRaw.targetMode;
    const fxSig = state.fx.map((f, i) => `${i}:${f.type}:${f.profileId || ""}:${getProfileShortName(getFixtureProfile(f))}:${f.addr}`).join("|");
    if (selEl.dataset.sig !== fxSig) {
      selEl.dataset.sig = fxSig;
      selEl.innerHTML = "";
      state.fx.forEach((f, i) => {
        const pName = getProfileShortName(getFixtureProfile(f));
        selEl.add(new Option(`L${i + 1} · ${pName} (Ch ${f.addr})`, String(i)));
      });
      if (state.fx.some((f) => f.type === "beam")) selEl.add(new Option("Semua Beam", "all_beam"));
      if (state.fx.some((f) => f.type === "par")) selEl.add(new Option("Semua Par LED", "all_par"));
      if (state.fx.some((f) => f.type === "strobe")) selEl.add(new Option("Semua Strobe", "all_strobe"));
    }
    const exists = Array.from(selEl.options).some((o) => o.value === prev);
    testRaw.targetMode = exists ? prev : (state.fx.length > 0 ? "0" : "");
    selEl.value = testRaw.targetMode;
  }

  const fpSel = $("#testScanFootprint");
  const customInp = $("#testScanCustomInp");
  if (testRaw.customScanMode === true) {
    if (fpSel) fpSel.value = "custom";
    if (customInp) {
      customInp.classList.remove("hidden");
      if (document.activeElement !== customInp) {
        customInp.value = String(clamp(Math.round(Number(testRaw.scanFootprint) || 22), 1, 32));
      }
    }
  } else {
    if (customInp) customInp.classList.add("hidden");
    if (fpSel) fpSel.value = String(testRaw.scanFootprint || 0);
  }

  const btn = $("#btnTestRawToggle");
  if (btn) {
    btn.textContent = testRaw.active ? "■ Matikan Test Raw" : "▶ Aktifkan Output Test";
    btn.setAttribute("aria-pressed", String(testRaw.active));
  }

  const sample = getTestTargetFixtureSample();
  if (!sample) {
    const ro = $("#testShutterReadout");
    if (ro) ro.textContent = "Belum ada unit target";
    const host = $("#testRawFaders");
    if (host) {
      host._faderRefs = null;
      host.innerHTML = '<div class="text-xs t-mute italic py-2 text-center">Belum ada unit target untuk dites.</div>';
    }
    return;
  }
  const prof = getFixtureProfile(sample);
  const targets = getTestTargetIndices();
  const fp = (testRaw.scanFootprint && testRaw.scanFootprint > 0)
    ? clamp(testRaw.scanFootprint, 1, 32)
    : clamp(targets.reduce((mx, idx) => Math.max(mx, state.fx[idx] ? getFixtureFootprint(state.fx[idx]) : 0), 0) || getTestScanFootprint(sample), 1, 32);
  syncTestMapperFromSample(sample, false);

  const shCh = Number(Object.entries(testRaw.mappedOffs).find(([, k]) => k === "strobe")?.[0] || prof.offs.strobe || 2);
  const ro = $("#testShutterReadout");
  if (ro) ro.textContent = `Ch ${shCh} (Shutter) = ${testRaw.values[shCh - 1] || 0}`;

  const mapperKeys = Object.keys(makeDefaultOffsForType(sample.type));
  const host = $("#testRawFaders");
  if (!host) return;

  // Bangun 1 template <select> untuk di-clone ke semua channel (jauh lebih cepat daripada buat ratusan Option berulang)
  const tplMapSel = document.createElement("select");
  tplMapSel.className = "inp inp-sm font-mono text-[10px]";
  tplMapSel.style.cssText = "min-height:24px;padding:1px 3px";
  tplMapSel.title = "Tandai fungsi channel ini untuk Live Profile Mapper";
  tplMapSel.add(new Option("— Lewati (Off)", ""));
  tplMapSel.add(new Option("✏ Custom (Bebas)", "__custom__"));
  for (let mi = 0; mi < mapperKeys.length; mi++) {
    const k = mapperKeys[mi];
    tplMapSel.add(new Option(CHANNEL_LABELS[k] || k, k));
  }

  const frag = document.createDocumentFragment();
  const faderRefs = [];

  for (let ch = 1; ch <= fp; ch++) {
    const row = document.createElement("div");
    row.className = "grid grid-cols-[108px_1fr_34px_92px] items-center gap-1.5 px-2 py-1 rounded-lg t-panel-2 border t-line";

    const dmxNum = sample.addr + ch - 1;
    const mappedKey = testRaw.mappedOffs[ch] || "";
    const lbl = document.createElement("label");
    lbl.className = "text-[10.5px] font-medium truncate";
    lbl.textContent = `Ch${ch} (D${dmxNum})`;
    lbl.title = `Channel ${ch} · DMX ${dmxNum}`;

    const inp = document.createElement("input");
    inp.type = "range";
    inp.min = "0";
    inp.max = "255";
    inp.step = "1";
    inp.value = String(testRaw.values[ch - 1] || 0);
    inp.className = "fader" + (ch === shCh ? " fader-cyan" : "");
    if (typeof updateFaderTrackFill === "function") updateFaderTrackFill(inp);

    const out = document.createElement("output");
    out.className = "text-[11px] font-mono text-right font-semibold";
    out.textContent = inp.value;

    faderRefs.push({ ch, inp, out });

    const mapSel = tplMapSel.cloneNode(true);
    mapSel.value = mappedKey;
    mapSel.onchange = (e) => {
      const nextK = e.target.value;
      if (nextK === "__custom__") {
        testRaw.mappedOffs[ch] = "__custom__";
        testRaw.customNames[ch] = testRaw.customNames[ch] || "";
        testRaw.customBo[ch] = testRaw.customBo[ch] ?? shouldCustomChannelBlackout(testRaw.customNames[ch]);
      } else if (nextK) {
        // Pastikan 1 fungsi standar tidak dobel di 2 channel
        Object.keys(testRaw.mappedOffs).forEach((cKey) => {
          if (testRaw.mappedOffs[cKey] === nextK) delete testRaw.mappedOffs[cKey];
        });
        testRaw.mappedOffs[ch] = nextK;
        delete testRaw.customNames[ch];
        delete testRaw.customBo[ch];
        delete testRaw.customBoManual[ch];
      } else {
        delete testRaw.mappedOffs[ch];
        delete testRaw.customNames[ch];
        delete testRaw.customBo[ch];
        delete testRaw.customBoManual[ch];
      }
      renderTestRawUI();
    };

    inp.oninput = (e) => {
      const v = clamp(Math.round(Number(e.target.value)), 0, 255);
      testRaw.values[ch - 1] = v;
      out.textContent = String(v);
      if (ch === shCh && ro) ro.textContent = `Ch ${shCh} (Shutter) = ${v}`;
    };

    row.append(lbl, inp, out, mapSel);

    if (mappedKey === "__custom__") {
      const sub = document.createElement("div");
      sub.className = "col-span-full flex items-center gap-1.5 pt-1 border-t t-line";

      const nameInp = document.createElement("input");
      nameInp.type = "text";
      nameInp.maxLength = 18;
      nameInp.className = "inp inp-sm flex-1 min-w-0 text-[11px]";
      nameInp.value = testRaw.customNames[ch] || "";
      nameInp.placeholder = `Nama Ch ${ch} (mis: UV / Amber / Gobo2)`;

      const boBtn = document.createElement("button");
      boBtn.type = "button";
      const syncBoBtn = () => {
        const isBo = testRaw.customBo[ch] !== false;
        boBtn.textContent = isBo ? "🌑 BO: Mati" : "🔒 BO: Tahan";
        boBtn.className = "btn btn-xs shrink-0" + (isBo ? "" : " btn-cyan");
        boBtn.title = isBo ? "Ikut mati (0) saat Blackout" : "Tahan nilai saat Blackout";
      };
      syncBoBtn();

      nameInp.oninput = (e) => {
        const val = e.target.value.slice(0, 18);
        testRaw.customNames[ch] = val;
        if (!testRaw.customBoManual[ch]) {
          testRaw.customBo[ch] = shouldCustomChannelBlackout(val);
          syncBoBtn();
        }
      };

      boBtn.onclick = () => {
        testRaw.customBo[ch] = !(testRaw.customBo[ch] !== false);
        testRaw.customBoManual[ch] = true;
        syncBoBtn();
      };

      sub.append(nameInp, boBtn);
      row.appendChild(sub);
    }

    frag.appendChild(row);
  }
  host.innerHTML = "";
  host.appendChild(frag);
  host._faderRefs = faderRefs;
}


/* ============================================================================
   14. RIG OPERATIONS, PALETTES, CHASE, AUDIO, 2D PLOT & EXPORT/IMPORT
   ============================================================================ */
function findNextFreeDmxAddr(fp, align = 1, maxCh = state.maxCh) {
  const footprint = clamp(Math.round(Number(fp) || 16), 1, 32);
  const limit = clamp(Math.round(Number(maxCh) || 256), 1, 2048);
  const usedRanges = (state.fx || []).map((f) => {
    const s = Math.max(1, Number(f.addr) || 1);
    const e = s + getFixtureFootprint(f) - 1;
    return [s, e];
  });
  const scanWithAlign = (step) => {
    const st = Math.max(1, Math.round(Number(step) || 1));
    for (let a = 1; a + footprint - 1 <= limit; a += st) {
      const b = a + footprint - 1;
      let conflict = false;
      for (let k = 0; k < usedRanges.length; k++) {
        if (a <= usedRanges[k][1] && b >= usedRanges[k][0]) { conflict = true; break; }
      }
      if (!conflict) return a;
    }
    return 0;
  };
  const hit = scanWithAlign(align);
  if (hit > 0) return hit;
  if (align > 1) {
    const hit1 = scanWithAlign(1);
    if (hit1 > 0) return hit1;
  }
  const maxEnd = usedRanges.reduce((m, r) => Math.max(m, r[1]), 0);
  return clamp(maxEnd + 1, 1, Math.max(1, limit - footprint + 1));
}

function findNextContiguousDmxRange(totalChannels, align = 1, maxCh = state.maxCh) {
  const span = Math.max(1, Math.round(Number(totalChannels) || 1));
  const limit = clamp(Math.round(Number(maxCh) || 256), 1, 2048);
  if (span > limit) return 0;
  const usedRanges = (state.fx || []).map((f) => {
    const s = Math.max(1, Number(f.addr) || 1);
    const e = s + getFixtureFootprint(f) - 1;
    return [s, e];
  });
  const scan = (step) => {
    const st = Math.max(1, Math.round(Number(step) || 1));
    for (let a = 1; a + span - 1 <= limit; a += st) {
      const b = a + span - 1;
      let conflict = false;
      for (let k = 0; k < usedRanges.length; k++) {
        if (a <= usedRanges[k][1] && b >= usedRanges[k][0]) { conflict = true; break; }
      }
      if (!conflict) return a;
    }
    return 0;
  };
  const hit = scan(align);
  if (hit > 0) return hit;
  return align > 1 ? scan(1) : 0;
}

function addMultiCellFixtureArray(opts = null) {
  if (guardLiveLocked("Buat Multi-Cell LED")) return { ok: false, reason: "locked" };
  const o = (opts && typeof opts === "object") ? opts : {};
  const rows = clamp(Math.round(Number(o.rows) || 1), 1, 4);
  const cols = clamp(Math.round(Number(o.cols) || 8), 1, 16);
  const cellCount = rows * cols;
  if (cellCount < 2 || cellCount > 16) {
    showToast("Ukuran Multi-Cell harus antara 2 sampai 16 sel (mis. 1×4, 1×8, 1×16, 2×4, 3×4, 4×4).", "warn");
    return { ok: false, reason: "invalid_size" };
  }

  let prof = o.profileId ? getProfileById(o.profileId, o.type || "par") : null;
  if (!prof || (prof.type !== "par" && prof.type !== "strobe") || prof.isRawDirect) {
    prof = getProfileById("builtin_pixel_rgb3", "par") || getProfileById(defaultProfileIdForType("par"), "par");
  }
  const t = (prof && TYPE_META[prof.type]) ? prof.type : "par";
  const fp = clamp(Math.round(Number(prof && prof.footprint) || 3), 1, 32);
  const totalCh = cellCount * fp;

  // Strict capacity validation BEFORE mutating state (0 corruption on over-limit!)
  if (state.fx.length + cellCount > MAX_FIXTURES) {
    showToast(`Kapasitas lampu penuh (${state.fx.length}/${MAX_FIXTURES} unit). Tidak cukup untuk ${cellCount} sel.`, "warn");
    return { ok: false, reason: "max_fixtures" };
  }
  const startAddr = findNextContiguousDmxRange(totalCh, 1, state.maxCh);
  if (startAddr <= 0 || (startAddr + totalCh - 1) > state.maxCh) {
    showToast(`Slot DMX berurutan tidak cukup (${totalCh} Ch untuk ${rows}×${cols} × ${fp}CH, batas ${state.maxCh} Ch). Naikkan batas DMX di Tab DMX.`, "warn");
    return { ok: false, reason: "max_ch" };
  }

  const placement = ["truss", "floor", "wall"].includes(o.placement) ? o.placement : "truss";
  const defaultName = rows === 1 ? `LED Bar ${rows}×${cols}` : `LED Matrix ${rows}×${cols}`;
  const grpName = (typeof o.groupName === "string" && o.groupName.trim()) ? o.groupName.trim().slice(0, 24) : defaultName;
  const shortPrefix = grpName.slice(0, 7);

  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  pushUndo();
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) {
    resetSceneMasterRuntimeState();
  }
  stopPlayback(false, false);

  const st = state.stage || makeDefaultStage();
  const halfW = Math.max(1.0, st.width * 0.5 - 0.8);
  const spanX = Math.min(st.width - 1.6, Math.max(1.6, cols * 0.48));
  const yTruss = Math.max(0.6, Number((st.trussH - 0.25).toFixed(2)));
  const yFloor = Number((clamp(Number(st.deckH) || 0, 0, 1.5) + 0.3).toFixed(2));
  const zBack = Number((-(st.depth * 0.5 - 0.55)).toFixed(2));
  const zFront = Number(Math.max(0.4, st.depth * 0.5 - 1.1).toFixed(2));
  const rowStepY = rows > 1 ? Math.min(0.65, Math.max(0.35, (st.trussH - 1.8) / Math.max(1, rows))) : 0;
  const rowStepZ = rows > 1 ? Math.min(0.85, Math.max(0.4, (st.depth * 0.35) / Math.max(1, rows - 1))) : 0;

  const addedIndices = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c;
      const u = cols === 1 ? 0.5 : (c / (cols - 1));
      const xVal = clamp(Number(((-spanX * 0.5) + u * spanX).toFixed(2)), -halfW, halfW);
      let yVal = yTruss;
      let zVal = zBack;
      let mnt = "hanging";
      if (placement === "floor") {
        yVal = yFloor;
        zVal = Number(clamp(zFront - r * rowStepZ, -st.depth * 0.5 + 0.4, st.depth * 0.5 - 0.4).toFixed(2));
        mnt = "standing";
      } else if (placement === "wall") {
        const topY = Math.max(1.6, st.trussH - 0.6);
        yVal = Number(clamp(topY - r * rowStepY, 0.5, st.trussH).toFixed(2));
        zVal = zBack;
        mnt = "hanging";
      } else {
        // Truss: horizontal bar or tilted matrix grid
        yVal = Number(clamp(yTruss - r * (rows > 1 ? 0.38 : 0), 0.5, st.trussH).toFixed(2));
        zVal = Number(clamp(zBack + r * (rows > 1 ? 0.42 : 0), -st.depth * 0.5 + 0.4, st.depth * 0.5 - 0.4).toFixed(2));
        mnt = "hanging";
      }

      const cellAddr = startAddr + k * fp;
      const newFx = makeDefaultFixture(state.fx.length, {
        type: t,
        profileId: prof.id,
        label: `${shortPrefix}#${k + 1}`.slice(0, 18),
        x: xVal,
        y: yVal,
        z: zVal,
        mount: mnt,
        addr: cellAddr,
        beamAngle: (prof && prof.defaultAngle) || TYPE_META[t].defaultAngle,
        macro: 0 // Kunci macro:0 agar LED Bar/Strobe tidak masuk auto-program pabrik
      });
      applyLocateToFixture(newFx);
      newFx.macro = 0;
      state.fx.push(newFx);
      const newIdx = state.fx.length - 1;
      addedIndices.push(newIdx);

      state.cues.forEach((q) => { if (Array.isArray(q.state)) q.state.push(makeFixtureState(newFx)); });
      state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((step) => {
        if (Array.isArray(step.state)) step.state.push(makeFixtureState(newFx));
      })));
      if (state.customLooks && typeof state.customLooks === "object") {
        Object.values(state.customLooks).forEach((lk) => {
          if (lk && Array.isArray(lk.state)) lk.state.push(makeFixtureState(newFx));
        });
      }
      cueDraftSteps.forEach((step) => { if (Array.isArray(step.state)) step.state.push(makeFixtureState(newFx)); });
    }
  }

  // Bungkus seluruh sel ke dalam 1 Custom Group baru (siap Pixel Mapper, Live Mixer Rack & Phaser!)
  if (!Array.isArray(state.customGroups)) state.customGroups = [];
  let groupId = "";
  if (state.customGroups.length < 24) {
    groupId = "grp_cell_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    state.customGroups.push({
      id: groupId,
      name: grpName,
      indices: addedIndices.slice()
    });
  } else {
    showToast("Batas 24 Grup tercapai — sel tetap dibuat tanpa grup baru.", "warn");
  }

  sel = new Set(addedIndices);
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("add", addedIndices);
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  ensureProfileBankIntegrity();
  rebuild3D();
  syncSelectionUI();
  syncFadersAndRig();
  renderTestRawUI();
  if (typeof renderDMX === "function") renderDMX(true);
  if (typeof updateHeaderMeta === "function") updateHeaderMeta();
  markDmxDirty();
  sendFailsafeConfigToEsp32();
  persist(true);
  if (typeof syncRigProUI === "function") syncRigProUI();
  if (typeof syncLiveDeckProUI === "function") syncLiveDeckProUI();
  if (typeof syncCueBuilderTargetOptions === "function") syncCueBuilderTargetOptions();

  showToast(`▦ ${grpName} (${cellCount} sel · Ch ${startAddr}–${startAddr + totalCh - 1}) siap untuk Pixel Mapper & Live Mixer!`, "ok");
  return { ok: true, groupId, indices: addedIndices, startAddr, totalCh, rows, cols };
}

function addFixture(cloneFromActive = false, cloneCueFromIdx = -1) {
  if (guardLiveLocked("Tambah Lampu")) return;
  const refCheckIdx = cloneCueFromIdx >= 0 && state.fx[cloneCueFromIdx] ? cloneCueFromIdx : getActiveIdx();
  const refCheckFx = (cloneFromActive || cloneCueFromIdx >= 0) ? state.fx[refCheckIdx] : null;
  const needBlk = refCheckFx ? getFixtureBlockSize(refCheckFx) : 16;
  const cap = getRigCapacitySummary();
  if (state.fx.length >= MAX_FIXTURES || cap.usedCh + needBlk > cap.maxCh) {
    showToast(`Kapasitas blok DMX penuh (${cap.usedCh}/${cap.maxCh} Ch). Naikkan batas channel di Tab DMX (512/1024/2048 Ch) untuk menambah unit.`, "warn");
    return;
  }
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  pushUndo();
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  stopPlayback(false, false);
  const refIdx = cloneCueFromIdx >= 0 && state.fx[cloneCueFromIdx] ? cloneCueFromIdx : getActiveIdx();
  const useClone = cloneFromActive || cloneCueFromIdx >= 0;
  const newFp = (useClone && state.fx[refIdx]) ? getFixtureFootprint(state.fx[refIdx]) : 16;
  const nextAddr = findNextFreeDmxAddr(newFp, 1, state.maxCh);
  let newFx;
  if (useClone && state.fx[refIdx]) {
    newFx = Object.assign({}, state.fx[refIdx], {
      x: clamp(Number((state.fx[refIdx].x + 0.8).toFixed(1)), -state.stage.width / 2, state.stage.width / 2),
      addr: nextAddr,
      rawCh: Array.isArray(state.fx[refIdx].rawCh) ? state.fx[refIdx].rawCh.slice(0, 32) : new Array(16).fill(0)
    });
  } else {
    newFx = makeDefaultFixture(state.fx.length, {
      y: Math.max(0.5, Number((state.stage.trussH - 0.15).toFixed(1))),
      z: Number((-(state.stage.depth / 2 - 0.5)).toFixed(1)),
      addr: nextAddr
    });
    applyLocateToFixture(newFx);
  }
  state.fx.push(newFx);
  state.cues.forEach((q) => {
    const inherited = (useClone && q.state[refIdx])
      ? Object.assign({}, q.state[refIdx], Array.isArray(q.state[refIdx].rawCh) ? { rawCh: q.state[refIdx].rawCh.slice(0, 32) } : {})
      : makeFixtureState(newFx);
    q.state.push(inherited);
  });
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((st) => {
    const inh = (useClone && st.state[refIdx])
      ? Object.assign({}, st.state[refIdx], Array.isArray(st.state[refIdx].rawCh) ? { rawCh: st.state[refIdx].rawCh.slice(0, 32) } : {})
      : makeFixtureState(newFx);
    st.state.push(inh);
  })));
  if (state.customLooks && typeof state.customLooks === "object") {
    Object.values(state.customLooks).forEach((lk) => {
      if (lk && Array.isArray(lk.state)) {
        const inh = (useClone && lk.state[refIdx])
          ? Object.assign({}, lk.state[refIdx], Array.isArray(lk.state[refIdx].rawCh) ? { rawCh: lk.state[refIdx].rawCh.slice(0, 32) } : {})
          : makeFixtureState(newFx);
        lk.state.push(inh);
      }
    });
  }
  cueDraftSteps.forEach((st) => { if (Array.isArray(st.state)) st.state.push(makeFixtureState(newFx)); });
  sel = new Set([state.fx.length - 1]);
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("add", [state.fx.length - 1]);
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  ensureProfileBankIntegrity();
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist();
  if (state.fx.length > 24 && state.stage && state.stage.quality3d !== "low") {
    showToast(`💡 ${state.fx.length} lampu aktif — disarankan pakai Kualitas 3D Hemat atau 3D OFF saat Live agar HP enteng.`, "info");
  }
  showToast(
    cloneCueFromIdx >= 0
      ? `Lampu ${state.fx.length} ditambahkan + Clone semua data Cue dari L${refIdx + 1}!`
      : (cloneFromActive ? `Lampu ${state.fx.length} diduplikat (+ data Cue L${refIdx + 1}).` : `Lampu ${state.fx.length} ditambahkan.`),
    "ok"
  );
}

function deleteActiveFixture() {
  if (guardLiveLocked("Hapus Lampu")) return;
  if (state.fx.length <= 1) { showToast("Minimal harus ada 1 lampu di panggung.", "warn"); return; }
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  pushUndo();
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  if (typeof stopSuperScene === "function") stopSuperScene(false, true);
  stopPlayback(false, false); if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true); else { patTargets = null; parPatActive = false; strobePatActive = false; }
  const idx = getActiveIdx();
  state.fx.splice(idx, 1);
  if (Array.isArray(state.customGroups)) {
    state.customGroups.forEach((g) => {
      g.indices = g.indices.filter((n) => n !== idx).map((n) => (n > idx ? n - 1 : n));
    });
    state.customGroups = state.customGroups.filter((g) => g.indices.length > 0);
  }
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("delete", idx);
  if (typeof clearEditStepPreview === "function") clearEditStepPreview();
  if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
  state.cues.forEach((q) => { if (Array.isArray(q.state)) q.state.splice(idx, 1); });
  cueDraftSteps.forEach((st) => { if (Array.isArray(st.state)) st.state.splice(idx, 1); });
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => {
    btn.steps.forEach((st) => { if (Array.isArray(st.state)) st.state.splice(idx, 1); });
    if (typeof btn.target === "string" && btn.target.startsWith("sel:")) {
      const rem = btn.target.slice(4).split(",").map((x) => Math.round(Number(x)))
        .filter((n) => Number.isInteger(n) && n !== idx && n >= 0)
        .map((n) => (n > idx ? n - 1 : n));
      btn.target = rem.length ? ("sel:" + rem.join(",")) : "all";
    }
  }));
  if (state.customLooks && typeof state.customLooks === "object") {
    Object.keys(state.customLooks).forEach((lk) => {
      if (state.customLooks[lk] && Array.isArray(state.customLooks[lk].state)) {
        state.customLooks[lk].state.splice(idx, 1);
      }
    });
  }
  if (state.palettes) {
    if (Array.isArray(state.palettes.pos)) {
      state.palettes.pos.forEach((p) => { if (p && Array.isArray(p.values)) p.values.splice(idx, 1); });
    }
    if (Array.isArray(state.palettes.col)) {
      state.palettes.col.forEach((p) => { if (p && Array.isArray(p.perFx)) p.perFx.splice(idx, 1); });
    }
  }
  sel = new Set([Math.min(idx, state.fx.length - 1)]);
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("delete", idx);
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  liveOverride.color = null;
  liveBuskBlend = null;
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); syncPatternUI(); if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI(); renderTestRawUI(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist();
  showToast(`Lampu ${idx + 1} dihapus.`);
}

function addMultipleFixtures(type, profileId, qty = 1, layoutMode = "truss") {
  if (guardLiveLocked("Tambah Lampu")) return false;
  const t = TYPE_META[type] ? type : "beam";
  const prof = getProfileById(profileId, t) || getProfileById(defaultProfileIdForType(t), t);
  const blk = getBlockSizeForFootprint(prof ? prof.footprint : 16);
  const cap = getRigCapacitySummary();
  const maxAdd = Math.min(16, MAX_FIXTURES - state.fx.length, Math.floor(cap.remCh / blk));
  const want = clamp(Math.round(Number(qty) || 1), 1, 16);
  if (maxAdd <= 0) {
    showToast(`Kapasitas blok DMX penuh (${cap.usedCh}/${cap.maxCh} Ch untuk profil ${blk}Ch/blok). Naikkan batas DMX di Tab DMX.`, "warn");
    return false;
  }
  const actual = Math.min(want, maxAdd);
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  pushUndo();
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  stopPlayback(false, false);

  const st = state.stage || makeDefaultStage();
  const yPos = layoutMode === "floor"
    ? Number((clamp(Number(st.deckH) || 0, 0, 1.5) + 0.3).toFixed(1))
    : Math.max(0.5, Number((st.trussH - 0.15).toFixed(1)));
  const zPos = layoutMode === "floor"
    ? Number(Math.max(0.5, st.depth / 2 - 1.2).toFixed(1))
    : Number((-(st.depth / 2 - 0.5)).toFixed(1));
  const mnt = layoutMode === "floor" ? "standing" : "hanging";

  const spanX = Math.max(2.0, st.width - 2.0);
  const addedIndices = [];

  for (let k = 0; k < actual; k++) {
    const nextAddr = findNextFreeDmxAddr(prof ? prof.footprint : 16, 16, state.maxCh);
    const u = actual === 1 ? 0.5 : (k / (actual - 1));
    const xVal = actual === 1
      ? clamp(Number((-2.4 + (state.fx.length % 5) * 1.2).toFixed(1)), -st.width / 2, st.width / 2)
      : Number(((-spanX / 2) + u * spanX).toFixed(1));
    const newFx = makeDefaultFixture(state.fx.length, {
      type: t,
      profileId: prof ? prof.id : defaultProfileIdForType(t),
      x: xVal,
      y: yPos,
      z: zPos,
      mount: mnt,
      addr: nextAddr,
      beamAngle: (prof && prof.defaultAngle) || TYPE_META[t].defaultAngle
    });
    applyLocateToFixture(newFx);
    state.fx.push(newFx);
    const newIdx = state.fx.length - 1;
    addedIndices.push(newIdx);

    state.cues.forEach((q) => { if (Array.isArray(q.state)) q.state.push(makeFixtureState(newFx)); });
    state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((step) => {
      if (Array.isArray(step.state)) step.state.push(makeFixtureState(newFx));
    })));
    if (state.customLooks && typeof state.customLooks === "object") {
      Object.values(state.customLooks).forEach((lk) => {
        if (lk && Array.isArray(lk.state)) lk.state.push(makeFixtureState(newFx));
      });
    }
    cueDraftSteps.forEach((step) => { if (Array.isArray(step.state)) step.state.push(makeFixtureState(newFx)); });
  }

  sel = new Set([addedIndices[addedIndices.length - 1]]);
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("add", addedIndices);
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  ensureProfileBankIntegrity();
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); markDmxDirty(); sendFailsafeConfigToEsp32(); persist(true);
  if (typeof syncRigProUI === "function") syncRigProUI();

  const truncNote = actual < want ? ` (dibatasi sisa kapasitas ${cap.maxCh} Ch)` : "";
  showToast(`✓ +${actual} unit ${getProfileShortName(prof)} ditambahkan${truncNote}!`, "ok");
  if (state.fx.length > 24 && state.stage && state.stage.quality3d !== "low") {
    showToast(`💡 Total ${state.fx.length} lampu — sarankan Kualitas 3D Hemat / 3D OFF saat manggung.`, "info");
  }
  return true;
}

function swapFixtures(idxA, idxB, mode = "addr") {
  if (guardLiveLocked("Tukar Unit Lampu")) return false;
  if (!state.fx[idxA] || !state.fx[idxB] || idxA === idxB) {
    showToast("Pilih 2 unit lampu yang berbeda.", "warn");
    return false;
  }
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  pushUndo();
  const a = state.fx[idxA], b = state.fx[idxB];
  const sw = (k) => { const tmp = a[k]; a[k] = b[k]; b[k] = tmp; };
  if (mode === "addr" || mode === "both") {
    sw("addr");
  }
  if (mode === "pos" || mode === "both") {
    ["x", "y", "z", "mount", "baseYaw", "headYaw", "invertPan", "invertTilt", "panRange", "tiltRange", "panTrim", "tiltTrim"].forEach(sw);
    if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("swap", { idxA, idxB });
    if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("swap", { a: idxA, b: idxB });
    if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  }
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); renderDMX(true); sendFailsafeConfigToEsp32(); persist(true);
  const mTxt = mode === "addr" ? "Alamat DMX" : (mode === "pos" ? "Posisi 3D & Kalibrasi" : "Alamat DMX + Posisi 3D");
  showToast(`⇄ L${idxA + 1} dan L${idxB + 1} bertukar ${mTxt} (Cue tetap utuh)!`, "ok");
  return true;
}

function sortFixturesLeftToRight() {
  if (guardLiveLocked("Urutkan Lampu")) return;
  if (state.fx.length < 2) { showToast("Minimal 2 lampu untuk diurutkan.", "info"); return; }
  const order = state.fx.map((f, i) => ({ i, x: f.x, z: f.z })).sort((a, b) => (a.x - b.x) || (a.z - b.z) || (a.i - b.i)).map((o) => o.i);
  const alreadySorted = order.every((oldIdx, newIdx) => oldIdx === newIdx);
  if (alreadySorted) { showToast("Urutan L1–Ln sudah rapi dari kiri ke kanan.", "info"); return; }

  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  pushUndo();
  stopPlayback(false, false);
  liveBuskBlend = null;
  smoothTrans = null;
  const oldToNew = new Array(order.length);
  order.forEach((oldIdx, newIdx) => { oldToNew[oldIdx] = newIdx; });
  const remapArr = (arr) => Array.isArray(arr) ? order.map((oldIdx) => arr[oldIdx]).filter((v) => v !== undefined) : arr;

  state.fx = remapArr(state.fx);
  state.cues.forEach((q) => { if (Array.isArray(q.state)) q.state = remapArr(q.state); });
  cueDraftSteps.forEach((st) => { if (Array.isArray(st.state)) st.state = remapArr(st.state); });
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => {
    btn.steps.forEach((st) => { if (Array.isArray(st.state)) st.state = remapArr(st.state); });
    if (typeof btn.target === "string" && btn.target.startsWith("sel:")) {
      const rem = btn.target.slice(4).split(",").map((x) => Math.round(Number(x)))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < oldToNew.length)
        .map((n) => oldToNew[n]);
      btn.target = rem.length ? ("sel:" + rem.join(",")) : "all";
    }
  }));
  if (state.palettes) {
    if (Array.isArray(state.palettes.pos)) state.palettes.pos.forEach((p) => { if (Array.isArray(p.values)) p.values = remapArr(p.values); });
    if (Array.isArray(state.palettes.col)) state.palettes.col.forEach((p) => { if (Array.isArray(p.perFx)) p.perFx = remapArr(p.perFx); });
  }
  if (Array.isArray(state.customGroups)) {
    state.customGroups.forEach((g) => {
      g.indices = g.indices.filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]);
    });
  }
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("remap", oldToNew);
  if (state.customLooks && typeof state.customLooks === "object") {
    Object.keys(state.customLooks).forEach((lk) => {
      if (state.customLooks[lk] && Array.isArray(state.customLooks[lk].state)) {
        state.customLooks[lk].state = remapArr(state.customLooks[lk].state);
      }
    });
  }
  if (liveOverride && liveOverride.color && liveOverride.color.cols && typeof liveOverride.color.cols === "object") {
    const nextCols = {};
    Object.keys(liveOverride.color.cols).forEach((k) => {
      const oldI = Number(k);
      if (Number.isInteger(oldI) && oldI >= 0 && oldI < oldToNew.length) {
        nextCols[oldToNew[oldI]] = liveOverride.color.cols[k];
      }
    });
    liveOverride.color.cols = nextCols;
  }
  sel = new Set(Array.from(sel).filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]));
  if (!sel.size) sel = new Set([0]);
  if (patTargets) patTargets = patTargets.filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]);
  if (parPatTargets) parPatTargets = parPatTargets.filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]);
  if (strobePatTargets) strobePatTargets = strobePatTargets.filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]);
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("sort", oldToNew);
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();

  if (typeof markDmxDirty === "function") markDmxDirty();
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); renderDMX(true); sendFailsafeConfigToEsp32(); persist(true);
  showToast("⇅ Urutan L1–Ln dirapikan Kiri → Kanan (Cue, Grup & Palette ikut disinkronkan)!", "ok");
}

function autoArrangeFixtures(mode, opts = null) {
  if (guardLiveLocked("Auto-Susun Rig")) return false;
  if (!["truss", "line", "arc", "circle", "grid", "floor", "mirrorx"].includes(mode)) return false;
  const o = (opts && typeof opts === "object") ? opts : {};
  const act = state.fx[getActiveIdx()];
  if (!act) return false;

  // Tentukan target lampu: explicit opts.indices -> opts.groupId -> dropdown #rigArrangeScope -> multi-sel -> tipe sama
  let idxs = [];
  let scopeLabel = "";
  if (Array.isArray(o.indices) && o.indices.length) {
    idxs = Array.from(new Set(o.indices.filter((i) => Number.isInteger(i) && i >= 0 && i < state.fx.length))).sort((a, b) => a - b);
    scopeLabel = `${idxs.length} unit`;
  } else if (typeof o.groupId === "string" && o.groupId) {
    const grp = (state.customGroups || []).find((g) => g && g.id === o.groupId);
    if (grp && Array.isArray(grp.indices)) {
      idxs = grp.indices.filter((i) => i >= 0 && i < state.fx.length);
      scopeLabel = `Grup "${grp.name}"`;
    }
  } else {
    const scopeSel = $("#rigArrangeScope");
    const scVal = scopeSel ? scopeSel.value : "auto";
    if (scVal === "sel" || (scVal === "auto" && sel && sel.size >= 2)) {
      idxs = Array.from(sel).filter((i) => i >= 0 && i < state.fx.length).sort((a, b) => a - b);
      scopeLabel = `${idxs.length} unit terpilih`;
    } else if (scVal && scVal.startsWith("grp:")) {
      const gid = scVal.slice(4);
      const grp = (state.customGroups || []).find((g) => g && g.id === gid);
      if (grp && Array.isArray(grp.indices)) {
        idxs = grp.indices.filter((i) => i >= 0 && i < state.fx.length);
        scopeLabel = `Grup "${grp.name}"`;
      }
    }
  }
  if (!idxs.length) {
    idxs = state.fx.map((f, i) => ({ f, i })).filter(({ f }) => f.type === act.type).map((item) => item.i);
    scopeLabel = `${idxs.length} ${TYPE_META[act.type].label}`;
  }
  if (!idxs.length) return false;
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  if (typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) {
    if (typeof cancelSceneMaster === "function") cancelSceneMaster(true);
    else if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState();
  }
  pushUndo();

  const st = state.stage || makeDefaultStage();
  const halfW = Math.max(1.0, st.width * 0.5 - 0.5);
  const halfD = Math.max(1.0, st.depth * 0.5 - 0.5);
  const spanX = Math.max(2.0, st.width - 2.0);
  const yTruss = Math.max(0.5, Number((st.trussH - 0.15).toFixed(2)));
  const yFloor = Number((clamp(Number(st.deckH) || 0, 0, 1.5) + 0.3).toFixed(2));
  const zBack = Number((-(st.depth / 2 - 0.5)).toFixed(2));
  const zFront = Number(Math.max(0.4, st.depth / 2 - 0.8).toFixed(2));

  if (mode === "truss" || mode === "line") {
    const keepCurrentYZ = (mode === "line");
    const refY = keepCurrentYZ ? Number((idxs.reduce((s, fi) => s + state.fx[fi].y, 0) / idxs.length).toFixed(2)) : yTruss;
    const refZ = keepCurrentYZ ? Number((idxs.reduce((s, fi) => s + state.fx[fi].z, 0) / idxs.length).toFixed(2)) : zBack;
    idxs.forEach((fi, k) => {
      const u = idxs.length === 1 ? 0.5 : (k / (idxs.length - 1));
      state.fx[fi].x = Number(clamp((-spanX / 2) + u * spanX, -halfW, halfW).toFixed(2));
      state.fx[fi].y = clamp(refY, 0.2, st.trussH);
      state.fx[fi].z = clamp(refZ, -halfD, halfD);
      if (mode === "truss") state.fx[fi].mount = "hanging";
    });
  } else if (mode === "arc") {
    const arcDepth = Math.min(2.2, st.depth * 0.32);
    idxs.forEach((fi, k) => {
      const u = idxs.length === 1 ? 0.5 : (k / (idxs.length - 1));
      state.fx[fi].x = Number(clamp((-spanX / 2) + u * spanX, -halfW, halfW).toFixed(2));
      state.fx[fi].y = Number(clamp(yTruss + Math.sin(u * Math.PI) * 0.45, 0.4, st.trussH + 0.5).toFixed(2));
      state.fx[fi].z = Number(clamp(zBack + (1 - Math.sin(u * Math.PI)) * arcDepth, -halfD, halfD).toFixed(2));
      state.fx[fi].mount = "hanging";
    });
  } else if (mode === "circle") {
    const radX = Math.min(halfW - 0.3, Math.max(1.4, st.width * 0.32));
    const radZ = Math.min(halfD - 0.3, Math.max(1.2, st.depth * 0.32));
    const n = idxs.length;
    idxs.forEach((fi, k) => {
      const ang = -Math.PI * 0.5 + (k / Math.max(1, n)) * Math.PI * 2;
      state.fx[fi].x = Number(clamp(Math.cos(ang) * radX, -halfW, halfW).toFixed(2));
      state.fx[fi].y = yTruss;
      state.fx[fi].z = Number(clamp(Math.sin(ang) * radZ, -halfD, halfD).toFixed(2));
      state.fx[fi].mount = "hanging";
    });
  } else if (mode === "grid") {
    const n = idxs.length;
    let cols = Number.isInteger(o.cols) && o.cols > 0 ? o.cols : Math.ceil(Math.sqrt(n));
    let rows = Number.isInteger(o.rows) && o.rows > 0 ? o.rows : Math.ceil(n / cols);
    if (!o.cols && !o.rows) {
      if (n === 8) { rows = 2; cols = 4; }
      else if (n === 12) { rows = 3; cols = 4; }
      else if (n === 16) { rows = 4; cols = 4; }
      else if (n === 6) { rows = 2; cols = 3; }
    }
    const gridSpanX = Math.min(spanX, Math.max(1.8, (cols - 1) * 0.95));
    const gridSpanZ = Math.min(st.depth * 0.65, Math.max(1.2, (rows - 1) * 0.95));
    const startZ = Math.max(-halfD + 0.2, -gridSpanZ * 0.5);
    idxs.forEach((fi, k) => {
      const r = Math.floor(k / cols);
      const c = k % cols;
      const u = cols <= 1 ? 0.5 : (c / (cols - 1));
      const v = rows <= 1 ? 0.5 : (r / (rows - 1));
      state.fx[fi].x = Number(clamp((-gridSpanX * 0.5) + u * gridSpanX, -halfW, halfW).toFixed(2));
      state.fx[fi].y = yTruss;
      state.fx[fi].z = Number(clamp(startZ + v * gridSpanZ, -halfD, halfD).toFixed(2));
      state.fx[fi].mount = "hanging";
    });
  } else if (mode === "floor") {
    idxs.forEach((fi, k) => {
      const u = idxs.length === 1 ? 0.5 : (k / (idxs.length - 1));
      state.fx[fi].x = Number(clamp((-spanX / 2) + u * spanX, -halfW, halfW).toFixed(2));
      state.fx[fi].y = yFloor;
      state.fx[fi].z = zFront;
      state.fx[fi].mount = "standing";
    });
  } else if (mode === "mirrorx") {
    const sorted = idxs.slice().sort((a, b) => state.fx[a].x - state.fx[b].x);
    const n = sorted.length;
    for (let k = 0; k < Math.floor(n / 2); k++) {
      const leftF = state.fx[sorted[k]];
      const rightF = state.fx[sorted[n - 1 - k]];
      const avgAbsX = Number(((Math.abs(leftF.x) + Math.abs(rightF.x)) * 0.5).toFixed(2));
      const avgY = Number(((leftF.y + rightF.y) * 0.5).toFixed(2));
      const avgZ = Number(((leftF.z + rightF.z) * 0.5).toFixed(2));
      leftF.x = -avgAbsX; rightF.x = avgAbsX;
      leftF.y = avgY; rightF.y = avgY;
      leftF.z = avgZ; rightF.z = avgZ;
    }
    if (n % 2 === 1) state.fx[sorted[Math.floor(n / 2)]].x = 0;
  }

  // Sinkronkan layout2d (bersihkan manualPos lama untuk unit yang ditata ulang), Pixel Map UV LUT, Group Master & Fixture Limits
  if (state.layout2d && state.layout2d.manualPos && typeof state.layout2d.manualPos === "object") {
    idxs.forEach((fi) => { delete state.layout2d.manualPos[String(fi)]; });
  }
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof markGroupMasterLutDirty === "function") markGroupMasterLutDirty();
  if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();

  rebuild3D();
  syncFadersAndRig();
  persist(true);
  const lbls = {
    truss: "Baris Truss",
    line: "Garis Lurus (Line)",
    arc: "Lengkung Busur (Arc)",
    circle: "Lingkaran (Circle)",
    grid: "Matrix Grid",
    floor: "Lantai Depan (Berdiri)",
    mirrorx: "Cermin Simetris X"
  };
  showToast(`📐 ${scopeLabel} disusun rapi: ${lbls[mode] || mode}.`, "ok");
  return true;
}

function applyBatchRigEdit(scope, opts) {
  if (guardLiveLocked("Batch Edit Rig")) return false;
  const srcIdx = getActiveIdx();
  const src = state.fx[srcIdx];
  if (!src) return false;
  const targets = [];
  state.fx.forEach((f, i) => {
    if (i === srcIdx) return;
    if (scope === "same_type" && f.type === src.type) targets.push(i);
    else if (scope === "beam" && f.type === "beam") targets.push(i);
    else if (scope === "par" && f.type === "par") targets.push(i);
    else if (scope === "strobe" && f.type === "strobe") targets.push(i);
    else if (scope === "selected" && sel.has(i)) targets.push(i);
    else if (scope === "all") targets.push(i);
  });
  if (!targets.length) { showToast("Tidak ada lampu target lain di cakupan tersebut.", "warn"); return false; }

  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  if (typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) {
    if (typeof cancelSceneMaster === "function") cancelSceneMaster(true);
    else if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState();
  }
  pushUndo();
  let changed = 0;
  targets.forEach((ti) => {
    const dst = state.fx[ti];
    if (opts.prof && dst.type === src.type) {
      const oldP = getFixtureProfile(dst);
      const newP = getFixtureProfile(src);
      dst.profileId = src.profileId;
      if (!(newP && newP.offs && newP.offs.dim > 0)) dst.dim = 255;
      if (oldP && newP && oldP.type === "beam" && newP.type === "beam") {
        autoConvertFixtureCuesAndPalettes(ti, oldP, newP);
      }
    }
    if (opts.yz) { dst.y = src.y; dst.z = src.z; }
    if (opts.angle) { dst.beamAngle = src.beamAngle; }
    if (opts.cal) {
      dst.mount = src.mount;
      dst.baseYaw = src.baseYaw;
      if (dst.type === "beam" && src.type === "beam") {
        dst.headYaw = src.headYaw || 0;
        dst.invertPan = src.invertPan;
        dst.invertTilt = src.invertTilt;
        dst.panRange = src.panRange;
        dst.tiltRange = src.tiltRange;
        dst.panTrim = src.panTrim;
        dst.tiltTrim = src.tiltTrim;
      }
    }
    changed++;
  });

  ensureProfileBankIntegrity();
  if (opts.prof && typeof renderColorSwatches === "function") renderColorSwatches();
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); renderDMX(true); sendFailsafeConfigToEsp32(); persist(true);
  showToast(`📋 Setelan L${srcIdx + 1} berhasil disamakan ke ${changed} lampu!`, "ok");
  return true;
}

// ============================================================================
// TEMPLATE RIG PRIBADI (v8.0.0 · Folder Khusus Documents/Zaskia3D/Rig/)
// Terpisah 100% dari Proyek/ dan Preset/ · Merge Profil Non-Destruktif!
// ============================================================================
function buildRigTemplatePayload(name) {
  const usedProfIds = new Set(state.fx.map((f) => f.profileId).filter(Boolean));
  const embeddedCustomProfiles = (state.profileBank || []).filter((p) => !p.builtin && usedProfIds.has(p.id));
  return {
    app: "zaskia3d_rig_template",
    version: "16.0.0",
    id: "rtpl_" + Date.now(),
    name: String(name || "Rig Pribadi").trim().slice(0, 32) || "Rig Pribadi",
    savedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    maxCh: state.maxCh,
    ptLimit: Object.assign({}, state.ptLimit),
    fx: JSON.parse(JSON.stringify(state.fx)),
    embeddedProfiles: JSON.parse(JSON.stringify(embeddedCustomProfiles))
  };
}

function saveRigTemplateLocal() {
  if (guardLiveLocked("Simpan Template Rig")) return;
  const defName = `Rig ${state.fx.length} Unit`;
  const nm = prompt("Nama Template Rig Pribadi (mis: Paket 2B+4P+4S):", defName);
  if (!nm || !nm.trim()) return;
  pushUndo();
  if (!Array.isArray(state.rigTemplates)) state.rigTemplates = [];
  const tpl = buildRigTemplatePayload(nm.trim());
  state.rigTemplates.unshift({
    id: tpl.id,
    name: tpl.name,
    savedAt: tpl.savedAt,
    maxCh: tpl.maxCh,
    ptLimit: tpl.ptLimit,
    fx: tpl.fx
  });
  if (state.rigTemplates.length > 24) state.rigTemplates = state.rigTemplates.slice(0, 24);
  persist(true);
  if (typeof renderRigTemplatesUI === "function") renderRigTemplatesUI();
  showToast(`💾 Template Rig "${tpl.name}" disimpan!`, "ok");
}

function applyRigTemplateObject(tpl, sourceLabel = "") {
  if (guardLiveLocked("Muat Template Rig")) return { ok: false, msg: "Terkunci oleh Live Lock." };
  if (!tpl || !Array.isArray(tpl.fx) || !tpl.fx.length) return { ok: false, msg: "Data template rig kosong atau tidak valid." };

  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  pushUndo();
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  if (typeof stopSuperScene === "function") stopSuperScene(false, true);
  stopPlayback(false, false);
  if (typeof rigCalTest !== "undefined") rigCalTest.active = false;
  if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true);

  // Jika file membawa profil custom, gabungkan secara NON-DESTRUKTIF (tidak pernah menimpa preset tipe lain!)
  let mergedProfCnt = 0;
  const idRemap = {};
  if (Array.isArray(tpl.embeddedProfiles) && tpl.embeddedProfiles.length) {
    tpl.embeddedProfiles.forEach((rawP) => {
      if (rawP && TYPE_META[rawP.type] && rawP.offs && typeof mergeProfileIntoBankNonDestructive === "function") {
        const res = mergeProfileIntoBankNonDestructive(rawP);
        if (rawP.id && res && res.profile && res.profile.id) idRemap[rawP.id] = res.profile.id;
        mergedProfCnt++;
      }
    });
  }

  const targetMaxCh = [256, 512, 1024, 2048].includes(Number(tpl.maxCh)) ? Number(tpl.maxCh) : state.maxCh;
  if (targetMaxCh > state.maxCh) state.maxCh = targetMaxCh;

  const newFx = tpl.fx.slice(0, MAX_FIXTURES).map((fItem, i) => {
    const mappedItem = (fItem && fItem.profileId && idRemap[fItem.profileId])
      ? Object.assign({}, fItem, { profileId: idRemap[fItem.profileId] })
      : fItem;
    return sanitizeFixture(mappedItem, i, state.maxCh, state.stage);
  });
  state.fx = newFx;
  if (Array.isArray(state.customGroups)) {
    state.customGroups.forEach((g) => {
      if (Array.isArray(g.indices)) g.indices = g.indices.filter((n) => Number.isInteger(n) && n >= 0 && n < newFx.length);
    });
    state.customGroups = state.customGroups.filter((g) => Array.isArray(g.indices) && g.indices.length > 0);
  }
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (tpl.ptLimit && typeof tpl.ptLimit === "object") {
    state.ptLimit = typeof sanitizePtLimitObj === "function"
      ? sanitizePtLimitObj(tpl.ptLimit, state.customGroups, state.fx.length)
      : {
        enabled: !!tpl.ptLimit.enabled,
        panMin: Math.round(safeNum(tpl.ptLimit.panMin, 0, 245, 20)),
        panMax: Math.round(safeNum(tpl.ptLimit.panMax, 10, 255, 235)),
        tiltMin: Math.round(safeNum(tpl.ptLimit.tiltMin, 0, 245, 25)),
        tiltMax: Math.round(safeNum(tpl.ptLimit.tiltMax, 10, 255, 220))
      };
  }
  if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
  else if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
  // Selaraskan panjang array state di Cue / CueBank secara aman agar tidak out-of-bounds
  const resizeArr = (arr) => {
    if (!Array.isArray(arr)) return;
    while (arr.length < newFx.length) arr.push(makeFixtureState(newFx[arr.length]));
    if (arr.length > newFx.length) arr.length = newFx.length;
  };
  state.cues.forEach((q) => resizeArr(q.state));
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => {
    btn.steps.forEach((step) => resizeArr(step.state));
    if (typeof btn.target === "string" && btn.target.startsWith("sel:")) {
      const rem = btn.target.slice(4).split(",").map((x) => Math.round(Number(x)))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < newFx.length);
      btn.target = rem.length ? ("sel:" + rem.join(",")) : "all";
    }
  }));
  cueDraftSteps.forEach((step) => resizeArr(step.state));
  if (state.customLooks && typeof state.customLooks === "object") {
    Object.keys(state.customLooks).forEach((lk) => {
      if (state.customLooks[lk] && Array.isArray(state.customLooks[lk].state)) {
        resizeArr(state.customLooks[lk].state);
      }
    });
  }
  if (state.palettes) {
    if (Array.isArray(state.palettes.pos)) {
      state.palettes.pos.forEach((p) => {
        if (p && Array.isArray(p.values)) {
          while (p.values.length < newFx.length) {
            const fxU = newFx[p.values.length];
            p.values.push({ pan: Number(fxU.pan.toFixed(2)), tilt: Number(fxU.tilt.toFixed(2)) });
          }
          if (p.values.length > newFx.length) p.values.length = newFx.length;
        }
      });
    }
    if (Array.isArray(state.palettes.col)) {
      state.palettes.col.forEach((p) => {
        if (p && Array.isArray(p.perFx)) {
          while (p.perFx.length < newFx.length) {
            const fxU = newFx[p.perFx.length];
            p.perFx.push({ col: fxU.col, rgbw: [Math.round(fxU.r), Math.round(fxU.g), Math.round(fxU.b), Math.round(fxU.w || 0)] });
          }
          if (p.perFx.length > newFx.length) p.perFx.length = newFx.length;
        }
      });
    }
  }

  sel = new Set([0]);
  if (typeof reconcileLayout2dAfterRigChange === "function") reconcileLayout2dAfterRigChange("reset");
  if (typeof reconcilePhaserTargetsAfterRigChange === "function") reconcilePhaserTargetsAfterRigChange();
  if (typeof reconcilePixelMapTargetsAfterRigChange === "function") reconcilePixelMapTargetsAfterRigChange();
  liveOverride.color = null;
  liveBuskBlend = null;
  ensureProfileBankIntegrity();
  renderedFaderMode = "";
  if (typeof clearEditStepPreview === "function") clearEditStepPreview();
  if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal();
  if (typeof markDmxDirty === "function") markDmxDirty();
  rebuild3D(); renderColorSwatches(); renderPalettes(); renderCueList();
  syncMasterBarUI(); syncSelectionUI(); syncFadersAndRig(); if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI(); renderProfileEditor(); renderTestRawUI(); renderDMX(true); sendFailsafeConfigToEsp32(); persist(true);
  if (typeof syncRigProUI === "function") syncRigProUI();
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);

  const pNote = mergedProfCnt > 0 ? ` (+${mergedProfCnt} profil digabung aman)` : "";
  const msg = `✓ Rig "${tpl.name || sourceLabel}" (${newFx.length} unit) dimuat${pNote}! (Bisa di-Undo)`;
  return { ok: true, msg };
}

function loadRigTemplateById(id) {
  const tpl = (state.rigTemplates || []).find((t) => t.id === id);
  if (!tpl) return;
  const res = applyRigTemplateObject(tpl, tpl.name);
  showToast(res.msg, res.ok ? "ok" : "warn");
}

function deleteRigTemplateById(id) {
  if (guardLiveLocked("Hapus Template Rig")) return;
  const idx = (state.rigTemplates || []).findIndex((t) => t.id === id);
  if (idx < 0) return;
  const nm = state.rigTemplates[idx].name;
  pushUndo();
  state.rigTemplates.splice(idx, 1);
  persist(true);
  if (typeof renderRigTemplatesUI === "function") renderRigTemplatesUI();
  showToast(`Template Rig "${nm}" dihapus.`);
}

function exportRigTemplateToFolder() {
  const nm = prompt("Nama file Template Rig untuk Documents/Zaskia3D/Rig/:", `Rig_${state.fx.length}Unit`);
  if (!nm || !nm.trim()) return;
  const tpl = buildRigTemplatePayload(nm.trim());
  const fname = "zaskia3d-rig_" + (nm.trim().replace(/[^a-zA-Z0-9_-]/g, "_") || "rig") + ".json";
  saveToZaskiaFolder("Rig", fname, JSON.stringify(tpl, null, 2), "application/json");
}

function importRigTemplateText(text, filename = "Rig") {
  try {
    const obj = JSON.parse(String(text || ""));
    if (!obj || !Array.isArray(obj.fx) || !obj.fx.length) {
      return { ok: false, msg: "File JSON tidak berisi susunan lampu (fx) yang valid." };
    }
    const cleanName = (obj.name || filename.replace(/\.[^.]+$/, "")).slice(0, 32);
    const res = applyRigTemplateObject(Object.assign({}, obj, { name: cleanName }), cleanName);
    if (res.ok) {
      if (!Array.isArray(state.rigTemplates)) state.rigTemplates = [];
      if (!state.rigTemplates.some((t) => t.name.toLowerCase() === cleanName.toLowerCase())) {
        state.rigTemplates.unshift({
          id: "rtpl_" + Date.now(),
          name: cleanName,
          savedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
          maxCh: state.maxCh,
          ptLimit: Object.assign({}, state.ptLimit),
          fx: JSON.parse(JSON.stringify(state.fx))
        });
        persist(true);
        if (typeof renderRigTemplatesUI === "function") renderRigTemplatesUI();
      }
    }
    return res;
  } catch (err) {
    return { ok: false, msg: "Gagal membaca Template Rig: " + (err.message || err) };
  }
}

function applyStagePreset(presetKey) {
  if (guardLiveLocked("Ganti Preset Rig")) return;
  if (typeof faderBlind !== "undefined" && faderBlind && typeof revertFaderBlind === "function") revertFaderBlind(true);
  const backup = JSON.parse(JSON.stringify({ fx: state.fx, cues: state.cues, cueBanks: state.cueBanks, customGroups: state.customGroups, customLooks: state.customLooks }));
  pushUndo();
  if (typeof resetSceneMasterRuntimeState === "function" && typeof isSceneMasterArmed === "function" && isSceneMasterArmed()) resetSceneMasterRuntimeState();
  if (typeof stopSuperScene === "function") stopSuperScene(false, true);
  stopPlayback(false, false); if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true); else { patTargets = null; parPatActive = false; strobePatActive = false; }
  const yTruss = Number((state.stage.trussH - 0.15).toFixed(1));
  const zBack = Number((-(state.stage.depth / 2 - 0.5)).toFixed(1));
  const zFront = Number(Math.max(0.5, state.stage.depth / 2 - 1.5).toFixed(1));
  const spanX = Math.max(2.4, state.stage.width - 2.4);

  let nextFx = [];
  if (presetKey === "classic4") {
    nextFx = [0, 1, 2, 3].map((i) => makeDefaultFixture(i, {
      type: "beam", x: Number(((-spanX / 2) + (i / 3) * spanX).toFixed(1)), y: yTruss, z: zBack, col: [0, 35, 35, 0][i]
    }));
  } else if (presetKey === "fullrig") {
    nextFx = [
      makeDefaultFixture(0, { type: "beam",   x: Number((-spanX * 0.30).toFixed(1)), y: yTruss, z: zBack,  col: 35 }),
      makeDefaultFixture(1, { type: "beam",   x: Number(( spanX * 0.30).toFixed(1)), y: yTruss, z: zBack,  col: 35 }),
      makeDefaultFixture(2, { type: "par",    x: Number((-spanX * 0.48).toFixed(1)), y: yTruss, z: zFront, r: 160, g: 40,  b: 255, w: 0,   dim: 210 }),
      makeDefaultFixture(3, { type: "par",    x: Number((-spanX * 0.16).toFixed(1)), y: yTruss, z: zFront, r: 255, g: 220, b: 150, w: 180, dim: 210 }),
      makeDefaultFixture(4, { type: "par",    x: Number(( spanX * 0.16).toFixed(1)), y: yTruss, z: zFront, r: 255, g: 220, b: 150, w: 180, dim: 210 }),
      makeDefaultFixture(5, { type: "par",    x: Number(( spanX * 0.48).toFixed(1)), y: yTruss, z: zFront, r: 160, g: 40,  b: 255, w: 0,   dim: 210 }),
      makeDefaultFixture(6, { type: "strobe", x: Number((-spanX * 0.46).toFixed(1)), y: yTruss, z: zBack,  r: 255, g: 255, b: 255, dim: 190 }),
      makeDefaultFixture(7, { type: "strobe", x: Number((-spanX * 0.14).toFixed(1)), y: yTruss, z: zBack,  r: 255, g: 255, b: 255, dim: 190 }),
      makeDefaultFixture(8, { type: "strobe", x: Number(( spanX * 0.14).toFixed(1)), y: yTruss, z: zBack,  r: 255, g: 255, b: 255, dim: 190 }),
      makeDefaultFixture(9, { type: "strobe", x: Number(( spanX * 0.46).toFixed(1)), y: yTruss, z: zBack,  r: 255, g: 255, b: 255, dim: 190 })
    ];
  } else if (presetKey === "truss6") {
    nextFx = [0, 1, 2, 3, 4, 5].map((i) => makeDefaultFixture(i, {
      type: "beam", x: Number(((-spanX / 2) + (i / 5) * spanX).toFixed(1)), y: yTruss, z: zBack, col: [15, 25, 45, 35, 75, 65][i]
    }));
  } else if (presetKey === "mix_red_lun") {
    nextFx = [
      makeDefaultFixture(0, { type: "beam", profileId: "builtin_redsun_271",   x: Number((-spanX * 0.50).toFixed(1)), y: yTruss, z: zBack, col: 0  }),
      makeDefaultFixture(1, { type: "beam", profileId: "builtin_lunar_260_v2", x: Number((-spanX * 0.17).toFixed(1)), y: yTruss, z: zBack, col: 35, beamAngle: 3.0 }),
      makeDefaultFixture(2, { type: "beam", profileId: "builtin_lunar_260_v2", x: Number(( spanX * 0.17).toFixed(1)), y: yTruss, z: zBack, col: 35, beamAngle: 3.0 }),
      makeDefaultFixture(3, { type: "beam", profileId: "builtin_redsun_271",   x: Number(( spanX * 0.50).toFixed(1)), y: yTruss, z: zBack, col: 0  })
    ];
  } else if (presetKey === "sym8") {
    for (let i = 0; i < 4; i++) nextFx.push(makeDefaultFixture(i, { type: "beam", x: Number(((-spanX / 2) + (i / 3) * spanX).toFixed(1)), y: yTruss, z: zBack, col: [35, 95, 95, 35][i] }));
    for (let i = 0; i < 4; i++) nextFx.push(makeDefaultFixture(4 + i, { type: "beam", x: Number(((-spanX / 2) + (i / 3) * spanX).toFixed(1)), y: yTruss, z: zFront, col: [25, 85, 85, 25][i] }));
  }

  nextFx.forEach((f) => aimFixtureAtPoint(f, f.x * 0.25, state.aimY, 0));
  let curPatch = 1;
  nextFx.forEach((f) => {
    const fp = getFixtureFootprint(f);
    f.addr = clamp(curPatch, 1, state.maxCh);
    curPatch = f.addr + Math.max(16, Math.ceil(fp / 16) * 16);
  });
  state.fx = nextFx; state.cues = []; state.cueBanks.forEach((bk) => { bk.buttons = []; });
  state.customGroups = [];
  if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
  if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
  else if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
  state.customLooks = {};
  liveOverride.color = null;
  liveBuskBlend = null;
  cueDraftSteps = []; if (typeof renderCueDraftUI === "function") renderCueDraftUI();
  sel = new Set([0]);
  ensureProfileBankIntegrity();
  if (typeof markDmxDirty === "function") markDmxDirty();
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); syncPatternUI(); if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI(); renderCueList(); renderTestRawUI(); renderDMX(true);
  if (typeof renderDmxPatchMap === "function") renderDmxPatchMap();
  if (typeof renderDipSwitchCalculator === "function") renderDipSwitchCalculator();
  if (typeof sendFailsafeConfigToEsp32 === "function") sendFailsafeConfigToEsp32();
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  persist(true);

  showToast(`Preset diterapkan (${nextFx.length} lampu, Blok 16 Ch).`, "ok", () => {
    state.fx = backup.fx; state.cues = backup.cues; state.cueBanks = backup.cueBanks;
    state.customGroups = Array.isArray(backup.customGroups) ? backup.customGroups : [];
    if (typeof reconcileGroupMasters === "function") reconcileGroupMasters();
    if (typeof reconcileFixtureLimitsAfterRigChange === "function") reconcileFixtureLimitsAfterRigChange("sync");
  else if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
    state.customLooks = (backup.customLooks && typeof backup.customLooks === "object") ? backup.customLooks : {};
    liveOverride.color = null; liveBuskBlend = null;
    sel = new Set([0]);
    ensureProfileBankIntegrity();
    rebuild3D(); syncSelectionUI(); syncFadersAndRig(); if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI(); renderCueList(); renderTestRawUI(); markDmxDirty(); renderDMX(true); persist(true);
  });
}

function buildExportText(format) {
  if (format === "json") {
    const useSafeBaseFx = !!(
      typeof faderBlind !== "undefined" && faderBlind &&
      typeof blindBaseFx !== "undefined" && Array.isArray(blindBaseFx) &&
      blindBaseFx.length === state.fx.length
    );
    const useSafeSceneMaster = !useSafeBaseFx && !!(
      typeof sceneMaster !== "undefined" && sceneMaster && sceneMaster.armed &&
      typeof getSceneMasterSafePersistOverlay === "function"
    );
    const payload = Object.assign({ app: "previs3d", brand: "Zaskia3D by Ipnu", v: 7 }, state);
    if (useSafeBaseFx) {
      payload.fx = blindBaseFx;
      if (typeof blindBaseRecipes !== "undefined" && blindBaseRecipes) payload.colorRecipes = blindBaseRecipes;
      if (typeof blindBasePhaser !== "undefined" && blindBasePhaser) payload.phaser = blindBasePhaser;
      if (typeof blindBaseCustomPhasers !== "undefined" && Array.isArray(blindBaseCustomPhasers)) payload.customPhasers = blindBaseCustomPhasers;
      if (typeof blindBasePixelMap !== "undefined" && blindBasePixelMap) payload.pixelMap = blindBasePixelMap;
      if (typeof blindBaseCustomPixelMaps !== "undefined" && Array.isArray(blindBaseCustomPixelMaps)) payload.customPixelMaps = blindBaseCustomPixelMaps;
      if (typeof blindBaseLayoutOrder !== "undefined" && Array.isArray(blindBaseLayoutOrder)) {
        payload.layout2d = Object.assign({}, state.layout2d || makeDefaultLayout2d(), {
          proj: (typeof blindBaseLayoutProj !== "undefined" && (blindBaseLayoutProj === "top" || blindBaseLayoutProj === "front"))
            ? blindBaseLayoutProj
            : ((state.layout2d && state.layout2d.proj) || "front"),
          order: blindBaseLayoutOrder,
          manualPos: (typeof blindBaseLayoutManualPos !== "undefined" && blindBaseLayoutManualPos) ? blindBaseLayoutManualPos : {}
        });
      }
    } else if (useSafeSceneMaster) {
      const smSafe = getSceneMasterSafePersistOverlay();
      if (smSafe) {
        if (Array.isArray(smSafe.fx) && smSafe.fx.length === state.fx.length) payload.fx = smSafe.fx;
        if (smSafe.colorRecipes) payload.colorRecipes = smSafe.colorRecipes;
        if (smSafe.phaser !== undefined) payload.phaser = smSafe.phaser;
        if (Array.isArray(smSafe.customPhasers)) payload.customPhasers = smSafe.customPhasers;
        if (smSafe.pixelMap !== undefined) payload.pixelMap = smSafe.pixelMap;
        if (Array.isArray(smSafe.customPixelMaps)) payload.customPixelMaps = smSafe.customPixelMaps;
        if (smSafe.layout2d) payload.layout2d = smSafe.layout2d;
        if (smSafe.groupMasters) payload.groupMasters = smSafe.groupMasters;
        if (smSafe.pp) payload.pp = smSafe.pp;
        if (smSafe.ppPar) payload.ppPar = smSafe.ppPar;
        if (smSafe.ppStrobe) payload.ppStrobe = smSafe.ppStrobe;
        if (smSafe.chase) payload.chase = smSafe.chase;
        if (smSafe.fxMaster) payload.fxMaster = smSafe.fxMaster;
      }
    }
    if (typeof getSuperSceneSafePersistOverlay === "function") {
      const ssSafe = getSuperSceneSafePersistOverlay();
      if (ssSafe) {
        if (!useSafeSceneMaster) {
          if (ssSafe.groupMasters) payload.groupMasters = ssSafe.groupMasters;
          if (ssSafe.pp) payload.pp = ssSafe.pp;
          if (ssSafe.ppPar) payload.ppPar = ssSafe.ppPar;
          if (ssSafe.ppStrobe) payload.ppStrobe = ssSafe.ppStrobe;
        }
        if (!useSafeBaseFx && !useSafeSceneMaster) {
          if (ssSafe.colorRecipes) payload.colorRecipes = ssSafe.colorRecipes;
          if (ssSafe.phaser !== undefined) payload.phaser = ssSafe.phaser;
          if (ssSafe.pixelMap !== undefined) payload.pixelMap = ssSafe.pixelMap;
        }
      }
    }
    return JSON.stringify(payload, null, 2);
  }
  const bankSteps = [];
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => {
    btn.steps.forEach((st, sIdx) => {
      bankSteps.push({
        name: `[${bk.name}] ${btn.name}${btn.steps.length > 1 ? ` (Step ${sIdx + 1})` : ""}`,
        time: st.time,
        hold: st.hold ?? 0.3,
        st: st.state
      });
    });
  }));
  const sources = [
    { name: "Sekarang (Live)", time: "", hold: "", st: snapAll(false) },
    ...bankSteps
  ];
  if (format === "csv") {
    const lines = ["cue,waktu_dtk,tahan_dtk,lampu,tipe,channel,fungsi,nilai"];
    sources.forEach((src) => {
      const { entries } = analyzeDmxChannels(src.st);
      entries.forEach((r) => {
        lines.push([escapeCsvCell(src.name), escapeCsvCell(src.time), escapeCsvCell(src.hold), r.l, escapeCsvCell(TYPE_META[r.type].label), r.ch, escapeCsvCell(r.fn), r.v].join(","));
      });
    });
    return lines.join("\n");
  }
  const rigSpecs = state.fx.map((f, i) => `- L${i + 1} (${TYPE_META[f.type].label}) Ch ${f.addr} | Pos(${f.x}m, ${f.y}m, ${f.z}m) | ${f.mount === "standing" ? "Berdiri" : "Gantung"} Yaw ${f.baseYaw}°`).join("\n");
  const blocks = sources.map((src) => {
    const { entries } = analyzeDmxChannels(src.st);
    const hdr = src.time !== "" ? `${src.name} (Fade ${src.time}s, Tahan ${src.hold}s)` : src.name;
    const rows = entries.map((r) => `  ch${String(r.ch).padStart(3, " ")}  ${r.fn.padEnd(14, " ")} = ${String(r.v).padStart(3, " ")}  [L${r.l}]`).join("\n");
    return hdr + "\n" + rows;
  }).join("\n\n");
  return `LEMBAR CUE & RIGGING — Zaskia3D by Ipnu\nPanggung: ${state.stage.width}m × ${state.stage.depth}m · Konsol: ${state.maxCh} Ch · ${state.bpm} BPM\n==============================================================\n\n${rigSpecs}\n\n${blocks}\n`;
}

function importProjectJson(rawText) {
  if (guardLiveLocked("Impor Proyek")) return { ok: false, msg: "Terkunci oleh Live Lock." };
  let parsed;
  try { parsed = JSON.parse(rawText); } catch (err) { return { ok: false, msg: "Teks bukan JSON yang valid." }; }
  if (!parsed || parsed.app !== "previs3d") return { ok: false, msg: 'Bukan file proyek Zaskia3D / Previs Lampu 3D.' };
  const clean = sanitizeProjectData(parsed);
  if (!clean) return { ok: false, msg: "Data lampu di dalam JSON kosong atau rusak." };

  if (typeof aiDir !== "undefined" && aiDir.active && typeof stopAiDirector === "function") stopAiDirector(true);
  if (typeof micBeat !== "undefined" && micBeat.active && typeof stopMicBeat === "function") stopMicBeat(true);
  if (typeof autoBusk !== "undefined") { autoBusk.active = false; autoBusk.lastStepMs = 0; }
  if (typeof autoShowPlaying !== "undefined") { autoShowPlaying = false; autoShowActiveSegIdx = -1; }
  if (typeof stopSuperScene === "function") stopSuperScene(false, true);
  if (typeof dmxPark !== "undefined") dmxPark = {};
  if (typeof cancelAllLiveMacros === "function") cancelAllLiveMacros(true);
  if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState();
  if (typeof resetBlindRuntimeState === "function") resetBlindRuntimeState();
  stopPlayback(false, false); smoothTrans = null; cueDraftSteps = []; if (typeof renderCueDraftUI === "function") renderCueDraftUI(); if (typeof clearEditStepPreview === "function") clearEditStepPreview(); if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal(); if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true); else { patTargets = null; parPatActive = false; strobePatActive = false; chaseRunning = false; } undoStack = []; redoStack = [];
  const wasArtNetOn = !!(state && state.artnet && state.artnet.enabled);
  if (wasArtNetOn) {
    stopBackgroundJsFallback();
    const plugin = getNativeArtNetPlugin();
    if (plugin && typeof plugin.stopBackground === "function") {
      try {
        plugin.stopBackground({
          ip: state.artnet.ip || "192.168.4.1",
          port: state.artnet.port || 6454,
          stopPayload: buildStopResmiPayloadBase64()
        });
      } catch (e) {}
    }
    artNetBgRunning = false;
  }
  state = clean; sel = new Set([0]);
  if (typeof cancelLayout2dGesture === "function") cancelLayout2dGesture();
  if (typeof releaseAllHeldMidiActions === "function") releaseAllHeldMidiActions();
  if (typeof setOneClickMappingMode === "function") setOneClickMappingMode(false, true);
  if (typeof rebuildMidiLookupTables === "function") rebuildMidiLookupTables();
  if (typeof markFixtureLimitsLutDirty === "function") markFixtureLimitsLutDirty();
  if (typeof invalidateRecipeCaches === "function") invalidateRecipeCaches();
  if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
  if (typeof invalidatePhaserTargetCaches === "function") invalidatePhaserTargetCaches();
  if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  renderedFaderMode = "";
  rebuildStageEnvironment(); rebuild3D(); renderColorSwatches(); renderPresetLibraryUI(); renderProfileEditor();
  syncMasterBarUI(); syncSelectionUI(); syncFadersAndRig(); syncPatternUI(); syncChaseUI(); if (typeof syncPhaserUI === "function") syncPhaserUI(); if (typeof syncPixelMapUI === "function") syncPixelMapUI();
  liveOverride.look = null; liveOverride.color = null; liveOverride.optics = { gobo: null, prism: null, spin: false, frost: null, strobe: null }; liveBuskBlend = null; lookRecMode = false; faderHighlight = false; if (typeof resetBlindRuntimeState === "function") resetBlindRuntimeState(); else { faderBlind = false; if (typeof blindHoldUniverse !== "undefined") blindHoldUniverse.fill(0); } if (typeof reconcileGroupMasters === 'function') reconcileGroupMasters(); else if (typeof resetGroupSubDims === 'function') resetGroupSubDims(false); if (typeof resetMasterSpeedCross === 'function') resetMasterSpeedCross(false, true); if (typeof playbackAttrFilterBits === 'number') playbackAttrFilterBits = ATTR_BIT_ALL; if (typeof playbackStompBits === 'number') playbackStompBits = 0; if (typeof syncPlaybackExecUI === 'function') syncPlaybackExecUI();
  loadMicConfigIntoRuntime(); syncMicBeatUI(); syncLiveOverrideUI();
  if (typeof syncAllActiveEq16Filters === "function") syncAllActiveEq16Filters(); if (typeof syncEq16ControlsUI === "function") syncEq16ControlsUI(); syncAiDirectorUI(); syncAiGenUI();
  testRaw.active = false; testRaw.mappedSampleSig = "";
  if (typeof rigCalTest !== "undefined") rigCalTest.active = false;
  if (typeof setCustomPickMode === "function") setCustomPickMode(false);
  customEditMode = false;
  if (typeof releaseAllHeldKeyboardPins === "function") releaseAllHeldKeyboardPins();
  if (typeof cancelKbdLearn === "function") cancelKbdLearn();
  if (typeof resetCustomEditSelection === "function") resetCustomEditSelection();
  if (typeof resetCustomPickTarget === "function") resetCustomPickTarget();
  renderPalettes(); renderAutoShowTimeline(); if (typeof syncAutoBuskUI === "function") syncAutoBuskUI(); if (typeof renderTestRawUI === "function") renderTestRawUI(); syncUndoButtons(); renderCueList(); renderCustomBoard(); if (typeof markDmxDirty === "function") markDmxDirty(); renderDMX(true);
  syncArtNetUI();
  if (typeof syncLiveRecipeUI === "function") syncLiveRecipeUI();
  if (typeof syncLayout2dUI === "function") syncLayout2dUI();
  if (typeof syncSceneMasterUI === "function") syncSceneMasterUI();
  if (typeof syncSetListNavBarUI === "function") syncSetListNavBarUI();
  if (typeof syncFaderProUI === "function") syncFaderProUI();
  if (typeof syncEsp32ControlUI === "function") syncEsp32ControlUI();
  if (typeof syncDmxProUI === "function") syncDmxProUI();
  if (typeof syncCueMibUI === "function") syncCueMibUI(true);
  if (typeof syncMidiStatusUI === "function") syncMidiStatusUI();
  if (typeof refreshMidiMapBadges === "function") refreshMidiMapBadges();
  if (typeof syncSuperSceneUI === "function") syncSuperSceneUI(true);
  persist(true);
  const totalBtns = state.cueBanks.reduce((a, b) => a + b.buttons.length, 0);
  return { ok: true, msg: `Berhasil diimpor: ${state.fx.length} lampu, ${totalBtns} tombol cue.` };
}

function applyPosPalette(pal, forceAllBeams = false) {
  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  const wasEmptySel = !sel || sel.size === 0;
  const beams = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === "beam").sort((a, b) => state.fx[a].x - state.fx[b].x);
  // Quick Palette: bila sel.size === 0 (atau tidak ada Beam terpilih), otomatis sasar semua Beam!
  const targets = (pal && pal.preset && forceAllBeams)
    ? getBeamIndicesSorted()
    : (beams.length ? beams : getBeamIndicesSorted());
  if (!targets.length) { showToast("Tidak ada Beam untuk Palette Posisi.", "warn"); return; }

  const useLiveTiming = !isBlind && !(state.matricks && state.matricks.paletteTiming === false);
  const fadeSec = Number((state && state.buskFadeSec) || 0);
  const hasTiming = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);

  if (isBlind && typeof pushBlindUndo === "function") pushBlindUndo();
  else pushUndo();

  const willBlendPal = !!(useLiveTiming && (fadeSec > 0.02 || hasTiming));
  if (willBlendPal && typeof captureBuskFadeFrom === "function") {
    captureBuskFadeFrom(targets, { fadeSec });
  } else if (!isBlind && typeof liveBuskBlend !== "undefined") {
    liveBuskBlend = null;
  }
  if (!isBlind) {
    stopPlayback(false, false);
    if (typeof liveOverride !== "undefined" && liveOverride.look && typeof clearLiveLookOverride === "function") {
      clearLiveLookOverride(false, true, false, willBlendPal);
    }
    if (Array.isArray(patTargets) && patTargets.some((bi) => targets.includes(bi)) && typeof requestFxStop === "function") {
      requestFxStop("beam", true);
    }
    if (typeof aiDir !== "undefined" && aiDir.active && state.aiDirector && state.aiDirector.auth && state.aiDirector.auth.motion) {
      showToast("⚠ Izin Gerak AI Director sedang aktif (menimpa posisi Palette). Matikan izin Gerak AI agar posisi tampil langsung.", "warn");
    }
  }
  const mapTo = new Map();
  if (pal.preset) {
    const n = targets.length;
    const halfW = state.stage.width / 2, halfD = state.stage.depth / 2;
    targets.forEach((idx, rank) => {
      const f = Object.assign({}, state.fx[idx]);
      const norm = n > 1 ? (rank / (n - 1)) * 2 - 1 : 0;
      if (pal.preset === "center") aimFixtureAtPoint(f, 0, state.aimY, 0);
      else if (pal.preset === "fan") aimFixtureAtPoint(f, norm * (halfW * 0.9), state.aimY, halfD * 0.35);
      else if (pal.preset === "cross") aimFixtureAtPoint(f, -norm * (halfW * 0.78), state.aimY, halfD * 0.25);
      else if (pal.preset === "audience") aimFixtureAtPoint(f, f.x * 0.45, Math.max(1.2, state.aimY), halfD + 1.5);
      else if (pal.preset === "sky") aimFixtureAtPoint(f, f.x * 0.7, state.stage.trussH + 3.2, halfD + 3.5);
      mapTo.set(idx, { pan: f.pan, tilt: f.tilt });
    });
  } else if (Array.isArray(pal.values) && pal.values.length) {
    targets.forEach((idx, k) => {
      const saved = pal.values[idx] || pal.values[k % pal.values.length];
      if (saved) mapTo.set(idx, { pan: safeNum(saved.pan, 0, 255, state.fx[idx].pan), tilt: safeNum(saved.tilt, 0, 255, state.fx[idx].tilt) });
    });
  }

  // Terapkan langsung ke state.fx; jika Live Palette Timing aktif, liveBuskBlend yang menginterpolasi halus dengan Fade + Delay/Overlap!
  smoothTrans = null;
  mapTo.forEach((vals, idx) => {
    const f = state.fx[idx];
    if (!f) return;
    Object.assign(f, vals);
  });
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncFadersAndRig();
  if (wasEmptySel && sel) sel.clear();
  if (isBlind) {
    if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
    if (typeof syncBlindBarUI === "function") syncBlindBarUI();
    markDmxDirty();
  } else {
    markDmxDirty();
    persist();
  }
}

function applyColPalette(pal) {
  const isBlind = typeof faderBlind !== "undefined" && faderBlind;
  const wasEmptySel = !sel || sel.size === 0;
  let targets = Array.from(sel).filter((i) => state.fx[i]).sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
  // Quick Palette: bila sel.size === 0, otomatis sasar semua lampu tanpa harus Select All!
  if (!targets.length) {
    targets = state.fx.map((_, i) => i).sort((a, b) => (state.fx[a].x - state.fx[b].x) || (a - b));
  }
  if (!targets.length) return;

  const useLiveTiming = !isBlind && !(state.matricks && state.matricks.paletteTiming === false);
  const fadeSec = Number((state && state.buskFadeSec) || 0);
  const hasTiming = typeof hasActiveMatricksTiming === "function"
    ? hasActiveMatricksTiming()
    : (typeof getActiveDelaySweepSec === "function" && getActiveDelaySweepSec() > 0.02);

  if (isBlind && typeof pushBlindUndo === "function") pushBlindUndo();
  else pushUndo();

  const hadRunningCue = !isBlind && typeof cueSlots !== "undefined" && Array.isArray(cueSlots) && cueSlots.length > 0;
  const willBlendCol = !!(useLiveTiming && (fadeSec > 0.02 || hasTiming));
  if (willBlendCol && typeof captureBuskFadeFrom === "function") {
    captureBuskFadeFrom(targets, { colorOnly: !hadRunningCue, fadeSec });
  } else if (!isBlind && typeof liveBuskBlend !== "undefined") {
    liveBuskBlend = null;
  }
  if (!isBlind) {
    stopPlayback(false, false);
    if (typeof liveOverride !== "undefined" && liveOverride.color) {
      liveOverride.color = null;
      if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
    }
  }
  const mapTo = new Map();
  targets.forEach((idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const perFx = Array.isArray(pal.perFx) ? pal.perFx[idx] : null;
    if (f.type === "beam") {
      let colVal;
      if (perFx) colVal = safeNum(perFx.col, 0, 255, f.col);
      else if (Array.isArray(pal.rgbw)) colVal = rgbToNearestBeamWheelDmx(pal.rgbw[0], pal.rgbw[1], pal.rgbw[2], getFixtureProfile(f));
      else colVal = safeNum(pal.col, 0, 255, f.col);
      mapTo.set(idx, { col: colVal });
    } else {
      const rgbw = (perFx && perFx.rgbw) ? perFx.rgbw : (pal.rgbw || [255, 255, 255, 0]);
      const vals = {
        r: safeNum(rgbw[0], 0, 255, 255),
        g: safeNum(rgbw[1], 0, 255, 255),
        b: safeNum(rgbw[2], 0, 255, 255)
      };
      if (f.type === "par" || f.type === "strobe") vals.w = safeNum(rgbw[3], 0, 255, 0);
      mapTo.set(idx, vals);
    }
  });

  smoothTrans = null;
  mapTo.forEach((vals, idx) => {
    const f = state.fx[idx];
    if (!f) return;
    Object.assign(f, vals);
  });
  if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  syncFadersAndRig();
  if (wasEmptySel && sel) sel.clear();
  if (isBlind) {
    if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
    if (typeof syncBlindBarUI === "function") syncBlindBarUI();
    markDmxDirty();
  } else {
    markDmxDirty();
    persist();
  }
}

function renderPalettes() {
  const posHost = $("#posPaletteList"), colHost = $("#colPaletteList");
  if (!posHost || !colHost) return;
  posHost.innerHTML = '<span class="text-[10px] font-bold t-mute uppercase w-11 shrink-0">Posisi:</span>';
  state.palettes.pos.forEach((pal, idx) => {
    if (!pal.id) pal.id = pal.preset ? ("pos_def_" + pal.preset) : ("pos_" + idx + "_" + Date.now());
    const wrap = document.createElement("span");
    wrap.className = "inline-flex items-center rounded-lg overflow-hidden border t-line";
    const b = document.createElement("button");
    b.className = "btn btn-xs border-0 rounded-none"; b.textContent = pal.name;
    b.dataset.pinKey = "pospal:" + pal.id;
    b.dataset.pinLabel = "Posisi: " + pal.name;
    b.onclick = () => applyPosPalette(pal);
    wrap.appendChild(b);
    if (!pal.preset) {
      const del = document.createElement("button");
      del.className = "btn btn-xs border-0 rounded-none px-1.5 t-mute no-pin"; del.textContent = "×";
      del.onclick = () => { if (guardLiveLocked("Hapus Palette")) return; pushUndo(); state.palettes.pos.splice(idx, 1); renderPalettes(); persist(); };
      wrap.appendChild(del);
    }
    posHost.appendChild(wrap);
  });

  colHost.innerHTML = '<span class="text-[10px] font-bold t-mute uppercase w-11 shrink-0">Warna:</span>';
  state.palettes.col.forEach((pal, idx) => {
    if (!pal.id) pal.id = "col_" + idx + "_" + Date.now();
    const wrap = document.createElement("span");
    wrap.className = "inline-flex items-center rounded-lg overflow-hidden border t-line";
    const b = document.createElement("button");
    b.className = "btn btn-xs border-0 rounded-none";
    b.dataset.pinKey = "colpal:" + pal.id;
    b.dataset.pinLabel = "Warna: " + pal.name;
    const rgb = pal.rgbw || [255, 255, 255];
    const dot = document.createElement("span");
    dot.style.cssText = `width:8px;height:8px;border-radius:999px;background:rgb(${rgb[0]},${rgb[1]},${rgb[2]});border:1px solid rgba(0,0,0,0.3)`;
    const sp = document.createElement("span"); sp.textContent = pal.name;
    b.append(dot, sp); b.onclick = () => applyColPalette(pal);
    wrap.appendChild(b);
    if (idx >= 4) {
      const del = document.createElement("button");
      del.className = "btn btn-xs border-0 rounded-none px-1.5 t-mute no-pin"; del.textContent = "×";
      del.onclick = () => { if (guardLiveLocked("Hapus Palette")) return; pushUndo(); state.palettes.col.splice(idx, 1); renderPalettes(); persist(); };
      wrap.appendChild(del);
    }
    colHost.appendChild(wrap);
  });
}


function renderRigPlot2D() {
  const cv = $("#rigPlotCanvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  ctx.fillStyle = "#0e0b16"; ctx.fillRect(0, 0, W, H);
  const stW = state.stage.width, stD = state.stage.depth;

  ctx.fillStyle = "#191426"; ctx.fillRect(0, 0, W, 62);
  ctx.strokeStyle = "#312844"; ctx.beginPath(); ctx.moveTo(0, 62); ctx.lineTo(W, 62); ctx.stroke();
  ctx.fillStyle = "#f3effa"; ctx.font = "bold 20px Inter, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("DENAH RIG 2D & PATCH PLOT — Zaskia3D by Ipnu", 24, 30);
  ctx.fillStyle = "#9b92ad"; ctx.font = "13px JetBrains Mono, monospace";
  const trCnt = (state.stage.trusses || []).length;
  ctx.fillText(`Panggung: ${stW}m × ${stD}m · Deck ${Number(state.stage.deckH || 0).toFixed(1)}m · Truss ${state.stage.trussH}m (${trCnt} seg) · ${state.fx.length} Lampu · ${state.maxCh} Ch`, 24, 50);

  const padL = 70, padT = 100, padB = 75;
  const mapW = W * 0.67 - padL, mapH = H - padT - padB;
  const scale = Math.min(mapW / (stW + 2.4), mapH / (stD + 2.4));
  const originX = padL + mapW / 2, originY = padT + mapH / 2;
  const toX = (x) => originX + x * scale;
  const toY = (z) => originY + z * scale;
  const halfW = stW / 2, halfD = stD / 2;

  ctx.fillStyle = "#151121";
  ctx.fillRect(toX(-halfW), toY(-halfD), stW * scale, stD * scale);

  ctx.lineWidth = 1; ctx.font = "11px JetBrains Mono, monospace"; ctx.textAlign = "center";
  for (let x = -Math.floor(halfW); x <= Math.floor(halfW); x++) {
    const px = toX(x);
    ctx.strokeStyle = x === 0 ? "#5a4680" : "#261f38";
    ctx.beginPath(); ctx.moveTo(px, toY(-halfD)); ctx.lineTo(px, toY(halfD)); ctx.stroke();
    ctx.fillStyle = "#8d84a3"; ctx.fillText(`${x}m`, px, toY(-halfD) - 10);
  }
  ctx.textAlign = "right";
  for (let z = -Math.floor(halfD); z <= Math.floor(halfD); z++) {
    const py = toY(z);
    ctx.strokeStyle = z === 0 ? "#5a4680" : "#261f38";
    ctx.beginPath(); ctx.moveTo(toX(-halfW), py); ctx.lineTo(toX(halfW), py); ctx.stroke();
    ctx.fillStyle = "#8d84a3"; ctx.fillText(`${z}m`, toX(-halfW) - 10, py + 4);
  }
  ctx.strokeStyle = "#7c6b9e"; ctx.lineWidth = 2;
  ctx.strokeRect(toX(-halfW), toY(-halfD), stW * scale, stD * scale);
  // Catwalk (T)
  if (state.stage.catwalk && typeof getCatwalkDims === "function") {
    const { cwLen, cwW } = getCatwalkDims(state.stage);
    ctx.fillStyle = "#191429";
    ctx.fillRect(toX(-cwW / 2), toY(halfD), cwW * scale, cwLen * scale);
    ctx.strokeStyle = "#7c6b9e"; ctx.lineWidth = 1.5;
    ctx.strokeRect(toX(-cwW / 2), toY(halfD), cwW * scale, cwLen * scale);
  }
  // Venue Enclosure boundary (dashed cyan)
  if (state.stage.enclosure && state.stage.enclosure.enabled && typeof getEnclosureDims === "function") {
    const enc = getEnclosureDims(state.stage);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5;
    ctx.strokeRect(toX(enc.xMin), toY(enc.zMin), enc.roomW * scale, enc.roomD * scale);
    ctx.restore();
  }
  // Modular Trusses (5 shapes top-down projection)
  if (Array.isArray(state.stage.trusses) && typeof samplePointOnTruss === "function") {
    ctx.save();
    ctx.strokeStyle = state.stage.trussColor === "black" ? "#64748b" : "#cbd5e1";
    ctx.lineWidth = 3.5;
    state.stage.trusses.forEach((tr) => {
      if (tr.shape === "tower") {
        const px = toX(tr.x), py = toY(tr.z);
        ctx.fillStyle = "#475569";
        ctx.fillRect(px - 6, py - 6, 12, 12);
        ctx.strokeRect(px - 6, py - 6, 12, 12);
      } else {
        const steps = tr.shape === "circle" ? 20 : (tr.shape === "arch" ? 12 : (tr.shape === "vwing" ? 2 : 1));
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const pt = samplePointOnTruss(tr, s / steps);
          if (s === 0) ctx.moveTo(toX(pt.x), toY(pt.z));
          else ctx.lineTo(toX(pt.x), toY(pt.z));
        }
        ctx.stroke();
      }
    });
    ctx.restore();
  }
  ctx.fillStyle = "#ffb347"; ctx.fillRect(toX(-halfW), toY(halfD) - 3, stW * scale, 6);
  ctx.font = "bold 14px Inter, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("▼  SISI PENONTON / FOH (+Z)  ▼", originX, toY(halfD) + 26);

  state.fx.forEach((f, i) => {
    const px = toX(f.x), py = toY(f.z);
    const colHex = f.type === "beam" ? "#ffb347" : f.type === "par" ? "#38bdf8" : "#f472b6";
    const yawRad = (f.baseYaw || 0) * DEG2RAD;
    const ax = px + Math.sin(yawRad) * 26, ay = py + Math.cos(yawRad) * 26;
    ctx.strokeStyle = "#34d399"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ax, ay); ctx.stroke();

    ctx.fillStyle = "#1c1729"; ctx.strokeStyle = colHex; ctx.lineWidth = 2.5;
    if (f.type === "beam") { ctx.beginPath(); ctx.arc(px, py, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else if (f.type === "par") { ctx.fillRect(px - 13, py - 13, 26, 26); ctx.strokeRect(px - 13, py - 13, 26, 26); }
    else { ctx.fillRect(px - 20, py - 9, 40, 18); ctx.strokeRect(px - 20, py - 9, 40, 18); }

    ctx.fillStyle = "#ffffff"; ctx.font = "bold 11px JetBrains Mono, monospace"; ctx.textAlign = "center";
    ctx.fillText(`L${i + 1}`, px, py + 4);
    ctx.fillStyle = colHex; ctx.fillText(state.maxCh > 512 ? formatDmxChShort(f.addr) : `Ch ${f.addr}`, px, py - 21);
  });

  const tabX = W * 0.69, tabW = W - tabX - 20;
  ctx.fillStyle = "#161224"; ctx.fillRect(tabX, 82, tabW, H - 104);
  ctx.strokeStyle = "#312844"; ctx.lineWidth = 1; ctx.strokeRect(tabX, 82, tabW, H - 104);
  ctx.textAlign = "left"; ctx.fillStyle = "#ffb347"; ctx.font = "bold 13px Inter, sans-serif";
  ctx.fillText("DAFTAR PATCH & POSISI RIG", tabX + 14, 106);

  let rowY = 140;
  const rowStep = state.fx.length > 12 ? 36 : 40;
  state.fx.forEach((f, i) => {
    const prof = getFixtureProfile(f);
    const fp = getFixtureFootprint(f);
    const colHex = f.type === "beam" ? "#ffb347" : f.type === "par" ? "#38bdf8" : "#f472b6";
    ctx.fillStyle = colHex; ctx.font = "bold 12px JetBrains Mono, monospace";
    const dispLbl = (f.label && f.label.trim()) ? `${f.label.trim().slice(0, 10)} · ${getProfileShortName(prof)}` : getProfileShortName(prof);
    ctx.fillText(`L${i + 1} ${dispLbl}`, tabX + 14, rowY);
    ctx.fillStyle = "#f3effa"; ctx.textAlign = "right";
    ctx.fillText(`Ch ${f.addr}–${f.addr + fp - 1}`, tabX + tabW - 14, rowY);
    ctx.textAlign = "left"; ctx.fillStyle = "#9b92ad"; ctx.font = "10.5px JetBrains Mono, monospace";
    ctx.fillText(`X:${f.x.toFixed(1)}m Y:${f.y.toFixed(1)}m Z:${f.z.toFixed(1)}m · Yaw ${f.baseYaw}°${(f.type === "beam" && f.headYaw) ? ` · Sorot ${f.headYaw}°` : ""}`, tabX + 14, rowY + 14);
    rowY += rowStep;
  });
}

