# GEMINI.md — Aturan Arsitektur & Alur Kerja AI (Zaskia3D)

Dokumen ini adalah panduan permanen untuk setiap sesi ngoding AI di proyek **Zaskia3D**. Kontrak inti (daftar `// GUARD:`, skema `state`, DOM/Native/ESP32/Storage, dan indeks modul ringkas) selalu diperbarui otomatis di **`ZASKIA3D_CONTRACTS.md`** (bukan manual).

## 1. Alur Kerja AI Wajib (Hemat Token & Anti-Halusinasi)
1. **Baca kontrak inti dulu:** Selalu baca `ZASKIA3D_CONTRACTS.md` (Bagian 0 `// GUARD:`, Bagian 1 `state` & Sub-Skema Factory, Bagian 2 DOM/Native/ESP32/Storage, dan Bagian 3 Indeks Modul ringkas) sebelum membuka file kode mana pun.
2. **Jangan baca file raksasa secara utuh — tarik detail on-demand:** Untuk file > 1.000 baris (`02`, `03`, `04`, `05`, `06`, `07`, `08`, `09`, `10`, `11`, `12b`, `12g`, `13`, `14`, `17`, `18`, `19`, `www/index.html`), ambil potongan fungsi/simbol/pemanggil spesifik saja lewat:
   - **CLI `scripts/gen-contracts.js`:**
     - Intip 1 modul lengkap: `node scripts/gen-contracts.js --list <namaFile>`
     - Cari simbol/doc lintas modul: `node scripts/gen-contracts.js --find <keyword>`
     - Tarik 1 fungsi: `node scripts/gen-contracts.js --fn <namaFungsi>`
     - Cek ID DOM per panel: `node scripts/gen-contracts.js --dom <panelId atau keyword>`
     - Cek pemanggil fungsi global lintas file: `node scripts/gen-contracts.js --callers <simbol>`
     - Arsip katalog penuh (opsional): `node scripts/gen-contracts.js --full --out <path>`
   - **Knowledge graph `graphify`:** `graphify query`, `graphify explain`, `graphify path`, `graphify outline`, `graphify callers` (lihat aturan lengkap di `.agents/rules/graphify.md`).
3. **File terlarang dibuka tanpa izin:** Jangan buka atau edit `www/js/ency/01..13.js` (111 kartu data statis) kecuali user secara eksplisit meminta mengedit isi kartu ensiklopedia.
4. **Verifikasi wajib setelah edit:** Setiap selesai mengubah file JS, wajib jalankan:
   ```bash
   node --check www/js/*.js && node scripts/test-engine.js && node scripts/gen-contracts.js && graphify update .
   ```
   *(Menjaga sintaks JS, uji engine, `ZASKIA3D_CONTRACTS.md`, dan `graphify-out/graph.json` langsung sinkron sebelum `git commit`; git hook tetap aktif otomatis sebagai jaring pengaman saat commit/checkout/merge/rebase.)*

## 2. Arsitektur Global & Konvensi Kode
- **Classic Non-Module Scripts:** Seluruh `www/js/01..23.js` (termasuk pecahan state `01a..01d`, UI `12a..12g`, events/boot `15a..15e`, modul Pro v14.0.0 `17..21`, USB MIDI & One-Click Mapping `22-midi-mapping.js` v15.0.0 Fase 2, serta Super Scene Multi-Track Timeline `23-super-scene.js` v15.0.0 Fase 3) + `ency/01..14.js` dimuat berurutan via `<script>` biasa di `www/index.html` dan berbagi **global scope**.
  - **Dilarang** memakai `import`/`export` ES Module.
  - **Tanpa namespace `window.Z3D`:** String `Z3D` hanya dipakai sebagai *magic header* paket UDP ESP32 (`Z3DFSCFG`, `Z3DPING!`, `Z3DWIFIC`, `Z3DSTAT1`).
- **Entry Point (`window.onload`):** Dipegang oleh `15e-events-system-boot.js`. **Dilarang** menulis `window.onload = ...` di file lain. Untuk modul baru, gunakan IIFE `(function(){ ... })();` + `window.addEventListener("load", ...)` agar tidak menimpa boot utama atau bentrok variabel global.
- **UI Baru & RAM WebView:** Pertahankan pola *lazy-mount / zero-RAM unmount* untuk overlay berat (seperti Studio Edit 3D, Ensiklopedia, Keyboard Tester), RAM-only `Float32Array` untuk audio waveform (`23-super-scene.js`, 0 byte ke `state`/`localStorage`), dan *zero-allocation loop* di `03-stage3d.js`, `04-dmx-layers.js`, `18-phasers.js` (Curve + Visual XY Path), `19-pixel-mapper.js`, `20-scene-master.js`, `22-midi-mapping.js` (incoming MIDI + CC coalescing + delta LED feedback), serta `23-super-scene.js` (`tickSuperScene`).

## 3. Aturan Inti Engine DMX, Audio & Hardware (Dilarang Dilanggar)
- **6-Layer Non-Destructive Stack (`04-dmx-layers.js:computeEffectiveFixtureOutput`):**
  `L0 Fader (state.fx)` -> `L1 FX/Chase` -> `L1.5 AI Director` -> `L2 Cue (multi-slot + MIB + Per-Scene Live Speed/Size/Phase)` -> `L3 Quick Look` -> `L4 Warna/Optik/Pump` -> `L4.5 Preview` -> `L4.75 Fixture Limits (Dimmer Floor/Ceiling O(1) LUT · diabaikan oleh Beam lockDim255 untuk Floor & di-bypass Blackout/BO Hold)` -> `L4.8-4.95 Highlight/Identify/Cal` -> `L5 Safe Beam Cmd` -> `L5.5 Momentary Impact` -> `L6 Blackout / Master / Live Mixer Rack (Scale/Limit + Mute + Hue/Sat + Group Strobe + Group Blinder via O(1) LUT)`.
  - **Aturan mutlak:** Layer live tidak boleh memutasi fader dasar `state.fx[]` maupun `state.colorRecipes`. **Layer 6 Flash & AI Drop Flash wajib menembus Blackout dan BO Hold.**
- **Locking 3-Mode (`10-rig-preset-io.js:setLockMode`):** `lockMode` (`"off"` | `"partial"` | `"full"`) selalu sinkron dengan boolean `liveLocked = (lockMode !== "off")`. Mode `"partial"` mengizinkan Live/Cue/Mixer, Custom Interactive Widgets, Popover Menu Header `☰` (`#headerMenuPopover`), lipat/buka Master Bar (`#masterBarWrap`), transport Super Scene (`Play/Pause/Stop/Scrub`), dan busking USB MIDI, tetapi memblokir seluruh aksi edit, Waypoint XY Phaser, struktur/drag/trim Super Scene, One-Click Mapping Mode, & Gate A `testRaw`; mode `"full"` otomatis menutup Popover `☰`, memasang overlay layar penuh (`#fullScreenLockOverlay`, tahan 1.5 dtk untuk buka), dan memblokir seluruh input sentuh, Keyboard, & MIDI sambil timeline/Cue/Art-Net yang sedang berjalan tetap berputar mulus.
- **Header Popover `☰`, Single-Source Status Strip, 3D Split Quick Dock & Compact 3-Row Master Bar (`12a-ui-shell.js`, `03-stage3d.js`):** Header atas menampilkan 4 aksi cepat (`#btnArtNetQuick`, `#btnLiveLock`, `#btnUndo`/`#btnRedo`) + Popover `☰` (`#btnHeaderMenu` / `#headerMenuPopover`, `z-index: 48`, mencakup `#btnPause3D`, `#btnMenuQuickDock`, `#btnStage3DDaylight`, `#btnAudioBar`, `#btnOpenPlot`, `#accentToggle`, `#themeToggle`, `#fpsBadge`). **Kanvas 3D (`#stageWrap`) 0-badge** (seluruh 25 badge HUD lama + `#blindStagePill` dihapus, diganti *border glow* 2px + 1 baris tetap `#activeHoldStatusStrip` yang ramping, anti-layout-shift momentary `FLASH`/`IMPACT`, drag-guard `>8px`, keamanan `🕶 BLIND` hanya fokus `#blindControlBar` 2 baris mikro, serta `guardLiveLocked()` untuk chip edit saat Show Lock). **3D Split-Width (`#stageWidthBtn` `↔`: `100% → 58/42 → 40/60`) & Quick Action Dock (`#quickDock`, `QUICK_DOCK_KEY`)** mengadopsi pola Mirror Single-Source (0 duplikat ID via `data-dock-act`, default permanen `📷` POV Camera `.cam-preset` + katalog pin `🎯`/`🛠`/`⚡`/`🎨`/`🎬`/`🌊`, titik warna live `Int32Array` ~10fps + scroll-safe Tap/Hold `>8px`, kompensasi effective vertical FOV sementara di `fitCanvas()` tanpa mengubah `cam.r`, Auto-Full saat `2D Layout`/`Monitor`/`Edit 3D`, dan independen mekar 100% saat `pause3D` dengan pintu cadangan `◫ Dock` di `#pausedFixtureStrip` & Menu `☰`). Master Bar (`#masterBarWrap`) dipadatkan menjadi **3 baris tipis** (auto-hide `#aimHeightPreset` saat `!aimMode`) dan tetap dapat dilipat di tempat (`CARD_COLLAPSE_KEY`).
- **Studio Edit 3D Pro & Latar 3D Siang (`03-stage3d.js`, `12g-ui-stage3d.js`):** Lazy-mounted di `#stage3DOverlayHost` (`stageMode === "edit"`, diblokir saat `liveLocked`), dengan Top Bar maksimal 2 baris (`🎥 Putar`/`✋ Geser XZ`/`↕ Geser Y`, siklus kamera `FOH → Atas → Smp → 3D`, siklus pencahayaan `🌙 Gelap → 💡 Kerja → ☀️ Siang`, Undo lokal `edit3dUndoStack` maks 25 langkah tanpa mengotori `undoStack` proyek utama). Drag 3D + Magnet Auto-Snap Truss (hysteresis `<=0.48m` / `>0.62m` via `samplePointOnTruss(tr, u, out)`) + proyeksi Floating Live XYZ HUD (`#edit3dDragHud`) + 2-way slider sync (`syncEdit3DLiveSlidersInPlace`) berjalan zero-allocation in-place tanpa `rebuild3D()` selama `pointermove`. Mode `☀️ Siang` (`stage3dDaylight`, tersimpan di `STAGE3D_DAYLIGHT_KEY`, sinkron di Menu Header `☰` `#btnStage3DDaylight`, Monitor 3D `#btnMonDaylight`, & Edit 3D `#btnE3dWorklight`) memakai latar netral anti-silau `#d4dde8`, kontras truss/grid blueprint, dan `NormalBlending` in-place (0 GPU texture leak) sambil menjaga warna sorot lampu & sinar putih tetap akurat di Live Show maupun Edit 3D.
- **Single-Gate DMX (`11-artnet-dmx.js:computeLiveDmxUniverse`):**
  - **Gate A (`testRaw.active && !liveLocked`):** Bypass 100% mesin Live & DMX Park (gugur otomatis jika `liveLocked`).
  - **Gate A2 (`faderBlind`):** Tahan `blindHoldUniverse`, tetapi **Blackout & DMX Park wajib tetap menembus**.
  - **Gate A2-SM (`sceneMaster.armed` — Mutex ketat dengan `faderBlind`):** Tahan/crossfade snapshot Scene Master (`20-scene-master.js`) secara zero-allocation + hardware-safe snap untuk channel diskrit & Beam `lockDim255`, sementara **Blackout/BO Hold, Layer 6 Flash, Group Master Scale+Limit, Anti-Reset Nudge & DMX Park wajib tetap menembus**.
  - **Gate B (Live Normal):** Evaluasi 6-Layer -> Anti-Reset Auto-Nudge -> `getFixtureChannels()` -> `applyDmxParkLayer()` paling akhir.
- **Kontrak Protokol UDP 6454 (`11-artnet-dmx.js` <-> `esp32_artnet_node/esp32_artnet_node.ino`):**
  - `Art-Net\0` (530B, OpDmx `0x5000`): Byte `[13]` = Physical Flag (`0x00` Failsafe OFF, `0x80 | (halfSecs & 0x7F)` Failsafe ON, **`0xFF` Stop Resmi dikirim 3x burst jeda 18ms** agar ESP32 tidak memicu Failsafe).
  - Paket kontrol biner: `Z3DFSCFG` (peta channel Beam + Pan/Tilt limiter), `Z3DPING!`, `Z3DWIFIC`, balasan `Z3DSTAT1` (64B).
- **Android Native Bridge (`android-overlay/ArtNetPlugin.java`):**
  - Diakses via `window.Capacitor.Plugins.ArtNet` (daftar 18 method ada di `ZASKIA3D_CONTRACTS.md`). Penyimpanan file lewat Scoped Storage `Documents/Zaskia3D/{Proyek,Preset,Rig,Denah}/`.
- **Single-Owner Audio/Mic (`07-audio-mic.js`):**
  - Fitur mic wajib lewat `acquireMicOwner("ai" | "beat" | "monitor")`. Pertahankan constraint raw (AEC/NS/AGC `false`) dan `silentGain -> audioCtx.destination` agar clock audio Android WebView tidak mati.

## 4. Proteksi Data & Safety Guards
- **Komentar `// GUARD:`:** Dilarang menghapus atau mengubah logika pengaman hardware yang ditandai `// GUARD:` (terindeks otomatis di Bagian 0 `ZASKIA3D_CONTRACTS.md`) tanpa persetujuan eksplisit user.
- **Migrasi & Storage:** Setiap field baru pada `state` wajib ditangani aman di `sanitizeProjectData()` (`01d-state-sanitizer.js`) agar proyek versi lama tetap bisa dibuka. Setiap key `localStorage` baru wajib ikut dibersihkan di `performUniversalFactoryReset()` (`14-indikator.js`).
- **Build & Pipeline:** Jika menambah file JS baru, wajib daftarkan urutan `<script>`-nya di `www/index.html` dan pastikan `scripts/make-offline.js` ikut menyertakannya.
