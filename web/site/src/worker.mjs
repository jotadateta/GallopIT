import { calcular } from './regras.mjs';

const UM_ANO = 60 * 60 * 24 * 365;
const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });
const texto = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

async function igual(a, b) {
  const h = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [x, y] = await Promise.all([h(a), h(b)]);
  const u = new Uint8Array(x), v = new Uint8Array(y); let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

async function autorizado(req, env) {
  if (!env.PRODUCAO_PASSWORD) return false;
  const [tipo, cod] = (req.headers.get('authorization') ?? '').split(' ');
  if (tipo !== 'Basic' || !cod) return false;
  let claro; try { claro = new TextDecoder().decode(Uint8Array.from(atob(cod), c => c.charCodeAt(0))); } catch { return false; }
  return igual(claro.slice(claro.indexOf(':') + 1), env.PRODUCAO_PASSWORD);
}

export function lerPedido(c) {
  const erros = {};
  const contacto = { nome: texto(c.nome, 100), email: texto(c.email, 200), telefone: texto(c.telefone, 40), local: texto(c.local, 120), mensagem: texto(c.mensagem, 2000) };
  if (!contacto.nome) erros.nome = 'Escreve o teu nome.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacto.email)) erros.email = 'Escreve um email válido.';
  const quantidade = Number(c.quantidade ?? 1);
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 200) erros.quantidade = 'Escolhe entre 1 e 200 armários.';
  const a = c.armario ?? {}, pedido = {};
  for (const k of ['largura', 'profundidade', 'niveis', 'fenoPorNivel', 'passo']) if (a[k] != null) pedido[k] = Number(a[k]);
  if (a.camara === true) pedido.camara = true;
  const r = calcular(pedido);
  if (!r.ok) erros.armario = r.erros.join(' ');
  return { erros, contacto, quantidade, pedido, r };
}

async function receber(req, env) {
  if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('cf-connecting-ip') ?? '?' })).success) return json({ erro: 'Demasiados pedidos seguidos. Tenta daqui a um minuto.' }, 429);
  const corpo = await req.text();
  if (corpo.length > 10000) return json({ erro: 'Pedido demasiado grande.' }, 413);
  let c; try { c = JSON.parse(corpo); } catch { return json({ erro: 'Pedido inválido.' }, 400); }
  if (!c || typeof c !== 'object') return json({ erro: 'Pedido inválido.' }, 400);
  if (c.site) return json({ referencia: 'G-000000' }); // campo escondido: só os robôs o preenchem
  const { erros, contacto, quantidade, pedido, r } = lerPedido(c);
  if (Object.keys(erros).length) return json({ erros }, 422);
  const agora = new Date(), id = crypto.randomUUID().slice(0, 6).toUpperCase(), referencia = `G-${id}`;
  // Chave por ordem inversa de data, para a lista vir do mais recente para o mais antigo.
  const chave = `p:${String(9999999999999 - agora.getTime())}:${id}`;
  const { largura, profundidade, altura, niveis } = r.medidas;
  await env.PROJETOS.put(chave, JSON.stringify({ referencia, data: agora.toISOString(), contacto, quantidade, pedido, projeto: r }), {
    expirationTtl: UM_ANO,
    metadata: { referencia, data: agora.toISOString(), nome: contacto.nome.slice(0, 60), quantidade, resumo: `${largura} × ${profundidade} × ${altura} mm, ${niveis} níveis${pedido.camara ? ', com câmara' : ''}` },
  });
  return json({ referencia }, 201);
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), rota = u.pathname;
    if (rota === '/api/projetos' && req.method === 'POST') return receber(req, env);
    if (rota.startsWith('/producao') || rota.startsWith('/api/producao')) {
      if (!env.PRODUCAO_PASSWORD) return new Response('Área de produção por configurar.', { status: 503 });
      if (!(await autorizado(req, env))) return new Response('Acesso reservado.', { status: 401, headers: { 'www-authenticate': 'Basic realm="GallopIT produção", charset="UTF-8"', 'cache-control': 'no-store' } });
      if (rota.startsWith('/producao')) { const r = await env.ASSETS.fetch(req), n = new Response(r.body, r); n.headers.set('cache-control', 'no-store'); n.headers.set('x-robots-tag', 'noindex'); return n; }
      if (rota === '/api/producao/projetos' && req.method === 'GET') {
        const l = await env.PROJETOS.list({ prefix: 'p:', limit: 1000, cursor: u.searchParams.get('cursor') || undefined });
        return json({ projetos: l.keys.map(k => ({ chave: k.name, ...k.metadata })), cursor: l.list_complete ? null : l.cursor });
      }
      const chave = decodeURIComponent(rota.slice('/api/producao/projetos/'.length));
      if (rota.startsWith('/api/producao/projetos/') && /^p:\d{13}:[0-9A-F]{6}$/.test(chave)) {
        if (req.method === 'GET') { const p = await env.PROJETOS.get(chave, 'json'); return p ? json(p) : json({ erro: 'Não existe.' }, 404); }
        // Cabeçalho próprio: outro site não o consegue enviar com a sessão aberta.
        if (req.method === 'DELETE' && req.headers.get('x-gallopit') === '1') { await env.PROJETOS.delete(chave); return json({ ok: true }); }
      }
    }
    return json({ erro: 'Não existe.' }, 404);
  },
};
