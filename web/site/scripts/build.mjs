import { build } from 'esbuild';
import { cp, rm } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });
await build({
  entryPoints: { inicio: 'src/inicio.mjs', calculadora: 'src/calculadora.mjs', 'producao/producao': 'src/producao.mjs' },
  outdir: 'dist', bundle: true, minify: true, splitting: true, format: 'esm', target: 'es2022', chunkNames: 'js/[name]-[hash]',
});
