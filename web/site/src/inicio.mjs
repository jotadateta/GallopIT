import { calcular } from './regras.mjs';

// Esquema da automação: uma saída por trinco.
const svg = document.getElementById('esquema');
if (svg) {
  const entrada = document.getElementById('n-trincos'), saida = document.getElementById('n-saida');
  const caixa = (x, y, w, h, t, s, cor = '#142C40', letra = '#fff') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${cor}"/><text x="${x + w / 2}" y="${y + h / 2 + (s ? -3 : 6)}" text-anchor="middle" font-size="18" font-weight="700" style="fill:${letra}">${t}</text>${s ? `<text x="${x + w / 2}" y="${y + h / 2 + 19}" text-anchor="middle" font-size="15" style="fill:${letra}">${s}</text>` : ''}`;
  const desenhar = () => {
    const n = +entrada.value, alt = 54, folga = 10, y0 = 200 - (n * alt + (n - 1) * folga) / 2; saida.textContent = n;
    let s = `<path d="M130 200H210" stroke="#142C40" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>`;
    for (let i = 0; i < n; i++) { const y = y0 + i * (alt + folga) + alt / 2; s += `<path d="M350 200H${400}V${y}H460" fill="none" stroke="#D88A35" stroke-width="3" stroke-linejoin="round"/>` + caixa(460, y - alt / 2, 170, alt, `Trinco ${n - i}`, '', '#F4F2ED', '#142C40'); }
    s += `<path d="M280 240V300" stroke="#D88A35" stroke-width="3"/>` + caixa(210, 300, 140, 60, 'Luz', '', '#F4F2ED', '#142C40');
    svg.innerHTML = s + caixa(10, 160, 120, 80, 'App', 'telemóvel') + caixa(210, 160, 140, 80, 'Controlador', 'no armário');
  };
  entrada.addEventListener('input', desenhar); desenhar();
}

// V1.0: cada novidade tem a sua vista do armário.
const cv1 = document.getElementById('palco-v1');
if (cv1) new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); versao1().catch(e => { console.error(e); cv1.replaceWith(Object.assign(new Image(), { src: '/img/frente.webp', alt: 'Armário GallopIT V1.0' })); }); } }, { rootMargin: '400px' }).observe(cv1);

async function versao1() {
  const { criarArmario, criarCena, carregarLogo } = await import('./armario3d.mjs');
  const movel = innerWidth < 860, parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = criarCena(cv1, { sombra: movel ? 1024 : 2048 });
  const m = criarArmario(calcular({}), { feno: .7, densidade: movel ? .45 : .8, camara: true, acessorios: true, logo: await carregarLogo('/img/GallopIT_horizontal_petroleo.svg') });
  s.cena.add(m.objeto);
  // [azimute, elevação, altura enquadrada, altura do alvo]
  const vistas = { cabides: [1.05, .12, 1.15, 1.13], luz: [Math.PI - .75, .14, 1.85, .88], controlador: [Math.PI + .3, .2, .6, .26], camara: [-.8, .22, .66, 1.5] };
  let v = [...vistas.cabides], alvo = vistas.cabides, pedida = false;
  const pedir = () => { if (!pedida) { pedida = true; requestAnimationFrame(passo); } };
  function passo() {
    pedida = false; s.tamanho(); let falta = 0;
    v = v.map((x, i) => { const d = alvo[i] - x; falta = Math.max(falta, Math.abs(d)); return parado || Math.abs(d) < .002 ? alvo[i] : x + d * .09; });
    s.olhar(v[0], v[1], v[2], { alvoY: v[3], largura: Math.min(1, v[2]), folga: 1.1 }); s.desenhar();
    if (falta > .002) pedir();
  }
  const aoAbrir = d => { if (d.open) { alvo = vistas[d.dataset.vista]; pedir(); } };
  for (const d of document.querySelectorAll('.novidades details')) { d.addEventListener('toggle', () => aoAbrir(d)); aoAbrir(d); }
  for (const b of document.querySelectorAll('.estados button')) b.addEventListener('click', () => {
    for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
    if ('luz' in b.dataset) m.v1.luz(b.dataset.luz); else m.v1.camara(!!b.dataset.camara);
    pedir();
  });
  new ResizeObserver(pedir).observe(cv1); pedir();
}

const canvas = document.getElementById('palco');
if (canvas) new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); conceito().catch(() => { canvas.replaceWith(Object.assign(new Image(), { src: '/img/corte.webp', alt: 'Armário visto de lado, com o feno a descer pela rampa.', style: 'width:100%;height:100%;object-fit:contain' })); }); } }, { rootMargin: '400px' }).observe(canvas);

async function conceito() {
  const { criarArmario, criarCena, carregarLogo } = await import('./armario3d.mjs');
  const movel = innerWidth < 860, s = criarCena(canvas, { sombra: movel ? 1024 : 2048, sombraChao: .4 });
  const m = criarArmario(calcular({}), { semLateral: true, feno: .5, densidade: movel ? .5 : .9, logo: await carregarLogo('/img/GallopIT_horizontal_petroleo.svg') });
  s.cena.add(m.objeto);
  const passos = [...document.querySelectorAll('.passos li')], lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  // Vistas por passo: [azimute, elevação, aproximação, altura do alvo]
  const vistas = [[2.25, .2, 1.18, .74], [1.5, .06, .6, .98], [1.2, .08, 1.18, .72], [1.1, .1, 1.2, .72]];
  let marcado = false;
  const desenhar = () => {
    marcado = false; s.tamanho();
    const meio = innerHeight * (movel ? .72 : .5), caixas = passos.map(p => p.getBoundingClientRect());
    let t = 0; caixas.forEach((c, i) => { if (c.top <= meio) t = i + lim((meio - c.top) / c.height); });
    const i = Math.min(3, Math.floor(t)), f = lim((t - i - .7) / .3), a = vistas[i], b = vistas[Math.min(3, i + 1)], q = f * f * (3 - 2 * f), v = a.map((x, k) => x + (b[k] - x) * q);
    const fases = [lim((t - 2.1) / .55), lim((t - 3.05) / .25), lim((t - 3.35) / .25), lim((t - 3.65) / .25)];
    fases.forEach((x, k) => m.estado(k, lim(x / .22), lim((x - .05) / .95), (fases[k + 1] ?? 0) > .25));
    s.olhar(v[0], v[1], m.altura, { folga: v[2], alvoY: v[3], largura: 1.15, dx: movel ? 0 : -.22 }); s.desenhar();
  };
  const pedir = () => { if (!marcado) { marcado = true; requestAnimationFrame(desenhar); } };
  addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', pedir); pedir();
}
