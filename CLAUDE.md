# GallopIT: instruções para o Claude

GallopIT é um dispensador automático de feno para boxes de cavalos. O armário tem prateleiras presas por dobradiças e seguras por trincos elétricos; quando um trinco abre (pulso de 4 s), a prateleira cai por gravidade e a dose cai. As prateleiras abrem por ordem, de baixo para cima (nível 1 é o mais baixo): um nível de cima não larga nada com os de baixo fechados. O protótipo (V0.1, estado do código no commit `1a12e46`) tem 4 níveis e um ESP32, comandado por uma web app via MQTT (manual, sequência temporizada ou agenda por NTP). O projeto é do João, está em fase de protótipo e vai ser reconstruído quase do zero. A web app nasceu no Google AI Studio. Responder em português de Portugal.

## Componentes

| Pasta | O quê | Stack |
| --- | --- | --- |
| `firmware/` | Firmware do armário | ESP32, PlatformIO, Arduino, PubSubClient, ArduinoJson 6 |
| `web/equilock-app/` | Painel web (controlo, sequência, agenda, auditoria, utilizadores) | React 19, Vite 6, Tailwind 4, mqtt.js, Supabase |
| `web/site/` | Site público em gallopit.alberlabs.pt: conceito, calculadora de armários e área de produção (ver o README da pasta) | JS sem framework, three.js, Cloudflare Worker + KV |
| `Python-Tester/` | Tester MQTT interativo para validar hardware | Python, paho-mqtt |
| `docs/` | Protocolo MQTT, design system, capturas da UI, tarefas de hardware | |
| `mqtt/` | Notas de configuração do broker | |

## Factos técnicos

- Broker: `broker.emqx.io` (público). Firmware e tester na porta 1883; web app em `wss://broker.emqx.io:8084/mqtt`.
- Tópicos: `gallopit/{client_id}/{machine_id}/...` (ver `docs/protocolo-mqtt.md`).
- Relés Active-LOW nos GPIO 17, 5, 18, 19 (níveis 1 a 4); LED de estado no GPIO 2. Estado ARMADA/ABERTA guardado em NVS.
- Sem Wi-Fi configurado, o ESP32 abre o AP `GallopIT-Setup-<MAC>` com portal em `http://192.168.4.1`.
- Supabase: URL e chave publishable em `src/lib/supabaseClient.ts`; esquema em `supabase_schema_rbac.sql`. Papéis: DEVELOPER, CLIENT_ADMIN, OPERATOR. Sem Supabase, a app usa dados demo em `localStorage`.
- Deploy do site: Worker `gallopit-site`, root `web/site`, a cada push no `main`. A app está em app.gallopit.alberlabs.pt.
- Deploy da web app: Cloudflare Workers ligado ao GitHub, root `web/equilock-app`, build `npm run build`, deploy `npx wrangler deploy`. O nome da pasta é histórico; mudá-lo obriga a mudar o root no Cloudflare.

## Decisões para o próximo hardware/firmware

- Relógio e memória próprios no microcontrolador para funcionar sem internet.
- O fuso horário e a hora de verão vêm da app; o firmware não muda.
- Proibir "abrir todas" em simultâneo (pico de corrente) e forçar a ordem de baixo para cima.
- Luz RGB/3 cores visível ao longe (tem feno, a meio, vai dispensar), que também faz o aviso prévio.
- V1.0 (em projeto, ainda não construída): cabides nas laterais, luz RGB, controlador novo por escolher e suporte de câmara com alimentação num canto; a câmara é opcional. Sem LoRa: precisa de internet ou dados móveis. O site apresenta a V1.0.
- O plano de negócio antigo foi apagado e tem de ser refeito.

## Comandos

- Web: `cd web/equilock-app && npm install && npm run dev` (porta 3000); `npm run lint` verifica tipos; `npm run build`.
- Firmware: `cd firmware && pio run` (compilar), `pio run -t upload`, `pio device monitor` (115200).
- Tester: `cd Python-Tester && pip install -r requirements.txt && python gallopit_tester.py`.

## Regras

- Nunca publicar segredos. `.env*`, `*.local` e `firmware/src/secrets.h` estão no `.gitignore`.
- Não fazer force-push nem apagar conteúdo no GitHub sem o João confirmar.
- Commits pequenos, em estilo Conventional Commits (`feat(firmware): ...`, `docs: ...`), como no histórico.
- Alterações a pinos, tópicos MQTT ou tempos têm de ser refletidas em firmware, web app, tester e `docs/protocolo-mqtt.md` ao mesmo tempo.

## Dívida técnica conhecida

- Valores sensíveis estão no código e no histórico público: `PROVISIONING_SECRET` e `AP_SETUP_PASS` (firmware e tester), login fixo `jota`/`jota123` em `App.tsx`, e um "bypass" ADMIN em `loginWithCredentials` que aceita qualquer password. Antes de ir para clientes reais: trocar a chave de provisionamento, passá-la para `secrets.h` local e retirar os bypasses.
- O broker público não tem autenticação: qualquer pessoa que saiba os tópicos pode abrir níveis.
