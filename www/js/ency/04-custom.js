"use strict";
/* Zaskia3D — ency/04-custom.js: Grup Tab Custom Showboard (4 kartu) */
registerEncyGroup([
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
  }
]);
