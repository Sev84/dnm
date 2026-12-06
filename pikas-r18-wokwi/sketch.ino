/*
 * ============================================================================
 * PİKAS R18 — Üçlü İşlevli Akıllı Kask / Kulaklık Telemetri Sistemi
 * (Darbe Algılama + Akustik İzolasyon + Terleme/Nem Takibi + Firebase)
 * ============================================================================
 *
 * MODÜL GÖREVLERİ:
 *  1. ESP32 DevKit v1  : Ana mikrodenetleyici; tüm sensörleri okur ve yönetir.
 *  2. SSD1306 OLED     : 128x64 I2C ekran; dış/iç ses, sıcaklık, nem, g-kuvveti ve durumu gösterir.
 *  3. MPU6050 IMU      : 6 eksenli ivmeölçer; >= 2.8g darbe algıladığında alarmı kilitler (latch).
 *  4. DHT22 Sensör     : Kask içi sıcaklık ve bağıl nemi ölçer (>= 33°C veya >= %70 RH -> terleme riski).
 *  5. Dış/İç Pot (ADC) : Wokwi simülasyonunda dış (GPIO34) ve iç (GPIO35) akustik girişleri temsil eder.
 *  6. Durum LED'leri   : Yeşil (Bulut R01), Sarı (Terleme uyarısı), Kırmızı (Darbe alarmı).
 *  7. Piezo Buzzer     : Darbe alarmı aktif olduğunda 1800 Hz sesli uyarı üretir.
 *  8. Reset Butonu     : Kilitlenen darbe alarmını ve tepe g (peakG) değerini sıfırlar.
 */

// --- Kütüphane Dahil Etmeleri ---
#include <Arduino.h>           // Temel Arduino fonksiyonları
#include <WiFi.h>              // ESP32 Wi-Fi bağlantısı
#include <WiFiClientSecure.h>  // HTTPS / TLS güvenli bağlantı
#include <HTTPClient.h>        // Firebase REST API istekleri
#include <ArduinoJson.h>       // JSON telemetri paketi oluşturma ve ayrıştırma
#include <Wire.h>              // I2C haberleşme protokolü (OLED ve MPU6050 için)
#include <Adafruit_GFX.h>      // OLED temel grafik kütüphanesi
#include <Adafruit_SSD1306.h>  // SSD1306 OLED ekran sürücüsü
#include <Adafruit_MPU6050.h>  // MPU6050 ivmeölçer/jiroskop sürücüsü
#include <Adafruit_Sensor.h>   // Adafruit birleşik sensör arayüzü
#include <DHT.h>               // DHT22 sıcaklık ve nem sensörü sürücüsü
#include <time.h>              // NTP zaman damgası için standart zaman kütüphanesi

// --- Opsiyonel Yerel Başlık Dosyaları (Fiziksel donanım ve Firebase için) ---
#if __has_include("measurement.h")
#include "measurement.h"
#endif
#if __has_include("tls_ca.h")
#include "tls_ca.h"
#endif
#if __has_include("secrets.h")
#include "secrets.h"
#elif __has_include("secrets.example.h")
#include "secrets.example.h"
#else
// Wokwi yerel demo modu varsayılan ağ/bulut ayarları (boş bırakıldığında çevrimdışı çalışır)
#define WIFI_SSID "Wokwi-GUEST"
#define WIFI_PASSWORD ""
#define FIREBASE_API_KEY ""
#define FIREBASE_DATABASE_URL ""
#define DEVICE_EMAIL ""
#define DEVICE_PASSWORD ""
#define EXPECTED_DEVICE_UID ""
#endif

// --- Çalışma Modu Seçenekleri ---
#ifndef PIKAS_PHYSICAL
#define PIKAS_PHYSICAL 0       // 0: Wokwi ADC simülasyon, 1: Fiziksel çift INMP441 I2S mikrofon
#endif
#ifndef PIKAS_DENEYAP_KART
#define PIKAS_DENEYAP_KART 0   // 0: Standart ESP32 (21/22), 1: Deneyap Kart I2C makroları
#endif
#ifndef SEND_HELMET_NODE
#define SEND_HELMET_NODE 0     // 1 yapılırsa /devices/{uid}/helmet_latest düğümüne de yazar
#endif

#if PIKAS_PHYSICAL
#include <driver/i2s.h>        // Fiziksel I2S mikrofon sürücüsü
#endif

// --- Pin Tanımları ---
#if PIKAS_DENEYAP_KART
  #define PIN_I2C_SDA   SDA
  #define PIN_I2C_SCL   SCL
#else
  #define PIN_I2C_SDA   21     // I2C Veri Hattı (OLED + MPU6050 ortak)
  #define PIN_I2C_SCL   22     // I2C Saat Hattı (OLED + MPU6050 ortak)
#endif
#define PIN_DHT22       15     // DHT22 Sıcaklık/Nem veri pini
#define PIN_LED_CLOUD   13     // Yeşil LED: Firebase bulut kayıt göstergesi
#define PIN_LED_SWEAT   12     // Sarı LED : Terleme / yüksek nem uyarısı
#define PIN_LED_IMPACT  14     // Kırmızı LED: Darbe alarmı (kilitli)
#define PIN_BUZZER      27     // Piezo Buzzer: Sesli darbe uyarısı (1800 Hz)
#define PIN_BTN_RST     4      // Reset Butonu: Darbe kilidini ve peakG değerini sıfırlar (INPUT_PULLUP)

// --- Donanım Nesneleri ---
Adafruit_SSD1306 display(128, 64, &Wire, -1); // 128x64 OLED nesnesi
Adafruit_MPU6050 mpu;                         // MPU6050 IMU nesnesi
DHT dht(PIN_DHT22, DHT22);                    // DHT22 sensör nesnesi

// --- Sistem Durum Değişkenleri ---
bool displayOK = false, microphoneOK = false, imuOK = false;
bool impactLatched = false;    // Darbe algılandığında resetlenene kadar true kalır
float peakG = 1.0f;            // Oturum boyunca görülen en yüksek ivme (g)
String token, deviceUID, sessionID;
uint32_t seq = 0, lastCapture = 0, lastAuth = 0, lastWiFiAttempt = 0;

// Bulut bilgilerinin eksiksiz girilip girilmediğini kontrol eder
bool cloudConfigured() {
  return strlen(FIREBASE_API_KEY) && strlen(FIREBASE_DATABASE_URL) &&
         strlen(DEVICE_EMAIL) && strlen(DEVICE_PASSWORD) && strlen(EXPECTED_DEVICE_UID);
}

// NTP saatinin senkronize olup olmadığını kontrol eder
bool clockReady() { return time(nullptr) > 1700000000; }

// OLED ekrana anlık sensör değerlerini ve durum mesajını yazdırır
void updateScreen(float outside, float inside, float tempC, float humPct, float gMag, const char* status) {
  if (!displayOK) return;
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println(PIKAS_PHYSICAL ? "R18 I2S/KALIBRESIZ" : "R18 SIM/dB DEGIL");
  display.printf("Dis:%.3f  Ic:%.3f\n", outside, inside);
  display.printf("T:%4.1fC  Nem:%4.1f%%\n", tempC, humPct);
  display.printf("Darbe:%4.2fg (Pk:%.1f)\n", gMag, peakG);
  display.println(status);
  display.display();
}

// Firebase Auth ile cihaz oturum jetonu (idToken) alır
bool authenticate() {
  if (!cloudConfigured() || WiFi.status() != WL_CONNECTED || !clockReady()) return false;
  WiFiClientSecure tls;
#ifdef TLS_CA
  tls.setCACert(TLS_CA);
#else
  tls.setInsecure();
#endif
  HTTPClient http; http.setTimeout(8000);
  if (!http.begin(tls, String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FIREBASE_API_KEY)) return false;
  http.addHeader("Content-Type", "application/json");
  StaticJsonDocument<512> req;
  req["email"] = DEVICE_EMAIL; req["password"] = DEVICE_PASSWORD; req["returnSecureToken"] = true;
  String body; serializeJson(req, body);
  int code = http.POST(body);
  String resp = (code == 200) ? http.getString() : "";
  http.end();
  if (code != 200) { Serial.printf("# auth HTTP %d\n", code); return false; }
  DynamicJsonDocument res(6144);
  if (deserializeJson(res, resp)) return false;
  String uid = res["localId"] | "";
  if (uid != EXPECTED_DEVICE_UID) { Serial.println("# UID mismatch"); return false; }
  token = res["idToken"].as<String>(); deviceUID = uid; lastAuth = millis();
  return token.length() > 0;
}

// R01 uyumlu telemetri kaydını (ve etkinse kask verisini) Firebase Realtime Database'e gönderir
bool uploadR01AndHelmet(JsonDocument& r01Record, float tempC, float humPct, bool sweatRisk, float gMag) {
  if (!cloudConfigured() || WiFi.status() != WL_CONNECTED || !clockReady()) return false;
  if ((token.isEmpty() || millis() - lastAuth > 3300000UL) && !authenticate()) return false;

  DynamicJsonDocument patch(4096);
  JsonObject latest = patch.createNestedObject("latest");
  latest.set(r01Record.as<JsonObject>());
  latest.remove("timestamp_ms");
  latest.createNestedObject("timestamp_ms")[".sv"] = "timestamp";

  char seqKey[16];
  snprintf(seqKey, sizeof(seqKey), "%08lu", (unsigned long)seq);
  patch["sessions/" + sessionID + "/samples/" + seqKey] = latest;

#if SEND_HELMET_NODE
  JsonObject h = patch.createNestedObject("helmet_latest");
  h["temp_c"] = tempC;
  h["humidity_pct"] = humPct;
  h["sweat_risk"] = sweatRisk;
  h["accel_g"] = gMag;
  h["peak_g"] = peakG;
  h["impact_alert"] = impactLatched;
  h.createNestedObject("timestamp_ms")[".sv"] = "timestamp";
#endif

  String body; serializeJson(patch, body);
  WiFiClientSecure tls;
#ifdef TLS_CA
  tls.setCACert(TLS_CA);
#else
  tls.setInsecure();
#endif
  HTTPClient http; http.setTimeout(8000);
  if (!http.begin(tls, String(FIREBASE_DATABASE_URL) + "/devices/" + deviceUID + ".json?auth=" + token)) return false;
  http.addHeader("Content-Type", "application/json");
  int code = http.PATCH(body);
  http.end();
  if (code == 401 || code == 403) token = "";
  return code == 200;
}

// Fiziksel modda çift INMP441 stereo I2S mikrofon sürücüsünü başlatır
void setupMicrophones() {
#if PIKAS_PHYSICAL
  i2s_config_t cfg = {};
  cfg.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);
  cfg.sample_rate = 16000;
  cfg.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  cfg.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  cfg.dma_buf_count = 4; cfg.dma_buf_len = 256; cfg.use_apll = false;
  i2s_pin_config_t pins = {};
  pins.bck_io_num = 26; pins.ws_io_num = 25;
  pins.data_out_num = I2S_PIN_NO_CHANGE; pins.data_in_num = 33;
  microphoneOK = (i2s_driver_install(I2S_NUM_0, &cfg, 0, nullptr) == ESP_OK);
  if (microphoneOK) microphoneOK = (i2s_set_pin(I2S_NUM_0, &pins) == ESP_OK);
#endif
}

// Akustik seviyeleri okur: Wokwi'de GPIO34 (Dış) ve GPIO35 (İç) potansiyometrelerden 0.0-1.0 arası değer üretir
bool captureAcoustic(float& outside, float& inside, bool& clipOutside, bool& clipInside) {
#if PIKAS_PHYSICAL
  if (!microphoneOK) return false;
  static int32_t words[4096]; size_t got = 0;
  for (int k = 0; k < 8; k++) { size_t d = 0; i2s_read(I2S_NUM_0, words, sizeof(words), &d, 0); if (!d) break; }
  if (i2s_read(I2S_NUM_0, words, sizeof(words), &got, pdMS_TO_TICKS(500)) != ESP_OK || got != sizeof(words)) return false;
  PairStats stats = rmsStereo(words, 2048);
  outside = stats.outside_rms; inside = stats.inside_rms;
  clipOutside = stats.outside_clipped; clipInside = stats.inside_clipped;
  if (outside == 0.0f || inside == 0.0f) return false;
#else
  outside = analogRead(34) / 4095.0f; // Dış mikrofon simülasyonu (0.000 - 1.000)
  inside  = analogRead(35) / 4095.0f; // İç mikrofon simülasyonu (0.000 - 1.000)
  clipOutside = false; clipInside = false;
#endif
  return true;
}

// Başlangıç kurulumu: Seri monitör, pin modları, I2C, OLED, MPU6050, DHT22 ve Wi-Fi
void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED_CLOUD, OUTPUT);
  pinMode(PIN_LED_SWEAT, OUTPUT);
  pinMode(PIN_LED_IMPACT, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_BTN_RST, INPUT_PULLUP); // Dahili pull-up direnci; basıldığında LOW okur
  analogReadResolution(12);           // 12-bit ADC (0..4095)

  // I2C veriyolunu ve sensörleri başlat
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
  displayOK = display.begin(SSD1306_SWITCHCAPVCC, 0x3c);
  imuOK = mpu.begin();
  if (imuOK) { mpu.setAccelerometerRange(MPU6050_RANGE_8_G); } // ±8g darbe aralığı
  dht.begin();

  // Rastgele oturum kimliği oluştur
  char session[32];
  snprintf(session, sizeof(session), "boot-%08lx-%08lx", (unsigned long)esp_random(), (unsigned long)esp_random());
  sessionID = session;
  deviceUID = strlen(EXPECTED_DEVICE_UID) ? EXPECTED_DEVICE_UID : "offline-demo";

  setupMicrophones();
  updateScreen(0, 0, 31.5, 58.0, 1.0, cloudConfigured() ? "WiFi bekleniyor" : "YEREL R18 DEMO");
  if (cloudConfigured()) {
    WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    configTime(0, 0, "pool.ntp.org", "time.google.com");
  }
  Serial.println("# PIKAS R18 (R01 uyumlu + Darbe/Terleme): no SPL, uncalibrated or synthetic only.");
}

// Ana döngü: Reset kontrolü + her 2 saniyede sensör okuma, alarm değerlendirme ve telemetri
void loop() {
  // 1) Reset butonuna basıldıysa darbe alarm kilidini ve buzzer'ı sıfırla
  if (digitalRead(PIN_BTN_RST) == LOW) {
    impactLatched = false;
    peakG = 1.0f;
    noTone(PIN_BUZZER);
  }

  // 2) Bulut yapılandırıldıysa Wi-Fi kopmalarında 15 saniyede bir yeniden bağlanmayı dene
  if (cloudConfigured() && WiFi.status() != WL_CONNECTED && millis() - lastWiFiAttempt > 15000) {
    lastWiFiAttempt = millis(); WiFi.disconnect(); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }

  // 3) 2000 ms (2 saniye) örnekleme aralığı
  if (millis() - lastCapture < 2000) { delay(5); return; }
  lastCapture = millis();

  // 4) Dış ve iç akustik seviyeleri oku
  float outside = 0, inside = 0; bool clipOutside = false, clipInside = false;
  if (!captureAcoustic(outside, inside, clipOutside, clipInside)) {
    updateScreen(0, 0, 0, 0, 0, "I2S OKUMA HATASI");
    return;
  }

  // 5) DHT22 sıcaklık ve nem değerlerini oku; terleme riskini kontrol et (>= 33°C veya >= %70 RH)
  float tempC = dht.readTemperature(); if (isnan(tempC)) tempC = 31.5f;
  float humPct = dht.readHumidity();   if (isnan(humPct)) humPct = 58.0f;
  bool sweatRisk = (tempC >= 33.0f) || (humPct >= 70.0f);

  // 6) MPU6050 3 eksenli ivme büyüklüğünü (g) hesapla; >= 2.8g ise darbe alarmını kilitle
  float gMag = 1.0f;
  if (imuOK) {
    sensors_event_t a, g, tm;
    if (mpu.getEvent(&a, &g, &tm)) {
      gMag = sqrtf(powf(a.acceleration.x/9.81f,2) + powf(a.acceleration.y/9.81f,2) + powf(a.acceleration.z/9.81f,2));
      if (gMag > peakG) peakG = gMag;
      if (gMag >= 2.8f) impactLatched = true;
    }
  }

  // 7) R01 şemasına uyumlu JSON telemetri paketini hazırla ve Seri Monitör'e yazdır
  ++seq;
  StaticJsonDocument<1024> record;
  record["schemaVersion"] = 1;
  record["device_uid"] = deviceUID;
  record["session_id"] = sessionID;
  record["seq"] = seq;
  record["timestamp_ms"] = clockReady() ? (uint64_t)time(nullptr) * 1000ULL : 0ULL;
  record["capture_uptime_ms"] = lastCapture;
  record["source"] = PIKAS_PHYSICAL ? "physical_uncalibrated" : "simulation";
  record["calibrated"] = false;
  record["calibration_id"] = "";
  record["rms_inside"] = inside;
  record["rms_outside"] = outside;
  record["sample_count"] = PIKAS_PHYSICAL ? 2048 : 0;
  record["sample_rate_hz"] = PIKAS_PHYSICAL ? 16000 : 0;
  record["paired_window"] = bool(PIKAS_PHYSICAL);
  record["clipped_inside"] = clipInside;
  record["clipped_outside"] = clipOutside;

  serializeJson(record, Serial);
  Serial.printf(" | T=%.1fC RH=%.1f%% G=%.2fg %s\n", tempC, humPct, gMag, impactLatched ? "DARBE!" : (sweatRisk ? "TER" : "OK"));

  // 8) Bulut kaydı + LED ve Buzzer çıkışlarını güncelle
  bool saved = uploadR01AndHelmet(record, tempC, humPct, sweatRisk, gMag);
  digitalWrite(PIN_LED_CLOUD, saved ? HIGH : LOW);         // Yeşil LED
  digitalWrite(PIN_LED_SWEAT, sweatRisk ? HIGH : LOW);     // Sarı LED
  digitalWrite(PIN_LED_IMPACT, impactLatched ? HIGH : LOW); // Kırmızı LED
  if (impactLatched) tone(PIN_BUZZER, 1800, 150); else noTone(PIN_BUZZER);

  // 9) OLED ekranı güncel durumla yenile
  const char* st = impactLatched ? "ALARM: DARBE!" : (sweatRisk ? "UYARI: TERLEME" : (saved ? "BULUTA KAYDEDILDI" : "YEREL R18 DEMO"));
  updateScreen(outside, inside, tempC, humPct, gMag, st);
}
