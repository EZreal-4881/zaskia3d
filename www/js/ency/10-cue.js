"use strict";
/* Zaskia3D — ency/10-cue.js: Grup Tab Cue & Auto-Show (7 kartu) */
registerEncyGroup([
  {
    id: "cue_banks_mode", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Bank Cue & Sakelar Mode Live / ✎ Edit",
    aliases: "tab cue bank cue tambah ubah hapus mode live edit tombol cue mandiri",
    front: "Mengelompokkan Tombol Cue ke dalam beberapa Bank (misal per lagu atau per sesi acara) dengan 2 tampilan: [[a:Mode Live]] (grid tombol besar) dan [[a:✎ Edit]] (pengaturan detail).",
    when: "Gunakan Mode Live saat acara agar tombol besar mudah dipencet; pindah ke Mode Edit saat ingin mengatur ulang nama, warna tag, fade, atau urutan Cue.",
    effect: "Setiap Tombol Cue di Mode Live bekerja [[a:Klik 1 = ON]], [[a:Klik 2 = OFF]] (balik mulus ke fader dasar). Di Mode Edit kamu bisa duplikat, perbarui isi, tambah step, atau ubah Fade Massal.",
    safety: "Tombol [[a:✎ Edit]], tambah/hapus Bank, dan Pembuat Cue otomatis tersembunyi saat [[r:Live Lock]] aktif.",
    related: ["cue_transport", "cue_builder_steps", "m_livelock"]
  },
  {
    id: "cue_transport", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Transport Cue (▶ GO · ⏮ BACK · ⏸ Jeda · ▶ Putar Bank · ■ Stop)",
    aliases: "tab cue transport go back jeda pause putar bank stop loop bank fade massal",
    front: "Kendali pemutaran panggung untuk memajukan langkah Cue secara manual maupun memutar seluruh isi Bank secara berurutan.",
    when: "[[a:▶ GO]] dipakai untuk Cue bertipe Manual GO (seperti teater/seremoni); [[a:▶ Putar Bank]] dipakai untuk menjalankan seluruh tombol dalam 1 Bank otomatis.",
    effect: "[[a:⏮ BACK]] mundur ke step/Cue sebelumnya; [[a:⏸ Jeda]] menahan progres sementara; [[a:■ Stop]] melepas Cue dan kembali ke Fader Dasar. Centang [[a:Loop Bank]] agar daftar Bank berputar terus.",
    safety: "Saat [[a:Look Instan]] (misal MC) dinyalakan, Cue yang sedang jalan otomatis dijeda sementara dan langsung lanjut dari posisi terakhir saat Look dimatikan.",
    related: ["cue_banks_mode", "cue_trigger_curve", "lv_looks"]
  },
  {
    id: "cue_builder_steps", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Pembuat Tombol Cue Mandiri & Rekam Multi-Step",
    aliases: "tab cue buat tombol cue baru rekam step multi step loop tombol simpan cue",
    front: "Menyimpan 1 tampilan/banyak step ke [[g:1 Tombol Cue Mandiri]] lengkap dengan [[a:Target Lampu]] (Beam/Par/Strobe/Grup — bisa hidup paralel!), mode [[a:Toggle / ⚡Flash]], [[a:Editor Per-Step (S1/S2/S3)]], [[a:Impor Cue (.json)]], dan [[a:📋 Panduan Input Mixer]].",
    when: "Saat ingin membuat tombol rangkaian sendiri—misalnya Step 1 sorot kiri biru, Step 2 sorot kanan cyan—yang langsung jalan bolak-balik saat ditekan.",
    effect: "Atur lampu di Tab Fader, tekan [[a:+ Rekam Step]], ubah posisi lampu lagi, tekan [[a:+ Rekam Step]], beri nama, centang [[a:🔁 Loop Tombol]] bila ingin berulang terus, lalu tekan [[a:💾 Simpan Jadi Tombol Cue]].",
    safety: "Jika hanya ingin 1 tampilan tetap (1 Look), cukup langsung atur lampu lalu tekan [[a:💾 Simpan Jadi Tombol Cue]] tanpa perlu menekan + Rekam Step.",
    related: ["cue_trigger_curve", "cue_mask_timecode", "ai_cuegen"]
  },
  {
    id: "cue_trigger_curve", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Trigger (Timer · Auto-Beat · Manual GO), Kurva & Snap Col/Gobo",
    aliases: "tab cue trigger timer auto beat manual go kurva fade smooth linear snap pindah col gobo 0 50 100",
    front: "Menentukan kapan langkah Cue berpindah ke step berikutnya dan seberapa halus transisi gerakan serta perubahan warna/gobonya.",
    when: "Atur saat membuat Cue atau di Mode Edit sesuai kebutuhan lagu dan seremoni.",
    effect: "[[a:⏱ Timer]]: pindah otomatis setelah Fade + Tahan (dtk). [[a:🎵 Auto-Beat]]: pindah tiap [[c:1/2/4/8 Beat]] (mengikuti BPM atau Live Mic Beat). [[a:👆 Manual GO]]: berhenti menunggu kamu tekan [[a:▶ GO]]. [[a:Pindah Col/Gobo]] mengatur di titik [[c:0%/50%/100%]] warna/gobo berpindah.",
    safety: "Kurva [[a:Smooth]] membuat start dan stop motor Beam lebih lembut dibanding Linear atau Snap (0 detik).",
    related: ["cue_mib", "cue_builder_steps", "lv_micbeat"]
  },
  {
    id: "cue_mask_timecode", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "Filter Parsial (Simpan Bagian), FX Hidup, Timecode & Tag AI",
    aliases: "tab cue filter parsial mask simpan posisi warna dimmer gobo prisma fx hidup timecode lagu tag ai",
    front: "Memilih bagian apa saja yang disimpan dalam Cue (misal [[c:Warna saja]] tanpa mengubah posisi), menyertakan FX hidup, memicu Cue di detik lagu tertentu, atau memberi [[a:Tag AI]].",
    when: "Gunakan Filter Parsial jika ingin membuat tombol Cue khusus warna/gobo saja; gunakan [[a:Timecode]] jika ingin Cue menyala otomatis di detik lagu tertentu.",
    effect: "Centang [[a:FX Hidup]] untuk menyimpan pola gerak & Chase yang sedang berjalan ke dalam Cue. Isi [[a:Tag AI]] (Intro/Build/Drop/Break/MC) agar [[a:AI Auto-Director]] ikut memakai tombol Cue buatanmu saat fase tersebut terjadi.",
    safety: "Timecode bekerja otomatis saat lagu diputar lewat pemutar lagu lokal di header (selama Auto-Show MP3 tidak sedang aktif).",
    related: ["cue_builder_steps", "ai_director", "m_undo_audio_plot"]
  },
  {
    id: "cue_mib", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "MIB (Move-In-Black · Gerak Saat Gelap)",
    aliases: "tab cue mib move in black gerak saat gelap pindah posisi diam gelap baru nyala",
    front: "Menggerakkan kepala Beam ke posisi tujuan [[g:saat lampu masih gelap]], lalu cahayanya baru menyala setelah posisi kepala lampu hampir sampai.",
    when: "Saat pindah dari kondisi gelap ke sorotan tertentu (seperti pembukaan panggung atau sorot MC) agar tidak terlihat garis cahaya menyapu lantai dulu.",
    effect: "Selama [[c:60%]] waktu fade pertama, [[c:Pan & Tilt]] bergerak dengan [[c:Dimmer 0]]; pada [[c:40%]] waktu sisanya, cahaya baru dibuka menuju terang target.",
    safety: "MIB hanya berjalan pada Beam yang kondisi awalnya gelap ([[c:Dimmer ≤ 3]]) dan durasi fade lebih dari [[c:0.08 detik]] (bukan Snap).",
    related: ["cue_trigger_curve", "cue_builder_steps"]
  },
  {
    id: "cue_autoshow", cat: "cue", tab: "cue", badge: "TAB CUE",
    title: "🎵 Auto-Show dari File Musik (Edit Tipis-Tipis)",
    aliases: "tab cue auto show file musik mp3 wav analisa generate timeline segmen edit tipis",
    front: "Menganalisa file [[c:MP3/WAV]] secara offline untuk menghitung BPM dan energi lagu, lalu otomatis menyusun daftar segmen (Intro, Verse, Build, Drop, Outro) yang bisa kamu edit sendiri.",
    when: "Saat ingin menyiapkan pertunjukan otomatis sinkron dengan lagu pembukaan, tarian, atau pengiring tetap.",
    effect: "Pilih MP3/WAV → tekan [[a:⚡ Analisa & Generate Show]] → ubah pola, warna, kecepatan, Chase, atau Strobe per detik jika perlu → tekan [[a:▶ Putar Musik + Show]]. Mendukung Beam, Par LED, dan Strobo.",
    safety: "Gunakan tombol [[a:+ Segmen]] untuk menambah titik perubahan manual di detik yang tepat (misal pas ledakan reff).",
    related: ["m_undo_audio_plot", "dmx_profile_editor"]
  }
]);
