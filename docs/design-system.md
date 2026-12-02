# GallopIT: design system "cavalariça calma"

Direção visual da web app (`web/equilock-app`), gerada com a skill [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (estilo *Minimalism & Swiss*, paleta base "Agriculture/Farm Tech") e afinada ao tema do projeto.

## Princípios

- **Calma e clareza.** O produto existe para que os cavalos sejam alimentados a horas sem stress. A interface não grita: sem brilhos, gradientes nem maiúsculas.
- **Uma ação principal por ecrã.** O estado de cada box lê-se de relance.
- **Feita para o estábulo.** Uso ao telemóvel, à luz do dia e de madrugada: tema claro por defeito, escuro automático (`prefers-color-scheme`), alvos de toque de 44 px ou mais.
- **O estado nunca depende só da cor.** Cada estado tem ícone e texto.

## Cores (tokens semânticos)

Definidas em `src/index.css` como variáveis CSS e expostas ao Tailwind com `@theme inline`. Nos componentes usar só estes nomes (`bg-surface`, `text-ink-2`, `bg-primary`…), nunca cores Tailwind cruas nem hex.

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `canvas` | `#FAF9F6` | `#131211` | Fundo da página (linho) |
| `surface` | `#FFFFFF` | `#1C1B19` | Cartões, modais |
| `subtle` | `#F5F5F4` | `#252321` | Fundos secundários, hover |
| `line` / `line-strong` | `#E7E5E4` / `#D6D3D1` | `#2E2B28` / `#44403C` | Bordas |
| `ink` / `ink-2` / `ink-3` | `#1C1917` / `#57534E` / `#78716C` | `#F5F5F4` / `#B5AFA9` / `#8F8882` | Texto principal, secundário, terciário |
| `primary` | `#2F5D3A` | `#86B391` | Verde-floresta: ações principais, box **Armada** |
| `accent` | `#A16207` | `#D9A441` | Couro/sela: box **Aberta**, pulso da solenoide |
| `danger` | `#B91C1C` | `#F87171` | Offline, erros, parar |

Cada cor de estado tem uma variante `-soft` (fundo) e `-ink` (texto sobre esse fundo).

## Tipografia

- **Inter** (400, 500, 600) para toda a interface. Corpo a 16 px nos campos, 14 px no texto corrente, nada abaixo de 12 px.
- **JetBrains Mono** (400, 500) só para dados técnicos: consola MQTT, horas, IDs de cliente/armário.
- Títulos: `text-xl font-semibold` (ecrã), `text-base`/`text-lg font-semibold` (cartão).

## Forma e movimento

- Cantos `rounded-xl` (botões, campos) e `rounded-2xl` (cartões). Sombras quase nulas.
- Transições de cor de 150 ms. A única animação é a barra de 4 s do pulso da solenoide, desligada com `prefers-reduced-motion`.
- Foco visível em verde-floresta (`:focus-visible`).

## Padrões

- **Abrir todas** pede um segundo toque para confirmar (expira em 4 s).
- Sem ligação ao broker, aparece um aviso no topo e os comandos ficam desativados.
- Navegação: abas sublinhadas em tablet/desktop, barra inferior no telemóvel.

Capturas de referência em `docs/ui/`.
