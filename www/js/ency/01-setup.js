"use strict";
/* Zaskia3D — ency/01-setup.js: Grup Tutorial Setup Beam dari 0 sampai Siap Dipakai (6 kartu) */
registerEncyGroup([
  {
    id: "setup_1", cat: "setup", tab: "dmx", badge: "LANGKAH 1/6",
    title: "1. Sambung Kabel DMX, Wi-Fi ESP32 & Art-Net",
    aliases: "tutorial setup mulai dari nol awal kabel xlr esp32 wifi zaskia lighting connect sambung koneksi artnet",
    front: "Langkah pertama sebelum menyalakan lampu: sambungkan jalur kabel [[c:DMX XLR]] dari box ESP32 ke lampu, hubungkan HP ke Wi-Fi [[a:Zaskia lighting]], lalu aktifkan [[a:Art-Net]].",
    when: "Selalu dilakukan paling awal saat baru selesai pasang tiang truss dan colok listrik panggung.",
    effect: "Colok kabel dari ESP32 ke [[c:DMX IN]] Beam 1, lalu dari [[c:DMX OUT]] Beam 1 ke [[c:DMX IN]] Beam 2 dan seterusnya. Sambungkan HP ke Wi-Fi [[c:Zaskia lighting]] (sandi [[c:zaskialighting]]), lalu tekan [[a:Art-Net]] di kanan atas hingga indikator jadi [[g:LIVE]].",
    safety: "Cek di [[a:Tab Indikator]] bahwa status [[g:Wi-Fi Terkunci]] aktif dan paket kirim berjalan (~35 pkt/dtk). Jika data seluler HP mengganggu, matikan dulu data seluler sementara.",
    related: ["setup_2", "dmx_artnet_bg", "ind_artnet"]
  },
  {
    id: "setup_2", cat: "setup", tab: "rig", badge: "LANGKAH 2/6",
    title: "2. Atur Panggung, Merek Unit & Alamat DMX",
    aliases: "tutorial setup langkah 2 ukuran panggung preset rig redsun lunar alamat address dmx blok 16 rapat lcd lampu",
    front: "Samakan jumlah lampu, [[a:Merek / Profil]] tiap unit, dan angka [[c:Alamat DMX]] antara aplikasi dengan layar LCD di bodi setiap lampu.",
    when: "Setelah Art-Net terhubung, sebelum menggerakkan lampu atau merekam Cue.",
    effect: "Di [[a:Tab Rig]], isi lebar/dalam/tinggi panggung, lalu pilih preset cepat (misal [[a:4 Beam Redsun 271]] atau [[a:2 Redsun + 2 Lunar]]). Atur [[a:Merek / Profil Lampu Ini]] pada tiap unit jika campur merek, lalu buka [[a:Tab DMX]] dan tekan [[a:Blok 16 Ch]] atau [[a:Rapat]].",
    safety: "Atur angka [[c:Addr / DMX]] di layar LCD setiap lampu fisik agar [[g:sama persis]] dengan tabel aplikasi (misal L1=1, L2=17, L3=33). Pastikan tidak ada peringatan [[r:channel bentrok]] di Tab DMX.",
    related: ["setup_3", "rig_profile_autoconv", "dmx_autopatch_table"]
  },
  {
    id: "setup_3", cat: "setup", tab: "test", badge: "LANGKAH 3/6",
    title: "3. Scan & Kalibrasi di Tab Test (Unit / Merek Baru)",
    aliases: "tutorial setup langkah 3 scan lampu baru tanpa buku manual test raw live profile mapper kalibrasi shutter strobo lunar",
    front: "Khusus jika memakai [[a:lampu merek baru]] atau [[a:Strobo tanpa buku manual]], petakan fungsi tiap channel dan angka Shutternya di [[a:Tab Test]].",
    when: "Wajib dilakukan sekali saat pertama kali kedatangan unit baru (misal Lunar 260 V2 atau Strobo baru). Jika hanya pakai Redsun 271 bawaan, langkah ini boleh dilewati.",
    effect: "Aktifkan [[a:Output Test]], pilih target unit dan jumlah channel [[c:Scan (8–32CH)]]. Geser fader satu per satu sambil pilih fungsinya di sebelah kanan, tekan [[a:Simpan Jadi Profil Baru]], lalu simpan 4 tombol [[a:Kalibrasi Cepat Shutter]] (Open, Closed, Pelan, Cepat).",
    safety: "Setelah selesai cek, [[r:WAJIB matikan Output Test]]! Selama Test Raw menyala, seluruh mesin Live, Fader, Cue, dan AI sengaja dibypass agar tidak bentrok.",
    related: ["setup_4", "tst_live_mapper", "tst_shutter_cal"]
  },
  {
    id: "setup_4", cat: "setup", tab: "rig", badge: "LANGKAH 4/6",
    title: "4. Kalibrasi Arah Fisik & Batas Aman (Limiter)",
    aliases: "tutorial setup langkah 4 gantung berdiri base yaw colokan invert pan tilt trim nol limiter batas aman bidik tengah",
    front: "Pastikan arah gerak kepala Beam di panggung asli [[g:cocok 100%]] dengan preview 3D dan tidak menyorot keluar tenda atau menyilaukan mata MC.",
    when: "Dilakukan saat soundcheck setelah semua lampu merespons perintah gerak.",
    effect: "Di [[a:Tab Rig]], samakan [[a:Posisi Pasang]] (Gantung/Berdiri) dan arah colokan [[c:Base Yaw]] (0°/90°/180°/270°). Buka [[a:Tab Fader]] lalu tekan [[a:Bidik Cepat → Tengah]]. Jika gerak kiri-kanan atau atas-bawah kebalik, nyalakan [[a:Invert Pan/Tilt]] dan rapikan dengan [[c:Trim Nol]].",
    safety: "Jika panggung sempit atau dekat atap tenda, aktifkan [[a:Pan / Tilt Limiter]] di Tab Rig agar pola gerak besar tidak pernah menabrak area terlarang.",
    related: ["setup_5", "rig_cal_physical", "rig_limiter"]
  },
  {
    id: "setup_5", cat: "setup", tab: "ctrl", badge: "LANGKAH 5/6",
    title: "5. Cek Nyala, Warna, Proteksi Hardware & Failsafe",
    aliases: "tutorial setup langkah 5 locate cek warna gobo prisma ring led dim 255 lock auto nudge soft strobe failsafe esp32",
    front: "Uji seluruh fungsi cahaya (warna, gobo, prisma, strobe, Ring LED) memakai [[a:Locate]] dan pastikan proteksi hardware tiap merek sudah tepat.",
    when: "Tahap pemeriksaan akhir sebelum mulai merekam Cue atau menjalankan acara.",
    effect: "Pilih semua lampu di [[a:Tab Fader]] lalu tekan [[a:Locate]] agar lampu terbuka bersih. Tes [[a:Swatch Warna]], Gobo, Prisma, dan Ring LED (untuk Lunar). Di [[a:Tab DMX]], pastikan [[a:Dim 255-Lock]], [[a:Auto-Nudge]], dan [[a:Soft-Strobe]] [[g:ON untuk Redsun 271]] dan bisa OFF untuk Lunar 260 V2.",
    safety: "Pastikan [[a:Failsafe Auto-Lanjut Gerak]] aktif di Tab DMX (default [[c:2.5 dtk]]) agar jika Wi-Fi sempat putus, lampu tetap bergerak mulus dan tidak langsung mati mendadak.",
    related: ["setup_6", "fd_locate", "dmx_failsafe"]
  },
  {
    id: "setup_6", cat: "setup", tab: "custom", badge: "LANGKAH 6/6",
    title: "6. Siap Manggung (Cue, Custom, AI & Live Lock)",
    aliases: "tutorial setup langkah 6 siap manggung show live cue custom pin tombol pause 3d live lock kunci aman acara",
    front: "Susun tombol andalan di [[a:Tab Custom]], aktifkan mode hemat baterai bila perlu, lalu kunci aplikasi dengan [[a:Live Lock]] sebelum acara dimulai.",
    when: "5 menit sebelum acara resmi dimulai agar jempol tinggal pencet tanpa pindah-pindah tab.",
    effect: "Rekam tombol andalan di [[a:Tab Cue]] (atau buat cepat di [[a:Tab AI]]), lalu buka [[a:Tab Custom]] → [[a:+ Pilih Tombol]] untuk menyematkan tombol [[a:MC]], [[a:Slow]], [[a:Hype]], [[a:Safe Park]], dan Cue buatanmu ke 1 layar. Tekan [[a:3D]] di header jika ingin HP lebih adem.",
    safety: "Terakhir, tekan [[a:🔓 Bebas]] di header hingga berubah jadi [[r:🔒 Locked]]. Tab Test, edit Cue, edit Rig, dan Reset Pabrik otomatis terkunci aman; tahan [[c:1.5 detik]] jika perlu membuka lagi.",
    related: ["sol_checklist", "c_pickmode", "m_livelock"]
  }
]);
