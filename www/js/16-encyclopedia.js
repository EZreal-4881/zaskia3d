"use strict";
/* ============================================================================
   Zaskia3D — 16-encyclopedia.js: Ensiklopedia Flip Card Interaktif (v7.1.0)
   - Full Layar 100% meluncur Kiri -> Kanan (aman saat Live, 0% beban saat tutup)
   - Pencarian Fleksibel (anti kapital/simbol, typo 1 huruf, sinonim) + Prediksi Tiap Huruf
   - Flip 3D 2 Sisi (Depan Ringkas, Belakang Praktis) + 4 Blok Warna Adaptif Dark/Light
   - Kategori Lengkap (Tutorial Setup 6 Langkah, Solusi Cepat, & Semua Tab) + Favorit + Daftar Cepat
   ============================================================================ */

const ENCY_FAV_KEY = "zaskia3d_ency_favs";

const ENCY_CATS = [
  { id: "fav",       label: "★ Favorit",        accent: "#fbbf24" },
  { id: "all",       label: "Semua",            accent: "#a855f7" },
  { id: "setup",     label: "🚀 Tutorial Setup", accent: "#10b981" },
  { id: "solusi",    label: "⚡ Solusi Cepat",   accent: "#f59e0b" },
  { id: "master",    label: "Master",           accent: "#ffb347" },
  { id: "custom",    label: "Custom",           accent: "#facc15" },
  { id: "ai",        label: "AI",               accent: "#818cf8" },
  { id: "live",      label: "Live",             accent: "#f97316" },
  { id: "indikator", label: "Indikator",        accent: "#34d399" },
  { id: "ctrl",      label: "Fader",            accent: "#38bdf8" },
  { id: "fx",        label: "FX & Chase",       accent: "#e879f9" },
  { id: "cue",       label: "Cue",              accent: "#22d3ee" },
  { id: "test",      label: "Test",             accent: "#fb923c" },
  { id: "rig",       label: "Rig",              accent: "#60a5fa" },
  { id: "dmx",       label: "DMX",              accent: "#2dd4bf" }
];

const ENCY_CAT_MAP = Object.fromEntries(ENCY_CATS.map((c) => [c.id, c]));

const ENCY_CARDS = [
  /* ==========================================================================
     1. TUTORIAL SETUP BEAM DARI 0 SAMPAI SIAP DIPAKAI (6 LANGKAH BERURUTAN)
     ========================================================================== */
  {
    id: "setup_1", cat: "setup", tab: "dmx", badge: "LANGKAH 1/6",
    title: "1. Sambung Kabel DMX, Wi-Fi ESP32 & Art-Net",
    aliases: "tutorial setup mulai dari nol awal kabel xlr esp32 wifi zaskia lighting connect sambung koneksi artnet",
    front: "Langkah pertama sebelum menyalakan lampu: sambungkan jalur kabel [[c:DMX XLR]] dari box ESP32 ke lampu, hubungkan HP ke Wi-Fi [[a:Zaskia lighting]], lalu aktifkan [[a:Art-Net]].",
    when: "Selalu dilakukan paling awal saat baru selesai pasang tiang truss dan colok listrik panggung.",
    effect: "Colok kabel dari ESP32 ke [[c:DMX IN]] Beam 1, lalu dari [[c:DMX OUT]] Beam 1 ke [[c:DMX IN]] Beam 2 dan seterusnya. Sambungkan HP ke Wi-Fi [[c:Zaskia lighting]] (sandi [[c:zaskialighting]]), lalu tekan [[a:Art-Net]] di kanan atas hingga indikator jadi [[g:LIVE]].",
    safety: "Cek di [[a:Tab Indikator]] bahwa status [[g:Wi-Fi Terkunci]] aktif dan paket kirim berjalan (~35 pkt/dtk). Jika data seluler HP mengganggu, matikan dulu data seluler sementara.",
    related: ["setup_2", "dmx_artnet_bg", "ind_artnet"]
  },
  {
    id: "setup_2", cat: "setup", tab: "rig", badge: "LANGKAH 2/6",
    title: "2. Atur Panggung, Merek Unit & Alamat DMX",
    aliases: "tutorial setup langkah 2 ukuran panggung preset rig redsun lunar alamat address dmx blok 16 rapat lcd lampu",
    front: "Samakan jumlah lampu, [[a:Merek / Profil]] tiap unit, dan angka [[c:Alamat DMX]] antara aplikasi dengan layar LCD di bodi setiap lampu.",
    when: "Setelah Art-Net terhubung, sebelum menggerakkan lampu atau merekam Cue.",
    effect: "Di [[a:Tab Rig]], isi lebar/dalam/tinggi panggung, lalu pilih preset cepat (misal [[a:4 Beam Redsun 271]] atau [[a:2 Redsun + 2 Lunar]]). Atur [[a:Merek / Profil Lampu Ini]] pada tiap unit jika campur merek, lalu buka [[a:Tab DMX]] dan tekan [[a:Blok 16 Ch]] atau [[a:Rapat]].",
    safety: "Atur angka [[c:Addr / DMX]] di layar LCD setiap lampu fisik agar [[g:sama persis]] dengan tabel aplikasi (misal L1=1, L2=17, L3=33). Pastikan tidak ada peringatan [[r:channel bentrok]] di Tab DMX.",
    related: ["setup_3", "rig_profile_autoconv", "dmx_autopatch_table"]
  },
  {
    id: "setup_3", cat: "setup", tab: "test", badge: "LANGKAH 3/6",
    title: "3. Scan & Kalibrasi di Tab Test (Unit / Merek Baru)",
    aliases: "tutorial setup langkah 3 scan lampu baru tanpa buku manual test raw live profile mapper kalibrasi shutter strobo lunar",
    front: "Khusus jika memakai [[a:lampu merek baru]] atau [[a:Strobo tanpa buku manual]], petakan fungsi tiap channel dan angka Shutternya di [[a:Tab Test]].",
    when: "Wajib dilakukan sekali saat pertama kali kedatangan unit baru (misal Lunar 260 V2 atau Strobo baru). Jika hanya pakai Redsun 271 bawaan, langkah ini boleh dilewati.",
    effect: "Aktifkan [[a:Output Test]], pilih target unit dan jumlah channel [[c:Scan (8–32CH)]]. Geser fader satu per satu sambil pilih fungsinya di sebelah kanan, tekan [[a:Simpan Jadi Profil Baru]], lalu simpan 4 tombol [[a:Kalibrasi Cepat Shutter]] (Open, Closed, Pelan, Cepat).",
    safety: "Setelah selesai cek, [[r:WAJIB matikan Output Test]]! Selama Test Raw menyala, seluruh mesin Live, Fader, Cue, dan AI sengaja dibypass agar tidak bentrok.",
    related: ["setup_4", "tst_live_mapper", "tst_shutter_cal"]
  },
  {
    id: "setup_4", cat: "setup", tab: "rig", badge: "LANGKAH 4/6",
    title: "4. Kalibrasi Arah Fisik & Batas Aman (Limiter)",
    aliases: "tutorial setup langkah 4 gantung berdiri base yaw colokan invert pan tilt trim nol limiter batas aman bidik tengah",
    front: "Pastikan arah gerak kepala Beam di panggung asli [[g:cocok 100%]] dengan preview 3D dan tidak menyorot keluar tenda atau menyilaukan mata MC.",
    when: "Dilakukan saat soundcheck setelah semua lampu merespons perintah gerak.",
    effect: "Di [[a:Tab Rig]], samakan [[a:Posisi Pasang]] (Gantung/Berdiri) dan arah colokan [[c:Base Yaw]] (0°/90°/180°/270°). Buka [[a:Tab Fader]] lalu tekan [[a:Bidik Cepat → Tengah]]. Jika gerak kiri-kanan atau atas-bawah kebalik, nyalakan [[a:Invert Pan/Tilt]] dan rapikan dengan [[c:Trim Nol]].",
    safety: "Jika panggung sempit atau dekat atap tenda, aktifkan [[a:Pan / Tilt Limiter]] di Tab Rig agar pola gerak besar tidak pernah menabrak area terlarang.",
    related: ["setup_5", "rig_cal_physical", "rig_limiter"]
  },
  {
    id: "setup_5", cat: "setup", tab: "ctrl", badge: "LANGKAH 5/6",
    title: "5. Cek Nyala, Warna, Proteksi Hardware & Failsafe",
    aliases: "tutorial setup langkah 5 locate cek warna gobo prisma ring led dim 255 lock auto nudge soft strobe failsafe esp32",
    front: "Uji seluruh fungsi cahaya (warna, gobo, prisma, strobe, Ring LED) memakai [[a:Locate]] dan pastikan proteksi hardware tiap merek sudah tepat.",
    when: "Tahap pemeriksaan akhir sebelum mulai merekam Cue atau menjalankan acara.",
    effect: "Pilih semua lampu di [[a:Tab Fader]] lalu tekan [[a:Locate]] agar lampu terbuka bersih. Tes [[a:Swatch Warna]], Gobo, Prisma, dan Ring LED (untuk Lunar). Di [[a:Tab DMX]], pastikan [[a:Dim 255-Lock]], [[a:Auto-Nudge]], dan [[a:Soft-Strobe]] [[g:ON untuk Redsun 271]] dan bisa OFF untuk Lunar 260 V2.",
    safety: "Pastikan [[a:Failsafe Auto-Lanjut Gerak]] aktif di Tab DMX (default [[c:2.5 dtk]]) agar jika Wi-Fi sempat putus, lampu tetap bergerak mulus dan tidak langsung mati mendadak.",
    related: ["setup_6", "fd_locate", "dmx_failsafe"]
  },
  {
    id: "setup_6", cat: "setup", tab: "custom", badge: "LANGKAH 6/6",
    title: "6. Siap Manggung (Cue, Custom, AI & Live Lock)",
    aliases: "tutorial setup langkah 6 siap manggung show live cue custom pin tombol pause 3d live lock kunci aman acara",
    front: "Susun tombol andalan di [[a:Tab Custom]], aktifkan mode hemat baterai bila perlu, lalu kunci aplikasi dengan [[a:Live Lock]] sebelum acara dimulai.",
    when: "5 menit sebelum acara resmi dimulai agar jempol tinggal pencet tanpa pindah-pindah tab.",
    effect: "Rekam tombol andalan di [[a:Tab Cue]] (atau buat cepat di [[a:Tab AI]]), lalu buka [[a:Tab Custom]] → [[a:+ Pilih Tombol]] untuk menyematkan tombol [[a:MC]], [[a:Slow]], [[a:Hype]], [[a:Safe Park]], dan Cue buatanmu ke 1 layar. Tekan [[a:3D]] di header jika ingin HP lebih adem.",
    safety: "Terakhir, tekan [[a:🔓 Bebas]] di header hingga berubah jadi [[r:🔒 Locked]]. Tab Test, edit Cue, edit Rig, dan Reset Pabrik otomatis terkunci aman; tahan [[c:1.5 detik]] jika perlu membuka lagi.",
    related: ["sol_checklist", "c_pickmode", "m_livelock"]
  },

  /* ==========================================================================
     2. SOLUSI CEPAT LAPANGAN (6 SKENARIO PRAKTIS)
     ========================================================================== */
  {
    id: "sol_layers", cat: "solusi", tab: "indikator", badge: "SOLUSI CEPAT",
    title: "Kenapa Fader Manual Tidak Mau Berubah? (6 Layer)",
    aliases: "solusi fader macet tidak berubah ketiban prioritas layer radar look cue ai blackout flash test raw",
    front: "Zaskia3D memakai sistem [[c:6 lapisan prioritas]]. Jika lapisan di atas masih aktif, geseran [[a:Fader Dasar]] di bawahnya akan tertindih sementara.",
    when: "Saat kamu menggeser fader warna/posisi di Tab Fader tetapi lampu tidak ikut berubah.",
    effect: "Urutan dari tertinggi ke terendah: [[r:Test Raw]] → [[r:Blackout]] → [[a:Flash]] → [[a:Warna Override]] → [[a:Look Instan]] → [[a:Tombol Cue]] → [[a:AI Auto-Director]] → [[c:FX/Chase]] → [[g:Fader Dasar]].",
    safety: "Buka [[a:Tab Indikator → Radar Prioritas Layer]] untuk langsung melihat lapisan mana yang menyala hijau, lalu ketuk tombol [[r:✕]] di sampingnya untuk langsung melepasnya.",
    related: ["ind_layers", "lv_looks", "tst_raw"]
  },
  {
    id: "sol_scan", cat: "solusi", tab: "test", badge: "SOLUSI CEPAT",
    title: "Cara Scan Lampu / Strobo Baru Tanpa Buku Manual",
    aliases: "solusi scan lampu baru strobo tanpa manual cari channel rgbw live profile mapper tab test",
    front: "Gunakan [[a:Live Profile Mapper]] di [[a:Tab Test]] untuk menemukan fungsi tiap channel secara langsung lalu menyimpannya jadi profil permanen.",
    when: "Saat mencolok lampu pinjaman, Beam baru, atau Strobo yang tidak punya tabel DMX.",
    effect: "Cek angka mode [[c:CH]] di LCD lampu (misal 16CH atau 20CH), pilih angka yang sama di dropdown [[a:Scan]] Tab Test, tekan [[a:Reset Semua 0]], lalu geser fader satu per satu sambil menandai fungsinya. Setelah lengkap, tekan [[a:Simpan Jadi Profil Baru]].",
    safety: "Untuk Strobo, jika satu channel memunculkan huruf/simbol, tandai sebagai [[c:Auto/Macro]] dan pastikan nilainya tetap [[c:0]] saat mencari channel warna RGBW asli.",
    related: ["tst_live_mapper", "sol_strobe_symbol", "setup_3"]
  },
  {
    id: "sol_mix", cat: "solusi", tab: "rig", badge: "SOLUSI CEPAT",
    title: "Cara Campur 2 Merek Beam dalam 1 Panggung",
    aliases: "solusi campur beda merk beam redsun 271 lunar 260 v2 per fixture profile multi merek footprint",
    front: "Setiap lampu kini bisa memakai [[a:Merek / Profil]] sendiri-sendiri, sehingga [[c:Redsun 271 (16CH)]] dan [[c:Lunar 260 V2 (20CH)]] bisa tampil kompak dalam satu acara.",
    when: "Saat rig memakai 2 unit Redsun di pinggir dan 2 unit Lunar di tengah (atau kombinasi merek lain).",
    effect: "Di [[a:Tab Rig]], pilih L1–L4 satu per satu lalu pilih mereknya di [[a:Merek / Profil Lampu Ini]] (atau klik preset [[a:2 Redsun + 2 Lunar]]). Jalankan [[a:Auto-Patch Rapat]] di Tab DMX agar alamat DMX 16CH & 20CH tidak bertabrakan.",
    safety: "Tidak perlu flash ulang ESP32: [[g:Failsafe ESP32]] otomatis mengirim alamat channel per unit. Warna di Swatch, Split, Look, dan AI juga otomatis diterjemahkan ke Color Wheel masing-masing merek.",
    related: ["rig_profile_autoconv", "fd_select_brand", "dmx_profile_editor"]
  },
  {
    id: "sol_checklist", cat: "solusi", tab: "indikator", badge: "SOLUSI CEPAT",
    title: "Checklist 2 Menit Sebelum Acara Dimulai",
    aliases: "solusi checklist cek sebelum live manggung acara mulai persiapan aman",
    front: "5 pengecekan cepat di [[a:Tab Indikator]] dan header supaya pertunjukan berjalan lancar tanpa gangguan teknis.",
    when: "Tepat sebelum MC membuka acara atau band naik panggung.",
    effect: "1) [[a:Art-Net]] menyala [[g:LIVE]] & Wi-Fi Terkunci. 2) [[a:Failsafe]] aktif (Siaga). 3) [[a:Output Test Raw]] dalam kondisi [[g:MATI]]. 4) [[a:Master Dimmer]] di [[c:100%]] dan [[r:Blackout]] mati. 5) Cek baterai HP & nyalakan [[a:WakeLock]].",
    safety: "Aktifkan [[r:Live Lock (🔒 Locked)]] sebelum acara mulai dan pertimbangkan menyalakan [[a:3D Pause]] agar HP tetap adem selama acara berjam-jam.",
    related: ["setup_6", "m_livelock", "m_pause3d"]
  },
  {
    id: "sol_reset_color", cat: "solusi", tab: "dmx", badge: "SOLUSI CEPAT",
    title: "Atasi Warna & Gobo Reset Sendiri di Beam 271",
    aliases: "solusi warna hilang reset putih gobo polos prisma mati beam 271 redsun dim 255 lock auto nudge soft strobe",
    front: "Beberapa firmware Beam (seperti [[c:Redsun 271]]) mereset warna/gobo ke putih polos jika Dimmer turun di bawah [[c:255]] atau strobe hardware berubah.",
    when: "Saat warna Beam tiba-tiba balik putih atau gobo hilang setelah redup atau selesai Strobe.",
    effect: "Di [[a:Tab DMX → Editor Profil]] khusus profil Redsun 271, pastikan 3 pelindung ini aktif: [[g:Kunci Dimmer 255]], [[g:Anti-Reset Beam (Auto-Nudge)]], dan [[g:Software Strobe]].",
    safety: "Jika di tengah live ada 1 lampu terlanjur reset, cukup ketuk tombol [[a:↻ Refresh FX]] di bagian bawah Tab Fader (bisa di-pin ke Tab Custom) untuk langsung memulihkan warna & gobo.",
    related: ["dmx_profile_editor", "fd_faders_extra", "ind_beams"]
  },
  {
    id: "sol_strobe_symbol", cat: "solusi", tab: "ctrl", badge: "SOLUSI CEPAT",
    title: "Cegah Strobo Terkunci di Huruf / Simbol Random",
    aliases: "solusi strobo huruf simbol animasi random tidak keluar warna full blok ch 3 macro locate",
    front: "Pada Strobo matriks/grafis, nilai [[c:255]] pada kanal Pola/Macro langsung mengunci lampu ke animasi random sehingga warna 1 blok penuh tidak muncul.",
    when: "Saat Strobo malah menampilkan huruf/simbol atau gerak acak ketika baru ditambahkan.",
    effect: "Pastikan kanal Pola/Grafis dipetakan ke [[c:Auto/Macro]] dan nilai awalnya di [[a:Locate]] diset ke [[c:0]] (bawaan v7.0+ sudah otomatis [[g:R/G/B/W=0, Macro=0]]). Untuk warna polos di Color Chase, kanal [[c:W]] kini otomatis dinolkan.",
    safety: "Jika Strobo masih belum mau tampil 1 blok warna penuh, cek mode [[c:CH]] di layar LCD bodi Strobo lalu scan ulang sampai channel terakhir memakai [[a:Live Profile Mapper]].",
    related: ["fd_locate", "sol_scan", "fx_chase"]
  },

  /* ==========================================================================
     3. HEADER & BAR MASTER (10 KARTU)
     ========================================================================== */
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
  },

  /* ==========================================================================
     4. TAB CUSTOM SHOWBOARD (4 KARTU)
     ========================================================================== */
  {
    id: "c_pages", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Halaman Custom (Multi-Setup Acara)",
    aliases: "tab custom halaman page setup acara wedding dangdut koplo dj",
    front: "Memisahkan papan tombol pintasan menjadi beberapa halaman sesuai jenis acara (misal Halaman Resepsi, Halaman Koplo, Halaman Band).",
    when: "Saat kamu menangani berbagai macam acara dengan pilihan tombol andalan yang berbeda-beda.",
    effect: "Gunakan dropdown halaman untuk berpindah cepat, dan tombol [[a:+ Hal]], [[a:✎]], [[a:×]] untuk membuat, mengganti nama, atau menghapus halaman.",
    safety: "Semua tombol di Tab Custom bersifat [[g:pintasan non-destruktif]]—menghapus tombol atau halaman di Custom tidak pernah menghapus tombol aslinya di tab lain.",
    related: ["c_pickmode", "c_edit_layout", "setup_6"]
  },
  {
    id: "c_pickmode", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Mode Pilih Tombol (🎯 + Pilih Tombol)",
    aliases: "tab custom pilih tombol pin shortcut sematkan non destruktif",
    front: "Menyematkan tombol mana saja dari tab [[a:AI]], [[a:Live]], [[a:Fader]], [[a:FX & Chase]], atau [[a:Cue]] langsung ke papan Custom dalam 1 ketukan.",
    when: "Saat menyiapkan papan kontrol 1 layar sebelum acara supaya tidak repot pindah-pindah tab.",
    effect: "Tekan [[a:🎯 + Pilih Tombol]], buka tab asal, lalu ketuk tombol yang diinginkan (bergaris putus-putus cyan). Setelah selesai, tekan [[a:✓ Selesai]] di banner atas.",
    safety: "Tombol bahaya seperti [[r:Lamp OFF]], [[r:Reset Motor]], dan [[r:Reset Pabrik]] sengaja tidak bisa disematkan agar tidak terpencet tidak sengaja saat live.",
    related: ["c_edit_layout", "c_pin_brand_group", "m_livelock"]
  },
  {
    id: "c_edit_layout", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Atur Susunan, 8 Warna & 6 Ukuran Grid 4 Kolom",
    aliases: "tab custom atur susunan edit warna ukuran grid 4 kolom besar kecil kotak 1x1 2x1 2x2 4x2",
    front: "Mengatur urutan, mengganti label, mewarnai tombol ([[c:8 warna]]), dan mengatur ukuran kotak ([[c:1×1]] sampai [[c:4×2]]) agar nyaman ditekan jempol.",
    when: "Saat ingin membuat tombol penting (misal Hype atau MC) berukuran besar dan berwarna mencolok.",
    effect: "Tekan [[a:✎ Atur Susunan]], lalu atur urutan naik/turun ([[a:↑/↓]]), klik bulatan warna, dan pilih ukuran grid (1×1, 2×1, 2×2, 1×2, 4×1, 4×2). Lampu LED hijau otomatis menyala pada tombol toggle yang sedang aktif.",
    safety: "Mode Atur Susunan otomatis tersembunyi saat [[r:Live Lock]] aktif agar tata letak tidak berubah di tengah acara.",
    related: ["c_pickmode", "c_pages", "m_livelock"]
  },
  {
    id: "c_pin_brand_group", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Pin Filter Merek, Grup Bebas & Locate ke Custom",
    aliases: "tab custom pin merek grup lampu bebas locate refresh fx tombol pintar",
    front: "Tombol [[a:Filter Merek]] (misal Redsun/Lunar), [[a:★ Grup Bebas]], [[a:🎯 Locate]], dan [[a:↻ Refresh FX]] di Tab Fader semuanya bisa disematkan ke Tab Custom.",
    when: "Saat memakai rig campur merek atau banyak grup lampu dan ingin akses 1 sentuhan dari halaman utama.",
    effect: "Cukup aktifkan [[a:🎯 + Pilih Tombol]], buka Tab Fader, lalu ketuk chip merek atau grup yang mau dipin. Di Tab Custom tombol akan menyala aktif otomatis jika grup tersebut sedang terpilih.",
    safety: "Jika sebuah grup dihapus dari Tab Fader, pintasannya di Custom tidak menyebabkan error dan cukup dihapus lewat Mode Atur Susunan.",
    related: ["fd_groups", "fd_select_brand", "fd_locate"]
  },

  /* ==========================================================================
     5. TAB AI AUTO-DIRECTOR & CUE GENERATOR (8 KARTU)
     ========================================================================== */
  {
    id: "ai_director", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "AI Auto-Director (Pengarah Lampu Otomatis)",
    aliases: "tab ai auto director otomatis musik offline dsp flywheel beat",
    front: "Menjalankan gerakan, warna, gobo, prisma, Par LED, dan Strobo secara otomatis mengikuti musik secara [[g:100% offline]] di dalam HP.",
    when: "Saat operator perlu istirahat sebentar, acara santai panjang, atau ingin lampu otomatis mengikuti alur musik live.",
    effect: "Menganalisa Bass, Vokal, High, dan perubahan energi (Flux) secara real-time, lalu memilih pola & warna bertahap per 4–16 bar dengan transisi motor halus agar sabuk Beam awet.",
    safety: "Prioritas AI berada [[g:di bawah Look Instan, Cue, dan Flash]]—kapan pun kamu pencet MC, Cue, atau Flash, kendali langsung diambil alih olehmu tanpa harus mematikan AI dulu.",
    related: ["ai_phases", "ai_dna", "ai_copilot_flash"]
  },
  {
    id: "ai_phases", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "6 Fase Musik AI (Intro · Build · Drop · Break · MC · Standby)",
    aliases: "tab ai fase intro verse build up drop reff break freeze mc standby otomatis",
    front: "AI mengenali 6 kondisi panggung berbeda secara otomatis sehingga lampu tidak asal heboh saat lagu pelan atau saat MC berbicara.",
    when: "Terlihat langsung di lencana warna-warni di kanan judul AI Auto-Director dan pojok kiri layar 3D.",
    effect: "[[c:INTRO]]: gerak tenang & warna lembut. [[c:BUILD]]: lampu naik perlahan & chase membangun tegang. [[c:DROP]]: sapuan lebar + prisma bertahap + aksen Strobo/Ring LED. [[c:BREAK]]: freeze dramatis maks 4 dtk. [[c:MC]]: parkir rapi hangat. [[c:STANDBY]]: breathing halus saat hening ≥5 dtk.",
    safety: "Dilengkapi [[g:Wake Gate]] agar suara batuk, tepuk tangan, atau obrolan singkat tidak membangunkan lampu secara mendadak saat Standby.",
    related: ["ai_director", "ai_feedback_rl", "ai_audio_cal"]
  },
  {
    id: "ai_feedback_rl", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Tombol 👍 Cocok (+2), 👎 Ganti (-2), Bypass MC & Memori AI",
    aliases: "tab ai like dislike cocok ganti bypass mc memori belajar rl reinforcement learning reset memori",
    front: "Melatih selera AI secara langsung saat manggung dan menyediakan tombol [[a:🎤 Bypass MC]] untuk menonaktifkan deteksi bicara sementara.",
    when: "Tekan [[a:👍 Cocok]] jika kombinasi pola & warna terasa pas; tekan [[a:👎 Ganti]] jika kurang cocok agar langsung ganti tanpa menunggu bar habis.",
    effect: "Skor pilihan disimpan permanen ke [[c:Memori AI]] terpisah untuk tempo Slow & Fast. [[a:🎤 Bypass MC]] berguna saat lagu akustik/suling/vokal solo yang bass-nya tipis agar tidak salah masuk Mode MC.",
    safety: "Tombol [[r:Reset Memori AI]] ikut terkunci saat Live Lock aktif supaya hasil belajarmu tidak terhapus tak sengaja.",
    related: ["ai_director", "ai_phases", "ai_dna"]
  },
  {
    id: "ai_dna", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "4 Profil DNA Acara (Formal · Akustik · Koplo · Party/DJ)",
    aliases: "tab ai profil dna acara formal resepsi nikah akustik koplo dangdut party dj",
    front: "Mengatur batas kecepatan, lebar ayunan, pilihan palet warna, dan karakter pola AI agar sesuai dengan jenis acara.",
    when: "Pilih 1 kali sebelum acara dimulai, atau ganti di tengah acara (misal dari Formal saat akad ke Koplo saat hiburan).",
    effect: "[[a:Formal]]: pelan, rapi, tanpa strobe, warna warm/putih/biru. [[a:Akustik]]: sedang & tahan jeda vokal lebih lama. [[a:Koplo]]: lincah & kontras cerah. [[a:Party/DJ]]: cepat, agresif, dan mengizinkan aksen strobe di puncak Drop.",
    safety: "Meski memakai profil Koplo/Party, jika musik tiba-tiba pelan (<100 BPM & energi rendah), AI otomatis menahan diri ke mode [[g:Slow Ballad]] agar tidak merusak suasana.",
    related: ["ai_director", "ai_copilot_flash", "ai_hybrid"]
  },
  {
    id: "ai_copilot_flash", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Izin Co-Pilot (4 Sakelar), Peka & Auto-Flash Drop",
    aliases: "tab ai izin co pilot gerak pola warna dimmer chase gobo prisma auto flash drop peka sensitivitas",
    front: "Memungkinkan kamu membagi tugas dengan AI—misalnya AI menggerakkan [[c:Gerak/Pola]] saja sementara kamu mengatur [[c:Warna]] secara manual.",
    when: "Saat kamu ingin tetap memegang kontrol penuh atas warna atau dimmer tetapi malas menggerakkan pola secara manual.",
    effect: "Hilangkan centang pada salah satu dari 4 izin (Gerak, Warna, Dimmer/Chase, Gobo/Prisma) agar bagian itu langsung kembali tunduk ke fader manualmu. Slider [[a:Peka]] mengatur kepekaan deteksi hentakan bass.",
    safety: "[[a:Auto-Flash di Drop]] default-nya [[g:OFF]] demi menjaga keawetan shutter; nyalakan hanya jika menginginkan hentakan putih singkat di ketukan 1 Drop.",
    related: ["ai_director", "dmx_profile_editor", "m_flash"]
  },
  {
    id: "ai_audio_cal", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Sumber Audio AI & Kalibrasi Ruangan 3 Detik",
    aliases: "tab ai sumber input audio mic hp usb otg pemutar lagu internal mp3 kalibrasi 3 detik noise floor",
    front: "Memilih dari mana AI mendengarkan musik ([[a:Mic HP]], [[a:Soundcard USB OTG]], atau [[a:Pemutar Lagu Aplikasi]]) serta mengukur bising ruangan.",
    when: "Gunakan [[a:Pemutar Lagu Aplikasi]] saat latihan di rumah tanpa mengganggu sekitar; gunakan [[a:🎚 Kalibrasi 3 dtk]] saat di lokasi acara yang ramai.",
    effect: "Saat [[a:Kalibrasi 3 dtk]] ditekan, AI merekam tingkat bising latar selama 3 detik untuk menetapkan batas [[c:Noise Floor]] sehingga dengungan genset atau obrolan penonton tidak dianggap musik.",
    safety: "Kunci Anti-Bentrok otomatis mematikan Live Mic Beat atau Tes Mic saat AI dinyalakan agar mikrofon Android tidak berebut.",
    related: ["ind_mic", "lv_micbeat", "m_undo_audio_plot"]
  },
  {
    id: "ai_hybrid", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "AI Hybrid Online (Opsional & Fallback Offline)",
    aliases: "tab ai hybrid online gemini api cek suasana ganti lagu periodik irit kuota fallback offline",
    front: "Fitur tambahan opsional yang mengirim cuplikan audio singkat [[c:4.5 detik]] ke Gemini untuk mengenali nuansa lagu (hangat, santai, ceria, hype, atau MC).",
    when: "Saat HP punya koneksi internet stabil dan kamu ingin saran suasana warna/genre lebih cerdas saat ganti lagu.",
    effect: "Memakai API Key di kartu AI Cue Generator. Pilih [[a:Ganti Lagu Saja (Irit)]] atau [[a:Ganti Lagu + 60 dtk]], atau ketuk [[a:🔍 Cek Suasana]] manual kapan saja.",
    safety: "[[g:100% aman jika sinyal hilang]]: bila offline atau timeout >7.5 detik, mesin AI Offline tetap berjalan mulus tanpa kedip atau error.",
    related: ["ai_cuegen", "ai_director", "ai_dna"]
  },
  {
    id: "ai_cuegen", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "✨ AI Pembuat Tombol Cue (Teks → Tombol Cue)",
    aliases: "tab ai pembuat tombol cue generator teks kalimat bahasa indonesia offline gemini api termux llm",
    front: "Cukup ketik permintaan dalam bahasa Indonesia (misal: \"Buat 4 cue koplo\" atau \"Sapu kanan kiri biru cyan\"), otomatis jadi Tombol Cue siap pakai di Tab Cue.",
    when: "Saat ingin membuat banyak tombol Cue dalam hitungan detik tanpa merekam posisi fader satu per satu.",
    effect: "Tersedia 3 mesin: [[a:⚡ Offline Instan]] (tanpa internet, langsung jadi), [[a:🌐 Online Gemini API]] (ketikan bebas), dan [[a:📱 Lokal Termux LLM]] (127.0.0.1:8080). Otomatis cocokkan Color Wheel lintas merek.",
    safety: "Semua hasil buatan AI bisa dibatalkan dalam 1 klik dengan tombol [[a:↶ Undo]] di header. Pengaturan API Key ikut terkunci saat Live Lock aktif.",
    related: ["cue_builder_steps", "cue_banks_mode", "ai_hybrid"]
  },

  /* ==========================================================================
     6. TAB LIVE SHOW DECK (8 KARTU)
     ========================================================================== */
  {
    id: "lv_looks", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Look Instan (MC · Foto · Slow · Mid · Hype)",
    aliases: "tab live look instan tombol cepat mc sambutan foto cerah slow galau asik mid hype drop toggle non destruktif",
    front: "5 tombol suasana panggung siap pencet untuk situasi mendadak. [[a:Klik 1 = ON]], [[a:Klik 2 = OFF]] dan otomatis balik ke Cue/Fader sebelumnya.",
    when: "Saat MC tiba-tiba naik panggung, sesi foto keluarga, atau musik langsung naik ke bagian seru.",
    effect: "Mengendalikan [[g:Beam, Par LED, dan Strobo]] sekaligus (selama profil menyalakan [[a:Ikut Look & AI]]). Warna otomatis diterjemahkan ke Color Wheel tiap merek Beam.",
    safety: "Look Instan [[g:tidak pernah merusak]] posisi fader atau menghentikan Cue secara permanen—Cue hanya dijeda sementara dan otomatis lanjut saat Look dimatikan.",
    related: ["lv_safepark", "sol_layers", "c_pickmode"]
  },
  {
    id: "lv_safepark", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🅿 Safe Park (Khusus Beam)",
    aliases: "tab live safe park parkir aman dim 0 netral istirahat beam",
    front: "Memadamkan seluruh [[c:Beam]] ([[c:Dimmer 0]]) dan memulangkan kepalanya ke posisi tengah netral ([[c:Pan 127.5 · Tilt 127.5]]) tanpa mengubah Par LED dan Strobo.",
    when: "Saat jeda doa, makan, atau ingin mengistirahatkan sorotan Beam sambil membiarkan Par LED tetap menerangi panggung.",
    effect: "Hanya memengaruhi unit bertipe [[c:Beam]]; Par LED dan Strobo tetap mengikuti setelan terakhirnya. Klik sekali lagi untuk mematikan Safe Park dan kembali normal.",
    safety: "Lebih nyaman daripada Blackout jika kamu hanya ingin mematikan lampu Moving Head tanpa membuat panggung gelap total.",
    related: ["lv_looks", "m_blackout_master", "fd_locate"]
  },
  {
    id: "lv_contrast", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Pasangan Warna Kontras (Anti-Tabrak Warna Par)",
    aliases: "tab live pasangan warna kontras par biru merah ungu hijau putih gold kuning cyan pink",
    front: "Mengubah warna Beam luar–dalam menjadi pasangan warna yang paling kontras terhadap warna lampu Par LED di panggung.",
    when: "Saat warna panggung didominasi Par LED gelap (Biru/Merah/Ungu/Hijau) agar sorotan Beam tetap tajam menembus cahaya latar.",
    effect: "Bekerja sebagai tombol [[a:Toggle ON/OFF]] (klik 1 nyala, klik 2 balik warna asli). Warna otomatis dicocokkan ke Color Wheel setiap merek Beam (Redsun maupun Lunar).",
    safety: "Tidak mengubah posisi gerak, gobo, atau prisma—hanya menimpa warna secara non-destruktif di lapisan Warna Override.",
    related: ["lv_split", "sol_layers", "fd_palettes_swatch"]
  },
  {
    id: "lv_split", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Split Warna Lintas Merek & Grup",
    aliases: "tab live split warna 4 beam luar dalam kiri kanan ganjil genap semua target grup par strobe",
    front: "Membagi 2 warna ([[c:Warna A + Warna B]]) ke susunan lampu dalam pola [[a:Luar–Dalam]], [[a:Kiri–Kanan]], [[a:Ganjil–Genap]], atau [[a:Semua Warna A]].",
    when: "Saat ingin variasi kombinasi 2 warna simetris di panggung secara instan.",
    effect: "Pilih targetnya dulu ([[c:Beam]], [[c:Semua]], [[c:Par LED]], [[c:Strobe]], atau [[a:★ Grup Bebas]]), pilih Warna A & B, lalu ketuk pola split. Klik tombol yang sama lagi untuk melepas.",
    safety: "Karena memakai pemetaan warna pintar, 2 Redsun + 2 Lunar tetap mengeluarkan pasangan warna yang seragam meski angka DMX Color Wheel-nya berbeda.",
    related: ["lv_contrast", "fd_groups", "sol_mix"]
  },
  {
    id: "lv_pads", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Pad Cepat Posisi, Pola, Chase, Prisma & Gobo",
    aliases: "tab live pad cepat posisi tengah kipas silang penonton langit pola ballyhoo flyout dropslam cancan crowd stop fx prisma gobo mirror",
    front: "Kumpulan tombol pintasan panggung paling sering dipakai untuk mengganti arah bidik, pola populer, chase, prisma, dan gobo dalam 1 sentuhan.",
    when: "Saat bermain manual langsung (*busking*) mengikuti alur musik live tanpa harus membuka Tab Fader atau Tab FX.",
    effect: "Baris 1: 5 posisi pokok. Baris 2: 5 pola konser + [[r:■ Stop FX]]. Baris 3: sakelar [[a:Chase]], [[a:Prisma ON/OFF]], [[a:◎ Ganti Gobo]] (berputar tiap klik), dan [[a:⇄ Mirror FX]].",
    safety: "Kecepatan perpindahan Pad Posisi mengikuti setelan [[a:Snap 0s / Smooth]] di Bar Master.",
    related: ["fx_patterns", "fx_chase", "m_trans_cam_aim"]
  },
  {
    id: "lv_autobusk", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎲 Auto-Busk (Auto Variasi Mood per BPM)",
    aliases: "tab live auto busk otomatis variasi mood pelan santai asik mid hype party ketukan bpm",
    front: "Mengganti pola gerak, pasangan warna, gobo, prisma, Par LED, dan Strobo secara otomatis setiap [[c:8 / 16 / 32 ketukan BPM]] tanpa perlu mikrofon.",
    when: "Saat tidak memakai mikrofon / AI, tetapi ingin lampu terus berganti variasi secara rapi dan tidak monoton.",
    effect: "Cukup pilih Mood ([[a:Pelan]], [[a:Asik]], atau [[a:Hype]]) dan interval ketukan, lalu tekan [[a:▶ Auto-Busk]]. Menghormati sakelar [[a:Ikut Look & AI]] per profil lampu.",
    safety: "Jika [[a:AI Auto-Director]] dinyalakan, Auto-Busk otomatis dimatikan agar kedua mesin otomatis tidak saling tumpang tindih.",
    related: ["ai_director", "m_bpm_speed", "lv_micbeat"]
  },
  {
    id: "lv_micbeat", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎙 Live Mic Beat Pro (Bass Reactive)",
    aliases: "tab live mic beat bass reactive isolasi bass anti mc auto gain pembagi beat divider silent hold auto bpm dimmer pump",
    front: "Memicu langkah Chase, maju Cue, snap gerak, ganti warna, atau [[a:Dimmer Pump]] tepat setiap kali mikrofon menangkap hentakan kick bass.",
    when: "Saat ingin lampu benar-benar menyala/berpindah mengikuti pukulan drum bass panggung secara presisi.",
    effect: "[[a:Isolasi Bass (40–150Hz)]] menolak suara bicara MC; [[a:Auto-Gain]] menyesuaikan volume sound besar/kecil; [[a:Pembagi Beat (1×/½×/¼×)]] menjaga motor tetap rapi; [[a:Silent Hold]] menahan lampu diam saat jeda hening.",
    safety: "Hanya 1 fitur mic yang aktif pada satu waktu. Jika meteran tidak bergerak, cek izin mikrofon dan statusnya di [[a:Tab Indikator → Indikator Mic]].",
    related: ["ind_mic", "ai_audio_cal", "cue_trigger_curve"]
  },
  {
    id: "lv_safecmd", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🛡 Kontrol Aman Lampu (Lamp ON/OFF & Reset Motor)",
    aliases: "tab live kontrol aman tahan 3 detik lamp on off bohlam hidup mati reset motor beam",
    front: "Mengirim perintah [[a:Nyalakan Bohlam]], [[r:Matikan Bohlam]], atau [[a:Reset Motor]] ke seluruh Beam secara aman dengan syarat [[r:wajib ditahan 3 detik]].",
    when: "Saat bohlam Beam belum menyala setelah colok listrik, motor kepala Beam meleset, atau ingin mematikan bohlam saat selesai acara.",
    effect: "Setelah ditahan penuh 3 detik, nilai DMX perintah ([[c:Lamp ON=200]], [[c:Lamp OFF=100]], [[c:Reset=200]]) dikirim selama [[c:5 detik]] lalu otomatis kembali ke [[c:0]].",
    safety: "Tombol ini sengaja tidak bisa disematkan ke Tab Custom dan tidak langsung aktif jika tersenggol sebentar, sehingga [[g:aman dari mati bohlam tak sengaja]].",
    related: ["setup_1", "dmx_profile_editor"]
  },

  /* ==========================================================================
     7. TAB INDIKATOR (6 KARTU)
     ========================================================================== */
  {
    id: "ind_mic", cat: "indikator", tab: "indikator", badge: "TAB INDIKATOR",
    title: "Indikator Mic, Bar Suara & Tes Mic Anti-Bentrok",
    aliases: "tab indikator mic bar suara volume bass mid high tes mic stop mic pemilik ctx clip",
    front: "Memantau secara langsung apakah mikrofon benar-benar masuk (bar Volume, Bass, Vokal, High) dan fitur mana yang sedang memegang mikrofon.",
    when: "Saat AI Auto-Director atau Mic Beat terasa tidak merespons suara dan kamu ingin memastikan sinyal mic masuk.",
    effect: "Tekan [[a:🎙 Tes Mic]] untuk mengetes tangkapan suara tanpa menggerakkan lampu sedikit pun. Lencana [[r:CLIP!]] muncul jika suara terlalu keras/pecah.",
    safety: "Kunci [[g:Anti-Bentrok Mic]] memastikan hanya 1 pemilik (AI / Mic Beat / Tes Mic) yang aktif. Tekan [[r:■ Stop Mic]] untuk mematikan semua jalur mic sekaligus.",
    related: ["ai_audio_cal", "lv_micbeat", "ind_artnet"]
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
    aliases: "tab indikator radar prioritas layer pengendali lampu lepas matikan silang x",
    front: "Menunjukkan daftar lengkap seluruh lapisan pengendali lampu dari prioritas tertinggi ke terendah beserta tombol [[r:✕]] untuk langsung mematikannya.",
    when: "Saat bingung fitur apa yang sedang menahan lampu (misal lupa mematikan Test Raw, Look Instan, Warna Override, atau Cue).",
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

  /* ==========================================================================
     8. TAB KONTROL FADER MANUAL (6 KARTU)
     ========================================================================== */
  {
    id: "fd_select_brand", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Pilih Lampu, Filter Merek & Multi-Select Cerdas",
    aliases: "tab fader pilih lampu semua ganjil genap luar dalam kiri kanan filter merek redsun lunar multi select",
    front: "Memilih satu atau banyak lampu yang akan dikendalikan fader manual, lengkap dengan tombol filter otomatis berdasarkan [[a:Merek / Profil]] terpasang.",
    when: "Setiap kali ingin mengatur sudut, warna, atau fitur khusus (seperti Ring LED Lunar saja) tanpa mengubah merek lainnya.",
    effect: "Ketuk tombol cepat (Semua, Ganjil, Genap, Luar, Dalam) atau chip merek (misal [[a:Redsun (2)]], [[a:Lunar (2)]]). Jika memilih campuran 2 merek sekaligus, fader menampilkan gabungan channel aktif secara cerdas.",
    safety: "Menggeser fader ekstra (misal Ring LED) saat memilih campuran merek [[g:hanya mengirim ke unit yang punya channel itu]], tidak mengganggu unit lain.",
    related: ["fd_groups", "fd_faders_extra", "c_pin_brand_group"]
  },
  {
    id: "fd_groups", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "★ Grup Lampu Bebas (Custom Groups)",
    aliases: "tab fader grup lampu bebas custom groups tambah grup simpan pilihan target chase split",
    front: "Menyimpan kombinasi pilihan lampu apa saja menjadi 1 tombol grup pribadi (misal *Beam Atas*, *Beam Lantai*, atau *Strobo Tengah*).",
    when: "Saat kamu punya susunan rig banyak atau campuran dan sering memilih kelompok lampu tertentu berulang kali.",
    effect: "Pilih lampu yang diinginkan lalu tekan [[a:★ + Grup]] dan beri nama. Grup baru langsung muncul di baris Merek, otomatis tersedia di target [[a:Chase]] & [[a:Split Warna]], dan bisa di-pin ke [[a:Tab Custom]].",
    safety: "Menghapus 1 lampu di Tab Rig otomatis menyesuaikan isi grup agar tidak ada nomor lampu yang nyasar.",
    related: ["fd_select_brand", "fx_chase", "lv_split"]
  },
  {
    id: "fd_locate", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "🎯 Tombol Locate (1 Klik Posisi Bersih)",
    aliases: "tab fader locate nilai awal bersih default reset fader posisi home cek lampu",
    front: "Mengembalikan lampu yang sedang dipilih ke [[a:nilai awal bersih]] sesuai profil masing-masing dalam 1 ketukan.",
    when: "Saat soundcheck ingin cepat menyalakan lampu ke posisi Home putih polos, atau saat Strobo/Beam habis diutak-atik dan ingin balik bersih.",
    effect: "Untuk Beam: [[c:Dim 255]], posisi [[c:Home Pan/Tilt]], warna putih, Gobo/Prisma/Strobe/Ring LED = [[c:0]]. Untuk Strobo: [[c:Dim 255]] dengan [[g:R/G/B/W=0 & Macro=0]] agar aman dari simbol random.",
    safety: "Nilai Locate tiap profil bisa kamu ubah sendiri di [[a:Tab DMX → Editor Profil → Nilai Awal (Locate)]]. Tombol Locate juga bisa di-pin ke Tab Custom.",
    related: ["dmx_profile_editor", "sol_strobe_symbol", "setup_5"]
  },
  {
    id: "fd_aim_mirror", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Telemetri 16-bit, Bidik Cepat & ⇄ Mirror Pan",
    aliases: "tab fader telemetri 16 bit optik jarak diameter bidik cepat tengah kipas silang penonton mirror pan simetris",
    front: "Menampilkan angka [[c:Pan/Tilt 16-bit]] (Coarse.Fine) & ukuran sorotan lantai, plus 4 tombol bidik cepat dan sakelar [[a:⇄ Mirror Pan]].",
    when: "Saat mengatur pose simetris 4 Beam secara manual sebelum merekam Tombol Cue.",
    effect: "Jika [[a:⇄ Mirror Pan]] menyala dan kamu memilih Beam kiri + kanan sekaligus, menggeser fader [[c:Pan]] ke luar otomatis menggerakkan sisi kanan berlawanan arah secara simetris.",
    safety: "Kotak Bidik Cepat otomatis bersembunyi saat hanya Par LED atau Strobe yang dipilih agar tampilan fader tetap ringkas.",
    related: ["m_trans_cam_aim", "fd_palettes_swatch", "cue_builder_steps"]
  },
  {
    id: "fd_palettes_swatch", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Palette Cepat (Posisi & Warna) & Swatch Warna Semantik",
    aliases: "tab fader palette cepat posisi warna swatch color wheel rgbw semantik lintas merek",
    front: "Menyimpan dan memanggil posisi (Vokal, Musik, Penonton, Langit) atau warna favorit secara terpisah dari Cue, serta memilih warna instan lewat [[a:Swatch]].",
    when: "Saat ingin mengubah arah sorotan saja tanpa mengubah warna, atau mengganti warna saja tanpa mengubah posisi.",
    effect: "Ketuk [[a:+ Posisi]] / [[a:+ Warna]] untuk menyimpan kondisi saat ini jadi Palette baru. Menekan [[a:Swatch Warna]] otomatis mencari warna terdekat di [[g:Color Wheel profil tiap merek Beam]] sekaligus mengatur RGBW pada Par/Strobo.",
    safety: "Semua tombol Palette dan Swatch bisa disematkan ke Tab Custom lewat Mode Pilih Tombol.",
    related: ["m_trans_cam_aim", "sol_mix", "c_pickmode"]
  },
  {
    id: "fd_faders_extra", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Fader Manual Adaptif (Prisma 2, Ring LED) & ↻ Refresh FX",
    aliases: "tab fader slider manual dimmer pan tilt color gobo prisma 2 ring led frost zoom focus pt speed refresh fx",
    front: "Deretan slider kontrol penuh yang otomatis menampilkan seluruh channel aktif ([[c:> 0]]) dari profil lampu terpilih—termasuk [[a:Prisma 2]] dan [[a:Ring LED]].",
    when: "Saat mengatur detail efek optik, fokus lensa, warna cincin Ring LED (Lunar 260 V2), atau RGBW/Macro secara manual.",
    effect: "Fader [[c:Ring LED Dim / Warna / Efek]] dan [[c:Prisma 2]] [[g:otomatis hanya muncul]] jika lampu terpilih memilikinya (sehingga tampilan Redsun 271 tetap bersih). Preview 3D ikut menyalakan cincin Ring LED di kepala Beam.",
    safety: "Tombol [[a:↻ Refresh FX]] di bawah fader mengirim sinyal pemulih mikro ke Beam agar Color/Gobo/Prisma yang sempat reset di Redsun 271 langsung hidup kembali.",
    related: ["sol_reset_color", "fd_select_brand", "dmx_profile_editor"]
  },

  /* ==========================================================================
     9. TAB FX & CHASE (4 KARTU)
     ========================================================================== */
  {
    id: "fx_patterns", cat: "fx", tab: "fx", badge: "TAB FX & CHASE",
    title: "40 Pola Gerakan Beam (Ukuran · Siklus · Selisih Fase)",
    aliases: "tab fx pola gerakan 40 pattern ballyhoo flyout dropslam cancan crowdscan ukuran size siklus period selisih fase spread",
    front: "Mesin gerak otomatis berisi [[c:40 pola panggung]] (10 pola konser utama + 30 bentuk geometris) yang menggerakkan Beam di sekitar posisi dasarnya.",
    when: "Saat ingin Beam bergerak dinamis tanpa harus membuat puluhan langkah Cue manual.",
    effect: "[[a:Ukuran (DMX)]]: seberapa lebar ayunan. [[a:Siklus]]: durasi 1 putaran (detik atau ketukan bila Sync BPM aktif). [[a:Selisih Fase]]: jarak keterlambatan antar-lampu (0% kompak bersamaan, 25–50% bergelombang).",
    safety: "Jika [[a:Pan/Tilt Limiter]] aktif di Tab Rig, pola berukuran besar tetap aman dan otomatis tertahan di dalam batas area panggung.",
    related: ["fx_mirror_dir", "fx_bake_cue", "rig_limiter"]
  },
  {
    id: "fx_mirror_dir", cat: "fx", tab: "fx", badge: "TAB FX & CHASE",
    title: "Arah Pola, ⇄ Mirror/Wings & Ke Pilihan",
    aliases: "tab fx arah maju mundur mirror wings simetri kiri kanan ke pilihan target beam",
    front: "Mengatur arah putaran pola, membuat gerakan kiri–kanan [[a:simetris seperti sayap (Mirror/Wings)]], serta membatasi pola hanya ke Beam terpilih.",
    when: "Saat ingin 4 Beam bergerak simetris keluar–masuk atau ingin hanya 2 Beam luar yang bergerak sementara 2 Beam dalam diam.",
    effect: "[[a:⇄ Mirror/Wings]] membalik arah Pan sisi kanan dan menyamakan fase dari luar ke dalam. [[a:Ke Pilihan]] memindahkan target FX hanya ke Beam yang sedang terpilih di Tab Fader.",
    safety: "Menekan [[a:Simpan Pola]] menyimpan resep Ukuran, Siklus, Fase, dan Mirror ke daftar Preset Pola Tersimpan agar bisa dipanggil 1 klik (dan bisa di-pin ke Custom).",
    related: ["fx_patterns", "fx_bake_cue", "lv_pads"]
  },
  {
    id: "fx_bake_cue", cat: "fx", tab: "fx", badge: "TAB FX & CHASE",
    title: "Jadikan Cue (Bake to Cue · 8 / 12 / 16 Step)",
    aliases: "tab fx jadikan cue bake steps 8 12 16 rekam pola chase jadi tombol cue",
    front: "Merekam pola gerakan FX dan/atau Chase yang sedang berjalan menjadi [[a:1 Tombol Cue multi-step berulang (Loop ON)]] di Tab Cue.",
    when: "Saat kamu menemukan kombinasi pola gerak + chase yang keren dan ingin menyimpannya sebagai tombol Cue permanen.",
    effect: "Pilih kehalusan potongan ([[c:8 / 12 / 16 Cue]]) lalu tekan [[a:Jadikan Cue]]. Sistem mengambil sampel otomatis sepanjang 1 siklus penuh dan menyimpannya ke Bank Cue aktif.",
    safety: "Untuk pola gerak murni, kamu juga bisa merekam [[a:FX Hidup]] langsung di Pembuat Cue Tab Cue agar gerak lebih halus dan bisa diubah BPM-nya kapan saja.",
    related: ["cue_builder_steps", "fx_patterns", "fx_chase"]
  },
  {
    id: "fx_chase", cat: "fx", tab: "fx", badge: "TAB FX & CHASE",
    title: "Dimmer FX & Color Chase (Beam · Par · Strobe · Grup)",
    aliases: "tab fx dimmer chase color chase running wings in out ganjil genap sparkle swap rainbow grup strobo w nol",
    front: "Menjalankan efek kedip berjalan ([[a:Running]], [[a:Wings]], [[a:Ganjil–Genap]], [[a:Sparkle]]) dan ganti warna berjalan ([[a:2-Color Swap]], [[a:Rainbow]]).",
    when: "Saat puncak lagu atau ingin efek lampu menyala bergantian dari kiri ke kanan maupun dari tengah ke pinggir.",
    effect: "Bisa menargetkan [[c:Beam]], [[c:Semua]], [[c:Par+Strobe]], [[c:Par]], [[c:Strobe]], maupun [[a:★ Grup Bebas]]. Pada Beam, Color Chase otomatis mencocokkan warna ke Color Wheel masing-masing merek.",
    safety: "Pada [[c:Strobo]], Color Chase otomatis menolkan kanal [[c:W (Putih)]] agar warna RGB yang sedang berjalan tampil murni dan tidak tertutup putih.",
    related: ["fd_groups", "sol_strobe_symbol", "lv_pads"]
  },

  /* ==========================================================================
     10. TAB CUE & AUTO-SHOW (7 KARTU)
     ========================================================================== */
  {
    id: "cue_banks_mode", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Bank Cue & Sakelar Mode Live / ✎ Edit",
    aliases: "tab cue bank cue tambah ubah hapus mode live edit tombol cue mandiri",
    front: "Mengelompokkan Tombol Cue ke dalam beberapa Bank (misal per lagu atau per sesi acara) dengan 2 tampilan: [[a:Mode Live]] (grid tombol besar) dan [[a:✎ Edit]] (pengaturan detail).",
    when: "Gunakan Mode Live saat acara agar tombol besar mudah dipencet; pindah ke Mode Edit saat ingin mengatur ulang nama, warna tag, fade, atau urutan Cue.",
    effect: "Setiap Tombol Cue di Mode Live bekerja [[a:Klik 1 = ON]], [[a:Klik 2 = OFF]] (balik mulus ke fader dasar). Di Mode Edit kamu bisa duplikat, perbarui isi, tambah step, atau ubah Fade Massal.",
    safety: "Tombol [[a:✎ Edit]], tambah/hapus Bank, dan Pembuat Cue otomatis tersembunyi saat [[r:Live Lock]] aktif.",
    related: ["cue_transport", "cue_builder_steps", "m_livelock"]
  },
  {
    id: "cue_transport", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Transport Cue (▶ GO · ⏮ BACK · ⏸ Jeda · ▶ Putar Bank · ■ Stop)",
    aliases: "tab cue transport go back jeda pause putar bank stop loop bank fade massal",
    front: "Kendali pemutaran panggung untuk memajukan langkah Cue secara manual maupun memutar seluruh isi Bank secara berurutan.",
    when: "[[a:▶ GO]] dipakai untuk Cue bertipe Manual GO (seperti teater/seremoni); [[a:▶ Putar Bank]] dipakai untuk menjalankan seluruh tombol dalam 1 Bank otomatis.",
    effect: "[[a:⏮ BACK]] mundur ke step/Cue sebelumnya; [[a:⏸ Jeda]] menahan progres sementara; [[a:■ Stop]] melepas Cue dan kembali ke Fader Dasar. Centang [[a:Loop Bank]] agar daftar Bank berputar terus.",
    safety: "Saat [[a:Look Instan]] (misal MC) dinyalakan, Cue yang sedang jalan otomatis dijeda sementara dan langsung lanjut dari posisi terakhir saat Look dimatikan.",
    related: ["cue_banks_mode", "cue_trigger_curve", "lv_looks"]
  },
  {
    id: "cue_builder_steps", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Pembuat Tombol Cue Mandiri & Rekam Multi-Step",
    aliases: "tab cue buat tombol cue baru rekam step multi step loop tombol simpan cue",
    front: "Menyimpan 1 tampilan diam maupun rangkaian banyak langkah ([[a:Step 1 → Step 2 → Step 3...]]) ke dalam [[g:1 Tombol Cue Mandiri]].",
    when: "Saat ingin membuat tombol rangkaian sendiri—misalnya Step 1 sorot kiri biru, Step 2 sorot kanan cyan—yang langsung jalan bolak-balik saat ditekan.",
    effect: "Atur lampu di Tab Fader, tekan [[a:+ Rekam Step]], ubah posisi lampu lagi, tekan [[a:+ Rekam Step]], beri nama, centang [[a:🔁 Loop Tombol]] bila ingin berulang terus, lalu tekan [[a:💾 Simpan Jadi Tombol Cue]].",
    safety: "Jika hanya ingin 1 tampilan tetap (1 Look), cukup langsung atur lampu lalu tekan [[a:💾 Simpan Jadi Tombol Cue]] tanpa perlu menekan + Rekam Step.",
    related: ["cue_trigger_curve", "cue_mask_timecode", "ai_cuegen"]
  },
  {
    id: "cue_trigger_curve", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Trigger (Timer · Auto-Beat · Manual GO), Kurva & Snap Col/Gobo",
    aliases: "tab cue trigger timer auto beat manual go kurva fade smooth linear snap pindah col gobo 0 50 100",
    front: "Menentukan kapan langkah Cue berpindah ke step berikutnya dan seberapa halus transisi gerakan serta perubahan warna/gobonya.",
    when: "Atur saat membuat Cue atau di Mode Edit sesuai kebutuhan lagu dan seremoni.",
    effect: "[[a:⏱ Timer]]: pindah otomatis setelah Fade + Tahan (dtk). [[a:🎵 Auto-Beat]]: pindah tiap [[c:1/2/4/8 Beat]] (mengikuti BPM atau Live Mic Beat). [[a:👆 Manual GO]]: berhenti menunggu kamu tekan [[a:▶ GO]]. [[a:Pindah Col/Gobo]] mengatur di titik [[c:0%/50%/100%]] warna/gobo berpindah.",
    safety: "Kurva [[a:Smooth]] membuat start dan stop motor Beam lebih lembut dibanding Linear atau Snap (0 detik).",
    related: ["cue_mib", "cue_builder_steps", "lv_micbeat"]
  },
  {
    id: "cue_mask_timecode", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Filter Parsial (Simpan Bagian), FX Hidup, Timecode & Tag AI",
    aliases: "tab cue filter parsial mask simpan posisi warna dimmer gobo prisma fx hidup timecode lagu tag ai",
    front: "Memilih bagian apa saja yang disimpan dalam Cue (misal [[c:Warna saja]] tanpa mengubah posisi), menyertakan FX hidup, memicu Cue di detik lagu tertentu, atau memberi [[a:Tag AI]].",
    when: "Gunakan Filter Parsial jika ingin membuat tombol Cue khusus warna/gobo saja; gunakan [[a:Timecode]] jika ingin Cue menyala otomatis di detik lagu tertentu.",
    effect: "Centang [[a:FX Hidup]] untuk menyimpan pola gerak & Chase yang sedang berjalan ke dalam Cue. Isi [[a:Tag AI]] (Intro/Build/Drop/Break/MC) agar [[a:AI Auto-Director]] ikut memakai tombol Cue buatanmu saat fase tersebut terjadi.",
    safety: "Timecode bekerja otomatis saat lagu diputar lewat pemutar lagu lokal di header (selama Auto-Show MP3 tidak sedang aktif).",
    related: ["cue_builder_steps", "ai_director", "m_undo_audio_plot"]
  },
  {
    id: "cue_mib", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "MIB (Move-In-Black · Gerak Saat Gelap)",
    aliases: "tab cue mib move in black gerak saat gelap pindah posisi diam gelap baru nyala",
    front: "Menggerakkan kepala Beam ke posisi tujuan [[g:saat lampu masih gelap]], lalu cahayanya baru menyala setelah posisi kepala lampu hampir sampai.",
    when: "Saat pindah dari kondisi gelap ke sorotan tertentu (seperti pembukaan panggung atau sorot MC) agar tidak terlihat garis cahaya menyapu lantai dulu.",
    effect: "Selama [[c:60%]] waktu fade pertama, [[c:Pan & Tilt]] bergerak dengan [[c:Dimmer 0]]; pada [[c:40%]] waktu sisanya, cahaya baru dibuka menuju terang target.",
    safety: "MIB hanya berjalan pada Beam yang kondisi awalnya gelap ([[c:Dimmer ≤ 3]]) dan durasi fade lebih dari [[c:0.08 detik]] (bukan Snap).",
    related: ["cue_trigger_curve", "cue_builder_steps"]
  },
  {
    id: "cue_autoshow", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "🎵 Auto-Show dari File Musik (Edit Tipis-Tipis)",
    aliases: "tab cue auto show file musik mp3 wav analisa generate timeline segmen edit tipis",
    front: "Menganalisa file [[c:MP3/WAV]] secara offline untuk menghitung BPM dan energi lagu, lalu otomatis menyusun daftar segmen (Intro, Verse, Build, Drop, Outro) yang bisa kamu edit sendiri.",
    when: "Saat ingin menyiapkan pertunjukan otomatis sinkron dengan lagu pembukaan, tarian, atau pengiring tetap.",
    effect: "Pilih MP3/WAV → tekan [[a:⚡ Analisa & Generate Show]] → ubah pola, warna, kecepatan, Chase, atau Strobe per detik jika perlu → tekan [[a:▶ Putar Musik + Show]]. Mendukung Beam, Par LED, dan Strobo.",
    safety: "Gunakan tombol [[a:+ Segmen]] untuk menambah titik perubahan manual di detik yang tepat (misal pas ledakan reff).",
    related: ["m_undo_audio_plot", "dmx_profile_editor"]
  },

  /* ==========================================================================
     11. TAB TEST MANUAL RAW (4 KARTU)
     ========================================================================== */
  {
    id: "tst_raw", cat: "test", tab: "test", badge: "TAB TEST",
    title: "Mode Test Manual Raw (0–255 Murni · Anti-Bentrok)",
    aliases: "tab test manual raw 0 255 murni bypass output test cek channel asli",
    front: "Mengirim angka mentah [[c:0–255]] langsung ke setiap channel lampu untuk mengecek fungsi fisik tanpa campur tangan mesin Live.",
    when: "Saat mengetes lampu baru, mengecek kerusakan channel, atau mencari urutan channel DMX lampu tanpa buku manual.",
    effect: "Begitu [[a:▶ Aktifkan Output Test]] menyala, seluruh mesin Live (Fader, FX, Chase, Cue, Flash, AI) [[r:dibypass total]]. Art-Net tetap bisa menyala seperti biasa.",
    safety: "[[r:Wajib matikan Output Test]] setelah selesai mengetes agar aplikasi kembali ke Mesin Live. Tab Test otomatis terkunci saat [[r:Live Lock]] aktif.",
    related: ["tst_scan_target", "tst_live_mapper", "sol_layers"]
  },
  {
    id: "tst_scan_target", cat: "test", tab: "test", badge: "TAB TEST",
    title: "Target Tes, Scan (8–32CH), Reset 0 & Tes Nyala",
    aliases: "tab test target tes scan 8 12 14 16 18 20 24 32 ch reset semua 0 tes nyala dim open",
    front: "Memilih unit lampu yang sedang dites, memperluas jumlah fader scan hingga [[c:32 CH]], serta tombol cepat [[a:Reset Semua 0]] dan [[a:Tes Nyala]].",
    when: "Saat mengetes unit dengan jumlah channel lebih banyak dari profil saat ini (misal Strobo 14CH/16CH atau Beam 20CH).",
    effect: "Ubah dropdown [[a:Scan]] dari *Auto Profil* ke angka [[c:8–32 CH]] agar semua fader channel muncul lengkap. [[a:Tes Nyala (Dim+Open)]] langsung membuka Dimmer, Shutter Open, dan memposisikan Pan/Tilt tengah.",
    safety: "Saat mencari warna full blok Strobo yang bermasalah, tekan [[a:Reset Semua 0]] dulu lalu naikkan Dimmer saja dan geser channel lain satu per satu.",
    related: ["tst_live_mapper", "sol_scan", "sol_strobe_symbol"]
  },
  {
    id: "tst_live_mapper", cat: "test", tab: "test", badge: "TAB TEST",
    title: "💾 Live Profile Mapper (Scan Langsung Jadi Profil Baru)",
    aliases: "tab test live profile mapper tandai fungsi channel simpan jadi profil baru tanpa manual strobo lunar",
    front: "Memetakan fungsi tiap channel langsung di samping fader Raw saat mengetes lampu fisik, lalu menyimpannya menjadi [[a:Profil Lampu Baru]] dalam 1 klik.",
    when: "Saat menemukan urutan channel lampu merek baru atau Strobo langsung di lapangan tanpa perlu mencatat di kertas.",
    effect: "Di sisi kanan tiap fader Raw (`Ch1`, `Ch2`, ...) pilih fungsinya (Dimmer, Pan, Tilt, Color, Macro, R/G/B/W, Ring LED, dll.). Setelah selesai, tekan [[a:💾 Simpan Jadi Profil Baru]]—profil langsung tersimpan ke Bank Profil dan diterapkan ke unit target.",
    safety: "Jika kamu memilih fungsi yang sama di dua channel, sistem otomatis memindahkannya agar [[g:tidak ada channel ganda]] dalam satu profil.",
    related: ["setup_3", "sol_scan", "dmx_profile_editor"]
  },
  {
    id: "tst_shutter_cal", cat: "test", tab: "test", badge: "TAB TEST",
    title: "Kalibrasi Cepat Shutter 1-Klik (Open · Closed · Pelan · Cepat)",
    aliases: "tab test kalibrasi cepat shutter open diam tutup closed strobe pelan cepat terbalik invert",
    front: "Menyimpan langsung angka DMX Shutter dari fader Raw yang terlihat di lampu asli supaya tombol Blinder, Beam Hit, Strobe, dan Software Strobe akurat 100%.",
    when: "Saat kedip Strobe terbalik arahnya atau lampu tidak mau menyala/menutup rapat saat di-Flash.",
    effect: "Geser fader channel Shutter (berwarna cyan) hingga lampu terlihat nyala diam → tekan [[a:✓ Open (Diam)]]; geser hingga tertutup rapat → tekan [[a:✓ Tutup (Closed)]]; ulangi untuk [[a:Strobe Pelan]] dan [[a:Strobe Cepat]].",
    safety: "Arah kurva terbalik ([[c:Invert]]) otomatis terdeteksi jika angka Strobe Pelan lebih besar dari Strobe Cepat, dan langsung dikirim ke Failsafe ESP32.",
    related: ["dmx_profile_editor", "m_flash", "setup_3"]
  },

  /* ==========================================================================
     12. TAB RIG & KALIBRASI FISIK (6 KARTU)
     ========================================================================== */
  {
    id: "rig_stage_preset", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Dimensi Panggung, Siluet 1.7m, Preset Rig & Denah 2D",
    aliases: "tab rig dimensi panggung lebar dalam tinggi truss siluet manusia 1.7m preset cepat 4 beam redsun 2 lunar full rig denah 2d png",
    front: "Mengatur ukuran panggung asli (meter), menampilkan patokan tinggi orang [[c:1.7m]], memuat formasi rig siap pakai, dan mengekspor [[a:Denah Rig 2D (PNG)]].",
    when: "Saat baru tiba di lokasi acara dengan ukuran panggung/truss baru atau ingin langsung memuat formasi [[a:2 Redsun + 2 Lunar]].",
    effect: "Grid lantai 3D selalu berskala tepat [[c:1 kotak = 1m × 1m]]. Preset [[a:2 Redsun + 2 Lunar]] otomatis menyusun 2 Redsun di luar & 2 Lunar di dalam lengkap dengan alamat DMX-nya.",
    safety: "Mengganti Preset Rig Cepat akan mengganti susunan lampu & Cue aktif, tetapi tersedia tombol [[a:Urungkan (Undo)]] di notifikasi Toast jika salah tekan.",
    related: ["setup_2", "sol_mix", "m_undo_audio_plot"]
  },
  {
    id: "rig_limiter", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "🚧 Pan / Tilt Limiter (Batas Area Aman)",
    aliases: "tab rig pan tilt limiter batas area aman min max tenda silau mc",
    front: "Membatasi rentang gerak maksimal [[c:Pan (Min–Max)]] dan [[c:Tilt (Min–Max)]] semua Beam saat mode Live.",
    when: "Saat panggung berada di bawah tenda pendek, dekat dinding belakang, atau ingin mencegah sorotan mengenai mata MC/operator.",
    effect: "Centang [[a:Aktif]] lalu isi batas aman (default [[c:Pan 20–235]], [[c:Tilt 25–220]]). Baik Fader, Pola FX, Cue, maupun AI tidak akan pernah mengirim sudut di luar batas tersebut.",
    safety: "Batas Limiter ikut dikirim ke [[g:Failsafe ESP32]] sehingga meski Wi-Fi putus, ayunan otomatis ESP32 tetap aman di dalam batas.",
    related: ["setup_4", "dmx_failsafe", "fx_patterns"]
  },
  {
    id: "rig_crud_clone", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Tambah, Duplikat, Hapus & 🧬 Clone Cue",
    aliases: "tab rig tambah lampu duplikat hapus clone cue fixture cloning salin data cue",
    front: "Menambah/menghapus unit lampu (maks [[c:16 lampu]]) serta fitur [[a:🧬 Clone Cue]] untuk menambah lampu baru yang langsung mewarisi seluruh gerakan Cue dari lampu acuan.",
    when: "Gunakan [[a:🧬 Clone Cue]] saat menambah unit baru (misal dari 4 Beam jadi 6 Beam) agar tidak perlu merekam ulang puluhan tombol Cue dari nol.",
    effect: "[[a:+ Tambah Lampu]]: tambah lampu baru dengan nilai bersih Locate. [[a:Duplikat]]: gandakan lampu aktif + data Cue-nya. [[a:🧬 Clone Cue]]: pilih nomor lampu acuan mana saja untuk disalin profil dan seluruh data Cue-nya.",
    safety: "Alamat DMX lampu baru otomatis diletakkan setelah channel terakhir yang terpakai agar tidak menimpa lampu yang sudah ada.",
    related: ["rig_profile_autoconv", "setup_2", "cue_builder_steps"]
  },
  {
    id: "rig_profile_autoconv", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Merek / Profil per Lampu & Auto-Convert Warna Cue",
    aliases: "tab rig tipe lampu merek profil per fixture profile multi merek auto convert cue palette redsun lunar",
    front: "Memilih tipe dan [[a:Merek / Profil spesifik]] untuk masing-masing unit lampu, disertai [[a:Auto-Convert]] warna Cue & Palette saat merek diganti.",
    when: "Saat mencampur unit beda merek (misal L1 & L4 Redsun 271, L2 & L3 Lunar 260 V2) atau mengganti unit lama ke merek baru.",
    effect: "Ubah dropdown [[a:Merek / Profil Lampu Ini]] sesuai unit fisiknya. Jika centang [[a:Auto-Convert]] aktif, seluruh angka DMX warna di Cue & Palette lama otomatis diterjemahkan ke Color Wheel merek barunya.",
    safety: "Semua fungsi profil baru (footprint, sudut lensa default, Dim-Lock, Shutter, dan Failsafe ESP32) langsung berlaku terpisah untuk unit ini saja.",
    related: ["sol_mix", "dmx_profile_editor", "fd_select_brand"]
  },
  {
    id: "rig_addr_pos", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Alamat DMX, Sudut Lensa, Koordinat X/Y/Z & Bracket",
    aliases: "tab rig alamat dmx sudut lensa beam angle koordinat posisi x y z bracket par strobe",
    front: "Mengatur alamat awal DMX lampu aktif, sudut bukaan cahaya (derajat), posisi fisik 3D dari tengah panggung (meter), serta arah bracket Par LED/Strobo.",
    when: "Saat menyesuaikan letak lampu di layar 3D dengan posisi gantungan atau totem fisik di panggung.",
    effect: "[[c:X]]: kiri (-) ke kanan (+). [[c:Y]]: tinggi lensa dari lantai. [[c:Z]]: belakang (-) ke depan/penonton (+). Untuk Par/Strobe, kotak [[a:Sudut Bracket Fisik]] muncul agar arah sorotan bisa diarahkan ke tengah.",
    safety: "Perhatikan teks [[c:Ch X–Y]] di atas kotak Alamat DMX untuk memastikan rentang channel unit 16CH/20CH tidak saling bertabrakan.",
    related: ["setup_2", "dmx_autopatch_table", "m_trans_cam_aim"]
  },
  {
    id: "rig_cal_physical", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Kalibrasi Fisik (Gantung/Berdiri · Base Yaw · Invert · Trim Nol)",
    aliases: "tab rig kalibrasi fisik posisi pasang gantung berdiri totem arah base yaw colokan invert pan tilt rentang trim nol",
    front: "Menyelaraskan cara pemasangan fisik lampu di panggung (gantung di truss vs berdiri di lantai, arah colokan kabel, dan kelurusan titik tengah).",
    when: "Saat Beam ditaruh berdiri di lantai/totem, colokan menghadap samping/belakang, atau 1 unit agak miring dibanding yang lain.",
    effect: "Atur [[a:Gantung/Berdiri]] dan [[c:Arah Base (0°/90°/180°/270°)]]. Gunakan [[a:Invert Pan/Tilt]] jika arah gerak terbalik, sesuaikan [[c:Rentang (°)]] (540°/270°), dan geser [[c:Trim Nol (±30 DMX)]] untuk meluruskan posisi nol.",
    safety: "Garis kecil biru pada alas Beam 3D menunjukkan arah depan base lampu agar kamu mudah mencocokkannya dengan arah colokan di panggung asli.",
    related: ["setup_4", "rig_limiter", "m_trans_cam_aim"]
  },

  /* ==========================================================================
     13. TAB DMX, ART-NET, LIBRARY & FOLDER ZASKIA3D (7 KARTU)
     ========================================================================== */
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
  }
];

/* ============================================================================
   STATE & PERSISTENCE (0% BEBAN SAAT OVERLAY TERTUTUP)
   ============================================================================ */
let encyOpen = false;
let encyCat = "all";
let encyQuery = "";
let encyViewMode = "card"; // "card" | "list"
let encyActiveIdx = 0;
let encyFiltered = [];
let encyFavs = new Set();
let encyScrollTimer = null;

function loadEncyFavs() {
  encyFavs = new Set();
  try {
    const raw = localStorage.getItem(ENCY_FAV_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach((id) => { if (typeof id === "string") encyFavs.add(id); });
    }
  } catch (e) {}
}

function saveEncyFavs() {
  try { localStorage.setItem(ENCY_FAV_KEY, JSON.stringify(Array.from(encyFavs))); } catch (e) {}
}

function toggleEncyFav(cardId) {
  if (encyFavs.has(cardId)) encyFavs.delete(cardId);
  else encyFavs.add(cardId);
  saveEncyFavs();
}

/* ============================================================================
   SAFE HTML ESCAPE + 4-COLOR ADAPTIVE HIGHLIGHT RENDERER
   ============================================================================ */
function escapeEncyHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEncyMarkup(text) {
  const esc = escapeEncyHtml(text);
  return esc.replace(/\[\[([acgr]):([^\]]+)\]\]/g, (_, kind, inner) => {
    return `<span class="eh eh-${kind}">${inner}</span>`;
  });
}

function stripEncyMarkup(text) {
  return String(text || "").replace(/\[\[[acgr]:([^\]]+)\]\]/g, "$1");
}

/* ============================================================================
   FLEXIBLE SEARCH ENGINE (CASE/SYMBOL INSENSITIVE, 1-CHAR TYPO & SYNONYMS)
   ============================================================================ */
function normSearchText(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactSearchText(s) {
  return normSearchText(s).replace(/\s+/g, "");
}

function isWithinEditDist1(a, b) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (a === b) return true;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    edits++;
    if (edits > 1) return false;
    if (la > lb) i++;
    else if (lb > la) j++;
    else { i++; j++; }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
}

// Precompute normalized search index once (very lightweight, < 40KB in memory)
const ENCY_INDEX = ENCY_CARDS.map((card) => {
  const titleN = normSearchText(card.title);
  const titleC = compactSearchText(card.title);
  const aliasN = normSearchText(card.aliases);
  const aliasC = compactSearchText(card.aliases);
  const bodyN = normSearchText(stripEncyMarkup(`${card.front} ${card.when} ${card.effect} ${card.safety}`));
  const tokens = Array.from(new Set(`${titleN} ${aliasN}`.split(" ").filter((w) => w.length >= 2)));
  return { card, titleN, titleC, aliasN, aliasC, bodyN, tokens };
});

function scoreEncyCard(idxEntry, rawQuery) {
  const qNorm = normSearchText(rawQuery);
  const qComp = qNorm.replace(/\s+/g, "");
  if (!qNorm) return 1;

  let score = 0;
  if (idxEntry.titleN.startsWith(qNorm) || idxEntry.titleC.startsWith(qComp)) score += 120;
  else if (idxEntry.titleN.includes(qNorm) || idxEntry.titleC.includes(qComp)) score += 85;
  else if (idxEntry.aliasN.includes(qNorm) || idxEntry.aliasC.includes(qComp)) score += 62;
  else if (idxEntry.bodyN.includes(qNorm)) score += 35;

  const qWords = qNorm.split(" ").filter(Boolean);
  if (score === 0 && qWords.length > 0) {
    let matchedWords = 0;
    let wordScore = 0;
    for (let wi = 0; wi < qWords.length; wi++) {
      const qw = qWords[wi];
      if (idxEntry.titleN.includes(qw)) { matchedWords++; wordScore += 42; continue; }
      if (idxEntry.aliasN.includes(qw)) { matchedWords++; wordScore += 30; continue; }
      if (idxEntry.bodyN.includes(qw))  { matchedWords++; wordScore += 18; continue; }
      // Toleransi salah ketik ringan (1 huruf) untuk kata >= 4 huruf (misal "faisafe" -> "failsafe")
      if (qw.length >= 4) {
        let typoHit = false;
        for (let ti = 0; ti < idxEntry.tokens.length; ti++) {
          const tk = idxEntry.tokens[ti];
          if (tk.length >= 4 && (isWithinEditDist1(qw, tk) || (tk.length > qw.length && isWithinEditDist1(qw, tk.slice(0, qw.length))))) {
            typoHit = true;
            break;
          }
        }
        if (typoHit) { matchedWords++; wordScore += 22; }
      }
    }
    if (matchedWords === qWords.length) score = wordScore;
  }

  return score;
}

function getFilteredEncyCards() {
  const q = encyQuery.trim();
  const base = ENCY_INDEX.filter((it) => {
    if (encyCat === "fav") return encyFavs.has(it.card.id);
    if (encyCat !== "all" && it.card.cat !== encyCat) return false;
    return true;
  });

  if (!q) return base.map((it) => it.card);

  const scored = [];
  for (let i = 0; i < base.length; i++) {
    const sc = scoreEncyCard(base[i], q);
    if (sc > 0) scored.push({ card: base[i].card, sc });
  }
  scored.sort((a, b) => b.sc - a.sc);
  return scored.map((x) => x.card);
}

function highlightMatchInTitle(title, rawQuery) {
  const escTitle = escapeEncyHtml(title);
  const q = String(rawQuery || "").trim().replace(/[^a-zA-Z0-9\s]/g, "").trim();
  if (!q) return escTitle;
  const firstWord = q.split(/\s+/)[0];
  if (!firstWord) return escTitle;
  try {
    const re = new RegExp(`(${firstWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
    return escTitle.replace(re, '<mark class="ency-mark">$1</mark>');
  } catch (e) {
    return escTitle;
  }
}

/* ============================================================================
   OVERLAY OPEN / CLOSE & RENDERERS (LAZY DOM CREATION)
   ============================================================================ */
function openEncyclopedia(jumpCardId = null, presetCat = null) {
  loadEncyFavs();
  const ov = $("#encyOverlay");
  if (!ov) return;
  if (presetCat) encyCat = presetCat;
  encyOpen = true;
  ov.classList.add("is-open");
  ov.setAttribute("aria-hidden", "false");

  if ($("#encySearchInp")) $("#encySearchInp").value = encyQuery;
  syncEncySearchClearBtn();
  renderEncyCats();
  renderEncyContent(jumpCardId);
}

function closeEncyclopedia() {
  const ov = $("#encyOverlay");
  if (!ov) return;
  encyOpen = false;
  ov.classList.remove("is-open");
  ov.setAttribute("aria-hidden", "true");
  hideEncySuggestions();
  // Bersihkan DOM kartu setelah animasi tutup selesai agar 0% beban RAM saat Live!
  setTimeout(() => {
    if (encyOpen) return;
    if ($("#encyCarousel")) $("#encyCarousel").innerHTML = "";
    if ($("#encyListView")) $("#encyListView").innerHTML = "";
  }, 300);
}

function syncEncySearchClearBtn() {
  const btn = $("#btnEncySearchClear");
  if (btn) btn.classList.toggle("hidden", !encyQuery.trim());
}

function hideEncySuggestions() {
  const box = $("#encySuggestBox");
  if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
}

function renderEncySuggestions() {
  const box = $("#encySuggestBox");
  if (!box) return;
  const q = encyQuery.trim();
  if (!q) { hideEncySuggestions(); return; }

  const ranked = [];
  for (let i = 0; i < ENCY_INDEX.length; i++) {
    const sc = scoreEncyCard(ENCY_INDEX[i], q);
    if (sc > 0) ranked.push({ card: ENCY_INDEX[i].card, sc });
  }
  ranked.sort((a, b) => b.sc - a.sc);
  const top5 = ranked.slice(0, 5);
  if (!top5.length) {
    box.innerHTML = '<div class="px-3 py-2 text-xs t-mute">Tidak ditemukan istilah yang cocok. Coba kata lain (misal: MIB, warna, strobe, lunar).</div>';
    box.classList.remove("hidden");
    return;
  }

  box.innerHTML = "";
  top5.forEach(({ card }) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "ency-sug-item";
    const catMeta = ENCY_CAT_MAP[card.cat] || ENCY_CATS[1];
    row.innerHTML =
      `<span class="truncate font-semibold text-xs">${highlightMatchInTitle(card.title, q)}</span>` +
      `<span class="ency-sug-tag shrink-0" style="border-color:${catMeta.accent};color:${catMeta.accent}">${escapeEncyHtml(card.badge)}</span>`;
    row.onclick = () => {
      encyCat = "all";
      encyQuery = "";
      if ($("#encySearchInp")) $("#encySearchInp").value = "";
      syncEncySearchClearBtn();
      hideEncySuggestions();
      encyViewMode = "card";
      renderEncyCats();
      renderEncyContent(card.id);
    };
    box.appendChild(row);
  });
  box.classList.remove("hidden");
}

function renderEncyCats() {
  const host = $("#encyCatBar");
  if (!host) return;
  host.innerHTML = "";
  ENCY_CATS.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const isAct = encyCat === c.id;
    btn.className = "btn btn-xs ency-cat-chip" + (isAct ? " is-active" : "");
    btn.setAttribute("aria-pressed", String(isAct));
    const count = c.id === "fav"
      ? encyFavs.size
      : (c.id === "all" ? ENCY_CARDS.length : ENCY_CARDS.filter((x) => x.cat === c.id).length);
    btn.textContent = c.id === "fav" ? `${c.label} (${count})` : c.label;
    btn.onclick = () => {
      encyCat = c.id;
      encyActiveIdx = 0;
      hideEncySuggestions();
      renderEncyCats();
      renderEncyContent(null);
    };
    host.appendChild(btn);
  });
}

function updateEncyViewToggleUI() {
  const btn = $("#btnEncyViewToggle");
  if (btn) {
    btn.textContent = encyViewMode === "card" ? "☰ Daftar" : "🃏 Kartu";
    btn.setAttribute("aria-pressed", String(encyViewMode === "list"));
  }
  if ($("#encyCardView")) $("#encyCardView").classList.toggle("hidden", encyViewMode !== "card");
  if ($("#encyListView")) $("#encyListView").classList.toggle("hidden", encyViewMode !== "list");
}

function jumpToEncyCardById(cardId) {
  if (!cardId) return;
  const targetExists = ENCY_CARDS.some((c) => c.id === cardId);
  if (!targetExists) return;
  // Jika kartu tidak ada dalam filter saat ini, buka kategori Semua & kosongkan query
  if (!encyFiltered.some((c) => c.id === cardId)) {
    encyCat = "all";
    encyQuery = "";
    if ($("#encySearchInp")) $("#encySearchInp").value = "";
    syncEncySearchClearBtn();
    renderEncyCats();
  }
  encyViewMode = "card";
  renderEncyContent(cardId);
}

function scrollEncyCarouselTo(idx, smooth = true) {
  const host = $("#encyCarousel");
  if (!host || !host.children.length) return;
  const clamped = clamp(idx, 0, host.children.length - 1);
  encyActiveIdx = clamped;
  const slide = host.children[clamped];
  if (slide) {
    const targetLeft = slide.offsetLeft - (host.clientWidth - slide.clientWidth) / 2;
    host.scrollTo({ left: Math.max(0, targetLeft), behavior: smooth ? "smooth" : "auto" });
  }
  syncEncyCounterUI();
}

function syncEncyCounterUI() {
  const total = encyFiltered.length;
  const cur = total > 0 ? (clamp(encyActiveIdx, 0, total - 1) + 1) : 0;
  if ($("#encyCounterTxt")) $("#encyCounterTxt").textContent = total > 0 ? `${cur} / ${total}` : "0 / 0";
  if ($("#btnEncyPrev")) $("#btnEncyPrev").disabled = cur <= 1;
  if ($("#btnEncyNext")) $("#btnEncyNext").disabled = cur >= total || total === 0;
}

function resetNonActiveFlippedCards() {
  const host = $("#encyCarousel");
  if (!host) return;
  Array.from(host.children).forEach((slide, i) => {
    if (i !== encyActiveIdx) {
      const inner = slide.querySelector(".ency-card-inner.is-flipped");
      if (inner) inner.classList.remove("is-flipped");
    }
  });
}

function createEncyFlipSlide(card, idx) {
  const catMeta = ENCY_CAT_MAP[card.cat] || ENCY_CATS[1];
  const isFav = encyFavs.has(card.id);

  const slide = document.createElement("div");
  slide.className = "ency-slide";
  slide.dataset.idx = String(idx);
  slide.dataset.cardId = card.id;

  const scene = document.createElement("div");
  scene.className = "ency-card-scene";

  const inner = document.createElement("div");
  inner.className = "ency-card-inner";

  // Helper Star Button (sync both front & back)
  const makeStarBtn = () => {
    const sb = document.createElement("button");
    sb.type = "button";
    sb.className = "ency-star-btn" + (isFav ? " is-fav" : "");
    sb.textContent = isFav ? "★" : "☆";
    sb.title = isFav ? "Hapus dari Favorit" : "Simpan ke Favorit";
    sb.onclick = (e) => {
      e.stopPropagation();
      toggleEncyFav(card.id);
      const nowFav = encyFavs.has(card.id);
      slide.querySelectorAll(".ency-star-btn").forEach((el) => {
        el.classList.toggle("is-fav", nowFav);
        el.textContent = nowFav ? "★" : "☆";
        el.title = nowFav ? "Hapus dari Favorit" : "Simpan ke Favorit";
      });
      renderEncyCats();
      if (encyCat === "fav" && !nowFav) renderEncyContent(null);
    };
    return sb;
  };

  // --- SISI DEPAN (RINGKAS) ---
  const front = document.createElement("div");
  front.className = "ency-face ency-face-front";
  front.innerHTML =
    `<div class="ency-strip" style="background:${catMeta.accent}"></div>` +
    `<div class="ency-front-body">` +
      `<div class="flex items-center justify-between gap-2">` +
        `<span class="ency-badge" style="border-color:${catMeta.accent};color:${catMeta.accent}">${escapeEncyHtml(card.badge)}</span>` +
        `<span class="ency-star-slot"></span>` +
      `</div>` +
      `<div class="my-auto py-3 space-y-3">` +
        `<h3 class="text-lg sm:text-xl font-bold leading-snug t-ink">${escapeEncyHtml(card.title)}</h3>` +
        `<p class="text-[13.5px] leading-relaxed t-ink opacity-90">${renderEncyMarkup(card.front)}</p>` +
      `</div>` +
      `<div class="pt-3 border-t t-line flex items-center justify-between text-[11px] t-mute">` +
        `<span>Geser kiri/kanan untuk kartu lain</span>` +
        `<span class="font-semibold" style="color:var(--cyan)">Ketuk untuk balik ↻</span>` +
      `</div>` +
    `</div>`;
  front.querySelector(".ency-star-slot").replaceWith(makeStarBtn());

  // --- SISI BELAKANG (PRAKTIS LAPANGAN) ---
  const back = document.createElement("div");
  back.className = "ency-face ency-face-back";
  back.innerHTML =
    `<div class="ency-strip" style="background:${catMeta.accent}"></div>` +
    `<div class="ency-back-head">` +
      `<div class="min-w-0">` +
        `<span class="text-[10px] font-bold uppercase tracking-wider" style="color:${catMeta.accent}">${escapeEncyHtml(card.badge)} · PRAKTIK LAPANGAN</span>` +
        `<h3 class="text-sm font-bold leading-tight truncate t-ink">${escapeEncyHtml(card.title)}</h3>` +
      `</div>` +
      `<span class="ency-star-slot shrink-0"></span>` +
    `</div>` +
    `<div class="ency-back-scroll thin-scroll">` +
      `<div class="ency-sec">` +
        `<div class="ency-sec-lbl">📌 Kapan Dipakai</div>` +
        `<p class="ency-sec-txt">${renderEncyMarkup(card.when)}</p>` +
      `</div>` +
      `<div class="ency-sec">` +
        `<div class="ency-sec-lbl">💡 Efek ke Lampu Fisik</div>` +
        `<p class="ency-sec-txt">${renderEncyMarkup(card.effect)}</p>` +
      `</div>` +
      `<div class="ency-sec ency-sec-safe">` +
        `<div class="ency-sec-lbl">🛡 Catatan Aman</div>` +
        `<p class="ency-sec-txt">${renderEncyMarkup(card.safety)}</p>` +
      `</div>` +
      `<div class="ency-rel-wrap"></div>` +
    `</div>` +
    `<div class="ency-back-foot">` +
      `<span class="text-[11px] t-mute">Ketuk area kartu untuk balik ↺</span>` +
      `<span class="ency-jump-slot"></span>` +
    `</div>`;
  back.querySelector(".ency-star-slot").replaceWith(makeStarBtn());

  // Related Cards Chips
  const relWrap = back.querySelector(".ency-rel-wrap");
  if (Array.isArray(card.related) && card.related.length) {
    const lbl = document.createElement("div");
    lbl.className = "text-[10px] font-bold uppercase tracking-wider t-mute mb-1";
    lbl.textContent = "🔗 Kartu Terkait:";
    const row = document.createElement("div");
    row.className = "flex flex-wrap gap-1";
    card.related.forEach((relId) => {
      const target = ENCY_CARDS.find((x) => x.id === relId);
      if (!target) return;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "btn btn-xs ency-rel-chip";
      chip.textContent = target.title.replace(/^\d+\.\s*/, "").slice(0, 26);
      chip.onclick = (e) => {
        e.stopPropagation();
        jumpToEncyCardById(relId);
      };
      row.appendChild(chip);
    });
    if (row.children.length) relWrap.append(lbl, row);
  }

  // Jump to Tab button ("Buka Tab Ini →")
  const jumpSlot = back.querySelector(".ency-jump-slot");
  if (card.tab) {
    const jBtn = document.createElement("button");
    jBtn.type = "button";
    jBtn.className = "btn btn-xs btn-cyan font-bold";
    const tabNames = {
      custom: "Custom", ai: "AI", live: "Live", indikator: "Indikator",
      ctrl: "Fader", fx: "FX & Chase", cue: "Cue", test: "Test", rig: "Rig", dmx: "DMX"
    };
    jBtn.textContent = `Buka Tab ${tabNames[card.tab] || card.tab} →`;
    jBtn.onclick = (e) => {
      e.stopPropagation();
      closeEncyclopedia();
      if (typeof switchTab === "function") switchTab(card.tab);
    };
    jumpSlot.replaceWith(jBtn);
  } else {
    jumpSlot.remove();
  }

  inner.append(front, back);
  scene.appendChild(inner);
  slide.appendChild(scene);

  // Tap to flip (ignore scroll drag & interactive buttons)
  let pDownX = 0, pDownY = 0;
  scene.addEventListener("pointerdown", (e) => {
    pDownX = e.clientX;
    pDownY = e.clientY;
  });
  scene.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    if (Math.hypot(e.clientX - pDownX, e.clientY - pDownY) > 12) return;
    inner.classList.toggle("is-flipped");
  });

  return slide;
}

function renderEncyContent(jumpCardId = null) {
  encyFiltered = getFilteredEncyCards();
  updateEncyViewToggleUI();

  const car = $("#encyCarousel");
  const listHost = $("#encyListView");
  if (!car || !listHost) return;

  car.innerHTML = "";
  listHost.innerHTML = "";

  if (!encyFiltered.length) {
    const emptyMsg = encyCat === "fav"
      ? "Belum ada kartu Favorit. Ketuk ikon bintang (☆) di pojok kanan atas kartu mana saja untuk menyimpannya di sini."
      : "Tidak ada kartu yang cocok dengan pencarianmu. Coba hapus kata kunci atau pilih kategori Semua.";
    const emptyHtml = `<div class="ency-empty"><p class="text-sm font-bold t-ink mb-1">Kosong</p><p class="text-xs t-mute">${emptyMsg}</p></div>`;
    car.innerHTML = emptyHtml;
    listHost.innerHTML = emptyHtml;
    encyActiveIdx = 0;
    syncEncyCounterUI();
    return;
  }

  // Render Card Carousel
  encyFiltered.forEach((card, idx) => {
    car.appendChild(createEncyFlipSlide(card, idx));
  });

  // Render Quick List View
  encyFiltered.forEach((card) => {
    const catMeta = ENCY_CAT_MAP[card.cat] || ENCY_CATS[1];
    const isFav = encyFavs.has(card.id);
    const row = document.createElement("button");
    row.type = "button";
    row.className = "ency-list-row";
    row.style.borderLeftColor = catMeta.accent;
    row.innerHTML =
      `<div class="flex items-center justify-between gap-2 w-full">` +
        `<span class="text-xs font-bold t-ink text-left leading-snug">${escapeEncyHtml(card.title)}</span>` +
        `<span class="flex items-center gap-1 shrink-0">` +
          (isFav ? '<span style="color:#fbbf24;font-size:12px">★</span>' : "") +
          `<span class="ency-sug-tag" style="border-color:${catMeta.accent};color:${catMeta.accent}">${escapeEncyHtml(card.badge)}</span>` +
        `</span>` +
      `</div>` +
      `<p class="text-[11.5px] t-mute text-left line-clamp-2 mt-0.5">${escapeEncyHtml(stripEncyMarkup(card.front))}</p>`;
    row.onclick = () => {
      encyViewMode = "card";
      renderEncyContent(card.id);
    };
    listHost.appendChild(row);
  });

  let targetIdx = 0;
  if (jumpCardId) {
    const found = encyFiltered.findIndex((c) => c.id === jumpCardId);
    if (found >= 0) targetIdx = found;
  } else {
    targetIdx = clamp(encyActiveIdx, 0, encyFiltered.length - 1);
  }
  encyActiveIdx = targetIdx;
  syncEncyCounterUI();
  if (encyViewMode === "card") {
    requestAnimationFrame(() => scrollEncyCarouselTo(targetIdx, false));
  }
}

function bindEncyclopediaEvents() {
  const btnOpen = $("#btnOpenEncy");
  if (btnOpen) btnOpen.onclick = () => openEncyclopedia();

  const btnClose = $("#btnEncyClose");
  if (btnClose) btnClose.onclick = closeEncyclopedia;

  const btnView = $("#btnEncyViewToggle");
  if (btnView) {
    btnView.onclick = () => {
      encyViewMode = encyViewMode === "card" ? "list" : "card";
      hideEncySuggestions();
      renderEncyContent(encyFiltered[encyActiveIdx] ? encyFiltered[encyActiveIdx].id : null);
    };
  }

  const inp = $("#encySearchInp");
  if (inp) {
    inp.oninput = (e) => {
      encyQuery = e.target.value || "";
      encyActiveIdx = 0;
      syncEncySearchClearBtn();
      renderEncySuggestions();
      renderEncyContent(null);
    };
    inp.onfocus = () => {
      if (encyQuery.trim()) renderEncySuggestions();
    };
    inp.onkeydown = (e) => {
      if (e.key === "Enter") {
        hideEncySuggestions();
        inp.blur();
      }
    };
  }

  const btnClr = $("#btnEncySearchClear");
  if (btnClr) {
    btnClr.onclick = () => {
      encyQuery = "";
      if (inp) inp.value = "";
      syncEncySearchClearBtn();
      hideEncySuggestions();
      renderEncyContent(null);
      if (inp) inp.focus();
    };
  }

  const btnPrev = $("#btnEncyPrev");
  if (btnPrev) btnPrev.onclick = () => scrollEncyCarouselTo(encyActiveIdx - 1, true);

  const btnNext = $("#btnEncyNext");
  if (btnNext) btnNext.onclick = () => scrollEncyCarouselTo(encyActiveIdx + 1, true);

  // Sync active index on horizontal swipe + auto-reset flipped card to front
  const car = $("#encyCarousel");
  if (car) {
    car.addEventListener("scroll", () => {
      clearTimeout(encyScrollTimer);
      encyScrollTimer = setTimeout(() => {
        if (!car.children.length) return;
        const centerX = car.scrollLeft + car.clientWidth / 2;
        let bestIdx = encyActiveIdx, bestDist = Infinity;
        for (let i = 0; i < car.children.length; i++) {
          const el = car.children[i];
          const elCenter = el.offsetLeft + el.clientWidth / 2;
          const d = Math.abs(elCenter - centerX);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        if (bestIdx !== encyActiveIdx) {
          encyActiveIdx = bestIdx;
          syncEncyCounterUI();
          resetNonActiveFlippedCards();
        }
      }, 90);
    }, { passive: true });
  }

  // Close autocomplete dropdown when tapping outside search wrap
  const ov = $("#encyOverlay");
  if (ov) {
    ov.addEventListener("click", (e) => {
      if (!e.target.closest(".ency-search-wrap")) hideEncySuggestions();
    });
  }
}
