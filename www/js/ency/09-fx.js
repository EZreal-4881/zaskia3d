"use strict";
/* Zaskia3D — ency/09-fx.js: Grup Tab FX & Chase (4 kartu) */
registerEncyGroup([
  {
    id: "fx_patterns", cat: "fx", tab: "fx", badge: "TAB FX & CHASE",
    title: "Pola 3-Tipe Terkelompok: 60 Beam · 20 Par LED · 20 Strobe",
    aliases: "tab fx pola gerakan 40 pattern ballyhoo flyout dropslam cancan crowdscan ukuran size siklus period selisih fase spread",
    front: "Mesin gerak otomatis berisi [[c:100 pola panggung]] terbagi dalam 3 tab independen ([[c:60 Beam]], [[c:20 Par LED]], [[c:20 Strobe]]) yang bisa berjalan bersamaan dengan filter sub-kategori tanpa scroll panjang.",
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
  }
]);
