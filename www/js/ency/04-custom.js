"use strict";
/* Zaskia3D — ency/04-custom.js: Grup Tab Custom Showboard Pro v8.2.0 (6 kartu) */
registerEncyGroup([
  {
    id: "c_pages", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Halaman Custom, Menu ⚙ Hal & Folder Zaskia3D/Custom/",
    aliases: "tab custom halaman page setup acara duplikat ekspor impor folder documents zaskia3d custom wedding dangdut koplo",
    front: "Memisahkan papan tombol menjadi hingga [[c:12 halaman]], lengkap dengan menu [[a:⚙ Hal]] (Tambah, Duplikat, Ganti Nama, Ekspor/Impor JSON ke [[c:Documents/Zaskia3D/Custom/]]).",
    when: "Saat kamu punya susunan tombol berbeda untuk tiap jenis acara atau ingin memindahkan halaman Custom ke HP lain.",
    effect: "Tekan [[a:⚙ Hal]] untuk mengelola halaman. Jika memakai keyboard fisik, tekan tombol [[c:[ ]] atau [[c:] ]] untuk pindah halaman seketika tanpa menyentuh layar.",
    safety: "Semua tombol di Tab Custom bersifat [[g:pintasan non-destruktif]]—menghapus tombol atau halaman di Custom tidak pernah menghapus tombol aslinya.",
    related: ["c_kbd_bt", "c_pickmode", "c_edit_layout"]
  },
  {
    id: "c_kbd_bt", cat: "custom", tab: "custom", badge: "TAB CUSTOM · KEYBOARD",
    title: "⌨ Shortcut Keyboard Bluetooth & USB Type-C + Indikator Sleep",
    aliases: "tab custom shortcut keyboard bluetooth bt usb type c otg mapping set tombol momentary tahan lepas sleep idle indikator sinyal esp32",
    front: "Hubungkan tombol apa saja di Tab Custom ke [[a:Keyboard Bluetooth]] atau [[a:USB Type-C (OTG)]], lengkap dengan [[a:Strip Indikator Minimalis]] (bisa ON/OFF) untuk pantau koneksi/sleep keyboard & sinyal ESP32.",
    when: "Saat manggung memakai keyboard mini fisik agar bisa memencet Cue, Safe Park, Blinder, atau Drop Hit tanpa menatap layar HP.",
    effect: "Masuk mode [[a:✎ Atur]] → tekan [[a:🎹 Set Tombol]] di ubin yang diinginkan → tekan 1 tombol di keyboard fisik. Tombol Flash/BO Hold/Build-Up/Drop Hit/Cue Flash otomatis bekerja [[a:tekan-tahan (Momentary)]]. Jika indikator berubah [[a:🟡 Idle]], ketuk 1× [[c:Shift]] untuk membangunkan keyboard tanpa memicu lampu.",
    safety: "Shortcut keyboard tetap aktif saat [[r:Live Lock]] menyala, kebal CapsLock (`e.code`), anti-spam, dan otomatis diam saat kamu mengetik teks.",
    related: ["ind_kbd_test", "c_macro_section", "c_pages"]
  },
  {
    id: "c_macro_section", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "⚡ Ubin Macro Multi-Aksi & ▬ Label Seksi Pemisah",
    aliases: "tab custom macro multi aksi gabungan cue warna prisma chase label seksi pemisah grup",
    front: "Buat [[a:⚡ Ubin Macro]] agar 1 klik (atau 1 tombol keyboard) menjalankan [[c:2–8 aksi sekaligus]], serta [[a:▬ Label Seksi]] lebar penuh untuk mengelompokkan tombol.",
    when: "Saat masuk bagian reff dan ingin menyalakan Cue + Warna + Prisma + Spin + Chase secara serentak dalam 1 sentuhan.",
    effect: "Tekan [[a:⚡ + Macro]] → beri nama → tambahkan 2–8 aksi → simpan. Ubin Macro bisa diberi warna, ukuran, dan tombol keyboard seperti ubin biasa.",
    safety: "Semua aksi di dalam Macro bersifat non-destruktif dan bisa diedit kapan saja lewat mode [[a:✎ Atur → ⚡ Edit Aksi]].",
    related: ["c_kbd_bt", "c_edit_layout", "c_pickmode"]
  },
  {
    id: "c_pickmode", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Mode Pilih Tombol (🎯 + Pin · Termasuk Bar Master & Flash)",
    aliases: "tab custom pilih tombol pin shortcut sematkan bar master blackout blinder strobe beam hit tap bpm",
    front: "Menyematkan tombol dari [[a:Bar Master / Flash]], [[a:AI]], [[a:Live]], [[a:Fader]], [[a:FX & Chase]], atau [[a:Cue]] langsung ke papan Custom dalam 1 ketukan.",
    when: "Saat menyiapkan papan kontrol 1 layar atau ingin memetakan [[r:BLACKOUT]], [[a:Blinder]], atau [[a:Tap BPM]] ke tombol keyboard fisik.",
    effect: "Tekan [[a:🎯 + Pin]], buka tab/bar asal, lalu ketuk tombol yang diinginkan. Setelah selesai, tekan [[a:✓ Selesai]] di banner atas.",
    safety: "Tombol bahaya seperti [[r:Lamp OFF]], [[r:Reset Motor]], dan [[r:Reset Pabrik]] sengaja diblokir agar tidak terpencet tidak sengaja saat live.",
    related: ["c_kbd_bt", "c_edit_layout", "m_livelock"]
  },
  {
    id: "c_edit_layout", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Atur Susunan, Grid 2/3/4 Kolom, 8 Warna & 6 Ukuran",
    aliases: "tab custom atur susunan edit warna ukuran grid 2 3 4 kolom besar kecil kotak 1x1 2x1 2x2 4x2",
    front: "Atur kepadatan papan ([[c:2 / 3 / 4 Kolom]]), urutan tombol, label, [[c:8 warna]], [[c:6 ukuran kotak]], serta tombol keyboard tiap ubin.",
    when: "Saat ingin tombol ekstra besar untuk jempol (`2 Kol`) atau papan padat banyak tombol (`4 Kol`).",
    effect: "Tekan [[a:✎ Atur]] untuk mengubah urutan, warna, ukuran, dan shortcut keyboard. Lampu LED hijau menyala otomatis pada tombol toggle yang aktif.",
    safety: "Seluruh baris edit otomatis tersembunyi saat [[r:Live Lock]] aktif sehingga layar menjadi papan manggung yang bersih dan aman.",
    related: ["c_pickmode", "c_pages", "m_livelock"]
  },
  {
    id: "c_pin_brand_group", cat: "custom", tab: "custom", badge: "TAB CUSTOM",
    title: "Pin Filter Merek, Grup Bebas & Locate ke Custom",
    aliases: "tab custom pin merek grup lampu bebas locate refresh fx tombol pintar",
    front: "Tombol [[a:Filter Merek]] (Redsun/Lunar), [[a:★ Grup Bebas]], [[a:🎯 Locate]], dan [[a:↻ Refresh FX]] di Tab Fader semuanya bisa disematkan ke Tab Custom & keyboard.",
    when: "Saat memakai rig campur merek atau banyak grup lampu dan ingin akses 1 sentuhan dari halaman utama.",
    effect: "Aktifkan [[a:🎯 + Pin]], buka Tab Fader, lalu ketuk chip merek atau grup yang mau dipin.",
    safety: "Jika sebuah grup dihapus dari Tab Fader, pintasannya di Custom tidak menyebabkan error dan cukup dihapus lewat mode [[a:✎ Atur]].",
    related: ["fd_groups", "fd_select_brand", "fd_locate"]
  }
]);
