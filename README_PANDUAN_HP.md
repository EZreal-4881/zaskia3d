# Panduan Build APK & Firmware ESP32 Langsung dari HP (Tanpa PC)

Paket ini sudah lengkap untuk mem-build **Previs Lampu 3D Pro (APK Android 100% Offline + Art-Net UDP 6454)** sekaligus meng-compile **Firmware ESP32 Art-Net Node (`.bin`)** secara gratis lewat **GitHub Actions**.

---

## Isi Paket
- `www/index.html` — Aplikasi Previs Lampu 3D Pro v3 + **Live DMX 512-byte Buffer** + **Panel Art-Net** + **Live DMX Monitor** (bisa juga langsung dibuka di browser HP untuk tes).
- `android-overlay/ArtNetPlugin.java` — Plugin native Android untuk kirim paket UDP Art-Net port `6454`, otomatis mengunci jalur ke Wi-Fi (aman walau data seluler HP masih aktif & Wi-Fi ESP32 tidak ada internet), plus fitur **WakeLock** agar layar tidak mati saat acara.
- `android-overlay/MainActivity.java` — Registrasi otomatis plugin Art-Net ke Capacitor.
- `scripts/make-offline.js` & `scripts/patch-android.js` — Skrip otomatis di cloud untuk membundel Three.js + Tailwind CSS secara offline dan memasang izin Wi-Fi/UDP di `AndroidManifest.xml`.
- `esp32_artnet_node/esp32_artnet_node.ino` — Kode firmware ESP32 Art-Net ke DMX512 (tanpa library tambahan, LED biru GPIO 2 berkedip saat terima paket).
- `.github/workflows/build.yml` — Resep otomatis GitHub Actions untuk membuat APK dan file `.bin` ESP32.

---

## Langkah 1: Upload Proyek ke GitHub dari HP

### Cara A — Lewat Termux (Paling Cepat & Rapi, Sekali Push)
1. Buat repository baru (kosong, jangan centang README) di **github.com** lewat browser HP, misalnya bernama `previs-lampu-3d-pro`.
2. Ekstrak file ZIP ini di HP, lalu buka **Termux**:
   ```bash
   pkg update && pkg install git -y
   cd /sdcard/Download/PrevisLampu3DPro_APK_Kit
   git init -b main
   git config user.name "NamaKamu"
   git config user.email "email@kamu.com"
   git add .
   git commit -m "Initial Previs Lampu 3D Pro + Art-Net"
   git remote add origin https://github.com/USERNAME_KAMU/previs-lampu-3d-pro.git
   git push -u origin main
   ```
   *(Saat diminta password, masukkan Personal Access Token dari GitHub -> Settings -> Developer Settings -> Personal Access Tokens).*

### Cara B — Lewat Browser HP (Tanpa Termux)
1. Buka **github.com** di Chrome HP, aktifkan **Situs Desktop**.
2. Buat repository baru, lalu klik **uploading an existing file**.
3. Upload seluruh isi folder `PrevisLampu3DPro_APK_Kit` dengan struktur folder yang sama persis (pastikan folder tersembunyi `.github/workflows/build.yml` ikut terbuat—di HP lebih mudah membuat `.github/workflows/build.yml` lewat tombol **Add file -> Create new file** lalu ketik path `.github/workflows/build.yml`).

---

## Langkah 2: Unduh APK & Firmware `.bin` dari GitHub Actions
1. Setelah file ter-upload, buka tab **Actions** di repository GitHub-mu.
2. Kamu akan melihat workflow **Build APK & Firmware ESP32** berjalan otomatis (atau klik **Run workflow** jika belum jalan).
3. Tunggu sekitar **3–5 menit** hingga kedua job bercentang hijau:
   - **Build Android APK (Art-Net + Offline)**
   - **Compile Firmware ESP32 (.bin)**
4. Gulir ke bawah ke bagian **Artifacts**, lalu unduh:
   - `PrevisLampu3DPro-APK` → ekstrak ZIP-nya, lalu instal `app-debug.apk` di HP-mu.
   - `ESP32-ArtNet-Firmware-BIN` → ekstrak ZIP-nya, ambil file `esp32_artnet_node.ino.merged.bin` (atau `esp32_artnet_node.ino.bin`).

---

## Langkah 3: Flash Firmware ke ESP32 dari HP (Via USB-OTG)
1. Pasang aplikasi flasher ESP32 di Play Store (misalnya **ESP32 Loader** atau **ESP32 Flasher**).
2. Colokkan **ESP32 DevKit V1** ke HP memakai **adaptor OTG + kabel USB data**.
3. Pilih file **`esp32_artnet_node.ino.merged.bin`** dan atur alamat flash (*offset*) ke **`0x0`** (kalau aplikasi flasher hanya mendukung `.ino.bin` terpisah, gunakan `bootloader.bin` di `0x1000`, `partitions.bin` di `0x8000`, dan `esp32_artnet_node.ino.bin` di `0x10000`).
4. Tekan tombol **Flash**. Jika status tertahan di *Connecting...*, tahan tombol **BOOT** di papan ESP32 selama 2 detik sampai proses upload berjalan.

---

## Langkah 4: Tes Koneksi APK ke ESP32 & Lampu DMX
1. Nyalakan ESP32 (pakai powerbank dulu untuk tes pertama yang aman).
2. Di HP, sambungkan Wi-Fi ke hotspot **`ArtNet-Stage`** (password: **`12345678`**). Jika Android bertanya *"Wi-Fi tidak ada internet, tetap tersambung?"*, pilih **Ya / Tetap tersambung**.
3. Buka APK **Previs Lampu 3D Pro**, masuk ke tab **DMX & Profil**.
4. Pastikan status di panel Art-Net bertuliskan **`APK Native Siap (Wi-Fi Terkunci)`**, IP Target **`192.168.4.1`**, Universe **`0`**, lalu tekan **▶ Kirim Art-Net**.
5. Perhatikan LED biru di papan ESP32: kalau langsung berkedip cepat dan counter `pkt/dtk` di aplikasi menunjukkan ~35 pkt/dtk, berarti data DMX sudah masuk mulus ke ESP32!
6. Colokkan kabel XLR dari MAX485 ke lampu DMX (Par LED / Beam / Strobe), geser fader di tab **Kontrol**, dan cek respons lampu fisiknya. *(Jika LED ESP32 berkedip tapi lampu diam, coba tukar kabel terminal A dan B di modul MAX485).*
