  #include <Arduino.h>
#include <ETH.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <MQTT.h>
#include <ArduinoJson.h>
#include <ModbusMaster.h>
#include <Preferences.h>
#include <time.h>
#include <math.h>
#include <string.h>

// Existing primary broker (TLS by default). Primary MQTT credentials are in NVS.
const char* MQTT_HOST = "139-59-217-239.sslip.io";
constexpr uint16_t DEFAULT_MQTT_PORT = 8883;

// Second broker: DIU LAN MQTT. Settings can be changed via Serial Monitor / NVS.
// Intentionally no password in source code: provision it with SET_DIU_PASSWORD.
const char* DEFAULT_DIU_MQTT_HOST = "192.168.43.108";
constexpr uint16_t DEFAULT_DIU_MQTT_PORT = 1883;
const char* DEFAULT_DIU_MQTT_USER = "diu_device";
const char* DEFAULT_DIU_TOPIC = "diu/energy/device1/telemetry";

const char* ISRG_ROOT_X1 = R"PEM(-----BEGIN CERTIFICATE-----
MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw
TzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh
cmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4
WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu
ZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY
MTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc
h77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+
0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U
A5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW
T8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH
B5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC
B5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv
KBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn
OlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn
jh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw
qHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI
rU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV
HRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq
hkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL
ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ
3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK
NFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5
ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur
TkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC
jNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc
oyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq
4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA
mRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d
emyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=
-----END CERTIFICATE-----
)PEM";
//RS485
constexpr uint8_t  METER_SLAVE_ID = 1;
constexpr uint32_t METER_BAUD = 19200;
constexpr uint32_t METER_SERIAL_MODE = SERIAL_8E1;
constexpr int8_t UART_TX_PIN = 17;   // WT32-ETH01 IO17 (TXD2) -> converter RXD/DI
constexpr int8_t UART_RX_PIN = 5;    // WT32-ETH01 IO5  (RXD2) <- converter TXD/RO
// If the meter never replies, try the swapped TX/RX pin order on the next cycle; locked after the first reply.
constexpr bool AUTO_DETECT_RS485_PINS = true;
constexpr int16_t MODBUS_REGISTER_OFFSET = -1;
constexpr bool SWAP_16BIT_WORDS = false;
//REGISTER MAP
constexpr bool READ_UNVERIFIED_FOR_DIAGNOSTICS = true;
constexpr bool MAP_LL_VERIFIED      = true;
constexpr bool MAP_LN_VERIFIED      = true;
constexpr bool MAP_CURRENT_VERIFIED = true;
constexpr bool MAP_POWER_VERIFIED   = true;
constexpr bool MAP_PF_VERIFIED      = true;
constexpr bool MAP_HZ_VERIFIED      = true;
constexpr bool MAP_KWH_VERIFIED     = true;
constexpr uint16_t REG_LL      = 3020;
constexpr uint16_t REG_LN      = 3028;
constexpr uint16_t REG_CURRENT = 3000;
constexpr uint16_t REG_KW      = 3054;
constexpr uint16_t REG_PF      = 3078;
constexpr uint16_t REG_HZ      = 3110;
constexpr uint16_t REG_KWH     = 2700;
//delay
constexpr uint32_t SAMPLE_EVERY_MS       = 30000;
constexpr uint32_t MQTT_RETRY_EVERY_MS   = 10000;
constexpr uint16_t MODBUS_GROUP_GAP_MS   = 80;
constexpr long BANGLADESH_OFFSET_SECONDS = 6L * 3600L;

HardwareSerial MeterUART(2);
ModbusMaster meter;
// Independent transports and MQTT sessions for BOTH brokers.
WiFiClient plaintextTransport;
WiFiClientSecure secureTransport;
MQTTClient mqttClient(512, 2048);        // PRIMARY: existing broker
WiFiClient diuTransport;
MQTTClient diuMqttClient(512, 2048);     // SECONDARY: DIU LAN broker
Preferences prefs;
volatile bool ethLinkUp = false;
volatile bool ethHasIp = false;
String deviceId;
String mqttPassword;
String mqttHost;
String telemetryTopic;
String statusTopic;
uint16_t mqttPort = DEFAULT_MQTT_PORT;
// Secondary broker settings persisted separately to preserve primary credentials.
String diuHost, diuUsername, diuPassword, diuTopic, diuClientId;
uint16_t diuPort = DEFAULT_DIU_MQTT_PORT;
bool gSawMeterReply = false;
bool meterPinsSwapped = false;
bool meterPinsLocked = false;
String serialLine;

uint32_t lastSampleAt = 0;
uint32_t lastMqttTryAt = 0;
uint32_t lastDiuMqttTryAt = 0;
uint32_t sequenceCounter = 0;
uint32_t bootNonce = 0;
bool clockConfigured = false;
bool forceImmediateSample = false;

struct MeterSample {
  float ll[3], ln[3], current[3], powerKW[4], pfRaw[4];
  float hz, importedKWh;
  bool okLL, okLN, okI, okP, okPF, okHz, okKWh;
  bool anyResponse;
};

void initSample(MeterSample& s) {
  for (int i=0; i<3; ++i) {
    s.ll[i] = s.ln[i] = s.current[i] = NAN;
  }
  for (int i=0; i<4; ++i) {
    s.powerKW[i] = s.pfRaw[i] = NAN;
  }
  s.hz = s.importedKWh = NAN;
  s.okLL = s.okLN = s.okI = s.okP = s.okPF = s.okHz = s.okKWh = false;
  s.anyResponse = false;
}

float readSwappedFloat(uint16_t word0, uint16_t word1) {
  uint32_t bits = SWAP_16BIT_WORDS
    ? (uint32_t(word1) << 16) | word0
    : (uint32_t(word0) << 16) | word1;
  static_assert(sizeof(float) == sizeof(uint32_t), "Float32 required");
  float out;
  memcpy(&out, &bits, sizeof(out));
  return out;
}

bool inRange(float v, float lo, float hi) {
  return isfinite(v) && v >= lo && v <= hi;
}

bool readFloatBlock(const char* name, bool mappingVerified, uint16_t label,
                    uint8_t count, float* dst, float lo, float hi) {
  if (!mappingVerified && !READ_UNVERIFIED_FOR_DIAGNOSTICS) {
    Serial.printf("[MAP] %-7s disabled until verified in ModScan32\n", name);
    return false;
  }
  int32_t wireAddress = int32_t(label) + MODBUS_REGISTER_OFFSET;
  if (wireAddress < 0 || count < 1 || count > 20) return false;

  meter.clearResponseBuffer();
  uint8_t status = meter.readHoldingRegisters(uint16_t(wireAddress), count*2);
  if (status == meter.ku8MBSuccess || (status >= 1 && status <= 11)) {
    gSawMeterReply = true;
  }
  if (status != meter.ku8MBSuccess) {
    Serial.printf("[MODBUS] %-7s label=%u wire=%ld failed 0x%02X\n",
                  name, label, (long)wireAddress, status);
    return false;
  }

  bool groupOK = mappingVerified;
  for (uint8_t i=0; i<count; ++i) {
    uint16_t a = meter.getResponseBuffer(2*i);
    uint16_t b = meter.getResponseBuffer(2*i + 1);
    float f = readSwappedFloat(a, b);
    bool valid = inRange(f, lo, hi);
    dst[i] = (mappingVerified && valid) ? f : NAN;
    groupOK &= valid;
    Serial.printf("[%s] %-7s +%u raw=%04X %04X decoded=%.6f%s\n",
                  mappingVerified ? "MODBUS" : "CANDIDATE",
                  name, unsigned(2*i), a, b, f,
                  !valid ? "  INVALID" : (mappingVerified ? "" : "  VERIFY ON METER LCD"));
  }
  return groupOK;
}

float pf4qToIec(float raw) {
  if (!inRange(raw, -2.0f, 2.0f)) return NAN;
  if (raw > 1.0f)  return 2.0f - raw;
  if (raw < -1.0f) return -2.0f - raw;
  return raw;
}

MeterSample sampleMeter() {
  MeterSample s;
  initSample(s);
  gSawMeterReply = false;
  s.okLL  = readFloatBlock("VLL", MAP_LL_VERIFIED, REG_LL, 3, s.ll, 0, 650);
  delay(MODBUS_GROUP_GAP_MS);
  s.okLN  = readFloatBlock("VLN", MAP_LN_VERIFIED, REG_LN, 3, s.ln, 0, 400);
  delay(MODBUS_GROUP_GAP_MS);
  s.okI   = readFloatBlock("AMPS", MAP_CURRENT_VERIFIED, REG_CURRENT, 3, s.current, 0, 100);
  delay(MODBUS_GROUP_GAP_MS);
  s.okP   = readFloatBlock("KW", MAP_POWER_VERIFIED, REG_KW, 4, s.powerKW, -100, 100);
  delay(MODBUS_GROUP_GAP_MS);
  s.okPF  = readFloatBlock("PF", MAP_PF_VERIFIED, REG_PF, 4, s.pfRaw, -2, 2);
  delay(MODBUS_GROUP_GAP_MS);
  s.okHz  = readFloatBlock("HZ", MAP_HZ_VERIFIED, REG_HZ, 1, &s.hz, 40, 70);
  delay(MODBUS_GROUP_GAP_MS);
  s.okKWh = readFloatBlock("KWH", MAP_KWH_VERIFIED, REG_KWH, 1, &s.importedKWh, 0, 1e9f);
  s.anyResponse = gSawMeterReply;
  return s;
}

void addFloatOrNull(JsonArray arr, float x) {
  if (isfinite(x)) arr.add(x);
  else arr.add(nullptr);
}

void putFloatOrNull(JsonDocument& doc, const char* key, float x) {
  if (isfinite(x)) doc[key] = x;
  else doc[key] = nullptr;
}

bool isClockSynced() {
  return time(nullptr) > 1735689600;
}

void fillTime(JsonDocument& doc) {
  doc["timestamp_synced"] = isClockSynced();
  doc["epoch"] = isClockSynced() ? (uint32_t)time(nullptr) : 0;
  if (!isClockSynced()) {
    doc["timestamp_utc"] = nullptr;
    doc["timestamp_bdt"] = nullptr;
    return;
  }
  time_t utc = time(nullptr);
  struct tm utcTM;
  gmtime_r(&utc, &utcTM);
  char utcText[28];
  strftime(utcText, sizeof(utcText), "%Y-%m-%dT%H:%M:%SZ", &utcTM);
  doc["timestamp_utc"] = utcText;

  time_t bdt = utc + BANGLADESH_OFFSET_SECONDS;
  struct tm bdtTM;
  gmtime_r(&bdt, &bdtTM);
  char bdtText[32];
  strftime(bdtText, sizeof(bdtText), "%Y-%m-%dT%H:%M:%S+06:00", &bdtTM);
  doc["timestamp_bdt"] = bdtText;
}

float avgValid(const float* v, uint8_t n) {
  float sum = 0.0f;
  uint8_t k = 0;
  for (uint8_t i = 0; i < n; ++i) {
    if (isfinite(v[i])) { sum += v[i]; ++k; }
  }
  return k ? sum / k : NAN;
}

float powerForServer(float kw) {
  if (!isfinite(kw)) return NAN;
  if (kw < 0.0f && kw > -0.005f) return 0.0f;
  return kw >= 0.0f ? kw : NAN;
}

String encodeSample(const MeterSample& s) {
  JsonDocument doc;
  doc["schema_version"]    = 1;
  doc["device_id"]         = deviceId;
  doc["meter_model"]       = "Schneider PM2130D";
  doc["protocol"]          = "modbus_rtu";
  doc["meter_slave_id"]    = METER_SLAVE_ID;
  doc["ct_primary_a"]      = 60;
  doc["ct_secondary_a"]    = 5;
  doc["uptime_ms"]         = millis();
  doc["sample_id"]         = deviceId + "-" + String(bootNonce, HEX) + "-" + String(++sequenceCounter);
  fillTime(doc);
  const bool allGroupsOK = s.okLL && s.okLN && s.okI && s.okP && s.okPF && s.okHz && s.okKWh;

  doc["st"] = !s.anyResponse ? "no_response" : (allGroupsOK ? "ok" : "partial");

  JsonArray ll = doc["voltage_ll_v"].to<JsonArray>();
  JsonArray ln = doc["voltage_ln_v"].to<JsonArray>();
  JsonArray ii = doc["phase_current_a"].to<JsonArray>();
  JsonArray pp = doc["phase_power_kw"].to<JsonArray>();
  JsonArray pf = doc["phase_pf_iec"].to<JsonArray>();
  for (uint8_t i=0; i<3; ++i) {
    addFloatOrNull(ll, s.ll[i]);
    addFloatOrNull(ln, s.ln[i]);
    addFloatOrNull(ii, s.current[i]);
    addFloatOrNull(pp, s.powerKW[i]);
    addFloatOrNull(pf, pf4qToIec(s.pfRaw[i]));
  }
  putFloatOrNull(doc, "total_power_kw", s.powerKW[3]);
  putFloatOrNull(doc, "total_pf_iec", pf4qToIec(s.pfRaw[3]));
  putFloatOrNull(doc, "frequency_hz", s.hz);
  putFloatOrNull(doc, "import_energy_kwh", s.importedKWh);

  JsonObject q = doc["quality"].to<JsonObject>();
  q["voltage_ll_ok"] = s.okLL;
  q["voltage_ln_ok"] = s.okLN;
  q["current_ok"] = s.okI;
  q["power_ok"] = s.okP;
  q["power_factor_ok"] = s.okPF;
  q["frequency_ok"] = s.okHz;
  q["kwh_ok"] = s.okKWh;
  q["partial"] = !(s.okLL && s.okLN && s.okI && s.okP && s.okPF && s.okHz && s.okKWh);

  JsonObject verified = doc["map_verified"].to<JsonObject>();
  verified["voltage_ll"] = MAP_LL_VERIFIED;
  verified["voltage_ln"] = MAP_LN_VERIFIED;
  verified["current"] = MAP_CURRENT_VERIFIED;
  verified["power"] = MAP_POWER_VERIFIED;
  verified["power_factor"] = MAP_PF_VERIFIED;
  verified["frequency"] = MAP_HZ_VERIFIED;
  verified["import_energy"] = MAP_KWH_VERIFIED;

  float vAvg = avgValid(s.ln, 3);
  float iAvg = avgValid(s.current, 3);
  float pTot = powerForServer(s.powerKW[3]);
  putFloatOrNull(doc, "voltage", vAvg);
  putFloatOrNull(doc, "current", iAvg);
  putFloatOrNull(doc, "power", pTot);
  putFloatOrNull(doc, "energy", s.importedKWh);

  const char* vKey[3] = {"voltage_1", "voltage_2", "voltage_3"};
  const char* iKey[3] = {"current_1", "current_2", "current_3"};
  const char* pKey[3] = {"power_1", "power_2", "power_3"};
  for (uint8_t i = 0; i < 3; ++i) {
    putFloatOrNull(doc, vKey[i], s.ln[i]);
    putFloatOrNull(doc, iKey[i], s.current[i]);
    putFloatOrNull(doc, pKey[i], powerForServer(s.powerKW[i]));
  }

  if (!isfinite(vAvg))          Serial.println("[MEASUREMENT] voltage unavailable");
  if (!isfinite(iAvg))          Serial.println("[MEASUREMENT] current unavailable");
  if (!isfinite(pTot))          Serial.println("[MEASUREMENT] total power unavailable/negative; verify import/export interpretation");
  if (!isfinite(s.importedKWh)) Serial.println("[MEASUREMENT] energy (kWh) unavailable");

  String json;
  serializeJson(doc, json);
  return json;
}

void onEthEvent(arduino_event_id_t event, arduino_event_info_t info) {
  switch (event) {
    case ARDUINO_EVENT_ETH_START:
      ETH.setHostname("pm2130d-gateway");
      Serial.println("[ETH] PHY started.");
      break;
    case ARDUINO_EVENT_ETH_CONNECTED:
      ethLinkUp = true;
      Serial.println("[ETH] Link up.");
      break;
    case ARDUINO_EVENT_ETH_GOT_IP:
      ethHasIp = true;
      Serial.printf("[ETH] DHCP assigned IP=%s gw=%s dns=%s %uMbps %s-duplex\n",
                    ETH.localIP().toString().c_str(), ETH.gatewayIP().toString().c_str(),
                    ETH.dnsIP().toString().c_str(), ETH.linkSpeed(),
                    ETH.fullDuplex() ? "full" : "half");
      break;
    case ARDUINO_EVENT_ETH_LOST_IP:
      ethHasIp = false;
      Serial.println("[ETH] Lost IP address.");
      break;
    case ARDUINO_EVENT_ETH_DISCONNECTED:
      ethLinkUp = false;
      ethHasIp = false;
      Serial.println("[ETH] Link down.");
      break;
    default: break;
  }
}

bool validDeviceId(const String& v) {
  // Require at least 2 characters to reject accidental single-letter typos like "d".
  if (v.length() < 2 || v.length() > 48) return false;
  for (size_t i = 0; i < v.length(); ++i) {
    char c = v[i];
    if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
          (c >= '0' && c <= '9') || c == '-' || c == '_')) return false;
  }
  return true;
}

void loadConfig() {
  prefs.begin("powernet", false);
  deviceId = prefs.getString("device_id", "");
  mqttPassword = prefs.getString("mqtt_pwd", "");
  mqttHost = prefs.getString("mqtt_host", MQTT_HOST);
  if (mqttHost.length() == 0) mqttHost = MQTT_HOST;
  meterPinsSwapped = prefs.getBool("rs485_swap", false);
  mqttPort = prefs.getUShort("mqtt_port", DEFAULT_MQTT_PORT);
  if (mqttPort != 8883 && mqttPort != 1883) {
    Serial.println("[CONFIG] Unsupported stored port; reverting to 8883.");
    mqttPort = DEFAULT_MQTT_PORT;
  }
  telemetryTopic = String("device/") + deviceId + "/telemetry";
  statusTopic = String("device/") + deviceId + "/status";

  diuHost = prefs.getString("diu_host", DEFAULT_DIU_MQTT_HOST);
  diuUsername = prefs.getString("diu_user", DEFAULT_DIU_MQTT_USER);
  diuPassword = prefs.getString("diu_pwd", "");
  diuTopic = prefs.getString("diu_topic", DEFAULT_DIU_TOPIC);
  diuPort = prefs.getUShort("diu_port", DEFAULT_DIU_MQTT_PORT);
  if (diuHost.isEmpty()) diuHost = DEFAULT_DIU_MQTT_HOST;
  if (diuUsername.isEmpty()) diuUsername = DEFAULT_DIU_MQTT_USER;
  if (diuTopic.isEmpty()) diuTopic = DEFAULT_DIU_TOPIC;
  if (diuPort == 0) diuPort = DEFAULT_DIU_MQTT_PORT;

  // Append lower 24 bits of eFuse MAC so two boards never collide on the DIU broker.
  uint32_t macLow = (uint32_t)(ESP.getEfuseMac() & 0xFFFFFFULL);
  char macSuffix[8];
  snprintf(macSuffix, sizeof(macSuffix), "%06lX", (unsigned long)macLow);
  diuClientId = String("diu_") + (validDeviceId(deviceId) ? deviceId : "unprovisioned") + "_" + macSuffix;
}

void beginMeterUart() {
  const int8_t rx = meterPinsSwapped ? UART_TX_PIN : UART_RX_PIN;
  const int8_t tx = meterPinsSwapped ? UART_RX_PIN : UART_TX_PIN;
  MeterUART.end();
  MeterUART.begin(METER_BAUD, METER_SERIAL_MODE, rx, tx);
  Serial.printf("[MODBUS] Slave=%u baud=%lu 8E1 TX=IO%d RX=IO%d offset=%d swap=%d%s\n",
                METER_SLAVE_ID, (unsigned long)METER_BAUD, tx, rx,
                MODBUS_REGISTER_OFFSET, (int)SWAP_16BIT_WORDS,
                meterPinsSwapped ? " (pins swapped)" : "");
}

void tuneMeterPins(bool gotReply) {
  if (!AUTO_DETECT_RS485_PINS || meterPinsLocked) return;
  if (gotReply) {
    meterPinsLocked = true;
    if (prefs.getBool("rs485_swap", false) != meterPinsSwapped) prefs.putBool("rs485_swap", meterPinsSwapped);
    Serial.printf("[MODBUS] Meter replied; RS-485 pin order locked (%s).\n",
                  meterPinsSwapped ? "swapped" : "default");
    return;
  }
  meterPinsSwapped = !meterPinsSwapped;
  Serial.println("[MODBUS] No meter reply; trying the opposite TX/RX pin order next cycle.");
  beginMeterUart();
}

void printConfigSummary() {
  Serial.printf("[CONFIG] MQTT host: %s\n", mqttHost.c_str());
  Serial.printf("[CONFIG] MQTT port: %u (%s)\n", mqttPort,
                mqttPort == 8883 ? "verified TLS" : "PLAINTEXT - TEST ONLY");
  Serial.printf("[CONFIG] Device ID / username / client ID: %s\n",
                deviceId.length() ? deviceId.c_str() : "<NOT SET>");
  Serial.printf("[CONFIG] MQTT password: %s\n", mqttPassword.length() ? "SET (hidden)" : "NOT SET");
  Serial.printf("[CONFIG] Network: Ethernet (LAN8720), link=%s ip=%s\n",
                ethLinkUp ? "up" : "down", ETH.localIP().toString().c_str());
  Serial.printf("[CONFIG] Telemetry topic: %s\n", telemetryTopic.c_str());
  Serial.printf("[CONFIG] Status topic: %s\n", statusTopic.c_str());
  Serial.printf("[CONFIG] DIU MQTT: %s:%u (PLAINTEXT MQTT)\n", diuHost.c_str(), diuPort);
  Serial.printf("[CONFIG] DIU username: %s; client ID: %s\n", diuUsername.c_str(), diuClientId.c_str());
  Serial.printf("[CONFIG] DIU password: %s\n", diuPassword.isEmpty() ? "NOT SET" : "SET (hidden)");
  Serial.printf("[CONFIG] DIU topic: %s\n", diuTopic.c_str());
  Serial.printf("[CONFIG] PRIMARY connected=%s; DIU connected=%s\n",
                mqttClient.connected() ? "yes" : "no", diuMqttClient.connected() ? "yes" : "no");
}

void printProvisionHelp() {
  Serial.println("[CONFIG] Commands (Serial Monitor: 115200 baud; line ending NEWLINE):");
  Serial.println("  SHOW_CONFIG");
  Serial.println("  TEST_SEND                         (sample & publish to both brokers immediately)");
  Serial.println("  SET_ID <gateway-id>               (2-48 chars; also primary MQTT username & client ID)");
  Serial.println("  SET_MQTT_PASSWORD <secret>        (will not be echoed by firmware)");
  Serial.println("  SET_MQTT_HOST <DNS name>          (for future domain changes)");
  Serial.println("  SET_MQTT_PORT 8883                (TLS; default)");
  Serial.println("  SET_MQTT_PORT 1883                (unencrypted; test only)");
  Serial.println("  SET_DIU_PASSWORD <secret>         (required to enable DIU broker)");
  Serial.println("  SET_DIU_HOST <IP-or-DNS>          (default: 192.168.43.108)");
  Serial.println("  SET_DIU_PORT <1..65535>           (default: 1883)");
  Serial.println("  SET_DIU_USERNAME <username>       (default: diu_device)");
  Serial.println("  SET_DIU_TOPIC <publish-topic>     (default: diu/energy/device1/telemetry)");
  Serial.println("[CONFIG] Each successful SET is saved in NVS and restarts the device.");
}

void handleSerialCommand(String cmd) {
  cmd.trim();
  if (!cmd.length()) return;
  if (cmd == "SHOW_CONFIG") { printConfigSummary(); return; }
  if (cmd == "HELP") { printProvisionHelp(); return; }
  if (cmd == "TEST_SEND") {
    forceImmediateSample = true;
    Serial.println("[GATE] Immediate sample & dual-broker publish requested.");
    return;
  }
  int pos = cmd.indexOf(' ');
  String key = pos >= 0 ? cmd.substring(0, pos) : cmd;
  String value = pos >= 0 ? cmd.substring(pos + 1) : String("");
  value.trim();
  bool saved = false;
  if (key == "SET_ID") {
    if (!validDeviceId(value)) {
      Serial.println("[CONFIG] Invalid ID (2-48 chars: A-Z, a-z, 0-9, _, -)."); return;
    }
    saved = prefs.putString("device_id", value) > 0;
    if (saved) Serial.printf("[CONFIG] Saved device_id=%s\n", value.c_str());
  } else if (key == "SET_MQTT_PASSWORD") {
    if (value.length() < 1 || value.length() > 160) {
      Serial.println("[CONFIG] MQTT password must be 1-160 characters."); return;
    }
    saved = prefs.putString("mqtt_pwd", value) > 0;
    if (saved) Serial.println("[CONFIG] Saved mqtt_pwd (hidden)");
  } else if (key == "SET_MQTT_HOST") {
    if (value.length() < 4 || value.length() > 120 || value.indexOf(' ') >= 0 ||
        value.indexOf('/') >= 0 || value.indexOf(':') >= 0) {
      Serial.println("[CONFIG] Invalid hostname (DNS name, no port or URL scheme)."); return;
    }
    saved = prefs.putString("mqtt_host", value) > 0;
    if (saved) Serial.printf("[CONFIG] Saved mqtt_host=%s\n", value.c_str());
  } else if (key == "SET_MQTT_PORT") {
    if (value != "8883" && value != "1883") {
      Serial.println("[CONFIG] Choose 8883 (TLS) or 1883 (test-only plaintext)."); return;
    }
    saved = prefs.putUShort("mqtt_port", (uint16_t)value.toInt()) == 2;
    if (saved) Serial.printf("[CONFIG] Saved mqtt_port=%s\n", value.c_str());
  } else if (key == "SET_DIU_PASSWORD") {
    if (value.length() < 1 || value.length() > 160) {
      Serial.println("[CONFIG] DIU MQTT password must be 1-160 characters."); return;
    }
    saved = prefs.putString("diu_pwd", value) > 0;
    if (saved) Serial.println("[CONFIG] Saved diu_pwd (hidden)");
  } else if (key == "SET_DIU_HOST") {
    if (value.length() < 4 || value.length() > 120 || value.indexOf(' ') >= 0 ||
        value.indexOf('/') >= 0 || value.indexOf(':') >= 0) {
      Serial.println("[CONFIG] DIU host must be an IPv4 address or DNS name, no port/scheme."); return;
    }
    saved = prefs.putString("diu_host", value) > 0;
    if (saved) Serial.printf("[CONFIG] Saved diu_host=%s\n", value.c_str());
  } else if (key == "SET_DIU_PORT") {
    bool numeric = value.length() > 0;
    for (size_t i = 0; i < value.length(); ++i) {
      if (value[i] < '0' || value[i] > '9') { numeric = false; break; }
    }
    unsigned long n = numeric ? value.toInt() : 0;
    if (!numeric || n < 1 || n > 65535) {
      Serial.println("[CONFIG] DIU port must be 1-65535."); return;
    }
    saved = prefs.putUShort("diu_port", (uint16_t)n) == 2;
    if (saved) Serial.printf("[CONFIG] Saved diu_port=%lu\n", n);
  } else if (key == "SET_DIU_USERNAME") {
    if (value.isEmpty() || value.length() > 100 || value.indexOf(' ') >= 0) {
      Serial.println("[CONFIG] DIU username must be 1-100 chars without spaces."); return;
    }
    saved = prefs.putString("diu_user", value) > 0;
    if (saved) Serial.printf("[CONFIG] Saved diu_user=%s\n", value.c_str());
  } else if (key == "SET_DIU_TOPIC") {
    if (value.isEmpty() || value.length() > 180 || value.indexOf(' ') >= 0 ||
        value.indexOf('#') >= 0 || value.indexOf('+') >= 0) {
      Serial.println("[CONFIG] DIU publish topic must be 1-180 chars without spaces/wildcards."); return;
    }
    saved = prefs.putString("diu_topic", value) > 0;
    if (saved) Serial.printf("[CONFIG] Saved diu_topic=%s\n", value.c_str());
  } else {
    Serial.println("[CONFIG] Unknown command. Type HELP."); return;
  }

  Serial.println(saved ? "[CONFIG] Saved in NVS. Rebooting ..." : "[CONFIG] NVS save failed.");
  if (saved) { Serial.flush(); delay(250); ESP.restart(); }
}

void serviceSerial() {
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      String command = serialLine;
      serialLine = "";
      handleSerialCommand(command);
    } else if (serialLine.length() < 240) {
      serialLine += c;
    } else {
      serialLine = "";
      Serial.println("[CONFIG] Serial command too long; discarded.");
    }
  }
}

//Network

void maintainEthernet() {
  if (ethHasIp) {
    if (!clockConfigured) {
      configTime(0, 0, "pool.ntp.org", "time.google.com");
      clockConfigured = true;
      Serial.printf("[ETH] Connected, IP=%s; NTP requested.\n",
                    ETH.localIP().toString().c_str());
    }
    return;
  }
  clockConfigured = false;
}

bool credentialsReady() {
  return validDeviceId(deviceId) && mqttPassword.length() > 0;
}

void setupMQTT() {
  if (!credentialsReady()) {
    Serial.println("[MQTT] Provision device ID and MQTT password using serial console.");
    return;
  }
  mqttClient.setOptions(60, false, 5000);
  mqttClient.setWill(statusTopic.c_str(), "offline", true, 1);

  if (mqttPort == 8883) {
    secureTransport.setCACert(ISRG_ROOT_X1);
    secureTransport.setTimeout(5);
    secureTransport.setHandshakeTimeout(10);
    mqttClient.begin(mqttHost.c_str(), mqttPort, secureTransport);
  } else {
    Serial.println("[SECURITY] WARNING: port 1883 transmits credentials UNENCRYPTED.");
    plaintextTransport.setTimeout(3);
    mqttClient.begin(mqttHost.c_str(), mqttPort, plaintextTransport);
  }
}

void maintainMQTT() {
  if (!credentialsReady() || !ethHasIp) return;
  if (mqttPort == 8883 && !isClockSynced()) {
    static uint32_t lastNtpWait = 0;
    if ((uint32_t)(millis() - lastNtpWait) > 15000) {
      lastNtpWait = millis();
      Serial.println("[MQTT] Waiting for NTP time before certificate validation.");
    }
    return;
  }
  if (mqttClient.connected()) {
    mqttClient.loop();
    return;
  }
  if ((uint32_t)(millis() - lastMqttTryAt) < MQTT_RETRY_EVERY_MS) return;
  lastMqttTryAt = millis();

  Serial.printf("[MQTT] Connecting to %s:%u as device=%s (clientID MUST equal username) ...\n",
                mqttHost.c_str(), mqttPort, deviceId.c_str());
  if (mqttClient.connect(deviceId.c_str(), deviceId.c_str(), mqttPassword.c_str())) {
    Serial.println("[MQTT] Connected (keepalive=60, cleanSession=false).");
    if (!mqttClient.publish(statusTopic.c_str(), "online", true, 1)) {
      Serial.printf("[MQTT] ONLINE QoS1 retained publish failed, lastError=%d\n",
                    (int)mqttClient.lastError());
    } else {
      Serial.printf("[MQTT] ONLINE QoS1 retained published to %s\n", statusTopic.c_str());
    }
    mqttClient.loop();
  } else {
    int rc = (int)mqttClient.returnCode();
    Serial.printf("[MQTT] CONNECT failed: returnCode=%d lastError=%d (no plaintext fallback).\n",
                  rc, (int)mqttClient.lastError());
    if (rc == 4 || rc == 5) {
      Serial.println("[MQTT] HINT: bad username/password — check SET_ID and SET_MQTT_PASSWORD.");
    }
  }
}

// Dedicated DIU broker session. Connection failures here never interrupt
// the primary TLS session, and primary failures do not stop DIU delivery.
void setupDiuMQTT() {
  if (diuPassword.isEmpty()) {
    Serial.println("[DIU] Password not provisioned. Run SET_DIU_PASSWORD to enable.");
    return;
  }
  if (diuPort == 1883) {
    Serial.println("[DIU] WARNING: port 1883 is unencrypted; use a trusted LAN/VPN.");
  }
  diuTransport.setTimeout(3);
  diuMqttClient.setOptions(60, true, 5000); // keepalive=60; clean session=true
  diuMqttClient.begin(diuHost.c_str(), diuPort, diuTransport);
}

void maintainDiuMQTT() {
  if (diuPassword.isEmpty() || !ethHasIp) return;
  if (diuMqttClient.connected()) {
    diuMqttClient.loop();
    return;
  }
  if ((uint32_t)(millis() - lastDiuMqttTryAt) < MQTT_RETRY_EVERY_MS) return;
  lastDiuMqttTryAt = millis();

  Serial.printf("[DIU] Connecting %s:%u username=%s clientId=%s ...\n",
                diuHost.c_str(), diuPort, diuUsername.c_str(), diuClientId.c_str());
  if (diuMqttClient.connect(diuClientId.c_str(), diuUsername.c_str(), diuPassword.c_str())) {
    Serial.println("[DIU] Connected to secondary broker.");
    diuMqttClient.loop();
  } else {
    int rc = (int)diuMqttClient.returnCode();
    Serial.printf("[DIU] CONNECT failed returnCode=%d lastError=%d\n",
                  rc, (int)diuMqttClient.lastError());
    if (rc == 4 || rc == 5) {
      Serial.println("[DIU] HINT: bad username/password — check SET_DIU_USERNAME and SET_DIU_PASSWORD.");
    }
  }
}

bool publishDiuMQTT(const String& json) {
  if (!diuMqttClient.connected()) {
    Serial.println("[DIU] Offline; sample not sent to DIU. No offline queue.");
    return false;
  }
  diuMqttClient.loop();
  bool ok = diuMqttClient.publish(diuTopic.c_str(), json.c_str(), false, 1);
  Serial.printf("[DIU] QoS1 %s: %u JSON bytes -> %s (error=%d)\n",
                ok ? "PUBLISHED" : "FAILED", (unsigned)json.length(),
                diuTopic.c_str(), (int)diuMqttClient.lastError());
  diuMqttClient.loop();
  return ok;
}

bool publishMQTT(const String& json) {
  if (!mqttClient.connected()) {
    Serial.println("[MQTT] Offline; sample not uploaded. No persistent data queue in this version.");
    return false;
  }
  mqttClient.loop();
  // QoS1 publish; library waits for broker acknowledgement while connected.
  bool ok = mqttClient.publish(telemetryTopic.c_str(), json.c_str(), false, 1);
  Serial.printf("[MQTT] Telemetry QoS1 %s: %u JSON bytes -> %s (error=%d)\n",
                ok ? "ACKNOWLEDGED" : "FAILED", (unsigned)json.length(),
                telemetryTopic.c_str(), (int)mqttClient.lastError());
  mqttClient.loop();
  return ok;
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println("\nPM2130D WT32-ETH01 Dual-MQTT: primary TLS + DIU LAN MQTT over Ethernet");
  Serial.println("Modbus timings, registers and word order retained from working sketch; pins and network ported to WT32-ETH01.");
  bootNonce = esp_random();
  loadConfig();
  printConfigSummary();
  printProvisionHelp();

  beginMeterUart();
  meter.begin(METER_SLAVE_ID, MeterUART);

  setupMQTT();
  setupDiuMQTT();
  WiFi.onEvent(onEthEvent);
  if (!ETH.begin(ETH_PHY_LAN8720, 1, 23, 18, 16, ETH_CLOCK_GPIO0_IN)) {
    Serial.println("[ETH] begin() FAILED.");
  } else {
    Serial.printf("[ETH] LAN8720 started, MAC=%s; waiting for link and DHCP...\n",
                  ETH.macAddress().c_str());
  }
}

void loop() {
  serviceSerial();
  maintainEthernet();
  maintainDiuMQTT();  // service LAN broker even when primary waits for NTP/TLS
  maintainMQTT();

  static bool first = true;
  if (first || forceImmediateSample || (uint32_t)(millis() - lastSampleAt) >= SAMPLE_EVERY_MS) {
    first = false;
    forceImmediateSample = false;
    lastSampleAt = millis();
    Serial.println("\n================ READ PM2130D ================");
    MeterSample s = sampleMeter();
    tuneMeterPins(s.anyResponse);
    String payload = encodeSample(s);
    Serial.printf("[JSON] %s\n", payload.c_str());
    maintainDiuMQTT();
    maintainMQTT();
    // The EXACT SAME payload (including sample_id/epoch) is sent independently.
    // Always attempt both publishes, regardless of the other one's result.
    bool sentDiu = publishDiuMQTT(payload);
    bool sentPrimary = publishMQTT(payload);
    Serial.printf("[GATE] Delivery primary=%s DIU=%s\n",
                  sentPrimary ? "OK" : "FAILED",
                  sentDiu ? "OK" : (diuPassword.isEmpty() ? "NOT_CONFIGURED" : "FAILED"));
    if (!sentPrimary || (!sentDiu && !diuPassword.isEmpty())) {
      Serial.println("[GATE] One or both configured deliveries failed. No offline queue in this version.");
    }
    Serial.println("============== END SAMPLE ==================");
  }
  delay(30);
}
