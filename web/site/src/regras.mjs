// Regras paramétricas do armário GallopIT. Sem dependências: serve no browser e em Node.
// Medidas em mm, massas em kg. Referência: estrutura_1800 / modelo 3D (640 x 490 x 1540, 4 níveis, passo 250).

export const SUPOSTOS = {
  // Valores por confirmar. Mudar aqui muda a calculadora toda.
  densidadeFeno: 60,      // kg/m3, feno em placas soltas
  folgaFeno: 50,          // mm de cada nível que o feno não ocupa (placa, gancho, folga)
  folha: { comp: 2000, larg: 1050 },
  barra: 3000,            // comprimento comercial do perfil 2020
  serra: 3,
  correnteTrinco: 2,      // A a 12 V. Modelo MK-202 confirmado; a corrente é de vendedores (bobina de 6 ohms), por medir
};

export const LIMITES = {
  largura: [460, 760], profundidade: [350, 590], niveis: [1, 6], passo: [150, 400],
};

const TAN30 = Math.tan(Math.PI / 6), COS30 = Math.cos(Math.PI / 6);
const ANG1 = 63 * Math.PI / 180;      // abertura mínima do nível de baixo
const FOLGA_RAMPA = 4.5;              // ponta da prateleira aberta à rampa
const SAIDA = 340;                    // altura livre da saída
const TOPO = 222;                     // eixo do último nível ao topo

// Elementos finitos do separador "Testar prateleira", por kg de carga. Paredes de 0,7 mm.
const FE = { t0: 1.9822, t1: 3.8538, f0: 0.7715, f1: 2.2568, placa: 0.6538, larg: 580, prof: 444 };
const TENSAO_MAX = 60 * 0.33 / 2 / 1.25; // MPa: cedência, carga demorada, margem 2, correção
const FLECHA_MAX = 15 * 0.6 / 1.25;      // mm

// GPIO do ESP32 sem função no arranque. Os 4 primeiros são os do firmware atual (o 5 é strapping).
const GPIO = [17, 5, 18, 19, 23, 25];

const pt = x => x.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
const r1 = x => Math.round(x * 10) / 10;

export function pesoMaximo(larg, prof) {
  const k = (larg / prof) / (FE.larg / FE.prof);
  const forma = Math.max(k, 1 / k);
  const escala = Math.max(larg / FE.larg, prof / FE.prof);
  const placa = FE.placa * (larg * prof) / (FE.larg * FE.prof);
  const lim = (t, f) => Math.max(0, Math.min(
    (TENSAO_MAX - FE.t0 * forma * placa) / (t * forma),
    (FLECHA_MAX - FE.f0 * forma * escala ** 2 * placa) / (f * forma * escala ** 2)));
  return { espalhado: lim(FE.t0, FE.f0), deUmLado: lim(FE.t1, FE.f1) };
}

// Distância entre níveis para o feno caber em volume, arredondada a 10 mm para cima.
export function passoMinimo(largura, profundidade, feno, s = SUPOSTOS) {
  const area = (largura - 60) * (profundidade - 46) / 1e6;
  return Math.ceil((feno / (s.densidadeFeno * area) * 1000 + s.folgaFeno) / 10) * 10;
}

// Primeiro que couber, do maior para o menor.
export function cortarBarras(pecas, barra, serra) {
  const barras = [];
  for (const p of [...pecas].sort((a, b) => b.comp - a.comp)) {
    if (p.comp > barra) throw new Error(`${p.nome}: ${p.comp} mm não cabe numa barra de ${barra} mm`);
    let b = barras.find(b => b.usado + serra + p.comp <= barra);
    if (!b) barras.push(b = { pecas: [], usado: -serra });
    b.pecas.push(p); b.usado += serra + p.comp;
  }
  return barras.map(b => ({ ...b, sobra: r1(barra - b.usado) }));
}

// Filas ao comprimento da folha. "comp" segue os alvéolos, por isso as peças não rodam.
export function cortarFolhas(pecas, folha, serra) {
  const folhas = [];
  for (const p of [...pecas].sort((a, b) => b.comp - a.comp || b.larg - a.larg)) {
    if (p.comp > folha.comp || p.larg > folha.larg)
      throw new Error(`${p.nome}: ${p.comp} x ${p.larg} mm não cabe numa folha de ${folha.comp} x ${folha.larg} mm`);
    let fila;
    for (const f of folhas) if ((fila = f.filas.find(q => q.usado + serra + p.larg <= folha.larg))) break;
    if (!fila) {
      let f = folhas.find(f => f.usado + serra + p.comp <= folha.comp);
      if (!f) folhas.push(f = { filas: [], usado: -serra });
      fila = { x: f.usado + serra, pecas: [], usado: -serra };
      f.filas.push(fila); f.usado += serra + p.comp;
    }
    fila.pecas.push({ ...p, x: r1(fila.x), y: r1(fila.usado + serra) });
    fila.usado += serra + p.larg;
  }
  return folhas.map(f => f.filas.flatMap(q => q.pecas));
}

export function calcular(pedido, ajustes = {}) {
  const s = { ...SUPOSTOS, ...ajustes };
  const { largura: L = 640, profundidade: P = 490, niveis: N = 4, fenoPorNivel = null } = pedido;
  const erros = [], avisos = [], notas = []; // avisos: para o cliente; notas: só para a produção
  const dentro = (nome, v, [a, b]) => { if (!Number.isFinite(v) || v < a || v > b) erros.push(`${nome}: tem de estar entre ${a} e ${b}`); };
  dentro('Largura (mm)', L, LIMITES.largura);
  dentro('Profundidade (mm)', P, LIMITES.profundidade);
  dentro('Níveis', N, LIMITES.niveis);
  if (!Number.isInteger(N)) erros.push('Níveis: tem de ser um número inteiro');
  if (fenoPorNivel !== null && !(fenoPorNivel > 0)) erros.push('Feno por nível (kg): tem de ser maior do que zero');
  if (erros.length) return { ok: false, erros, avisos, notas };

  const prat = { larg: L - 60, prof: P - 46 };
  const area = prat.larg * prat.prof / 1e6;
  const passoFeno = fenoPorNivel === null ? 0 : passoMinimo(L, P, fenoPorNivel, s);
  const passo = pedido.passo ?? Math.max(250, passoFeno);
  dentro('Distância entre prateleiras (mm)', passo, LIMITES.passo);
  if (passo < passoFeno) erros.push(`Com ${passo} mm entre prateleiras não cabem ${pt(fenoPorNivel)} kg de feno: são precisos cerca de ${passoFeno} mm`);

  // Eixo do nível 1: aberta a 63 graus, a ponta da prateleira fica acima da rampa.
  const braco = prat.prof - 12;
  const rampaEm = d => 151.804 + 12 / COS30 + (d - 253) * TAN30; // d medido da face da frente
  const pontaD = P - 29 - braco * Math.cos(ANG1) + 6 * Math.sin(ANG1);
  const eixo1 = Math.round(rampaEm(pontaD) + FOLGA_RAMPA + braco * Math.sin(ANG1) + 6 * Math.cos(ANG1));
  const eixos = Array.from({ length: N }, (_, i) => eixo1 + i * passo);
  const H = eixos[N - 1] + TOPO;
  if (H > s.folha.comp) erros.push(`Altura de ${H} mm: o máximo é ${s.folha.comp} mm, o tamanho da placa lateral. Reduz as prateleiras ou a distância entre elas`);
  if (erros.length) return { ok: false, erros, avisos, notas };

  const maximo = pesoMaximo(prat.larg, prat.prof);
  if (fenoPorNivel !== null) {
    if (fenoPorNivel > maximo.espalhado) erros.push(`${pt(fenoPorNivel)} kg por prateleira passa o limite estimado de ${pt(maximo.espalhado)} kg. Usa mais prateleiras com menos feno em cada uma`);
    else if (fenoPorNivel > maximo.deUmLado) avisos.push(`${pt(fenoPorNivel)} kg por prateleira só com o feno bem espalhado. Todo de um lado, o limite estimado é ${pt(maximo.deUmLado)} kg`);
  }
  if (Math.abs(prat.larg / FE.larg - 1) > 0.1 || Math.abs(prat.prof / FE.prof - 1) > 0.1)
    notas.push('Prateleira a mais de 10% da medida calculada: o limite de peso é só uma extrapolação. Ensaiar antes de entregar');
  if (N !== 4) notas.push(`O firmware e a app estão feitos para 4 trincos: têm de ser adaptados para ${N}`);
  notas.push('O varão Ø5, os parafusos e o trinco não entram no cálculo de peso: confirmar com um ensaio');

  const p = (nome, comp, n) => Array.from({ length: n }, () => ({ nome, comp: r1(comp) }));
  const perfis = [
    ...p('Montante', H - 40, 4),
    ...p('Travessa lateral', P - 40, 6),
    ...p('Barra da rampa, 30°', 465 + (P - 490) / COS30, 2),
    ...p('Travessa de largura', L - 40, 7),
    ...p('Montante dos trincos', H - 380, 1),
  ];
  // V1.0: calhas de acessórios, luz e câmara. Proposta do modelo 3D da V1.0, só verificada a 640 x 490.
  const v1 = {
    calha: P - 6, zCalha: H - 140, cabides: P >= 450 ? 3 : 2, manta: H > 1250 ? { z: 880, tubo: P - 102 } : null,
    luzTras: { comp: L - 50, z: H - 10 }, luzLado: { comp: P - 6, z: H - 58 },
    caixa: { larg: 278, alt: 188, prof: 130 },
  };
  perfis.push(...p('Apoio da caixa elétrica', L - 40, 2));
  // Furos no eixo dos perfis: [ao comprimento, à largura, diâmetro], medidos do canto da placa. Sem diâmetro: Ø4,5, parafuso M4.
  const entre = (a, b, n) => Array.from({ length: n }, (_, i) => n === 1 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
  const filas = h => Math.ceil(h / 580) + 1;
  const colunas = Math.ceil(L / 330) + 1;
  const meios = Math.ceil(P / 330) - 1;
  const compRampa = 524 + (P - 490) / COS30, hf = H - SAIDA;
  // Um parafuso do painel que calhe em cima de uma calha desce para baixo dela.
  const calhas = [v1.zCalha, ...(v1.manta ? [v1.manta.z] : [])];
  const livre = z => { const c = calhas.find(c => Math.abs(z - c) < 35); return c ? c - 35 : z; };
  const furosLateral = [ // comprimento a contar de baixo, largura a contar da frente
    ...entre(30, H - 20, filas(H - 20)).map(livre).flatMap(z => [[z, 20], [z, P]]),
    ...entre(20, P, meios + 2).slice(1, -1).flatMap(y => [[10, y], [H - 10, y]]),
  ];
  const furosFrontal = entre(40, hf - 50, filas(hf - 90)).flatMap(z => [[z, 10], [z, L - 10]]);
  const furosTeto = [[40, 10], [40, L - 10], [P - 30, 10], [P - 30, L - 10],
    ...entre(10, L - 10, colunas).slice(1, -1).flatMap(x => [[20, x], [P, x]])];
  const furosCalha = z => [z - 10, z + 10].flatMap(a => [[a, 20, 8.2], [a, P, 8.2]]);
  const furosDir = [...furosLateral, ...calhas.flatMap(furosCalha)], furosEsq = [...furosLateral, ...furosCalha(v1.zCalha)];
  furosTeto.push([P - 61, 10, 5.5], [P, 40, 5.5], [P, 93, 5.5], [20, L / 2 - 200, 5.5], [20, L / 2 + 200, 5.5]); // câmara e cantoneiras
  const furosRampa = entre(69, L - 111, colunas).flatMap(x => [[159, x], [compRampa - 38, x]]);
  const q = (nome, comp, larg, furos, n = 1) => Array.from({ length: n }, () => ({ nome, comp: r1(comp), larg: r1(larg), furos: furos.map(f => f.map(r1)) }));
  const placas10 = [...q('Painel lateral direito', H, P + 10, furosDir), ...q('Painel lateral esquerdo', H, P + 10, furosEsq), ...q('Painel frontal', hf, L, furosFrontal)];
  const placas12 = [...q('Prateleira', prat.larg, prat.prof, [], N), ...q('Rampa', compRampa, L - 42, furosRampa), ...q('Teto', P + 10, L, furosTeto)];
  const parafPainel = [...placas10, ...placas12].reduce((n, x) => n + x.furos.filter(f => !f[2]).length, 0);
  const ferragens = {
    'Trinco MK-202 com gancho': N,
    'Varão inox Ø5': { quantidade: N, comp: L - 20 },
    'Apoio do varão (impresso)': 2 * N,
    'Suporte do trinco (impresso)': N,
    'Bucha do varão': 2 * N,
    'Canto de roda (impresso)': 4,
    'Rodízio': 4,
    'Remate da rampa (impresso)': Math.max(2, Math.round((L - 40) / 200)),
    'Canto de 3 vias 2020': 8,
    'Cantoneira 2020': 12,
    'Ligação em ângulo 2020': 4,
    'Parafuso M4 x 10': 44 + 4 * N,
    'Parafuso M4 x 14': 24,
    'Parafuso M4 x 20 com anilha (painéis)': parafPainel,
    'Parafuso M4 x 20 com porca (ganchos)': 2 * N,
    'Parafuso M4 x 25 (suportes)': 2 * N,
    'Parafuso do trinco': 4 * N,
    'Porca em T M4': 48 + 6 * N + parafPainel,
  };
  const minimo = 1.5 * s.correnteTrinco + 0.5;
  const automacao = {
    trincos: N,
    gpio: GPIO.slice(0, N),
    modulosRele: N <= 4 ? '1 de 4 canais' : '1 de 8 canais',
    diodos: N,
    condutores: N + 1,
    fonte12V: [3, 5, 8, 10].find(a => a >= minimo) ?? Math.ceil(minimo),
    regra: 'Abre um trinco de cada vez, de baixo para cima'
      + (N > 1 ? `. A fonte não chega para abrir todos ao mesmo tempo (${N * s.correnteTrinco} A só nos trincos)` : ''),
  };
  notas.push('Prender sempre o armário à boxe com as 2 cantoneiras do topo. Solto, tomba com cerca de 4 kg a puxar por um cabide');
  notas.push('V1.0 por construir: cabides, luz e suporte da câmara são uma proposta do modelo 3D. Nenhum cabide foi ensaiado');
  if (L !== 640 || P !== 490) notas.push('As peças da V1.0 só foram verificadas no modelo com 640 x 490 mm. Confirmar nesta medida antes de cortar');
  if (P < 490) {
    notas.push('A caixa elétrica não cabe debaixo da rampa com esta profundidade: escolher outra caixa ou outro lugar');
    avisos.push('Com menos de 49 cm de profundidade, temos de confirmar contigo o lugar da caixa elétrica.');
  }
  notas.push('A fonte indicada conta só com os trincos. Falta somar a luz, o controlador e a câmara');
  const camara = pedido.camara === true, nc = v1.manta ? 3 : 2, ganchos = 4, cabecadas = v1.cabides === 3 ? 2 : 0;
  const pecasV1 = [ // [peça, medida, quantidade]
    ['Calha 2040 para acessórios', `${v1.calha} mm`, nc], ['Tampa da calha', '', 2 * nc], ['Espaçador de alumínio M5', 'Ø8 × 10 mm', 4 * nc],
    ['Cabide gancho (impresso)', '', ganchos], ...(cabecadas ? [['Cabide de cabeçada (impresso)', '', cabecadas]] : []),
    ...(v1.manta ? [['Braço da barra de manta (impresso)', '', 2], ['Tubo de alumínio da manta', `Ø25 × ${v1.manta.tubo} mm`, 1]] : []),
    ['Luz RGB 12 V IP65, atrás', `${v1.luzTras.comp} mm`, 1], ['Luz RGB 12 V IP65, laterais', `${v1.luzLado.comp} mm`, 2],
    ['Suporte da câmara com tampa (impresso)', '110 × 110 × 40 mm', 1], ['Cabo de 12 V da câmara e tampa da ranhura', '', 1], ...(camara ? [['Câmara IP de exterior, 12 V, por escolher', '', 1]] : []),
    ['Cantoneira de fixação à boxe', '', 2], ['Caixa elétrica IP66', '280 × 190 × 130 mm', 1], ['Controlador, por escolher', `${N + 3} saídas: ${N} trincos e 3 da luz`, 1],
    ['Parafuso M5 × 35 (calhas)', '', 4 * nc], ['Parafuso M5 × 16 (cabides e manta)', '', 4 * ganchos + 2 * cabecadas + (v1.manta ? 8 : 0)], ['Parafuso M5 × 25 (câmara)', '', 3], ['Parafuso M5 × 20 (cantoneiras)', '', 2],
  ];
  return {
    versao: '1.0', v1, pecasV1,
    novidades: [
      ['Cabides nas laterais', v1.manta ? 'Sempre, com barra de manta à direita' : 'Sempre, sem barra de manta nesta altura'], ['Luz RGB de estado', 'Sempre'], ['Controlador novo, com a agenda guardada no armário', 'Sempre'],
      ['Suporte da câmara com cabo de alimentação', 'Sempre'], ['Câmara', camara ? 'Pedida pelo cliente' : 'Não pedida'],
    ],
    ok: erros.length === 0, erros, avisos, notas,
    medidas: { largura: L, profundidade: P, altura: H, niveis: N, passo, eixos, prateleira: prat,
      larguraTotal: L + 113 + (v1.manta ? 134 : 91), alturaTotal: H + (camara ? 188 : 104) }, // com cabides, rodízios e câmara ou suporte
    peso: {
      maximoEspalhado: r1(maximo.espalhado), maximoDeUmLado: r1(maximo.deUmLado),
      cabePorVolume: r1(s.densidadeFeno * area * (passo - s.folgaFeno) / 1000),
      total: fenoPorNivel === null ? null : r1(fenoPorNivel * N),
    },
    posicoes: eixos.map((z, i) => ({ nivel: i + 1, eixo: z, trinco: z + 11, gpio: GPIO[i], rele: `K${i + 1}`, borne: `X1:${i + 1}` })),
    perfis, placas10, placas12, ferragens, automacao,
    barras: cortarBarras(perfis, s.barra, s.serra),
    folhas10: cortarFolhas(placas10, s.folha, s.serra),
    folhas12: cortarFolhas(placas12, s.folha, s.serra),
  };
}
