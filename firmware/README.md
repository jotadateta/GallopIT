# Firmware do GallopIT

Firmware do armário (ESP32, PlatformIO, Arduino, PubSubClient, ArduinoJson).

## O que faz hoje

- Liga ao Wi-Fi guardado; se não conseguir, abre o portal `GallopIT-Setup-<MAC>` em `http://192.168.4.1`.
- Liga ao broker MQTT e trata os comandos descritos em [docs/protocolo-mqtt.md](../docs/protocolo-mqtt.md).
- Cada abertura dá um pulso de 4 s ao trinco do nível (relés Active-LOW nos GPIO 17, 5, 18, 19 para os níveis 1 a 4).
- Guarda na flash (NVS) o estado `ABERTA`/`ARMADA`, o modo, o intervalo da sequência e os horários.
- LED de estado no GPIO 2: pisca lento à procura de Wi-Fi ou em modo setup, fixo 4 s durante uma abertura.

## Comandos

```bash
pio run              # compilar
pio run -t upload    # gravar
pio device monitor   # consola série a 115200
```

## Próximos passos (decididos)

- Relógio próprio e memória para correr a agenda sem internet (ESP32 ou outro microcontrolador).
- Fuso horário enviado pela app, sem ser preciso mudar o firmware.
- Bloquear "abrir todas" ao mesmo tempo por causa do pico de corrente, e respeitar a ordem de baixo para cima.
- Luz RGB para ver ao longe se há feno, se está a meio ou se vai dispensar (inclui o aviso prévio).
