"use strict";
/* Zaskia3D — ency/11-test.js: Grup Tab Test Pro Final Build v8.1.0 (6 kartu) */
registerEncyGroup([
  {
    id: "tst_raw", cat: "test", tab: "test", badge: "TAB TEST",
    title: "Mode Test Pro Terisolasi & Auto-Off Pindah Tab",
    aliases: "tab test manual raw 0 255 murni bypass output test auto off pindah tab cek channel asli",
    front: "Mengirim sinyal uji mentah ([[c:0–255]]) atau tes rig langsung ke lampu tanpa bercampur mesin Live, kini dilengkapi [[a:Auto-Off saat Pindah Tab]] (default ON).",
    when: "Saat mengetes lampu baru, cek kabel XLR sebelum acara, atau mengkalibrasi Shutter/Color Wheel di lapangan.",
    effect: "Begitu [[a:▶ Aktifkan Output Test]] menyala, seluruh mesin Live (Fader, FX, Cue, DMX Park) [[r:dibypass total]]. Begitu kamu pindah ke Tab Fader/Live/Cue, Output Test otomatis mati sehingga fader Live langsung merespons.",
    safety: "Tab Test otomatis terkunci saat [[r:Live Lock]] aktif. Semua tombol di Tab Test ditandai khusus teknisi (tidak ikut ter-Pin ke Tab Custom).",
    related: ["tst_sweep_solo", "tst_rig_check", "sol_layers"]
  },
  {
    id: "tst_scan_target", cat: "test", tab: "test", badge: "TAB TEST",
    title: "Target Tes (2048 Ch), Scan (8–32CH), Fader 2-Baris & Tes Nyala",
    aliases: "tab test target tes scan 8 12 14 16 18 20 24 32 ch fader konsol 2 baris presisi -1 +1 reset 0 tes nyala",
    front: "Memilih unit target (mendukung [[a:Nama Label Custom]] & alamat hingga [[c:2048 Ch]]), scan hingga [[c:32 CH]], serta [[a:Fader Konsol Horizontal 2-Baris]] plus tombol halus [[c:− / +]].",
    when: "Saat mengetes unit berchannel banyak (Beam 20CH / Strobo 14–16CH) dan butuh geser fader lega tanpa ikut men-scroll layar.",
    effect: "Setiap channel memakai fader konsol lebar dengan tombol cepat [[c:0]], [[c:255]], [[c:−1]], [[c:+1]]. [[a:💡 Tes Nyala]] langsung membuka Dimmer, Shutter Open, RGBW (Par/Strobe), dan Pan/Tilt tengah.",
    safety: "Jika batas konsol >512 Ch, label DMX pada tiap channel otomatis menampilkan format [[c:U:Lokal]] agar cocok dengan LCD lampu fisik.",
    related: ["tst_sweep_solo", "tst_live_mapper", "sol_scan"]
  },
  {
    id: "tst_sweep_solo", cat: "test", tab: "test", badge: "TAB TEST",
    title: "🔎 Auto-Sweep (0→255) & Mode Solo (🔒 Jaga Dim & Shutter)",
    aliases: "tab test auto sweep channel finder 0 255 tahan solo jaga dim shutter lampu asing tanpa manual",
    front: "Menjalankan angka DMX [[c:0 → 255]] secara otomatis pada 1 channel ([[a:▶ Sweep / ⏸ Tahan]]) dan fitur [[a:🔍 Solo]] yang tetap menjaga lampu menyala saat scan channel efek.",
    when: "Saat mengetes lampu pinjaman tanpa buku manual agar mata bisa fokus menatap lampu fisik tanpa terus menggeser layar.",
    effect: "Pilih channel & kecepatan ([[c:Pelan / Sedang / Cepat]]), tekan [[a:▶ Sweep]], lalu tekan [[a:⏸ Tahan]] tepat saat lampu bereaksi. Centang [[a:🔒 Jaga Dim & Shut]] memastikan tombol [[a:🔍 Solo]] tidak memadamkan lampu saat mengetes channel warna/gobo/prisma.",
    safety: "Menggeser fader atau menekan [[c:− / +]] secara manual otomatis menghentikan Auto-Sweep tepat di angka yang kamu pilih.",
    related: ["tst_live_mapper", "tst_shutter_cal", "sol_scan"]
  },
  {
    id: "tst_rig_check", cat: "test", tab: "test", badge: "TAB TEST",
    title: "⚡ Cek Rig & Kabel (Walk Test L1→Ln & 5 Tes Cepat Hardware)",
    aliases: "tab test cek rig kabel walk test l1 ln prev next auto rgbw warna motor pan tilt strobe full 100 mcb gelap",
    front: "Alat pengecekan pra-acara: [[a:🚶 Walk Test L1→Ln]] (nyalakan unit satu per satu) dan [[a:5 Tes Cepat Hardware]] (RGBW, Motor Pan/Tilt, Strobe, Full 100%, Gelap 0).",
    when: "Tepat setelah semua kabel XLR selesai dicolok sebelum acara mulai untuk memastikan urutan alamat, LED, motor, dan daya listrik aman.",
    effect: "[[a:Walk Test]]: tekan [[c:◀ / ▶]] atau [[a:▶ Auto L1→Ln]] (jeda 1–5 dtk). [[a:5 Tes Hardware]]: cek warna [[c:RGBW]], ayunan penuh [[c:Motor P/T]], respon [[c:Strobe]], dan beban listrik/MCB lewat [[c:Full 100%]].",
    safety: "Semua tes berjalan terisolasi di Gate Test (tidak merusak Cue/Fader) dan berhenti bersih saat tekan [[r:■ Stop Tes]] atau pindah tab.",
    related: ["tst_raw", "dmx_patch_map", "rig_crud_clone"]
  },
  {
    id: "tst_live_mapper", cat: "test", tab: "test", badge: "TAB TEST",
    title: "💾 Live Profile Mapper, 🎯 Locate & Perbarui Profil (Auto-Sync Fader)",
    aliases: "tab test live profile mapper tandai fungsi channel perbarui profil aktif simpan profil baru locate auto sync tab fader semua tipe sama",
    front: "Petakan fungsi tiap channel di samping fader Raw, rekam [[a:🎯 Locate]], lalu pilih [[a:✓ Perbarui Profil Aktif]] atau [[a:💾 Simpan Profil Baru]] — langsung sinkron ke Tab Fader.",
    when: "Saat selesai menemukan urutan channel lampu baru atau mengubah offset channel lampu yang sudah terpasang.",
    effect: "Centang [[a:Terapkan ke semua lampu bertipe sama]] (default ON) agar profil langsung berlaku serempak ke seluruh unit (L1–Ln). Cache Tab Fader, Color Swatch, 3D, dan Failsafe ESP32 langsung disegarkan otomatis.",
    safety: "Memilih fungsi yang sama di dua channel otomatis memindahkannya agar [[g:tidak ada channel ganda]]. Semua pembaruan masuk riwayat [[g:Undo 1 klik]].",
    related: ["tst_shutter_cal", "dmx_profile_editor", "setup_3"]
  },
  {
    id: "tst_shutter_cal", cat: "test", tab: "test", badge: "TAB TEST",
    title: "🎯 Kalibrasi Shutter & Color Wheel 1-Klik (Langsung Aktif di Fader)",
    aliases: "tab test kalibrasi shutter open closed strobe pelan cepat software hardware strobe color wheel 10 warna rekam warna",
    front: "Rekam angka DMX [[a:Shutter]] (`Open · Closed · Pelan · Cepat`) dan [[a:Color Wheel 10 Warna]] (Beam) dalam 1 klik langsung dari fader Raw agar 100% akurat di Tab Fader & Tab Live.",
    when: "Saat arah strobe terbalik, warna Beam meleset dari tombol warna, atau lampu tidak menutup rapat saat di-Flash.",
    effect: "Menyimpan [[a:Strobe Pelan / Cepat]] otomatis memindahkan profil ke [[g:Hardware Strobe]] (mematikan jebakan Software Strobe) sehingga fader Strobe di Tab Fader langsung memakai rentang kalibrasimu. Untuk Color Wheel, pilih warna → geser channel Color sampai tepat → tekan [[a:✓ Rekam Warna]].",
    safety: "Seluruh kalibrasi langsung menyegarkan Color Swatch, Editor Profil Tab DMX, dan dikirim ke Failsafe ESP32.",
    related: ["tst_live_mapper", "dmx_profile_editor", "m_flash"]
  }
]);
