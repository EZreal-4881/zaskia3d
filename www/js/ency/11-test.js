"use strict";
/* Zaskia3D — ency/11-test.js: Grup Tab Test Manual Raw & Live Profile Mapper (4 kartu) */
registerEncyGroup([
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
  }
]);
