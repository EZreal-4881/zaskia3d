/*
 * Zaskia3D v7.9.0 by Ipnu — Art-Net Wi-Fi to DMX512 Node Pro (ESP32 DevKit V1 + MAX485)
 * Fitur Lengkap v7.2.0:
 *   1. Failsafe Pro 3 Mode (Hold Last Look · Replay Loop Buffer 4.8s · Sync Safe Sweep) + Stop Resmi (0xFF)
 *   2. Tweak Sinyal Wi-Fi (WIFI_PS_NONE + HT20) + 5 Mode TX Power (Default / 19.5 / 17.0 / 15.0 / 11.0 dBm)
 *   3. Pilih Kanal Wi-Fi (Ch 1 / Ch 6 Default / Ch 11) + Simpan Permanen di Memori NVS (Preferences)
 *   4. Deteksi & Pengaman Anti-Bootloop Brownout (otomatis turun 1 tingkat TX jika tegangan drop)
 *   5. Mode Dual Wi-Fi: AP Langsung ATAU Router Panggung (STA) + Auto-Fallback 8 Detik ke AP
 *   6. Ganti SSID/Sandi, Hidden SSID & Tombol Reset Fisik BOOT (GPIO 0) Tahan 5 Detik
 *   7. Mode Timing DMX Out: Standar (~40 Hz) vs Aman Lampu Rewel (~25 Hz, Break Panjang)
 *   8. Update Firmware Wi-Fi OTA (http://<ip>/update) — Default OFF saat boot/live (0% beban!)
 *   9. Balasan Status On-Demand Z3DSTAT1 (RSSI Asli, TX Power, Kanal, Brownout, Uptime, Mode)
 *
 * Tanpa library tambahan — 100% siap compile di Arduino IDE / GitHub Actions arduino-cli (Core v2.x & v3.x).
 *
 * Wiring:
 *   ESP32 VIN (5V)  -> MAX485 VCC (+ disarankan elco 470-1000uF + keramik 100nF paralel di 5V & GND)
 *   ESP32 GND       -> MAX485 GND + XLR Pin 1 (Ground)
 *   ESP32 3V3       -> MAX485 DE + RE (digabung jadi satu)
 *   ESP32 GPIO 17   -> MAX485 DI (UART2 TX)
 *   MAX485 B        -> XLR Pin 2 (Data -)
 *   MAX485 A        -> XLR Pin 3 (Data +)
 */

#include <WiFi.h>
#include <WiFiUdp.h>
#include <Preferences.h>
#include <WebServer.h>
#include <Update.h>
#include <esp_wifi.h>
#include <esp_system.h>
#include <math.h>

const char* DEFAULT_AP_SSID = "Zaskia lighting";
const char* DEFAULT_AP_PASS = "zaskialighting";

const int ARTNET_PORT  = 6454;
const int DMX_TX_PIN   = 17;  // GPIO 17 (TX2) -> DI MAX485
const int STATUS_LED   = 2;   // LED biru bawaan ESP32
const int BOOT_BTN_PIN = 0;   // Tombol fisik BOOT di board ESP32 (Active LOW)

const int MAX_BEAMS = 16;

struct BeamTrack {
  uint16_t panCh;
  uint16_t panFineCh;
  uint16_t tiltCh;
  uint16_t tiltFineCh;
  uint16_t dimCh;
  uint16_t strobeCh;
  uint8_t  shutterOpen;
  uint8_t  shutterClosed;
  uint8_t  safePanMin;
  uint8_t  safePanMax;
  uint8_t  safeTiltMin;
  uint8_t  safeTiltMax;
  uint8_t  calFlags; // bit0=panDirNeg, bit1=tiltDirNeg, bit2=hasPerBeamCal (Z3DFSCFG v2)

  bool  hasSample;
  float lastPan;
  float lastTilt;
  float dirPan;
  float dirTilt;
  float avgSpeedPan;
  float avgSpeedTilt;

  float curMinP, curMaxP, curMinT, curMaxT;
  float prevMinP, prevMaxP, prevMinT, prevMaxT;

  bool  fsMovePan;
  bool  fsMoveTilt;
  float fsPan;
  float fsTilt;
  float fsDirPan;
  float fsDirTilt;
  float fsMinPan, fsMaxPan;
  float fsMinTilt, fsMaxTilt;
  float fsSpeedPan;
  float fsSpeedTilt;

  float blendFromPan;
  float blendFromTilt;
};

WiFiUDP udp;
Preferences prefs;
WebServer otaServer(80);

uint8_t udpBuf[580];
uint8_t dmxFrame[513]; // [0] = Start Code 0x00, [1..512] = Channel 1..512

BeamTrack beams[MAX_BEAMS];
int beamCount = 4;
uint8_t safePanMin = 15;
uint8_t safePanMax = 240;
uint8_t safeTiltMin = 20;
uint8_t safeTiltMax = 235;

bool failsafeEnabled = true;
unsigned long failsafeTimeoutMs = 2500;
bool intentionalStop = true;
bool hasReceivedLive = false;
bool failsafeActive = false;
// Failsafe Mode: 0 = Hold Last Look, 1 = Replay Loop Buffer (default), 2 = Sync Safe Sweep
uint8_t failsafeMode = 1;

// Ring Buffer Rekaman 48 frame x 512 Ch (~24 KB DRAM, ~4.8 dtk @ 10 Hz sample, interpolasi mulus 40 Hz saat replay)
const int FS_REC_CAP = 48;
const unsigned long FS_REC_INTERVAL_MS = 100UL;
uint8_t fsRecBuf[FS_REC_CAP][512];
int fsRecHead = 0;
int fsRecCount = 0;
unsigned long lastFsRecMs = 0;
float fsPlayPos = 0.0f;
float fsPlayDir = -1.0f;
float fsSyncPhase = 0.0f;
uint8_t fsHoldSnapshot[512];

bool reconnectBlending = false;
unsigned long reconnectBlendStartMs = 0;
const unsigned long RECONNECT_BLEND_MS = 360;

// Konfigurasi ESP32 Pro (Tersimpan Permanen di NVS)
// txMode: 0=Default Bawaan, 1=19.5dBm, 2=17.0dBm, 3=15.0dBm, 4=11.0dBm
uint8_t cfgTxMode = 0;
uint8_t cfgWifiChannel = 6;
uint8_t cfgDmxTiming = 0;   // 0=Standar (~40Hz), 1=Aman Lampu Rewel (~25Hz, Break Panjang)
uint8_t cfgWifiMode = 0;    // 0=AP Langsung, 1=Router (STA)
uint8_t cfgApHidden = 0;    // 0=Terlihat, 1=Hidden
String  cfgApSsid = DEFAULT_AP_SSID;
String  cfgApPass = DEFAULT_AP_PASS;
String  cfgStaSsid = "";
String  cfgStaPass = "";

// Runtime Status ESP32
int8_t  bootDefaultTxQdbm = 78; // Ditangkap otomatis dari bawaan chip saat pertama boot
bool    defaultTxCaptured = false;
uint8_t activeWifiMode = 0;     // 0=AP, 1=Router STA
bool    otaEnabled = false;
bool    otaRoutesBound = false;
bool    brownoutFlag = false;
bool    brownoutAutoStepFlag = false;
bool    fallbackApFlag = false;
bool    physResetFlag = false;
uint8_t bootResetReason = 0;

bool          pendingWifiRestart = false;
unsigned long pendingWifiRestartAt = 0;
unsigned long bootBtnDownSince = 0;
bool          bootBtnHandled = false;

unsigned long lastDmxSend = 0;
unsigned long lastPktTime = 0;
unsigned long lastLiveSampleMs = 0;
unsigned long lastBucketRotateMs = 0;
unsigned long lastFsStepMs = 0;
bool ledState = false;

static inline float clampf(float v, float lo, float hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

static inline uint16_t readU16LE(const uint8_t* p) {
  return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}

static inline float readDmx16(uint16_t coarseCh, uint16_t fineCh) {
  if (coarseCh < 1 || coarseCh > 512) return 127.5f;
  uint8_t c = dmxFrame[coarseCh];
  uint8_t f = (fineCh >= 1 && fineCh <= 512) ? dmxFrame[fineCh] : 0;
  return (float)c + ((float)f / 256.0f);
}

static inline void writeDmx16(uint16_t coarseCh, uint16_t fineCh, float val) {
  if (coarseCh < 1 || coarseCh > 512) return;
  float v = clampf(val, 0.0f, 255.0f);
  int scaled = (int)lroundf((v / 255.0f) * 65535.0f);
  if (scaled < 0) scaled = 0;
  if (scaled > 65535) scaled = 65535;
  dmxFrame[coarseCh] = (uint8_t)((scaled >> 8) & 0xFF);
  if (fineCh >= 1 && fineCh <= 512) {
    dmxFrame[fineCh] = (uint8_t)(scaled & 0xFF);
  }
}

void resetBeamTracker(BeamTrack& b) {
  b.hasSample = false;
  b.lastPan = 127.5f;
  b.lastTilt = 108.0f;
  b.dirPan = 1.0f;
  b.dirTilt = 1.0f;
  b.avgSpeedPan = 0.0f;
  b.avgSpeedTilt = 0.0f;
  b.curMinP = b.curMaxP = b.prevMinP = b.prevMaxP = 127.5f;
  b.curMinT = b.curMaxT = b.prevMinT = b.prevMaxT = 108.0f;
  b.fsMovePan = false;
  b.fsMoveTilt = false;
  b.fsPan = 127.5f;
  b.fsTilt = 108.0f;
  b.fsDirPan = 1.0f;
  b.fsDirTilt = 1.0f;
  b.fsMinPan = b.safePanMin;
  b.fsMaxPan = b.safePanMax;
  b.fsMinTilt = b.safeTiltMin;
  b.fsMaxTilt = b.safeTiltMax;
  b.fsSpeedPan = 0.0f;
  b.fsSpeedTilt = 0.0f;
  b.blendFromPan = 127.5f;
  b.blendFromTilt = 108.0f;
}

void initDefaultBeams() {
  beamCount = 4;
  safePanMin = 15;
  safePanMax = 240;
  safeTiltMin = 20;
  safeTiltMax = 235;
  for (int i = 0; i < MAX_BEAMS; i++) {
    uint16_t base = (uint16_t)(1 + i * 16);
    beams[i].panCh         = base + 9;
    beams[i].panFineCh     = base + 10;
    beams[i].tiltCh        = base + 11;
    beams[i].tiltFineCh    = base + 12;
    beams[i].dimCh         = base + 2;
    beams[i].strobeCh      = base + 1;
    beams[i].shutterOpen   = 255;
    beams[i].shutterClosed = 0;
    beams[i].safePanMin    = safePanMin;
    beams[i].safePanMax    = safePanMax;
    beams[i].safeTiltMin   = safeTiltMin;
    beams[i].safeTiltMax   = safeTiltMax;
    beams[i].calFlags      = 0;
    resetBeamTracker(beams[i]);
  }
}

/* ============================================================================
   NVS PERSISTENCE, WI-FI PRO ENGINE, BROWNOUT GUARD & OTA WEB SERVER
   ============================================================================ */
void loadNetConfigFromNvs() {
  prefs.begin("z3d_net", true);
  cfgTxMode      = prefs.getUChar("txMode", 0);
  cfgWifiChannel = prefs.getUChar("wifiCh", 6);
  cfgDmxTiming   = prefs.getUChar("dmxTim", 0);
  cfgWifiMode    = prefs.getUChar("wMode", 0);
  cfgApHidden    = prefs.getUChar("apHid", 0);
  cfgApSsid      = prefs.getString("apSsid", DEFAULT_AP_SSID);
  cfgApPass      = prefs.getString("apPass", DEFAULT_AP_PASS);
  cfgStaSsid     = prefs.getString("staSsid", "");
  cfgStaPass     = prefs.getString("staPass", "");
  prefs.end();

  if (cfgTxMode > 4) cfgTxMode = 0;
  if (cfgWifiChannel != 1 && cfgWifiChannel != 6 && cfgWifiChannel != 11) cfgWifiChannel = 6;
  if (cfgDmxTiming > 1) cfgDmxTiming = 0;
  if (cfgWifiMode > 1) cfgWifiMode = 0;
  if (cfgApHidden > 1) cfgApHidden = 0;
  if (cfgApSsid.length() < 1 || cfgApSsid.length() > 32) cfgApSsid = DEFAULT_AP_SSID;
  if (cfgApPass.length() < 8 || cfgApPass.length() > 32) cfgApPass = DEFAULT_AP_PASS;
}

void saveNetConfigToNvs() {
  prefs.begin("z3d_net", false);
  prefs.putUChar("txMode", cfgTxMode);
  prefs.putUChar("wifiCh", cfgWifiChannel);
  prefs.putUChar("dmxTim", cfgDmxTiming);
  prefs.putUChar("wMode",  cfgWifiMode);
  prefs.putUChar("apHid",  cfgApHidden);
  prefs.putString("apSsid",  cfgApSsid);
  prefs.putString("apPass",  cfgApPass);
  prefs.putString("staSsid", cfgStaSsid);
  prefs.putString("staPass", cfgStaPass);
  prefs.end();
}

void resetNetConfigToFactory(bool markPhysical) {
  cfgTxMode = 0;
  cfgWifiChannel = 6;
  cfgDmxTiming = 0;
  cfgWifiMode = 0;
  cfgApHidden = 0;
  cfgApSsid = DEFAULT_AP_SSID;
  cfgApPass = DEFAULT_AP_PASS;
  cfgStaSsid = "";
  cfgStaPass = "";
  brownoutFlag = false;
  brownoutAutoStepFlag = false;
  fallbackApFlag = false;
  if (markPhysical) physResetFlag = true;
  saveNetConfigToNvs();
}

int8_t txModeToQuarterDbm(uint8_t mode) {
  switch (mode) {
    case 1: return 78; // 19.5 dBm (Maksimal)
    case 2: return 68; // 17.0 dBm (Tinggi Stabil)
    case 3: return 60; // 15.0 dBm (Anti-Brownout)
    case 4: return 44; // 11.0 dBm (Dekat / Hemat)
    default: return bootDefaultTxQdbm; // 0 = Default Bawaan Chip
  }
}

void applyTxPowerNow() {
  if (!defaultTxCaptured) {
    int8_t curQ = 78;
    if (esp_wifi_get_max_tx_power(&curQ) == ESP_OK && curQ >= 8 && curQ <= 84) {
      bootDefaultTxQdbm = curQ;
    }
    defaultTxCaptured = true;
  }
  int8_t targetQ = txModeToQuarterDbm(cfgTxMode);
  esp_wifi_set_max_tx_power(targetQ);
}

int8_t readCurrentTxQdbm() {
  int8_t curQ = txModeToQuarterDbm(cfgTxMode);
  esp_wifi_get_max_tx_power(&curQ);
  return curQ;
}

int8_t readClientRssiDbm(uint8_t* outClientCount) {
  if (activeWifiMode == 1 && WiFi.status() == WL_CONNECTED) {
    if (outClientCount) *outClientCount = 1;
    int r = WiFi.RSSI();
    if (r < -127) r = -127;
    if (r > 0) r = 0;
    return (int8_t)r;
  }
  wifi_sta_list_t staList;
  memset(&staList, 0, sizeof(staList));
  if (esp_wifi_ap_get_sta_list(&staList) == ESP_OK) {
    if (outClientCount) *outClientCount = (uint8_t)staList.num;
    if (staList.num > 0) {
      int best = -127;
      for (int i = 0; i < staList.num; i++) {
        if ((int)staList.sta[i].rssi > best) best = (int)staList.sta[i].rssi;
      }
      if (best < -127) best = -127;
      if (best > 0) best = 0;
      return (int8_t)best;
    }
  }
  if (outClientCount) *outClientCount = 0;
  return 0;
}

void setupOtaWebRoutes() {
  if (otaRoutesBound) return;
  otaRoutesBound = true;

  const char* otaHtml =
    "<!doctype html><html><head><meta charset='utf-8'>"
    "<meta name='viewport' content='width=device-width,initial-scale=1'>"
    "<title>Zaskia3D ESP32 OTA</title>"
    "<style>body{font-family:sans-serif;background:#0f0d15;color:#f3effa;padding:20px;max-width:440px;margin:auto}"
    ".box{background:#1a1625;border:1px solid #312844;border-radius:14px;padding:18px}"
    "h2{margin:0 0 8px;color:#ffb347;font-size:18px}p{font-size:13px;color:#9b92ad;line-height:1.5}"
    "input[type=file]{width:100%;margin:12px 0;color:#fff}button{width:100%;padding:11px;border:0;border-radius:10px;"
    "background:#38bdf8;color:#041d29;font-weight:700;font-size:14px;cursor:pointer}</style></head><body>"
    "<div class='box'><h2>Zaskia3D ESP32 OTA Update</h2>"
    "<p>Pilih file <b>esp32_artnet_node.ino.bin</b> (bukan .merged.bin) lalu tekan Unggah. Jangan cabut daya saat proses berjalan.</p>"
    "<form method='POST' action='/update' enctype='multipart/form-data'>"
    "<input type='file' name='firmware' accept='.bin' required>"
    "<button type='submit'>Unggah &amp; Flash Firmware</button></form></div></body></html>";

  otaServer.on("/", HTTP_GET, [otaHtml]() {
    otaServer.send(200, "text/html", otaHtml);
  });
  otaServer.on("/update", HTTP_GET, [otaHtml]() {
    otaServer.send(200, "text/html", otaHtml);
  });
  otaServer.on("/update", HTTP_POST,
    []() {
      bool ok = !Update.hasError() && Update.isFinished();
      otaServer.send(200, "text/html",
        ok ? "<html><body style='background:#0f0d15;color:#34d399;font-family:sans-serif;padding:24px'><h3>Update Berhasil! ESP32 restart...</h3></body></html>"
           : "<html><body style='background:#0f0d15;color:#f87171;font-family:sans-serif;padding:24px'><h3>Update Gagal! Pastikan file .ino.bin benar.</h3></body></html>");
      delay(450);
      if (ok) ESP.restart();
    },
    []() {
      HTTPUpload& upload = otaServer.upload();
      if (upload.status == UPLOAD_FILE_START) {
        Update.begin(UPDATE_SIZE_UNKNOWN);
      } else if (upload.status == UPLOAD_FILE_WRITE) {
        if (Update.isRunning()) {
          Update.write(upload.buf, upload.currentSize);
        }
      } else if (upload.status == UPLOAD_FILE_END) {
        if (Update.isRunning()) {
          Update.end(true);
        }
      } else if (upload.status == UPLOAD_FILE_ABORTED) {
        Update.abort();
      }
    }
  );
}

void setOtaServerState(bool on) {
  if (on == otaEnabled) return;
  otaEnabled = on;
  if (otaEnabled) {
    setupOtaWebRoutes();
    otaServer.begin();
    digitalWrite(STATUS_LED, HIGH);
  } else {
    otaServer.stop();
    digitalWrite(STATUS_LED, LOW);
  }
}

void startApMode() {
  WiFi.disconnect(true, false);
  WiFi.mode(WIFI_AP);
  WiFi.softAP(cfgApSsid.c_str(), cfgApPass.c_str(), cfgWifiChannel, cfgApHidden ? 1 : 0, 4);
  WiFi.setSleep(false);
  esp_wifi_set_ps(WIFI_PS_NONE);
  esp_wifi_set_bandwidth(WIFI_IF_AP, WIFI_BW20);
  applyTxPowerNow();
  activeWifiMode = 0;
}

void startNetworkStack() {
  udp.stop();
  fallbackApFlag = false;

  if (cfgWifiMode == 1 && cfgStaSsid.length() > 0) {
    WiFi.softAPdisconnect(true);
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);
    esp_wifi_set_ps(WIFI_PS_NONE);
    esp_wifi_set_bandwidth(WIFI_IF_STA, WIFI_BW20);
    WiFi.begin(cfgStaSsid.c_str(), cfgStaPass.length() > 0 ? cfgStaPass.c_str() : nullptr);

    unsigned long t0 = millis();
    unsigned long bootHoldStart = 0;
    while (WiFi.status() != WL_CONNECTED && (millis() - t0) < 8000UL) {
      delay(80);
      unsigned long nowLoop = millis();
      digitalWrite(STATUS_LED, ((nowLoop / 160UL) % 2UL) ? HIGH : LOW);
      // Tetap cek tombol BOOT saat mencoba konek router (wajib ditahan >= 4 detik penuh!)
      if (digitalRead(BOOT_BTN_PIN) == LOW) {
        if (bootHoldStart == 0) bootHoldStart = nowLoop;
        if ((nowLoop - bootHoldStart) >= 4000UL) {
          resetNetConfigToFactory(true);
          break;
        }
      } else {
        bootHoldStart = 0;
      }
    }

    if (WiFi.status() == WL_CONNECTED) {
      applyTxPowerNow();
      activeWifiMode = 1;
      digitalWrite(STATUS_LED, LOW);
    } else {
      // Auto-Fallback ke AP Langsung agar tidak pernah mati kutu di lapangan!
      fallbackApFlag = true;
      startApMode();
      digitalWrite(STATUS_LED, LOW);
    }
  } else {
    startApMode();
  }

  udp.begin(ARTNET_PORT);
  if (otaEnabled) {
    setupOtaWebRoutes();
    otaServer.begin();
  }
}

void sendStatusReply(IPAddress remoteIp, uint16_t remotePort, bool restartingWifiAck) {
  uint8_t pkt[64];
  memset(pkt, 0, sizeof(pkt));
  memcpy(pkt, "Z3DSTAT1", 8);

  uint8_t staClients = 0;
  int8_t rssi = readClientRssiDbm(&staClients);
  uint8_t curCh = (activeWifiMode == 1) ? (uint8_t)WiFi.channel() : cfgWifiChannel;
  if (curCh < 1 || curCh > 13) curCh = cfgWifiChannel;

  uint8_t stFlags = 0x40; // bit 6: HT20 aktif
  if (brownoutFlag)         stFlags |= 0x01;
  if (brownoutAutoStepFlag) stFlags |= 0x02;
  if (fallbackApFlag)       stFlags |= 0x04;
  if (physResetFlag)        stFlags |= 0x08;
  if (failsafeActive)       stFlags |= 0x10;
  if (restartingWifiAck)    stFlags |= 0x20;

  uint32_t upSec = (uint32_t)(millis() / 1000UL);
  IPAddress curIp = (activeWifiMode == 1) ? WiFi.localIP() : WiFi.softAPIP();

  pkt[8]  = 1; // protocol version
  pkt[9]  = cfgTxMode;
  pkt[10] = (uint8_t)readCurrentTxQdbm();
  pkt[11] = curCh;
  pkt[12] = (uint8_t)rssi;
  pkt[13] = activeWifiMode;
  pkt[14] = cfgWifiMode;
  pkt[15] = cfgDmxTiming;
  pkt[16] = otaEnabled ? 1 : 0;
  pkt[17] = cfgApHidden;
  pkt[18] = stFlags;
  pkt[19] = bootResetReason;
  pkt[20] = (uint8_t)(upSec & 0xFF);
  pkt[21] = (uint8_t)((upSec >> 8) & 0xFF);
  pkt[22] = (uint8_t)((upSec >> 16) & 0xFF);
  pkt[23] = (uint8_t)((upSec >> 24) & 0xFF);
  pkt[24] = curIp[0];
  pkt[25] = curIp[1];
  pkt[26] = curIp[2];
  pkt[27] = curIp[3];
  pkt[28] = staClients;

  String activeSsid = (activeWifiMode == 1 && cfgStaSsid.length() > 0) ? cfgStaSsid : cfgApSsid;
  uint8_t sLen = (uint8_t)min((size_t)32, activeSsid.length());
  pkt[29] = sLen;
  if (sLen > 0) memcpy(&pkt[30], activeSsid.c_str(), sLen);
  pkt[62] = 7; // FW major
  pkt[63] = 9; // FW minor (v7.9)

  udp.beginPacket(remoteIp, remotePort);
  udp.write(pkt, sizeof(pkt));
  udp.endPacket();
}

void handleWifiConfigPacket(const uint8_t* buf, int len, IPAddress remoteIp, uint16_t remotePort) {
  if (len < 16 || buf[8] != 0x01) return;
  uint8_t flags = buf[9];

  if (flags & 0x80) {
    // Factory reset Wi-Fi via aplikasi
    resetNetConfigToFactory(false);
    setOtaServerState(false);
    sendStatusReply(remoteIp, remotePort, true);
    pendingWifiRestart = true;
    pendingWifiRestartAt = millis() + 240UL;
    return;
  }

  bool needNvsSave = false;
  bool needWifiRestart = false;

  if (flags & 0x01) {
    uint8_t m = buf[10];
    if (m <= 4 && m != cfgTxMode) {
      cfgTxMode = m;
      needNvsSave = true;
    }
    applyTxPowerNow();
    brownoutAutoStepFlag = false;
  }

  if (flags & 0x02) {
    uint8_t ch = buf[11];
    if ((ch == 1 || ch == 6 || ch == 11) && ch != cfgWifiChannel) {
      cfgWifiChannel = ch;
      needNvsSave = true;
      if (activeWifiMode == 0) needWifiRestart = true;
    }
  }

  if (flags & 0x04) {
    uint8_t tm = buf[12] ? 1 : 0;
    if (tm != cfgDmxTiming) {
      cfgDmxTiming = tm;
      needNvsSave = true;
    }
  }

  if (flags & 0x08) {
    setOtaServerState(buf[13] != 0);
  }

  if (flags & 0x40) {
    brownoutFlag = false;
    brownoutAutoStepFlag = false;
    fallbackApFlag = false;
    physResetFlag = false;
  }

  // Parse string fields if present (AP SSID/Pass + STA SSID/Pass)
  int pos = 16;
  auto readStr = [&](String& dst, int maxLen) -> bool {
    if (pos >= len) return false;
    uint8_t sl = buf[pos++];
    if (sl > maxLen || pos + sl > len) return false;
    char tmp[36];
    if (sl > 0) memcpy(tmp, &buf[pos], sl);
    tmp[sl] = '\0';
    pos += sl;
    dst = String(tmp);
    return true;
  };

  if ((flags & 0x10) || (flags & 0x20)) {
    String inApSsid, inApPass, inStaSsid, inStaPass;
    bool ok1 = readStr(inApSsid, 32);
    bool ok2 = readStr(inApPass, 32);
    bool ok3 = readStr(inStaSsid, 32);
    bool ok4 = readStr(inStaPass, 32);

    if (flags & 0x10) {
      uint8_t newHid = buf[15] ? 1 : 0;
      if (newHid != cfgApHidden) { cfgApHidden = newHid; needNvsSave = true; needWifiRestart = true; }
      if (ok1 && inApSsid.length() >= 1 && inApSsid != cfgApSsid) {
        cfgApSsid = inApSsid; needNvsSave = true; needWifiRestart = true;
      }
      if (ok2 && inApPass.length() >= 8 && inApPass != cfgApPass) {
        cfgApPass = inApPass; needNvsSave = true; needWifiRestart = true;
      }
    }
    if (flags & 0x20) {
      uint8_t newMode = buf[14] ? 1 : 0;
      if (newMode != cfgWifiMode) { cfgWifiMode = newMode; needNvsSave = true; needWifiRestart = true; }
      if (ok3 && inStaSsid != cfgStaSsid) { cfgStaSsid = inStaSsid; needNvsSave = true; if (cfgWifiMode == 1) needWifiRestart = true; }
      if (ok4 && inStaPass != cfgStaPass) { cfgStaPass = inStaPass; needNvsSave = true; if (cfgWifiMode == 1) needWifiRestart = true; }
    }
  }

  if (needNvsSave) saveNetConfigToNvs();
  sendStatusReply(remoteIp, remotePort, needWifiRestart);

  if (needWifiRestart) {
    pendingWifiRestart = true;
    pendingWifiRestartAt = millis() + 240UL;
  }
}

void handleFailsafeConfigPacket(const uint8_t* buf, int len) {
  if (len < 16) return;
  uint8_t ver = buf[8];
  if (ver != 0x01 && ver != 0x02) return;
  int recSize = (ver == 0x02) ? 19 : 14;

  uint8_t flags = buf[9];
  failsafeEnabled = (flags & 0x01) != 0;
  if (flags & 0x04) {
    uint8_t m = (flags >> 3) & 0x03;
    if (m <= 2) failsafeMode = m;
  }
  uint8_t halfSecs = buf[10];
  if (halfSecs >= 1 && halfSecs <= 120) {
    failsafeTimeoutMs = (unsigned long)halfSecs * 500UL;
  }

  uint8_t cnt = buf[11];
  if (cnt > MAX_BEAMS) cnt = MAX_BEAMS;
  if (len < 16 + (int)cnt * recSize) return;

  uint8_t pMin = buf[12], pMax = buf[13], tMin = buf[14], tMax = buf[15];
  if (pMax > pMin + 8) { safePanMin = pMin; safePanMax = pMax; }
  if (tMax > tMin + 8) { safeTiltMin = tMin; safeTiltMax = tMax; }

  bool layoutChanged = (cnt != beamCount);
  for (int i = 0; i < cnt; i++) {
    const uint8_t* rec = &buf[16 + i * recSize];
    uint16_t pCh  = readU16LE(rec + 0);
    uint16_t pfCh = readU16LE(rec + 2);
    uint16_t tCh  = readU16LE(rec + 4);
    uint16_t tfCh = readU16LE(rec + 6);
    uint16_t dCh  = readU16LE(rec + 8);
    uint16_t sCh  = readU16LE(rec + 10);
    uint8_t  sOp  = rec[12];
    uint8_t  sCl  = rec[13];

    if (beams[i].panCh != pCh || beams[i].tiltCh != tCh) layoutChanged = true;
    beams[i].panCh         = pCh;
    beams[i].panFineCh     = pfCh;
    beams[i].tiltCh        = tCh;
    beams[i].tiltFineCh    = tfCh;
    beams[i].dimCh         = dCh;
    beams[i].strobeCh      = sCh;
    beams[i].shutterOpen   = sOp;
    beams[i].shutterClosed = sCl;

    if (ver == 0x02) {
      uint8_t bpMin = rec[14], bpMax = rec[15], btMin = rec[16], btMax = rec[17];
      beams[i].safePanMin  = (bpMax >= bpMin) ? bpMin : safePanMin;
      beams[i].safePanMax  = (bpMax >= bpMin) ? bpMax : safePanMax;
      beams[i].safeTiltMin = (btMax >= btMin) ? btMin : safeTiltMin;
      beams[i].safeTiltMax = (btMax >= btMin) ? btMax : safeTiltMax;
      beams[i].calFlags    = rec[18];
    } else {
      beams[i].safePanMin  = safePanMin;
      beams[i].safePanMax  = safePanMax;
      beams[i].safeTiltMin = safeTiltMin;
      beams[i].safeTiltMax = safeTiltMax;
      beams[i].calFlags    = 0;
    }
  }
  beamCount = cnt;

  if (layoutChanged) {
    for (int i = 0; i < beamCount; i++) resetBeamTracker(beams[i]);
  }
}

void trackLiveMotion(unsigned long now) {
  float dt = 0.0f;
  if (lastLiveSampleMs > 0 && now > lastLiveSampleMs) {
    unsigned long dms = now - lastLiveSampleMs;
    if (dms >= 10 && dms <= 450) dt = (float)dms * 0.001f;
  }
  lastLiveSampleMs = now;

  bool rotateBucket = (now - lastBucketRotateMs >= 1500UL);
  if (rotateBucket) lastBucketRotateMs = now;

  for (int i = 0; i < beamCount; i++) {
    BeamTrack& b = beams[i];
    if (b.panCh < 1 || b.panCh > 512 || b.tiltCh < 1 || b.tiltCh > 512) continue;

    float pan = readDmx16(b.panCh, b.panFineCh);
    float tilt = readDmx16(b.tiltCh, b.tiltFineCh);

    if (!b.hasSample) {
      b.hasSample = true;
      b.lastPan = pan;
      b.lastTilt = tilt;
      b.curMinP = b.curMaxP = b.prevMinP = b.prevMaxP = pan;
      b.curMinT = b.curMaxT = b.prevMinT = b.prevMaxT = tilt;
      continue;
    }

    if (rotateBucket) {
      b.prevMinP = b.curMinP; b.prevMaxP = b.curMaxP;
      b.prevMinT = b.curMinT; b.prevMaxT = b.curMaxT;
      b.curMinP = b.curMaxP = pan;
      b.curMinT = b.curMaxT = tilt;
    } else {
      if (pan < b.curMinP) b.curMinP = pan;
      if (pan > b.curMaxP) b.curMaxP = pan;
      if (tilt < b.curMinT) b.curMinT = tilt;
      if (tilt > b.curMaxT) b.curMaxT = tilt;
    }

    if (dt > 0.005f) {
      float dp = pan - b.lastPan;
      float dtilt = tilt - b.lastTilt;
      if (fabsf(dp) > 0.12f) b.dirPan = (dp > 0.0f) ? 1.0f : -1.0f;
      if (fabsf(dtilt) > 0.12f) b.dirTilt = (dtilt > 0.0f) ? 1.0f : -1.0f;

      float spP = fabsf(dp) / dt;
      float spT = fabsf(dtilt) / dt;
      if (spP > 220.0f) spP = 220.0f;
      if (spT > 220.0f) spT = 220.0f;

      b.avgSpeedPan  = b.avgSpeedPan  * 0.85f + spP * 0.15f;
      b.avgSpeedTilt = b.avgSpeedTilt * 0.85f + spT * 0.15f;
    }

    b.lastPan = pan;
    b.lastTilt = tilt;
  }
}

void clearFailsafeRecBuffer() {
  fsRecHead = 0;
  fsRecCount = 0;
  lastFsRecMs = 0;
}

void recordFailsafeFrame(unsigned long now) {
  if (lastFsRecMs != 0 && (now - lastFsRecMs) < FS_REC_INTERVAL_MS) return;
  lastFsRecMs = now;
  memcpy(fsRecBuf[fsRecHead], &dmxFrame[1], 512);
  fsRecHead = (fsRecHead + 1) % FS_REC_CAP;
  if (fsRecCount < FS_REC_CAP) fsRecCount++;
}

void enterFailsafeMotion(unsigned long now) {
  failsafeActive = true;
  reconnectBlending = false;
  lastFsStepMs = now;
  fsSyncPhase = 0.0f;

  // Simpan snapshot frame terakhir untuk Mode Hold & fallback aman
  memcpy(fsHoldSnapshot, &dmxFrame[1], 512);

  // Pastikan shutter Beam tetap terbuka jika sedang menyala (tidak terkunci di fase closed software-strobe)
  for (int i = 0; i < beamCount; i++) {
    BeamTrack& b = beams[i];
    if (b.panCh < 1 || b.panCh > 512 || b.tiltCh < 1 || b.tiltCh > 512) continue;
    uint8_t dimVal = (b.dimCh >= 1 && b.dimCh <= 512) ? dmxFrame[b.dimCh] : 255;
    if (dimVal >= 15 && b.strobeCh >= 1 && b.strobeCh <= 512) {
      if (dmxFrame[b.strobeCh] == b.shutterClosed && b.shutterOpen != b.shutterClosed) {
        dmxFrame[b.strobeCh] = b.shutterOpen;
        fsHoldSnapshot[b.strobeCh - 1] = b.shutterOpen;
      }
    }
    b.fsPan = readDmx16(b.panCh, b.panFineCh);
    b.fsTilt = readDmx16(b.tiltCh, b.tiltFineCh);
    float bPMin = (float)b.safePanMin, bPMax = (float)b.safePanMax;
    float bTMin = (float)b.safeTiltMin, bTMax = (float)b.safeTiltMax;
    b.fsMinPan = clampf(b.fsPan - 26.0f, bPMin, bPMax);
    b.fsMaxPan = clampf(b.fsPan + 26.0f, bPMin, bPMax);
    b.fsMinTilt = clampf(b.fsTilt - 18.0f, bTMin, bTMax);
    b.fsMaxTilt = clampf(b.fsTilt + 18.0f, bTMin, bTMax);
    b.fsMovePan = (dimVal >= 15);
    b.fsMoveTilt = (dimVal >= 15);
  }

  // Mulai Replay Loop dari frame terbaru mundur halus (ping-pong) agar nol sentakan saat masuk failsafe
  fsPlayPos = (fsRecCount > 1) ? (float)(fsRecCount - 1) : 0.0f;
  fsPlayDir = -1.0f;
}

void tickFailsafeMotion(unsigned long now) {
  if (!failsafeActive) return;
  float dt = (now > lastFsStepMs) ? ((float)(now - lastFsStepMs) * 0.001f) : 0.025f;
  if (dt > 0.12f) dt = 0.025f;
  lastFsStepMs = now;

  // MODE 0: HOLD LAST LOOK (Diam rapi di posisi, warna, dan dimmer terakhir)
  if (failsafeMode == 0) {
    memcpy(&dmxFrame[1], fsHoldSnapshot, 512);
    return;
  }

  // MODE 1: REPLAY LOOP BUFFER (Putar ulang ping-pong mulus 40 Hz dari 4.8 detik rekaman Cue/FX terakhir!)
  if (failsafeMode == 1) {
    if (fsRecCount < 2) {
      memcpy(&dmxFrame[1], fsHoldSnapshot, 512);
      return;
    }
    float stepFrames = dt * (1000.0f / (float)FS_REC_INTERVAL_MS);
    fsPlayPos += fsPlayDir * stepFrames;
    float maxPos = (float)(fsRecCount - 1);
    if (fsPlayPos <= 0.0f) {
      fsPlayPos = 0.0f;
      fsPlayDir = 1.0f;
    } else if (fsPlayPos >= maxPos) {
      fsPlayPos = maxPos;
      fsPlayDir = -1.0f;
    }

    int oldestIdx = (fsRecCount < FS_REC_CAP) ? 0 : fsRecHead;
    int idx0 = (int)floorf(fsPlayPos);
    int idx1 = (idx0 + 1 < fsRecCount) ? (idx0 + 1) : idx0;
    float frac = fsPlayPos - (float)idx0;
    int slot0 = (oldestIdx + idx0) % FS_REC_CAP;
    int slot1 = (oldestIdx + idx1) % FS_REC_CAP;

    // Salin frame dasar (warna, gobo, dimmer, par, strobe ikut sinkron 100%)
    const uint8_t* f0 = fsRecBuf[slot0];
    const uint8_t* f1 = fsRecBuf[slot1];
    memcpy(&dmxFrame[1], (frac < 0.5f) ? f0 : f1, 512);

    // Interpolasi halus 16-bit Pan & Tilt semua Beam agar gerak 40 Hz bebas patah-patah
    for (int i = 0; i < beamCount; i++) {
      BeamTrack& b = beams[i];
      if (b.panCh >= 1 && b.panCh <= 512) {
        float p0 = (float)f0[b.panCh - 1] + ((b.panFineCh >= 1 && b.panFineCh <= 512) ? ((float)f0[b.panFineCh - 1] / 256.0f) : 0.0f);
        float p1 = (float)f1[b.panCh - 1] + ((b.panFineCh >= 1 && b.panFineCh <= 512) ? ((float)f1[b.panFineCh - 1] / 256.0f) : 0.0f);
        float pCur = p0 + (p1 - p0) * frac;
        b.fsPan = pCur;
        writeDmx16(b.panCh, b.panFineCh, pCur);
      }
      if (b.tiltCh >= 1 && b.tiltCh <= 512) {
        float t0 = (float)f0[b.tiltCh - 1] + ((b.tiltFineCh >= 1 && b.tiltFineCh <= 512) ? ((float)f0[b.tiltFineCh - 1] / 256.0f) : 0.0f);
        float t1 = (float)f1[b.tiltCh - 1] + ((b.tiltFineCh >= 1 && b.tiltFineCh <= 512) ? ((float)f1[b.tiltFineCh - 1] / 256.0f) : 0.0f);
        float tCur = t0 + (t1 - t0) * frac;
        b.fsTilt = tCur;
        writeDmx16(b.tiltCh, b.tiltFineCh, tCur);
      }
    }
    return;
  }

  // MODE 2: SYNC SAFE SWEEP (1 jam fase tunggal bersama -> seluruh Beam kompak & simetris di batas aman!)
  fsSyncPhase += dt * 1.15f; // ~5.5 detik per siklus penuh (elegan & aman)
  if (fsSyncPhase > 6.2831853f) fsSyncPhase -= 6.2831853f;
  float sPan = sinf(fsSyncPhase);
  float sTilt = sinf(fsSyncPhase * 0.5f);

  for (int i = 0; i < beamCount; i++) {
    BeamTrack& b = beams[i];
    if (!b.fsMovePan) continue;
    float midP = 0.5f * (b.fsMinPan + b.fsMaxPan);
    float ampP = 0.5f * (b.fsMaxPan - b.fsMinPan);
    float midT = 0.5f * (b.fsMinTilt + b.fsMaxTilt);
    float ampT = 0.5f * (b.fsMaxTilt - b.fsMinTilt);
    // Arah gerak Pan & Tilt menghormati kalibrasi per-unit Z3DFSCFG v2 (invertPan/Tilt, posisi X, standing/hanging)
    float dirSignPan = (b.calFlags & 0x04)
      ? ((b.calFlags & 0x01) ? -1.0f : 1.0f)
      : ((beamCount > 1 && i >= (beamCount / 2)) ? -1.0f : 1.0f);
    float dirSignTilt = (b.calFlags & 0x04)
      ? ((b.calFlags & 0x02) ? -1.0f : 1.0f)
      : 1.0f;
    b.fsPan = clampf(midP + sPan * ampP * dirSignPan, (float)b.safePanMin, (float)b.safePanMax);
    b.fsTilt = clampf(midT + sTilt * ampT * dirSignTilt, (float)b.safeTiltMin, (float)b.safeTiltMax);
    writeDmx16(b.panCh, b.panFineCh, b.fsPan);
    writeDmx16(b.tiltCh, b.tiltFineCh, b.fsTilt);
  }
}

void applyReconnectBlend(unsigned long now) {
  if (!reconnectBlending) return;
  unsigned long elapsed = now - reconnectBlendStartMs;
  if (elapsed >= RECONNECT_BLEND_MS) {
    reconnectBlending = false;
    return;
  }
  float p = (float)elapsed / (float)RECONNECT_BLEND_MS;
  float ease = p * p * (3.0f - 2.0f * p);
  for (int i = 0; i < beamCount; i++) {
    BeamTrack& b = beams[i];
    if (b.panCh < 1 || b.panCh > 512 || b.tiltCh < 1 || b.tiltCh > 512) continue;
    float targetP = readDmx16(b.panCh, b.panFineCh);
    float targetT = readDmx16(b.tiltCh, b.tiltFineCh);
    writeDmx16(b.panCh, b.panFineCh, b.blendFromPan + (targetP - b.blendFromPan) * ease);
    writeDmx16(b.tiltCh, b.tiltFineCh, b.blendFromTilt + (targetT - b.blendFromTilt) * ease);
  }
}

void checkPhysicalBootReset(unsigned long now) {
  bool pressed = (digitalRead(BOOT_BTN_PIN) == LOW);
  if (!pressed) {
    bootBtnDownSince = 0;
    bootBtnHandled = false;
    return;
  }
  if (bootBtnDownSince == 0) {
    bootBtnDownSince = now;
    bootBtnHandled = false;
    return;
  }
  unsigned long held = now - bootBtnDownSince;
  if (!bootBtnHandled && held >= 400UL) {
    // Kedip cepat sebagai tanda tombol BOOT sedang ditahan menuju reset 5 dtk
    digitalWrite(STATUS_LED, ((now / 90UL) % 2UL) ? HIGH : LOW);
  }
  if (!bootBtnHandled && held >= 5000UL) {
    bootBtnHandled = true;
    resetNetConfigToFactory(true);
    setOtaServerState(false);
    startNetworkStack();
    for (int k = 0; k < 6; k++) {
      digitalWrite(STATUS_LED, HIGH); delay(70);
      digitalWrite(STATUS_LED, LOW);  delay(70);
    }
  }
}

void setup() {
  memset(dmxFrame, 0, sizeof(dmxFrame));
  initDefaultBeams();
  pinMode(STATUS_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);
  pinMode(BOOT_BTN_PIN, INPUT_PULLUP);

  // Muat konfigurasi Wi-Fi & DMX permanen dari NVS
  loadNetConfigFromNvs();

  // Deteksi & Pengaman Anti-Bootloop Brownout
  esp_reset_reason_t rr = esp_reset_reason();
  bootResetReason = (uint8_t)rr;
  if (rr == ESP_RST_BROWNOUT) {
    brownoutFlag = true;
    if (cfgTxMode == 0 || cfgTxMode == 1) { cfgTxMode = 2; brownoutAutoStepFlag = true; } // Default/19.5 -> 17.0
    else if (cfgTxMode == 2)              { cfgTxMode = 3; brownoutAutoStepFlag = true; } // 17.0 -> 15.0
    else if (cfgTxMode == 3)              { cfgTxMode = 4; brownoutAutoStepFlag = true; } // 15.0 -> 11.0
    if (brownoutAutoStepFlag) saveNetConfigToNvs();
  }

  startNetworkStack();

  // UART2 standar DMX512: 250.000 bps, 8N2 (TX buffer 1024B agar write 513B tidak memblokir loop ~17ms)
  Serial2.setTxBufferSize(1024);
  Serial2.begin(250000, SERIAL_8N2, -1, DMX_TX_PIN);
  lastBucketRotateMs = millis();
}

void sendDmxFrame() {
  Serial2.flush();
  if (cfgDmxTiming == 1) {
    // Mode Aman Lampu Rewel: BREAK panjang (~156 us) + MAB lebar (~55 us)
    Serial2.updateBaudRate(57600);
    Serial2.write((uint8_t)0x00);
    Serial2.flush();
    delayMicroseconds(20);
  } else {
    // Mode Standar: BREAK (~100 us LOW) + MAB (~22 us HIGH)
    Serial2.updateBaudRate(90000);
    Serial2.write((uint8_t)0x00);
    Serial2.flush();
  }
  Serial2.updateBaudRate(250000);
  Serial2.write(dmxFrame, 513);
}

void loop() {
  unsigned long now = millis();

  // 1. Cek tombol fisik BOOT 5 detik (Anti-Terkunci)
  checkPhysicalBootReset(now);

  // 2. Restart Wi-Fi terjadwal setelah ACK paket konfigurasi sempat terkirim keluar
  if (pendingWifiRestart && (long)(now - pendingWifiRestartAt) >= 0) {
    pendingWifiRestart = false;
    startNetworkStack();
  }

  // 3. Jalankan OTA Web Server HANYA ketika OTA aktif (0% beban saat OFF!)
  if (otaEnabled) {
    otaServer.handleClient();
  }

  // 4. Baca paket UDP yang masuk di port 6454 (kuras hingga 12 paket/loop agar selalu ambil frame terbaru saat burst Wi-Fi)
  int pktBudget = 12;
  int pktSize = 0;
  while (pktBudget-- > 0 && (pktSize = udp.parsePacket()) > 0) {
    if (pktSize < 8 || pktSize > (int)sizeof(udpBuf)) {
      udp.flush();
      continue;
    }
    IPAddress rIp = udp.remoteIP();
    uint16_t rPort = udp.remotePort();
    int len = udp.read(udpBuf, sizeof(udpBuf));

    // A. Ping Status On-Demand ("Z3DPING!")
    if (len >= 8 && memcmp(udpBuf, "Z3DPING!", 8) == 0) {
      sendStatusReply(rIp, rPort, false);
    }
    // B. Paket Konfigurasi Wi-Fi, TX Power, Kanal, Timing DMX & OTA ("Z3DWIFIC")
    else if (len >= 16 && memcmp(udpBuf, "Z3DWIFIC", 8) == 0) {
      handleWifiConfigPacket(udpBuf, len, rIp, rPort);
    }
    // C. Paket Konfigurasi Failsafe Zaskia3D ("Z3DFSCFG")
    else if (len >= 16 && memcmp(udpBuf, "Z3DFSCFG", 8) == 0) {
      handleFailsafeConfigPacket(udpBuf, len);
    }
    // D. Paket Standar Art-Net OpDmx ("Art-Net\0", OpCode 0x5000)
    else if (len >= 18 &&
             memcmp(udpBuf, "Art-Net\0", 8) == 0 &&
             udpBuf[8] == 0x00 && udpBuf[9] == 0x50) {

      uint16_t universe = udpBuf[14] | (udpBuf[15] << 8);
      if (universe == 0) {
        uint8_t phys = udpBuf[13];
        uint16_t dmxLen = (udpBuf[16] << 8) | udpBuf[17];
        if (dmxLen > 512) dmxLen = 512;
        if (18 + dmxLen <= len) {
          dmxFrame[0] = 0x00;
          memcpy(&dmxFrame[1], &udpBuf[18], dmxLen);

          if (phys == 0xFF) {
            intentionalStop = true;
            failsafeActive = false;
            reconnectBlending = false;
            clearFailsafeRecBuffer();
            lastPktTime = now;
            ledState = false;
            if (!otaEnabled) digitalWrite(STATUS_LED, LOW);
          } else {
            if (phys & 0x80) {
              uint8_t halfSecs = phys & 0x7F;
              if (halfSecs >= 1 && halfSecs <= 120) {
                failsafeEnabled = true;
                failsafeTimeoutMs = (unsigned long)halfSecs * 500UL;
              }
            } else {
              failsafeEnabled = false;
            }

            if (failsafeActive) {
              failsafeActive = false;
              reconnectBlending = true;
              reconnectBlendStartMs = now;
              for (int i = 0; i < beamCount; i++) {
                beams[i].blendFromPan = beams[i].fsPan;
                beams[i].blendFromTilt = beams[i].fsTilt;
              }
            }

            intentionalStop = false;
            hasReceivedLive = true;
            lastPktTime = now;
            trackLiveMotion(now);
            if (reconnectBlending) applyReconnectBlend(now);
            recordFailsafeFrame(now);

            if (!otaEnabled && bootBtnDownSince == 0) {
              ledState = !ledState;
              digitalWrite(STATUS_LED, ledState ? HIGH : LOW);
            }
          }
        }
      }
    }
  }

  // 5. Deteksi putus Art-Net -> Failsafe Auto-Lanjut Gerak
  if (!intentionalStop && hasReceivedLive && failsafeEnabled && !failsafeActive) {
    if (now - lastPktTime >= failsafeTimeoutMs) {
      enterFailsafeMotion(now);
    }
  }

  // 6. Pola LED status (prioritas: BOOT hold > OTA solid > Failsafe double-blink > Live toggle)
  if (bootBtnDownSince == 0) {
    if (otaEnabled) {
      digitalWrite(STATUS_LED, HIGH);
    } else if (failsafeActive) {
      unsigned long phase = now % 1000UL;
      bool blinkOn = (phase < 90UL) || (phase >= 180UL && phase < 270UL);
      digitalWrite(STATUS_LED, blinkOn ? HIGH : LOW);
    } else if (now - lastPktTime > 1000UL && ledState) {
      ledState = false;
      digitalWrite(STATUS_LED, LOW);
    }
  }

  // 7. Kirim sinyal DMX terus-menerus (Standar ~40Hz / 25ms, Aman Lampu Rewel ~25Hz / 40ms)
  unsigned long dmxInterval = (cfgDmxTiming == 1) ? 40UL : 25UL;
  if (now - lastDmxSend >= dmxInterval) {
    lastDmxSend = now;
    if (failsafeActive) tickFailsafeMotion(now);
    sendDmxFrame();
  }
}
