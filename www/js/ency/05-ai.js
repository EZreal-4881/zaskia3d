"use strict";
/* Zaskia3D — ency/05-ai.js: Grup Tab AI Auto-Director, Cue Generator & AI Ensiklopedia (10 kartu) */
registerEncyGroup([
  {
    id: "ai_director", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "AI Auto-Director (Pengarah Lampu Otomatis)",
    aliases: "tab ai auto director otomatis musik offline dsp flywheel beat",
    front: "Menjalankan gerakan, warna, gobo, prisma, Par LED, dan Strobo secara otomatis mengikuti musik secara [[g:100% offline]] di dalam HP.",
    when: "Saat operator perlu istirahat sebentar, acara santai panjang, atau ingin lampu otomatis mengikuti alur musik live.",
    effect: "Menganalisa Bass, Vokal, High, dan perubahan energi (Flux) secara real-time, lalu memilih pola & warna bertahap per 4–16 bar dengan transisi motor halus agar sabuk Beam awet.",
    safety: "Prioritas AI berada [[g:di bawah Look Instan, Cue, dan Flash]]—kapan pun kamu pencet MC, Cue, atau Flash, kendali langsung diambil alih olehmu tanpa harus mematikan AI dulu.",
    related: ["ai_phases", "ai_dna", "ai_copilot_flash"]
  },
  {
    id: "ai_phases", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "6 Fase Musik AI (Intro · Build · Drop · Break · MC · Standby)",
    aliases: "tab ai fase intro verse build up drop reff break freeze mc standby otomatis",
    front: "AI mengenali 6 kondisi panggung berbeda secara otomatis sehingga lampu tidak asal heboh saat lagu pelan atau saat MC berbicara.",
    when: "Terlihat langsung di lencana warna-warni di kanan judul AI Auto-Director dan pojok kiri layar 3D.",
    effect: "[[c:INTRO]]: gerak tenang & warna lembut. [[c:BUILD]]: lampu naik perlahan & chase membangun tegang. [[c:DROP]]: sapuan lebar + prisma bertahap + aksen Strobo/Ring LED. [[c:BREAK]]: freeze dramatis maks 4 dtk. [[c:MC]]: parkir rapi hangat. [[c:STANDBY]]: breathing halus saat hening ≥5 dtk.",
    safety: "Dilengkapi [[g:Wake Gate]] agar suara batuk, tepuk tangan, atau obrolan singkat tidak membangunkan lampu secara mendadak saat Standby.",
    related: ["ai_director", "ai_feedback_rl", "ai_audio_cal"]
  },
  {
    id: "ai_feedback_rl", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Tombol 👍 Cocok (+2), 👎 Ganti (-2), Bypass MC & Memori AI",
    aliases: "tab ai like dislike cocok ganti bypass mc memori belajar rl reinforcement learning reset memori",
    front: "Melatih selera AI secara langsung saat manggung dan menyediakan tombol [[a:🎤 Bypass MC]] untuk menonaktifkan deteksi bicara sementara.",
    when: "Tekan [[a:👍 Cocok]] jika kombinasi pola & warna terasa pas; tekan [[a:👎 Ganti]] jika kurang cocok agar langsung ganti tanpa menunggu bar habis.",
    effect: "Skor pilihan disimpan permanen ke [[c:Memori AI]] terpisah untuk tempo Slow & Fast. [[a:🎤 Bypass MC]] berguna saat lagu akustik/suling/vokal solo yang bass-nya tipis agar tidak salah masuk Mode MC.",
    safety: "Tombol [[r:Reset Memori AI]] ikut terkunci saat Live Lock aktif supaya hasil belajarmu tidak terhapus tak sengaja.",
    related: ["ai_director", "ai_phases", "ai_dna"]
  },
  {
    id: "ai_dna", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "4 Profil DNA Acara (Formal · Akustik · Koplo · Party/DJ)",
    aliases: "tab ai profil dna acara formal resepsi nikah akustik koplo dangdut party dj",
    front: "Mengatur batas kecepatan, lebar ayunan, pilihan palet warna, dan karakter pola AI agar sesuai dengan jenis acara.",
    when: "Pilih 1 kali sebelum acara dimulai, atau ganti di tengah acara (misal dari Formal saat akad ke Koplo saat hiburan).",
    effect: "[[a:Formal]]: pelan, rapi, tanpa strobe, warna warm/putih/biru. [[a:Akustik]]: sedang & tahan jeda vokal lebih lama. [[a:Koplo]]: lincah & kontras cerah. [[a:Party/DJ]]: cepat, agresif, dan mengizinkan aksen strobe di puncak Drop.",
    safety: "Meski memakai profil Koplo/Party, jika musik tiba-tiba pelan (<100 BPM & energi rendah), AI otomatis menahan diri ke mode [[g:Slow Ballad]] agar tidak merusak suasana.",
    related: ["ai_director", "ai_copilot_flash", "ai_hybrid"]
  },
  {
    id: "ai_copilot_flash", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Izin Co-Pilot (4 Sakelar), Peka & Auto-Flash Drop",
    aliases: "tab ai izin co pilot gerak pola warna dimmer chase gobo prisma auto flash drop peka sensitivitas",
    front: "Memungkinkan kamu membagi tugas dengan AI—misalnya AI menggerakkan [[c:Gerak/Pola]] saja sementara kamu mengatur [[c:Warna]] secara manual.",
    when: "Saat kamu ingin tetap memegang kontrol penuh atas warna atau dimmer tetapi malas menggerakkan pola secara manual.",
    effect: "Hilangkan centang pada salah satu dari 4 izin (Gerak, Warna, Dimmer/Chase, Gobo/Prisma) agar bagian itu langsung kembali tunduk ke fader manualmu. Slider [[a:Peka]] mengatur kepekaan deteksi hentakan bass.",
    safety: "[[a:Auto-Flash di Drop]] default-nya [[g:OFF]] demi menjaga keawetan shutter; nyalakan hanya jika menginginkan hentakan putih singkat di ketukan 1 Drop.",
    related: ["ai_director", "dmx_profile_editor", "m_flash"]
  },
  {
    id: "ai_audio_cal", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Sumber Audio AI & Kalibrasi Ruangan 3 Detik",
    aliases: "tab ai sumber input audio mic hp usb otg pemutar lagu internal mp3 kalibrasi 3 detik noise floor",
    front: "Memilih dari mana AI mendengarkan musik ([[a:Mic HP]], [[a:Soundcard USB OTG]], atau [[a:Pemutar Lagu Aplikasi]]) serta mengukur bising ruangan.",
    when: "Gunakan [[a:Pemutar Lagu Aplikasi]] saat latihan di rumah tanpa mengganggu sekitar; gunakan [[a:🎚 Kalibrasi 3 dtk]] saat di lokasi acara yang ramai.",
    effect: "Saat [[a:Kalibrasi 3 dtk]] ditekan, AI merekam tingkat bising latar selama 3 detik untuk menetapkan batas [[c:Noise Floor]] sehingga dengungan genset atau obrolan penonton tidak dianggap musik.",
    safety: "Kunci Anti-Bentrok otomatis mematikan Live Mic Beat atau Tes Mic saat AI dinyalakan agar mikrofon Android tidak berebut.",
    related: ["ind_mic", "lv_micbeat", "m_undo_audio_plot"]
  },
  {
    id: "ai_hybrid", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "AI Hybrid Online (Opsional & Fallback Offline)",
    aliases: "tab ai hybrid online gemini api cek suasana ganti lagu periodik irit kuota fallback offline",
    front: "Fitur tambahan opsional yang mengirim cuplikan audio singkat [[c:4.5 detik]] ke Gemini untuk mengenali nuansa lagu (hangat, santai, ceria, hype, atau MC).",
    when: "Saat HP punya koneksi internet stabil dan kamu ingin saran suasana warna/genre lebih cerdas saat ganti lagu.",
    effect: "Memakai API Key di kartu AI Cue Generator. Pilih [[a:Ganti Lagu Saja (Irit)]] atau [[a:Ganti Lagu + 60 dtk]], atau ketuk [[a:🔍 Cek Suasana]] manual kapan saja.",
    safety: "[[g:100% aman jika sinyal hilang]]: bila offline atau timeout >7.5 detik, mesin AI Offline tetap berjalan mulus tanpa kedip atau error.",
    related: ["ai_cuegen", "ai_director", "ai_dna"]
  },
  {
    id: "ai_cuegen", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "✨ AI Pembuat Tombol Cue (Teks → Tombol Cue)",
    aliases: "tab ai pembuat tombol cue generator teks kalimat bahasa indonesia offline gemini api termux llm",
    front: "Cukup ketik permintaan dalam bahasa Indonesia (misal: \"Buat 4 cue koplo\" atau \"Sapu kanan kiri biru cyan\"), otomatis jadi Tombol Cue siap pakai di Tab Cue.",
    when: "Saat ingin membuat banyak tombol Cue dalam hitungan detik tanpa merekam posisi fader satu per satu.",
    effect: "Tersedia 3 mesin: [[a:⚡ Offline Instan]] (tanpa internet, langsung jadi), [[a:🌐 Online Gemini API]] (ketikan bebas), dan [[a:📱 Lokal Termux LLM]] (127.0.0.1:8080). Otomatis cocokkan Color Wheel lintas merek.",
    safety: "Semua hasil buatan AI bisa dibatalkan dalam 1 klik dengan tombol [[a:↶ Undo]] di header. Pengaturan API Key ikut terkunci saat Live Lock aktif.",
    related: ["cue_builder_steps", "cue_banks_mode", "ai_hybrid"]
  },
  {
    id: "ai_ency_helper", cat: "ai", tab: null, badge: "ENSIKLOPEDIA AI",
    title: "🤖 Tanya AI Ensiklopedia, Audit Setup & Foto Manual DMX",
    aliases: "tanya ai ensiklopedia asisten diagnosa real time audit setup foto manual dmx kertas channel latihan kru baru offline fallback",
    front: "Asisten pintar di dalam Ensiklopedia yang memahami seluruh fitur Zaskia3D, membaca kondisi aktif panggungmu, menyediakan [[a:🩺 Audit Setup 1-Klik]], dan bisa membaca [[a:📷 Foto Manual DMX]].",
    when: "Saat masih bingung fungsi fitur tertentu, mencari biang masalah di lapangan, melatih kru baru ([[a:🎯 Latihan 3 Soal]]), atau saat kedatangan lampu baru berkertas manual.",
    effect: "Ketuk [[a:🤖 Tanya AI]] di kanan atas Ensiklopedia (atau di sisi belakang kartu mana saja). AI membaca 5 kartu teratas + status aktif aplikasi (layer, rig, DMX, ESP32), lalu memberi jawaban [[a:Ringkas/Detail]] lengkap dengan tombol pintas langsung ke tab atau kartu terkait.",
    safety: "[[g:100% anti-macet saat offline]]: jika HP tersambung Wi-Fi ESP32 tanpa internet atau timeout, mesin diagnosa lokal langsung menjawab otomatis. Fitur [[a:📷 Foto Manual DMX]] mengecilkan foto otomatis agar hemat RAM dan selalu menampilkan pratinjau sebelum disimpan.",
    related: ["sol_layers", "tst_live_mapper", "ind_esp32_pro"]
  },
  {
    id: "ai_universal_hub", cat: "ai", tab: "ai", badge: "TAB AI · HUB",
    title: "🔀 Universal AI Hub (OpenRouter · Gemini · Scan Model & Timeout)",
    aliases: "tab ai universal hub openrouter gemini native termux scan model manual filter gratis free vision audio timeout 15 30 45 60 tes model kecepatan",
    front: "Satu pintu pengaturan untuk memilih mesin AI ([[a:Gemini Native]], [[a:OpenRouter.ai]], [[a:Termux]], atau [[a:Offline]]), [[a:Scan & Pilih Model Manual]], dan atur [[c:Timeout 15–60 dtk]].",
    when: "Saat ingin memakai banyak model AI dari OpenRouter.ai, mengganti model yang kena limit kuota, atau menaikkan batas timeout agar AI Hybrid & Foto Manual DMX tidak terputus.",
    effect: "API Key Gemini & OpenRouter disimpan terpisah lokal di HP. Tekan [[a:↻ Scan Model]] untuk memuat daftar model asli, saring cepat dengan kotak cari atau chip [[c:Gratis (:free)]], [[c:👁 Vision]], [[c:🎙 Audio]], pilih manual di dropdown, lalu tekan [[a:⚡ Tes Model]] untuk cek latensi asli.",
    safety: "Semua fitur AI (AI Cue, Tanya AI Ensiklopedia, Foto Manual DMX, dan AI Hybrid Online) otomatis mengikuti provider, model manual, dan batas timeout yang sama. API Key ikut terkunci saat [[r:Live Lock]] aktif.",
    related: ["ind_ai_diag", "ai_ency_helper", "ai_cuegen"]
  }
]);
