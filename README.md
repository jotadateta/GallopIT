# GallopIT

Dispensador automático de feno para boxes de cavalos, comandado por uma web app.

O armário tem prateleiras presas por dobradiças e seguras por trincos elétricos. Quando um trinco abre, a prateleira cai por gravidade e a dose cai para a box. As prateleiras abrem por ordem, de baixo para cima: o nível 1 (o mais baixo) dá a primeira dose, depois o nível 2, e assim por diante. Um nível de cima não larga nada enquanto os de baixo estiverem fechados.

O protótipo atual tem 4 níveis, um ESP32 com módulo de 4 relés e trincos de 12 V.

## Estado

Protótipo de bancada. A web app está publicada no Cloudflare; o firmware funciona com Wi-Fi e broker MQTT público. Pendências físicas em [docs/gestao_tarefas_hardware.md](docs/gestao_tarefas_hardware.md) e limitações do firmware em [docs/protocolo-mqtt.md](docs/protocolo-mqtt.md#limitações-conhecidas-do-firmware-atual).

## Como funciona

1. **Instalação:** sem Wi-Fi guardado, o ESP32 cria a rede `GallopIT-Setup-<MAC>`; o Wi-Fi configura-se em `http://192.168.4.1`. Depois o armário é associado a um cliente por MQTT ([provisionamento](docs/protocolo-mqtt.md#provisionamento)).
2. **Comunicação:** armário e web app falam por MQTT, nos tópicos `gallopit/{client_id}/{machine_id}/...` ([protocolo](docs/protocolo-mqtt.md)).
3. **Operação:** na web app abre-se um nível à mão, corre-se uma sequência temporizada (níveis 1 a 4 com X minutos entre eles) ou define-se uma hora diária por nível (agenda por NTP).
4. **Estado:** cada abertura é um pulso de 4 s; o nível fica `ABERTA` até o tratador recarregar a prateleira e a "armar" na app.
5. **Utilizadores:** `DEVELOPER`, `CLIENT_ADMIN` (dono da cavalariça) e `OPERATOR` (tratador), com Supabase. Sem Supabase, a app usa dados de demonstração no browser.

## Estrutura

| Pasta | O quê |
| --- | --- |
| `firmware/` | Firmware do ESP32 (PlatformIO, Arduino) |
| `web/equilock-app/` | Web app (React 19, Vite 6, Tailwind 4, mqtt.js, Supabase), publicada no Cloudflare Workers |
| `Python-Tester/` | Tester MQTT interativo para validar o hardware |
| `mqtt/` | Notas para montar um broker próprio |
| `docs/` | Protocolo MQTT, design system, capturas da interface e tarefas de hardware |

A pasta da web app ainda se chama `equilock-app` porque o Cloudflare faz o build a partir dela. Mudar o nome obriga a mudar o "Root directory" nas definições do Cloudflare.

## Arranque rápido

| Parte | Comandos |
| --- | --- |
| Web app | `cd web/equilock-app && npm install && npm run dev` (porta 3000) |
| Firmware | `cd firmware && pio run -t upload && pio device monitor` |
| Tester | `cd Python-Tester && pip install -r requirements.txt && python gallopit_tester.py` |

## Deploy da web app

Cloudflare Workers ligado a este repositório: root `web/equilock-app`, build `npm run build`, deploy `npx wrangler deploy`. Os branches têm pré-visualização própria.
