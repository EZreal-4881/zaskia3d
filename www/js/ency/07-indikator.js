"use strict";
/* Zaskia3D — ency/07-indikator.js: Grup Tab Indikator & Pantau ESP32 (9 kartu) */
registerEncyGroup([
  {
    id: "ind_mic", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "🎚 RTA Equalizer 16-Band (Info Frekuensi), Kurva EQ & Tes Mic",
    aliases: "tab indikator mic rta equalizer 16 band info frekuensi 45 65 90 120 155 225 350 500 750 1.1k 1.6k 2.4k 3.4k 4.5k 6k 7.6k peak hold geser grafik kurva eq gain cepat tes mic speaker hp clip",
    front: "Tampilan [[a:RTA 16-Band]] lengkap dengan [[c:label frekuensi di setiap bar (45Hz–7.6kHz)]], garis [[c:Peak-Hold]], kurva [[a:EQ Gain 16-Band]], serta [[a:Master Gain (0.3×–3.0×)]].",
    when: "Saat cek sound untuk melihat persis di frekuensi mana suara memuncak (dengungan 50Hz, kick 90–155Hz, punch Speaker HP 125–300Hz, atau vokal), lalu langsung boost/cut secara real-time.",
    effect: "Tekan [[a:🎙 Tes Mic]] untuk memantau grafik tanpa menggerakkan lampu. Tekan [[a:✎ Geser di Grafik]] untuk langsung menyeret kurva EQ di atas 16 batang (tampil detail Hz & dB), atau buka lipatan [[a:🎚 EQ Gain 16-Band]] untuk mengatur 16 slider & 4 preset EQ yang tersinkron 2 arah ke Tab AI.",
    safety: "RTA berhenti menggambar total saat pindah dari Tab Indikator ([[g:0% beban saat live]]). Kunci [[g:Anti-Bentrok Mic]] memastikan hanya 1 pemilik mic aktif; tekan [[r:■ Stop Mic]] untuk mematikan semua jalur mic.",
    related: ["ai_eq16_speaker", "ai_audio_cal", "lv_micbeat"]
  },
  {
    id: "ind_artnet", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "Status Art-Net, Wi-Fi Terkunci, BG Service & Failsafe",
    aliases: "tab indikator artnet wifi terkunci bg service background paket per detik pps failsafe esp32 error",
    front: "Dasbor pengecekan kesehatan jaringan antara HP Android dan box ESP32 secara real-time.",
    when: "Saat lampu fisik tidak merespons atau saat mengecek kestabilan sinyal Wi-Fi sebelum acara.",
    effect: "Menampilkan status [[g:LIVE/STOP]], apakah soket sudah [[g:Wi-Fi Terkunci]], status [[c:BG Service]], kecepatan [[c:pkt/dtk]], waktu paket sukses terakhir, serta mode ESP32 (Siaga / Failsafe Gerak / Stop Resmi).",
    safety: "Jika muncul baris merah [[r:Error terakhir]], tekan [[a:↻ Cek Wi-Fi]] dan pastikan HP masih terhubung ke SSID [[c:Zaskia lighting]].",
    related: ["dmx_artnet_bg", "dmx_failsafe", "sol_checklist"]
  },
  {
    id: "ind_layers", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "Radar Prioritas Layer (Lepas Layer 1 Klik)",
    aliases: "tab indikator radar prioritas layer pengendali lampu lepas matikan silang x blind edit highlight hl optik override submaster grup",
    front: "Menunjukkan daftar lengkap seluruh lapisan pengendali lampu dari prioritas tertinggi ke terendah beserta tombol [[r:✕]] untuk langsung mematikannya.",
    when: "Saat bingung fitur apa yang sedang menahan lampu (misal lupa mematikan Test Raw, DMX Park, Blind Edit, Highlight, Look Instan, Warna/Optik Override, Submaster Grup, atau Cue).",
    effect: "Lapisan yang sedang aktif menyala lampu hijau lengkap dengan detailnya (misal nama Cue atau Look). Ketuk [[r:✕]] di baris tersebut untuk langsung melepas tanpa perlu mencari tab asalnya.",
    safety: "Alat paling cepat di situasi darurat panggung jika tampilan lampu tidak sesuai dengan fader manualmu.",
    related: ["sol_layers", "ind_beams", "m_blackout_master"]
  },
  {
    id: "ind_beams", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "Monitor Kesehatan Beam Multi-Merek",
    aliases: "tab indikator monitor kesehatan beam multi merek dim lock soft strobe auto nudge limiter ring led",
    front: "Menampilkan kondisi akhir setiap unit Beam secara terpisah—nama merek, warna aktif, Dimmer ([[c:255L]] / [[c:Lin]]), Strobe, Gobo, Prisma, Ring LED, dan posisi Pan/Tilt.",
    when: "Saat memakai rig campuran (misal 2 Redsun + 2 Lunar) dan ingin memastikan tiap merek mengirim angka DMX sesuai karakternya.",
    effect: "Di atas grid tampil ringkasan berapa unit yang memakai [[c:Dim 255-Lock]], [[c:Soft-Strobe]], [[c:Auto-Nudge]], serta status [[c:Limiter]]. Saat Auto-Nudge menembak, lencananya menyala kuning singkat.",
    safety: "Sangat berguna untuk memastikan [[g:Redsun 271 tetap 255L]] sementara [[g:Lunar 260 V2 berjalan Lin (linear)]] di saat bersamaan.",
    related: ["sol_mix", "sol_reset_color", "dmx_profile_editor"]
  },
  {
    id: "ind_ram", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "Kesehatan HP, Cek RAM On-Demand & Log Kejadian",
    aliases: "tab indikator baterai hp fps wakelock cek ram pss heap memori sistem log kejadian catatan",
    front: "Memantau persentase baterai HP, FPS layar 3D, status WakeLock, catatan kejadian terakhir, serta [[a:Cek RAM On-Demand]].",
    when: "Saat ingin mengecek apakah HP masih longgar memorinya di acara berdurasi panjang atau mencari tahu kejadian error terakhir.",
    effect: "Tekan [[a:📊 Cek RAM: OFF]] untuk menyalakan pembacaan RAM aplikasi ([[c:PSS]]), JS Heap, dan sisa RAM sistem HP. [[a:Log Kejadian]] merekam 20 aktivitas penting terakhir lengkap dengan jam.",
    safety: "Fitur Cek RAM dirancang [[g:0% beban saat OFF]] dan otomatis mati sendiri begitu kamu berpindah dari Tab Indikator.",
    related: ["m_pause3d", "sol_checklist", "ind_reset"]
  },
  {
    id: "ind_reset", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "♻ Reset Universal Pabrik (Tahan 5 Detik)",
    aliases: "tab indikator dmx reset universal pabrik hapus semua data factory reset tahan 5 detik",
    front: "Menghapus seluruh data tersimpan (Cue, Custom, Profil Custom, Favorit Ensiklopedia, Memori AI, & tema) dan memuat ulang aplikasi seperti baru dipasang.",
    when: "Hanya jika proyek benar-benar ingin dibersihkan total dari awal atau ada pengaturan lokal yang ingin diulang bersih.",
    effect: "Tersedia di bagian bawah Tab Indikator dan Tab DMX. [[r:Wajib ditahan 5 detik penuh]] dengan hitungan mundur; jika jari dilepas sebelum habis, reset otomatis dibatalkan.",
    safety: "Selalu ekspor proyek ke [[c:Documents/Zaskia3D/Proyek/]] dulu sebelum reset. Tombol ini juga [[g:otomatis terkunci saat Live Lock aktif]].",
    related: ["dmx_folder_io", "m_livelock"]
  },
  {
    id: "ind_esp32_pro", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "📡 Pantau ESP32 On/Off (RSSI · TX · Brownout · Paket Terkirim)",
    aliases: "tab indikator dmx pantau esp32 on off sakelar rssi dbm sinyal tx power kanal brownout uptime ota paket terkirim",
    front: "Sakelar hemat performa untuk memantau sinyal [[c:RSSI (dBm)]], [[c:TX Power]], [[c:Kanal]], dan [[c:Brownout]] langsung dari ESP32—sementara data [[g:paket terkirim]] selalu tetap aktif.",
    when: "Nyalakan [[a:📡 Pantau ESP32: ON]] saat soundcheck untuk mengukur kekuatan sinyal di panggung, lalu matikan ke [[g:OFF]] saat acara live agar 0% beban ekstra.",
    effect: "Saat [[a:ON]] (hanya jalan di Tab DMX & Indikator tiap 1.5 dtk), aplikasi mengirim ping ringan [[c:Z3DPING!]] dan menampilkan balasan asli ESP32: bar sinyal [[c:RSSI]], mode TX/Kanal aktif, kesehatan daya, mode AP/Router, timing DMX, dan peringatan jika [[r:OTA masih ON]].",
    safety: "Tombol [[a:↻ Cek 1×]] memungkinkan intip status 1 kali tanpa menyalakan pemantauan terus-menerus. Meski sakelar OFF, angka [[g:pkt/dtk, Ch Aktif, & Paket Sukses Terakhir]] tetap hidup 100%.",
    related: ["ind_artnet", "dmx_esp32_tx_ch", "dmx_esp32_brownout"]
  },
  {
    id: "ind_rig_spec", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "📐 Spesifikasi Custom Rig & Panggung (Ringkasan Studio 3D)",
    aliases: "tab indikator spesifikasi custom rig panggung dimensi deck catwalk batas keliling truss modular properti kualitas 3d unit lampu",
    front: "Kartu ringkasan baca-saja ([[g:0% beban di luar Tab Indikator]]) yang merangkum seluruh hasil rakitan panggung dan truss dari [[a:✎ Studio Edit 3D]].",
    when: "Saat ingin mengecek cepat ukuran panggung, tinggi deck, jumlah segmen truss (Tiang/Lurus/Lengkung/Circle/V-Wing), status Batas Keliling, dan total unit lampu sebelum show.",
    effect: "Menampilkan dimensi, jenis lantai & atap, status [[c:Batas Ruangan Keliling]], rincian jumlah segmen truss per bentuk, backdrop/properti aktif, kualitas 3D, serta pintasan 1-klik ke [[a:🗺 Denah 2D]] dan [[a:✎ Edit 3D]].",
    safety: "Tombol pintas [[a:✎ Edit 3D]] di kartu ini otomatis dinonaktifkan saat [[r:Live Lock]] menyala agar bentuk panggung aman selama acara.",
    related: ["rig_edit3d_studio", "ind_beams", "m_livelock"]
  },
  {
    id: "ind_ai_diag", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "🤖 Status & Diagnostik AI (Vision/Audio · Latensi · Error Asli)",
    aliases: "tab indikator status diagnostik ai model aktif kesiapan vision audio latensi token error http 400 402 429 timeout auto director fatigue",
    front: "Dasbor pasif ([[g:0% beban saat live]]) untuk memantau kesiapan 4 fitur AI terhadap model aktif, latensi respons, perkiraan token sesi, dan [[r:kode error HTTP asli]].",
    when: "Saat AI Hybrid, Foto Manual DMX, atau Tanya AI gagal menjawab dan kamu ingin langsung tahu penyebab aslinya (misal [[c:HTTP 402]] saldo habis, [[c:429]] limit, [[c:400]] tidak dukung Vision/Audio, atau [[c:Timeout]]).",
    effect: "Menampilkan lampu kesiapan 4 fitur (AI Cue, Tanya AI, Foto DMX, AI Hybrid), kecepatan rata-rata, rasio Sukses vs Fallback, estimasi token sesi, status Auto-Director (Fase/Fatigue/RL), plus tombol [[a:⚡ Tes Model]] & [[a:↻ Scan Model]] di tempat.",
    safety: "Kartu ini tidak pernah melakukan ping internet otomatis di latar belakang sehingga [[g:0% pengaruh ke Art-Net 35Hz]] selama acara berlangsung.",
    related: ["ai_universal_hub", "ai_ency_helper", "ind_esp32_pro"]
  },
  {
    id: "ind_perms", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "🔐 Izin Aplikasi Android (Cek & Minta 1-Ketuk Tanpa Keluar App)",
    aliases: "tab indikator izin aplikasi android permission mikrofon notifikasi optimasi baterai penyimpanan wifi wakelock izinkan semua info aplikasi",
    front: "Kartu flip di dalam [[a:Kesehatan HP & Log]] untuk mengecek status real-time seluruh izin APK ([[c:Mikrofon · Notifikasi · Baterai · Penyimpanan · Wi-Fi]]) dan langsung memintanya 1 ketuk.",
    when: "Tepat setelah memasang APK baru atau jika Art-Net background / mikrofon tidak berjalan maksimal saat di-minimize.",
    effect: "Tekan [[a:⚡ Izinkan Semua]] (atau tombol [[a:Izinkan]] di tiap baris) untuk memunculkan dialog sistem langsung di atas Zaskia3D tanpa harus mencari di Pengaturan HP.",
    safety: "Jika suatu izin pernah ditolak permanen (*Jangan tanya lagi*) atau ingin mengunci Recent Apps/Autostart, gunakan pintasan [[a:⚙ Info Aplikasi]] di bagian bawah kartu.",
    related: ["dmx_artnet_bg", "ind_mic", "ind_ram"]
  },
  {
    id: "ind_kbd_test", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "⌨ Test Keyboard Full (0% RAM Saat Ditutup)",
    aliases: "tab indikator test keyboard full bluetooth type c otg cek tombol e.code mapping custom",
    front: "Kartu flip di dalam [[a:Kesehatan HP]] yang menampilkan [[a:visual keyboard lengkap]] untuk mengecek setiap tombol keyboard Bluetooth / USB Type-C secara real-time.",
    when: "Saat baru menyambungkan keyboard fisik sebelum acara untuk memastikan semua tombol terbaca dan melihat tombol mana saja yang sudah ter-mapping di Tab Custom.",
    effect: "Tombol yang ditekan menyala [[g:hijau]], tombol yang sudah di-mapping di halaman Custom aktif ditandai [[c:biru]], disertai kode fisik (`e.code`) dan nama perangkat keyboard native.",
    safety: "[[g:0% beban RAM saat ditutup]]: visual keyboard hanya dibuat ketika flip ini dibuka dan langsung dihapus bersih dari memori begitu kamu pindah tab/flip lain.",
    related: ["c_kbd_bt", "ind_perms", "ind_ram"]
  }
]);
