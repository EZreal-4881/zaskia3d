"use strict";
/* Zaskia3D — ency/05-ai.js: Grup Tab AI Auto-Director Pro, Tuning Parameter, Universal Hub & AI Ensiklopedia (15 kartu) */
registerEncyGroup([
  {
    id: "ai_director", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "AI Auto-Director (Pengarah Lampu Otomatis)",
    aliases: "tab ai auto director otomatis musik offline dsp flywheel beat tombol aktifkan stop ai",
    front: "Menjalankan gerakan, warna, gobo, prisma, Par LED, dan Strobo secara otomatis mengikuti musik secara [[g:100% offline]] di dalam HP (analisis DSP penuh [[c:60 FPS]]).",
    when: "Saat operator perlu istirahat sebentar, acara santai panjang, atau ingin lampu otomatis mengikuti alur musik live sambil tetap bisa diambil alih kapan saja.",
    effect: "Tekan [[a:▶ Aktifkan AI]] untuk memulai (dengan [[g:Smooth Start]] sehingga kepala Beam meluncur halus dari posisi fader terakhir tanpa sentakan). Menganalisa Bass, Vokal, High, dan Flux secara real-time, lalu memilih pola & warna bertahap per 4–16 bar.",
    safety: "Prioritas AI berada [[g:di bawah Look Instan, Cue, dan Flash]]—kapan pun kamu pencet MC, Cue, atau Flash, kendali langsung diambil alih olehmu tanpa harus mematikan AI dulu.",
    related: ["ai_manual_phase", "ai_phases", "ai_smart_mechanics"]
  },
  {
    id: "ai_phases", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "6 Fase Musik AI (Intro · Build · Drop · Break · MC · Standby)",
    aliases: "tab ai fase intro verse build up drop reff break freeze mc standby otomatis",
    front: "AI mengenali 6 kondisi panggung berbeda secara otomatis sehingga lampu tidak asal heboh saat lagu pelan atau saat MC berbicara.",
    when: "Terlihat langsung di lencana warna-warni di kanan judul AI Auto-Director, pojok kiri layar 3D, dan Tab Indikator.",
    effect: "[[c:INTRO]]: gerak tenang, arah sorot agak tinggi, & warna lembut. [[c:BUILD]]: lampu naik perlahan & chase membangun tegang. [[c:DROP]]: sapuan lebar ke penonton + prisma bertahap + aksen Strobo/Ring LED. [[c:BREAK]]: freeze dramatis. [[c:MC]]: parkir rapi hangat Dim 50%. [[c:STANDBY]]: breathing halus saat hening.",
    safety: "Bila deteksi otomatis terasa tidak cocok di satu lagu, kamu bisa langsung [[a:mengunci fase secara manual]] lewat 7 tombol fase di bawah bar spektrum.",
    related: ["ai_manual_phase", "ai_tuning_detect", "ai_feedback_rl"]
  },
  {
    id: "ai_manual_phase", cat: "ai", tab: "ai", badge: "TAB AI · KONTROL",
    title: "🔒 Kunci Fase Manual & 3 Pengaman Co-Pilot Baru",
    aliases: "tab ai kunci fase manual lock auto intro build reff drop break freeze mc standby pin custom auto freeze auto standby auto bpm",
    front: "7 tombol kontrol penuh ([[a:🤖 AUTO]], [[a:Intro]], [[a:Build]], [[a:🔥 Reff]], [[a:❄ Break]], [[a:🎤 MC]], [[a:Standby]]) untuk mengunci fase AI terus-menerus agar [[g:tidak lompat sendiri]], plus 3 sakelar pengaman baru.",
    when: "Saat lagu padat/mic jauh membuat AI salah baca fase atau nyangkut di 1 fase, atau saat kamu ingin menahan suasana Reff/Intro/Break selama yang kamu mau.",
    effect: "[[a:Klik 1×]] tombol fase langsung mengunci fase itu terus-menerus (muncul ikon [[c:🔒]] di badge fase & HUD 3D) — AI tetap otomatis memutar variasi pola, warna, prisma, dan bar di dalam fase tersebut tanpa lompat sendiri. [[a:Klik ulang]] tombol yang sama atau klik [[a:🤖 AUTO]] untuk melepas kunci. Ketujuh tombol ini [[g:bisa di-Pin ke Tab Custom]].",
    safety: "3 pengaman di Izin Co-Pilot: [[a:Auto-Freeze (Break)]] default [[g:OFF]] supaya AI tidak berhenti mendadak seenaknya (tombol manual ❄ Break tetap jalan); [[a:Auto-Standby]] bila OFF mencegah AI meredup sendiri saat lagu pelan; [[a:Auto-BPM AI]] bila OFF membuat AI patuh penuh pada [[c:Tap BPM]] manualmu.",
    related: ["ai_phases", "ai_copilot_flash", "ai_tuning_detect"]
  },
  {
    id: "ai_feedback_rl", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Tombol 👍 Cocok (+2), 👎 Ganti (-2), Bypass MC & Memori AI",
    aliases: "tab ai like dislike cocok ganti bypass mc memori belajar rl reinforcement learning reset memori",
    front: "Melatih selera AI secara langsung saat manggung dan menyediakan tombol [[a:🎤 Bypass MC]] untuk menonaktifkan deteksi bicara sementara.",
    when: "Tekan [[a:👍 Cocok]] jika kombinasi pola & warna terasa pas; tekan [[a:👎 Ganti]] jika kurang cocok agar langsung ganti tanpa menunggu bar habis.",
    effect: "Skor pilihan disimpan permanen ke [[c:Memori AI]] terpisah untuk tempo Slow (<115 BPM) & Fast (≥115 BPM). Jika satu gaya bertahan >10 detik tanpa ditolak, AI memberi bonus skor otomatis (+0.35). [[a:🎤 Bypass MC]] menahan deteksi suara vokal/suling agar tidak salah masuk Mode MC.",
    safety: "Tombol [[r:Reset Memori AI]] ikut terkunci saat Live Lock aktif supaya hasil belajarmu tidak terhapus tak sengaja.",
    related: ["ai_director", "ai_manual_phase", "ai_dna"]
  },
  {
    id: "ai_dna", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "4 Profil DNA Acara (Formal · Akustik · Koplo · Party/DJ)",
    aliases: "tab ai profil dna acara formal resepsi nikah akustik beda formal akustik koplo dangdut party dj",
    front: "Mengatur karakter kecepatan, lebar ayunan, sensitivitas deteksi MC, pilihan pola, dan palet warna AI agar selaras dengan jenis acara.",
    when: "Pilih 1 kali sebelum acara dimulai, atau ganti di tengah acara (misal dari Formal saat akad ke Koplo saat hiburan).",
    effect: "[[a:🕊 Formal]]: sangat tenang ([[c:0.55×]] cepat, [[c:0.65×]] lebar), warna resmi (Warm/Putih/Biru), respons [[c:MC cepat (3.2 dtk)]], tanpa prisma di Intro & tanpa strobe. [[a:🎸 Akustik]]: lebih mengalir ([[c:0.80×]] cepat & lebar), [[g:tahan vokal solo (4.8 dtk · rasio 1.25×)]] biar nyanyian pelan tidak dikira MC, warna lebih hangat/bervariasi. [[a:🥁 Koplo]]: lincah ([[c:1.15×]]), kontras cerah. [[a:⚡ Party/DJ]]: agresif ([[c:1.45×]]) + aksen strobe di puncak Drop.",
    safety: "Kecepatan dan lebar bawaan tiap profil masih bisa diperhalus atau dipercepat lagi lewat slider [[a:Skala Kecepatan & Lebar]] di Panel Tuning tanpa harus mengganti profil DNA.",
    related: ["ai_tuning_motion", "ai_director", "ai_hybrid"]
  },
  {
    id: "ai_copilot_flash", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Izin Co-Pilot (7 Sakelar), Peka & Auto-Flash Drop",
    aliases: "tab ai izin co pilot 7 sakelar gerak pola warna dimmer chase gobo prisma auto freeze auto standby auto bpm auto flash drop peka sensitivitas",
    front: "Membagi tugas secara presisi antara AI dan operator—mulai dari 4 bagian lampu ([[c:Gerak, Warna, Dimmer, Gobo]]) hingga 3 perilaku otomatis ([[c:Freeze, Standby, BPM]]).",
    when: "Saat kamu ingin memegang kendali manual pada warna/BPM/freeze sementara AI tetap mengurus gerak dan transisi bar.",
    effect: "Hilangkan centang [[a:Gerak/Pola]], [[a:Warna]], [[a:Dimmer/Chase]], atau [[a:Gobo/Prisma]] agar bagian tersebut langsung tunduk ke fader manualmu. 3 pengaman tambahan: [[a:Auto-Freeze]] (default OFF), [[a:Auto-Standby]] (default ON), dan [[a:Auto-BPM AI]] (default ON). Slider [[a:Peka]] mengatur kepekaan deteksi hentakan bass untuk ritme beat.",
    safety: "[[a:Auto-Flash di Drop]] default-nya [[g:OFF]] demi menjaga keawetan shutter mekanis; nyalakan hanya jika ingin hentakan putih singkat 180ms di ketukan 1 Drop.",
    related: ["ai_manual_phase", "ai_tuning_detect", "m_flash"]
  },
  {
    id: "ai_tuning_detect", cat: "ai", tab: "ai", badge: "TAB AI · TUNING",
    title: "⚙ Parameter Deteksi Fase & Readout DSP Mentah",
    aliases: "tab ai tuning parameter deteksi fase ambang bass drop lonjakan drop ratio calm release turun drop phase lock kunci fase pattern lock kunci pola jeda standby mc hold readout dsp longe onset",
    front: "7 slider pengaturan manual untuk menyetel seberapa mudah AI masuk [[c:Reff/Drop]], turun ke [[c:Intro]], menahan fase, hingga berpindah ke [[c:MC / Standby]].",
    when: "Buka lipatan [[a:⚙ Tuning Parameter AI]] saat cek sound bila fase otomatis terasa terlalu sensitif atau malah nyangkut di 1 fase.",
    effect: "Cocokkan langsung dengan baris [[c:Readout DSP (Bass · Ratio · LongE · Noise · Onset)]]: [[a:Ambang Bass Drop (15–65%)]] & [[a:Lonjakan Drop (1.10–1.80×)]] adalah syarat minimum masuk Drop (turunkan jika susah masuk Drop). [[a:Calm Release (0.60–1.05×)]] adalah batas turun Drop→Intro (naikkan ke ~0.92 jika Drop susah turun). [[a:Phase Lock (2–12 dtk)]] & [[a:Pattern Lock (4–16 dtk)]] mengatur lama tahan fase & pola. [[a:Jeda Standby (3–12 dtk)]] & [[a:MC Hold (1.5–6.0 dtk)]] mengatur durasi hening/bicara sebelum pindah.",
    safety: "Semua angka tuning otomatis tersimpan lokal di HP. Jika angka sudah telanjur acak, cukup klik salah satu [[a:3 Preset Lokasi]] atau tombol [[a:↺ Reset Parameter]].",
    related: ["ai_tuning_motion", "ai_manual_phase", "ai_audio_cal"]
  },
  {
    id: "ai_tuning_motion", cat: "ai", tab: "ai", badge: "TAB AI · TUNING",
    title: "⚙ Parameter Gerak, Gain Full-Spectrum, Crossfade, Fatigue & 3 Preset",
    aliases: "tab ai tuning parameter gerak skala kecepatan lebar ayunan gain input audio digital full spectrum crossfade halus transisi motor slow ballad override fatigue auto istirahat preset indoor lapangan mp3 reset parameter",
    front: "Kontrol manual untuk kekuatan sinyal audio ([[c:Gain 0.3×–3.0×]]), kecepatan & lebar gerak, [[c:Crossfade Motor]], [[c:Slow Ballad]], [[c:Fatigue]], serta [[a:3 Preset Lokasi]].",
    when: "Saat sinyal mic terlalu pelan/pecah, gerakan motor terasa terlalu kasar/pelan, atau pindah lokasi antara panggung Indoor, Lapangan, dan latihan MP3.",
    effect: "[[a:Gain Input (0.3×–3.0×)]] mengangkat/meredam seluruh frekuensi (Bass, Vokal, High) di Mic HP, USB OTG, AI, Mic Beat, Tes Mic, & sadap MP3 (speaker tidak ikut berubah). [[a:Skala Kecepatan (0.5–1.8×)]] & [[a:Lebar Ayunan (0.5–1.5×)]] mengatur energi gerak. [[a:Crossfade Motor (0–1200 ms)]] mengatur kehalusan perpindahan pose (0ms = hentak instan, 500–900ms = lembut awet sabuk). [[a:Slow Ballad Override]] (ON/OFF) & [[a:Auto-Istirahat Fatigue]] (ON/OFF) bisa dimatikan agar Drop tidak turun atau mematikan prisma di bar ke-13.",
    safety: "Tersedia 3 tombol 1-klik: [[a:🏠 Indoor]], [[a:🏟 Lapangan]], dan [[a:🎵 MP3]] untuk langsung mengisi nilai awal ideal. Tombol [[r:↺ Reset Parameter]] ikut terkunci saat Live Lock aktif.",
    related: ["ai_eq16_speaker", "ai_tuning_detect", "ind_mic"]
  },
  {
    id: "ai_eq16_speaker", cat: "ai", tab: "ai", badge: "TAB AI · AUDIO PRO",
    title: "🎚 EQ Gain 16-Band Real-Time & Mode 🔊 Speaker HP",
    aliases: "tab ai indikator eq gain 16 band real time boost cut frekuensi 45 65 90 120 155 225 350 500 750 1.1k 1.6k 2.4k 3.4k 4.5k 6k 7.6k master gain speaker hp youtube spotify semua aplikasi via mic",
    front: "Membentuk fokus suara AI secara [[g:real-time]] di tiap 16 pita frekuensi ([[c:-12 dB s/d +12 dB]], bisa dilipat) plus mode [[a:🔊 Speaker HP]] agar musik dari aplikasi apa pun langsung terbaca akurat lewat mic.",
    when: "Saat ingin membuang dengungan genset [[c:45–65Hz]], menguatkan hentakan kick/kendang [[c:90–155Hz]], atau saat memutar musik dari YouTube/Spotify/TikTok langsung lewat speaker HP.",
    effect: "[[a:Master Gain (0.3×–3.0×)]] tetap mengatur level keseluruhan, dilanjutkan [[a:16-Band EQ]] yang [[g:langsung ngefek saat digeser]] (tanpa tombol konfirmasi) lengkap dengan 4 preset ([[a:Flat]], [[a:Boost Kick]], [[a:Cut 50Hz]], [[a:Speaker HP]]). Mode [[a:🔊 Speaker HP]] mematikan peredam gema Android (Anti-AEC) dan menggeser pita baca Bass AI ke [[c:125–300Hz]] (area punch asli speaker HP) sambil melonggarkan ambang MC.",
    safety: "Semua filter EQ berjalan sebelum otak AI & Equalizer sehingga volume speaker pemutar MP3 tetap murni 1×. Untuk mode [[a:🔊 Speaker HP]], pastikan layar Zaskia3D tetap aktif (pakai Split Screen / PiP / pemutar background) agar mic tidak dijeda OS Android.",
    related: ["ind_mic", "ai_audio_cal", "ai_tuning_motion"]
  },
  {
    id: "ai_smart_mechanics", cat: "ai", tab: "ai", badge: "TAB AI · MESIN",
    title: "🧠 Otak Cerdas AI Director Di Balik Layar (Flywheel · Scene Arc · Tag AI)",
    aliases: "tab ai mesin cerdas flywheel beat scene arc kontras otomatis par gelap spectral centroid flatness wake gate smooth start tag ai cue rgbw dynamic fx cache",
    front: "Kumpulan mekanisme otomatis di balik layar yang menjaga gerakan AI tetap musikal, awet di motor Beam, dan menyatu dengan Tombol Cue buatanmu.",
    when: "Untuk memahami kenapa AI bisa menjaga ketukan saat bass kosong, menghindari warna tabrakan dengan Par LED, atau memanggil Cue buatanmu sendiri.",
    effect: "[[c:Flywheel Beat]]: meneruskan hitungan bar hingga 2 ketukan bila bass sempat jeda. [[c:Scene Arc]]: mengarahkan sorotan naik bertahap (Intro tinggi → Build kipas → Drop sapuan penonton). [[c:Kontras Par Gelap]]: bila Par LED menyala biru/ungu/merah gelap, Beam otomatis memilih Putih/Kuning/Cyan. [[c:Spectral Centroid & Flatness]]: membedakan musik harmonik dari bising datar ([[c:Wake Gate]]) & condong ke warna hangat/terang sesuai karakter suara. [[c:Cue Tag AI]]: Cue buatanmu yang diberi Tag AI ikut dipanggil penuh lengkap dengan [[g:RGBW Par/Strobe & Dynamic FX]].",
    safety: "Dilengkapi [[g:Smooth Start]] (tidak menyentak saat AI baru dinyalakan) dan [[g:Cache Per-Frame]] sehingga analisis DSP tetap berjalan penuh [[c:60 FPS]] tanpa membebani jalur kirim Art-Net 35Hz.",
    related: ["ai_director", "cue_mask_timecode", "ai_tuning_motion"]
  },
  {
    id: "ai_audio_cal", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "Sumber Audio AI, Gain Full-Spectrum & Kalibrasi Fleksibel (≤30 dtk)",
    aliases: "tab ai sumber input audio mic hp usb otg pemutar lagu internal mp3 kalibrasi fleksibel 30 detik anti lonjakan noise floor",
    front: "Memilih sumber dengar AI ([[a:Mic HP/OTG]], [[a:🔊 Speaker HP (Semua Aplikasi)]], atau [[a:Pemutar Lagu MP3]]) serta [[a:Kalibrasi Fleksibel (≤30 dtk)]] anti-lonjakan.",
    when: "Pakai [[a:🔊 Speaker HP]] saat memutar musik dari YouTube/Spotify/aplikasi apa pun lewat speaker HP; pakai [[a:Pemutar Lagu MP3]] untuk sadap file lokal; tekan [[a:🎚 Kalibrasi (≤30 dtk)]] saat di lokasi ramai.",
    effect: "Begitu ditekan, kalibrasi merekam bising ruangan hingga maksimal [[c:30 detik]]—kamu bisa [[a:klik lagi kapan saja]] (misal di detik ke-5 atau ke-10) untuk langsung menyimpan! Sistem otomatis [[g:membuang 15% lonjakan puncak tertinggi]] (batuk/kursi/tes mic kaget) agar angka [[c:Noise Floor]] akurat dan bersih.",
    safety: "Jika level suara tetap terlalu kecil/besar di bar EQ, sesuaikan [[a:Gain Input (0.3×–3.0×)]] terlebih dahulu sebelum kalibrasi. Kunci Anti-Bentrok otomatis menata kepemilikan mic Android.",
    related: ["ind_mic", "ai_tuning_motion", "lv_micbeat"]
  },
  {
    id: "ai_hybrid", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "AI Hybrid Online (Mood / Gaya Profil · TTL 120 dtk · Patuh Kunci Fase)",
    aliases: "tab ai hybrid online gemini openrouter cek suasana ganti lagu periodik mood warna gaya profil ttl 120 detik genre fallback offline",
    front: "Pengarah suasana opsional yang mengirim cuplikan audio [[c:4.5 detik]] ke [[a:Gemini / OpenRouter (model 🎙 Audio)]] untuk mengenali suasana, genre, dan vokal MC.",
    when: "Saat HP terhubung internet stabil dan kamu ingin arahan mood warna (hangat/cerah/hype/santai) atau penyesuaian gaya profil otomatis saat ganti lagu.",
    effect: "Tersedia pilihan pengaruh: [[a:Mood Warna Saja]] (default aman, hanya mengarahkan nuansa warna) atau [[a:Mood + Gaya Profil]] (genre seperti koplo/dj/akustik/formal ikut menyesuaikan karakter profil DNA). Hasil analisa berlaku otomatis selama [[c:120 detik (TTL)]] dan langsung direset saat ganti lagu MP3.",
    safety: "[[g:100% patuh pada Kunci Fase Manual]] (tidak akan menyerobot pindah ke MC jika fase sedang dikunci) dan memakai batas timeout manual dari [[a:Universal AI Hub]] dengan fallback instan ke DSP offline bila sinyal hilang.",
    related: ["ai_universal_hub", "ai_manual_phase", "ind_ai_diag"]
  },
  {
    id: "ai_cuegen", cat: "ai", tab: "ai", badge: "TAB AI",
    title: "✨ AI Pembuat Tombol Cue (Teks → Tombol Cue)",
    aliases: "tab ai pembuat tombol cue generator teks kalimat bahasa indonesia offline gemini api openrouter termux llm",
    front: "Cukup ketik permintaan dalam bahasa Indonesia (misal: \"Buat 4 cue koplo\" atau \"Sapu kanan kiri biru cyan\"), otomatis jadi Tombol Cue siap pakai di Tab Cue.",
    when: "Saat ingin membuat banyak tombol Cue dalam hitungan detik tanpa merekam posisi fader satu per satu.",
    effect: "Tersedia 4 mesin: [[a:⚡ Offline Instan]] (tanpa internet), [[a:🌐 Gemini Native]], [[a:🔀 OpenRouter.ai]], dan [[a:📱 Lokal Termux LLM]]. Otomatis cocokkan Color Wheel lintas merek.",
    safety: "Semua hasil buatan AI bisa dibatalkan dalam 1 klik dengan tombol [[a:↶ Undo]] di header. Pengaturan API Key ikut terkunci saat Live Lock aktif.",
    related: ["ai_universal_hub", "cue_builder_steps", "cue_banks_mode"]
  },
  {
    id: "ai_ency_helper", cat: "ai", tab: null, badge: "ENSIKLOPEDIA AI",
    title: "🤖 Tanya AI Ensiklopedia, Audit Setup & Foto Manual DMX",
    aliases: "tanya ai ensiklopedia asisten diagnosa real time audit setup foto manual dmx kertas channel latihan kru baru proses berpikir animasi offline fallback",
    front: "Asisten pintar di dalam Ensiklopedia yang memahami seluruh fitur Zaskia3D, membaca kondisi aktif panggungmu, menyediakan [[a:🩺 Audit Setup 1-Klik]], dan bisa membaca [[a:📷 Foto Manual DMX]].",
    when: "Saat masih bingung fungsi fitur tertentu, mencari biang masalah di lapangan, melatih kru baru ([[a:🎯 Latihan 3 Soal]]), atau saat kedatangan lampu baru berkertas manual.",
    effect: "Dilengkapi animasi gerak, tahap proses + timer detik berjalan, serta kotak lipat [[a:🧠 Proses Berpikir AI]] (menampilkan reasoning asli atau konteks rig & kartu yang dibaca). Terhubung 1 pintu ke [[a:Universal AI Hub]] (Gemini / OpenRouter / Termux).",
    safety: "[[g:100% anti-macet saat offline]]: jika HP tersambung Wi-Fi ESP32 tanpa internet atau timeout, mesin diagnosa lokal langsung menjawab otomatis.",
    related: ["ai_universal_hub", "sol_layers", "tst_live_mapper"]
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
