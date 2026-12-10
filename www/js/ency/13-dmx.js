"use strict";
/* Zaskia3D — ency/13-dmx.js: Grup Tab DMX, Art-Net, ESP32 Pro & Folder Zaskia3D (13 kartu) */
registerEncyGroup([
  {
    id: "dmx_artnet_bg", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "Art-Net DMX Output, Background Service & WakeLock",
    aliases: "tab dmx artnet output ip target esp32 192.168.4.1 universe rate hz background service wakelock layar nyala",
    front: "Mengatur koneksi UDP Art-Net ([[c:192.168.4.1 : 6454]]) ke box ESP32, kecepatan kirim ([[c:25–40 Hz]]), serta [[a:WakeLock]] agar layar HP tidak mati sendiri.",
    when: "Saat konfigurasi pertama kali ke ESP32 atau jika ingin menyesuaikan kecepatan refresh DMX (default [[c:35 Hz]]).",
    effect: "Begitu dinyalakan di APK Android, [[g:Background Foreground Service]] otomatis aktif sehingga Art-Net, Pola FX, dan Cue tetap mengalir mulus walaupun kamu sempat membuka WhatsApp atau mengunci layar.",
    safety: "Koneksi default ESP32: Wi-Fi [[c:Zaskia lighting]], sandi [[c:zaskialighting]], IP [[c:192.168.4.1]], Universe [[c:0]].",
    related: ["dmx_failsafe", "m_artnet_quick", "ind_artnet"]
  },
  {
    id: "dmx_failsafe", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "🛡 Failsafe Auto-Lanjut Gerak (ESP32) & Stop Resmi",
    aliases: "tab dmx failsafe auto lanjut gerak esp32 batas putus timeout wifi putus stop resmi 0xff",
    front: "Pengaman cerdas di dalam ESP32: jika sinyal Wi-Fi dari HP tiba-tiba terputus melewati batas detik (default [[c:2.5 dtk]]), ESP32 otomatis [[g:melanjutkan ayunan terakhir]] dan menjaga warna/gobo tetap menyala.",
    when: "Aktifkan selalu saat acara Live agar panggung tidak pernah mati mendadak bila HP menjauh dari ESP32 atau terjadi gangguan Wi-Fi.",
    effect: "Aplikasi mengirim peta alamat Pan/Tilt/Dim/Shutter [[g:per masing-masing merek Beam]] secara berkala ke ESP32 tanpa perlu flash ulang firmware. Saat sinyal balik, kendali langsung mulus kembali ke HP.",
    safety: "Jika kamu sengaja menekan [[a:■ Stop Art-Net]], aplikasi mengirim kode [[c:Stop Resmi]] sehingga ESP32 patuh langsung mendiamkan lampu (tidak memicu Failsafe).",
    related: ["dmx_artnet_bg", "setup_5", "rig_limiter"]
  },
  {
    id: "dmx_monitor", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "📊 Monitor Live DMX Buffer (512 Channel)",
    aliases: "tab dmx monitor live buffer 512 channel terpasang angka keluaran real time",
    front: "Menampilkan angka DMX [[c:0–255]] yang benar-benar keluar ke kabel secara real-time dalam bentuk kotak-kotak bar grafik.",
    when: "Saat memeriksa apakah sinyal dari Fader, Cue, Test Raw, atau Auto-Nudge benar-benar keluar di nomor channel yang tepat.",
    effect: "Pilih [[a:Channel Terpasang]] agar hanya menampilkan channel milik lampumu, atau pilih rentang [[c:Ch 1–64]] s/d [[c:193–256]] untuk memantau blok tertentu.",
    safety: "Hanya membaca nilai keluaran (baca-saja), jadi aman dibuka kapan saja tanpa mengganggu jalannya pertunjukan.",
    related: ["dmx_autopatch_table", "ind_beams", "tst_raw"]
  },
  {
    id: "dmx_library_import", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "📦 Library Preset Lampu & Impor (.r20 · .qxf · .json)",
    aliases: "tab dmx library preset impor import r20 avolites king kong qxf qlc json ofl duplikat folder preset",
    front: "Pusat koleksi profil merek lampu (bawaan maupun custom) yang bisa mengimpor file library dari internet/King Kong ([[c:.r20]], [[c:.qxf]], [[c:.json]]).",
    when: "Saat kedatangan lampu baru dan sudah punya file library .r20 / .qxf / .json, atau ingin membagi profil buatanmu ke HP lain.",
    effect: "Tekan [[a:Terapkan]] untuk memasang profil terpilih ke lampu yang sedang dipilih di Tab Fader/Rig. Tombol [[a:⬇ Simpan ke Zaskia3D/Preset]] mengekspor profil ke folder HP.",
    safety: "Profil bawaan (Redsun 271, Lunar 260 V2, Par 8CH, Strobe 8CH) dilindungi agar tidak terhapus; gunakan [[a:+ Duplikat]] jika ingin membuat versi modifikasi sendiri.",
    related: ["dmx_profile_editor", "rig_profile_autoconv", "tst_live_mapper"]
  },
  {
    id: "dmx_profile_editor", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "⚙ Editor Profil per Merek (Hardware, Shutter, Offset, Locate & Wheel)",
    aliases: "tab dmx editor profil kalibrasi shutter channel offset dim 255 lock auto nudge soft strobe pt speed home pan tilt ikut look ai locate color wheel",
    front: "Pengaturan lengkap untuk tiap profil merek secara terpisah—mulai dari jumlah channel, proteksi hardware, Shutter, urutan channel, nilai [[a:Locate]], hingga tabel [[a:Color Wheel]].",
    when: "Saat menyesuaikan profil Redsun, Lunar, Par LED, atau Strobo agar 100% cocok dengan unit fisik di lapangan.",
    effect: "Di dalamnya tersedia sakelar [[a:Ikut Look Instan & AI]], [[a:Kunci Dimmer 255]], [[a:Auto-Nudge]], [[a:Software Strobe]], [[c:PT Speed Default]] (penyelaras kecepatan motor antar-merek), [[c:Home Pan/Tilt]], slot [[c:Prisma 2 & Ring LED]], nilai [[a:Locate]], serta angka DMX tiap warna.",
    safety: "Isi [[c:0]] pada kolom channel yang tidak dimiliki lampu agar tidak mengirim data kosong. Gunakan tombol [[a:Ambil dari Lampu Aktif]] untuk mengisi nilai Locate secara cepat.",
    related: ["sol_reset_color", "fd_locate", "sol_mix"]
  },
  {
    id: "dmx_autopatch_table", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "Batas Konsol (256/512 Ch), Auto-Patch & Tabel DMX",
    aliases: "tab dmx batas konsol 256 512 ch auto patch blok 16 rapat bentrok tabel dmx salin teks",
    front: "Mengatur batas channel ([[c:256 Ch]] untuk patokan King Kong 256A atau [[c:512 Ch]] penuh), menyusun alamat DMX otomatis anti-bentrok, dan melihat tabel DMX per Cue.",
    when: "Saat baru menambah/mengganti merek lampu (misal campur 16CH dan 20CH) agar alamat DMX tidak saling menimpa.",
    effect: "[[a:✨ Blok 16 Ch]]: memberi jarak rapi kelipatan 16 (otomatis loncat 32 untuk unit 20CH). [[a:⚡ Rapat]]: menyusun rapat sesuai footprint asli tiap unit (misal 1, 17, 37, 57).",
    safety: "Selalu pastikan kotak status di bawahnya berwarna [[g:hijau (Semua channel DMX rapi)]] sebelum menyamakan alamat di LCD bodi lampu fisik.",
    related: ["setup_2", "rig_addr_pos", "dmx_monitor"]
  },
  {
    id: "dmx_folder_io", cat: "dmx", tab: "dmx", badge: "TAB DMX",
    title: "📁 Folder Documents/Zaskia3D/ & Ekspor / Impor Proyek",
    aliases: "tab dmx folder documents zaskia3d proyek preset denah ekspor impor json csv lembar cue teks backup",
    front: "Menyimpan dan memuat ulang cadangan proyek lengkap ([[c:JSON]]), tabel [[c:CSV]], atau lembar catatan Cue ([[c:TXT]]) langsung ke folder HP [[c:Documents/Zaskia3D/]].",
    when: "Untuk membackup setelan panggung, memindahkan proyek ke HP kru lain, atau menyimpan beberapa proyek acara berbeda.",
    effect: "Tekan [[a:⬇ Simpan File]] untuk menyimpan otomatis ke [[c:Documents/Zaskia3D/Proyek/]], dan tekan [[a:↻ Cek Folder]] untuk langsung memuat ulang file proyek yang tersimpan tanpa ribet mencari di File Manager.",
    safety: "File JSON [[g:kompatibel dari v1 sampai v7.1]] termasuk Bank Profil Multi-Merek, Grup Bebas, Tombol Cue, Custom, dan Memori AI.",
    related: ["ind_reset", "dmx_library_import", "rig_stage_preset"]
  },
  {
    id: "dmx_esp32_tx_ch", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "📶 Daya Pancar (TX Power) & Kanal Wi-Fi ESP32",
    aliases: "tab dmx esp32 tx power daya pancar default 19.5 17 15 11 dbm kanal wifi channel 1 6 11 ht20 sinyal",
    front: "Mengatur kekuatan pancar Wi-Fi ESP32 ([[c:5 mode]]) dan memilih [[c:Kanal Wi-Fi (Ch 1 / 6 / 11)]] langsung dari HP tanpa perlu flash ulang firmware.",
    when: "Saat sinyal terasa lemah, lokasi acara padat interferensi Wi-Fi 2.4GHz, atau ingin menurunkan daya pancar agar board kloningan lebih stabil.",
    effect: "Pilihan TX: [[a:Default (Bawaan)]] (cadangan aman asli chip), [[a:19.5 dBm]] (jarak terjauh), [[a:17.0 dBm]] (paling seimbang), [[a:15.0 dBm]] (anti-brownout), dan [[a:11.0 dBm]] (jarak dekat/hemat). Mengubah TX Power berlaku [[g:instan tanpa putus Wi-Fi]]; mengubah Kanal me-restart AP ~1.5 detik.",
    safety: "Seluruh setelan disimpan permanen di memori internal ESP32 (NVS) dan [[g:ikut terkunci saat Live Lock aktif]]. Firmware juga otomatis memakai [[c:HT20 + WIFI_PS_NONE]] agar ping stabil.",
    related: ["dmx_esp32_brownout", "ind_esp32_pro", "sol_wifi_weak"]
  },
  {
    id: "dmx_esp32_brownout", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "⚡ Deteksi & Pengaman Anti-Bootloop Brownout ESP32",
    aliases: "tab dmx esp32 brownout tegangan drop restart sendiri power bank kabel usb auto turun tx power elco kapasitor",
    front: "Mendeteksi otomatis jika ESP32 sempat restart karena suplai daya 5V drop ([[r:BROWNOUT]]) dan langsung menurunkan [[a:TX Power 1 tingkat]] agar tidak putus-nyambung terus.",
    when: "Saat mencoba mode [[c:19.5 dBm]] pada board kloningan atau memakai power bank / kabel USB tipis yang tegangannya turun saat Wi-Fi memancar penuh.",
    effect: "Jika terjadi brownout saat boot, ESP32 otomatis menurunkan TX ([[c:19.5 → 17.0 → 15.0 → Default]]), menyimpannya ke NVS, lalu menampilkan peringatan merah di Tab DMX, Tab Indikator, dan Log Kejadian.",
    safety: "Pasang kapasitor elco [[c:470–1000µF]] paralel keramik [[c:100nF]] di pin 5V–GND ESP32 atau pakai mode [[g:17.0 dBm / 15.0 dBm]] bila brownout sering muncul.",
    related: ["dmx_esp32_tx_ch", "ind_esp32_pro", "sol_wifi_weak"]
  },
  {
    id: "dmx_esp32_dualwifi", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "🌐 Mode Dual Wi-Fi (AP Langsung vs Router + Auto-Fallback)",
    aliases: "tab dmx esp32 dual wifi mode ap langsung hotspot router panggung sta station fallback 8 detik lapangan luas",
    front: "Memungkinkan ESP32 berjalan sebagai [[a:Hotspot AP Mandiri]] (default) atau menumpang [[a:Router Wi-Fi Panggung]] untuk jangkauan lapangan luas 50–100 meter.",
    when: "Gunakan [[a:AP Langsung]] untuk panggung standar; gunakan [[a:Router (STA)]] saat panggung lapangan besar yang membutuhkan antena eksternal router.",
    effect: "Pada mode Router, ESP32 mencoba menyambung ke SSID router selama [[c:8 detik]]. Jika berhasil, tampil alamat IP barunya (samakan IP Target di Tab DMX). Jika router mati/tidak ketemu, ESP32 [[g:otomatis balik ke AP Zaskia lighting]] (Fallback AP).",
    safety: "Karena ada [[g:Auto-Fallback 8 detik]], ESP32 tidak akan pernah mati kutu meski router panggung lupa dinyalakan atau salah ketik sandi router.",
    related: ["dmx_esp32_ssid_boot", "dmx_esp32_tx_ch", "dmx_artnet_bg"]
  },
  {
    id: "dmx_esp32_ssid_boot", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "🔒 Ganti SSID/Sandi, Hidden SSID & Reset Fisik BOOT 5 dtk",
    aliases: "tab dmx esp32 ganti ssid nama wifi sandi password hidden tersembunyi reset fisik tombol boot gpio 0 5 detik lupa sandi",
    front: "Mengamankan jaringan ESP32 dari penonton iseng dengan mengganti nama/sandi atau menyembunyikan SSID ([[a:Hidden]]), plus tombol [[a:Reset Fisik BOOT 5 dtk]] anti-terkunci.",
    when: "Saat acara ramai penonton agar tidak ada yang mencoba konek ke hotspot ESP32, atau saat lupa sandi Wi-Fi yang pernah diubah.",
    effect: "Ubah SSID/Sandi (minimal [[c:8 karakter]]) atau centang [[a:Sembunyikan SSID (Hidden)]] di Tab DMX lalu tekan [[a:Simpan ke ESP32]]. Jika suatu saat lupa sandi/salah setel, cukup tahan tombol fisik [[a:BOOT (GPIO 0)]] di board ESP32 selama [[c:5 detik]] (LED biru kedip cepat).",
    safety: "Menahan tombol [[a:BOOT 5 detik]] langsung mengembalikan ESP32 ke setelan pabrik ([[c:Zaskia lighting]] / [[c:zaskialighting]] / [[c:Ch 6]] / [[c:TX Default]]) tanpa perlu colok komputer.",
    related: ["dmx_esp32_dualwifi", "dmx_esp32_tx_ch"]
  },
  {
    id: "dmx_esp32_timing", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "⏱ Mode Timing DMX Out (Standar 40Hz vs Aman Lampu Rewel)",
    aliases: "tab dmx esp32 timing dmx out standar 40hz aman lampu rewel 25hz break panjang mab kedip acak flicker",
    front: "Mengatur kecepatan dan panjang jeda *BREAK/MAB* keluaran DMX512 dari ESP32 agar cocok baik untuk lampu cepat maupun lampu non-standar yang sensitif.",
    when: "Pakai [[a:Standar (~40 Hz)]] untuk harian (Redsun/Lunar); pindah ke [[a:Aman (~25 Hz · Break Panjang)]] jika ada Par LED, Strobo, atau Beam pinjaman yang berkedip acak (*flicker*).",
    effect: "Mode Aman memanjangkan sinyal [[c:DMX BREAK (~156 µs)]] dan jarak antar-frame menjadi [[c:40 ms]], sehingga chip penerima DMX yang lambat punya waktu baca yang jauh lebih longgar.",
    safety: "Pengubahan Timing DMX berlaku [[g:instan tanpa memutus Wi-Fi]] dan langsung tersimpan permanen di memori NVS ESP32.",
    related: ["dmx_artnet_bg", "dmx_esp32_tx_ch", "sol_scan"]
  },
  {
    id: "dmx_esp32_ota", cat: "dmx", tab: "dmx", badge: "TAB DMX · ESP32",
    title: "📦 Update Firmware ESP32 via Wi-Fi (OTA · Tanpa Bongkar Box)",
    aliases: "tab dmx esp32 ota update firmware wifi tanpa kabel usb tanpa bongkar box bin browser http update",
    front: "Memperbarui firmware ESP32 di masa depan cukup dengan mengunggah file [[c:.ino.bin]] dari browser HP lewat Wi-Fi—tanpa membongkar box mika atau mencolok kabel USB.",
    when: "Saat ada pembaruan firmware ESP32 baru setelah box sudah disolder permanen.",
    effect: "Tekan [[a:📦 OTA Wi-Fi: OFF → ON]] di Tab DMX (LED biru di board ESP32 menyala terang), lalu tekan [[a:🌐 Buka Halaman OTA]] (`http://192.168.4.1/update`). Pilih file [[c:esp32_artnet_node.ino.bin]] (bukan `.merged.bin`), unggah, lalu ESP32 otomatis restart sendiri.",
    safety: "[[r:Default selalu OFF saat boot/live]] (0% beban RAM/CPU). Selalu pastikan OTA kembali [[g:OFF]] sebelum acara mulai, dan jangan cabut daya listrik selama proses upload berlangsung.",
    related: ["ind_esp32_pro", "dmx_esp32_dualwifi", "dmx_artnet_bg"]
  }
]);
