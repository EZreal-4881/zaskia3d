"use strict";
/* Zaskia3D — ency/02-solusi.js: Grup Solusi Cepat Lapangan (7 kartu) */
registerEncyGroup([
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
  {
    id: "sol_wifi_weak", cat: "solusi", tab: "dmx", badge: "SOLUSI CEPAT",
    title: "Atasi Sinyal Wi-Fi ESP32 Lemah atau Putus-Nyambung",
    aliases: "solusi sinyal esp32 lemah drop putus nyambung jauh jarak tx power kanal wifi antena mika kapasitor brownout",
    front: "Perkuat jangkauan dan kestabilan Wi-Fi ESP32 langsung dari [[a:Tab DMX]] tanpa flash ulang, serta pastikan posisi antena PCB dan suplai 5V tidak terganggu.",
    when: "Saat sinyal terasa lemah di jarak beberapa meter, atau koneksi sering putus-nyambung di lokasi panggung ramai.",
    effect: "1) Nyalakan [[a:📡 Pantau ESP32: ON]] untuk membaca angka [[c:RSSI (dBm)]]. 2) Coba ganti [[a:Kanal Wi-Fi]] ([[c:Ch 1 / 6 / 11]]) yang paling sepi. 3) Pilih [[a:TX Power 17.0 dBm (Stabil)]] atau [[a:19.5 dBm (Maks)]]. Jika muncul [[r:BROWNOUT]], turunkan ke [[g:15.0 dBm]] atau [[g:Default]].",
    safety: "Pastikan ujung antena zig-zag ESP32 kosong minimal [[c:2–3 cm]] dari kabel/XLR logam/power bank, dan tambahkan kapasitor elco [[c:470–1000µF]] + keramik [[c:100nF]] di pin 5V–GND agar daya pancar tidak drop.",
    related: ["dmx_esp32_tx_ch", "dmx_esp32_brownout", "dmx_esp32_dualwifi"]
  }
]);
