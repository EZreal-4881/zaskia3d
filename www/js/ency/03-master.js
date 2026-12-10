"use strict";
/* Zaskia3D — ency/03-master.js: Grup Header & Bar Master (10 kartu) */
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
    safety: "Tombol permainan panggung (Custom, Live, AI, Fader, FX, Cue, Blackout, Flash, serta Ensiklopedia ini) [[g:tetap bebas digunakan]] meski Live Lock aktif.",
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
    title: "Undo/Redo, Pemutar Lagu (🎵), Denah (🗺) & Tema",
    aliases: "header undo redo ctrl z y pemutar lagu mp3 wav audio denah 2d plot tema gelap terang drawer master",
    front: "Deretan tombol utilitas cepat di header: batalkan perubahan ([[a:↶/↷]]), buka pemutar [[a:MP3/WAV (🎵)]], lihat [[a:Denah Rig 2D (🗺)]], dan ganti tema [[a:Gelap/Terang]].",
    when: "Saat salah geser/hapus Cue (Undo hingga 40 langkah), ingin latihan sinkron lagu, atau cetak denah pasang untuk kru.",
    effect: "Pemutar lagu lokal bisa diputar bareng Cue/Auto-Show atau disadap langsung oleh [[a:AI Auto-Director]]. Denah 2D bisa disimpan jadi PNG ke folder [[c:Documents/Zaskia3D/Denah/]].",
    safety: "Tombol [[a:⚙]] (khusus layar HP) berfungsi menyembunyikan/menampilkan Bar Master di bawah layar 3D agar ruang panel kontrol di bawahnya lebih lega.",
    related: ["cue_autoshow", "ai_audio_cal", "rig_stage_preset"]
  },
  {
    id: "m_blackout_master", cat: "master", tab: null, badge: "BAR MASTER",
    title: "BLACKOUT & Master Dimmer",
    aliases: "bar master blackout padam gelap semua lampu master dimmer terang utama",
    front: "[[r:BLACKOUT]] langsung memadamkan seluruh cahaya ke [[c:0]] dalam sekejap; [[a:Master]] mengatur persentase kecerahan semua lampu secara bersamaan.",
    when: "Blackout dipakai saat jeda panggung, pergantian penampil, atau akhir lagu dramatis. Master dipakai meredupkan panggung secara umum.",
    effect: "Saat Blackout aktif, seluruh Dimmer keluaran DMX dipaksa [[c:0]] tanpa merusak posisi fader tiap lampu. Begitu Blackout dilepas, semua cahaya langsung balik ke kondisi semula.",
    safety: "Tombol [[a:Flash (Blinder / Strobe Full / Beam Hit)]] memiliki prioritas lebih tinggi sehingga [[g:tetap bisa menembus Blackout]] saat ditekan-tahan.",
    related: ["m_flash", "sol_layers", "lv_safepark"]
  },
  {
    id: "m_haze", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Kabut (Haze Preview 3D)",
    aliases: "bar master kabut haze asap fog simulasi 3d tebal tipis",
    front: "Mengatur ketebalan kabut/asap virtual pada layar preview 3D agar berkas sorotan Beam terlihat jelas atau halus sesuai selera.",
    when: "Saat mendesain posisi atau memeriksa arah silang Beam di layar 3D.",
    effect: "Hanya mengubah tampilan visual 3D di layar HP; [[g:tidak mengirim data DMX apa pun]] dan tidak memengaruhi lampu fisik di panggung.",
    safety: "Jika layar 3D terasa terlalu silau saat semua Beam menyala bersamaan, turunkan slider Kabut ke kisaran [[c:30–50%]].",
    related: ["m_pause3d", "m_trans_cam_aim"]
  },
  {
    id: "m_bpm_speed", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Tap BPM, Sync & Pengali Kecepatan (½× / 1× / 2×)",
    aliases: "bar master tap bpm tempo sync kecepatan speed multiplier setengah kali dua kali cepat pelan",
    front: "Menyamakan ritme gerakan FX, Chase, dan Cue Beat dengan tempo lagu secara langsung.",
    when: "Saat lagu berganti tempo atau ingin menaikkan energi saat masuk reff tanpa mengutak-atik slider siklus.",
    effect: "Ketuk [[a:Tap]] berulang mengikuti ketukan drum untuk mengisi angka [[c:BPM]]. Nyalakan [[a:Sync]] agar siklus FX & Chase mengikuti hitungan ketukan (beat). Gunakan [[a:½×]] untuk slow, [[a:1×]] normal, dan [[a:2×]] untuk hype.",
    safety: "Pengali kecepatan hanya mengubah laju gerak secara halus tanpa mengubah resep pola yang tersimpan di Cue atau Preset.",
    related: ["m_freeze_beat1", "fx_patterns", "lv_autobusk"]
  },
  {
    id: "m_freeze_beat1", cat: "master", tab: null, badge: "BAR MASTER",
    title: "❄ Freeze & ↻ Beat 1",
    aliases: "bar master freeze tahan beku berhenti pose sync beat 1 reset fase ketukan pertama",
    front: "[[a:❄ Freeze]] menahan seluruh gerakan Beam diam tepat di posisinya sekarang; [[a:↻ Beat 1]] mengulang fase FX & Chase kembali ke ketukan ke-1.",
    when: "Freeze dipakai saat musik berhenti mendadak (break); Beat 1 dipakai saat gerakan lampu sedikit meleset dari ketukan drum pertama.",
    effect: "Saat Freeze dimatikan lagi, gerakan pola otomatis melanjutkan dari posisi terakhir tanpa loncatan kasar. Beat 1 langsung menyelaraskan ulang semua lampu ke titik awal siklus.",
    safety: "Sangat aman untuk motor stepper Beam karena Freeze tidak memaksa kepala lampu pulang ke tengah secara mendadak.",
    related: ["m_bpm_speed", "fx_patterns", "ai_phases"]
  },
  {
    id: "m_trans_cam_aim", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Transisi (Snap/Smooth), Kamera 3D, Bidik (🎯) & Motor",
    aliases: "bar master transisi snap smooth kamera foh atas samping 3d bidik aim mode tinggi y simulasi motor stepper",
    front: "Mengatur kehalusan pindah Palette ([[c:0s / 0.8s / 1.8s]]), sudut pandang layar 3D, mode [[a:Bidik Ketuk Panggung (🎯)]], dan simulasi kecepatan motor.",
    when: "Mode Bidik dipakai saat ingin mengarahkan Beam terpilih tepat ke satu titik di panggung (misal posisi vokalis di tinggi [[c:Y:1.6m]]).",
    effect: "Nyalakan [[a:🎯]] lalu ketuk lantai/area panggung 3D: semua Beam terpilih otomatis menghitung sudut [[c:Pan & Tilt]] tepat ke titik tersebut. Tombol [[a:Motor]] meniru kecepatan putar motor Beam asli di preview 3D.",
    safety: "Pada Tab Fader, Mode Bidik sengaja mengunci Par LED & Strobe agar sudut bracket fisiknya tidak berubah; ubah sudut bracket hanya di [[a:Tab Rig]].",
    related: ["fd_aim_mirror", "rig_cal_physical", "m_haze"]
  },
  {
    id: "m_flash", cat: "master", tab: null, badge: "BAR MASTER",
    title: "Tombol Flash (⚡ Blinder · Strobe Full · Beam Hit)",
    aliases: "bar master flash bump momentary tekan tahan blinder strobe full beam hit hentakan putih",
    front: "3 tombol tekan-tahan prioritas tertinggi untuk hentakan cahaya instan yang otomatis kembali ke tampilan semula begitu jari dilepas.",
    when: "Saat pukulan simbal, akhir lagu, atau puncak drop musik.",
    effect: "[[a:Blinder]]: semua lampu putih penuh diam ([[c:Dim 255 + Open]]). [[a:Strobe Full]]: kedip cepat putih penuh lalu otomatis kirim sinyal pemulih warna/gobo saat dilepas. [[a:Beam Hit]]: hentakan Beam terang penuh tanpa kedip.",
    safety: "Ketiga tombol ini [[g:menembus Blackout]] dan tetap mengirim minimal [[c:140ms]] meski diketuk sangat cepat agar paket UDP pasti sampai ke ESP32.",
    related: ["m_blackout_master", "sol_layers", "tst_shutter_cal"]
  }
]);
