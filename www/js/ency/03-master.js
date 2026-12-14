"use strict";
/* Zaskia3D — ency/03-master.js: Grup Header & Bar Master Pro v8.3.0 (10 kartu) */
registerEncyGroup([
  {
    id: "m_artnet_quick", cat: "master", tab: "dmx", badge: "HEADER",
    title: "Tombol Cepat Art-Net (Header)",
    aliases: "header artnet kirim dmx udp wifi esp32 live stop resmi",
    front: "Sakelar cepat di kanan atas untuk menyalakan atau mematikan pengiriman sinyal [[c:DMX512 via Wi-Fi]] ke box ESP32 tanpa perlu pindah ke Tab DMX.",
    when: "Saat mulai mengetes lampu di Tab Test maupun saat masuk ke acara Live.",
    effect: "Lampu titik berubah [[g:hijau menyala]] dan menampilkan kecepatan kirim (misal [[c:35Hz]]). Saat dimatikan, aplikasi mengirim paket [[a:Stop Resmi (0xFF)]] agar ESP32 langsung mendiamkan lampu.",
    safety: "Pastikan HP sudah tersambung ke Wi-Fi [[c:Zaskia lighting]] sebelum menyalakan tombol ini. Art-Net tetap jalan di latar belakang meski layar dikecilkan.",
    related: ["dmx_artnet_bg", "dmx_failsafe", "ind_artnet"]
  },
  {
    id: "m_livelock", cat: "master", tab: "live", badge: "HEADER",
    title: "Live Lock (🔓 Bebas / 🔒 Locked)",
    aliases: "header live lock kunci aman tahan 1.5 detik cegah kepencet edit test",
    front: "Kunci pengaman panggung agar [[a:Tab Test]], mode edit Custom/Cue/Rig, pengubahan alamat DMX, dan Reset Pabrik tidak bisa terbuka tidak sengaja saat live.",
    when: "Aktifkan segera setelah soundcheck selesai dan sebelum acara dimulai.",
    effect: "[[a:Klik 1 kali]] langsung mengunci (berubah jadi [[r:🔒 Locked]]). Untuk membuka kunci kembali, [[a:tahan tombol selama 1.5 detik]] sampai bar penuh.",
    safety: "Tombol permainan panggung (Custom, Live, AI, Fader, FX, Cue, Blackout, Flash, serta Shortcut Keyboard Bluetooth/Type-C) [[g:tetap bebas digunakan]] meski Live Lock aktif.",
    related: ["setup_6", "ind_reset", "tst_raw"]
  },
  {
    id: "m_pause3d", cat: "master", tab: null, badge: "HEADER",
    title: "Pause 3D (Tombol 3D / Hemat Baterai)",
    aliases: "header pause 3d matikan layar 3d hemat baterai adem panas fps",
    front: "Menghentikan sementara gambar panggung 3D agar prosesor dan baterai HP jauh lebih adem selama acara berlangsung lama.",
    when: "Saat sudah masuk mode Live di panggung asli dan kamu langsung melihat sorotan lampu fisik di depan mata.",
    effect: "Kotak 3D otomatis mengecil jadi 1 baris tipis. Pengiriman [[g:Art-Net, Cue, FX, dan AI tetap berjalan 100% penuh]] tanpa terpengaruh sedikit pun.",
    safety: "Tekan kembali tombol [[a:3D OFF]] kapan saja jika kamu ingin melihat simulasi 3D lagi untuk mengetes posisi sebelum menembakkan Cue.",
    related: ["sol_checklist", "ind_ram", "m_artnet_quick"]
  },
  {
    id: "m_undo_audio_plot", cat: "master", tab: null, badge: "HEADER",
    title: "Undo/Redo, Pemutar Lagu (🎵), Drawer (⚙) & Tema",
    aliases: "header undo redo ctrl z y pemutar lagu mp3 wav audio tema gelap terang aksen drawer master urutan tab kanan kiri",
    front: "Deretan tombol utilitas cepat di header: batalkan perubahan ([[a:↶/↷]]), buka pemutar [[a:MP3/WAV (🎵)]], lipat Bar Master ([[a:⚙]]), ganti [[a:Aksen Konsol]], dan tema [[a:Gelap/Terang]].",
    when: "Saat salah geser/hapus Cue (Undo hingga 40 langkah), ingin latihan sinkron lagu, atau ingin menyembunyikan Bar Master agar panel kontrol lebih lega.",
    effect: "Pemutar lagu lokal bisa diputar bareng Cue/Auto-Show atau disadap langsung oleh [[a:AI Auto-Director]]. Urutan 10 tab kini disusun dari [[a:kanan ke kiri]] sesuai alur kerja (`DMX → Rig → Test → Fader → FX → Cue → Indikator → AI → Live → Custom`).",
    safety: "Untuk membuka Denah Rig 2D (PNG), gunakan tombol [[a:🗺 Denah 2D]] di bar atas [[a:Tab Rig]].",
    related: ["cue_autoshow", "ai_audio_cal", "rig_stage_preset"]
  },
  {
    id: "m_blackout_master", cat: "master", tab: null, badge: "BAR MASTER",
    title: "BLACKOUT (Tahan 1 dtk = Panic Release) & Fader Konsol Master",
    aliases: "bar master blackout padam gelap tahan 1 detik panic release full release reset layer master dimmer fader konsol 0 50 100",
    front: "[[r:BLACKOUT]] ketuk singkat langsung memadamkan cahaya ke [[c:0]]; [[r:tahan 1 detik]] menjalankan [[a:Panic / Full Release]]. Fader konsol [[a:Master]] mengatur kecerahan utama dengan lompat cepat [[c:100% · 50% · 0%]].",
    when: "Ketuk BLACKOUT saat jeda dramatis; tahan BLACKOUT 1 detik saat ingin melepaskan semua FX, Chase, Cue, Override & Blind sekaligus secara bersih. Ketuk angka persen Master untuk pindah cepat antara 100%, 50%, dan 0%.",
    effect: "Fader Konsol Master memakai [[g:directional touch lock]] agar tidak tersenggol saat layar digeser. Tombol BLACKOUT juga bisa di-[[a:Pin ke Tab Custom]] & dipetakan ke Keyboard BT/Type-C.",
    safety: "Tombol [[a:Flash (Blinder / Strobe / BeamHit)]] memiliki prioritas lebih tinggi sehingga [[g:tetap bisa menembus Blackout]] saat ditekan-tahan.",
    related: ["m_flash", "sol_layers", "c_kbd_bt"]
  },
  {
    id: "m_haze", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Kabut (Fader Konsol Haze Preview 3D)",
    aliases: "bar master kabut haze asap fog simulasi 3d tebal tipis fader konsol",
    front: "Mengatur ketebalan kabut/asap virtual pada layar preview 3D menggunakan fader konsol horizontal (ketuk angka persen untuk lompat cepat [[c:55% · 100% · 0%]]).",
    when: "Saat mendesain posisi atau memeriksa arah silang Beam di layar 3D.",
    effect: "Hanya mengubah tampilan visual 3D di layar HP; [[g:tidak mengirim data DMX apa pun]] dan tidak memengaruhi lampu fisik di panggung.",
    safety: "Jika layar 3D terasa terlalu silau saat semua Beam menyala bersamaan, turunkan Kabut ke kisaran [[c:30–55%]].",
    related: ["m_pause3d", "m_trans_cam_aim"]
  },
  {
    id: "m_bpm_speed", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Tap BPM (+ Beat LED), Sync & Pengali Kecepatan (½× / 1× / 2×)",
    aliases: "bar master tap bpm beat led tempo sync kecepatan speed multiplier setengah kali dua kali cepat pelan",
    front: "Menyamakan ritme FX, Chase, dan Cue Beat dengan tempo lagu, dilengkapi [[a:Beat LED]] berkedip real-time di dalam tombol [[a:Tap]] mengikuti BPM aktif.",
    when: "Saat lagu berganti tempo atau ingin mengecek sekilas apakah tempo lampu sudah seirama dengan ketukan drum.",
    effect: "Ketuk [[a:Tap]] berulang untuk mengisi angka [[c:BPM]], nyalakan [[a:Sync]] untuk mengunci siklus ke ketukan. Pengali [[a:½× / 1× / 2×]] kini tersimpan rapi di dalam laci lipat [[a:🎛 ▾]].",
    safety: "Tombol [[a:Tap]] dan [[a:Sync]] bisa di-Pin ke Tab Custom & dipetakan ke Keyboard BT/Type-C tanpa mengubah resep pola asli.",
    related: ["m_freeze_beat1", "fx_patterns", "c_kbd_bt"]
  },
  {
    id: "m_freeze_beat1", cat: "master", tab: null, badge: "BAR MASTER",
    title: "❄ Freeze & ↻ Beat 1 (↻B1)",
    aliases: "bar master freeze tahan beku berhenti pose sync beat 1 b1 reset fase ketukan pertama",
    front: "[[a:❄ Freeze]] menahan seluruh gerakan Beam diam tepat di posisinya sekarang; [[a:↻B1 (Beat 1)]] mengulang fase FX & Chase kembali ke ketukan ke-1.",
    when: "Freeze dipakai saat musik berhenti mendadak (break); Beat 1 dipakai saat gerakan lampu sedikit meleset dari ketukan drum pertama.",
    effect: "Saat Freeze dimatikan lagi, gerakan pola otomatis melanjutkan dari posisi terakhir tanpa loncatan kasar. Keduanya bisa di-Pin ke Tab Custom & dipetakan ke Keyboard.",
    safety: "Sangat aman untuk motor stepper Beam karena Freeze tidak memaksa kepala lampu pulang ke tengah secara mendadak.",
    related: ["m_bpm_speed", "fx_patterns", "ai_phases"]
  },
  {
    id: "m_trans_cam_aim", cat: "master", tab: null, badge: "BAR MASTER · LACI 🎛",
    title: "Laci Lipat 🎛 ▾ (Transisi · Kamera 5 Sudut · 🎯 Bidik · Motor)",
    aliases: "bar master laci lipat alat 3d transisi snap smooth kamera foh penonton atas samping 3d bidik aim mode tinggi y simulasi motor stepper",
    front: "Laci lipat hemat layar di ujung kanan Bar Master yang menyimpan [[a:½×/1×/2×]], [[a:Snap/Smooth]], [[a:5 Sudut Kamera]] (`FOH · Penonton · Atas · Smp · 3D`), [[a:🎯 Bidik]] + `Y:0.0–2.5m`, dan [[a:Motor]].",
    when: "Tekan [[a:🎛 ▾]] kapan saja saat butuh mengubah sudut kamera, tinggi target bidik, atau durasi transisi; lipat kembali agar area kontrol HP makin luas.",
    effect: "Nyalakan [[a:🎯]] lalu ketuk permukaan panggung 3D: sistem mengunci titik `(X,Z)` tepat di titik yang diketuk lalu membidik ketinggian `Y` di atas titik tersebut secara presisi.",
    safety: "Pada Tab Fader, Mode Bidik sengaja mengunci Par LED & Strobe agar sudut bracket fisiknya tidak berubah; ubah sudut bracket hanya di [[a:Tab Rig]].",
    related: ["fd_aim_mirror", "rig_cal_physical", "m_haze"]
  },
  {
    id: "m_flash", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Tombol Flash (⚡ Blinder · Strobe · BeamHit — Siap Pin & Keyboard)",
    aliases: "bar master flash bump momentary tekan tahan blinder strobe full beam hit hentakan putih pin keyboard",
    front: "3 tombol tekan-tahan prioritas tertinggi di Baris 2 Bar Master untuk hentakan cahaya instan yang kini 100% bisa di-[[a:Pin ke Tab Custom]] dan di-map ke [[a:Keyboard BT/Type-C]].",
    when: "Saat pukulan simbal, akhir lagu, atau puncak drop musik.",
    effect: "[[a:Blinder]]: semua lampu putih penuh diam ([[c:Dim 255 + Open]]). [[a:Strobe]]: kedip cepat putih penuh lalu otomatis pulihkan warna/gobo asli saat dilepas. [[a:BeamHit]]: hentakan Beam terang penuh tanpa kedip.",
    safety: "Ketiga tombol ini [[g:menembus Blackout]], bekerja tekan-tahan di layar maupun keyboard fisik, dan mengirim minimal [[c:140ms]] agar paket UDP pasti sampai ke ESP32.",
    related: ["m_blackout_master", "c_kbd_bt", "tst_shutter_cal"]
  }
]);
