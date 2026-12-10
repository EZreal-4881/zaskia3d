"use strict";
/* Zaskia3D — ency/08-fader.js: Grup Tab Fader Manual (6 kartu) */
registerEncyGroup([
  {
    id: "fd_select_brand", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Pilih Lampu, Filter Merek & Multi-Select Cerdas",
    aliases: "tab fader pilih lampu semua ganjil genap luar dalam kiri kanan filter merek redsun lunar multi select",
    front: "Memilih satu atau banyak lampu yang akan dikendalikan fader manual, lengkap dengan tombol filter otomatis berdasarkan [[a:Merek / Profil]] terpasang.",
    when: "Setiap kali ingin mengatur sudut, warna, atau fitur khusus (seperti Ring LED Lunar saja) tanpa mengubah merek lainnya.",
    effect: "Ketuk tombol cepat (Semua, Ganjil, Genap, Luar, Dalam) atau chip merek (misal [[a:Redsun (2)]], [[a:Lunar (2)]]). Jika memilih campuran 2 merek sekaligus, fader menampilkan gabungan channel aktif secara cerdas.",
    safety: "Menggeser fader ekstra (misal Ring LED) saat memilih campuran merek [[g:hanya mengirim ke unit yang punya channel itu]], tidak mengganggu unit lain.",
    related: ["fd_groups", "fd_faders_extra", "c_pin_brand_group"]
  },
  {
    id: "fd_groups", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "★ Grup Lampu Bebas (Custom Groups)",
    aliases: "tab fader grup lampu bebas custom groups tambah grup simpan pilihan target chase split",
    front: "Menyimpan kombinasi pilihan lampu apa saja menjadi 1 tombol grup pribadi (misal *Beam Atas*, *Beam Lantai*, atau *Strobo Tengah*).",
    when: "Saat kamu punya susunan rig banyak atau campuran dan sering memilih kelompok lampu tertentu berulang kali.",
    effect: "Pilih lampu yang diinginkan lalu tekan [[a:★ + Grup]] dan beri nama. Grup baru langsung muncul di baris Merek, otomatis tersedia di target [[a:Chase]] & [[a:Split Warna]], dan bisa di-pin ke [[a:Tab Custom]].",
    safety: "Menghapus 1 lampu di Tab Rig otomatis menyesuaikan isi grup agar tidak ada nomor lampu yang nyasar.",
    related: ["fd_select_brand", "fx_chase", "lv_split"]
  },
  {
    id: "fd_locate", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "🎯 Tombol Locate (1 Klik Posisi Bersih)",
    aliases: "tab fader locate nilai awal bersih default reset fader posisi home cek lampu",
    front: "Mengembalikan lampu yang sedang dipilih ke [[a:nilai awal bersih]] sesuai profil masing-masing dalam 1 ketukan.",
    when: "Saat soundcheck ingin cepat menyalakan lampu ke posisi Home putih polos, atau saat Strobo/Beam habis diutak-atik dan ingin balik bersih.",
    effect: "Untuk Beam: [[c:Dim 255]], posisi [[c:Home Pan/Tilt]], warna putih, Gobo/Prisma/Strobe/Ring LED = [[c:0]]. Untuk Strobo: [[c:Dim 255]] dengan [[g:R/G/B/W=0 & Macro=0]] agar aman dari simbol random.",
    safety: "Nilai Locate tiap profil bisa kamu ubah sendiri di [[a:Tab DMX → Editor Profil → Nilai Awal (Locate)]]. Tombol Locate juga bisa di-pin ke Tab Custom.",
    related: ["dmx_profile_editor", "sol_strobe_symbol", "setup_5"]
  },
  {
    id: "fd_aim_mirror", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Telemetri 16-bit, Bidik Cepat & ⇄ Mirror Pan",
    aliases: "tab fader telemetri 16 bit optik jarak diameter bidik cepat tengah kipas silang penonton mirror pan simetris",
    front: "Menampilkan angka [[c:Pan/Tilt 16-bit]] (Coarse.Fine) & ukuran sorotan lantai, plus 4 tombol bidik cepat dan sakelar [[a:⇄ Mirror Pan]].",
    when: "Saat mengatur pose simetris 4 Beam secara manual sebelum merekam Tombol Cue.",
    effect: "Jika [[a:⇄ Mirror Pan]] menyala dan kamu memilih Beam kiri + kanan sekaligus, menggeser fader [[c:Pan]] ke luar otomatis menggerakkan sisi kanan berlawanan arah secara simetris.",
    safety: "Kotak Bidik Cepat otomatis bersembunyi saat hanya Par LED atau Strobe yang dipilih agar tampilan fader tetap ringkas.",
    related: ["m_trans_cam_aim", "fd_palettes_swatch", "cue_builder_steps"]
  },
  {
    id: "fd_palettes_swatch", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Palette Cepat (Posisi & Warna) & Swatch Warna Semantik",
    aliases: "tab fader palette cepat posisi warna swatch color wheel rgbw semantik lintas merek",
    front: "Menyimpan dan memanggil posisi (Vokal, Musik, Penonton, Langit) atau warna favorit secara terpisah dari Cue, serta memilih warna instan lewat [[a:Swatch]].",
    when: "Saat ingin mengubah arah sorotan saja tanpa mengubah warna, atau mengganti warna saja tanpa mengubah posisi.",
    effect: "Ketuk [[a:+ Posisi]] / [[a:+ Warna]] untuk menyimpan kondisi saat ini jadi Palette baru. Menekan [[a:Swatch Warna]] otomatis mencari warna terdekat di [[g:Color Wheel profil tiap merek Beam]] sekaligus mengatur RGBW pada Par/Strobo.",
    safety: "Semua tombol Palette dan Swatch bisa disematkan ke Tab Custom lewat Mode Pilih Tombol.",
    related: ["m_trans_cam_aim", "sol_mix", "c_pickmode"]
  },
  {
    id: "fd_faders_extra", cat: "ctrl", tab: "ctrl", badge: "TAB FADER",
    title: "Fader Manual Adaptif (Prisma 2, Ring LED) & ↻ Refresh FX",
    aliases: "tab fader slider manual dimmer pan tilt color gobo prisma 2 ring led frost zoom focus pt speed refresh fx",
    front: "Deretan slider kontrol penuh yang otomatis menampilkan seluruh channel aktif ([[c:> 0]]) dari profil lampu terpilih—termasuk [[a:Prisma 2]] dan [[a:Ring LED]].",
    when: "Saat mengatur detail efek optik, fokus lensa, warna cincin Ring LED (Lunar 260 V2), atau RGBW/Macro secara manual.",
    effect: "Fader [[c:Ring LED Dim / Warna / Efek]] dan [[c:Prisma 2]] [[g:otomatis hanya muncul]] jika lampu terpilih memilikinya (sehingga tampilan Redsun 271 tetap bersih). Preview 3D ikut menyalakan cincin Ring LED di kepala Beam.",
    safety: "Tombol [[a:↻ Refresh FX]] di bawah fader mengirim sinyal pemulih mikro ke Beam agar Color/Gobo/Prisma yang sempat reset di Redsun 271 langsung hidup kembali.",
    related: ["sol_reset_color", "fd_select_brand", "dmx_profile_editor"]
  }
]);
