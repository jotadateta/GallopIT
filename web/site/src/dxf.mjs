// DXF R12 mínimo, em mm: contorno das placas e furos, uma folha por ficheiro.
export function dxfFolha(pecas, folha, diametro = 4.5) {
  const l = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  const ret = (x, y, w, h, c) => { const p = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; p.forEach((a, i) => { const b = p[(i + 1) % 4]; l.push('0', 'LINE', '8', c, '10', a[0], '20', a[1], '11', b[0], '21', b[1]); }); };
  ret(0, 0, folha.comp, folha.larg, 'FOLHA');
  for (const p of pecas) {
    ret(p.x, p.y, p.comp, p.larg, 'CORTE');
    for (const [u, v, d = diametro] of p.furos) l.push('0', 'CIRCLE', '8', 'FUROS', '10', p.x + u, '20', p.y + v, '40', d / 2);
    l.push('0', 'TEXT', '8', 'TEXTO', '10', p.x + 20, '20', p.y + p.larg / 2, '40', 20, '1', p.nome.normalize('NFD').replace(/[^\x20-\x7e]/g, ''));
  }
  l.push('0', 'ENDSEC', '0', 'EOF');
  return l.map(x => typeof x === 'number' ? String(Math.round(x * 1000) / 1000) : x).join('\r\n') + '\r\n';
}
