#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <time.h>
#include "measurement.h"
#include "tls_ca.h"
#if __has_include("secrets.h")
#include "secrets.h"
#else
#include "secrets.example.h"
#endif
#ifndef PIKAS_PHYSICAL
#define PIKAS_PHYSICAL 0
#endif
#if PIKAS_PHYSICAL
#include <driver/i2s.h>
#endif
Adafruit_SSD1306 display(128,64,&Wire,-1);
bool displayOK=false, microphoneOK=false;
String token, deviceUID, sessionID;
uint32_t seq=0, lastCapture=0, lastAuth=0, lastWiFiAttempt=0;
bool cloudConfigured() { return strlen(FIREBASE_API_KEY) && strlen(FIREBASE_DATABASE_URL) && strlen(DEVICE_EMAIL) && strlen(DEVICE_PASSWORD) && strlen(EXPECTED_DEVICE_UID); }
bool clockReady() { return time(nullptr)>1700000000; }
void screen(float outside, float inside, const char* status) {
  if(!displayOK) return;
  display.clearDisplay(); display.setTextSize(1); display.setTextColor(SSD1306_WHITE); display.setCursor(0,0);
  display.println(PIKAS_PHYSICAL ? "I2S / KALIBRESIZ" : "SIM / dB DEGIL");
  display.print("Dis: "); display.println(outside,4); display.print("Ic:  "); display.println(inside,4);
  display.println(status); display.display();
}
bool authenticate() {
  if(!cloudConfigured() || WiFi.status()!=WL_CONNECTED || !clockReady()) return false;
  WiFiClientSecure tls; tls.setCACert(TLS_CA); HTTPClient http; http.setTimeout(8000);
  if(!http.begin(tls, String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=")+FIREBASE_API_KEY)) return false;
  http.addHeader("Content-Type","application/json");
  StaticJsonDocument<512> request; request["email"]=DEVICE_EMAIL; request["password"]=DEVICE_PASSWORD; request["returnSecureToken"]=true;
  String body; serializeJson(request,body); int code=http.POST(body);
  String response=code==200 ? http.getString() : ""; http.end();
  if(code!=200) { Serial.printf("# auth HTTP %d; no credentials printed\n",code); return false; }
  DynamicJsonDocument result(6144);
  if(deserializeJson(result,response)) return false;
  String uid=result["localId"] | "";
  if(uid!=EXPECTED_DEVICE_UID) { Serial.println("# UID mismatch; cloud disabled for this attempt"); return false; }
  token=result["idToken"].as<String>(); deviceUID=uid; lastAuth=millis(); return token.length()>0;
}
bool upload(JsonDocument& record) {
  if(!cloudConfigured() || WiFi.status()!=WL_CONNECTED || !clockReady()) return false;
  if((token.isEmpty() || millis()-lastAuth>3300000UL) && !authenticate()) return false;
  DynamicJsonDocument patch(4096);
  JsonObject latest=patch.createNestedObject("latest"); latest.set(record.as<JsonObject>());
  latest.remove("timestamp_ms"); latest.createNestedObject("timestamp_ms")[".sv"]="timestamp";
  char seqKey[16]; snprintf(seqKey,sizeof(seqKey),"%08lu",(unsigned long)seq);
  String path="sessions/"+sessionID+"/samples/"+seqKey;
  patch[path]=latest;
  String body; serializeJson(patch,body);
  WiFiClientSecure tls; tls.setCACert(TLS_CA); HTTPClient http; http.setTimeout(8000);
  if(!http.begin(tls,String(FIREBASE_DATABASE_URL)+"/devices/"+deviceUID+".json?auth="+token)) return false;
  http.addHeader("Content-Type","application/json"); int code=http.PATCH(body); http.end();
  if(code==401 || code==403) token="";
  if(code!=200) Serial.printf("# upload HTTP %d; frame not saved to cloud\n",code);
  return code==200;
}
void setupMicrophones() {
#if PIKAS_PHYSICAL
  i2s_config_t cfg={}; cfg.mode=(i2s_mode_t)(I2S_MODE_MASTER|I2S_MODE_RX); cfg.sample_rate=16000;
  cfg.bits_per_sample=I2S_BITS_PER_SAMPLE_32BIT; cfg.channel_format=I2S_CHANNEL_FMT_RIGHT_LEFT;
  cfg.communication_format=I2S_COMM_FORMAT_STAND_I2S; cfg.intr_alloc_flags=ESP_INTR_FLAG_LEVEL1;
  cfg.dma_buf_count=4; cfg.dma_buf_len=256; cfg.use_apll=false;
  i2s_pin_config_t pins={}; pins.bck_io_num=26; pins.ws_io_num=25; pins.data_out_num=I2S_PIN_NO_CHANGE; pins.data_in_num=33;
  microphoneOK=i2s_driver_install(I2S_NUM_0,&cfg,0,nullptr)==ESP_OK;
  if(microphoneOK) microphoneOK=i2s_set_pin(I2S_NUM_0,&pins)==ESP_OK;
#endif
}
bool capture(float& outside,float& inside,bool& clipOutside,bool& clipInside) {
#if PIKAS_PHYSICAL
  if(!microphoneOK) return false;
  static int32_t words[4096]; size_t got=0;
  // Drop old queued windows after network activity. This is periodic capture, not continuous recording.
  for(int k=0;k<8;k++) { size_t discarded=0; i2s_read(I2S_NUM_0,words,sizeof(words),&discarded,0); if(!discarded) break; }
  if(i2s_read(I2S_NUM_0,words,sizeof(words),&got,pdMS_TO_TICKS(500))!=ESP_OK || got!=sizeof(words)) return false;
  PairStats stats=rmsStereo(words,2048); outside=stats.outside_rms; inside=stats.inside_rms;
  clipOutside=stats.outside_clipped; clipInside=stats.inside_clipped;
  // A constant/zero channel usually means a disconnected or misconfigured digital microphone.
  if(outside==0.0f || inside==0.0f) return false;
#else
  outside=analogRead(34)/4095.0f; inside=analogRead(35)/4095.0f; clipOutside=false; clipInside=false;
#endif
  return true;
}
void setup() {
  Serial.begin(115200); pinMode(13,OUTPUT); digitalWrite(13,LOW); analogReadResolution(12);
  Wire.begin(21,22); displayOK=display.begin(SSD1306_SWITCHCAPVCC,0x3c);
  char session[32]; snprintf(session,sizeof(session),"boot-%08lx-%08lx",(unsigned long)esp_random(),(unsigned long)esp_random()); sessionID=session;
  deviceUID=strlen(EXPECTED_DEVICE_UID) ? EXPECTED_DEVICE_UID : "offline-demo";
  setupMicrophones(); screen(0,0,cloudConfigured()?"WiFi bekleniyor":"YEREL DEMO");
  if(cloudConfigured()) { WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID,WIFI_PASSWORD); configTime(0,0,"pool.ntp.org","time.google.com"); }
  Serial.println("# PIKAS R01: no SPL, no raw audio, uncalibrated or synthetic only.");
}
void loop() {
  if(cloudConfigured() && WiFi.status()!=WL_CONNECTED && millis()-lastWiFiAttempt>15000) { lastWiFiAttempt=millis(); WiFi.disconnect(); WiFi.begin(WIFI_SSID,WIFI_PASSWORD); }
  if(millis()-lastCapture<2000) { delay(5); return; } lastCapture=millis();
  float outside=0, inside=0; bool clipOutside=false, clipInside=false;
  if(!capture(outside,inside,clipOutside,clipInside)) { screen(0,0,"I2S OKUMA HATASI"); Serial.println("# I2S incomplete capture; no new sample"); return; }
  ++seq; StaticJsonDocument<1024> record;
  record["schemaVersion"]=1; record["device_uid"]=deviceUID; record["session_id"]=sessionID; record["seq"]=seq;
  record["timestamp_ms"]=clockReady() ? (uint64_t)time(nullptr)*1000ULL : 0ULL;
  record["capture_uptime_ms"]=lastCapture;
  record["source"]=PIKAS_PHYSICAL ? "physical_uncalibrated" : "simulation";
  record["calibrated"]=false; record["calibration_id"]="";
  record["rms_inside"]=inside; record["rms_outside"]=outside;
  record["sample_count"]=PIKAS_PHYSICAL ? 2048 : 0; record["sample_rate_hz"]=PIKAS_PHYSICAL ? 16000 : 0;
  record["paired_window"]=bool(PIKAS_PHYSICAL); record["clipped_inside"]=clipInside; record["clipped_outside"]=clipOutside;
  serializeJson(record,Serial); Serial.println();
  bool saved=upload(record); digitalWrite(13,saved?HIGH:LOW);
  screen(outside,inside,saved ? "BULUTA KAYDEDILDI" : (cloudConfigured()?"YEREL / BULUT YOK":"YEREL DEMO"));
}
