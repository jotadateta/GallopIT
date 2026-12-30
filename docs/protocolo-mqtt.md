# Protocolo MQTT do GallopIT

Referência dos tópicos tal como o firmware atual (`firmware/src/main.cpp`) os trata. Se mudares um tópico, muda também a web app (`web/equilock-app/src/lib/mqttClient.ts`) e o tester (`Python-Tester/`).

- Broker atual: `broker.emqx.io` (público, sem autenticação). Firmware e tester na porta 1883; web app em `wss://broker.emqx.io:8084/mqtt`.
- Base: `gallopit/{client_id}/{machine_id}`. Antes do provisionamento: `cliente_demo/eq_demo_01`.
- "Box N" é o nível N do armário (N = 1 a 4). O nível 1 é a prateleira mais baixa e tem de abrir primeiro.

## Comandos (app → armário)

| Tópico | Payload | Efeito |
| --- | --- | --- |
| `{base}/cmd/open` | `{"box": N}` (`"all"` é ignorado) | Pulso de 4 s no trinco do nível N e marca `ABERTA`. |
| `{base}/cmd/arm` | `{"box": N}` ou `{"box": "all"}` | Marca o nível como `ARMADA` (prateleira recarregada e fechada). |
| `{base}/box/N/open` | qualquer | Igual a `cmd/open`. Não existe `box/all/open`: os níveis abrem um a um. |
| `{base}/box/N/arm`, `{base}/box/all/arm` | qualquer | Igual a `cmd/arm`. |
| `{base}/box/N/schedule` | `"HH:MM"` ou `"OFF"` | Hora diária do nível N. |
| `{base}/cmd/schedule` | `{"box": N, "hora": H, "minuto": M, "ativo": true}` | Igual, em JSON. |
| `{base}/cmd/mode` | `"DELAY"`, `"AGENDA"` ou `{"modo": ..., "intervalo_minutos": X}` | Muda o modo. |
| `{base}/cmd/timer_min` | `"X"` | Minutos entre níveis na sequência (passa a `DELAY`). |
| `{base}/cmd/start_sequence` | `{}` | Abre os níveis 1 a 4 por ordem, com X minutos entre eles. |
| `{base}/cmd/stop_sequence` | `{}` | Cancela a sequência. |
| `{base}/cmd/ping` | `{}` | Responde em `status/presence` e publica um evento `PONG`. |
| `{base}/cmd/status_get` | `{}` | Republica o estado completo. |

## Estado (armário → app)

| Tópico | Retido | Conteúdo |
| --- | --- | --- |
| `{base}/status/presence` | sim | `online` / `offline` (LWT). |
| `{base}/status/state` | sim | JSON: `modo_ativo`, `intervalo_minutos`, `sequencia_em_execucao`, `firmware`, `wifi_rssi` e `boxes[]` com `box`, `hora`, `minuto`, `ativo`, `rele_ativo`, `status`, `dose_falhada` (`AAAA-MM-DD HH:MM` da dose não dada, ou vazio; limpa-se ao abrir ou armar o nível). |
| `{base}/status/event` | não | JSON: `evento`, `box`, `origem`, `mensagem`, `timestamp` (millis). `DOSE_MISSED`: dose não dada. `SEQUENCE_RESUMED`: sequência retomada depois de um reinício. |
| `{base}/status/mode`, `status/timer_min`, `status/sequence` | sim | Valores soltos. |
| `{base}/box/N/status` | sim | `ABERTA` / `ARMADA`. |
| `{base}/box/N/schedule/status` | sim | `HH:MM` ou `DESATIVADO`. |

## Provisionamento

1. Ao ligar ao broker, o armário publica (retido) em `gallopit/discovery/announcement` o MAC e o seu `setup_topic`.
2. Um DEVELOPER publica em `gallopit/setup/{MAC}/config` um JSON com `secret_key`, `client_id`, `machine_id` e, opcionalmente, `wifi_ssid` e `wifi_pass`.
3. A resposta chega em `gallopit/setup/{MAC}/status` (`PROVISIONED_SUCCESS` ou `REJECTED_*`).

## Quebras de luz e de internet

- A agenda e a sequência não dependem da ligação: correm sem Wi-Fi e sem broker, desde que o relógio esteja certo.
- Dose falhada: é dada até 60 min depois da hora (`ATRASO_MAX_DOSE_MIN`), no máximo uma. As restantes, ou passado esse tempo, não abrem e ficam em `dose_falhada`.
- Se um nível de baixo ficou por abrir, a hora seguinte da agenda abre esse nível, porque um nível de cima não larga nada com os de baixo fechados.
- Sequência interrompida: retoma no nível seguinte; se passou mais de 60 min, é cancelada e os níveis em falta ficam em `dose_falhada`.
- Os trincos abrem um de cada vez, com 1 s de pausa. O corte aos 4 s não depende da rede.
- Sem Wi-Fi: tenta de novo a cada 30 s. Ao fim de 5 min abre também o portal de setup, sem deixar de tentar.

## Limitações conhecidas do firmware atual

- Comando manual sem ordem forçada: abrir um nível de cima com os de baixo fechados é aceite (e não cai nada).
- Não há aviso prévio nem proteção contra comandos repetidos.
- Não há RTC: depois de uma quebra de luz só sabe as horas quando a internet voltar. Até lá a agenda espera.
- `ABERTA` quer dizer que o trinco recebeu ordem, não que a prateleira caiu (não há sensor).
- O fuso está fixo em Portugal continental, com mudança de hora automática. A ideia é a app passar a enviar o fuso.
