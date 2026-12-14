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
    const items = parseImportedPresetList(name, text);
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
      return {
        id: "custom_" + Date.now(),
        name: String(obj.name || baseName).slice(0, 44),
        type: obj.type,
        builtin: false,
        footprint: Math.round(safeNum(obj.footprint, 1, 32, 16)),
        useColorWheel: obj.useColorWheel !== undefined ? !!obj.useColorWheel : obj.type === "beam",
        shutter: sanitizeShutter(obj.shutter, makeDefaultProfiles()[obj.type].shutter),
        offs: Object.assign({}, makeDefaultProfiles()[obj.type].offs, obj.offs),
        wheel: Array.isArray(obj.wheel) ? obj.wheel : undefined
      };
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

function assignProfileToSelectedFixtures(profileId, autoConvert = true) {
  if (guardLiveLocked("Ganti Profil Lampu")) return;
  const newProf = getProfileById(profileId);
  if (!newProf) return;
  pushUndo();
  let applied = 0, converted = 0;
  sel.forEach((idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const oldProf = getFixtureProfile(f);
    if (f.type !== newProf.type) {
      f.type = newProf.type;
      applyLocateToFixture(f);
    }
    f.profileId = newProf.id;
    if (newProf.defaultAngle) f.beamAngle = newProf.defaultAngle;
    if (autoConvert && oldProf && oldProf.type === "beam" && newProf.type === "beam") {
      converted += autoConvertFixtureCuesAndPalettes(idx, oldProf, newProf);
    }
    applied++;
  });
  ensureProfileBankIntegrity();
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
      if (subfolder === "Custom") refreshZaskiaFolderList("Custom", "#customFolderList");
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
          } else if (subfolder === "Custom") {
            if (typeof importCustomPageJson === "function") {
              const res = importCustomPageJson(rf.content || "", item.name);
              showToast(res.msg, res.ok ? "ok" : "bad");
            }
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
   11. MANUAL LIVE LOCK & ISOLATED TEST RAW 16CH MODULE
   ============================================================================ */
function guardLiveLocked(actionName = "Edit ini") {
  if (!liveLocked) return false;
  showToast(`🔒 Mode Live Terkunci! Tahan tombol 🔒 selama 1.5 dtk untuk membuka ${actionName}.`, "warn");
  return true;
}

function setLiveLocked(locked) {
  liveLocked = !!locked;
  if (liveLocked) {
    if (stageMode === "edit" && typeof closeStage3DMode === "function") closeStage3DMode(false);
    if (typeof stopTestRawCompletely === "function") stopTestRawCompletely(false); else testRaw.active = false;
    setCustomPickMode(false);
    customEditMode = false;
    cueViewEditMode = false;
    if (typeof clearEditStepPreview === "function") clearEditStepPreview();
    if (activeTab === "test") switchTab("live");
    showToast("🔒 Live Lock AKTIF — Tab Test & mode edit Custom/Cue/Rig dikunci aman.", "ok");
  } else {
    showToast("🔓 Live Lock DIBUKA — Tab Test & pengaturan bebas diakses.", "info");
  }
  syncLiveLockUI();
  renderTestRawUI();
  renderCustomBoard();
  renderCueList();
  syncAiDirectorUI();
  syncAiGenUI();
  if (typeof syncLiveOverrideUI === "function") syncLiveOverrideUI();
  if (typeof syncRigProUI === "function") syncRigProUI();
  if (typeof syncEsp32ControlUI === "function") syncEsp32ControlUI();
}

function syncLiveLockUI() {
  const btn = $("#btnLiveLock");
  const lbl = $("#liveLockLabel");
  const testTab = $("#tabBtnTest");
  if (btn) {
    btn.setAttribute("aria-pressed", String(liveLocked));
    btn.classList.toggle("lock-btn-on", liveLocked);
  }
  if (lbl) lbl.textContent = liveLocked ? "🔒 Locked" : "🔓 Bebas";
  if (testTab) {
    testTab.classList.toggle("is-locked", liveLocked);
    testTab.textContent = liveLocked ? "🔒 Test" : "🧪 Test";
  }
  ["#btnOpenEdit3D", "#btnRigOpenEdit3D", "#btnIndOpenEdit3D"].forEach((s) => {
    const el = $(s);
    if (el) el.disabled = !!liveLocked;
  });
}

function getTestTargetFixtureSample() {
  if (testRaw.targetMode === "all_beam") return state.fx.find((f) => f.type === "beam") || state.fx[0];
  if (testRaw.targetMode === "all_par") return state.fx.find((f) => f.type === "par") || state.fx[0];
  if (testRaw.targetMode === "all_strobe") return state.fx.find((f) => f.type === "strobe") || state.fx[0];
  const idx = clamp(Number(testRaw.targetMode) || 0, 0, state.fx.length - 1);
  return state.fx[idx] || state.fx[0];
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

function getMappedChannelForKey(key, profFallback) {
  const found = Object.entries(testRaw.mappedOffs || {}).find(([, k]) => k === key);
  if (found) return Number(found[0]) || 0;
  return (profFallback && profFallback.offs && Number(profFallback.offs[key])) || 0;
}

function syncTestMapperFromSample(sampleFx, force = false) {
  if (!sampleFx) return;
  const prof = getFixtureProfile(sampleFx);
  const sig = `${sampleFx.type}:${prof.id}`;
  if (!force && testRaw.mappedSampleSig === sig) return;
  testRaw.mappedSampleSig = sig;
  testRaw.mappedOffs = {};
  Object.keys(prof.offs || {}).forEach((k) => {
    const ch = Number(prof.offs[k] || 0);
    if (ch > 0 && ch <= 32) testRaw.mappedOffs[ch] = k;
  });
}

function stopTestRawCompletely(showMsg = false) {
  const wasActive = !!testRaw.active;
  testRaw.active = false;
  testRaw.soloCh = 0;
  testRaw.rigMode = "none";
  testRaw.walkAuto = false;
  if (testRaw.sweep) testRaw.sweep.active = false;
  renderTestRawUI();
  if (activeTab === "indikator" && typeof renderIndikatorTab === "function") renderIndikatorTab(true);
  if (showMsg && wasActive) showToast("Output Test dimatikan — Kembali ke Mesin Live.", "ok");
}

function getTestActiveModeLabel() {
  if (!testRaw.active) return "Standby";
  if (testRaw.rigMode === "walk") return `Walk L${clamp(testRaw.walkIdx, 0, Math.max(0, state.fx.length - 1)) + 1}/${state.fx.length}`;
  if (testRaw.rigMode === "rgbw") return "Cek Rig: RGBW";
  if (testRaw.rigMode === "motor") return "Cek Rig: Motor P/T";
  if (testRaw.rigMode === "strobe") return "Cek Rig: Strobe";
  if (testRaw.rigMode === "full") return "Cek Rig: Full 100%";
  if (testRaw.rigMode === "zero") return "Cek Rig: Gelap 0";
  if (testRaw.sweep && testRaw.sweep.active) return `Sweep Ch ${testRaw.sweep.ch}`;
  if (testRaw.soloCh > 0) return `Solo Ch ${testRaw.soloCh}`;
  return "Raw Aktif";
}

// ============================================================================
// CORE FIX v8.1.0: AUTO-SYNC PENUH HASIL KALIBRASI TAB TEST -> TAB FADER & 3D
// ============================================================================
function syncTestCalibrationToApp(prof, applyToAllSame = false) {
  if (prof && applyToAllSame) {
    state.fx.forEach((f) => {
      if (f && f.type === prof.type) f.profileId = prof.id;
    });
  } else if (prof) {
    getTestTargetIndices().forEach((idx) => {
      if (state.fx[idx] && state.fx[idx].type === prof.type) state.fx[idx].profileId = prof.id;
    });
  }
  ensureProfileBankIntegrity();
  if (prof) {
    activeProfTab = prof.type;
    activeProfEditId = prof.id;
  }
  // Wajib kosongkan cache renderedFaderMode agar Tab Fader membangun ulang semua channel & warna!
  renderedFaderMode = "";
  renderPresetLibraryUI();
  renderProfileEditor();
  renderColorSwatches();
  if (typeof renderLiveColorGrid === "function") renderLiveColorGrid();
  syncSelectionUI();
  syncFadersAndRig();
  rebuild3D();
  markDmxDirty();
  sendFailsafeConfigToEsp32();
  persist(true);
  syncTestCalPaneUI();
}

function applyTestMapperIntoProfile(prof, sampleType, fp) {
  if (!prof) return;
  const newOffs = {};
  Object.keys(makeDefaultOffsForType(sampleType)).forEach((k) => { newOffs[k] = 0; });
  for (let ch = 1; ch <= fp; ch++) {
    const key = testRaw.mappedOffs[ch];
    if (key && key !== "none") newOffs[key] = ch;
  }
  prof.offs = newOffs;
  prof.footprint = clamp(Math.round(fp || prof.footprint || 16), 1, 32);
}

function updateActiveProfileFromTest() {
  if (guardLiveLocked("Perbarui Profil dari Test")) return;
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  if (!prof) return;
  const fp = getTestScanFootprint(sample);
  pushUndo();
  applyTestMapperIntoProfile(prof, sample.type, fp);
  testRaw.mappedSampleSig = `${sample.type}:${prof.id}`;
  syncTestCalibrationToApp(prof, !!testRaw.applyAllSameType);
  renderTestRawUI();
  const scopeTxt = testRaw.applyAllSameType ? `semua ${TYPE_META[sample.type].label}` : "unit target";
  showToast(`✓ Profil "${prof.name}" (${fp}CH) diperbarui & langsung sinkron ke Tab Fader (${scopeTxt})!`, "ok");
}

function saveLiveMappedProfileFromTest() {
  if (guardLiveLocked("Simpan Profil Test")) return;
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const profBase = getFixtureProfile(sample);
  const fp = getTestScanFootprint(sample);
  const defName = `${TYPE_META[sample.type].label} Scan ${fp}CH`;
  const name = prompt("Nama Profil Baru hasil Scan Tab Test:", defName);
  if (!name || !name.trim()) return;

  pushUndo();
  const newOffs = {};
  Object.keys(makeDefaultOffsForType(sample.type)).forEach((k) => { newOffs[k] = 0; });
  for (let ch = 1; ch <= fp; ch++) {
    const key = testRaw.mappedOffs[ch];
    if (key && key !== "none") newOffs[key] = ch;
  }

  const created = addProfileToBank({
    id: "prof_" + sample.type + "_" + Date.now(),
    name: name.trim().slice(0, 44),
    type: sample.type,
    builtin: false,
    footprint: fp,
    defaultAngle: profBase.defaultAngle || TYPE_META[sample.type].defaultAngle,
    useColorWheel: sample.type === "beam",
    lockDim255: false,
    antiResetNudge: false,
    followLookAi: true,
    shutter: Object.assign({}, profBase.shutter),
    offs: newOffs,
    locate: Object.assign({}, profBase.locate || makeDefaultLocateForType(sample.type)),
    wheel: sample.type === "beam" && profBase.wheel ? profBase.wheel.map((s) => Object.assign({}, s, { rgb: s.rgb.slice() })) : undefined
  });

  testRaw.mappedSampleSig = `${created.type}:${created.id}`;
  syncTestCalibrationToApp(created, !!testRaw.applyAllSameType);
  renderTestRawUI();
  const scopeTxt = testRaw.applyAllSameType ? `semua ${TYPE_META[created.type].label}` : "unit target";
  showToast(`✓ Profil baru "${created.name}" (${fp}CH) tersimpan & diterapkan ke ${scopeTxt}!`, "ok");
}

function saveShutterFromTest(field, labelTxt) {
  if (guardLiveLocked("Kalibrasi Shutter")) return;
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  if (!prof) return;
  const shCh = getMappedChannelForKey("strobe", prof) || 2;
  const val = clamp(Math.round(testRaw.values[shCh - 1] || 0), 0, 255);
  pushUndo();
  if (!prof.shutter) prof.shutter = cloneProfileObj({ type: sample.type }).shutter;
  // Sinkronkan offset channel strobe jika operator baru saja mengubah Mapper di Tab Test!
  if (shCh > 0 && prof.offs && prof.offs.strobe !== shCh) {
    prof.offs.strobe = shCh;
  }
  prof.shutter[field] = val;
  let extraMsg = "";
  if (field === "slow" || field === "fast") {
    prof.shutter.invert = prof.shutter.slow > prof.shutter.fast;
    // FIX v8.1.0: Otomatis pakai Hardware Strobe agar hasil kalibrasi langsung dipakai Tab Fader!
    if (prof.shutter.softStrobe || prof.shutter.rawMode) {
      prof.shutter.softStrobe = false;
      prof.shutter.rawMode = false;
      extraMsg = " (otomatis pindah ke Hardware Strobe)";
    }
  }
  syncTestCalibrationToApp(prof, !!testRaw.applyAllSameType);
  showToast(`✓ ${prof.name}: ${labelTxt} = ${val}${extraMsg} — Tab Fader langsung diperbarui!`, "ok");
}

function saveColorWheelSlotFromTest() {
  if (guardLiveLocked("Kalibrasi Color Wheel")) return;
  const sample = getTestTargetFixtureSample();
  if (!sample || sample.type !== "beam") { showToast("Kalibrasi Color Wheel khusus untuk lampu Beam.", "warn"); return; }
  const prof = getFixtureProfile(sample);
  if (!prof) return;
  if (!Array.isArray(prof.wheel) || !prof.wheel.length) {
    prof.wheel = DEFAULT_BEAM_WHEEL.map((s) => Object.assign({}, s, { rgb: s.rgb.slice() }));
  }
  const slotIdx = clamp(Math.round(Number(($("#testCalWheelSlot") && $("#testCalWheelSlot").value) || testRaw.calWheelIdx || 0)), 0, prof.wheel.length - 1);
  const colCh = getMappedChannelForKey("col", prof) || 1;
  const val = clamp(Math.round(testRaw.values[colCh - 1] || 0), 0, 255);

  pushUndo();
  if (colCh > 0 && prof.offs && prof.offs.col !== colCh) {
    prof.offs.col = colCh;
  }
  prof.wheel[slotIdx].dmx = val;
  syncTestCalibrationToApp(prof, !!testRaw.applyAllSameType);
  showToast(`🎨 ${prof.name}: Warna "${prof.wheel[slotIdx].name}" = DMX ${val} — Swatch Fader & Live diperbarui!`, "ok");
}

function saveLocateFromTest() {
  if (guardLiveLocked("Simpan Locate dari Test")) return;
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  if (!prof) return;
  pushUndo();
  if (!prof.locate) prof.locate = makeDefaultLocateForType(sample.type);
  const fp = getTestScanFootprint(sample);
  let count = 0;
  for (let ch = 1; ch <= fp; ch++) {
    const key = testRaw.mappedOffs[ch];
    if (!key) continue;
    const v = clamp(Math.round(testRaw.values[ch - 1] || 0), 0, 255);
    if (prof.locate[key] !== undefined) {
      prof.locate[key] = v;
      count++;
    }
    if (sample.type === "beam" && key === "pan") prof.homePan = v;
    if (sample.type === "beam" && key === "tilt") prof.homeTilt = v;
  }
  syncTestCalibrationToApp(prof, !!testRaw.applyAllSameType);
  showToast(`🎯 Nilai Locate "${prof.name}" diperbarui (${count} channel) — siap dipakai di Tab Fader!`, "ok");
}

function setTestChannelValue(ch, val, stopSweepIfManual = false) {
  const c = clamp(Math.round(Number(ch) || 1), 1, 32);
  const v = clamp(Math.round(Number(val) || 0), 0, 255);
  testRaw.values[c - 1] = v;
  if (stopSweepIfManual && testRaw.sweep && testRaw.sweep.active && testRaw.sweep.ch === c) {
    testRaw.sweep.active = false;
    syncTestSweepBarUI();
  }
  const tr = document.getElementById("testRawTrack_" + c);
  const out = document.getElementById("testRawOut_" + c);
  if (tr && typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(tr, v, 255);
  if (out) out.textContent = String(v);
  syncTestCalReadoutsOnly();
}

function applyTestSoloChannel(ch) {
  const c = clamp(Math.round(Number(ch) || 0), 0, 32);
  if (c === 0 || testRaw.soloCh === c) {
    testRaw.soloCh = 0;
    renderTestRawUI();
    return;
  }
  const sample = getTestTargetFixtureSample();
  const prof = sample ? getFixtureProfile(sample) : null;
  const dimCh = getMappedChannelForKey("dim", prof);
  const shutCh = getMappedChannelForKey("strobe", prof);
  const keepSet = new Set([c]);
  if (testRaw.keepDimShutter) {
    if (dimCh > 0) keepSet.add(dimCh);
    if (shutCh > 0) keepSet.add(shutCh);
  }
  for (let i = 1; i <= 32; i++) {
    if (!keepSet.has(i)) testRaw.values[i - 1] = 0;
  }
  if (testRaw.keepDimShutter) {
    if (dimCh > 0 && testRaw.values[dimCh - 1] === 0) testRaw.values[dimCh - 1] = 255;
    if (shutCh > 0 && prof && prof.shutter && prof.shutter.open > 0 && testRaw.values[shutCh - 1] === 0) {
      testRaw.values[shutCh - 1] = prof.shutter.open;
    }
  }
  if (testRaw.values[c - 1] === 0) testRaw.values[c - 1] = 128;
  testRaw.soloCh = c;
  testRaw.rigMode = "none";
  testRaw.walkAuto = false;
  if (!testRaw.active && !liveLocked) testRaw.active = true;
  renderTestRawUI();
  showToast(`🔍 Solo Ch ${c}${testRaw.keepDimShutter ? " (Dim & Shutter dijaga nyala)" : ""}.`);
}

function startTestRigMode(mode) {
  if (guardLiveLocked("Cek Rig & Kabel")) return;
  if (mode === "none" || testRaw.rigMode === mode) {
    testRaw.rigMode = "none";
    testRaw.walkAuto = false;
    syncTestProHeaderAndTabs();
    return;
  }
  testRaw.active = true;
  testRaw.soloCh = 0;
  if (testRaw.sweep) testRaw.sweep.active = false;
  testRaw.rigMode = mode;
  if (mode !== "walk") testRaw.walkAuto = false;
  syncTestProHeaderAndTabs();
}

function stepTestWalk(delta) {
  if (guardLiveLocked("Walk Test")) return;
  if (!state.fx.length) return;
  testRaw.active = true;
  if (testRaw.sweep) testRaw.sweep.active = false;
  testRaw.rigMode = "walk";
  testRaw.walkIdx = ((testRaw.walkIdx + delta) % state.fx.length + state.fx.length) % state.fx.length;
  testRaw.walkLastMs = activeNowMs || performance.now();
  syncTestProHeaderAndTabs();
}

function tickTestRawAutomation(nowMs) {
  if (!testRaw.active || liveLocked) return;

  // 1. Auto-Sweep / Channel Finder (0 -> 255 -> 0 smooth loop)
  if (testRaw.sweep && testRaw.sweep.active && testRaw.rigMode === "none") {
    const dt = testRaw.sweep.lastMs > 0 ? clamp((nowMs - testRaw.sweep.lastMs) * 0.001, 0, 0.12) : 0.016;
    testRaw.sweep.lastMs = nowMs;
    const rate = testRaw.sweep.speed === "slow" ? 12 : (testRaw.sweep.speed === "fast" ? 56 : 28);
    testRaw.sweep.val = (testRaw.sweep.val + rate * dt) % 256;
    const vInt = clamp(Math.floor(testRaw.sweep.val), 0, 255);
    if (testRaw.values[testRaw.sweep.ch - 1] !== vInt) {
      setTestChannelValue(testRaw.sweep.ch, vInt, false);
    }
    if ($("#testSweepReadout")) {
      $("#testSweepReadout").textContent = `Ch ${testRaw.sweep.ch} → DMX ${vInt}`;
    }
  }

  // 2. Walk Test Auto Stepping (L1 -> Ln)
  if (testRaw.rigMode === "walk" && testRaw.walkAuto && state.fx.length > 0) {
    const waitMs = clamp(Number(testRaw.walkSec) || 2, 1, 10) * 1000;
    if ((nowMs - (testRaw.walkLastMs || 0)) >= waitMs) {
      testRaw.walkLastMs = nowMs;
      testRaw.walkIdx = (testRaw.walkIdx + 1) % state.fx.length;
      syncTestRigPaneUI();
      syncTestModePillOnly();
    }
  }
}

function syncTestModePillOnly() {
  const pill = $("#testModePill");
  if (pill) {
    pill.textContent = getTestActiveModeLabel();
    pill.className = "ind-status-pill font-mono" + (testRaw.active ? " is-warn" : "");
  }
}

function syncTestSweepBarUI() {
  const swBtn = $("#btnTestSweepToggle");
  if (swBtn) {
    const on = !!(testRaw.sweep && testRaw.sweep.active);
    swBtn.textContent = on ? "⏸ Tahan" : "▶ Sweep";
    swBtn.setAttribute("aria-pressed", String(on));
  }
  if ($("#testDotSweep")) $("#testDotSweep").classList.toggle("hidden", !(testRaw.sweep && testRaw.sweep.active));
  if ($("#testSweepReadout") && !(testRaw.sweep && testRaw.sweep.active)) {
    const c = (testRaw.sweep && testRaw.sweep.ch) || 1;
    $("#testSweepReadout").textContent = `Ch ${c} = ${testRaw.values[c - 1] || 0}`;
  }
  syncTestModePillOnly();
}

function syncTestRigPaneUI() {
  const isRigOn = testRaw.active && testRaw.rigMode !== "none";
  if ($("#testDotRig")) $("#testDotRig").classList.toggle("hidden", !isRigOn);
  if ($("#btnTestRigStop")) $("#btnTestRigStop").classList.toggle("hidden", !isRigOn);
  $$(".test-rig-mode-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(testRaw.active && testRaw.rigMode === b.dataset.rmode));
  });
  if ($("#btnTestWalkAuto")) {
    const wa = testRaw.active && testRaw.rigMode === "walk" && testRaw.walkAuto;
    $("#btnTestWalkAuto").setAttribute("aria-pressed", String(wa));
    $("#btnTestWalkAuto").textContent = wa ? "■ Stop Auto Walk" : "▶ Auto L1→Ln";
  }
  if ($("#testWalkInterval")) $("#testWalkInterval").value = String(testRaw.walkSec || 2);
  if ($("#testWalkStatus")) {
    if (testRaw.active && testRaw.rigMode === "walk" && state.fx.length) {
      const wi = clamp(testRaw.walkIdx, 0, state.fx.length - 1);
      const wf = state.fx[wi];
      $("#testWalkStatus").textContent = `AKTIF: ${getFixtureDisplayName(wf, wi)} (${formatDmxChShort(wf.addr)}) menyala putih penuh!`;
    } else {
      $("#testWalkStatus").textContent = "Menyalakan lampu satu per satu putih penuh untuk cek urutan XLR.";
    }
  }
  if ($("#testRigModeStatus")) {
    const desc = {
      rgbw:   "🌈 Siklus Merah → Hijau → Biru → Putih di seluruh lampu (cek LED mati & Color Wheel).",
      motor:  "🔄 Semua Beam mengayun Pan/Tilt penuh ujung ke ujung secara serempak.",
      strobe: "⚡ Uji respon kedip Shutter/Strobe dari pelan ke cepat di seluruh rig.",
      full:   "💡 Semua lampu menyala putih penuh 100% — pantau kestabilan listrik / MCB genset.",
      zero:   "🌑 Semua channel DMX dikirim 0 (gelap total)."
    };
    $("#testRigModeStatus").textContent = (testRaw.active && desc[testRaw.rigMode])
      ? desc[testRaw.rigMode]
      : "Menekan salah satu tes otomatis mengaktifkan Output Test terisolasi.";
  }
}

function syncTestCalReadoutsOnly() {
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  const shCh = getMappedChannelForKey("strobe", prof) || 2;
  const colCh = getMappedChannelForKey("col", prof) || 1;
  if ($("#testShutterReadout")) {
    $("#testShutterReadout").textContent = `Ch ${shCh} (Shutter) = ${testRaw.values[shCh - 1] || 0}`;
  }
  if ($("#testCalWheelReadout")) {
    $("#testCalWheelReadout").textContent = `Ch ${colCh} (Color) = ${testRaw.values[colCh - 1] || 0}`;
  }
}

function syncTestCalPaneUI() {
  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  const sh = (prof && prof.shutter) || { open: 255, closed: 0, slow: 235, fast: 10, softStrobe: false };

  if ($("#testCalProfInfo")) {
    $("#testCalProfInfo").textContent = `Profil aktif: ${prof.name} (${prof.footprint}CH · ${TYPE_META[sample.type].label})`;
  }
  if ($("#chkTestSoftStrobe")) {
    $("#chkTestSoftStrobe").checked = sh.softStrobe === true;
    $("#chkTestSoftStrobe").disabled = sample.type !== "beam";
  }
  if ($("#testShutterSummary")) {
    const modeTag = (sample.type === "beam" && sh.softStrobe) ? "Soft" : (sh.invert ? "HW-Inv" : "HW");
    $("#testShutterSummary").textContent = `${modeTag} · O:${sh.open} C:${sh.closed ?? 0} S:${sh.slow} F:${sh.fast}`;
  }
  if ($("#chkTestApplyAllSame")) $("#chkTestApplyAllSame").checked = !!testRaw.applyAllSameType;

  // Color Wheel Calibration box (only for Beam)
  const wBox = $("#testCalWheelBox");
  if (wBox) {
    const isBeam = sample.type === "beam";
    wBox.classList.toggle("hidden", !isBeam);
    if (isBeam) {
      const wheel = (Array.isArray(prof.wheel) && prof.wheel.length) ? prof.wheel : DEFAULT_BEAM_WHEEL;
      const wSel = $("#testCalWheelSlot");
      if (wSel) {
        wSel.innerHTML = "";
        wheel.forEach((sl, idx) => wSel.add(new Option(`${sl.name} (saat ini: DMX ${sl.dmx})`, String(idx))));
        testRaw.calWheelIdx = clamp(testRaw.calWheelIdx || 0, 0, wheel.length - 1);
        wSel.value = String(testRaw.calWheelIdx);
      }
      const wChips = $("#testCalWheelChips");
      if (wChips) {
        wChips.innerHTML = "";
        wheel.forEach((sl, idx) => {
          const chp = document.createElement("button");
          chp.type = "button";
          chp.className = "test-wheel-chip no-pin" + (idx === testRaw.calWheelIdx ? " is-picked" : "");
          chp.innerHTML = `<span style="width:9px;height:9px;border-radius:3px;background:${sl.css};border:1px solid rgba(255,255,255,0.3)"></span><span>${sl.name.slice(0, 5)}:${sl.dmx}</span>`;
          chp.onclick = () => {
            testRaw.calWheelIdx = idx;
            const colCh = getMappedChannelForKey("col", prof) || 1;
            setTestChannelValue(colCh, sl.dmx, true);
            syncTestCalPaneUI();
          };
          wChips.appendChild(chp);
        });
      }
    }
  }
  syncTestCalReadoutsOnly();
}

function syncTestProHeaderAndTabs() {
  const btn = $("#btnTestRawToggle");
  if (btn) {
    btn.textContent = testRaw.active ? "■ Matikan Output Test" : "▶ Aktifkan Output Test";
    btn.setAttribute("aria-pressed", String(testRaw.active));
  }
  const badge = $("#testRawBadge");
  if (badge) badge.classList.toggle("hidden", !testRaw.active);
  if ($("#chkTestAutoOff")) $("#chkTestAutoOff").checked = !!testRaw.autoOffOnLeave;
  if ($("#chkTestKeepDim")) $("#chkTestKeepDim").checked = !!testRaw.keepDimShutter;
  if ($("#btnTestSoloClear")) $("#btnTestSoloClear").classList.toggle("hidden", !testRaw.soloCh);

  $$(".test-deck-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tdtab === testRaw.tab)));
  if ($("#testPaneRaw")) $("#testPaneRaw").classList.toggle("hidden", testRaw.tab !== "raw");
  if ($("#testPaneRig")) $("#testPaneRig").classList.toggle("hidden", testRaw.tab !== "rig");
  if ($("#testPaneCal")) $("#testPaneCal").classList.toggle("hidden", testRaw.tab !== "cal");

  syncTestSweepBarUI();
  syncTestRigPaneUI();
  syncTestCalPaneUI();
  syncTestModePillOnly();
}

function renderTestRawUI() {
  const selEl = $("#testTargetFx");
  if (selEl) {
    const prev = testRaw.targetMode;
    selEl.innerHTML = "";
    state.fx.forEach((f, i) => {
      selEl.add(new Option(`${getFixtureDisplayName(f, i)} (${formatDmxChShort(f.addr)})`, String(i)));
    });
    selEl.add(new Option("Semua Beam", "all_beam"));
    selEl.add(new Option("Semua Par LED", "all_par"));
    selEl.add(new Option("Semua Strobe", "all_strobe"));
    const exists = Array.from(selEl.options).some((o) => o.value === prev);
    testRaw.targetMode = exists ? prev : "0";
    selEl.value = testRaw.targetMode;
  }

  const fpSel = $("#testScanFootprint");
  if (fpSel) fpSel.value = String(testRaw.scanFootprint || 0);

  const sample = getTestTargetFixtureSample();
  if (!sample) return;
  const prof = getFixtureProfile(sample);
  const fp = getTestScanFootprint(sample);
  syncTestMapperFromSample(sample, false);

  // Sync Auto-Sweep channel dropdown
  const swSel = $("#testSweepCh");
  if (swSel) {
    const curSw = clamp((testRaw.sweep && testRaw.sweep.ch) || 1, 1, fp);
    if (testRaw.sweep) testRaw.sweep.ch = curSw;
    swSel.innerHTML = "";
    for (let c = 1; c <= fp; c++) {
      const mk = testRaw.mappedOffs[c];
      const fnLbl = mk ? ` (${CHANNEL_LABELS[mk] || mk})` : "";
      swSel.add(new Option(`Ch ${c}${fnLbl}`, String(c)));
    }
    swSel.value = String(curSw);
  }
  if ($("#testSweepSpeed") && testRaw.sweep) $("#testSweepSpeed").value = testRaw.sweep.speed || "med";

  const shCh = getMappedChannelForKey("strobe", prof) || 2;
  const colCh = getMappedChannelForKey("col", prof) || 1;
  const mapperKeys = Object.keys(makeDefaultOffsForType(sample.type));
  const host = $("#testRawFaders");
  if (host) {
    host.innerHTML = "";
    for (let ch = 1; ch <= fp; ch++) {
      const isSolo = testRaw.soloCh === ch;
      const isSwp = !!(testRaw.sweep && testRaw.sweep.active && testRaw.sweep.ch === ch);
      const card = document.createElement("div");
      card.className = "test-ch-card space-y-1.5" + (isSolo ? " is-solo" : "") + (isSwp ? " is-sweeping" : "");

      const dmxNum = sample.addr + ch - 1;
      const dmxTag = state.maxCh > 512 ? formatDmxChShort(dmxNum) : `D${dmxNum}`;
      const mappedKey = testRaw.mappedOffs[ch] || "";

      // Row 1: Ch label + Live Profile Mapper + Solo / 0 / 255
      const rowTop = document.createElement("div");
      rowTop.className = "flex flex-wrap items-center gap-1";

      const lbl = document.createElement("span");
      lbl.className = "text-[11px] font-mono font-bold shrink-0";
      lbl.style.minWidth = "78px";
      lbl.textContent = `Ch${ch} (${dmxTag})`;
      lbl.title = `Channel ${ch} · DMX ${dmxNum}`;

      const mapSel = document.createElement("select");
      mapSel.className = "inp inp-sm font-mono text-[10px] flex-1 min-w-[92px] no-pin";
      mapSel.style.cssText = "min-height:24px;padding:1px 4px";
      mapSel.title = "Tandai fungsi channel untuk Live Profile Mapper";
      mapSel.add(new Option("— Bebas", ""));
      mapperKeys.forEach((k) => mapSel.add(new Option(CHANNEL_LABELS[k] || k, k)));
      mapSel.value = mappedKey;
      mapSel.onchange = (e) => {
        const nextK = e.target.value;
        if (nextK) {
          Object.keys(testRaw.mappedOffs).forEach((cKey) => {
            if (testRaw.mappedOffs[cKey] === nextK) delete testRaw.mappedOffs[cKey];
          });
          testRaw.mappedOffs[ch] = nextK;
        } else {
          delete testRaw.mappedOffs[ch];
        }
        renderTestRawUI();
      };

      const btnSolo = document.createElement("button");
      btnSolo.type = "button";
      btnSolo.className = "btn btn-xs no-pin" + (isSolo ? " btn-acc font-bold" : "");
      btnSolo.style.cssText = "min-height:24px;padding:0 6px;font-size:10px";
      btnSolo.textContent = isSolo ? "★ Solo" : "🔍";
      btnSolo.title = "Solo channel ini (nolkan lainnya sambil menjaga Dim & Shutter bila dicentang)";
      btnSolo.onclick = () => applyTestSoloChannel(ch);

      const btn0 = document.createElement("button");
      btn0.type = "button";
      btn0.className = "test-step-btn no-pin";
      btn0.textContent = "0";
      btn0.onclick = () => setTestChannelValue(ch, 0, true);

      const btn255 = document.createElement("button");
      btn255.type = "button";
      btn255.className = "test-step-btn no-pin";
      btn255.textContent = "255";
      btn255.onclick = () => setTestChannelValue(ch, 255, true);

      rowTop.append(lbl, mapSel, btnSolo, btn0, btn255);

      // Row 2: Console Horizontal Fader + (-1 / +1) + DMX Value Readout
      const rowBot = document.createElement("div");
      rowBot.className = "grid grid-cols-[1fr_auto_auto_32px] items-center gap-1.5";

      const isCyanCh = (ch === Number(shCh) || ch === Number(colCh));
      const track = document.createElement("div");
      track.id = "testRawTrack_" + ch;
      track.className = "hfader-track" + (isCyanCh ? " hcol-cyan" : "");
      track.innerHTML = '<div class="hfader-groove"></div><div class="hfader-fill"></div><div class="hfader-cap"></div>';
      const curV = clamp(Math.round(testRaw.values[ch - 1] || 0), 0, 255);
      if (typeof setHorizontalTrackVisual === "function") setHorizontalTrackVisual(track, curV, 255);

      if (typeof bindHorizontalFaderTrack === "function") {
        bindHorizontalFaderTrack(
          track,
          255,
          false,
          () => {
            if (testRaw.rigMode !== "none") {
              testRaw.rigMode = "none";
              testRaw.walkAuto = false;
              syncTestRigPaneUI();
              syncTestModePillOnly();
            }
          },
          (v) => setTestChannelValue(ch, v, true),
          null
        );
      }

      const btnMinus = document.createElement("button");
      btnMinus.type = "button";
      btnMinus.className = "test-step-btn no-pin";
      btnMinus.textContent = "−";
      btnMinus.title = "Turunkan 1 DMX";
      btnMinus.onclick = () => setTestChannelValue(ch, (testRaw.values[ch - 1] || 0) - 1, true);

      const btnPlus = document.createElement("button");
      btnPlus.type = "button";
      btnPlus.className = "test-step-btn no-pin";
      btnPlus.textContent = "+";
      btnPlus.title = "Naikkan 1 DMX";
      btnPlus.onclick = () => setTestChannelValue(ch, (testRaw.values[ch - 1] || 0) + 1, true);

      const out = document.createElement("output");
      out.id = "testRawOut_" + ch;
      out.className = "text-[11px] font-mono text-right font-bold";
      out.textContent = String(curV);

      rowBot.append(track, btnMinus, btnPlus, out);
      card.append(rowTop, rowBot);
      host.appendChild(card);
    }
  }

  syncTestProHeaderAndTabs();
}

/* ============================================================================
   14. RIG OPERATIONS, PALETTES, CHASE, AUDIO, 2D PLOT & EXPORT/IMPORT
   ============================================================================ */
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
  pushUndo();
  stopPlayback(false);
  const maxEnd = state.fx.reduce((m, fx) => Math.max(m, (fx.addr || 1) + getFixtureFootprint(fx) - 1), 0);
  const nextAddr = clamp(maxEnd + 1, 1, state.maxCh);
  const refIdx = cloneCueFromIdx >= 0 && state.fx[cloneCueFromIdx] ? cloneCueFromIdx : getActiveIdx();
  const useClone = cloneFromActive || cloneCueFromIdx >= 0;
  let newFx;
  if (useClone && state.fx[refIdx]) {
    newFx = Object.assign({}, state.fx[refIdx], {
      x: clamp(Number((state.fx[refIdx].x + 0.8).toFixed(1)), -state.stage.width / 2, state.stage.width / 2),
      addr: nextAddr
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
    const inherited = (useClone && q.state[refIdx]) ? Object.assign({}, q.state[refIdx]) : makeFixtureState(newFx);
    q.state.push(inherited);
  });
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((st) => {
    const inh = (useClone && st.state[refIdx]) ? Object.assign({}, st.state[refIdx]) : makeFixtureState(newFx);
    st.state.push(inh);
  })));
  cueDraftSteps.forEach((st) => { if (Array.isArray(st.state)) st.state.push(makeFixtureState(newFx)); });
  sel = new Set([state.fx.length - 1]);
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
  stopPlayback(false, false); if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true); else { patTargets = null; parPatActive = false; strobePatActive = false; }
  const idx = getActiveIdx();
  state.fx.splice(idx, 1);
  if (Array.isArray(state.customGroups)) {
    state.customGroups.forEach((g) => {
      g.indices = g.indices.filter((n) => n !== idx).map((n) => (n > idx ? n - 1 : n));
    });
    state.customGroups = state.customGroups.filter((g) => g.indices.length > 0);
  }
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
  sel = new Set([Math.min(idx, state.fx.length - 1)]);
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); syncPatternUI(); renderTestRawUI(); markDmxDirty(); persist();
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
  pushUndo();
  stopPlayback(false);

  const st = state.stage || makeDefaultStage();
  const yPos = layoutMode === "floor"
    ? Number((clamp(Number(st.deckH) || 0, 0, 1.5) + 0.3).toFixed(1))
    : Math.max(0.5, Number((st.trussH - 0.15).toFixed(1)));
  const zPos = layoutMode === "floor"
    ? Number(Math.max(0.5, st.depth / 2 - 1.2).toFixed(1))
    : Number((-(st.depth / 2 - 0.5)).toFixed(1));
  const mnt = layoutMode === "floor" ? "standing" : "hanging";

  let maxEnd = state.fx.reduce((m, fx) => Math.max(m, (fx.addr || 1) + getFixtureFootprint(fx) - 1), 0);
  // Align next address cleanly to 16CH block boundary
  let nextAddr = maxEnd <= 0 ? 1 : (Math.ceil(maxEnd / 16) * 16 + 1);
  if (nextAddr > state.maxCh) nextAddr = clamp(maxEnd + 1, 1, state.maxCh);

  const spanX = Math.max(2.0, st.width - 2.0);
  const addedIndices = [];

  for (let k = 0; k < actual; k++) {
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
      addr: clamp(nextAddr, 1, state.maxCh),
      beamAngle: (prof && prof.defaultAngle) || TYPE_META[t].defaultAngle
    });
    applyLocateToFixture(newFx);
    state.fx.push(newFx);
    const newIdx = state.fx.length - 1;
    addedIndices.push(newIdx);
    nextAddr = clamp(newFx.addr + blk, 1, state.maxCh);

    state.cues.forEach((q) => { if (Array.isArray(q.state)) q.state.push(makeFixtureState(newFx)); });
    state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((step) => {
      if (Array.isArray(step.state)) step.state.push(makeFixtureState(newFx));
    })));
    cueDraftSteps.forEach((step) => { if (Array.isArray(step.state)) step.state.push(makeFixtureState(newFx)); });
  }

  sel = new Set([addedIndices[addedIndices.length - 1]]);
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
  pushUndo();
  const a = state.fx[idxA], b = state.fx[idxB];
  const sw = (k) => { const tmp = a[k]; a[k] = b[k]; b[k] = tmp; };
  if (mode === "addr" || mode === "both") {
    sw("addr");
  }
  if (mode === "pos" || mode === "both") {
    ["x", "y", "z", "mount", "baseYaw", "invertPan", "invertTilt", "panRange", "tiltRange", "panTrim", "tiltTrim"].forEach(sw);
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

  pushUndo();
  stopPlayback(false, false);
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
  if (state.customLooks && typeof state.customLooks === "object") {
    Object.keys(state.customLooks).forEach((lk) => {
      if (state.customLooks[lk] && Array.isArray(state.customLooks[lk].state)) {
        state.customLooks[lk].state = remapArr(state.customLooks[lk].state);
      }
    });
  }
  sel = new Set(Array.from(sel).filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]));
  if (!sel.size) sel = new Set([0]);
  if (patTargets) patTargets = patTargets.filter((n) => n >= 0 && n < oldToNew.length).map((n) => oldToNew[n]);

  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderTestRawUI(); renderDMX(true); sendFailsafeConfigToEsp32(); persist(true);
  showToast("⇅ Urutan L1–Ln dirapikan Kiri → Kanan (Cue, Grup & Palette ikut disinkronkan)!", "ok");
}

function autoArrangeFixtures(mode) {
  if (guardLiveLocked("Auto-Susun Rig")) return;
  const act = state.fx[getActiveIdx()];
  if (!act) return;
  const idxs = state.fx.map((f, i) => ({ f, i })).filter(({ f }) => f.type === act.type).map((o) => o.i);
  if (!idxs.length) return;
  pushUndo();

  const st = state.stage || makeDefaultStage();
  const spanX = Math.max(2.0, st.width - 2.0);
  const yTruss = Math.max(0.5, Number((st.trussH - 0.15).toFixed(1)));
  const yFloor = Number((clamp(Number(st.deckH) || 0, 0, 1.5) + 0.3).toFixed(1));
  const zBack = Number((-(st.depth / 2 - 0.5)).toFixed(1));
  const zFront = Number(Math.max(0.4, st.depth / 2 - 0.8).toFixed(1));

  if (mode === "truss") {
    idxs.forEach((fi, k) => {
      const u = idxs.length === 1 ? 0.5 : (k / (idxs.length - 1));
      state.fx[fi].x = Number(((-spanX / 2) + u * spanX).toFixed(1));
      state.fx[fi].y = yTruss;
      state.fx[fi].z = zBack;
      state.fx[fi].mount = "hanging";
    });
  } else if (mode === "arc") {
    const arcDepth = Math.min(2.2, st.depth * 0.32);
    idxs.forEach((fi, k) => {
      const u = idxs.length === 1 ? 0.5 : (k / (idxs.length - 1));
      state.fx[fi].x = Number(((-spanX / 2) + u * spanX).toFixed(1));
      state.fx[fi].y = Number((yTruss + Math.sin(u * Math.PI) * 0.6).toFixed(1));
      state.fx[fi].z = Number((zBack + (1 - Math.sin(u * Math.PI)) * arcDepth).toFixed(1));
      state.fx[fi].mount = "hanging";
    });
  } else if (mode === "floor") {
    idxs.forEach((fi, k) => {
      const u = idxs.length === 1 ? 0.5 : (k / (idxs.length - 1));
      state.fx[fi].x = Number(((-spanX / 2) + u * spanX).toFixed(1));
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
      const avgAbsX = Number(((Math.abs(leftF.x) + Math.abs(rightF.x)) * 0.5).toFixed(1));
      const avgY = Number(((leftF.y + rightF.y) * 0.5).toFixed(1));
      const avgZ = Number(((leftF.z + rightF.z) * 0.5).toFixed(1));
      leftF.x = -avgAbsX; rightF.x = avgAbsX;
      leftF.y = avgY; rightF.y = avgY;
      leftF.z = avgZ; rightF.z = avgZ;
    }
    if (n % 2 === 1) state.fx[sorted[Math.floor(n / 2)]].x = 0;
  }

  syncFadersAndRig();
  persist(true);
  const lbls = { truss: "Baris Truss", arc: "Lengkung Arc", floor: "Lantai Depan (Berdiri)", mirrorx: "Cermin Simetris X" };
  showToast(`📐 ${idxs.length} ${TYPE_META[act.type].label} disusun rapi: ${lbls[mode] || mode}.`, "ok");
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

  pushUndo();
  let changed = 0;
  targets.forEach((ti) => {
    const dst = state.fx[ti];
    if (opts.prof && dst.type === src.type) {
      const oldP = getFixtureProfile(dst);
      const newP = getFixtureProfile(src);
      dst.profileId = src.profileId;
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
    version: "8.0.0",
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

  pushUndo();
  stopPlayback(false, false);
  if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true);

  // Jika file membawa profil custom, gabungkan secara NON-DESTRUKTIF (tidak pernah menimpa preset tipe lain!)
  let mergedProfCnt = 0;
  if (Array.isArray(tpl.embeddedProfiles) && tpl.embeddedProfiles.length) {
    tpl.embeddedProfiles.forEach((rawP) => {
      if (rawP && TYPE_META[rawP.type] && rawP.offs && typeof mergeProfileIntoBankNonDestructive === "function") {
        mergeProfileIntoBankNonDestructive(rawP);
        mergedProfCnt++;
      }
    });
  }

  const targetMaxCh = [256, 512, 1024, 2048].includes(Number(tpl.maxCh)) ? Number(tpl.maxCh) : state.maxCh;
  if (targetMaxCh > state.maxCh) state.maxCh = targetMaxCh;

  const newFx = tpl.fx.slice(0, MAX_FIXTURES).map((fItem, i) => sanitizeFixture(fItem, i, state.maxCh, state.stage));
  state.fx = newFx;
  if (tpl.ptLimit && typeof tpl.ptLimit === "object") {
    state.ptLimit = {
      enabled: !!tpl.ptLimit.enabled,
      panMin: Math.round(safeNum(tpl.ptLimit.panMin, 0, 127, 20)),
      panMax: Math.round(safeNum(tpl.ptLimit.panMax, 128, 255, 235)),
      tiltMin: Math.round(safeNum(tpl.ptLimit.tiltMin, 0, 127, 25)),
      tiltMax: Math.round(safeNum(tpl.ptLimit.tiltMax, 128, 255, 220))
    };
  }
  // Selaraskan panjang array state di Cue / CueBank secara aman agar tidak out-of-bounds
  const resizeArr = (arr) => {
    if (!Array.isArray(arr)) return;
    while (arr.length < newFx.length) arr.push(makeFixtureState(newFx[arr.length]));
    if (arr.length > newFx.length) arr.length = newFx.length;
  };
  state.cues.forEach((q) => resizeArr(q.state));
  state.cueBanks.forEach((bk) => bk.buttons.forEach((btn) => btn.steps.forEach((step) => resizeArr(step.state))));
  cueDraftSteps.forEach((step) => resizeArr(step.state));

  sel = new Set([0]);
  ensureProfileBankIntegrity();
  renderedFaderMode = "";
  rebuild3D(); syncMasterBarUI(); syncSelectionUI(); syncFadersAndRig(); renderProfileEditor(); renderTestRawUI(); renderDMX(true); sendFailsafeConfigToEsp32(); persist(true);
  if (typeof syncRigProUI === "function") syncRigProUI();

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
  const backup = JSON.parse(JSON.stringify({ fx: state.fx, cues: state.cues, cueBanks: state.cueBanks }));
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
  state.fx = nextFx; state.cues = []; state.cueBanks.forEach((bk) => { bk.buttons = []; });
  cueDraftSteps = []; if (typeof renderCueDraftUI === "function") renderCueDraftUI();
  autoPatchDmx("block16");
  sel = new Set([0]);
  rebuild3D(); syncSelectionUI(); syncFadersAndRig(); syncPatternUI(); renderCueList(); renderTestRawUI(); persist(true);

  showToast(`Preset diterapkan (${nextFx.length} lampu, Blok 16 Ch).`, "ok", () => {
    state.fx = backup.fx; state.cues = backup.cues; state.cueBanks = backup.cueBanks; sel = new Set([0]);
    rebuild3D(); syncSelectionUI(); syncFadersAndRig(); renderCueList(); renderTestRawUI(); markDmxDirty(); persist(true);
  });
}

function buildExportText(format) {
  if (format === "json") {
    return JSON.stringify({ app: "previs3d", brand: "Zaskia3D by Ipnu", v: 7, ...state }, null, 2);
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
  let parsed;
  try { parsed = JSON.parse(rawText); } catch (err) { return { ok: false, msg: "Teks bukan JSON yang valid." }; }
  if (!parsed || parsed.app !== "previs3d") return { ok: false, msg: 'Bukan file proyek Zaskia3D / Previs Lampu 3D.' };
  const clean = sanitizeProjectData(parsed);
  if (!clean) return { ok: false, msg: "Data lampu di dalam JSON kosong atau rusak." };

  stopPlayback(false, false); cueDraftSteps = []; if (typeof renderCueDraftUI === "function") renderCueDraftUI(); if (typeof clearEditStepPreview === "function") clearEditStepPreview(); if (typeof mixerGuide !== "undefined" && mixerGuide.open && typeof closeMixerGuideModal === "function") closeMixerGuideModal(); if (typeof stopAllFxAndChase === "function") stopAllFxAndChase(true); else { patTargets = null; parPatActive = false; strobePatActive = false; chaseRunning = false; } undoStack = []; redoStack = [];
  state = clean; sel = new Set([0]);
  renderedFaderMode = "";
  rebuildStageEnvironment(); rebuild3D(); renderColorSwatches(); renderPresetLibraryUI(); renderProfileEditor();
  syncMasterBarUI(); syncSelectionUI(); syncFadersAndRig(); syncPatternUI(); syncChaseUI();
  liveOverride.look = null; liveOverride.color = null; liveOverride.optics = { gobo: null, prism: null, spin: false, frost: null, strobe: null }; liveBuskBlend = null; lookRecMode = false; if (typeof resetGroupSubDims === 'function') resetGroupSubDims(false);
  loadMicConfigIntoRuntime(); syncMicBeatUI(); syncLiveOverrideUI();
  if (typeof syncAllActiveEq16Filters === "function") syncAllActiveEq16Filters(); if (typeof syncEq16ControlsUI === "function") syncEq16ControlsUI(); syncAiDirectorUI(); syncAiGenUI();
  renderPalettes(); renderAutoShowTimeline(); renderTestRawUI(); syncUndoButtons(); renderCueList(); renderCustomBoard(); renderDMX(true); persist(true);
  const totalBtns = state.cueBanks.reduce((a, b) => a + b.buttons.length, 0);
  return { ok: true, msg: `Berhasil diimpor: ${state.fx.length} lampu, ${totalBtns} tombol cue.` };
}

function applyPosPalette(pal) {
  const beams = Array.from(sel).filter((i) => state.fx[i] && state.fx[i].type === "beam").sort((a, b) => state.fx[a].x - state.fx[b].x);
  const targets = beams.length ? beams : getBeamIndicesSorted();
  if (!targets.length) { showToast("Tidak ada Beam untuk Palette Posisi.", "warn"); return; }

  pushUndo(); stopPlayback(false);
  const mapTo = new Map();
  if (pal.preset) {
    const n = targets.length;
    const halfW = state.stage.width / 2, halfD = state.stage.depth / 2;
    const deckH = clamp(Number((state.stage && state.stage.deckH) || 0), 0, 1.5);
    const tgtY = state.aimY + deckH;
    targets.forEach((idx, rank) => {
      const f = Object.assign({}, state.fx[idx]);
      const norm = n > 1 ? (rank / (n - 1)) * 2 - 1 : 0;
      if (pal.preset === "center") aimFixtureAtPoint(f, 0, tgtY, 0);
      else if (pal.preset === "fan") aimFixtureAtPoint(f, norm * (halfW * 0.9), tgtY, halfD * 0.35);
      else if (pal.preset === "cross") aimFixtureAtPoint(f, -norm * (halfW * 0.78), tgtY, halfD * 0.25);
      else if (pal.preset === "audience") aimFixtureAtPoint(f, f.x * 0.45, Math.max(1.2, state.aimY) + deckH, halfD + 1.5);
      else if (pal.preset === "sky") aimFixtureAtPoint(f, f.x * 0.7, state.stage.trussH + 3.2, halfD + 3.5);
      mapTo.set(idx, { pan: f.pan, tilt: f.tilt });
    });
  } else if (Array.isArray(pal.values) && pal.values.length) {
    targets.forEach((idx, k) => {
      const saved = pal.values[idx] || pal.values[k % pal.values.length];
      if (saved) mapTo.set(idx, { pan: safeNum(saved.pan, 0, 255, state.fx[idx].pan), tilt: safeNum(saved.tilt, 0, 255, state.fx[idx].tilt) });
    });
  }
  transitionFixturesTo(mapTo);
}

function applyColPalette(pal) {
  pushUndo(); stopPlayback(false);
  sel.forEach((idx) => {
    const f = state.fx[idx];
    if (!f) return;
    const perFx = Array.isArray(pal.perFx) ? pal.perFx[idx] : null;
    if (f.type === "beam") {
      if (perFx) f.col = safeNum(perFx.col, 0, 255, f.col);
      else if (Array.isArray(pal.rgbw)) f.col = rgbToNearestBeamWheelDmx(pal.rgbw[0], pal.rgbw[1], pal.rgbw[2], getFixtureProfile(f));
      else f.col = safeNum(pal.col, 0, 255, f.col);
    }
    else {
      const rgbw = (perFx && perFx.rgbw) ? perFx.rgbw : (pal.rgbw || [255, 255, 255, 0]);
      f.r = safeNum(rgbw[0], 0, 255, 255); f.g = safeNum(rgbw[1], 0, 255, 255); f.b = safeNum(rgbw[2], 0, 255, 255);
      if (f.type === "par" || f.type === "strobe") f.w = safeNum(rgbw[3], 0, 255, 0);
    }
  });
  syncFadersAndRig(); markDmxDirty(); persist();
}

function renderPalettes() {
  const posHost = $("#posPaletteList"), colHost = $("#colPaletteList");
  if (!posHost || !colHost) return;
  posHost.innerHTML = '<span class="text-[10px] font-bold t-mute uppercase w-11 shrink-0">Posisi:</span>';
  state.palettes.pos.forEach((pal, idx) => {
    const wrap = document.createElement("span");
    wrap.className = "inline-flex items-center rounded-lg overflow-hidden border t-line";
    const b = document.createElement("button");
    b.className = "btn btn-xs border-0 rounded-none"; b.textContent = pal.name;
    b.dataset.pinKey = "pospal:" + idx;
    b.dataset.pinLabel = "Posisi: " + pal.name;
    b.onclick = () => applyPosPalette(pal);
    wrap.appendChild(b);
    if (!pal.preset) {
      const del = document.createElement("button");
      del.className = "btn btn-xs border-0 rounded-none px-1.5 t-mute"; del.textContent = "×";
      del.onclick = () => { pushUndo(); state.palettes.pos.splice(idx, 1); renderPalettes(); persist(); };
      wrap.appendChild(del);
    }
    posHost.appendChild(wrap);
  });

  colHost.innerHTML = '<span class="text-[10px] font-bold t-mute uppercase w-11 shrink-0">Warna:</span>';
  state.palettes.col.forEach((pal, idx) => {
    const wrap = document.createElement("span");
    wrap.className = "inline-flex items-center rounded-lg overflow-hidden border t-line";
    const b = document.createElement("button");
    b.className = "btn btn-xs border-0 rounded-none";
    b.dataset.pinKey = "colpal:" + idx;
    b.dataset.pinLabel = "Warna: " + pal.name;
    const rgb = pal.rgbw || [255, 255, 255];
    const dot = document.createElement("span");
    dot.style.cssText = `width:8px;height:8px;border-radius:999px;background:rgb(${rgb[0]},${rgb[1]},${rgb[2]});border:1px solid rgba(0,0,0,0.3)`;
    const sp = document.createElement("span"); sp.textContent = pal.name;
    b.append(dot, sp); b.onclick = () => applyColPalette(pal);
    wrap.appendChild(b);
    if (idx >= 4) {
      const del = document.createElement("button");
      del.className = "btn btn-xs border-0 rounded-none px-1.5 t-mute"; del.textContent = "×";
      del.onclick = () => { pushUndo(); state.palettes.col.splice(idx, 1); renderPalettes(); persist(); };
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
    ctx.fillText(`X:${f.x.toFixed(1)}m Y:${f.y.toFixed(1)}m Z:${f.z.toFixed(1)}m · Yaw ${f.baseYaw}°`, tabX + 14, rowY + 14);
    rowY += rowStep;
  });
}

