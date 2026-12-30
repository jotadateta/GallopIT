# Firmware do GallopIT

Firmware do armário (ESP32, PlatformIO, Arduino, PubSubClient, ArduinoJson).

## O que faz hoje

- Liga ao Wi-Fi guardado e tenta para sempre; ao fim de 5 min sem rede abre também o portal `GallopIT-Setup-<MAC>` em `http://192.168.4.1`.
- Corre a agenda e a sequência sem depender da rede e recupera de quebras de luz (regras em [docs/protocolo-mqtt.md](../docs/protocolo-mqtt.md)).
- Reinicia sozinho se o programa bloquear durante 60 s (watchdog).
- Liga ao broker MQTT e trata os comandos descritos em [docs/protocolo-mqtt.md](../docs/protocolo-mqtt.md).
- Cada abertura dá um pulso de 4 s ao trinco do nível (relés Active-LOW nos GPIO 17, 5, 18, 19 para os níveis 1 a 4).
- Guarda na flash (NVS) o estado `ABERTA`/`ARMADA`, o modo, o intervalo e o progresso da sequência, os horários e as doses falhadas.
- LED de estado no GPIO 2: pisca lento à procura de Wi-Fi ou em modo setup, fixo 4 s durante uma abertura.

## Comandos

```bash
pio run              # compilar
pio run -t upload    # gravar
pio device monitor   # consola série a 115200
```

## Próximos passos (decididos)

- Relógio próprio (RTC DS3231) para saber as horas depois de uma quebra de luz sem internet.
- Fuso horário enviado pela app, sem ser preciso mudar o firmware.
- Respeitar a ordem de baixo para cima também nos comandos manuais.
- Luz RGB para ver ao longe se há feno, se está a meio ou se vai dispensar (inclui o aviso prévio).
