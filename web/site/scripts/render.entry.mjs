import { calcular } from '../src/regras.mjs';
import { criarArmario, criarCena, carregarLogo } from '../src/armario3d.mjs';
window.fazer = async ({ armarios, az, el, sombraChao, fundo, olhar = {}, w, h }) => {
  const c = document.createElement('canvas'); c.style.cssText = `width:${w}px;height:${h}px;display:block`; document.body.replaceChildren(c);
  const logo = await carregarLogo('/public/img/GallopIT_horizontal_petroleo.svg');
  const s = criarCena(c, { sombraChao, fundo, preserve: true, sombra: 4096 });
  let alt = 0;
  for (const a of armarios) {
    const r = calcular(a.pedido); if (!r.ok) throw new Error(r.erros.join());
    const m = criarArmario(r, { logo, densidade: 1.6, ...a.opcoes });
    m.objeto.position.x = a.x ?? 0; m.objeto.position.z = a.z ?? 0; m.objeto.rotation.y = a.roda ?? 0;
    (a.estados ?? []).forEach((e, k) => e && m.estado(k, ...e)); s.cena.add(m.objeto); alt = Math.max(alt, m.altura);
  }
  s.tamanho(); s.olhar(az, el, olhar.altura ?? alt, olhar); s.desenhar();
};
window.pronto = true;
