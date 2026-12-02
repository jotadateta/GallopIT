# GallopIT Web App (equilock-app)

Painel de controlo das cavalariças: React 19 + Vite 6 + Tailwind 4, MQTT por WebSocket seguro e Supabase (autenticação, RBAC e auditoria).

## Correr localmente

Requisitos: Node.js 20+ (ou Bun).

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # verificação de tipos (tsc --noEmit)
npm run build    # gera dist/
```

## Deploy

Cloudflare Workers (assets estáticos), configurado em `wrangler.toml` (projeto `gallopit`). Ver o README na raiz do repositório.

## Base de dados

O esquema Supabase com RBAC está em `supabase_schema_rbac.sql`.
