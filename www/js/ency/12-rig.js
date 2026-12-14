"use strict";
/* Zaskia3D — ency/12-rig.js: Grup Tab Rig Pro Final Build v8.0.0 (9 kartu) */
registerEncyGroup([
  {
    id: "rig_stage_preset", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Bar Studio & 💾 Template Rig Pribadi (Folder Zaskia3D/Rig/)",
    aliases: "tab rig template rig pribadi simpan muat folder khusus documents zaskia3d rig denah 2d png pintasan studio edit 3d",
    front: "Bar atas menyatukan ringkasan panggung, kapasitas blok DMX, [[a:✎ Edit 3D]], dan [[a:🗺 Denah 2D]], dilengkapi [[a:💾 Template Rig Pribadi]] di folder khusus [[c:Documents/Zaskia3D/Rig/]].",
    when: "Saat kamu ingin menyimpan formasi alatmu sendiri (misal *Paket 2B+4P+4S* atau *6 Par + 4 Strobe*) agar lain waktu tinggal 1 klik muat ulang.",
    effect: "Template Rig Pribadi kosong dari awal (tanpa preset pabrik yang mengganggu). Ekspor/Impor file masuk ke folder khusus [[c:Rig/]] terpisah dari [[c:Proyek/]] dan [[c:Preset/]].",
    safety: "Jika file template rig membawa profil custom, sistem memakai [[g:Merge Non-Destruktif]] sehingga tidak pernah menimpa preset Beam/Par/Strobe lain di Tab DMX, serta bisa di-[[g:Undo 1 klik]].",
    related: ["rig_crud_clone", "dmx_library_import", "m_undo_audio_plot"]
  },
  {
    id: "rig_limiter", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "🚧 Pan / Tilt Limiter Visual 2D (Batas Area Aman)",
    aliases: "tab rig pan tilt limiter visual 2d kanvas zona aman min max ambil dari beam tenda silau mc",
    front: "Membatasi rentang gerak maksimal [[c:Pan & Tilt]] semua Beam dengan [[a:Kanvas Zona Aman 2D]] real-time, 4 preset cepat, dan tombol [[a:📍 Ambil Min / Max]].",
    when: "Saat panggung berada di bawah tenda pendek, dekat dinding belakang, atau ingin mencegah sorotan mengenai mata MC/operator.",
    effect: "Arahkan Beam ke batas kiri/atas panggung lalu tekan [[a:📍 Ambil Min]], arahkan ke kanan/bawah lalu tekan [[a:📍 Ambil Max]] — kotak hijau zona aman di kanvas langsung menyesuaikan.",
    safety: "Batas Limiter ikut dikirim otomatis ke [[g:Failsafe ESP32]] sehingga meski Wi-Fi putus, ayunan darurat tetap aman di dalam batas.",
    related: ["setup_4", "dmx_failsafe", "fx_patterns"]
  },
  {
    id: "rig_crud_clone", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "+ Tambah Banyak, 🧬 Clone, ⇄ Tukar, ⇅ Urut X & Batas Dinamis 16CH",
    aliases: "tab rig tambah banyak unit 16ch kapasitas dinamis 256 512 1024 2048 clone cue tukar swap alamat posisi urut kiri kanan kedip",
    front: "Kapasitas lampu otomatis mengikuti batas channel di Tab DMX ([[c:16 / 32 / 64 / 128 unit]] blok 16CH), lengkap dengan [[a:+ Tambah 1–16 Unit]], [[a:🧬 Clone]], [[a:⇄ Tukar]], [[a:💡 Kedip]], dan [[a:⇅ Urut X]].",
    when: "Saat menambah banyak lampu sekaligus, menukar 2 unit yang kabel/posisinya terbalik, atau merapikan nomor L1–Ln dari kiri ke kanan.",
    effect: "[[a:+ Tambah]]: langsung tambah hingga 16 unit sekaligus pilih Tipe, Merek & susunan awal. [[a:⇄ Tukar]]: tukar Alamat DMX / Posisi 3D / Keduanya tanpa merusak Cue. [[a:⇅ Urut X]]: urutkan ulang L1–Ln sambil menyinkronkan semua Cue & Grup.",
    safety: "Jika jumlah unit melewati 24 lampu, disarankan memakai [[a:Kualitas 3D Hemat]] atau [[a:3D OFF]] saat Live agar performa HP tetap ringan.",
    related: ["rig_profile_autoconv", "rig_batch_arrange", "dmx_autopatch_table"]
  },
  {
    id: "rig_profile_autoconv", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Nama Label Custom, Merek / Profil & Auto-Convert Cue",
    aliases: "tab rig nama label custom tipe lampu merek profil per fixture profile multi merek auto convert cue palette redsun lunar raw 16ch",
    front: "Beri [[a:Nama Label Custom]] opsional (misal `Kiri Luar`, `Vokal`) dan pilih [[a:Merek / Profil]] terpisah untuk tiap unit, disertai [[a:Auto-Convert]] warna Cue.",
    when: "Saat mencampur unit beda merek (Redsun + Lunar + Raw 16CH) atau ingin tiap lampu mudah dikenali di chip Fader, 3D, dan Denah 2D.",
    effect: "Nama custom otomatis tampil di chip Tab Rig, Tab Fader, label melayang 3D, dan Denah Rig 2D PNG. Saat ganti merek Beam, centang [[a:Auto-Convert Cue]] menerjemahkan warna Cue ke Color Wheel merek baru.",
    safety: "Semua pengaturan profil berlaku terpisah untuk unit ini saja tanpa mengganggu unit lain.",
    related: ["sol_mix", "dmx_profile_editor", "fd_select_brand"]
  },
  {
    id: "rig_batch_arrange", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "📋 Samakan ke... (Batch Edit) & 📐 Auto-Susun Rapi 4 Mode",
    aliases: "tab rig batch edit samakan ke banyak lampu auto susun rapi baris truss lengkung arc lantai depan cermin mirror x",
    front: "Salin setelan dari 1 lampu ke banyak lampu sekaligus ([[a:📋 Samakan ke...]]) dan rapikan posisi 3D seluruh lampu bertipe sama dalam 1 klik ([[a:📐 Auto-Susun]]).",
    when: "Saat semua Beam atau Par dipasang seragam (tinggi, merek, mount berdiri, atau invert sama) agar tidak capek mengatur satu per satu.",
    effect: "[[a:📋 Samakan ke...]]: centang Merek, Tinggi Y/Z, Sudut Lensa, atau Kalibrasi Fisik lalu terapkan ke target. [[a:📐 Auto-Susun]]: pilih [[c:═ Baris Truss]], [[c:◡ Lengkung Arc]], [[c:⬇ Lantai Depan]], atau [[c:⇄ Cermin X]].",
    safety: "Semua aksi Batch Edit dan Auto-Susun otomatis masuk riwayat [[g:Undo 1 klik]] jika ingin dibatalkan.",
    related: ["rig_addr_pos", "rig_cal_physical", "rig_crud_clone"]
  },
  {
    id: "rig_addr_pos", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Alamat DMX (Hingga 2048 Ch), Fader Konsol X/Y/Z & Bracket",
    aliases: "tab rig alamat dmx 2048 sudut lensa beam angle koordinat posisi x y z fader konsol horizontal bracket par strobe",
    front: "Atur alamat awal DMX ([[c:1–2048 Ch]]), sudut bukaan lensa, posisi 3D [[c:X / Y / Z]] memakai [[a:Fader Konsol Horizontal]], serta sudut bracket Par LED/Strobo.",
    when: "Saat menyesuaikan letak lampu di layar 3D dengan posisi gantungan atau lantai fisik di panggung.",
    effect: "Geser mendatar pada rel fader [[c:X / Y / Z]] mengunci ke fader, sedangkan usap vertikal tetap mulus scroll layar. Untuk Par/Strobe, kotak [[a:Sudut Bracket Fisik]] muncul lengkap dengan tombol [[a:Arahkan Tengah]].",
    safety: "Jika batas konsol >512 Ch, teks di atas kotak alamat otomatis menampilkan [[c:U:Lokal]] agar cocok dengan layar LCD lampu fisik.",
    related: ["rig_batch_arrange", "dmx_patch_map", "m_trans_cam_aim"]
  },
  {
    id: "rig_edit3d_studio", cat: "rig", tab: "rig", badge: "STUDIO 3D · MONITOR",
    title: "✎ Studio Edit 3D (Truss Modular · Batas Keliling) & ⛶ Monitor Live 3D",
    aliases: "studio edit 3d custom panggung truss modular lurus lengkung arch lingkaran circle sayap v wing tiang totem mirror x susun lampu batas ruangan keliling deck catwalk tenda backdrop videotron monitor live 3d fullscreen clean view foto png kualitas 3d hemat standar ultra",
    front: "2 tombol layar penuh di pojok layar 3D: [[a:✎ Edit 3D]] untuk merakit bentuk panggung & [[c:5 bentuk truss modular]] secara bebas (auto-bersih RAM saat Simpan), dan [[a:⛶ Monitor]] untuk pantau 3D kelas atas.",
    when: "Pakai [[a:✎ Edit 3D]] sebelum acara untuk menyamakan bentuk panggung, deck, truss lengkung/circle/V-wing, dan batas dinding ruangan. Pakai [[a:⛶ Monitor]] kapan saja untuk cek koreografi.",
    effect: "Di [[a:✎ Edit 3D]]: ketuk truss/lampu langsung di layar 3D, gunakan [[a:⇄ Mirror X]], [[a:🧲 Susun Lampu di Truss]], [[a:💡 Worklight]], & [[a:Batas Ruangan Keliling]]. Di [[a:⛶ Monitor]]: tersedia 6 sudut kamera, [[a:Auto-Orbit]], [[a:Label +Ch]] (mendukung nama custom & 2048 Ch), [[a:👁 Clean View]], [[a:📸 Foto 3D]], & Kualitas 3D.",
    safety: "Saat [[a:✓ Simpan]] atau [[a:✕ Batal]] ditekan di Edit 3D, seluruh DOM editor dan hitbox langsung dibersihkan dari RAM ([[g:0% beban saat live]]).",
    related: ["ind_rig_spec", "rig_stage_preset", "m_pause3d"]
  },
  {
    id: "rig_cal_physical", cat: "rig", tab: "rig", badge: "TAB RIG",
    title: "Kalibrasi Fisik (Gantung/Berdiri · Base Yaw · Invert · Trim Nol)",
    aliases: "tab rig kalibrasi fisik posisi pasang gantung berdiri totem arah base yaw colokan invert pan tilt rentang trim nol",
    front: "Menyelaraskan cara pemasangan fisik lampu di panggung (gantung di truss vs berdiri di lantai, arah colokan kabel, invert motor, dan kelurusan titik tengah).",
    when: "Saat Beam ditaruh berdiri di lantai/totem, colokan menghadap samping/belakang, atau 1 unit agak miring dibanding yang lain.",
    effect: "Atur di sub-tab [[a:🧭 Kalibrasi]]: Gantung/Berdiri, Arah Base (`0°/90°/180°/270°`), Invert Pan/Tilt, Rentang (`540°/270°`), dan Trim Nol (`±30 DMX`). Gunakan [[a:📋 Samakan Kalibrasi]] untuk menyalinnya ke unit lain.",
    safety: "Garis biru pada alas Beam 3D menunjukkan arah depan base lampu agar mudah dicocokkan dengan arah colokan di panggung asli.",
    related: ["rig_batch_arrange", "rig_limiter", "setup_4"]
  }
]);
