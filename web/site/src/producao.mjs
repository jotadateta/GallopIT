import { SUPOSTOS } from './regras.mjs';
import { dxfFolha } from './dxf.mjs';
const $ = id => document.getElementById(id), data = d => new Date(d).toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }), n1 = x => x.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
// Tudo o que vem do cliente entra por textContent, nunca como HTML.
function el(t, p = {}, ...f) { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.flat().filter(x => x != null)); return e; }
function sv(t, p = {}, ...f) { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, v] of Object.entries(p)) e.setAttribute(k, v); e.append(...f.flat()); return e; }
const tabela = (cab, linhas) => el('div', { className: 'rola' }, el('table', {}, el('thead', {}, el('tr', {}, cab.map(c => el('th', { scope: 'col' }, c)))), el('tbody', {}, linhas.map(l => el('tr', {}, l.map(c => el('td', {}, c instanceof Node ? c : String(c))))))));
const juntar = pecas => Object.values(pecas.reduce((m, p) => { const k = `${p.nome}|${p.comp}|${p.larg ?? ''}`; (m[k] ??= { ...p, n: 0 }).n++; return m; }, {}));
function baixar(nome, texto, tipo) { const a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: tipo })), download: nome }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

function desenhoBarras(barras, barra) {
  return el('ol', { className: 'barras' }, barras.map((b, i) => { let x = 0; const s = sv('svg', { viewBox: `0 0 ${barra} 150`, role: 'img', 'aria-label': `Barra ${i + 1}` }, sv('rect', { width: barra, height: 150, class: 'sobra' }));
    for (const p of b.pecas) { s.append(sv('rect', { x, width: p.comp, height: 150, class: 'peca' }), sv('text', { x: x + p.comp / 2, y: 92, 'font-size': 52, 'text-anchor': 'middle' }, n1(p.comp))); x += p.comp + SUPOSTOS.serra; }
    return el('li', {}, el('span', {}, `Barra ${i + 1}, sobram ${n1(b.sobra)} mm`), s); }));
}
function desenhoFolha(pecas, folha) {
  const s = sv('svg', { viewBox: `-6 -6 ${folha.comp + 12} ${folha.larg + 12}`, role: 'img', 'aria-label': 'Plano de corte da folha' }, sv('rect', { width: folha.comp, height: folha.larg, class: 'sobra' }));
  for (const p of pecas) { s.append(sv('rect', { x: p.x, y: p.y, width: p.comp, height: p.larg, class: 'peca' }), sv('text', { x: p.x + p.comp / 2, y: p.y + p.larg / 2 - 6, 'font-size': 32, 'text-anchor': 'middle' }, p.nome), sv('text', { x: p.x + p.comp / 2, y: p.y + p.larg / 2 + 34, 'font-size': 32, 'text-anchor': 'middle' }, `${n1(p.comp)} × ${n1(p.larg)}`)); for (const [u, v, d] of p.furos) s.append(sv('circle', { cx: p.x + u, cy: p.y + v, r: d ? 9 : 6, class: 'furo' })); }
  return s;
}

function folhaDeProducao(p, chave) {
  const r = p.projeto, m = r.medidas, a = r.automacao, c = p.contacto, { folha, barra } = SUPOSTOS;
  const q = new URLSearchParams({ niveis: m.niveis, largura: m.largura, profundidade: m.profundidade, passo: m.passo, ...(p.pedido.camara ? { camara: 1 } : {}), ...(p.pedido.fenoPorNivel ? { feno: p.pedido.fenoPorNivel } : {}) });
  const ferr = Object.entries(r.ferragens).map(([k, v]) => typeof v === 'object' ? [`${k}, ${v.comp} mm`, v.quantidade] : [k, v]);
  const seccao = (t, ...f) => el('section', {}, el('h2', {}, t), ...f);
  const csv = () => { const aspas = v => { const s = String(v); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`; };
    return '\ufeff' + [['Tipo', 'Peça', 'Comprimento (mm)', 'Largura (mm)', 'Quantidade'], ...juntar(r.perfis).map(x => ['Perfil 2020', x.nome, x.comp, '', x.n]), ...juntar(r.placas10).map(x => ['Policarbonato 10 mm', x.nome, x.comp, x.larg, x.n]), ...juntar(r.placas12).map(x => ['Policarbonato 12 mm', x.nome, x.comp, x.larg, x.n]), ...ferr.map(([k, v]) => ['Ferragens', k, '', '', v]), ...(r.pecasV1 ?? []).map(([k, m, n]) => ['V1.0', m ? `${k}, ${m}` : k, '', '', n])].map(l => l.map(aspas).join(';')).join('\r\n'); };
  const planos = (esp, folhas, pecas) => seccao(`Policarbonato alveolar de ${esp} mm`, tabela(['Peça', 'Alvéolos (mm)', 'Largura (mm)', 'Quantidade'], juntar(pecas).map(x => [x.nome, n1(x.comp), n1(x.larg), x.n])), ...folhas.map((f, i) => el('figure', {}, desenhoFolha(f, folha), el('figcaption', {}, `Folha ${i + 1} de ${folhas.length}, ${folha.comp} × ${folha.larg} mm. `, el('button', { type: 'button', className: 'ligacao', onclick: () => baixar(`${p.referencia}-${esp}mm-folha${i + 1}.dxf`, dxfFolha(f, folha), 'application/dxf') }, 'Descarregar DXF')))));
  $('folha').replaceChildren(...[
    el('header', {}, el('div', {}, el('h1', {}, p.referencia), el('p', { className: 'suave' }, `Recebido a ${data(p.data)}`)), el('div', { className: 'accoes' }, el('button', { className: 'botao', type: 'button', onclick: () => print() }, 'Imprimir'), el('button', { className: 'botao claro', type: 'button', onclick: () => baixar(`${p.referencia}-pecas.csv`, csv(), 'text/csv') }, 'Lista em CSV'), el('a', { className: 'botao claro', href: `/calculadora/?${q}`, target: '_blank' }, 'Ver em 3D'))),
    seccao('Cliente', el('dl', { className: 'dados' }, [['Nome', c.nome], ['Email', el('a', { href: `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(`GallopIT ${p.referencia}`)}` }, c.email)], ['Telefone', c.telefone], ['Localidade', c.local], ['Armários', p.quantidade], ['Mensagem', c.mensagem]].filter(x => x[1]).map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v instanceof Node ? v : String(v)))))),
    p.quantidade > 1 ? el('p', { className: 'aviso' }, `As listas são para 1 armário. O cliente pediu ${p.quantidade}.`) : null,
    r.novidades ? seccao(`Versão ${r.versao}`, tabela(['Novidade', 'Neste pedido'], r.novidades), r.pecasV1 ? el('h3', {}, 'Peças novas') : null, r.pecasV1 ? tabela(['Peça', 'Medida', 'Quantidade'], r.pecasV1) : null, r.v1 ? el('p', {}, `Eixo das calhas a ${r.v1.zCalha} mm${r.v1.manta ? ` e, só do lado direito, a ${r.v1.manta.z} mm` : ''}. Centro da luz a ${r.v1.luzTras.z} mm atrás e a ${r.v1.luzLado.z} mm nas laterais. Alturas a contar do fundo da estrutura. Os furos novos já estão nos DXF: Ø8,2 para as calhas e Ø5,5 no teto.`) : null) : null,
    seccao('Medidas', el('dl', { className: 'dados' }, [['Largura', `${m.largura} mm`], ['Profundidade', `${m.profundidade} mm`], ['Altura sem rodízios', `${m.altura} mm`], ...(m.larguraTotal ? [['Espaço ocupado', `${m.larguraTotal} mm de largura com cabides, ${m.alturaTotal} mm de altura até à câmara ou ao suporte`]] : []), ['Prateleiras', `${m.niveis}, de ${m.prateleira.larg} × ${m.prateleira.prof} mm`], ['Entre prateleiras', `${m.passo} mm`], ['Feno pedido', p.pedido.fenoPorNivel ? `${n1(p.pedido.fenoPorNivel)} kg por prateleira` : 'Não indicado'], ['Limite estimado', `${n1(r.peso.maximoEspalhado)} kg espalhado, ${n1(r.peso.maximoDeUmLado)} kg de um lado`]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))), el('ul', { className: 'notas' }, [...r.avisos, ...r.notas].map(t => el('li', {}, t)))),
    seccao('Perfil de alumínio 2020', tabela(['Peça', 'Comprimento (mm)', 'Quantidade'], juntar(r.perfis).map(x => [x.nome, n1(x.comp), x.n])), el('p', {}, `${r.barras.length} barras de ${barra} mm, com ${SUPOSTOS.serra} mm por corte.`), desenhoBarras(r.barras, barra)),
    planos(10, r.folhas10, r.placas10), planos(12, r.folhas12, r.placas12),
    seccao('Recorte e gancho das prateleiras', el('p', {}, 'Recorte de 58 × 22 mm ao centro da aresta do varão. Furo do varão a 12 mm dessa aresta. Gancho a 19 mm do centro, para a esquerda de quem olha por trás, do lado aberto, e a 13,75 mm da aresta da frente.')),
    seccao('Alturas e ligações', el('p', {}, 'Alturas a contar do fundo da estrutura, sem rodízios.'), tabela(['Nível', 'Eixo do varão (mm)', 'Base do trinco (mm)', 'Saída do ESP32 (V0.1)', 'Relé', 'Borne'], r.posicoes.map(x => [x.nivel, x.eixo, x.trinco, `GPIO ${x.gpio}`, x.rele, x.borne]))),
    seccao('Automação', el('dl', { className: 'dados' }, [['Trincos', a.trincos], ['Módulo de relés', a.modulosRele], ['Díodos', a.diodos], ['Fios até aos trincos', a.condutores], ['Fonte de 12 V', `${a.fonte12V} A, a contar com ${SUPOSTOS.correnteTrinco} A por trinco (valor de vendedores para o MK-202, por medir)`], ['Regra', a.regra]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v)))))),
    seccao('Ferragens e peças impressas', tabela(['Peça', 'Quantidade'], ferr)),
    el('p', { className: 'apagar' }, el('button', { type: 'button', className: 'ligacao', onclick: async e => { const b = e.target; if (b.dataset.certo !== '1') { b.dataset.certo = '1'; b.textContent = 'Carrega outra vez para apagar de vez'; return; } const x = await fetch(`/api/producao/projetos/${encodeURIComponent(chave)}`, { method: 'DELETE', headers: { 'x-gallopit': '1' } }); if (x.ok) { $('folha').replaceChildren(); listar(); } else b.textContent = 'Não foi possível apagar'; } }, 'Apagar este projeto'))].filter(Boolean));
}

async function abrir(chave, botao) {
  document.querySelectorAll('#lista [aria-current]').forEach(b => b.removeAttribute('aria-current')); botao.setAttribute('aria-current', 'true');
  const r = await fetch(`/api/producao/projetos/${encodeURIComponent(chave)}`);
  if (r.ok) { folhaDeProducao(await r.json(), chave); scrollTo(0, 0); } else $('folha').replaceChildren(el('p', {}, 'Não foi possível abrir este projeto.'));
}
async function listar() {
  try {
    const todos = []; let cursor = null;
    do { const r = await fetch('/api/producao/projetos' + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : '')); if (!r.ok) throw 0; const j = await r.json(); todos.push(...j.projetos); cursor = j.cursor; } while (cursor);
    $('estado').textContent = todos.length ? `${todos.length} ${todos.length === 1 ? 'recebido' : 'recebidos'}` : 'Ainda não chegou nenhum projeto. Quando um cliente enviar um, aparece aqui.';
    $('lista').replaceChildren(...todos.map(p => { const b = el('button', { type: 'button' }, el('strong', {}, `${p.referencia}, ${p.nome}`), el('span', {}, p.resumo + (p.quantidade > 1 ? `, ${p.quantidade} armários` : '')), el('span', {}, data(p.data))); b.onclick = () => abrir(p.chave, b); return el('li', {}, b); }));
    if (todos.length) $('lista').querySelector('button').click();
  } catch { $('estado').textContent = 'Não foi possível carregar os projetos. Atualiza a página.'; }
}
listar();
