# GallopIT: design system "Clube equestre"

Direção visual da web app (`web/equilock-app`). Começou com a skill [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (estilo *Minimalism & Swiss*) e evoluiu, a pedido do João, para uma versão mais premium com identidade equestre (pares tipográficos "Classic Elegant" e paleta "Luxury/Premium" da skill, adaptados).

## Princípios

- **Identidade de clube hípico.** Verde-floresta, creme e latão; títulos em serifa; pequenos detalhes de selaria (filetes de latão, numeração romana das boxes).
- **Calma e clareza.** O produto existe para que os cavalos sejam alimentados a horas sem stress. Uma ação principal por box, estado legível de relance.
- **Feita para o estábulo.** Telemóvel, luz do dia e madrugada: tema claro por defeito, escuro automático (`prefers-color-scheme`), alvos de toque de 44 px ou mais.
- **O estado nunca depende só da cor.** Cada estado tem ilustração, ícone e texto.

## Cores (tokens semânticos)

Definidas em `src/index.css` como variáveis CSS e expostas ao Tailwind com `@theme inline`. Nos componentes usar só estes nomes (`bg-surface`, `text-ink-2`, `bg-primary`, `text-brass`…), nunca cores Tailwind cruas.

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `canvas` | `#F5F0E6` | `#0E1813` | Fundo (creme, com grão de papel subtil) |
| `surface` | `#FFFDF8` | `#14221A` | Cartões, modais |
| `subtle` | `#EDE5D6` | `#1B2C22` | Fundos secundários |
| `line` / `line-strong` | `#E2D8C5` / `#CBBD9F` | `#25372C` / `#364B3E` | Bordas |
| `ink` / `ink-2` / `ink-3` | `#17261D` / `#46564B` / `#5F6C62` | `#F1EBDD` / `#C2BBA9` / `#95A096` | Texto |
| `primary` | `#1F3D2B` | `#C9A96A` | Verde-floresta (claro) ou latão (escuro): ações, box **Fechada** |
| `accent` | `#A4661A` | `#E0A458` | Âmbar: box **Aberta**, pulso da solenoide |
| `brass` | `#A88449` | `#C9A96A` | Latão: marca, filetes, sobretítulos, foco |
| `band` | `#1A3324` | `#0A120E` | Faixa do cabeçalho, navegação, consola |
| `danger` | `#A3261C` | `#F08A7E` | Offline, erros, parar |

## Tipografia

- **Playfair Display** (500, 600, itálico 500): títulos, nomes das boxes, saudação.
- **Inter** (400, 500, 600): interface e texto corrente. Campos a 16 px.
- **JetBrains Mono**: horas, consola MQTT, tópicos.
- Sobretítulos (`.eyebrow`): Inter 11 px, maiúsculas, espaçamento 0,14 em, em latão.

## Elementos de identidade

- **Ferradura** (`Horseshoe`, `BrandMark`): marca da app, em latão sobre verde.
- **Porta de box** (`StallDoor`): meia-porta com travessa em X quando fechada; folha aberta e interior visível quando aberta.
- **Numeração romana** (Box I a IV) e **filete de latão** (`.brass-rule`).
- **Armário animado** (ecrã das boxes, `src/components/Armario.tsx`): o protótipo real visto de frente, em perfil de alumínio e policarbonato alveolar, sobre rodízios. Cada nível é uma prateleira com um fardo de feno, presa por uma dobradiça (esquerda) e por um trinco elétrico no montante (direita). Quando uma prateleira passa de cheia a vazia (abertura manual, agendada ou reportada pelo armário), o trinco recolhe, a prateleira cai na dobradiça e o fardo desce até à rampa do fundo e sai pela abertura de baixo. Se abrirem várias ao mesmo tempo, a animação mostra-as por ordem, de baixo para cima. Ao armar, o fardo volta a aparecer. No topo, a luz de estado (verde cheio, âmbar a meio, vermelho vazio, azul a dispensar) antecipa a futura luz RGB. O botão "Ver como funciona" corre uma demonstração local que não envia comandos. Ao lado, a lista de prateleiras (IV em cima) com o botão de cada nível; Abrir fica desativado ("Abre depois do nível N") enquanto houver um nível abaixo com feno. Tokens `--alu*`, `--pc-*`, `--hay*`, `--twine`, `--latch`, `--wheel`; classes em `src/index.css` na secção "Armário animado".
- **Saudação** no ecrã das boxes: data, "Bom dia / Boa tarde / Boa noite", resumo do estado e próxima abertura agendada.

## Forma e movimento

- Cartões `.card-premium`: cantos de 20 px, sombra suave e profunda, filete superior em latão (âmbar se a box estiver aberta).
- Entrada dos cartões com `rise` (420 ms, em escada), barra de 4 s do pulso e ponto de presença a pulsar. Tudo desligado com `prefers-reduced-motion`.

## Padrões

- **Abrir todas** pede um segundo toque para confirmar (expira em 4 s).
- Sem ligação ao broker, aparece um aviso e os comandos ficam desativados.
- Navegação: abas com sublinhado em latão (tablet/desktop), barra inferior verde no telemóvel.

Capturas de referência em `docs/ui/`.
