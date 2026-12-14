# Mini-biblioteca para desenhar esquemas em SVG
import math
RED='#c0392b'; BLUE='#1f5fa8'; GRN='#2e8540'; BLK='#1d1d1f'; GREY='#6b6b70'; BRN='#8a5a2b'

class S:
    def __init__(s, w, h):
        s.w, s.h = w, h; s.o = []
    def add(s, x): s.o.append(x)
    def wire(s, *pts, c=BLK, w=2, dash=None):
        p = ' '.join(f'{x},{y}' for x,y in pts)
        da = f' stroke-dasharray="{dash}"' if dash else ''
        s.add(f'<polyline points="{p}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"{da}/>')
    def dot(s, x, y, c=BLK): s.add(f'<circle cx="{x}" cy="{y}" r="4" fill="{c}"/>')
    def term(s, x, y, c=BLK): s.add(f'<circle cx="{x}" cy="{y}" r="5" fill="#fff" stroke="{c}" stroke-width="2"/>')
    def text(s, x, y, t, size=13, c=BLK, anchor='middle', weight=400, italic=False):
        st = ' font-style="italic"' if italic else ''
        lines = t.split('\n')
        for i, ln in enumerate(lines):
            s.add(f'<text x="{x}" y="{y + i*size*1.2}" font-size="{size}" fill="{c}" text-anchor="{anchor}" font-weight="{weight}"{st}>{ln}</text>')
    def box(s, x, y, w, h, fill='#fff', c=BLK, r=4, sw=2, dash=None):
        da = f' stroke-dasharray="{dash}"' if dash else ''
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{c}" stroke-width="{sw}"{da}/>')
    def pin(s, x, y, name, side, c=BLK):
        # x,y = ponta exterior do pino; desenha 20px de pino até à caixa
        if side == 'L':
            s.wire((x,y),(x+20,y), c=c); s.text(x+26, y+4.5, name, 12, anchor='start')
        else:
            s.wire((x,y),(x-20,y), c=c); s.text(x-26, y+4.5, name, 12, anchor='end')
    def fuse(s, x, y, L=60, c=BLK, label=None):  # horizontal, começa em x
        s.wire((x,y),(x+L,y), c=c)
        s.box(x+L/2-20, y-8, 40, 16, r=1, c=c)
        if label: s.text(x+L/2, y-16, label, 12)
    def switch(s, x, y, L=60, c=BLK, label=None):
        s.add(f'<circle cx="{x+12}" cy="{y}" r="3.5" fill="#fff" stroke="{c}" stroke-width="2"/>')
        s.add(f'<circle cx="{x+L-12}" cy="{y}" r="3.5" fill="#fff" stroke="{c}" stroke-width="2"/>')
        s.wire((x,y),(x+8.5,y), c=c); s.wire((x+L-8.5,y),(x+L,y), c=c)
        s.wire((x+15,y-2),(x+L-12,y-16), c=c)
        if label: s.text(x+L/2, y-24, label, 12)
    def coil(s, x, y, L=80, c=BLK, n=4):  # horizontal
        lead = (L - n*16)/2
        s.wire((x,y),(x+lead,y), c=c)
        d = f'M{x+lead},{y}'
        for i in range(n): d += f' a8,8 0 0,1 16,0'
        s.add(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="2"/>')
        s.wire((x+L-lead,y),(x+L,y), c=c)
    def diode_h(s, x1, x2, y, c=BLK, cathode='left'):
        m = (x1+x2)/2
        if cathode == 'left':
            s.wire((x1,y),(m-8,y),c=c); s.wire((m+8,y),(x2,y),c=c)
            s.add(f'<polygon points="{m+8},{y-8} {m+8},{y+8} {m-8},{y}" fill="{c}"/>')
            s.wire((m-8,y-8),(m-8,y+8),c=c)
        else:
            s.wire((x1,y),(m-8,y),c=c); s.wire((m+8,y),(x2,y),c=c)
            s.add(f'<polygon points="{m-8},{y-8} {m-8},{y+8} {m+8},{y}" fill="{c}"/>')
            s.wire((m+8,y-8),(m+8,y+8),c=c)
    def resistor_v(s, x, y, L=60, c=BLK):
        s.wire((x,y),(x,y+L/2-16),c=c); s.box(x-7,y+L/2-16,14,32,r=1,c=c); s.wire((x,y+L/2+16),(x,y+L),c=c)
    def led_v(s, x, y, L=50, c=BLK):  # ânodo em cima
        m = y+L/2
        s.wire((x,y),(x,m-8),c=c); s.wire((x,m+8),(x,y+L),c=c)
        s.add(f'<polygon points="{x-8},{m-8} {x+8},{m-8} {x},{m+8}" fill="{c}"/>')
        s.wire((x-8,m+8),(x+8,m+8),c=c)
        for k in (0,9):
            s.wire((x+10,m-6+k),(x+20,m-14+k),c=c,w=1.5)
            s.add(f'<polygon points="{x+20},{m-14+k} {x+14},{m-13+k} {x+19},{m-8+k}" fill="{c}"/>')
    def ground(s, x, y, c=BLK):
        s.wire((x,y),(x,y+10),c=c)
        for i,wd in enumerate((14,9,4)):
            s.wire((x-wd,y+10+i*5),(x+wd,y+10+i*5),c=c)
    def chassis(s, x, y, c=BLK):
        s.wire((x,y),(x,y+12),c=c); s.wire((x-14,y+12),(x+14,y+12),c=c)
        for k in (-14,0,14): s.wire((x+k,y+12),(x+k-7,y+20),c=c)
    def hop(s, x, y, c=BLK, r=7):  # salto horizontal sobre fio vertical em x
        s.add(f'<path d="M{x-r},{y} a{r},{r} 0 0,1 {2*r},0" fill="none" stroke="{c}" stroke-width="2"/>')
    def arrow(s, x1,y1,x2,y2,c=BLK,w=3):
        s.wire((x1,y1),(x2,y2),c=c,w=w)
        a = math.atan2(y2-y1,x2-x1); L=12
        p1=(x2-L*math.cos(a-0.4), y2-L*math.sin(a-0.4)); p2=(x2-L*math.cos(a+0.4), y2-L*math.sin(a+0.4))
        s.add(f'<polygon points="{x2},{y2} {p1[0]},{p1[1]} {p2[0]},{p2[1]}" fill="{c}"/>')
    def svg(s):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s.w} {s.h}" '
                f'font-family="Inter, DejaVu Sans, sans-serif">' + ''.join(s.o) + '</svg>')
