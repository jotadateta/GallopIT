// Gera as imagens do site a partir do mesmo 3D da calculadora: node scripts/renders.mjs [nome]
// Precisa do Chrome e do pacote playwright (não é dependência do site).
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ?? import.meta.url)('playwright');
const js = (await build({ entryPoints: ['scripts/render.entry.mjs'], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const srv = createServer(async (q, r) => {
  if (q.url === '/') return r.setHeader('content-type', 'text/html'), r.end('<body style="margin:0"><script src="/r.js"></script>');
  if (q.url === '/r.js') return r.end(js);
  try { if (q.url !== '/favicon.ico') r.setHeader('content-type', 'image/svg+xml'); r.end(await readFile('.' + q.url)); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const P = '#142C40', N = '#F4F2ED';
const R = {
  hero: { w: 1200, h: 1500, az: .62, el: .1, sombraChao: .45, armarios: [{ pedido: {}, opcoes: { camara: true, acessorios: true }, estados: [[1, 1]] }], olhar: { folga: 1.1, largura: 1.05, alvoY: .76 } },
  frente: { w: 1200, h: 1500, az: .55, el: .14, fundo: N, armarios: [{ pedido: {}, opcoes: { acessorios: true } }], olhar: { folga: 1.12 } },
  carregar: { w: 1200, h: 1500, az: Math.PI - .5, el: .2, fundo: N, armarios: [{ pedido: {}, opcoes: { camara: true, acessorios: true } }], olhar: { folga: 1.12 } },
  corte: { w: 1200, h: 1500, az: 1.15, el: .1, sombraChao: .45, fundo: P, armarios: [{ pedido: {}, opcoes: { semLateral: true }, estados: [[1, 1], [1, .5]] }], olhar: { folga: 1.14, largura: 1.3 } },
  topo: { w: 2000, h: 1000, az: Math.PI + .7, el: .16, fundo: '#1E3B54', armarios: [{ pedido: {}, opcoes: { camara: true, acessorios: true } }], olhar: { altura: .6, alvoY: 1.53, folga: .9, largura: .5 } },
  trinco: { w: 1500, h: 1000, az: Math.PI - .55, el: .28, fundo: N, armarios: [{ pedido: {}, opcoes: { feno: 0, semLateral: true } }], olhar: { altura: .5, alvoY: 1.2, folga: 1, largura: .5 } },
  tamanhos: { w: 2000, h: 1150, az: .42, el: .1, fundo: N, armarios: [
    { pedido: { niveis: 2, largura: 500, profundidade: 400 }, x: -1 }, { pedido: {}, x: 0 }, { pedido: { niveis: 5, largura: 740 }, x: 1.1 }], olhar: { largura: 3.6, folga: 1.12, alvoY: .88 } },
  og: { w: 1200, h: 630, az: .55, el: .1, sombraChao: .45, fundo: P, armarios: [{ pedido: {}, estados: [[1, 1]] }], olhar: { folga: 1.12, dx: .24 } },
};
const so = process.argv[2], b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
await mkdir('public/img', { recursive: true });
await Promise.all(Object.entries(R).filter(([n]) => !so || n === so).map(async ([n, o]) => {
  const p = await b.newPage({ viewport: { width: o.w, height: o.h } }); p.on('pageerror', e => { console.error(n, e.message); process.exitCode = 1; }); p.on('console', m => m.type() === 'error' && console.error(n, m.text()));
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.pronto');
  await p.evaluate(o => window.fazer(o), o);
  const url = await p.evaluate(({ j }) => document.querySelector('canvas').toDataURL(j ? 'image/jpeg' : 'image/webp', j ? .88 : .86), { j: n === 'og' });
  const { writeFile } = await import('node:fs/promises'); await writeFile(`public/img/${n}.${n === 'og' ? 'jpg' : 'webp'}`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(n); await p.close();
}));
await b.close(); srv.close();
