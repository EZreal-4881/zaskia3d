"use strict";
/* Zaskia3D — ency/08-fader.js: Grup Tab Fader Manual Pro v7.7.0 (10 kartu) */
registerEncyGroup([
  {
    id: "fd_programmer_hl_blind", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Bar Programmer: ‹/›, 💡 Highlight (HL) & 🕶 Blind Edit",
    aliases: "tab fader bar programmer prev next loncat lampu highlight hl blind edit hold artnet dmx non destruktif",
    front: "Strip kendali cepat di puncak Tab Fader untuk [[a:loncat unit (‹ / ›)]], menyorot lampu terpilih dengan [[a:💡 Highlight]], atau meracik look tanpa terlihat penonton lewat [[a:🕶 Blind Edit]].",
    when: "Saat cek fisik lampu satu per satu di panggung ([[a:‹/› + HL]]), atau saat acara sedang jalan dan kamu ingin meracik/menyimpan Cue baru secara diam-diam ([[a:🕶 Blind]]).",
    effect: "[[a:💡 HL]] menyalakan lampu terpilih putih terang & memadamkan lainnya sementara tanpa merubah nilai fader asli. [[a:🕶 Blind]] menahan frame Art-Net terakhir ke ESP32 sementara layar 3D & Tab Fader bebas diedit.",
    safety: "Saat aktif, muncul lencana HUD [[c:💡 HIGHLIGHT]] / [[c:🕶 BLIND EDIT]] dan bisa dilepas 1 klik dari [[a:Tab Indikator → Radar Prioritas Layer]]. Tombol [[r:BLACKOUT]] tetap menembus Blind demi keamanan darurat.",
    related: ["ind_layers", "fd_locate", "fd_copy_attr"]
  },
  {
    id: "fd_select_brand", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Pilih Lampu, Filter Merek & Saringan Cepat Lipat",
    aliases: "tab fader pilih lampu semua ganjil genap luar dalam kiri kanan filter merek redsun lunar multi select",
    front: "Memilih satu atau banyak lampu yang akan dikendalikan fader manual, dilengkapi filter otomatis berdasarkan [[a:Merek / Profil]] dan lipatan [[a:⚡ Saringan Cepat]].",
    when: "Setiap kali ingin mengatur sudut, warna, atau fitur khusus (seperti Ring LED Lunar saja) tanpa mengubah merek lainnya.",
    effect: "Ketuk chip unit ([[c:L1–Ln]]), chip merek (misal [[a:Redsun (2)]], [[a:Lunar (2)]]), atau buka lipatan [[a:⚡ Saringan Cepat]] (Semua, Ganjil, Genap, Luar, Dalam, Kiri, Kanan, Tipe). Semua tombol tetap bisa di-Pin ke Tab Custom.",
    safety: "Menggeser fader ekstra (misal Ring LED) saat memilih campuran merek [[g:hanya mengirim ke unit yang punya channel itu]], tidak mengganggu unit lain.",
    related: ["fd_groups", "fd_faders_extra", "c_pin_brand_group"]
  },
  {
    id: "fd_groups", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "★ Grup Lampu Bebas (Custom Groups)",
    aliases: "tab fader grup lampu bebas custom groups tambah grup simpan pilihan target chase split",
    front: "Menyimpan kombinasi pilihan lampu apa saja menjadi 1 tombol grup pribadi (misal *Beam Atas*, *Beam Lantai*, atau *Strobo Tengah*).",
    when: "Saat kamu punya susunan rig banyak atau campuran dan sering memilih kelompok lampu tertentu berulang kali.",
    effect: "Pilih lampu yang diinginkan lalu tekan [[a:★ + Grup]] dan beri nama. Grup baru langsung muncul di baris Merek, otomatis tersedia di target [[a:Pola FX]], [[a:Chase]], [[a:Cue]], & [[a:Split Warna]], dan bisa di-pin ke [[a:Tab Custom]].",
    safety: "Menghapus 1 lampu di Tab Rig otomatis menyesuaikan isi grup agar tidak ada nomor lampu yang nyasar.",
    related: ["fd_select_brand", "fx_chase", "lv_split"]
  },
  {
    id: "fd_locate", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "🎯 Tombol Locate (1 Klik Posisi Bersih)",
    aliases: "tab fader locate nilai awal bersih default reset fader posisi home cek lampu",
    front: "Mengembalikan lampu yang sedang dipilih ke [[a:nilai awal bersih]] sesuai profil masing-masing dalam 1 ketukan di Bar Programmer.",
    when: "Saat soundcheck ingin cepat menyalakan lampu ke posisi Home putih polos, atau saat Strobo/Beam habis diutak-atik dan ingin balik bersih.",
    effect: "Untuk Beam: [[c:Dim 255]], posisi [[c:Home Pan/Tilt]], warna putih, Gobo/Prisma/Strobe/Ring LED = [[c:0]]. Untuk Strobo: [[c:Dim 255]] dengan [[g:R/G/B/W=0 & Macro=0]] agar aman dari simbol random.",
    safety: "Nilai Locate tiap profil bisa kamu ubah sendiri di [[a:Tab DMX → Editor Profil → Nilai Awal (Locate)]]. Tombol Locate juga bisa di-pin ke Tab Custom.",
    related: ["dmx_profile_editor", "sol_strobe_symbol", "setup_5"]
  },
  {
    id: "fd_aim_mirror", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Deck Posisi: 2D Pan/Tilt X-Y Pad, 🔍 Fine, ⇄ Mirror & 🔄 Flip 180°",
    aliases: "tab fader deck posisi 2d pan tilt xy pad fine presisi 0.1 mirror pan flip head 180 mentok motor",
    front: "Kotak sentuh [[a:2D Pan/Tilt X-Y Pad]] untuk membidik 1 jari (tetap jalan saat 3D Pause), lengkap dengan [[a:🔍 Fine]] (0.1 DMX), [[a:⇄ Mirror Pan]], dan [[a:🔄 Flip 180°]].",
    when: "Saat membidik arah Beam dengan cepat tanpa menggeser 2 slider terpisah, atau saat kepala Beam mentok batas putaran Pan dan perlu dibalik posisinya.",
    effect: "Seret di X-Y Pad untuk menggerakkan Pan & Tilt bersamaan (kotak garis putus-putus menampilkan batas [[c:Pan/Tilt Limiter]]). [[a:🔍 Fine]] memperlambat geseran jadi presisi mikro. [[a:🔄 Flip 180°]] memutar Pan ±180° & membalik Tilt sehingga [[g:arah sorotan di panggung tetap sama]].",
    safety: "X-Y Pad ikut mematuhi [[a:⇄ Mirror Pan]], [[a:± Rel]], dan [[a:Fan/Align]]. Untuk sudut bracket Par/Strobe, tetap diatur dari Tab Rig.",
    related: ["fd_fan_rel", "fd_palettes_swatch", "rig_limiter"]
  },
  {
    id: "fd_palettes_swatch", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Deck Warna (Swatch ⇄ 2D HSI + Kelvin) & Deck Palette",
    aliases: "tab fader deck warna swatch color wheel 2d hsi color picker kelvin 2700k 3200k 5600k 8000k palette cepat posisi warna",
    front: "Panel Flip [[a:🎨 Warna]] (Swatch semantik & [[a:2D HSI + Kelvin 2700K–8000K]]) dan [[a:📌 Palette]] untuk menyimpan posisi/warna favorit terpisah dari Cue.",
    when: "Saat ingin meracik gradasi warna RGBW/suhu putih natural di Par LED & Strobe, atau memanggil cepat posisi Vokal/Musik/Penonton/Langit.",
    effect: "Di mode [[a:2D HSI]], seret jari di kanvas warna atau ketuk tombol suhu putih ([[c:2700K / 3200K / 5600K / 8000K]])—Par/Strobe langsung menerima RGBW akurat dan Beam otomatis memilih slot Color Wheel terdekat.",
    safety: "Semua tombol Swatch & Palette tetap bisa disematkan ke [[a:Tab Custom]] lewat Mode Pilih Tombol tanpa merubah tombol aslinya.",
    related: ["m_trans_cam_aim", "sol_mix", "c_pickmode"]
  },
  {
    id: "fd_fan_rel", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Fan / Align Engine (< > · > < · / · ^) & Mode Relatif (± Rel)",
    aliases: "tab fader fan align engine fan out fan in ramp arch v mode relatif rel kipas silang multi select",
    front: "Alat programmer konsol pro untuk menyebar nilai banyak lampu secara simetris ([[a:Fan]]) atau menggeser seluruh lampu tanpa merusak formasi kipas/silang ([[a:± Rel]]).",
    when: "Saat memilih ≥ 2 lampu dan ingin membuat sudut kipas bebas, kemiringan diagonal, atau menggeser posisi kipas ke atas/bawah bersama-sama.",
    effect: "[[a:< > Fan Out]]: tengah diam, kiri-kanan melebar berlawanan. [[a:> < Fan In]]: menyilang/kumpul. [[a:/ Ramp]]: bertingkat kiri→kanan. [[a:^ Arch]]: tengah naik, pinggir tetap. [[a:± Rel]]: menambah/mengurangi selisih dari posisi awal tiap unit.",
    safety: "Otomatis merekam [[g:Undo 1 klik]] setiap kali fader mulai digeser, jadi aman dicoba saat meracik Cue.",
    related: ["fd_aim_mirror", "fd_faders_extra", "cue_builder_steps"]
  },
  {
    id: "fd_faders_extra", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "3 Mode Fader (Baris · Konsol Vertikal · Bank Dim) & Filter Atribut",
    aliases: "tab fader 3 mode tampilan baris horizontal konsol vertikal mixer bank dim dimmer l1 ln filter kategori atribut semua dim posisi warna beam lainnya",
    front: "Ganti gaya tampilan fader antara [[a:☰ Baris]], [[a:▮▮ Konsol Vertikal]], atau [[a:🎚 Bank Dim (L1–Ln)]], plus saringan [[a:Filter Atribut]] agar tidak perlu scroll panjang.",
    when: "Pakai [[a:▮▮ Konsol]] di layar Landscape agar terasa seperti mixer fisik, pakai [[a:🎚 Bank Dim]] untuk mengatur terang tiap lampu terpisah, dan pakai [[a:Filter Atribut]] untuk profil 20CH seperti Lunar 260 V2.",
    effect: "Mode [[a:☰ Baris]] kini memakai [[c:Fader Konsol Horizontal]] (geser mendatar mengunci fader, usap vertikal tetap mulus scroll). Mode [[a:▮▮ Konsol]] & [[a:🎚 Bank Dim]] memakai rel sentuh lebar anti-scroll layar. Filter [[c:Semua | Dim | Posisi | Warna | Beam | Lainnya]] langsung menyaring channel aktif.",
    safety: "Seluruh channel profil termasuk [[c:Auto/Macro, Speed, Aux, Reset, dan Lamp]] tetap tersedia penuh di kategori [[a:Semua]] dan [[a:Lainnya]].",
    related: ["fd_faders_extra", "fd_precision_pop", "dmx_profile_editor"]
  },
  {
    id: "fd_precision_pop", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Popover Angka Presisi DMX (0 · 64 · 128 · 192 · 255 & ±1)",
    aliases: "tab fader popover angka presisi dmx ketuk nilai 0 64 128 192 255 minus plus satu ketik manual eksak",
    front: "Ketuk kotak angka DMX di ujung fader mana saja untuk memasukkan angka [[c:0–255]] secara presisi tanpa meleset karena geseran jari.",
    when: "Saat kamu butuh angka DMX tepat (misal Gobo tepat di [[c:85]], Pan tepat di [[c:127.5]], atau Dimmer tepat di [[c:128]]).",
    effect: "Menampilkan 5 tombol cepat ([[c:0, 64, 128, 192, 255]]), langkah halus [[c:-10 / -1 / +1 / +10]], serta kolom ketik angka manual. Bekerja di mode [[a:Baris]], [[a:Konsol]], maupun [[a:Bank Dim]].",
    safety: "Setiap perubahan nilai presisi otomatis tercatat ke riwayat [[g:Undo / Redo]].",
    related: ["fd_faders_extra", "fd_faders_extra"]
  },
  {
    id: "fd_copy_attr", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "📋 Salin Atribut Antar Lampu & ↻ Refresh FX Beam",
    aliases: "tab fader salin copy atribut antar lampu mirror pan warna dimensi gobo prisma refresh fx beam",
    front: "Menyalin nilai posisi, warna, dimmer, gobo/prisma, atau channel lain dari 1 lampu sumber ke lampu-lampu yang sedang dipilih, plus tombol [[a:↻ Refresh FX]].",
    when: "Saat L1 sudah selesai diatur warna/gobo/posisinya dan ingin langsung disalin ke L2–L4 (dengan opsi [[a:⇄ Mirror Pan]] agar langsung simetris).",
    effect: "Tekan [[a:📋 Salin]] di Bar Programmer, pilih lampu sumber, centang kategori yang mau disalin, lalu tekan [[a:✓ Salin]]. Warna lintas merek (misal Redsun → Lunar atau Par → Beam) [[g:otomatis dikonversi]].",
    safety: "Beda dengan Clone Cue di Tab Rig (yang menambah unit baru), fitur ini hanya menyalin nilai fader ke unit yang sudah ada dan bisa di-[[g:Undo 1 klik]].",
    related: ["fd_programmer_hl_blind", "sol_reset_color", "rig_crud_clone"]
  }
]);
