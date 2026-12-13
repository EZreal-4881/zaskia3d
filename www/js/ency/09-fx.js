"use strict";
/* Zaskia3D — ency/09-fx.js: Grup Tab FX & Chase Pro v7.6.0 (4 kartu) */
registerEncyGroup([
  {
    id: "fx_patterns", cat: "fx", tab: "fx", badge: "TAB FX & CHASE PRO",
    title: "Pola 3-Tipe + Master Size FX, Soft Start/Stop & 1× Fill-In",
    aliases: "tab fx pola gerakan 100 pattern ballyhoo flyout dropslam cancan size fx master soft start stop oneshot 1x stop semua mini preview 2d fase 0 90 180 360",
    front: "Mesin gerak otomatis berisi [[c:100 pola panggung]] ([[c:60 Beam]], [[c:20 Par LED]], [[c:20 Strobe]]) lengkap dengan [[a:Bar Master Size FX (0–100%)]], [[a:Soft Start/Stop (0s / 0.6s / 1.5s)]], [[a:Mini-Preview 2D]], tombol [[a:1× Fill-In]], dan [[a:■ Stop Semua]].",
    when: "Saat ingin mengendalikan lebar ayunan semua FX secara langsung tanpa merusak resep pola, atau menjalankan fill-in 1 siklus penuh (tombol 1×) yang otomatis berhenti.",
    effect: "[[a:Size FX]] mengecilkan/membesarkan semua FX sekaligus. [[a:Soft Start/Stop]] menghaluskan masuk dan keluar pola agar Beam tidak menyentak. [[a:Chip Fase 0°/90°/180°/360°]] mengatur keterlambatan antar-lampu 1 klik.",
    safety: "Tombol [[c:BLACKOUT]] dan [[c:Look Instan]] selalu memotong langsung tanpa tertahan jeda Soft Stop. Mini-Preview 2D hanya menggambar saat Tab FX dibuka (0% beban saat di Tab Live/Cue).",
    related: ["fx_mirror_dir", "fx_combo_bake", "rig_limiter"]
  },
  {
    id: "fx_mirror_dir", cat: "fx", tab: "fx", badge: "TAB FX & CHASE PRO",
    title: "Lanjutan Pola & Mini-MAtricks (Pan/Tilt · Rotasi · Block · Group · Shuffle)",
    aliases: "tab fx lanjutan matricks pan size tilt size rotasi putar pola arah maju mundur bounce mirror wings block group shuffle acak target lampu grup",
    front: "Panel lipat [[a:⚙ Lanjutan Pola & MAtricks]] membuka kontrol setara konsol pro untuk Beam, Par LED, maupun Strobe tanpa memenuhi layar.",
    when: "Saat ingin memipihkan lingkaran jadi elips ([[a:Pan Size ≠ Tilt Size]]), memutar sumbu pola ([[a:Rotasi 0–360°]]), memantulkan pola bolak-balik ([[a:Bounce ⇄]]), atau mengelompokkan lampu berpasangan.",
    effect: "[[a:Target Lampu]] memilih Semua / Terpilih / ★ Grup Bebas per tipe. [[a:Block (1/2/4)]] menggandeng beberapa lampu bersebelahan jadi 1 fase. [[a:Group (2/3/4)]] mengulang fase tiap N lampu. [[a:🎲 Shuffle]] mengacak urutan fase secara konsisten.",
    safety: "Jika [[a:Pan/Tilt Limiter]] aktif di Tab Rig, pola dengan Rotasi maupun Pan/Tilt besar tetap tertahan aman di batas panggung.",
    related: ["fx_patterns", "fx_combo_bake", "rig_limiter"]
  },
  {
    id: "fx_chase", cat: "fx", tab: "fx", badge: "TAB FX & CHASE PRO",
    title: "Dimmer FX & Color Chase Pro (Gelombang · Lebar · Floor · 4 Warna A–D)",
    aliases: "tab fx dimmer chase color chase pro waveform snap smooth meteor ramp width lebar nyala floor lantai redup bounce block shuffle 2 3 4 warna custom rainbow strobo w nol",
    front: "Mesin Chase Pro dengan 4 bentuk gelombang ([[a:Snap]], [[a:Smooth]], [[a:Meteor]], [[a:Ramp]]), pengatur [[a:Lebar Nyala (Width)]], [[a:Lantai Redup (Floor 0–60%)]], Arah Bounce, Block, Shuffle, dan hingga [[a:4 Warna Custom (A–D)]].",
    when: "Saat ingin efek lampu berjalan lebih halus seperti ombak/komet ([[a:Smooth / Meteor]]), menjaga panggung tidak gelap total di sela kedip ([[a:Floor 15–30%]]), atau rotasi 3–4 warna seragam.",
    effect: "Bisa menargetkan [[c:Beam]], [[c:Semua]], [[c:Par+Strobe]], [[c:Par]], [[c:Strobe]], maupun [[a:★ Grup Bebas]]. Pada Beam, Color Chase otomatis mencocokkan warna A–D ke Color Wheel tiap merek.",
    safety: "Pada [[c:Strobo]], Color Chase otomatis menolkan kanal [[c:W (Putih)]] agar warna RGB tampil murni. Chase juga otomatis mengikuti [[a:Size FX]] dan [[a:Soft Start/Stop]].",
    related: ["fd_groups", "sol_strobe_symbol", "fx_combo_bake"]
  },
  {
    id: "fx_combo_bake", cat: "fx", tab: "fx", badge: "TAB FX & CHASE PRO",
    title: "Preset ⭐ Kombo Multi-FX & Jadikan Cue (Bake 8/12/16 Step)",
    aliases: "tab fx simpan preset kombo combo multi fx beam par strobe chase pin custom jadikan cue bake steps 8 12 16",
    front: "Simpan 1 tombol [[a:⭐ Kombo]] berisi gabungan Beam FX + Par FX + Strobe FX + Chase sekaligus, atau rekam menjadi [[a:Tombol Cue permanen (Bake 8 / 12 / 16 Step)]] di Tab Cue.",
    when: "Saat kamu menemukan paduan gerak Beam + ombak Par + kilat Strobe + Chase yang pas untuk reff/drop dan ingin memanggil semuanya dalam 1 klik (atau di-Pin ke Tab Custom).",
    effect: "[[a:⭐ Kombo]] langsung menyalakan semua lapisan FX sesuai kondisi saat disimpan dan bisa di-Pin ke [[c:Tab Custom]]. [[a:🍰 Jadikan Cue]] mengambil sampel 1 siklus penuh (termasuk MAtricks & Target) jadi Cue multi-step.",
    safety: "Preset Kombo tersimpan di proyek dan tetap kompatibel saat diekspor/impor. Untuk gerak yang ingin terus mengikuti perubahan BPM secara live, rekam juga sebagai [[a:FX Hidup]] di Tab Cue.",
    related: ["cue_builder_steps", "fx_patterns", "fx_chase"]
  }
]);
