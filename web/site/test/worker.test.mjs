import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import { dxfFolha } from '../src/dxf.mjs';
import { calcular, SUPOSTOS } from '../src/regras.mjs';

function ambiente(extra = {}) {
  const m = new Map();
  return { m, PRODUCAO_PASSWORD: 'segrêdo', ASSETS: { fetch: async () => new Response('página') }, PROJETOS: {
    put: async (k, v, o) => { m.set(k, { v, o }); }, get: async k => m.has(k) ? JSON.parse(m.get(k).v) : null, delete: async k => { m.delete(k); },
    list: async () => ({ keys: [...m].sort(([a], [b]) => a < b ? -1 : 1).map(([name, x]) => ({ name, metadata: x.o.metadata })), list_complete: true }) }, ...extra };
}
const u = 'https://x.pt', enviar = (env, c) => worker.fetch(new Request(`${u}/api/projetos`, { method: 'POST', body: JSON.stringify(c) }), env);
const auth = p => ({ authorization: 'Basic ' + Buffer.from(`joao:${p}`).toString('base64') });
const bom = { nome: 'Ana', email: 'ana@exemplo.pt', quantidade: '2', armario: { niveis: 5, largura: 700, profundidade: 490, fenoPorNivel: 1.5, passo: 250 } };

test('projeto de cliente chega completo à produção', async () => {
  const env = ambiente(), r = await enviar(env, bom);
  assert.equal(r.status, 201); const { referencia } = await r.json();
  const l = await (await worker.fetch(new Request(`${u}/api/producao/projetos`, { headers: auth('segrêdo') }), env)).json();
  assert.equal(l.projetos[0].referencia, referencia);
  const url = `${u}/api/producao/projetos/${encodeURIComponent(l.projetos[0].chave)}`;
  const p = await (await worker.fetch(new Request(url, { headers: auth('segrêdo') }), env)).json();
  assert.deepEqual(p.projeto, JSON.parse(JSON.stringify(calcular(bom.armario)))); assert.equal(p.quantidade, 2);
  assert.equal((await worker.fetch(new Request(url, { method: 'DELETE', headers: auth('segrêdo') }), env)).status, 404);
  assert.equal(env.m.size, 1);
  assert.equal((await worker.fetch(new Request(url, { method: 'DELETE', headers: { ...auth('segrêdo'), 'x-gallopit': '1' } }), env)).status, 200);
  assert.equal(env.m.size, 0);
});
test('a produção está fechada sem palavra-passe', async () => {
  for (const c of ['/producao/', '/producao/producao.js', '/producao', '/api/producao/projetos', '/api/producao/projetos/x']) {
    assert.equal((await worker.fetch(new Request(u + c), ambiente())).status, 401, c);
    assert.equal((await worker.fetch(new Request(u + c, { headers: auth('errada') }), ambiente())).status, 401, c);
    assert.equal((await worker.fetch(new Request(u + c, { headers: auth('undefined') }), ambiente({ PRODUCAO_PASSWORD: undefined }))).status, 503, c);
  }
});
test('recusa pedidos maus e não guarda nada', async () => {
  const env = ambiente();
  for (const c of [null, 1, {}, { ...bom, email: 'x' }, { ...bom, nome: ' ' }, { ...bom, quantidade: 1e9 }, { ...bom, armario: { niveis: 99 } }, { ...bom, armario: { largura: 'abc' } }, { ...bom, armario: { ...bom.armario, fenoPorNivel: 9 } }])
    assert.ok([400, 422].includes((await enviar(env, c)).status), JSON.stringify(c));
  assert.equal((await enviar(env, { ...bom, mensagem: 'x'.repeat(20000) })).status, 413);
  assert.equal((await enviar(env, { ...bom, site: 'spam' })).status, 200);
  assert.equal(env.m.size, 0);
});
test('DXF: pares código/valor, contornos e furos todos', () => {
  const r = calcular({}), linhas = dxfFolha(r.folhas10[0], SUPOSTOS.folha).trimEnd().split('\r\n');
  assert.equal(linhas.length % 2, 0); linhas.forEach((x, i) => { if (i % 2 === 0) assert.match(x, /^\d+$/); });
  assert.equal(linhas.filter((x, i) => i % 2 && x === 'CIRCLE').length, r.folhas10[0].reduce((n, p) => n + p.furos.length, 0));
});
