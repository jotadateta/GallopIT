#ifndef CONFIG_H
#define CONFIG_H

#include <Arduino.h>

// --- Identificadores de Setup e Segurança ---
#define SYSTEM_PREFIX       "gallopit"
#define PROVISIONING_SECRET "GALLOPIT_SECURE_AUTH_KEY_2026" // Chave secreta para setup inicial seguro

// Valores por omissão (antes do provisionamento)
#define DEFAULT_CLIENT_ID  "cliente_demo"
#define DEFAULT_MACHINE_ID "eq_demo_01"

// Credenciais Wi-Fi Padrão / Fallback (Vazias para forçar Modo Setup no arranque inicial)
#define DEFAULT_WIFI_SSID  ""
#define DEFAULT_WIFI_PASS  ""

// Nome do Ponto de Acesso (AP) para Setup Wi-Fi sem fios
#define AP_SETUP_SSID_PREFIX "GallopIT-Setup-"
#define AP_SETUP_PASS        "gallopit123"

// --- Lógica do Módulo de Relés ---
// A maioria dos módulos de relés de 5V para Arduino/ESP32 é Active LOW (ativa com sinal LOW/0V)
const bool RELAY_ACTIVE_LOW = true; 

// --- Definições de Pinos do ESP32 ---
const int RELAY_PINS[4] = {17, 5, 18, 19}; // Pinos das Boxes 1, 2, 3 e 4 (GPIO 17, 5, 18, 19)
const int LED_STATUS_PIN = 2;               // LED de sinalização de estado do armário

// --- Temporizações de Segurança ---
const unsigned long SOLENOID_PULSE_MS = 4000;   // 4 segundos exatos por abertura
const unsigned long PRE_WARNING_MS = 5000;       // 5 segundos de aviso prévio (LED pisca rápido)

// --- Configurações de MQTT (Usando EMQX Public Broker de alta disponibilidade) ---
const char* DEFAULT_MQTT_SERVER = "broker.emqx.io";
const int DEFAULT_MQTT_PORT = 1883;

// --- Relógio (NTP) ---
const char* NTP_SERVER = "pool.ntp.org";
// Portugal continental, com mudança de hora automática. Provisório: a decisão do
// projeto é a app passar a enviar o fuso.
const char* FUSO_HORARIO = "WET0WEST,M3.5.0/1,M10.5.0";

// --- Funcionamento contínuo (falhas de luz e de internet) ---
const int ATRASO_MAX_DOSE_MIN = 60;                 // Dose falhada: dá até 1 h depois, senão só avisa
const int TOLERANCIA_AGENDA_MIN = 2;                // Até aqui a dose conta como dada à hora
const unsigned long PAUSA_ENTRE_TRINCOS_MS = 1000;  // Nunca há dois trincos ligados ao mesmo tempo
const unsigned long WIFI_RETENTAR_MS = 30000;       // Nova tentativa de Wi-Fi
const unsigned long WIFI_RETENTAR_AP_MS = 60000;    // Idem, com o portal de setup aberto
const unsigned long WIFI_RETENTAR_AP_USO_MS = 300000; // Idem, com alguém ligado ao portal
const unsigned long WIFI_ABRIR_PORTAL_MS = 300000;  // Sem Wi-Fi há 5 min: abre também o portal
const unsigned long MQTT_RETENTAR_MIN_MS = 5000;
const unsigned long MQTT_RETENTAR_MAX_MS = 60000;
const int WATCHDOG_S = 60;                          // Reinicia sozinho se o programa bloquear

#endif // CONFIG_H
