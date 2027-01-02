import { calcular, passoMinimo, LIMITES } from './regras.mjs';
const $ = id => document.getElementById(id), n1 = x => x.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), cm = mm => `${(mm / 10).toLocaleString('pt-PT')} cm`;
const form = $('form'), campos = ['feno', 'largura', 'profundidade', 'passo'];
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Um projeto pode vir no endereço: /calculadora/?niveis=5&largura=700
const q = new URLSearchParams(location.search);
for (const k of campos) if (q.has(k) && Number.isFinite(+q.get(k))) $(k).value = q.get(k);
if (q.has('niveis')) { const r = form.querySelector(`[name=niveis][value="${CSS.escape(q.get('niveis'))}"]`); if (r) r.checked = true; }
if (q.get('camara') === '1') $('camara').checked = true;
let passoPedido = +$('passo').value, atual = null, pedido = null;

function ler() { return { niveis: +form.niveis.value, fenoPorNivel: +$('feno').value, largura: +$('largura').value, profundidade: +$('profundidade').value, camara: $('camara').checked }; }
function atualizar() {
  const base = ler(), preciso = passoMinimo(base.largura, base.profundidade, base.fenoPorNivel);
  const passo = Math.min(LIMITES.passo[1], Math.max(passoPedido, preciso));
  $('passo').value = passo; pedido = { ...base, passo };
  const r = calcular(pedido);
  $('o-feno').textContent = `${n1(base.fenoPorNivel)} kg`; $('o-largura').textContent = cm(base.largura); $('o-profundidade').textContent = cm(base.profundidade); $('o-passo').textContent = cm(passo);
  const av = $('aviso'); av.className = r.ok ? 'aviso' : 'aviso mau'; av.textContent = [...r.erros, ...r.avisos].join(' ');
  if ($('enviar')) $('enviar').disabled = !r.ok;
  if (r.peso) {
    $('a-feno').textContent = `Esta prateleira aguenta até ${n1(r.peso.maximoEspalhado)} kg bem espalhados. É uma estimativa, que confirmamos antes de fabricar.`;
    $('r-altura').textContent = cm(r.medidas.altura + 64); $('a-largura').textContent = `Com os cabides, ocupa ${cm(r.medidas.larguraTotal)}.`; $('a-altura').textContent = `Até ao topo ${pedido.camara ? 'da câmara' : 'do suporte'} são ${cm(r.medidas.alturaTotal)}.`; $('r-total').textContent = `${n1(r.peso.total)} kg`; $('r-limite').textContent = `${n1(r.peso.maximoEspalhado)} kg`; $('r-trincos').textContent = r.automacao.trincos;
    atual = r; vista?.mudar(r);
  } else for (const i of ['altura', 'total', 'limite', 'trincos']) $(`r-${i}`).textContent = '–';
  const u = new URLSearchParams({ niveis: base.niveis, feno: base.fenoPorNivel, largura: base.largura, profundidade: base.profundidade, passo: passoPedido, ...(base.camara ? { camara: 1 } : {}) });
  history.replaceState(null, '', `?${u}`);
}
let vista = null;
form.addEventListener('input', e => { if (e.target.id === 'passo') passoPedido = +e.target.value; if (campos.includes(e.target.id) || e.target.name === 'niveis' || e.target.id === 'camara') atualizar(); });
atualizar();

form.addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('enviar'), falhas = ['nome', 'email', 'quantidade']; $('falha-geral').textContent = '';
  const mostrar = er => { for (const k of falhas) { $(`f-${k}`).textContent = er[k] ?? ''; $(k).setAttribute('aria-invalid', !!er[k]); } const p = falhas.find(k => er[k]); if (p) $(p).focus(); if (er.armario) $('falha-geral').textContent = er.armario; };
  mostrar({}); b.disabled = true; b.textContent = 'A enviar…';
  const d = Object.fromEntries(new FormData(form)); delete d.niveis;
  try {
    const r = await fetch('/api/projetos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...d, armario: pedido }) }), j = await r.json();
    if (r.ok) {
      const s = $('pedido'); s.replaceChildren(Object.assign(document.createElement('h2'), { textContent: 'Projeto enviado', tabIndex: -1 }), Object.assign(document.createElement('p'), { textContent: `Obrigado, ${d.nome.trim()}. A tua referência é ${j.referencia}. Respondemos para ${d.email.trim()}.` }));
      s.firstChild.focus(); return;
    }
    if (j.erros) mostrar(j.erros); else $('falha-geral').textContent = j.erro ?? 'Não foi possível enviar. Tenta outra vez.';
  } catch { $('falha-geral').textContent = 'Não foi possível enviar. Verifica a ligação à internet e tenta outra vez.'; }
  b.disabled = !atual?.ok; b.textContent = 'Enviar o projeto';
});

(async () => {
  const canvas = $('palco');
  try {
    const { criarArmario, criarCena, carregarLogo } = await import('./armario3d.mjs');
    const movel = innerWidth < 860, s = criarCena(canvas, { sombra: movel ? 1024 : 2048, sombraChao: .4 }), logo = await carregarLogo('/img/GallopIT_horizontal_petroleo.svg');
    let m = null, az = .55, alvo = .55, abertas = 0, anima = null, pedida = false, chave = '', alt = 1.6;
    const pedir = () => { if (!pedida) { pedida = true; requestAnimationFrame(passo); } };
    const passo = agora => {
      pedida = false; s.tamanho();
      if (Math.abs(alvo - az) > .002) { az = reduzir ? alvo : az + (alvo - az) * .14; pedir(); } else az = alvo;
      alt += (m.altura - alt) * (reduzir ? 1 : .2); if (Math.abs(m.altura - alt) > .002) pedir();
      if (anima) { const t = Math.min(1, (agora - anima.inicio) / (reduzir ? 1 : 1700)); m.estado(anima.k, Math.min(1, t / .2), Math.max(0, (t - .04) / .96)); if (t < 1) pedir(); else { anima = null; botoes(); } }
      s.olhar(az, .13, alt, { largura: 1.25, folga: 1.14, alvoY: alt * .46 }); s.desenhar();
    };
    const botoes = () => { const b = $('abrir'); b.disabled = !!anima; b.textContent = abertas >= atual.medidas.niveis ? 'Voltar a carregar' : 'Largar uma refeição'; };
    const construir = r => {
      if (m) { s.cena.remove(m.objeto); m.limpar(); }
      const cheio = r.peso.cabePorVolume ? (+$('feno').value) / r.peso.cabePorVolume : .8;
      m = criarArmario(r, { logo, camara: $('camara').checked, densidade: movel ? .45 : .8, feno: Math.min(1, cheio) }); s.cena.add(m.objeto); abertas = 0; anima = null; botoes(); pedir();
    };
    vista = { mudar: r => { m?.v1.camara($('camara').checked); pedir(); const c = JSON.stringify([r.medidas, $('feno').value]); if (c !== chave) { chave = c; construir(r); } } };
    vista.mudar(atual);
    $('abrir').addEventListener('click', () => {
      if (abertas >= atual.medidas.niveis) { for (let k = 0; k < abertas; k++) m.estado(k, 0, 0); abertas = 0; botoes(); return pedir(); }
      if (abertas) m.estado(abertas - 1, 1, 1, true);
      anima = { k: abertas++, inicio: performance.now() }; botoes(); pedir();
    });
    let tras = false; $('rodar').addEventListener('click', e => { tras = !tras; alvo = tras ? Math.PI - .5 : .55; e.target.textContent = tras ? 'Ver a frente' : 'Ver por trás'; pedir(); });
    let x0 = null; canvas.addEventListener('pointerdown', e => { x0 = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (x0 !== null) { alvo = az = az - (e.clientX - x0) * .009; x0 = e.clientX; pedir(); } });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { x0 = null; });
    new ResizeObserver(pedir).observe(canvas);
  } catch (e) { console.error(e); canvas.replaceWith(Object.assign(new Image(), { src: '/img/frente.webp', alt: 'Armário GallopIT', style: 'object-fit:contain;width:100%;height:100%' })); document.querySelector('.accoes').remove(); }
})();
