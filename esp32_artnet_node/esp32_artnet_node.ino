/*
 * Zaskia3D v6.6 by Ipnu — Art-Net Wi-Fi to DMX512 Node (ESP32 DevKit V1 + MAX485)
 * Fitur Fase 2: Failsafe Auto-Lanjut Gerak saat koneksi terputus + 100% Patuh Tombol Stop Art-Net!
 * Tanpa library tambahan — siap compile di Arduino IDE / GitHub Actions arduino-cli.
 *
 * Wiring:
 *   ESP32 VIN (5V)  -> MAX485 VCC
 *   ESP32 GND       -> MAX485 GND + XLR Pin 1 (Ground)
 *   ESP32 3V3       -> MAX485 DE + RE (digabung jadi satu)
 *   ESP32 GPIO 17   -> MAX485 DI (UART2 TX)
 *   MAX485 B        -> XLR Pin 2 (Data -)
 *   MAX485 A        -> XLR Pin 3 (Data +)
 *
 * Hotspot Wi-Fi ESP32:
 *   SSID : Zaskia lighting
 *   PASS : zaskialighting
 *   IP   : 192.168.4.1 (UDP Port 6454, Universe 0)
 *
 * Protokol Zaskia3D v6.6 (Byte 13 Physical di Art-Net OpDmx):
 *   0x00        = Live Normal (Failsafe mati, hanya tahan frame terakhir)
 *   0x81..0xF8  = Live + Failsafe Aktif (bit 0..6 = batas putus dalam kelipatan 0.5 detik)
 *   0xFF        = STOP RESMI dari tombol Stop Art-Net -> lampu langsung diam & tidak masuk failsafe!
 */

#include <WiFi.h>
#include <WiFiUdp.h>
#include <math.h>

const char* AP_SSID = "Zaskia lighting";
const char* AP_PASS = "zaskialighting";

const int ARTNET_PORT  = 6454;
const int DMX_TX_PIN   = 17;  // GPIO 17 (TX2) -> DI MAX485
const int STATUS_LED   = 2;   // LED biru bawaan ESP32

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

  // Pelacakan gerakan live (16-bit ternormalisasi 0.0 .. 255.0)
  bool  hasSample;
  float lastPan;
  float lastTilt;
  float dirPan;
  float dirTilt;
  float avgSpeedPan;
  float avgSpeedTilt;

  // Jendela amplop gerak 1.5 - 3.0 detik (2 bucket bergantian)
  float curMinP, curMaxP, curMinT, curMaxT;
  float prevMinP, prevMaxP, prevMinT, prevMaxT;

  // Kondisi saat Failsafe Auto-Lanjut Gerak aktif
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

  // Transisi halus saat HP tersambung kembali (anti-hentak motor)
  float blendFromPan;
  float blendFromTilt;
};

WiFiUDP udp;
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
bool intentionalStop = true;   // Awal boot diam sampai menerima sinyal live
bool hasReceivedLive = false;
bool failsafeActive = false;

bool reconnectBlending = false;
unsigned long reconnectBlendStartMs = 0;
const unsigned long RECONNECT_BLEND_MS = 360;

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
  b.fsMinPan = safePanMin;
  b.fsMaxPan = safePanMax;
  b.fsMinTilt = safeTiltMin;
  b.fsMaxTilt = safeTiltMax;
  b.fsSpeedPan = 0.0f;
  b.fsSpeedTilt = 0.0f;
  b.blendFromPan = 127.5f;
  b.blendFromTilt = 108.0f;
}

void initDefaultBeams() {
  // Default bawaan: 4x Redsun Beam 271 (Sharpy 16CH) di Ch 1, 17, 33, 49
  beamCount = 4;
  safePanMin = 15;
  safePanMax = 240;
  safeTiltMin = 20;
  safeTiltMax = 235;
  for (int i = 0; i < MAX_BEAMS; i++) {
    uint16_t base = (uint16_t)(1 + i * 16);
    beams[i].panCh         = base + 9;  // Ch 10
    beams[i].panFineCh     = base + 10; // Ch 11
    beams[i].tiltCh        = base + 11; // Ch 12
    beams[i].tiltFineCh    = base + 12; // Ch 13
    beams[i].dimCh         = base + 2;  // Ch 3
    beams[i].strobeCh      = base + 1;  // Ch 2
    beams[i].shutterOpen   = 255;
    beams[i].shutterClosed = 0;
    resetBeamTracker(beams[i]);
  }
}

void handleFailsafeConfigPacket(const uint8_t* buf, int len) {
  // Format Z3DFSCFG:
  // [0..7] "Z3DFSCFG", [8] ver=1, [9] flags, [10] timeoutHalfSecs, [11] count,
  // [12..15] panMin, panMax, tiltMin, tiltMax,
  // [16..] count * 14 bytes: panCh(2), panFineCh(2), tiltCh(2), tiltFineCh(2), dimCh(2), strobeCh(2), shOpen(1), shClosed(1)
  if (len < 16 || buf[8] != 0x01) return;

  uint8_t flags = buf[9];
  failsafeEnabled = (flags & 0x01) != 0;
  uint8_t halfSecs = buf[10];
  if (halfSecs >= 1 && halfSecs <= 120) {
    failsafeTimeoutMs = (unsigned long)halfSecs * 500UL;
  }

  uint8_t cnt = buf[11];
  if (cnt > MAX_BEAMS) cnt = MAX_BEAMS;
  if (len < 16 + (int)cnt * 14) return;

  uint8_t pMin = buf[12], pMax = buf[13], tMin = buf[14], tMax = buf[15];
  if (pMax > pMin + 8) { safePanMin = pMin; safePanMax = pMax; }
  if (tMax > tMin + 8) { safeTiltMin = tMin; safeTiltMax = tMax; }

  bool layoutChanged = (cnt != beamCount);
  for (int i = 0; i < cnt; i++) {
    const uint8_t* rec = &buf[16 + i * 14];
    uint16_t pCh  = readU16LE(rec + 0);
    uint16_t pfCh = readU16LE(rec + 2);
    uint16_t tCh  = readU16LE(rec + 4);
    uint16_t tfCh = readU16LE(rec + 6);
    uint16_t dCh  = readU16LE(rec + 8);
    uint16_t sCh  = readU16LE(rec + 10);
    uint8_t  sOp  = rec[12];
    uint8_t  sCl  = rec[13];

    if (beams[i].panCh != pCh || beams[i].tiltCh != tCh) {
      layoutChanged = true;
    }
    beams[i].panCh         = pCh;
    beams[i].panFineCh     = pfCh;
    beams[i].tiltCh        = tCh;
    beams[i].tiltFineCh    = tfCh;
    beams[i].dimCh         = dCh;
    beams[i].strobeCh      = sCh;
    beams[i].shutterOpen   = sOp;
    beams[i].shutterClosed = sCl;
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
    if (dms >= 10 && dms <= 450) {
      dt = (float)dms * 0.001f;
    }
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

void enterFailsafeMotion(unsigned long now) {
  failsafeActive = true;
  reconnectBlending = false;
  lastFsStepMs = now;

  for (int i = 0; i < beamCount; i++) {
    BeamTrack& b = beams[i];
    if (b.panCh < 1 || b.panCh > 512 || b.tiltCh < 1 || b.tiltCh > 512) continue;

    float curP = readDmx16(b.panCh, b.panFineCh);
    float curT = readDmx16(b.tiltCh, b.tiltFineCh);
    uint8_t dimVal = (b.dimCh >= 1 && b.dimCh <= 512) ? dmxFrame[b.dimCh] : 255;

    // Jika lampu hidup tapi Software Strobe sempat terpotong di posisi Closed, buka kembali Shutter Open
    if (dimVal >= 15 && b.strobeCh >= 1 && b.strobeCh <= 512) {
      if (dmxFrame[b.strobeCh] == b.shutterClosed && b.shutterOpen != b.shutterClosed) {
        dmxFrame[b.strobeCh] = b.shutterOpen;
      }
    }

    float wMinP = fminf(b.curMinP, b.prevMinP);
    float wMaxP = fmaxf(b.curMaxP, b.prevMaxP);
    float wMinT = fminf(b.curMinT, b.prevMinT);
    float wMaxT = fmaxf(b.curMaxT, b.prevMaxT);

    float loP = clampf(wMinP, (float)safePanMin, (float)safePanMax);
    float hiP = clampf(wMaxP, (float)safePanMin, (float)safePanMax);
    float loT = clampf(wMinT, (float)safeTiltMin, (float)safeTiltMax);
    float hiT = clampf(wMaxT, (float)safeTiltMin, (float)safeTiltMax);

    float spanP = hiP - loP;
    float spanT = hiT - loT;

    b.fsPan = curP;
    b.fsTilt = curT;
    b.fsDirPan = (b.dirPan >= 0.0f) ? 1.0f : -1.0f;
    b.fsDirTilt = (b.dirTilt >= 0.0f) ? 1.0f : -1.0f;
    b.fsMinPan = loP;
    b.fsMaxPan = hiP;
    b.fsMinTilt = loT;
    b.fsMaxTilt = hiT;

    // Hanya lanjutkan gerak jika Beam menyala DAN memang sedang bergerak sebelum putus (MC/Foto diam tetap diam!)
    b.fsMovePan  = (dimVal >= 15 && b.hasSample && spanP >= 3.0f);
    b.fsMoveTilt = (dimVal >= 15 && b.hasSample && spanT >= 3.0f);
    b.fsSpeedPan  = clampf(b.avgSpeedPan,  10.0f, 85.0f);
    b.fsSpeedTilt = clampf(b.avgSpeedTilt, 10.0f, 85.0f);
  }
}

void tickFailsafeMotion(unsigned long now) {
  if (!failsafeActive) return;
  float dt = (now > lastFsStepMs) ? ((float)(now - lastFsStepMs) * 0.001f) : 0.025f;
  if (dt > 0.1f) dt = 0.025f;
  lastFsStepMs = now;

  for (int i = 0; i < beamCount; i++) {
    BeamTrack& b = beams[i];
    if (b.fsMovePan) {
      float span = fmaxf(1.0f, b.fsMaxPan - b.fsMinPan);
      float u = clampf((b.fsPan - b.fsMinPan) / span, 0.0f, 1.0f);
      float ease = 0.38f + 0.62f * sinf(u * 3.1415926f);
      b.fsPan += b.fsDirPan * b.fsSpeedPan * ease * dt;
      if (b.fsPan >= b.fsMaxPan) {
        b.fsPan = b.fsMaxPan;
        b.fsDirPan = -1.0f;
      } else if (b.fsPan <= b.fsMinPan) {
        b.fsPan = b.fsMinPan;
        b.fsDirPan = 1.0f;
      }
      writeDmx16(b.panCh, b.panFineCh, b.fsPan);
    }

    if (b.fsMoveTilt) {
      float span = fmaxf(1.0f, b.fsMaxTilt - b.fsMinTilt);
      float u = clampf((b.fsTilt - b.fsMinTilt) / span, 0.0f, 1.0f);
      float ease = 0.38f + 0.62f * sinf(u * 3.1415926f);
      b.fsTilt += b.fsDirTilt * b.fsSpeedTilt * ease * dt;
      if (b.fsTilt >= b.fsMaxTilt) {
        b.fsTilt = b.fsMaxTilt;
        b.fsDirTilt = -1.0f;
      } else if (b.fsTilt <= b.fsMinTilt) {
        b.fsTilt = b.fsMinTilt;
        b.fsDirTilt = 1.0f;
      }
      writeDmx16(b.tiltCh, b.tiltFineCh, b.fsTilt);
    }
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

void setup() {
  memset(dmxFrame, 0, sizeof(dmxFrame));
  initDefaultBeams();
  pinMode(STATUS_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);

  // Jalankan ESP32 sebagai Wi-Fi Hotspot mandiri (IP 192.168.4.1)
  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASS, 6, 0, 4); // Channel 6, maks 4 client
  WiFi.setSleep(false);                   // Matikan Wi-Fi sleep biar latensi rendah
  udp.begin(ARTNET_PORT);

  // UART2 standar DMX512: 250.000 bps, 8N2
  Serial2.begin(250000, SERIAL_8N2, -1, DMX_TX_PIN);
  lastBucketRotateMs = millis();
}

void sendDmxFrame() {
  // 1. DMX BREAK (~100 us LOW) + MAB (~22 us HIGH) via 90.000 bps
  Serial2.flush();
  Serial2.updateBaudRate(90000);
  Serial2.write((uint8_t)0x00);
  Serial2.flush();

  // 2. Kembali ke 250.000 bps dan kirim Start Code + 512 Channel
  Serial2.updateBaudRate(250000);
  Serial2.write(dmxFrame, 513);
}

void loop() {
  unsigned long now = millis();

  // Baca semua paket UDP yang masuk di antrean
  int pktSize = udp.parsePacket();
  if (pktSize >= 16 && pktSize <= (int)sizeof(udpBuf)) {
    int len = udp.read(udpBuf, sizeof(udpBuf));

    // A. Paket Konfigurasi Failsafe Zaskia3D ("Z3DFSCFG")
    if (len >= 16 && memcmp(udpBuf, "Z3DFSCFG", 8) == 0) {
      handleFailsafeConfigPacket(udpBuf, len);
    }
    // B. Paket Standar Art-Net OpDmx ("Art-Net\0", OpCode 0x5000)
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

          // 1. SINYAL STOP RESMI (Physical == 0xFF): patuh penuh tombol Stop Art-Net!
          if (phys == 0xFF) {
            intentionalStop = true;
            failsafeActive = false;
            reconnectBlending = false;
            lastPktTime = now;
            ledState = false;
            digitalWrite(STATUS_LED, LOW);
          } else {
            // 2. Paket Live Art-Net Normal
            if (phys & 0x80) {
              uint8_t halfSecs = phys & 0x7F;
              if (halfSecs >= 1 && halfSecs <= 120) {
                failsafeEnabled = true;
                failsafeTimeoutMs = (unsigned long)halfSecs * 500UL;
              }
            } else {
              failsafeEnabled = false;
            }

            // Jika baru pulih dari Failsafe, aktifkan blend halus 360ms ke posisi live baru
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

            ledState = !ledState;
            digitalWrite(STATUS_LED, ledState ? HIGH : LOW);
          }
        }
      }
    }
  }

  // Deteksi koneksi Art-Net terputus melewati batas detik (HANYA jika bukan Stop Resmi!)
  if (!intentionalStop && hasReceivedLive && failsafeEnabled && !failsafeActive) {
    if (now - lastPktTime >= failsafeTimeoutMs) {
      enterFailsafeMotion(now);
    }
  }

  // Pola LED status saat tidak ada paket baru:
  // - Failsafe aktif -> kedip ganda (double-blink) sebagai penanda visual di box ESP32
  // - Stop resmi / idle -> LED mati
  if (failsafeActive) {
    unsigned long phase = now % 1000UL;
    bool blinkOn = (phase < 90UL) || (phase >= 180UL && phase < 270UL);
    digitalWrite(STATUS_LED, blinkOn ? HIGH : LOW);
  } else if (now - lastPktTime > 1000UL && ledState) {
    ledState = false;
    digitalWrite(STATUS_LED, LOW);
  }

  // Kirim sinyal DMX terus-menerus di ~40 Hz (tiap 25 ms)
  if (now - lastDmxSend >= 25UL) {
    lastDmxSend = now;
    if (failsafeActive) {
      tickFailsafeMotion(now);
    }
    sendDmxFrame();
  }
}
