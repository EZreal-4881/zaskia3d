/*
 * Zaskia3D by Ipnu — Art-Net Wi-Fi to DMX512 Node (ESP32 DevKit V1 + MAX485)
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
 */

#include <WiFi.h>
#include <WiFiUdp.h>

const char* AP_SSID = "Zaskia lighting";
const char* AP_PASS = "zaskialighting";

const int ARTNET_PORT  = 6454;
const int DMX_TX_PIN   = 17;  // GPIO 17 (TX2) -> DI MAX485
const int STATUS_LED   = 2;   // LED biru bawaan ESP32 berkedip saat terima Art-Net

WiFiUDP udp;
uint8_t udpBuf[560];
uint8_t dmxFrame[513]; // [0] = Start Code 0x00, [1..512] = Channel 1..512
unsigned long lastDmxSend = 0;
unsigned long lastPktTime = 0;
bool ledState = false;

void setup() {
  memset(dmxFrame, 0, sizeof(dmxFrame));
  pinMode(STATUS_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);

  // Jalankan ESP32 sebagai Wi-Fi Hotspot mandiri (IP 192.168.4.1)
  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASS, 6, 0, 4); // Channel 6, maks 4 client
  WiFi.setSleep(false);                   // Matikan Wi-Fi sleep biar latensi rendah
  udp.begin(ARTNET_PORT);

  // UART2 standar DMX512: 250.000 bps, 8N2
  Serial2.begin(250000, SERIAL_8N2, -1, DMX_TX_PIN);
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
  // Baca paket UDP Art-Net
  int pktSize = udp.parsePacket();
  if (pktSize >= 18 && pktSize <= (int)sizeof(udpBuf)) {
    int len = udp.read(udpBuf, sizeof(udpBuf));

    // Validasi Header "Art-Net\0" dan OpCode 0x5000 (Little Endian: 0x00, 0x50)
    if (len >= 18 &&
        memcmp(udpBuf, "Art-Net\0", 8) == 0 &&
        udpBuf[8] == 0x00 && udpBuf[9] == 0x50) {

      uint16_t universe = udpBuf[14] | (udpBuf[15] << 8);
      if (universe == 0) {
        uint16_t dmxLen = (udpBuf[16] << 8) | udpBuf[17];
        if (dmxLen > 512) dmxLen = 512;
        if (18 + dmxLen <= len) {
          dmxFrame[0] = 0x00;
          memcpy(&dmxFrame[1], &udpBuf[18], dmxLen);
          lastPktTime = millis();
          ledState = !ledState;
          digitalWrite(STATUS_LED, ledState ? HIGH : LOW);
        }
      }
    }
  }

  // Matikan LED jika >1 detik tidak ada paket Art-Net masuk
  unsigned long now = millis();
  if (now - lastPktTime > 1000 && ledState) {
    ledState = false;
    digitalWrite(STATUS_LED, LOW);
  }

  // Kirim sinyal DMX terus-menerus di ~40 Hz (tiap 25 ms)
  if (now - lastDmxSend >= 25) {
    lastDmxSend = now;
    sendDmxFrame();
  }
}
