"use strict";
/* Zaskia3D — ency/13-dmx.js: Grup Tab DMX Pro, ESP32 v7.9 & Folder Zaskia3D (15 kartu) */
registerEncyGroup([
  {
    id: "dmx_artnet_bg", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "Art-Net DMX (Auto-Start · Native Minimize BG · 2048 Ch)",
    aliases: "tab dmx artnet output auto start plug use ip target esp32 192.168.4.1 universe 2048 1024 512 256 background service minimize wakelock",
    front: "Mengatur koneksi UDP Art-Net ([[c:192.168.4.1 : 6454]]), sakelar [[a:⚡ Auto-Start Art-Net]] (*plug & use* seperti mixer fisik), batas hingga [[c:2048 Ch (4 Universe)]], serta [[g:Native Ring Buffer BG]].",
    when: "Nyalakan [[a:⚡ Auto-Start Art-Net]] saat hari H agar Art-Net langsung hidup begitu Zaskia3D dibuka tanpa perlu tekan tombol manual.",
    effect: "Saat aplikasi di-minimize atau layar dikunci lebih dari 30 detik, [[g:thread Java native]] di Android otomatis memutar ulang rekaman ring buffer frame Cue/FX di [[c:35 Hz]] sehingga lampu tetap bergerak mulus tanpa terhenti.",
    safety: "Pastikan izin [[a:Notifikasi]] & [[a:Abaikan Optimasi Baterai]] sudah aktif di [[a:Tab Indikator → 🔐 Izin Aplikasi]] agar OS tidak mematikan service latar belakang.",
    related: ["dmx_failsafe", "ind_perms", "m_artnet_quick"]
  },
  {
    id: "dmx_failsafe", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "🛡 Failsafe ESP32 v7.9 (Hold · Replay Buffer · Sync Sweep)",
    aliases: "tab dmx failsafe esp32 v7.9 hold last look replay loop buffer sync safe sweep wifi putus stop resmi 0xff",
    front: "3 pilihan mode pengaman di dalam firmware ESP32 v7.9 jika Wi-Fi HP terputus melewati batas detik: [[a:Replay Loop Buffer]], [[a:Hold Last Look]], atau [[a:Sync Safe Sweep]].",
    when: "Pakai [[a:Replay Loop Buffer]] (default) agar gerakan Cue tetap kompak saat putus, atau [[a:Hold Last Look]] jika ingin semua lampu langsung diam rapi.",
    effect: "[[a:Replay Loop Buffer]] merekam ~4.8 detik terakhir (48 frame × 512 Ch) di RAM ESP32 lalu memutarnya ulang bolak-balik halus 40 Hz. [[a:Sync Safe Sweep]] mengayunkan semua Beam serempak dengan 1 fase bersama.",
    safety: "Menekan [[a:■ Stop Art-Net]] selalu mengirim kode [[c:Stop Resmi (0xFF)]] sehingga ESP32 patuh langsung mendiamkan lampu dan mengosongkan buffer.",
    related: ["dmx_artnet_bg", "dmx_esp32_ota", "rig_limiter"]
  },
  {
    id: "dmx_patch_map", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "🗺 Visual DMX Patch Map, Auto-Patch 4 Mode & 💡 Kedip Cek Unit",
    aliases: "tab dmx visual patch map peta blok alamat auto patch blok 16 32 pisah tipe rapat kedip cek unit identify",
    front: "Peta visual blok alamat per Universe ([[c:256 / 512 / 1024 / 2048 Ch]]) untuk melihat celah kosong, sorotan merah bentrok, ubah alamat cepat, dan [[a:💡 Kedip 2 dtk]].",
    when: "Saat menata alamat DMX banyak lampu atau memastikan alamat di bodi lampu fisik sudah sesuai urutan panggung.",
    effect: "Tersedia [[a:Auto-Patch 4 Mode]]: [[c:Blok 16]] (1,17,33...), [[c:Blok 32]] (ideal 20CH Lunar), [[c:Pisah Tipe]] (Beam 1+ · Par 129+ · Strobe 193+), dan [[c:Rapat]]. Ketuk blok unit [[c:L1–Ln]] lalu tekan [[a:💡 Kedip 2 dtk]] untuk mengedipkan lampu fisiknya.",
    safety: "Alamat di atas 512 otomatis menampilkan [[c:Universe + Alamat Lokal 1–512]] (misal `U2:017`) agar langsung cocok dengan layar LCD lampu.",
    related: ["dmx_autopatch_table", "dmx_dip_switch", "dmx_monitor"]
  },
  {
    id: "dmx_monitor", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "📊 Monitor Live Cerdas & 🅿 DMX Channel Park / Lock",
    aliases: "tab dmx monitor live cerdas label fungsi filter aktif terpasang dmx channel park lock kunci hazer lampu kerja kebal blackout",
    front: "Menampilkan angka DMX [[c:0–255]] real-time lengkap dengan label fungsi ([[c:L1 Dim / Pan / Col]]), filter cepat, serta [[a:🅿 DMX Channel Park]] per channel.",
    when: "Saat memeriksa sinyal keluar, atau ingin mengunci 1 channel fisik (seperti [[a:mesin asap / hazer]] atau [[a:lampu kerja panggung]]) agar tetap menyala terus.",
    effect: "Ketuk kotak channel mana saja untuk membuka pop-up [[a:🅿 Park]] lalu kunci di angka [[c:0–255]]. Channel yang di-Park [[g:kebal dari Cue, FX, maupun BLACKOUT]] sementara pertunjukan lain tetap berjalan normal.",
    safety: "Saat ada channel yang diparkir, muncul lencana merah [[r:🅿 DMX PARK]] di HUD 3D dan baris lepas cepat [[r:✕]] di [[a:Tab Indikator → Radar Prioritas Layer]].",
    related: ["ind_layers", "dmx_patch_map", "tst_raw"]
  },
  {
    id: "dmx_dip_switch", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "🎛 Kalkulator DIP Switch 9-Pin (1–2048 Ch)",
    aliases: "tab dmx kalkulator dip switch 9 pin sakelar biner alamat par led strobe lama 1 2 4 8 16 32 64 128 256",
    front: "Menampilkan posisi sakelar kecil ([[c:Pin 1–9]]) secara visual untuk lampu Par LED, Strobo, atau Beam lama yang belum punya layar LCD angka.",
    when: "Saat menyetel alamat DMX fisik di lapangan pada lampu yang masih menggunakan sakelar DIP switch.",
    effect: "Cukup pilih nomor lampu ([[c:L1–Ln]]) atau ketik alamat angka manual di sub-tab [[a:📋 Tabel & DIP]] — pin yang harus dinaikkan ([[g:ON]]) langsung menyala hijau lengkap dengan daftar angkanya.",
    safety: "Untuk alamat di atas 512 (Universe 2–4), kalkulator otomatis mengonversi ke alamat lokal [[c:1–512]] sesuai standar DMX512.",
    related: ["dmx_patch_map", "dmx_autopatch_table"]
  },
  {
    id: "dmx_library_import", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "📦 Impor Merge Anti-Timpa & Ekspor Preset Per-Tipe",
    aliases: "tab dmx library preset impor import ekspor export per tipe beam par strobe merge anti timpa r20 qxf json folder preset",
    front: "Mengekspor preset terpisah per tipe ([[c:Beam / Par LED / Strobe / Semua]]) dan mengimpor banyak file [[c:.json / .r20 / .qxf]] dengan sistem [[g:Merge Anti-Timpa]].",
    when: "Saat kamu ingin mengimpor paket Beam lalu lanjut mengimpor Par LED atau Strobe tanpa khawatir preset sebelumnya ikut tertimpa atau terhapus.",
    effect: "Buka sub-tab [[a:📦 Impor & Ekspor Preset]]. Pilih cakupan ekspor untuk menyimpan 1 file paket ke [[c:Documents/Zaskia3D/Preset/]]. Saat impor, gunakan filter [[c:Auto / Beam / Par / Strobe]] dan boleh pilih beberapa file sekaligus.",
    safety: "Impor hanya menambah atau memperbarui profil custom bernama sama; [[g:profil bawaan dan preset tipe lain dijamin tetap utuh 100%]].",
    related: ["dmx_profile_editor", "rig_profile_autoconv", "tst_live_mapper"]
  },
  {
    id: "dmx_profile_editor", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "⚙ Editor Profil per Merek & Profil Raw 16CH (Direct Mixer)",
    aliases: "tab dmx editor profil kalibrasi shutter channel offset dim 255 lock auto nudge soft strobe locate color wheel raw 16ch direct mixer disco 240",
    front: "Pengaturan lengkap profil tiap merek (Hardware, Shutter, Offset, lipatan [[a:Locate]] & [[a:Color Wheel]]) ditambah profil bawaan [[a:Raw 16CH (Direct Mixer)]].",
    when: "Saat menyesuaikan profil Redsun/Lunar/Par/Strobo, atau kedatangan lampu pinjaman tanpa buku manual dan ingin langsung geser fader Ch 1–16 ala mixer fisik.",
    effect: "Pilih profil [[a:Raw 16CH (Direct Mixer)]] di tipe Par/Raw16 untuk mengubah fader lampu itu menjadi [[c:16 fader langsung 0–255]] (bisa direkam ke Cue & kebal Look/AI). Tombol [[a:+ Duplikat]], [[a:Pakai di Pilihan]], dan [[r:🗑 Hapus]] kini menyatu rapi di 1 tempat.",
    safety: "Isi [[c:0]] pada kolom channel yang tidak dimiliki lampu agar tidak mengirim sinyal kosong. Profil bawaan tidak dapat terhapus.",
    related: ["dmx_library_import", "sol_reset_color", "fd_locate"]
  },
  {
    id: "dmx_autopatch_table", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "Batas Konsol (256 · 512 · 1024 · 2048 Ch) & Tabel DMX",
    aliases: "tab dmx batas konsol 256 512 1024 2048 ch universe tabel dmx salin teks",
    front: "Memilih kapasitas universe konsol mulai dari [[c:256 Ch]] hingga [[c:2048 Ch (4 Universe)]] dan melihat/menyalin tabel DMX lengkap per Cue.",
    when: "Gunakan [[c:256 / 512 Ch]] untuk 1 box ESP32 single-XLR, dan naikkan ke [[c:1024 / 2048 Ch]] saat memakai node Dual-XLR atau multi-node lewat Router.",
    effect: "Aplikasi otomatis hanya mengirim paket Art-Net untuk universe yang terpakai (0% beban ekstra saat masih memakai 256/512 Ch). Tabel DMX menampilkan kolom [[c:U:Ch]] otomatis jika melewati 512.",
    safety: "Selalu pastikan lencana di Bar Status DMX Atas berwarna [[g:hijau (✓ Rapi)]] sebelum menyamakan alamat di lampu fisik.",
    related: ["dmx_patch_map", "dmx_dip_switch", "setup_2"]
  },
  {
    id: "dmx_folder_io", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "📁 Folder Proyek, Backup 1-Klik & Lipatan Reset Pabrik",
    aliases: "tab dmx folder documents zaskia3d proyek ekspor impor json csv lembar cue teks backup reset pabrik 5 detik",
    front: "Menyimpan dan memuat ulang cadangan proyek lengkap ([[c:JSON]]), tabel [[c:CSV]], atau lembar Cue ([[c:TXT]]) langsung ke [[c:Documents/Zaskia3D/Proyek/]].",
    when: "Untuk membackup setelan panggung atau memindahkan seluruh setup ke HP kru lain.",
    effect: "Tombol [[a:⬇ Simpan]] dan [[a:📋 Salin]] kini otomatis mengambil data terbaru dalam 1 klik tanpa harus menekan pratinjau teks dulu. Tombol [[r:Reset Universal 5 Detik]] dilipat aman di bagian bawah kartu.",
    safety: "File JSON [[g:kompatibel dari v1 sampai v7.9]] termasuk profil multi-merek, Custom Looks, Grup, Cue, Custom, dan Memori AI.",
    related: ["ind_reset", "dmx_library_import", "rig_stage_preset"]
  },
  {
    id: "dmx_esp32_tx_ch", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "📶 Daya Pancar (TX Power), Kanal Wi-Fi & Latensi RTT (ms)",
    aliases: "tab dmx esp32 tx power daya pancar default 19.5 17 15 11 dbm kanal wifi channel 1 6 11 ht20 sinyal rssi rtt ms latensi",
    front: "Mengatur kekuatan pancar Wi-Fi ESP32 ([[c:5 mode]]), [[c:Kanal Wi-Fi (1/6/11)]], serta memantau sinyal [[c:RSSI]] bersama [[a:latensi RTT (ms)]] secara langsung.",
    when: "Saat cek kesehatan sinyal panggung sebelum acara — [[g:RTT di bawah 15 ms]] menandakan koneksi sangat lancar.",
    effect: "Pilihan TX: [[a:Default]], [[a:19.5 dBm]], [[a:17.0 dBm]], [[a:15.0 dBm]], dan [[a:11.0 dBm]]. Mengubah TX Power berlaku instan tanpa putus Wi-Fi; mengubah Kanal me-restart AP ~1.5 detik.",
    safety: "Seluruh setelan tersimpan permanen di memori NVS ESP32 dan [[g:ikut terkunci saat Live Lock aktif]].",
    related: ["dmx_esp32_brownout", "ind_esp32_pro", "sol_wifi_weak"]
  },
  {
    id: "dmx_esp32_brownout", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "⚡ Deteksi & Pengaman Anti-Bootloop Brownout ESP32",
    aliases: "tab dmx esp32 brownout tegangan drop restart sendiri power bank kabel usb auto turun tx power elco kapasitor",
    front: "Mendeteksi otomatis jika ESP32 sempat restart karena suplai daya 5V drop ([[r:BROWNOUT]]) dan langsung menurunkan [[a:TX Power 1 tingkat]] agar tidak bootloop.",
    when: "Saat memakai mode [[c:19.5 dBm]] atau power bank/kabel USB tipis yang tegangannya drop saat Wi-Fi memancar penuh.",
    effect: "ESP32 otomatis menurunkan TX ([[c:19.5 → 17.0 → 15.0 → Default]]) dan menampilkan peringatan merah di Tab DMX, Tab Indikator, dan Log Kejadian.",
    safety: "Pasang kapasitor elco [[c:470–1000µF]] paralel keramik [[c:100nF]] di pin 5V–GND ESP32 atau pakai mode [[g:17.0 / 15.0 dBm]].",
    related: ["dmx_esp32_tx_ch", "ind_esp32_pro", "sol_wifi_weak"]
  },
  {
    id: "dmx_esp32_dualwifi", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "🌐 Mode Dual Wi-Fi (AP Langsung vs Router + Auto-Fallback)",
    aliases: "tab dmx esp32 dual wifi mode ap langsung hotspot router panggung sta station fallback 8 detik lapangan luas",
    front: "Memungkinkan ESP32 berjalan sebagai [[a:Hotspot AP Mandiri]] (default) atau menumpang [[a:Router Wi-Fi Panggung]] untuk jangkauan luas & multi-node 2048 Ch.",
    when: "Gunakan [[a:AP Langsung]] untuk panggung standar; gunakan [[a:Router (STA)]] saat panggung lapangan besar atau memakai lebih dari 1 box Art-Net.",
    effect: "Pada mode Router, ESP32 mencoba konek selama [[c:8 detik]]. Jika gagal, ESP32 [[g:otomatis kembali ke AP Zaskia lighting]] (Fallback AP).",
    safety: "Auto-Fallback 8 detik menjamin ESP32 tidak pernah mati kutu walau router panggung lupa dinyalakan.",
    related: ["dmx_esp32_ssid_boot", "dmx_esp32_tx_ch", "dmx_artnet_bg"]
  },
  {
    id: "dmx_esp32_ssid_boot", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "🔒 Ganti SSID/Sandi, Hidden SSID & Reset Fisik BOOT 5 dtk",
    aliases: "tab dmx esp32 ganti ssid nama wifi sandi password hidden tersembunyi reset fisik tombol boot gpio 0 5 detik lupa sandi",
    front: "Mengamankan jaringan ESP32 dari penonton iseng dengan mengganti nama/sandi atau [[a:Hidden SSID]], plus tombol [[a:Reset Fisik BOOT 5 dtk]] anti-terkunci.",
    when: "Saat acara ramai penonton atau saat lupa sandi Wi-Fi ESP32 yang pernah diubah.",
    effect: "Ubah SSID/Sandi (min [[c:8 karakter]]) atau centang [[a:Hidden SSID]] lalu tekan [[a:💾 Simpan ke ESP32]]. Tahan tombol fisik [[a:BOOT (GPIO 0)]] di ESP32 selama [[c:5 detik]] untuk reset pabrik.",
    safety: "Reset BOOT 5 detik mengembalikan ESP32 ke [[c:Zaskia lighting]] / [[c:zaskialighting]] / [[c:Ch 6]] / [[c:TX Default]] tanpa perlu komputer.",
    related: ["dmx_esp32_dualwifi", "dmx_esp32_tx_ch"]
  },
  {
    id: "dmx_esp32_timing", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "⏱ Mode Timing DMX Out (Standar 40Hz vs Aman Lampu Rewel)",
    aliases: "tab dmx esp32 timing dmx out standar 40hz aman lampu rewel 25hz break panjang mab kedip acak flicker",
    front: "Mengatur kecepatan dan jeda *BREAK/MAB* keluaran DMX512 dari ESP32 agar cocok untuk lampu cepat maupun lampu pinjaman yang sensitif.",
    when: "Pakai [[a:Standar (~40 Hz)]] untuk harian; pindah ke [[a:Aman Rewel (25 Hz)]] jika ada lampu yang berkedip acak (*flicker*).",
    effect: "Mode Aman memanjangkan sinyal [[c:DMX BREAK (~156 µs)]] dan jarak frame jadi [[c:40 ms]] agar chip penerima DMX yang lambat membaca data dengan bersih.",
    safety: "Berlaku instan tanpa memutus Wi-Fi dan tersimpan permanen di NVS ESP32.",
    related: ["dmx_artnet_bg", "dmx_esp32_tx_ch", "sol_scan"]
  },
  {
    id: "dmx_esp32_ota", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "📦 Update Firmware ESP32 via Wi-Fi (OTA · Tanpa Bongkar Box)",
    aliases: "tab dmx esp32 ota update firmware wifi tanpa kabel usb tanpa bongkar box bin browser http update v7.9",
    front: "Memperbarui firmware ESP32 (seperti ke [[c:v7.9]] untuk 3 Mode Failsafe) cukup dengan mengunggah file [[c:.ino.bin]] lewat Wi-Fi tanpa bongkar box.",
    when: "Saat ingin memperbarui firmware ESP32 setelah box sudah disolder permanen.",
    effect: "Tekan [[a:📦 OTA Wi-Fi: OFF → ON]] di Tab DMX → ESP32 Pro, lalu tekan [[a:🌐 Buka Halaman OTA]]. Pilih file [[c:esp32_artnet_node.ino.bin]] (bukan `.merged.bin`), unggah, lalu ESP32 restart otomatis.",
    safety: "[[r:Default selalu OFF saat boot/live]] (0% beban). Pastikan OTA kembali [[g:OFF]] sebelum acara mulai dan jangan cabut listrik saat upload.",
    related: ["dmx_failsafe", "ind_esp32_pro", "dmx_artnet_bg"]
  }
]);
