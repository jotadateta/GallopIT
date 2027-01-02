import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, pesoMaximo, LIMITES, SUPOSTOS } from '../src/regras.mjs';

const conta = xs => xs.reduce((m, x) => (m[x] = (m[x] ?? 0) + 1, m), {});

test('reproduz o armário atual (medidas do modelo 3D, lidas de main.asm.txt)', () => {
  const r = calcular({});
  assert.equal(r.medidas.altura, 1540);
  assert.deepEqual(r.medidas.eixos, [568, 818, 1068, 1318]);
  assert.deepEqual(conta(r.perfis.map(p => p.comp)), { 1500: 4, 450: 6, 465: 2, 600: 9, 1160: 1 });
  assert.deepEqual(r.placas10.map(p => [p.comp, p.larg]), [[1540, 500], [1540, 500], [1200, 640]]);
  assert.deepEqual(r.placas12.map(p => [p.comp, p.larg]), [...Array(4).fill([580, 444]), [524, 598], [500, 640]]);
  assert.equal(r.ferragens['Varão inox Ø5'].comp, 620);
  assert.equal(r.ferragens['Parafuso M4 x 20 com anilha (painéis)'], 38);
  assert.equal(r.ferragens['Parafuso M4 x 10'], 60);
  assert.equal(r.ferragens['Porca em T M4'], 110);
  assert.equal(r.ferragens['Remate da rampa (impresso)'], 3);
  assert.deepEqual(r.automacao.gpio, [17, 5, 18, 19]);
});

test('limites de peso iguais aos do separador Testar prateleira', () => {
  const m = pesoMaximo(580, 444);
  assert.equal(m.espalhado.toFixed(1), '3.3');
  assert.equal(m.deUmLado.toFixed(1), '1.7');
});

test('recusa o que não pode ser feito', () => {
  assert.equal(calcular({ niveis: 6 }).ok, false);              // mais alto do que a folha
  assert.equal(calcular({ fenoPorNivel: 5 }).ok, false);        // peso a mais
  assert.equal(calcular({ passo: 150, fenoPorNivel: 3 }).ok, false); // não cabe em volume
  for (const mau of [{ largura: NaN }, { niveis: 2.5 }, { niveis: 0 }, { fenoPorNivel: 0 }, { passo: 1000 }])
    assert.equal(calcular(mau).ok, false, JSON.stringify(mau));
});

test('em toda a gama: peças cabem, não se sobrepõem e nenhuma se perde', () => {
  let n = 0;
  for (let largura = LIMITES.largura[0]; largura <= LIMITES.largura[1]; largura += 50)
    for (let profundidade = LIMITES.profundidade[0]; profundidade <= LIMITES.profundidade[1]; profundidade += 40)
      for (let niveis = 1; niveis <= 6; niveis++)
        for (const passo of [150, 200, 250, 300, 400]) {
          const r = calcular({ largura, profundidade, niveis, passo });
          if (!r.ok) { assert.match(r.erros.join(), /Altura/); continue; }
          n++;
          assert.ok(r.peso.maximoDeUmLado > 0 && r.peso.maximoEspalhado >= r.peso.maximoDeUmLado);
          assert.equal(r.barras.flatMap(b => b.pecas).length, r.perfis.length);
          assert.ok(r.barras.every(b => b.sobra >= 0));
          for (const [folhas, pecas] of [[r.folhas10, r.placas10], [r.folhas12, r.placas12]]) {
            assert.equal(folhas.flat().length, pecas.length);
            for (const x of pecas) for (const [u, v] of x.furos) assert.ok(u >= 9 && v >= 9 && u <= x.comp - 9 && v <= x.larg - 9, `${x.nome} ${u},${v}`);
            for (const f of folhas) f.forEach((a, i) => {
              assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.comp <= SUPOSTOS.folha.comp + .11 && a.y + a.larg <= SUPOSTOS.folha.larg + .11);
              for (const b of f.slice(i + 1))
                assert.ok(a.x + a.comp <= b.x + .11 || b.x + b.comp <= a.x + .11 || a.y + a.larg <= b.y + .11 || b.y + b.larg <= a.y + .11);
            });
          }
        }
  assert.ok(n > 500);
});

test('V1.0: furos novos iguais aos do modelo, sem chocar com os parafusos em nenhuma medida', () => {
  const r = calcular({ camara: true }), novos = n => [...r.placas10, ...r.placas12].find(x => x.nome === n).furos.filter(f => f[2]).map(([a, b, d]) => `${a},${b},${d}`).sort();
  const lat = (zs) => zs.flatMap(z => [`${z},20,8.2`, `${z},490,8.2`]).sort();
  assert.deepEqual(novos('Painel lateral direito'), lat([1390, 1410, 870, 890]));
  assert.deepEqual(novos('Painel lateral esquerdo'), lat([1390, 1410]));
  assert.deepEqual(novos('Teto'), [[-310, 179], [-227, 240], [-280, 240], [-200, -230], [200, -230]].map(([x, y]) => `${y + 250},${x + 320},5.5`).sort());
  assert.equal(r.medidas.larguraTotal, 887); assert.equal(r.medidas.alturaTotal, 1728);
  const qtd = n => r.pecasV1.find(x => x[0].startsWith(n))[2];
  assert.deepEqual(['Calha', 'Tampa da calha', 'Espaçador', 'Cabide gancho', 'Cabide de cabeçada', 'Parafuso M5 × 35', 'Parafuso M5 × 16'].map(qtd), [3, 6, 12, 4, 2, 12, 28]);
  for (let largura = 460; largura <= 760; largura += 10) for (let profundidade = 350; profundidade <= 590; profundidade += 10) for (let niveis = 1; niveis <= 6; niveis++) for (const passo of [150, 180, 210, 250, 300, 400]) {
    const q = calcular({ largura, profundidade, niveis, passo }); if (!q.ok) continue;
    for (const x of [...q.placas10, ...q.placas12]) x.furos.forEach((a, i) => { for (const b of x.furos.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 14, `${x.nome} ${largura}x${profundidade} n${niveis} p${passo}: ${a} e ${b}`); });
  }
});

test('furos do armário atual iguais aos do modelo nas peças de posição fixa', () => {
  const r = calcular({});
  const por = nome => [...r.placas10, ...r.placas12].find(x => x.nome === nome).furos.filter(f => !f[2]).map(String).sort();
  const modelo = (xs, comp, larg) => xs.map(([x, y]) => String([y + comp / 2, x + larg / 2])).sort();
  assert.deepEqual(por('Teto'), modelo([[-310, 210], [0, 240], [310, 210], [-310, -210], [0, -230], [310, -210]], 500, 640));
  assert.deepEqual(por('Rampa'), modelo([[-230, 224], [0, 224], [230, 224], [-230, -103], [0, -103], [230, -103]], 524, 598));
});
