// Armário em 3D, construído a partir do resultado de calcular(). Serve o site e os renders.
// Dentro do grupo usam-se as medidas do modelo: x largura, y fundo (frente em -P/2), z altura, em mm.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAN30 = Math.tan(Math.PI / 6);
const limita = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = t => t * t * (3 - 2 * t);

function sorte(semente) { // pseudoaleatório fixo, para o feno não mudar a cada desenho
  let a = semente;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function texturaAlveolos() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 4);
  g.fillStyle = '#c3ccd6'; g.fillRect(0, 0, 5, 4);
  g.fillStyle = '#e6ebf0'; g.fillRect(5, 0, 12, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const MAT = {};
function materiais() {
  if (MAT.alu) return MAT;
  MAT.alu = new THREE.MeshStandardMaterial({ color: '#c4c9ce', metalness: .85, roughness: .38 });
  MAT.inox = new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: .2 });
  MAT.preto = new THREE.MeshStandardMaterial({ color: '#17191b', roughness: .5 });
  MAT.branco = new THREE.MeshStandardMaterial({ color: '#f3f3f0', roughness: .6 });
  MAT.caixa = new THREE.MeshStandardMaterial({ color: '#cfd4d5', roughness: .55 });
  MAT.cobre = new THREE.MeshStandardMaterial({ color: '#D88A35', roughness: .45, metalness: .2 });
  MAT.led = new THREE.MeshStandardMaterial({ color: '#D88A35', emissive: '#D88A35', emissiveIntensity: 1.6 });
  MAT.alveolos = texturaAlveolos();
  MAT.feno = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .95, side: THREE.DoubleSide });
  return MAT;
}

// Placa alveolar deitada em xy, com os alvéolos ao longo de "eixo".
function placa(larg, comp, esp, eixo, opacidade = .9) {
  const t = materiais().alveolos.clone();
  t.repeat.set((eixo === 'x' ? comp : larg) / 11.5, 1); if (eixo === 'x') { t.rotation = Math.PI / 2; }
  const face = new THREE.MeshStandardMaterial({ color: '#e6ecf3', map: t, roughness: .32, transparent: opacidade < 1, opacity: opacidade, side: THREE.DoubleSide });
  const aresta = new THREE.MeshStandardMaterial({ color: '#e3e9f0', roughness: .4, transparent: opacidade < 1, opacity: opacidade });
  const m = new THREE.Mesh(new THREE.BoxGeometry(larg, comp, esp), [aresta, aresta, aresta, aresta, face, face]);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function perfil(comp) {
  const s = new THREE.Shape(), a = 10, r = 3, f = 6; // secção 2020 com ranhura de 6
  s.moveTo(-a, -a);
  s.lineTo(-r, -a); s.lineTo(-r, -a + f); s.lineTo(r, -a + f); s.lineTo(r, -a); s.lineTo(a, -a);
  s.lineTo(a, -r); s.lineTo(a - f, -r); s.lineTo(a - f, r); s.lineTo(a, r); s.lineTo(a, a);
  s.lineTo(r, a); s.lineTo(r, a - f); s.lineTo(-r, a - f); s.lineTo(-r, a); s.lineTo(-a, a);
  s.lineTo(-a, r); s.lineTo(-a + f, r); s.lineTo(-a + f, -r); s.lineTo(-a, -r);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: comp, bevelEnabled: false }), materiais().alu);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function geometriaPalha() { // folha de feno, curva e fina
  const g = new THREE.PlaneGeometry(1, 1, 5, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, .16 * (1 - 4 * x * x)); p.setY(i, p.getY(i) * (1 - 1.4 * Math.abs(x))); }
  g.computeVertexNormals();
  return g;
}

// Cores propostas para a luz de estado da V1.0.
export const LUZ = { cheio: '#35c46a', meio: '#ffb020', largar: '#2f8cff' };

// Novidades da V1.0: posições do modelo 3D da V1.0, com as medidas de regras.mjs.
function novidades(g, L, P, H, v1, { semLateral, acessorios }) {
  const M = materiais(), luz = new THREE.MeshBasicMaterial({ color: LUZ.cheio, toneMapped: false });
  const p = (o, x, y, z, pai = g) => { o.position.set(x, y, z); o.castShadow = true; pai.add(o); return o; };
  const caixa = (x, y, z, m, raio = 2) => new THREE.Mesh(new RoundedBoxGeometry(x, y, z, 3, raio), m);
  const cil = (r1, r2, h, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 40), m); c.rotation.x = Math.PI / 2; return c; };
  // Peça de perfil [saída, altura] com uma largura ao longo da profundidade, encostada à face da calha.
  const lado = (s, forma, larg, y, z, m, lados = false) => {
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: larg, bevelEnabled: false, curveSegments: 24 }), m), e = new THREE.Group();
    o.castShadow = o.receiveShadow = true; e.matrixAutoUpdate = false;
    // lados: a forma está de frente, [profundidade, altura], e sai do painel.
    if (lados) e.matrix.makeBasis(new THREE.Vector3(0, s, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, 0, 0)).setPosition(s * (L / 2 + 30), y, z);
    else e.matrix.makeBasis(new THREE.Vector3(s, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -s, 0)).setPosition(s * (L / 2 + 30), y + s * larg / 2, z);
    e.add(o); g.add(e);
  };
  const poli = pts => new THREE.Shape(pts.map(([v, o]) => new THREE.Vector2(o, v)));
  const ret = (w, a, b) => new THREE.Shape([[-w / 2, a], [w / 2, a], [w / 2, b], [-w / 2, b]].map(q => new THREE.Vector2(...q)));
  const meiaCana = (r, a) => { const f = new THREE.Shape(), t = Math.asin(4 / r); f.absarc(0, -32, r, t, Math.PI - t, false); f.absarc(0, -32, a, Math.PI - t, t, true); f.closePath(); return f; };
  const calha = (s, z) => {
    for (const d of [-10, 10]) { const c = p(perfil(v1.calha), s * (L / 2 + 20), -v1.calha / 2, z + d); c.rotation.x = -Math.PI / 2; }
    for (const k of [-1, 1]) p(caixa(20, 3, 40, M.preto, 1), s * (L / 2 + 20), k * (v1.calha / 2 + 1), z);
  };
  const dGancho = v1.cabides === 3 ? 150 : P / 2 - 95;
  for (const s of semLateral ? [-1] : [-1, 1]) {
    calha(s, v1.zCalha);
    for (const k of [-1, 1]) {
      lado(s, ret(62, -38, 20), 10, k * dGancho, v1.zCalha, M.preto, true);
      lado(s, poli([[16, 5], [16, 12], [-18, 44], [-20, 52], [-6, 65], [-6, 72], [-38, 72], [-38, 5]]), 20, k * dGancho, v1.zCalha, M.preto);
    }
    if (v1.cabides === 3) {
      lado(s, ret(112, -28, 30), 10, 0, v1.zCalha, M.preto, true);
      lado(s, meiaCana(56, 49), 60, 0, v1.zCalha, M.preto, true);
    }
    const l = p(new THREE.Mesh(new THREE.BoxGeometry(9, v1.luzLado.comp, 14), luz), s * (L / 2 + 14.5), 0, v1.luzLado.z); l.castShadow = false;
    if (s === 1 && v1.manta) {
      const z = v1.manta.z, d = (v1.manta.tubo - 8) / 2; calha(s, z);
      for (const k of [-1, 1]) {
        lado(s, ret(62, -49, 20), 10, k * d, z, M.preto, true);
        lado(s, poli([[17, 5], [17, 12], [-9.5, 95], [-16, 110], [-29, 114.5], [-42, 110], [-49, 95], [-49, 5]]), 28, k * d, z, M.preto);
      }
      p(new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, v1.manta.tubo, 28), M.alu), L / 2 + 125, 0, z - 29);
      if (acessorios) { // manta dobrada sobre o tubo
        const w = v1.manta.tubo - 70, f = new THREE.Shape(), R = 19, r = 13, c = -29, o = 95;
        f.moveTo(o + R, c - 290); f.lineTo(o + R, c); f.absarc(o, c, R, 0, Math.PI, false); f.lineTo(o - R, c - 250); f.lineTo(o - r, c - 250); f.lineTo(o - r, c); f.absarc(o, c, r, Math.PI, 0, true); f.lineTo(o + r, c - 290); f.closePath();
        lado(s, f, w, 0, z, new THREE.MeshStandardMaterial({ color: '#27496a', roughness: .95 }));
        const debrum = new THREE.Shape([[o + R, c - 290], [o + R + 1.5, c - 290], [o + R + 1.5, c - 268], [o + R, c - 268]].map(q => new THREE.Vector2(...q)));
        lado(s, debrum, w, 0, z, M.cobre);
      }
    }
    if (acessorios && s === 1) { // uma guia enrolada, para se perceber a escala e o uso
      const corda = new THREE.MeshStandardMaterial({ color: '#b98a4e', roughness: .9 });
      for (let i = 0; i < 5; i++) {
        const a = 48 + i * 3.5, h = 118 + i * 7, pts = Array.from({ length: 24 }, (_, j) => { const t = j / 24 * 2 * Math.PI; return new THREE.Vector3(L / 2 + 76 + i * 3, -dGancho + Math.sin(t) * a, v1.zCalha - 14 - h + Math.cos(t) * h); });
        p(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 4.5, 8, true), corda), 0, 0, 0);
      }
    }
  }
  p(new THREE.Mesh(new THREE.BoxGeometry(v1.luzTras.comp, 9, 14), luz), 0, P / 2 + 4.5, v1.luzTras.z).castShadow = false;
  // Cantoneiras que prendem o topo à boxe
  for (const k of [-1, 1]) { p(caixa(40, 45, 3, M.inox, 1), k * 200, -P / 2 + 12.5, H + 13.5); p(caixa(40, 3, 60, M.inox, 1), k * 200, -P / 2 - 8.5, H + 42); }
  const sup = new THREE.Group(); sup.position.set(-L / 2 + 55, P / 2 - 41, H + 12); g.add(sup);
  p(caixa(110, 110, 40, M.branco, 6), 0, 0, 20, sup);
  const camara = new THREE.Group(); camara.position.z = 40; sup.add(camara);
  p(cil(46, 46, 22, M.branco), 0, 0, 11, camara); p(cil(37, 37, 14, M.caixa), 0, 0, 28, camara);
  const cabeca = p(new THREE.Mesh(new THREE.CapsuleGeometry(38, 14, 12, 40), M.branco), 0, 0, 47, camara); cabeca.rotation.x = Math.PI / 2;
  const lente = p(new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 10, 32), M.preto), 0, -36, 54, camara); lente.castShadow = false;
  camara.visible = false;
  return { luz: estado => luz.color.set(LUZ[estado]), camara: v => { camara.visible = v; } };
}

export function criarArmario(r, { semLateral = false, feno = 1, logo = null, densidade = 1, camara = false, luz = 'cheio', acessorios = false } = {}) {
  const M = materiais(), { largura: L, profundidade: P, altura: H, niveis: N, passo, eixos, prateleira } = r.medidas;
  const g = new THREE.Group(), raiz = new THREE.Group();
  raiz.add(g); g.rotation.x = -Math.PI / 2; raiz.scale.setScalar(.001); raiz.position.y = .052; // altura dos rodízios
  const partes = { laterais: [], frontal: null, teto: null };
  const por = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const vz = (x, y, z, c) => por(perfil(c), x, y, z);
  const vy = (x, y, z, c) => { const m = por(perfil(c), x, y, z); m.rotation.x = -Math.PI / 2; return m; };
  const vx = (x, y, z, c) => { const m = por(perfil(c), x, y, z); m.rotation.y = Math.PI / 2; return m; };

  const X = L / 2 - 10, Y = P / 2 - 10;
  for (const s of [-1, 1]) {
    vz(s * X, Y, 20, H - 40); vz(s * X, -Y, 20, H - 40);
    for (const z of [10, H - 10, H * .612]) vy(s * X, -Y + 10, z, P - 40);
    const b = por(perfil(465 + (P - 490) / Math.cos(Math.PI / 6)), s * X, -P / 2 + 60, 28.75); b.rotation.x = -Math.PI / 3;
  }
  for (const z of [10, H - 10]) for (const y of [-Y, Y]) vx(-X + 10, y, z, L - 40);
  vx(-X + 10, -Y, 350, L - 40); vz(0, -Y, 360, H - 380);

  // Painéis
  const parafusos = [];
  for (const s of [-1, 1]) {
    if (semLateral && s === 1) continue;
    const m = placa(P + 10, H, 10, 'y'); 
    const e = new THREE.Group(); e.add(m);
    e.matrixAutoUpdate = false;
    e.matrix.makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)).setPosition(s * (L / 2 + 5), -5, H / 2);
    g.add(e); partes.laterais.push(e);
    for (const [z, y, d] of r.placas10[0].furos) if (!d) parafusos.push([s * (L / 2 + 10), y - P / 2 - 10, z, s, 0, 0]);
  }
  const hf = H - 340, fr = new THREE.Group(), pf = placa(L, hf, 10, 'y'); fr.add(pf);
  fr.position.set(0, -P / 2 - 5, 340 + hf / 2); fr.rotation.x = Math.PI / 2; g.add(fr); partes.frontal = fr;
  for (const [z, x] of r.placas10[2].furos) parafusos.push([x - L / 2, -P / 2 - 10, 340 + z, 0, -1, 0]);
  const faixa = new THREE.Mesh(new THREE.BoxGeometry(L, 14, 1.5), M.cobre); faixa.position.set(0, -hf / 2 + 42, 5.9); fr.add(faixa);
  if (logo) {
    const w = L * .62, d = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 3), new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
    d.position.set(0, hf / 2 - 150, 6); fr.add(d);
  }
  const teto = placa(L, P + 10, 12, 'y'); por(teto, 0, -5, H + 6); partes.teto = teto;
  for (const [y, x, d] of r.placas12.at(-1).furos) if (!d) parafusos.push([x - L / 2, y - P / 2 - 10, H + 12, 0, 0, 1]);
  const rampaZ = y => 151.804 + (y + P / 2 - 253) * TAN30; // face de baixo
  const compR = 524 + (P - 490) / Math.cos(Math.PI / 6), rampa = placa(L - 42, compR, 12, 'y');
  const ymeio = -P / 2 + 253 + (P - 490) / 2;
  rampa.rotation.x = Math.PI / 6; por(rampa, 0, ymeio, rampaZ(ymeio) + 7);

  // Parafusos com anilha branca
  const an = new THREE.InstancedMesh(new THREE.CylinderGeometry(7, 7, 2, 20), M.branco, parafusos.length);
  const cab = new THREE.InstancedMesh(new THREE.CylinderGeometry(3.5, 3.5, 5, 14), M.preto, parafusos.length);
  const o = new THREE.Object3D(), cima = new THREE.Vector3(0, 1, 0);
  parafusos.forEach(([x, y, z, nx, ny, nz], i) => {
    const n = new THREE.Vector3(nx, ny, nz); o.quaternion.setFromUnitVectors(cima, n);
    o.position.set(x, y, z).addScaledVector(n, 1); o.updateMatrix(); an.setMatrixAt(i, o.matrix);
    o.position.addScaledVector(n, 3); o.updateMatrix(); cab.setMatrixAt(i, o.matrix);
  });
  g.add(an, cab);

  // Rodízios e caixa elétrica
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const roda = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 17, 28), M.preto); roda.rotation.z = Math.PI / 2; por(roda, sx * (L / 2 - 32), sy * (P / 2 - 32), -31);
    por(new THREE.Mesh(new RoundedBoxGeometry(26, 34, 20, 3, 4), M.inox), sx * (L / 2 - 32), sy * (P / 2 - 32), -14);
    por(new THREE.Mesh(new RoundedBoxGeometry(56, 60, 8, 2, 3), M.branco), sx * (L / 2 - 28), sy * (P / 2 - 30), -4);
  }
  const cx = new THREE.Mesh(new RoundedBoxGeometry(278, 130, 188, 4, 6), M.caixa); por(cx, -L / 2 + 200, P / 2 - 65, 116);
  for (const y of [P / 2 - 115, P / 2 - 45]) vx(-X + 10, y, 10, L - 40); cx.castShadow = true;
  por(new THREE.Mesh(new THREE.BoxGeometry(5, 3, 5), M.led), -L / 2 + 310, P / 2 + 1, 185);

  const v1 = novidades(g, L, P, H, r.v1, { semLateral, acessorios }); v1.camara(camara); v1.luz(luz);

  // Prateleiras: a de baixo para na rampa, as outras encostam à de baixo.
  const braco = prateleira.prof - 12, angulos = [];
  for (let i = 0, a = 63 * Math.PI / 180; i < N; i++) { if (i) a = Math.min(87 * Math.PI / 180, a + Math.asin(Math.min(1, passo * Math.cos(a) / braco)) - .03); angulos.push(a); }
  const yEixo = P / 2 - 29;
  const niveis = eixos.map((z, i) => {
    const pivo = new THREE.Group(); pivo.position.set(0, yEixo, z); g.add(pivo);
    const pl = placa(prateleira.larg, prateleira.prof, 12, 'x', .94); pl.position.y = 12 - prateleira.prof / 2; pivo.add(pl);
    const gancho = new THREE.Mesh(new THREE.TorusGeometry(7, 1.5, 8, 20, Math.PI), M.inox); gancho.position.set(19, 26 - prateleira.prof, 16); gancho.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'YXZ'); pivo.add(gancho);
    const varao = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, L - 20, 12), M.inox); varao.rotation.z = Math.PI / 2; por(varao, 0, yEixo, z);
    for (const s of [-1, 1]) { const ap = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 20, 24), M.branco); ap.rotation.z = Math.PI / 2; ap.castShadow = true; por(ap, s * (L / 2 - 30), yEixo, z); }
    por(new THREE.Mesh(new RoundedBoxGeometry(58, 18, 93, 3, 3), M.branco), 19, -P / 2 + 29, z + 57);
    const tr = new THREE.Mesh(new RoundedBoxGeometry(56, 22, 74, 3, 5), M.preto); tr.castShadow = true; por(tr, 19, -P / 2 + 47, z + 52);
    const led = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 3, 16), M.led.clone()); por(led, 35, -P / 2 + 59, z + 78);
    return { pivo, led, angulo: angulos[i], feno: null };
  });

  // Feno: cada folha vai da prateleira para a rampa e da rampa para o monte à frente.
  const qtd = Math.round(1500 * densidade), altF = limita((passo - 55) * feno, 40, 420), rng = sorte(7);
  const geo = geometriaPalha(), cores = ['#b6a25a', '#c9b06a', '#9aa05a', '#a8954e', '#d8c486', '#8c9651'].map(c => new THREE.Color(c));
  niveis.forEach((nv, k) => {
    if (!feno) return;
    const im = new THREE.InstancedMesh(geo, M.feno, qtd), d = [];
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    for (let i = 0; i < qtd; i++) {
      const u = rng() * 2 - 1, v = rng() * 2 - 1, borda = (1 - u ** 6) * (1 - v ** 6);
      const x = u * (prateleira.larg / 2 - 45), y = -braco / 2 + v * (braco / 2 - 40), h = 10 + Math.pow(rng(), .8) * altF * (.45 + .55 * borda);
      const ang = rng() * 6.283, raio = Math.sqrt(rng());
      d.push({
        a: [x, y, h], r: [x * .92, -P / 2 + 30 + rng() * (P - 130), 12 + rng() * 50],
        m: [Math.cos(ang) * raio * L * .5, -P / 2 - 150 + Math.sin(ang) * raio * 190, -58 + Math.pow(rng(), 1.3) * altF * .75 * (1 - raio * .8)],
        e: [rng() * .9 - .45, rng() * .9 - .45, rng() * 6.283], e2: [rng() * 1 - .5, rng() * 1 - .5, rng() * 6.283], s: [80 + rng() * 130, 5 + rng() * 6], t: rng() * .35,
      });
      im.setColorAt(i, cores[(rng() * cores.length) | 0].clone().multiplyScalar(.8 + rng() * .35));
    }
    g.add(im); nv.feno = im; nv.dados = d;
  });

  const v = new THREE.Vector3();
  // abertura e queda de 0 a 1. saiu: esconde o monte (já foi comido).
  function estado(k, abertura, queda, saiu = false) {
    const nv = niveis[k], a = nv.angulo * abertura;
    nv.pivo.rotation.x = a;
    nv.led.material.emissiveIntensity = abertura > 0 && abertura < 1 ? 4 : abertura >= 1 ? .1 : 1.2;
    if (!nv.feno) return;
    nv.feno.visible = !saiu;
    if (saiu) return;
    const ca = Math.cos(a), sa = Math.sin(a), z0 = eixos[k];
    nv.dados.forEach((f, i) => {
      const t = limita((queda - f.t) / .65, 0, 1), t1 = limita(t / .55, 0, 1), t2 = suave(limita((t - .55) / .45, 0, 1));
      const q = t1 * t1;
      v.set(f.a[0], yEixo + f.a[1] * ca - f.a[2] * sa, z0 + f.a[1] * sa + f.a[2] * ca);
      const rz = rampaZ(f.r[1]) + 14 + f.r[2];
      o.position.set(v.x + (f.r[0] - v.x) * q, v.y + (f.r[1] - v.y) * q, v.z + (rz - v.z) * q);
      o.position.set(o.position.x + (f.m[0] - o.position.x) * t2, o.position.y + (f.m[1] - o.position.y) * t2, o.position.z + (f.m[2] - o.position.z) * t2);
      const w = Math.max(q, t2);
      o.rotation.set(f.e[0] + (f.e2[0] - f.e[0]) * w + a * (1 - w), f.e[1] + (f.e2[1] - f.e[1]) * w, f.e[2] + (f.e2[2] - f.e[2]) * w * .3);
      o.scale.set(f.s[0], f.s[1], f.s[0] * .5); o.updateMatrix(); nv.feno.setMatrixAt(i, o.matrix);
    });
    nv.feno.instanceMatrix.needsUpdate = true;
  }
  niveis.forEach((_, k) => estado(k, 0, 0));
  const limpar = () => raiz.traverse(x => { if (x.isMesh) { x.geometry.dispose(); if (x.isInstancedMesh) x.dispose(); for (const m of [x.material].flat()) if (!Object.values(M).includes(m)) { m.map?.dispose(); m.dispose(); } } });
  return { objeto: raiz, estado, v1, partes, niveis, limpar, altura: (H + 188) / 1000 };
}

export function carregarLogo(url) {
  return new Promise(ok => {
    const i = new Image(); i.onerror = () => ok(null);
    i.onload = () => { const c = document.createElement('canvas'); c.width = 1538; c.height = 512; c.getContext('2d').drawImage(i, 0, 0, 1538, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); };
    i.src = url;
  });
}

export function criarCena(canvas, { sombra = 2048, sombraChao = .22, fundo = null, preserve = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !fundo, preserveDrawingBuffer: preserve });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene(); if (fundo) cena.background = new THREE.Color(fundo);
  const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromScene(new RoomEnvironment(), .04).texture; cena.environmentIntensity = .55; pm.dispose();
  const sol = new THREE.DirectionalLight('#fff3e0', 2.6); sol.position.set(2.2, 3.6, 2.6); sol.castShadow = true;
  sol.shadow.mapSize.set(sombra, sombra); Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 12 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .012; sol.shadow.radius = 5;
  const contra = new THREE.DirectionalLight('#bcd3ea', .9); contra.position.set(-3, 2, -2.5);
  cena.add(sol, contra);
  const ch = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#0a1620', opacity: sombraChao }));
  ch.rotation.x = -Math.PI / 2; ch.receiveShadow = true; cena.add(ch);
  const camara = new THREE.PerspectiveCamera(28, 1, .1, 60);
  const tamanho = () => {
    const { clientWidth: w, clientHeight: h } = canvas; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), s = renderer.getSize(new THREE.Vector2());
    if (s.x !== w || s.y !== h || renderer.getPixelRatio() !== dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); }
  };
  // Câmara em volta do alvo. dist ajusta-se para o armário caber na altura e na largura.
  const olhar = (az, el, altura, { largura = .9, folga = 1.2, alvoY = altura * .47, dx = 0 } = {}) => {
    const f = Math.tan(camara.fov * Math.PI / 360), d = Math.max(altura / 2 / f, largura / 2 / (f * camara.aspect)) * folga + .3;
    camara.position.set(Math.sin(az) * Math.cos(el) * d, alvoY + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); camara.lookAt(0, alvoY, 0);
    if (dx) camara.setViewOffset(1000, 1000 / camara.aspect, -dx * 1000, 0, 1000, 1000 / camara.aspect); else camara.clearViewOffset();
  };
  return { renderer, cena, camara, tamanho, olhar, desenhar: () => renderer.render(cena, camara) };
}
export { THREE };
