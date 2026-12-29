# GEMINI.md — Aturan Arsitektur & Alur Kerja AI (Zaskia3D)

Dokumen ini adalah panduan permanen untuk setiap sesi ngoding AI di proyek **Zaskia3D**. Peta fungsi, skema `state`, ID DOM, dan method native selalu diperbarui otomatis di **`ZASKIA3D_CONTRACTS.md`** (bukan manual).

## 1. Alur Kerja AI Wajib (Hemat Token & Anti-Halusinasi)
1. **Baca kontrak dulu:** Selalu baca `ZASKIA3D_CONTRACTS.md` (terutama Bagian 0 `// GUARD:` dan Bagian 1 `state`) sebelum membuka file kode mana pun.
2. **Jangan baca file raksasa secara utuh:** Untuk file > 1.000 baris (`02`, `03`, `04`, `05`, `06`, `07`, `08`, `09`, `10`, `11`, `12b`, `13`, `14`, `17`, `18`, `19`, `www/index.html`), ambil potongan spesifik saja lewat CLI:
   - Tarik 1 fungsi: `node scripts/gen-contracts.js --fn <namaFungsi>`
   - Cek ID DOM per panel: `node scripts/gen-contracts.js --dom <panelId atau keyword>`
   - Intip 1 modul: `node scripts/gen-contracts.js --list <namaFile>`
3. **File terlarang dibuka tanpa izin:** Jangan buka atau edit `www/js/ency/01..13.js` (111 kartu data statis) kecuali user secara eksplisit meminta mengedit isi kartu ensiklopedia.
4. **Verifikasi wajib setelah edit:** Setiap selesai mengubah file JS, wajib jalankan:
   ```bash
   node --check www/js/*.js && node scripts/gen-contracts.js
   ```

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
- **Locking 3-Mode (`10-rig-preset-io.js:setLockMode`):** `lockMode` (`"off"` | `"partial"` | `"full"`) selalu sinkron dengan boolean `liveLocked = (lockMode !== "off")`. Mode `"partial"` mengizinkan Live/Cue/Mixer, Custom Interactive Widgets, transport Super Scene (`Play/Pause/Stop/Scrub`), dan busking USB MIDI, tetapi memblokir seluruh aksi edit, Waypoint XY Phaser, struktur/drag/trim Super Scene, One-Click Mapping Mode, & Gate A `testRaw`; mode `"full"` memasang overlay layar penuh (`#fullScreenLockOverlay`, tahan 1.5 dtk untuk buka) dan memblokir seluruh input sentuh, Keyboard, & MIDI sambil timeline/Cue/Art-Net yang sedang berjalan tetap berputar mulus.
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
