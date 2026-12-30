/**
 * GallopIT Firmware v2.4 - ESP32
 * Sistema de Cavalariça Inteligente IoT (Edição Piloto MVP com Suporte para Timers & Horários em Apps Mobile)
 * Suporte para Buffer Estendido (1024B), Sequenciador Temporizado, Agendamento NTP, Tópicos Diretos & Captive Portal
 */

#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <time.h>
#include <esp_task_wdt.h>
#include <esp_timer.h>
#include "config.h"

// Definição dos estados elétricos dos relés (Active LOW vs Active HIGH)
const uint8_t RELAY_ON = RELAY_ACTIVE_LOW ? LOW : HIGH;
const uint8_t RELAY_OFF = RELAY_ACTIVE_LOW ? HIGH : LOW;

// --- Instância de Memória Permanente (NVS Flash) ---
Preferences preferences;

// --- WebServer e DNS para o Modo AP Setup Wi-Fi ---
WebServer server(80);
DNSServer dnsServer;
bool isAPMode = false;

// --- Estados do LED de Sinalização ---
enum LedState {
    LED_STATE_OFF,
    LED_STATE_WIFI_CONNECTING,
    LED_STATE_READY_3S,
    LED_STATE_PRE_WARNING_5S,
    LED_STATE_ACTIVE_4S,
    LED_STATE_AP_MODE
};

LedState currentLedState = LED_STATE_OFF;
unsigned long ledStateTimer = 0;
unsigned long lastLedBlinkTimer = 0;
bool ledToggleState = false;

// --- Estrutura de Agendamento e Estado Lógico por Box ---
struct BoxState {
    int hora = -1;
    int minuto = -1;
    bool ativo = false;
    int ultimoDia = 0;     // último dia (ano*1000+dia) já tratado pela agenda; 0 = por marcar
    String falha = "";     // hora da dose falhada por avisar ("AAAA-MM-DD HH:MM")
    bool aberta = false; // true = ABERTA, false = ARMADA
};

BoxState boxes[4];

// --- Variáveis de Configuração Dinâmica (NVS) ---
String wifiSSID = DEFAULT_WIFI_SSID;
String wifiPass = DEFAULT_WIFI_PASS;
String clientId = DEFAULT_CLIENT_ID;
String machineId = DEFAULT_MACHINE_ID;
String macAddressClean = "";
bool isProvisioned = false;

// --- Variáveis Globais de Estado ---
String modoAtivo = "DELAY"; // "DELAY" ou "AGENDA"
int intervaloDelayMinutos = 5;
bool sequenciaEmExecucao = false;
int boxAtualSequencia = 0;
unsigned long inicioEsperaSequenciaMs = 0;
unsigned long esperaSequenciaMs = 0;
time_t proximaAberturaEpoch = 0;     // guardada em NVS para retomar depois de uma quebra de luz
bool sequenciaPorRetomar = false;

// Relés: um de cada vez. O corte aos 4 s é feito por um temporizador de hardware,
// por isso acontece mesmo que o loop esteja parado à espera da rede.
esp_timer_handle_t relayTimers[4];
volatile bool relayTimerDone[4] = {false, false, false, false};
bool relayOn[4] = {false, false, false, false};
unsigned long relayStartMs[4] = {0, 0, 0, 0};
unsigned long ultimoCorteMs = 0;
bool aberturaPendente[4] = {false, false, false, false};
String origemPendente[4];

// Ligações (nunca bloqueiam a agenda)
bool wifiLigado = false;
unsigned long wifiPerdidoMs = 0;
unsigned long wifiTentativaMs = 0;
unsigned long mqttTentativaMs = 0;
unsigned long mqttEsperaMs = 0;

// Clientes Wi-Fi e MQTT
WiFiClient espClient;
PubSubClient client(espClient);

// Tópicos MQTT dinâmicos
String topicDiscovery = "gallopit/discovery/announcement";
String topicSetupConfig;
String topicSetupStatus;
String topicCmd;
String topicBoxWildcard;
String topicStatusPresence;
String topicStatusState;
String topicStatusEvent;

// Protótipos de funções
void loadStoredPreferences();
void saveStoredPreferences();
void setupMQTTTopics();
void gerirWiFi();
void startAPMode();
void stopAPMode();
void handleAPRoot();
void handleAPSave();
void gerirMQTT();
void publishDiscoveryAnnouncement();
void publishFullState();
void publishEvent(String evento, int boxNum, String origem, String msg);
void triggerBoxOpen(int boxIndex, String origem);
void pedirAbertura(int boxIndex, String origem);
void processRelays();
void iniciarEsperaSequencia(unsigned long ms);
void cancelarSequencia();
void armBox(int boxIndex, String origem);
void handleLedStateMachine();
void processSequenceLogic();
void processAgendaLogic();
void processProvisioningConfig(JsonDocument& doc);
void mqttCallback(char* topic, byte* payload, unsigned int length);

void loadStoredPreferences() {
    preferences.begin("gallopit", false);

    if (!preferences.isKey("wifi_ssid")) preferences.putString("wifi_ssid", DEFAULT_WIFI_SSID);
    if (!preferences.isKey("wifi_pass")) preferences.putString("wifi_pass", DEFAULT_WIFI_PASS);
    if (!preferences.isKey("client_id")) preferences.putString("client_id", DEFAULT_CLIENT_ID);
    if (!preferences.isKey("machine_id")) preferences.putString("machine_id", DEFAULT_MACHINE_ID);
    if (!preferences.isKey("modo")) preferences.putString("modo", "DELAY");
    if (!preferences.isKey("delay_min")) preferences.putInt("delay_min", 5);

    wifiSSID = preferences.getString("wifi_ssid", DEFAULT_WIFI_SSID);
    wifiPass = preferences.getString("wifi_pass", DEFAULT_WIFI_PASS);
    clientId = preferences.getString("client_id", DEFAULT_CLIENT_ID);
    machineId = preferences.getString("machine_id", DEFAULT_MACHINE_ID);
    isProvisioned = preferences.getBool("provisioned", false);
    modoAtivo = preferences.getString("modo", "DELAY");
    intervaloDelayMinutos = preferences.getInt("delay_min", 5);

    for (int i = 0; i < 4; i++) {
        String keyOpen = "box_" + String(i + 1) + "_open";
        String keyHora = "box_" + String(i + 1) + "_hora";
        String keyMin = "box_" + String(i + 1) + "_min";
        String keyAtivo = "box_" + String(i + 1) + "_ativo";

        boxes[i].aberta = preferences.getBool(keyOpen.c_str(), false);
        boxes[i].hora = preferences.getInt(keyHora.c_str(), -1);
        boxes[i].minuto = preferences.getInt(keyMin.c_str(), -1);
        boxes[i].ativo = preferences.getBool(keyAtivo.c_str(), false);
        boxes[i].ultimoDia = preferences.getInt(("box_" + String(i + 1) + "_dia").c_str(), 0);
        boxes[i].falha = preferences.getString(("box_" + String(i + 1) + "_falha").c_str(), "");
    }

    sequenciaEmExecucao = preferences.getBool("seq_on", false);
    boxAtualSequencia = preferences.getInt("seq_box", 0);
    proximaAberturaEpoch = preferences.getInt("seq_prox", 0);
    sequenciaPorRetomar = sequenciaEmExecucao;

    preferences.end();

    Serial.println(F("[NVS] Configurações carregadas com sucesso:"));
    Serial.print(F(" - Wi-Fi SSID: ")); Serial.println(wifiSSID.length() > 0 ? wifiSSID : "NENHUMA (MODO SETUP)");
    Serial.print(F(" - Client ID: ")); Serial.println(clientId);
    Serial.print(F(" - Machine ID: ")); Serial.println(machineId);
    Serial.print(F(" - Modo Ativo: ")); Serial.println(modoAtivo);
    Serial.print(F(" - Intervalo Timer: ")); Serial.print(intervaloDelayMinutos); Serial.println(F(" min"));
}

void saveStoredPreferences() {
    preferences.begin("gallopit", false);
    preferences.putString("wifi_ssid", wifiSSID);
    preferences.putString("wifi_pass", wifiPass);
    preferences.putString("client_id", clientId);
    preferences.putString("machine_id", machineId);
    preferences.putBool("provisioned", isProvisioned);
    preferences.putString("modo", modoAtivo);
    preferences.putInt("delay_min", intervaloDelayMinutos);

    for (int i = 0; i < 4; i++) {
        String keyOpen = "box_" + String(i + 1) + "_open";
        String keyHora = "box_" + String(i + 1) + "_hora";
        String keyMin = "box_" + String(i + 1) + "_min";
        String keyAtivo = "box_" + String(i + 1) + "_ativo";

        preferences.putBool(keyOpen.c_str(), boxes[i].aberta);
        preferences.putInt(keyHora.c_str(), boxes[i].hora);
        preferences.putInt(keyMin.c_str(), boxes[i].minuto);
        preferences.putBool(keyAtivo.c_str(), boxes[i].ativo);
        preferences.putInt(("box_" + String(i + 1) + "_dia").c_str(), boxes[i].ultimoDia);
        preferences.putString(("box_" + String(i + 1) + "_falha").c_str(), boxes[i].falha);
    }

    preferences.putBool("seq_on", sequenciaEmExecucao);
    preferences.putInt("seq_box", boxAtualSequencia);
    preferences.putInt("seq_prox", (int)proximaAberturaEpoch);

    preferences.end();
    Serial.println(F("[NVS] Configurações guardadas com sucesso!"));
}

void setupMQTTTopics() {
    String mac = WiFi.macAddress();
    mac.replace(":", "");
    macAddressClean = mac;

    topicSetupConfig = String(SYSTEM_PREFIX) + "/setup/" + macAddressClean + "/config";
    topicSetupStatus = String(SYSTEM_PREFIX) + "/setup/" + macAddressClean + "/status";

    String base = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId;
    topicCmd = base + "/cmd/#";
    topicBoxWildcard = base + "/box/#";
    topicStatusPresence = base + "/status/presence";
    topicStatusState = base + "/status/state";
    topicStatusEvent = base + "/status/event";
}

// Tenta o Wi-Fi para sempre, sem parar o resto do programa. Depois de uma quebra de luz
// o router demora mais a arrancar do que o ESP32, por isso falhar no início é normal.
void gerirWiFi() {
    if (wifiSSID.length() == 0) {
        if (!isAPMode) startAPMode();
        return;
    }

    unsigned long now = millis();
    if (WiFi.status() == WL_CONNECTED) {
        if (!wifiLigado) {
            wifiLigado = true;
            Serial.print(F("[WiFi] Conectado. IP: ")); Serial.println(WiFi.localIP());
            configTzTime(FUSO_HORARIO, NTP_SERVER);
            mqttEsperaMs = 0;
            if (isAPMode) stopAPMode();
            if (currentLedState == LED_STATE_WIFI_CONNECTING || currentLedState == LED_STATE_AP_MODE) {
                currentLedState = LED_STATE_OFF;
            }
        }
        return;
    }

    if (wifiLigado) {
        wifiLigado = false;
        wifiPerdidoMs = now;
        Serial.println(F("[WiFi] Ligação perdida. A agenda continua a correr."));
    }
    if (currentLedState == LED_STATE_OFF) {
        currentLedState = isAPMode ? LED_STATE_AP_MODE : LED_STATE_WIFI_CONNECTING;
    }

    unsigned long espera = WIFI_RETENTAR_MS;
    if (isAPMode) espera = WiFi.softAPgetStationNum() > 0 ? WIFI_RETENTAR_AP_USO_MS : WIFI_RETENTAR_AP_MS;
    if (now - wifiTentativaMs >= espera) {
        wifiTentativaMs = now;
        Serial.print(F("[WiFi] A tentar conectar a: ")); Serial.println(wifiSSID);
        WiFi.disconnect();
        WiFi.begin(wifiSSID.c_str(), wifiPass.c_str());
    }

    if (!isAPMode && now - wifiPerdidoMs >= WIFI_ABRIR_PORTAL_MS) startAPMode();
}

void startAPMode() {
    isAPMode = true;
    currentLedState = LED_STATE_AP_MODE;

    String apName = String(AP_SETUP_SSID_PREFIX) + macAddressClean;
    // Com rede guardada mantém também o modo estação, para continuar a tentar ligar.
    WiFi.mode(wifiSSID.length() > 0 ? WIFI_AP_STA : WIFI_AP);
    WiFi.setTxPower(WIFI_POWER_15dBm);
    WiFi.softAP(apName.c_str(), AP_SETUP_PASS);

    IPAddress apIP(192, 168, 4, 1);
    WiFi.softAPConfig(apIP, apIP, IPAddress(255, 255, 255, 0));

    dnsServer.start(53, "*", apIP);

    static bool rotasRegistadas = false;
    if (!rotasRegistadas) {
        server.on("/", HTTP_GET, handleAPRoot);
        server.on("/save", HTTP_POST, handleAPSave);
        server.onNotFound(handleAPRoot);
        rotasRegistadas = true;
    }
    server.begin();

    Serial.println(F("\n=============================================="));
    Serial.println(F(" [AP SETUP] Portal Cativo Wi-Fi ATIVO!       "));
    Serial.print(F(" SSID do AP: ")); Serial.println(apName);
    Serial.print(F(" Password: ")); Serial.println(AP_SETUP_PASS);
    Serial.println(F(" Aceda a http://192.168.4.1 no telemóvel para configurar."));
    Serial.println(F("==============================================\n"));
}

void stopAPMode() {
    server.stop();
    dnsServer.stop();
    WiFi.softAPdisconnect(true);
    WiFi.mode(WIFI_STA);
    isAPMode = false;
    Serial.println(F("[AP SETUP] Wi-Fi recuperado, portal fechado."));
}

void handleAPRoot() {
    String html = "<html><head><meta name='viewport' content='width=device-width, initial-scale=1'>"
                  "<style>body{font-family:Arial;background:#f4f6f9;padding:20px;color:#333}"
                  ".card{background:#fff;border-radius:12px;padding:24px;max-width:400px;margin:auto;box-shadow:0 4px 12px rgba(0,0,0,0.1)}"
                  "h2{color:#2d3748;margin-top:0}input{width:100%;padding:12px;margin:8px 0 16px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box}"
                  "button{width:100%;background:#10b981;color:#fff;padding:12px;border:none;border-radius:6px;font-size:16px;font-weight:bold;cursor:pointer}"
                  "</style></head><body><div class='card'>"
                  "<h2>GallopIT - Setup Wi-Fi</h2>"
                  "<form action='/save' method='POST'>"
                  "<label>Nome da Rede Wi-Fi (SSID):</label>"
                  "<input type='text' name='ssid' value='" + wifiSSID + "' required placeholder='Nome do Wi-Fi do cliente'>"
                  "<label>Palavra-passe do Wi-Fi:</label>"
                  "<input type='password' name='pass' value='" + wifiPass + "' placeholder='Password do Wi-Fi'>"
                  "<label>Chave Secreta de Auth (Secret Key):</label>"
                  "<input type='password' name='secret' value=''>"
                  "<label>ID do Cliente (Opcional):</label>"
                  "<input type='text' name='client' value='" + clientId + "'>"
                  "<label>ID da Máquina (Opcional):</label>"
                  "<input type='text' name='machine' value='" + machineId + "'>"
                  "<button type='submit'>Guardar e Reiniciar</button>"
                  "</form></div></body></html>";

    server.send(200, "text/html", html);
}

void handleAPSave() {
    if (server.hasArg("ssid")) wifiSSID = server.arg("ssid");
    if (server.hasArg("pass")) wifiPass = server.arg("pass");
    if (server.hasArg("client") && server.arg("client").length() > 0) clientId = server.arg("client");
    if (server.hasArg("machine") && server.arg("machine").length() > 0) machineId = server.arg("machine");

    if (server.hasArg("secret") && server.arg("secret") == String(PROVISIONING_SECRET)) {
        isProvisioned = true;
    }

    saveStoredPreferences();

    String html = "<html><body style='font-family:Arial;text-align:center;padding:40px'>"
                  "<h2>Configurações Guardadas!</h2>"
                  "<p>A ESP32 vai reiniciar e conectar-se à rede Wi-Fi configurada.</p>"
                  "</body></html>";
    server.send(200, "text/html", html);

    delay(2000);
    ESP.restart();
}

void publishDiscoveryAnnouncement() {
    JsonDocument doc;
    doc["evento"] = "NEW_DEVICE_ONLINE";
    doc["mac_address"] = WiFi.macAddress();
    doc["mac_clean"] = macAddressClean;
    doc["setup_topic"] = topicSetupConfig;
    doc["provisioned"] = isProvisioned;
    doc["firmware"] = "2.4.0-ESP32-MVP";

    String output;
    serializeJson(doc, output);
    bool ok = client.publish(topicDiscovery.c_str(), output.c_str(), true);
    Serial.print(F("[DISCOVERY] Anúncio enviado (RETAINED): "));
    Serial.println(ok ? F("SUCESSO") : F("FALHA"));
}

// Uma tentativa de cada vez, com espera crescente entre elas (5 s até 60 s).
void gerirMQTT() {
    if (WiFi.status() != WL_CONNECTED) return;
    if (client.connected()) {
        client.loop();
        return;
    }
    if (millis() - mqttTentativaMs < mqttEsperaMs) return;

    Serial.print(F("[MQTT] Conetando ao Broker: ")); Serial.println(DEFAULT_MQTT_SERVER);
    String clientMqttId = "GallopIT-ESP32-" + macAddressClean;

    if (client.connect(clientMqttId.c_str(), topicStatusPresence.c_str(), 1, true, "offline")) {
        Serial.println(F("[MQTT] Ligado com sucesso!"));
        mqttEsperaMs = 0;

        client.publish(topicStatusPresence.c_str(), "online", true);
        client.subscribe(topicSetupConfig.c_str());
        client.subscribe(topicCmd.c_str());
        client.subscribe(topicBoxWildcard.c_str());

        if (currentLedState != LED_STATE_ACTIVE_4S) {
            currentLedState = LED_STATE_READY_3S;
            ledStateTimer = millis() + 3000;
        }

        if (!isProvisioned) publishDiscoveryAnnouncement();
        publishFullState();
    } else {
        mqttEsperaMs = mqttEsperaMs == 0 ? MQTT_RETENTAR_MIN_MS : min(mqttEsperaMs * 2, MQTT_RETENTAR_MAX_MS);
        mqttTentativaMs = millis();
        Serial.print(F("[MQTT] Erro rc=")); Serial.print(client.state());
        Serial.print(F(". Nova tentativa em ")); Serial.print(mqttEsperaMs / 1000); Serial.println(F(" s."));
    }
}

void publishFullState() {
    JsonDocument doc;
    doc["system"] = SYSTEM_PREFIX;
    doc["client_id"] = clientId;
    doc["machine_id"] = machineId;
    doc["mac_address"] = WiFi.macAddress();
    doc["provisioned"] = isProvisioned;
    doc["modo_ativo"] = modoAtivo;
    doc["intervalo_minutos"] = intervaloDelayMinutos;
    doc["sequencia_em_execucao"] = sequenciaEmExecucao;
    doc["firmware"] = "2.4.0-ESP32-MVP";
    doc["wifi_rssi"] = WiFi.RSSI();

    JsonArray boxesArr = doc["boxes"].to<JsonArray>();
    for (int i = 0; i < 4; i++) {
        JsonObject b = boxesArr.add<JsonObject>();
        b["box"] = i + 1;
        b["hora"] = boxes[i].hora;
        b["minuto"] = boxes[i].minuto;
        b["ativo"] = boxes[i].ativo;
        b["rele_ativo"] = relayOn[i];
        b["status"] = boxes[i].aberta ? "ABERTA" : "ARMADA";
        b["dose_falhada"] = boxes[i].falha;

        String boxStatusTopic = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId + "/box/" + String(i + 1) + "/status";
        String statusStr = boxes[i].aberta ? "ABERTA" : "ARMADA";
        client.publish(boxStatusTopic.c_str(), statusStr.c_str(), true);

        String boxScheduleTopic = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId + "/box/" + String(i + 1) + "/schedule/status";
        String schedStr = boxes[i].ativo ? (String(boxes[i].hora < 10 ? "0" : "") + String(boxes[i].hora) + ":" + String(boxes[i].minuto < 10 ? "0" : "") + String(boxes[i].minuto)) : "DESATIVADO";
        client.publish(boxScheduleTopic.c_str(), schedStr.c_str(), true);
    }

    String modeTopic = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId + "/status/mode";
    String timerTopic = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId + "/status/timer_min";
    String seqTopic = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId + "/status/sequence";

    client.publish(modeTopic.c_str(), modoAtivo.c_str(), true);
    client.publish(timerTopic.c_str(), String(intervaloDelayMinutos).c_str(), true);
    client.publish(seqTopic.c_str(), sequenciaEmExecucao ? "EM_EXECUCAO" : "PARADO", true);

    String output;
    serializeJson(doc, output);

    bool ok = client.publish(topicStatusState.c_str(), output.c_str(), true);
    
    Serial.print(F("[MQTT STATE] Estado publicado em ["));
    Serial.print(topicStatusState);
    Serial.print(F("] (Tamanho: ")); Serial.print(output.length()); Serial.print(F(" B): "));
    Serial.println(ok ? F("SUCESSO") : F("ERRO_PUBLISH"));
}

void publishEvent(String evento, int boxNum, String origem, String msg) {
    JsonDocument doc;
    doc["evento"] = evento;
    doc["box"] = boxNum;
    doc["origem"] = origem;
    doc["mensagem"] = msg;
    doc["timestamp"] = millis();

    String output;
    serializeJson(doc, output);
    client.publish(topicStatusEvent.c_str(), output.c_str());
}

void processProvisioningConfig(JsonDocument& doc) {
    if (!doc["secret_key"].is<const char*>() && !doc["secret_key"].is<String>()) {
        Serial.println(F("[SECURITY WARNING] Setup rejeitado: Sem secret_key."));
        client.publish(topicSetupStatus.c_str(), "{\"status\":\"REJECTED_MISSING_KEY\"}");
        return;
    }

    String receivedSecret = doc["secret_key"].as<String>();
    if (receivedSecret != String(PROVISIONING_SECRET)) {
        Serial.println(F("[SECURITY WARNING] Setup REJEITADO: Secret Key incorreta!"));
        client.publish(topicSetupStatus.c_str(), "{\"status\":\"REJECTED_INVALID_SECRET\"}");
        return;
    }

    Serial.println(F("[SETUP] Autenticação com Secret Key bem-sucedida!"));

    if (doc["wifi_ssid"].is<const char*>() || doc["wifi_ssid"].is<String>()) wifiSSID = doc["wifi_ssid"].as<String>();
    if (doc["wifi_pass"].is<const char*>() || doc["wifi_pass"].is<String>()) wifiPass = doc["wifi_pass"].as<String>();
    if (doc["client_id"].is<const char*>() || doc["client_id"].is<String>()) clientId = doc["client_id"].as<String>();
    if (doc["machine_id"].is<const char*>() || doc["machine_id"].is<String>()) machineId = doc["machine_id"].as<String>();

    isProvisioned = true;
    saveStoredPreferences();

    setupMQTTTopics();
    client.subscribe(topicCmd.c_str());
    client.subscribe(topicBoxWildcard.c_str());

    JsonDocument resDoc;
    resDoc["status"] = "PROVISIONED_SUCCESS";
    resDoc["client_id"] = clientId;
    resDoc["machine_id"] = machineId;
    resDoc["mac_address"] = WiFi.macAddress();
    String resStr;
    serializeJson(resDoc, resStr);

    client.publish(topicSetupStatus.c_str(), resStr.c_str());
    publishFullState();

    Serial.println(F("[SETUP] Provisionamento concluído com sucesso!"));
}

// Põe a abertura em fila. processRelays() abre um nível de cada vez, do mais baixo para cima.
void pedirAbertura(int boxIndex, String origem) {
    if (boxIndex < 0 || boxIndex >= 4 || relayOn[boxIndex]) return;
    aberturaPendente[boxIndex] = true;
    origemPendente[boxIndex] = origem;
}

bool trincosLivres() {
    for (int i = 0; i < 4; i++) {
        if (relayOn[i] || aberturaPendente[i]) return false;
    }
    return true;
}

// Corre na tarefa do esp_timer, independente do loop: só corta o relé.
void onRelayTimer(void* arg) {
    int i = (int)(intptr_t)arg;
    digitalWrite(RELAY_PINS[i], RELAY_OFF);
    relayTimerDone[i] = true;
}

void processRelays() {
    bool algumLigado = false;
    for (int i = 0; i < 4; i++) {
        if (!relayOn[i]) continue;
        if (relayTimerDone[i] || millis() - relayStartMs[i] >= SOLENOID_PULSE_MS) {
            digitalWrite(RELAY_PINS[i], RELAY_OFF);
            relayOn[i] = false;
            ultimoCorteMs = millis();
            Serial.print(F("[SOLENOIDE] Relé da Box ")); Serial.print(i + 1); Serial.println(F(" desativado (4s)."));
            publishFullState();
        } else {
            algumLigado = true;
        }
    }
    if (algumLigado || millis() - ultimoCorteMs < PAUSA_ENTRE_TRINCOS_MS) return;

    for (int i = 0; i < 4; i++) {
        if (!aberturaPendente[i]) continue;
        aberturaPendente[i] = false;
        triggerBoxOpen(i, origemPendente[i]);
        return;
    }
}

void triggerBoxOpen(int boxIndex, String origem) {
    if (boxIndex < 0 || boxIndex >= 4) return;

    Serial.print(F("[SOLENOIDE] Ativando Box ")); Serial.print(boxIndex + 1); Serial.println(F(" por 4s."));
    relayTimerDone[boxIndex] = false;
    relayOn[boxIndex] = true;
    relayStartMs[boxIndex] = millis();
    digitalWrite(RELAY_PINS[boxIndex], RELAY_ON);
    esp_timer_start_once(relayTimers[boxIndex], (uint64_t)SOLENOID_PULSE_MS * 1000);

    boxes[boxIndex].aberta = true;
    boxes[boxIndex].falha = "";
    saveStoredPreferences();

    currentLedState = LED_STATE_ACTIVE_4S;
    ledStateTimer = millis() + SOLENOID_PULSE_MS;

    publishEvent("BOX_OPENED", boxIndex + 1, origem, "Fechadura ativada por 4 segundos. Estado marcado como ABERTA.");
    publishFullState();
}

void armBox(int boxIndex, String origem) {
    if (boxIndex == -1) {
        for (int i = 0; i < 4; i++) { boxes[i].aberta = false; boxes[i].falha = ""; }
        publishEvent("ALL_BOXES_ARMED", 0, origem, "Todas as boxes foram marcadas como ARMADAS.");
    } else if (boxIndex >= 0 && boxIndex < 4) {
        boxes[boxIndex].aberta = false;
        boxes[boxIndex].falha = "";
        publishEvent("BOX_ARMED", boxIndex + 1, origem, "Box marcada como ARMADA.");
    }
    saveStoredPreferences();
    publishFullState();
}

void handleLedStateMachine() {
    unsigned long now = millis();
    switch (currentLedState) {
        case LED_STATE_OFF:
            digitalWrite(LED_STATUS_PIN, LOW);
            break;
        case LED_STATE_WIFI_CONNECTING:
        case LED_STATE_AP_MODE:
            if (now - lastLedBlinkTimer >= 300) {
                lastLedBlinkTimer = now;
                ledToggleState = !ledToggleState;
                digitalWrite(LED_STATUS_PIN, ledToggleState ? HIGH : LOW);
            }
            break;
        case LED_STATE_READY_3S:
            digitalWrite(LED_STATUS_PIN, HIGH);
            if ((int32_t)(now - ledStateTimer) >= 0) currentLedState = LED_STATE_OFF;
            break;
        case LED_STATE_PRE_WARNING_5S:
            if (now - lastLedBlinkTimer >= 100) {
                lastLedBlinkTimer = now;
                ledToggleState = !ledToggleState;
                digitalWrite(LED_STATUS_PIN, ledToggleState ? HIGH : LOW);
            }
            if ((int32_t)(now - ledStateTimer) >= 0) currentLedState = LED_STATE_OFF;
            break;
        case LED_STATE_ACTIVE_4S:
            digitalWrite(LED_STATUS_PIN, HIGH);
            if ((int32_t)(now - ledStateTimer) >= 0) currentLedState = LED_STATE_OFF;
            break;
    }
}

// Um horário novo só conta a partir de agora: não recupera a dose de uma hora já passada.
void definirHorario(int i, int hora, int minuto, bool ativo) {
    if (boxes[i].hora == hora && boxes[i].minuto == minuto && boxes[i].ativo == ativo) return;
    boxes[i].hora = hora;
    boxes[i].minuto = minuto;
    boxes[i].ativo = ativo;
    boxes[i].ultimoDia = 0;
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
    payload[length] = '\0';
    String message = (char*)payload;
    String topicStr = String(topic);

    Serial.print(F("[MQTT] Recebido em [")); Serial.print(topicStr); Serial.print(F("]: ")); Serial.println(message);

    JsonDocument doc;
    DeserializationError error = deserializeJson(doc, message);

    if (topicStr == topicSetupConfig) {
        if (!error) processProvisioningConfig(doc);
        return;
    }

    String boxPrefix = String(SYSTEM_PREFIX) + "/" + clientId + "/" + machineId + "/box/";
    if (topicStr.startsWith(boxPrefix)) {
        String subPath = topicStr.substring(boxPrefix.length());
        // "all/open" foi retirado de propósito: abrir todos os trincos ao mesmo tempo
        // dá pico de corrente e larga níveis de cima com os de baixo fechados.
        if (subPath == "all/arm") {
            armBox(-1, "APP_DIRECT_ARM_ALL");
            return;
        } else if (subPath.length() >= 6) {
            char bChar = subPath.charAt(0);
            if (bChar >= '1' && bChar <= '4') {
                int bIndex = bChar - '1';
                if (subPath.endsWith("/open")) {
                    pedirAbertura(bIndex, "APP_DIRECT");
                    return;
                } else if (subPath.endsWith("/arm")) {
                    armBox(bIndex, "APP_DIRECT_ARM");
                    return;
                } else if (subPath.endsWith("/schedule")) {
                    if (message == "OFF" || message == "off" || message == "false") {
                        definirHorario(bIndex, boxes[bIndex].hora, boxes[bIndex].minuto, false);
                    } else {
                        int colonIdx = message.indexOf(':');
                        if (colonIdx > 0) {
                            definirHorario(bIndex, message.substring(0, colonIdx).toInt(), message.substring(colonIdx + 1).toInt(), true);
                        }
                    }
                    saveStoredPreferences();
                    publishFullState();
                    return;
                }
            }
        }
    }

    if (topicStr.endsWith("/cmd/open")) {
        if (!error && doc["box"].is<int>()) {
            int b = doc["box"].as<int>() - 1;
            pedirAbertura(b, "MANUAL");
        }
        // {"box":"all"} é ignorado em cmd/open (ver nota em box/all/open).
    } else if (topicStr.endsWith("/cmd/arm")) {
        if (!error && doc["box"].is<int>()) {
            int b = doc["box"].as<int>() - 1;
            armBox(b, "MANUAL_ARM");
        } else if (!error && doc["box"].is<const char*>() && String(doc["box"].as<const char*>()) == "all") {
            armBox(-1, "MANUAL_ARM_ALL");
        }
    } else if (topicStr.endsWith("/cmd/mode")) {
        String modoAnterior = modoAtivo;
        if (message == "DELAY" || message == "AGENDA") {
            modoAtivo = message;
        } else if (!error && (doc["modo"].is<const char*>() || doc["modo"].is<String>())) {
            modoAtivo = doc["modo"].as<String>();
            if (doc["intervalo_minutos"].is<int>()) intervaloDelayMinutos = doc["intervalo_minutos"].as<int>();
        }
        if (modoAtivo == "AGENDA" && modoAnterior != "AGENDA") {
            for (int i = 0; i < 4; i++) boxes[i].ultimoDia = 0;
        }
        saveStoredPreferences();
        publishFullState();
    } else if (topicStr.endsWith("/cmd/start_sequence")) {
        sequenciaEmExecucao = true;
        sequenciaPorRetomar = false;
        modoAtivo = "DELAY";
        boxAtualSequencia = 0;
        iniciarEsperaSequencia(0);
        saveStoredPreferences();
        publishEvent("SEQUENCE_STARTED", 0, "DELAY_MODE", "Sequência temporizada iniciada.");
        publishFullState();
    } else if (topicStr.endsWith("/cmd/stop_sequence")) {
        cancelarSequencia();
        publishEvent("SEQUENCE_STOPPED", 0, "DELAY_MODE", "Sequência temporizada cancelada.");
        publishFullState();
    } else if (topicStr.endsWith("/cmd/timer_min")) {
        int minVal = message.toInt();
        if (minVal > 0) {
            intervaloDelayMinutos = minVal;
            modoAtivo = "DELAY";
            saveStoredPreferences();
            publishFullState();
        }
    } else if (topicStr.endsWith("/cmd/schedule")) {
        if (!error && doc["box"].is<int>()) {
            int b = doc["box"].as<int>() - 1;
            if (b >= 0 && b < 4) {
                definirHorario(b,
                               doc["hora"].is<int>() ? doc["hora"].as<int>() : boxes[b].hora,
                               doc["minuto"].is<int>() ? doc["minuto"].as<int>() : boxes[b].minuto,
                               doc["ativo"].is<bool>() ? doc["ativo"].as<bool>() : boxes[b].ativo);
                saveStoredPreferences();
                publishFullState();
            }
        }
    } else if (topicStr.endsWith("/cmd/ping")) {
        client.publish(topicStatusPresence.c_str(), "online", true);
        publishEvent("PONG", 0, "HEARTBEAT", "Equipamento online e a responder ao ping.");
        publishFullState();
    } else if (topicStr.endsWith("/cmd/status_get")) {
        client.publish(topicStatusPresence.c_str(), "online", true);
        publishFullState();
    }
}

// Hora local, sem bloquear. false enquanto o relógio não estiver certo.
bool horaLocal(time_t& agora, struct tm& t) {
    time(&agora);
    localtime_r(&agora, &t);
    return t.tm_year >= 2024 - 1900;
}

String textoData(const struct tm& t, int hora, int minuto) {
    char buf[24];
    snprintf(buf, sizeof(buf), "%04d-%02d-%02d %02d:%02d", (t.tm_year + 1900) % 10000, t.tm_mon + 1, t.tm_mday, hora, minuto);
    return String(buf);
}

void registarFalha(int i, String quando) {
    boxes[i].falha = quando;
    publishEvent("DOSE_MISSED", i + 1, "FALHA_ENERGIA", "Dose de " + quando + " não foi dada: o armário esteve parado à hora marcada.");
}

void iniciarEsperaSequencia(unsigned long ms) {
    inicioEsperaSequenciaMs = millis();
    esperaSequenciaMs = ms;
    time_t agora;
    struct tm t;
    proximaAberturaEpoch = horaLocal(agora, t) ? agora + (time_t)(ms / 1000) : 0;
}

void cancelarSequencia() {
    sequenciaEmExecucao = false;
    sequenciaPorRetomar = false;
    proximaAberturaEpoch = 0;
    saveStoredPreferences();
}

// Depois de um reinício a meio da sequência: espera pelo relógio e decide.
void retomarSequencia() {
    time_t agora;
    struct tm t;
    if (!horaLocal(agora, t)) return;

    long atraso = (long)(agora - proximaAberturaEpoch);
    if (proximaAberturaEpoch == 0 || atraso > ATRASO_MAX_DOSE_MIN * 60L) {
        time_t prevista = proximaAberturaEpoch == 0 ? agora : proximaAberturaEpoch;
        for (int i = boxAtualSequencia; i < 4; i++) {
            struct tm p;
            localtime_r(&prevista, &p);
            registarFalha(i, textoData(p, p.tm_hour, p.tm_min));
            prevista += (time_t)intervaloDelayMinutos * 60;
        }
        cancelarSequencia();
        publishFullState();
        return;
    }
    sequenciaPorRetomar = false;
    iniciarEsperaSequencia(atraso >= 0 ? 0 : (unsigned long)(-atraso) * 1000);
    publishEvent("SEQUENCE_RESUMED", boxAtualSequencia + 1, "DELAY_MODE", "Sequência retomada depois de um reinício.");
}

void processSequenceLogic() {
    if (!sequenciaEmExecucao) return;
    if (sequenciaPorRetomar) {
        retomarSequencia();
        return;
    }
    if (!trincosLivres()) return;

    // Diferença entre instantes: continua certa quando millis() volta a zero (49,7 dias).
    unsigned long passou = millis() - inicioEsperaSequenciaMs;
    if (passou < esperaSequenciaMs) {
        // A sequência começou sem hora certa e o relógio acertou entretanto.
        if (proximaAberturaEpoch == 0) {
            time_t agora;
            struct tm t;
            if (horaLocal(agora, t)) {
                proximaAberturaEpoch = agora + (time_t)((esperaSequenciaMs - passou) / 1000);
                saveStoredPreferences();
            }
        }
        return;
    }

    pedirAbertura(boxAtualSequencia, "SEQUENCIA_AUTOMATICA");
    boxAtualSequencia++;
    if (boxAtualSequencia < 4) {
        iniciarEsperaSequencia((unsigned long)intervaloDelayMinutos * 60000UL);
        saveStoredPreferences();
    } else {
        cancelarSequencia();
        publishEvent("SEQUENCE_COMPLETED", 0, "DELAY_MODE", "Todas as 4 boxes foram abertas.");
        publishFullState();
    }
}

// Um nível de cima não larga nada com os de baixo fechados. Se uma dose falhou e ficou
// em baixo, a hora seguinte abre esse nível em vez do que estava marcado.
int nivelParaAbrir(int marcado) {
    for (int i = 0; i < marcado; i++) {
        if (!boxes[i].aberta) return i;
    }
    return marcado;
}

void processAgendaLogic() {
    if (modoAtivo != "AGENDA" || !trincosLivres()) return;
    static unsigned long ultimaVerificacaoMs = 0;
    if (millis() - ultimaVerificacaoMs < 500) return;
    ultimaVerificacaoMs = millis();

    time_t agora;
    struct tm t;
    if (!horaLocal(agora, t)) return;
    int minutosAgora = t.tm_hour * 60 + t.tm_min;

    // Ontem ao meio-dia, para as horas que ainda não passaram hoje (e imune à mudança de hora).
    struct tm ontem = t;
    ontem.tm_mday -= 1;
    ontem.tm_hour = 12;
    ontem.tm_isdst = -1;
    mktime(&ontem);

    int naHora = -1;
    int atrasada = -1;
    bool falhou[4] = {false, false, false, false};
    String quando[4];
    int dia[4];
    bool mudou = false;

    for (int i = 0; i < 4; i++) {
        BoxState& b = boxes[i];
        if (!b.ativo || b.hora < 0 || b.hora > 23 || b.minuto < 0 || b.minuto > 59) continue;

        int atraso = minutosAgora - (b.hora * 60 + b.minuto);
        const struct tm& d = atraso >= 0 ? t : ontem;
        if (atraso < 0) atraso += 24 * 60;
        dia[i] = (d.tm_year + 1900) * 1000 + d.tm_yday;
        if (b.ultimoDia == dia[i]) continue;

        if (b.ultimoDia == 0 && atraso > 0) {
            b.ultimoDia = dia[i];  // horário acabado de definir: começa na próxima vez
            mudou = true;
        } else if (atraso <= TOLERANCIA_AGENDA_MIN) {
            if (naHora < 0) naHora = i;  // os outros à mesma hora ficam para a volta seguinte
        } else {
            falhou[i] = true;
            quando[i] = textoData(d, b.hora, b.minuto);
            // Só uma dose atrasada, e de preferência de um nível que ainda tenha feno.
            if (atraso <= ATRASO_MAX_DOSE_MIN &&
                (atrasada < 0 || (boxes[nivelParaAbrir(atrasada)].aberta && !boxes[nivelParaAbrir(i)].aberta))) {
                atrasada = i;
            }
        }
    }

    // Uma dose à hora certa tem prioridade: nunca se junta uma atrasada a essa.
    int marcado = naHora >= 0 ? naHora : atrasada;
    int abrir = marcado >= 0 ? nivelParaAbrir(marcado) : -1;
    if (marcado >= 0) {
        boxes[marcado].ultimoDia = dia[marcado];
        mudou = true;
    }
    for (int i = 0; i < 4; i++) {
        if (!falhou[i] || i == marcado) continue;
        boxes[i].ultimoDia = dia[i];
        registarFalha(i, quando[i]);
        mudou = true;
    }
    if (!mudou) return;

    // Guarda antes de abrir: se a luz falhar agora, a dose não é dada duas vezes.
    saveStoredPreferences();
    if (abrir >= 0) pedirAbertura(abrir, naHora >= 0 ? "AGENDA_AUTOMATICA" : "AGENDA_ATRASADA");
    publishFullState();
}

void iniciarWatchdog() {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    esp_task_wdt_config_t cfg = {};
    cfg.timeout_ms = WATCHDOG_S * 1000;
    cfg.trigger_panic = true;
    esp_task_wdt_reconfigure(&cfg);
#else
    esp_task_wdt_init(WATCHDOG_S, true);
#endif
    esp_task_wdt_add(NULL);
}

void setup() {
    Serial.begin(115200);
    delay(100);
    Serial.println(F("\n=============================================="));
    Serial.println(F(" GallopIT Firmware v2.4 (Timers & Agenda MVP)"));
    Serial.println(F("==============================================\n"));

    pinMode(LED_STATUS_PIN, OUTPUT);
    digitalWrite(LED_STATUS_PIN, LOW);

    for (int i = 0; i < 4; i++) {
        pinMode(RELAY_PINS[i], OUTPUT);
        digitalWrite(RELAY_PINS[i], RELAY_OFF);

        esp_timer_create_args_t args = {};
        args.callback = onRelayTimer;
        args.arg = (void*)(intptr_t)i;
        args.name = "trinco";
        ESP_ERROR_CHECK(esp_timer_create(&args, &relayTimers[i]));
    }

    setenv("TZ", FUSO_HORARIO, 1);
    tzset();
    loadStoredPreferences();

    WiFi.mode(WIFI_STA);
    WiFi.setTxPower(WIFI_POWER_15dBm);
    WiFi.setAutoReconnect(false);  // as tentativas são geridas em gerirWiFi()
    setupMQTTTopics();
    wifiPerdidoMs = millis();
    wifiTentativaMs = millis() - WIFI_RETENTAR_MS;  // primeira tentativa imediata

    client.setServer(DEFAULT_MQTT_SERVER, DEFAULT_MQTT_PORT);
    client.setCallback(mqttCallback);
    client.setBufferSize(2048);
    client.setSocketTimeout(5);

    iniciarWatchdog();
}

void loop() {
    esp_task_wdt_reset();
    handleLedStateMachine();

    // Primeiro o que não pode falhar. A rede vem no fim e nunca condiciona isto.
    processRelays();
    processSequenceLogic();
    processAgendaLogic();

    gerirWiFi();
    if (isAPMode) {
        dnsServer.processNextRequest();
        server.handleClient();
    }
    gerirMQTT();
}
