# GallopIT: instruções para o Claude

GallopIT (antes "EquiLock") é um sistema IoT para cavalariças: um armário com ESP32 abre as fechaduras solenoides de 4 boxes (pulso de 4 s), por comando manual, sequência temporizada ou agenda (NTP), comandado por uma web app via MQTT. O projeto é do João, está em fase de MVP v1.0 e foi iniciado no Antigravity (Google AI Studio gerou a web app). Responder em português de Portugal.

## Componentes

| Pasta | O quê | Stack |
| --- | --- | --- |
| `firmware/` | Firmware do armário | ESP32, PlatformIO, Arduino, PubSubClient, ArduinoJson 6 |
| `web/equilock-app/` | Painel web (controlo, sequência, agenda, auditoria, utilizadores) | React 19, Vite 6, Tailwind 4, mqtt.js, Supabase |
| `Python-Tester/` | Tester MQTT interativo para validar hardware | Python, paho-mqtt |
| `docs/` | Manuais (LaTeX e Markdown), plano de negócio, plano de validação | `GallopIT.pdf` é o manual compilado |
| `mqtt/` | Notas de configuração do broker | |

## Factos técnicos

- Broker: `broker.emqx.io` (público). Firmware e tester na porta 1883; web app em `wss://broker.emqx.io:8084/mqtt`.
- Tópicos: `gallopit/{client_id}/{machine_id}/...` (ver `README.md` e `docs/manual_utilizador.md`).
- Relés Active-LOW nos GPIO 17, 5, 18, 19 (boxes 1 a 4); LED de estado no GPIO 2. Estado ARMADA/ABERTA guardado em NVS.
- Sem Wi-Fi configurado, o ESP32 abre o AP `GallopIT-Setup-<MAC>` com portal em `http://192.168.4.1`.
- Supabase: URL e chave publishable em `src/lib/supabaseClient.ts`; esquema em `supabase_schema_rbac.sql`. Papéis: DEVELOPER, CLIENT_ADMIN, OPERATOR. Sem Supabase, a app usa dados demo em `localStorage`.
- Deploy da web app: Cloudflare Workers ligado ao GitHub, root `web/equilock-app`, build `npm run build`, deploy `npx wrangler deploy`.

## Comandos

- Web: `cd web/equilock-app && npm install && npm run dev` (porta 3000); `npm run lint` verifica tipos; `npm run build`.
- Firmware: `cd firmware && pio run` (compilar), `pio run -t upload`, `pio device monitor` (115200).
- Tester: `cd Python-Tester && pip install -r requirements.txt && python gallopit_tester.py`.

## Regras

- Nunca publicar segredos. `.env*`, `*.local` e `firmware/src/secrets.h` estão no `.gitignore`.
- Não fazer force-push nem apagar conteúdo no GitHub sem o João confirmar.
- Commits pequenos, em estilo Conventional Commits (`feat(firmware): ...`, `docs: ...`), como no histórico.
- Alterações a pinos, tópicos MQTT ou tempos têm de ser refletidas em firmware, web app, tester e manuais ao mesmo tempo.

## Dívida técnica conhecida

- Valores sensíveis estão no código e no histórico público: `PROVISIONING_SECRET` e `AP_SETUP_PASS` (firmware e tester), login fixo `jota`/`jota123` em `App.tsx`, e um "bypass" ADMIN em `loginWithCredentials` que aceita qualquer password. Antes de ir para clientes reais: trocar a chave de provisionamento, passá-la para `secrets.h` local e retirar os bypasses.
- O broker público não tem autenticação: qualquer pessoa que saiba os tópicos pode abrir boxes.
- `package.json` ainda traz dependências do template do AI Studio que a app não usa (`@google/genai`, `express`, `dotenv`).
