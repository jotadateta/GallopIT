# Site GallopIT

Site público com a calculadora de armários, e a área de produção onde chegam os projetos dos clientes. Corre num Cloudflare Worker (`gallopit-site`), separado da app (`web/equilock-app`).

| Ficheiro | O quê |
| --- | --- |
| `src/regras.mjs` | Todas as regras do armário: medidas, peso, cortes, furos, ferragens, trincos. Os valores por confirmar estão em `SUPOSTOS` |
| `src/armario3d.mjs` | Armário em 3D, usado no site e nos renders |
| `src/worker.mjs` | Recebe os projetos (`POST /api/projetos`) e protege `/producao/` |
| `public/` | Páginas, estilos, marca e imagens |
| `scripts/renders.mjs` | Volta a gerar as imagens de `public/img/` |

Comandos: `npm install`, `npm test`, `npm run dev`, `npm run build`.

O servidor recalcula cada projeto com as mesmas regras e guarda-o num KV durante um ano. A área de produção pede a palavra-passe do segredo `PRODUCAO_PASSWORD` (utilizador: qualquer). Sem esse segredo fica fechada. Para testar localmente, pôr `PRODUCAO_PASSWORD=...` em `.dev.vars`.

Os limites de peso são estimativas, por ensaiar.
