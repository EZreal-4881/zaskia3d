"use strict";
/* Zaskia3D — ency/06-live.js: Grup Tab Live Show Deck (8 kartu) */
registerEncyGroup([
  {
    id: "lv_looks", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Look Instan (MC · Foto · Slow · Mid · Hype)",
    aliases: "tab live look instan tombol cepat mc sambutan foto cerah slow galau asik mid hype drop toggle non destruktif",
    front: "5 tombol suasana panggung siap pencet untuk situasi mendadak. [[a:Klik 1 = ON]], [[a:Klik 2 = OFF]] dan otomatis balik ke Cue/Fader sebelumnya.",
    when: "Saat MC tiba-tiba naik panggung, sesi foto keluarga, atau musik langsung naik ke bagian seru.",
    effect: "Mengendalikan [[g:Beam, Par LED, dan Strobo]] sekaligus (selama profil menyalakan [[a:Ikut Look & AI]]). Warna otomatis diterjemahkan ke Color Wheel tiap merek Beam.",
    safety: "Look Instan [[g:tidak pernah merusak]] posisi fader atau menghentikan Cue secara permanen—Cue hanya dijeda sementara dan otomatis lanjut saat Look dimatikan.",
    related: ["lv_safepark", "sol_layers", "c_pickmode"]
  },
  {
    id: "lv_safepark", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🅿 Safe Park (Khusus Beam)",
    aliases: "tab live safe park parkir aman dim 0 netral istirahat beam",
    front: "Memadamkan seluruh [[c:Beam]] ([[c:Dimmer 0]]) dan memulangkan kepalanya ke posisi tengah netral ([[c:Pan 127.5 · Tilt 127.5]]) tanpa mengubah Par LED dan Strobo.",
    when: "Saat jeda doa, makan, atau ingin mengistirahatkan sorotan Beam sambil membiarkan Par LED tetap menerangi panggung.",
    effect: "Hanya memengaruhi unit bertipe [[c:Beam]]; Par LED dan Strobo tetap mengikuti setelan terakhirnya. Klik sekali lagi untuk mematikan Safe Park dan kembali normal.",
    safety: "Lebih nyaman daripada Blackout jika kamu hanya ingin mematikan lampu Moving Head tanpa membuat panggung gelap total.",
    related: ["lv_looks", "m_blackout_master", "fd_locate"]
  },
  {
    id: "lv_contrast", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Pasangan Warna Kontras (Anti-Tabrak Warna Par)",
    aliases: "tab live pasangan warna kontras par biru merah ungu hijau putih gold kuning cyan pink",
    front: "Mengubah warna Beam luar–dalam menjadi pasangan warna yang paling kontras terhadap warna lampu Par LED di panggung.",
    when: "Saat warna panggung didominasi Par LED gelap (Biru/Merah/Ungu/Hijau) agar sorotan Beam tetap tajam menembus cahaya latar.",
    effect: "Bekerja sebagai tombol [[a:Toggle ON/OFF]] (klik 1 nyala, klik 2 balik warna asli). Warna otomatis dicocokkan ke Color Wheel setiap merek Beam (Redsun maupun Lunar).",
    safety: "Tidak mengubah posisi gerak, gobo, atau prisma—hanya menimpa warna secara non-destruktif di lapisan Warna Override.",
    related: ["lv_split", "sol_layers", "fd_palettes_swatch"]
  },
  {
    id: "lv_split", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Split Warna Lintas Merek & Grup",
    aliases: "tab live split warna 4 beam luar dalam kiri kanan ganjil genap semua target grup par strobe",
    front: "Membagi 2 warna ([[c:Warna A + Warna B]]) ke susunan lampu dalam pola [[a:Luar–Dalam]], [[a:Kiri–Kanan]], [[a:Ganjil–Genap]], atau [[a:Semua Warna A]].",
    when: "Saat ingin variasi kombinasi 2 warna simetris di panggung secara instan.",
    effect: "Pilih targetnya dulu ([[c:Beam]], [[c:Semua]], [[c:Par LED]], [[c:Strobe]], atau [[a:★ Grup Bebas]]), pilih Warna A & B, lalu ketuk pola split. Klik tombol yang sama lagi untuk melepas.",
    safety: "Karena memakai pemetaan warna pintar, 2 Redsun + 2 Lunar tetap mengeluarkan pasangan warna yang seragam meski angka DMX Color Wheel-nya berbeda.",
    related: ["lv_contrast", "fd_groups", "sol_mix"]
  },
  {
    id: "lv_pads", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Pad Cepat Posisi, Pola, Chase, Prisma & Gobo",
    aliases: "tab live pad cepat posisi tengah kipas silang penonton langit pola ballyhoo flyout dropslam cancan crowd stop fx prisma gobo mirror",
    front: "Kumpulan tombol pintasan panggung paling sering dipakai untuk mengganti arah bidik, pola populer, chase, prisma, dan gobo dalam 1 sentuhan.",
    when: "Saat bermain manual langsung (*busking*) mengikuti alur musik live tanpa harus membuka Tab Fader atau Tab FX.",
    effect: "Baris 1: 5 posisi pokok. Baris 2: 5 pola konser + [[r:■ Stop FX]]. Baris 3: sakelar [[a:Chase]], [[a:Prisma ON/OFF]], [[a:◎ Ganti Gobo]] (berputar tiap klik), dan [[a:⇄ Mirror FX]].",
    safety: "Kecepatan perpindahan Pad Posisi mengikuti setelan [[a:Snap 0s / Smooth]] di Bar Master.",
    related: ["fx_patterns", "fx_chase", "m_trans_cam_aim"]
  },
  {
    id: "lv_autobusk", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎲 Auto-Busk (Auto Variasi Mood per BPM)",
    aliases: "tab live auto busk otomatis variasi mood pelan santai asik mid hype party ketukan bpm",
    front: "Mengganti pola gerak, pasangan warna, gobo, prisma, Par LED, dan Strobo secara otomatis setiap [[c:8 / 16 / 32 ketukan BPM]] tanpa perlu mikrofon.",
    when: "Saat tidak memakai mikrofon / AI, tetapi ingin lampu terus berganti variasi secara rapi dan tidak monoton.",
    effect: "Cukup pilih Mood ([[a:Pelan]], [[a:Asik]], atau [[a:Hype]]) dan interval ketukan, lalu tekan [[a:▶ Auto-Busk]]. Menghormati sakelar [[a:Ikut Look & AI]] per profil lampu.",
    safety: "Jika [[a:AI Auto-Director]] dinyalakan, Auto-Busk otomatis dimatikan agar kedua mesin otomatis tidak saling tumpang tindih.",
    related: ["ai_director", "m_bpm_speed", "lv_micbeat"]
  },
  {
    id: "lv_micbeat", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎙 Live Mic Beat Pro (Bass Reactive)",
    aliases: "tab live mic beat bass reactive isolasi bass anti mc auto gain pembagi beat divider silent hold auto bpm dimmer pump",
    front: "Memicu langkah Chase, maju Cue, snap gerak, ganti warna, atau [[a:Dimmer Pump]] tepat setiap kali mikrofon menangkap hentakan kick bass.",
    when: "Saat ingin lampu benar-benar menyala/berpindah mengikuti pukulan drum bass panggung secara presisi.",
    effect: "[[a:Isolasi Bass (40–150Hz)]] menolak suara bicara MC; [[a:Auto-Gain]] menyesuaikan volume sound besar/kecil; [[a:Pembagi Beat (1×/½×/¼×)]] menjaga motor tetap rapi; [[a:Silent Hold]] menahan lampu diam saat jeda hening.",
    safety: "Hanya 1 fitur mic yang aktif pada satu waktu. Jika meteran tidak bergerak, cek izin mikrofon dan statusnya di [[a:Tab Indikator → Indikator Mic]].",
    related: ["ind_mic", "ai_audio_cal", "cue_trigger_curve"]
  },
  {
    id: "lv_safecmd", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🛡 Kontrol Aman Lampu (Lamp ON/OFF & Reset Motor)",
    aliases: "tab live kontrol aman tahan 3 detik lamp on off bohlam hidup mati reset motor beam",
    front: "Mengirim perintah [[a:Nyalakan Bohlam]], [[r:Matikan Bohlam]], atau [[a:Reset Motor]] ke seluruh Beam secara aman dengan syarat [[r:wajib ditahan 3 detik]].",
    when: "Saat bohlam Beam belum menyala setelah colok listrik, motor kepala Beam meleset, atau ingin mematikan bohlam saat selesai acara.",
    effect: "Setelah ditahan penuh 3 detik, nilai DMX perintah ([[c:Lamp ON=200]], [[c:Lamp OFF=100]], [[c:Reset=200]]) dikirim selama [[c:5 detik]] lalu otomatis kembali ke [[c:0]].",
    safety: "Tombol ini sengaja tidak bisa disematkan ke Tab Custom dan tidak langsung aktif jika tersenggol sebentar, sehingga [[g:aman dari mati bohlam tak sengaja]].",
    related: ["setup_1", "dmx_profile_editor"]
  }
]);
