# GallopIT: Sistema de Cavalariça Inteligente IoT (v1.0 Estável MVP)

> **GallopIT v1.0 - Versão Estável de Lançamento MVP**  
> Repositório oficial contendo o firmware para ESP32, a aplicação Web em React + Vite + Tailwind, o utilitário Python Tester e a documentação completa de campo em LaTeX e Markdown.

---

## 🚀 Visão Geral do Sistema

O **GallopIT v1.0** é uma plataforma IoT completa para gestão inteligente de baias (boxes) em cavalariças modernas. O sistema permite controlo remoto das fechaduras solenoides (pulsos de 4s), agendamento por horário (NTP) ou temporizador sequencial, monitorização de presença e histórico de auditoria em tempo real.

---

## 📁 Estrutura do Repositório

```text
GallopIT/
├── README.md                  # Este ficheiro
├── CLAUDE.md                  # Contexto do projeto para o Claude
├── docs/
│   ├── GallopIT.pdf           # Manual compilado (a partir de manual_instrucoes.tex)
│   ├── manual_instrucoes.tex  # Manual oficial de instalação e suporte telefónico (LaTeX)
│   ├── manual_instalacao_cliente_mvp.md # Guia de campo para o técnico
│   ├── manual_utilizador.md   # Especificação operacional, RBAC e tópicos MQTT
│   ├── design-system.md       # Design system da web app (cores, tipografia, padrões)
│   ├── ui/                    # Capturas de referência da interface
│   ├── plano_validacao_mvp.md # Plano de validação do MVP
│   ├── gestao_tarefas_hardware.md # Plano de ação de hardware e mecânica
│   ├── business_plan.md/.tex  # Plano de negócios (SaaS)
│   └── prompts/               # Prompts usados para gerar a web app (AI Studio)
├── firmware/                  # ESP32 (PlatformIO, Arduino)
│   ├── platformio.ini
│   └── src/config.h, main.cpp # Pinos, tempos, segredo de provisionamento / firmware
├── web/equilock-app/          # Web app React 19 + Vite 6 + Tailwind (Cloudflare)
├── Python-Tester/             # Tester MQTT interativo (paho-mqtt)
└── mqtt/                      # Notas de configuração do broker
```

## ⚡ Arranque rápido

| Parte | Comandos |
| :--- | :--- |
| Web app | `cd web/equilock-app && npm install && npm run dev` |
| Firmware | `cd firmware && pio run -t upload && pio device monitor` |
| Tester | `cd Python-Tester && pip install -r requirements.txt && python gallopit_tester.py` |
| Manual PDF | `cd docs && pdflatex manual_instrucoes.tex` |

## 🔐 Configuração fora do repositório

Não há ficheiros `.env` obrigatórios. Segredos novos vão para `.env.local` (web) ou para um `secrets.h` local (firmware), ambos ignorados pelo git. As credenciais do Supabase, do Cloudflare e do GitHub configuram-se nos respetivos painéis.

---

## 🛠️ Especificações Técnicas (v1.0 Estável)

1. **Web App React (Pronta para Cloudflare):**
   * Interface moderna com suporte para controlo manual de baias, re-armamento, agendamentos, timers, simulador embutido e consola de auditoria.
   * Conexão via **WebSocket Seguro (WSS)** ao broker MQTT público de alta disponibilidade (`wss://broker.emqx.io:8084/mqtt`).
   * Validação de PING com timeout de 3,5s (sinaliza automaticamente `ESP32: OFFLINE` quando desligado).

2. **Firmware ESP32:**
   * **Active-LOW Relay Logic:** Previne disparos acidentais das fechaduras solenoides durante o boot.
   * **Estado Latch Permanente (NVS Flash):** Preserva o estado `ARMADA` vs `ABERTA` mesmo em caso de falha de energia.
   * **Captive Portal AP:** Cria a rede `GallopIT-Setup-[MAC]` em `http://192.168.4.1` para configuração manual de Wi-Fi sem necessidade de reprogramação.

---

## 🌩️ Como Fazer Deploy da Web App no Cloudflare

Para colocar o site online no Cloudflare:

1. Acede ao painel do **Cloudflare Dashboard** $\rightarrow$ **Workers & Pages** $\rightarrow$ **Create Application** $\rightarrow$ **Connect to Git**.
2. Seleciona o teu repositório GitHub: `jotadateta/GallopIT`.
3. Configura os parâmetros de Build:
   * **Root directory:** `web/equilock-app`
   * **Build command:** `bun run build` (ou `npm run build`)
   * **Deploy command:** `npx wrangler deploy`
4. Clica em **Save and Deploy**. Em 1 minuto o teu site estará online no Cloudflare!

---

## 📡 Tabela Rápida de Tópicos MQTT

Tópico base: `gallopit/{client_id}/{machine_id}/...`

| Ação / Sinal | Tópico | Payload | Função |
| :--- | :--- | :--- | :--- |
| **Abrir Box 1** | `.../box/1/open` | `{}` | Ativa solenoide 1 (4s) e marca `ABERTA`. |
| **Armar Box 1** | `.../box/1/arm` | `{}` | Marca Box 1 como `ARMADA`. |
| **Status Box 1** | `.../box/1/status` | - | Retorna `"ABERTA"` ou `"ARMADA"` (Retained). |
| **PING Teste** | `.../cmd/ping` | `{}` | Responde com `PONG` em `< 20ms`. |
| **Presença** | `.../status/presence` | - | Retorna `"online"` ou `"offline"`. |
| **Estado Total** | `.../status/state` | - | Payload JSON completo de telemetria (1024B). |

---
*GallopIT v1.0 - Plataforma Autónoma de Cavalariças IoT*
