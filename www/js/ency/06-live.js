"use strict";
/* Zaskia3D — ency/06-live.js: Grup Tab Live Pro Final Build v7.8.0 (11 kartu) */
registerEncyGroup([
  {
    id: "lv_busk_bar", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Bar Busking: Fade · BO Hold · Build-Up · Drop Hit · ✕ Lepas",
    aliases: "tab live bar busking fade transisi momentary bo hold blackout tahan build up drop hit lepas release semua override",
    front: "Strip cepat di puncak Tab Live berisi [[a:Busk Fade (0s–3s)]], 3 tombol [[a:tekan-tahan instan]] ([[r:🌑 BO Hold]], [[c:📈 Build-Up]], [[a:💥 Drop Hit]]), dan [[r:✕ Lepas]].",
    when: "Saat lagu naik menuju reff, butuh jeda gelap 1–2 ketukan singkat, atau ingin langsung melepas semua override Live sekaligus.",
    effect: "Ketiga tombol tekan-tahan bekerja persis seperti [[a:Blinder / Strobe]]: begitu disentuh langsung menyala terang dan langsung kembali normal saat dilepas. [[r:✕ Lepas]] mematikan Look Instan + Warna + Optik dalam 1 klik.",
    safety: "Semua tombol aksi ini bisa di-Pin ke [[a:Tab Custom]] (termasuk mode tekan-tahan untuk BO Hold, Build-Up, dan Drop Hit).",
    related: ["lv_looks", "lv_optics", "m_flash"]
  },
  {
    id: "lv_looks", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Look Instan Custom (MC · Foto · Slow · Mid · Hype) & 💾 Rekam",
    aliases: "tab live look instan custom rekam slot simpan default mc sambutan foto cerah slow galau asik mid hype drop toggle non destruktif",
    front: "5 tombol suasana panggung siap pencet. [[a:Klik 1 = ON]], [[a:Klik 2 = OFF]] (otomatis balik ke Cue/Fader), dan kini isinya bisa [[a:direkam ulang (💾 Rekam)]] sesuai selera.",
    when: "Saat MC tiba-tiba naik panggung, sesi foto, atau kamu ingin mengganti resep Look bawaan dengan posisi panggung hari ini.",
    effect: "Tekan [[a:💾 Rekam]] lalu ketuk salah satu slot Look untuk menimpa isinya dari kondisi panggung sekarang (ditandai label [[c:★ Custom]]). Tekan [[r:↺ Default]] jika ingin balik ke bawaan pabrik. Kehalusan pindah mengikuti [[a:Busk Fade]].",
    safety: "Look Instan [[g:tidak merusak fader/Cue asli]]. Tombol Rekam & Default otomatis tersembunyi saat [[r:Live Lock]] aktif dan perubahan bisa di-[[g:Undo 1 klik]].",
    related: ["lv_safepark", "lv_busk_bar", "sol_layers"]
  },
  {
    id: "lv_safepark", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🅿 Safe Park (Khusus Beam)",
    aliases: "tab live safe park parkir aman dim 0 netral istirahat beam",
    front: "Memadamkan seluruh [[c:Beam]] ([[c:Dimmer 0]]) dan memulangkan kepalanya ke posisi tengah netral tanpa mengubah Par LED dan Strobo.",
    when: "Saat jeda doa, makan, atau ingin mengistirahatkan sorotan Beam sambil membiarkan Par LED tetap menerangi panggung.",
    effect: "Hanya memengaruhi unit bertipe [[c:Beam]]; Par LED dan Strobo tetap menyala normal. Klik sekali lagi untuk mematikan Safe Park dan kembali seperti semula.",
    safety: "Lebih nyaman daripada Blackout jika kamu hanya ingin mematikan Moving Head tanpa membuat panggung gelap total.",
    related: ["lv_looks", "lv_submaster", "m_blackout_master"]
  },
  {
    id: "lv_submaster", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎚 Submaster Grup / Group Master (Beam · Par · Strobe %)",
    aliases: "tab live submaster grup group master dimmer terpisah beam par strobe persen reset 100",
    front: "3 fader konsol horizontal di bawah Look Instan untuk mengecilkan atau mematikan terang [[a:Beam]], [[c:Par LED]], atau [[a:Strobe]] secara terpisah.",
    when: "Saat Cue, Look, FX, atau AI sedang jalan, tapi kamu ingin meredupkan Par LED saja (atau mematikan Strobe saja) tanpa mengganggu Beam.",
    effect: "Bekerja [[g:non-destruktif di atas semua layer]] tanpa mengubah isi Cue atau fader dasar. Tekan [[a:↺ Reset 100%]] untuk mengembalikan ketiganya ke terang penuh.",
    safety: "Jika ada grup yang masih di bawah 100%, muncul lencana HUD [[c:SUB DIM]] dan baris lepas cepat di [[a:Tab Indikator → Radar Prioritas Layer]] agar tidak lupa dinaikkan lagi.",
    related: ["ind_layers", "lv_safepark", "m_blackout_master"]
  },
  {
    id: "lv_contrast", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Deck Warna Live: Grid 1-Klik & Pasangan Warna Kontras",
    aliases: "tab live deck warna grid 1 klik pasangan warna kontras par biru merah ungu hijau putih gold kuning cyan pink non destruktif",
    front: "Ubah warna panggung dalam 1 sentuhan lewat [[a:Grid Warna 1-Klik]] (10 warna pokok) atau [[a:Pasangan Kontras]] agar sorotan Beam tetap tajam menembus warna Par LED.",
    when: "Saat ingin mengganti warna di tengah lagu tanpa merusak resep Cue atau warna di Tab Fader.",
    effect: "Pilih targetnya dulu ([[c:Beam / Semua / Par / Strobe / ★ Grup]]), lalu ketuk warna di Grid atau Kontras. Klik tombol yang sama lagi (atau [[r:✕]]) untuk kembali ke warna asli.",
    safety: "Semua warna diterjemahkan otomatis ke Color Wheel tiap merek Beam (Redsun & Lunar) dan RGBW pada Par/Strobo, serta bisa di-Pin ke Tab Custom.",
    related: ["lv_split", "lv_busk_bar", "sol_mix"]
  },
  {
    id: "lv_split", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "Split 2-Warna Lintas Merek & Grup",
    aliases: "tab live split warna 2 warna 4 beam luar dalam kiri kanan ganjil genap semua target grup par strobe",
    front: "Membagi 2 warna ([[c:Warna A + Warna B]]) secara simetris dalam pola [[a:Luar–Dalam]], [[a:Kiri–Kanan]], [[a:Ganjil–Genap]], atau [[a:Semua Warna A]].",
    when: "Saat ingin variasi kombinasi 2 warna yang rapi di panggung secara instan tanpa mengubah posisi gerak lampu.",
    effect: "Buka sub-tab [[a:Split 2-Warna]] di Deck Warna, pilih target grup/tipe, pilih Warna A & B, lalu ketuk polanya. Klik ulang untuk melepas ke warna asli.",
    safety: "Bekerja lintas merek (Redsun + Lunar tetap seragam warnanya) dan transisi halusnya mengikuti [[a:Busk Fade]].",
    related: ["lv_contrast", "fd_groups", "sol_mix"]
  },
  {
    id: "lv_optics", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "💎 Deck Optik Live Non-Destruktif (Gobo · Prisma · Frost · Strobe)",
    aliases: "tab live deck optik non destruktif gobo open dot ring star bar flower prisma 3s 5s 8s spin frost wash strobe rate kill",
    front: "Pemilih langsung 1 ketuk untuk menimpa [[a:Gobo]], [[a:Prisma + Spin]], [[a:Frost/Zoom]], dan [[c:Live Strobe Rate]] di atas Cue/FX yang sedang berjalan.",
    when: "Saat lagu sedang jalan dan kamu ingin langsung menyalakan Prisma 8 sisi + Spin, Gobo Star, atau efek kedip cepat tanpa merusak fader dasar.",
    effect: "Ketuk Gobo/Prisma/Frost yang diinginkan (klik ulang untuk melepas), geser fader konsol [[c:Live Strobe Rate]], atau tekan [[r:■ Kill]] untuk mematikan strobe seketika. Tekan [[r:✕ Lepas Optik]] untuk mengembalikan semua optik ke Cue/Fader.",
    safety: "Status aktif muncul di lencana HUD [[c:OPTIK]] dan bisa dilepas 1 klik dari [[a:Radar Prioritas Layer]]. Semua tombol Gobo/Prisma/Frost/Kill bisa di-Pin ke Tab Custom.",
    related: ["lv_busk_bar", "ind_layers", "lv_pads"]
  },
  {
    id: "lv_pads", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🌀 Deck Gerak Cepat (Posisi · Pola FX · Chase · Mirror)",
    aliases: "tab live deck gerak pad cepat posisi tengah kipas silang penonton langit pola ballyhoo flyout dropslam cancan crowd stop fx chase mirror",
    front: "Pintasan 1 sentuhan untuk memilih 5 posisi pokok, 5 pola konser populer, [[r:■ Stop FX]], sakelar [[a:▶ Chase Cepat]], dan [[a:⇄ Mirror FX]].",
    when: "Saat bermain manual langsung (*busking*) dan ingin mengubah arah bidik atau pola ayunan tanpa harus pindah ke Tab FX.",
    effect: "Tersedia di sub-tab [[a:🌀 Gerak]] pada Deck Busking. Titik hijau di tab menandakan ada pola FX atau Chase yang sedang berjalan.",
    safety: "Kecepatan perpindahan 5 Pad Posisi mengikuti setelan [[a:Snap 0s / Smooth]] di Bar Master.",
    related: ["fx_patterns", "fx_chase", "m_trans_cam_aim"]
  },
  {
    id: "lv_autobusk", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎲 Auto-Busk Pro (Filter Elemen & ⏭ Ganti Sekarang)",
    aliases: "tab live auto busk pro otomatis variasi mood pelan santai asik mid hype party ketukan bpm filter elemen ganti sekarang next",
    front: "Mengganti variasi panggung otomatis setiap [[c:8 / 16 / 32 ketukan BPM]], dilengkapi [[a:4 centang filter elemen]] dan tombol [[c:⏭ Ganti Sekarang]].",
    when: "Saat tidak memakai mikrofon/AI, tapi ingin lampu terus berganti variasi—atau ingin Auto-Busk mengatur gerak saja sementara warna kamu pegang manual.",
    effect: "Pilih Mood & ketukan, lalu centang elemen apa saja yang boleh diubah ([[c:Pola · Warna · Gobo/Prisma · Chase]]). Tekan [[c:⏭ Ganti Sekarang]] kapan saja untuk langsung lompat ke variasi berikutnya.",
    safety: "Jika [[a:AI Auto-Director]] dinyalakan, Auto-Busk otomatis dimatikan agar kedua mesin otomatis tidak saling bentrok.",
    related: ["ai_director", "m_bpm_speed", "lv_micbeat"]
  },
  {
    id: "lv_micbeat", cat: "live", tab: "live", badge: "TAB LIVE",
    title: "🎙 Live Mic Beat Pro (Bass Reactive)",
    aliases: "tab live mic beat bass reactive isolasi bass anti mc auto gain pembagi beat divider silent hold auto bpm dimmer pump",
    front: "Memicu langkah Chase, maju Cue, snap gerak, ganti warna, atau [[a:Dimmer Pump]] tepat setiap kali mikrofon menangkap hentakan kick bass.",
    when: "Saat ingin lampu benar-benar menyala/berpindah mengikuti pukulan drum bass panggung secara presisi.",
    effect: "Tersedia di kartu flip bersama Auto-Busk (titik hijau menyala saat aktif). [[a:Isolasi Bass (40–150Hz)]] menolak suara bicara MC; [[a:Auto-Gain]] menyesuaikan volume sound besar/kecil; [[a:Pembagi Beat]] menjaga motor tetap rapi.",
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
