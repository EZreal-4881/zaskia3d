"use strict";
/* Zaskia3D — ency/12-rig.js: Grup Tab Rig & Kalibrasi Fisik (6 kartu) */
registerEncyGroup([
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
  }
]);
