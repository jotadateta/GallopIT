import sys; sys.path.insert(0,'.')
from svg import *
s = S(1700, 800)
T, B = 90, 700     # barramentos +12 V e 0 V
# zonas
s.box(30, 40, 1415, 740, fill='#fafafa', c='#b8b8bd', r=10, sw=1.5, dash='8 6')
s.text(45, 64, 'CAIXA ELÉTRICA (estanque, em baixo do armário)', 13, GREY, anchor='start', weight=600)
s.box(1455, 180, 235, 600, fill='#f6f9f4', c='#b8b8bd', r=10, sw=1.5, dash='8 6')
s.text(1470, 204, 'NO ARMÁRIO', 13, GREY, anchor='start', weight=600)

# --- entrada 230 V ---
yL, yN, yPE = 200, 250, 300
for y, n in ((yL,'L'),(yN,'N'),(yPE,'PE')):
    s.term(70, y, BRN); s.text(56, y+5, n, 14, BRN, anchor='end', weight=600)
s.text(70, 150, 'Rede\n230 V~', 13, BRN, weight=600)
s.wire((75,yL),(100,yL), c=BRN)
s.fuse(100, yL, 60, BRN, 'F1')
s.switch(160, yL, 70, BRN, 'S1 ligar')
s.wire((230,yL),(300,yL), c=BRN)
s.wire((75,yN),(300,yN), c=BRN)
s.wire((75,yPE),(300,yPE), c='#3d8c40')
s.dot(260, yPE, '#3d8c40'); s.wire((260,yPE),(260,350), c='#3d8c40'); s.chassis(260, 350, '#3d8c40')
s.text(260, 395, 'terra à estrutura\nde alumínio', 11, GREY)
# fonte
s.box(320, 170, 140, 160)
s.text(390, 230, 'PS1', 15, weight=700); s.text(390, 252, 'Fonte', 13); s.text(390, 272, '230 V~ → 12 V⎓', 12)
for y,n in ((yL,'L'),(yN,'N'),(yPE,'PE')): s.pin(300, y, n, 'L', BRN if n!='PE' else '#3d8c40')
s.pin(480, 210, '+V', 'R', RED); s.pin(480, 290, '−V', 'R')
# +12 V
s.wire((480,210),(510,210),(510,T),(520,T), c=RED)
s.fuse(520, T, 60, RED, 'F2'); s.wire((580,T),(1330,T), c=RED)
s.text(640, T-14, '+12 V', 14, RED, anchor='start', weight=700)
# 0 V
s.wire((480,290),(500,290),(500,B),(1415,B))
s.ground(500, B); s.text(530, B+24, '0 V  (GND comum a tudo)', 13, anchor='start', weight=700)

# --- conversor ---
s.box(640, 260, 140, 120)
s.text(710, 298, 'U1', 15, weight=700); s.text(710, 320, 'Conversor', 12); s.text(710, 338, '12 V → 5 V', 12)
s.pin(620, 290, 'IN+', 'L', RED); s.pin(620, 350, 'IN−', 'L')
s.pin(800, 290, 'OUT+', 'R', BLUE); s.pin(800, 350, 'OUT−', 'R')
s.wire((620,290),(605,290),(605,T), c=RED); s.dot(605,T,RED)
s.wire((620,350),(585,350),(585,B)); s.dot(585,B)
s.wire((800,350),(818,350),(818,B)); s.dot(818,B)
s.wire((800,290),(860,290), c=BLUE)
s.dot(838,290,BLUE); s.wire((838,290),(838,150),(1080,150),(1080,240),(1110,240), c=BLUE)
s.text(848, 142, '+5 V', 14, BLUE, anchor='start', weight=700)

# --- ESP32 ---
s.box(880, 240, 170, 320)
s.text(935, 360, 'U2', 15, weight=700); s.text(935, 382, 'ESP32', 15, weight=600); s.text(935, 402, 'DevKit', 12)
s.text(935, 422, 'Wi-Fi + MQTT', 11, GREY)
s.pin(860, 290, '5V', 'L', BLUE); s.pin(860, 520, 'GND', 'L')
s.wire((860,520),(850,520),(850,B)); s.dot(850,B)
gp = [('GPIO17',300),('GPIO5',350),('GPIO18',400),('GPIO19',450)]
for i,(n,y) in enumerate(gp):
    s.pin(1070, y, n, 'R', GRN); s.wire((1070,y),(1110,y), c=GRN)
s.pin(1070, 520, 'GPIO2', 'R', GREY)
s.wire((1070,520),(1085,520), c=GREY)
s.resistor_v(1085, 520, 70, GREY); s.led_v(1085, 590, 60, GREY); s.wire((1085,650),(1085,B), c=GREY); s.dot(1085,B)
s.text(1050, 600, 'LED de estado\n(já na placa)', 10, GREY, anchor='end')

# --- módulo de relés ---
s.box(1130, 210, 150, 410)
s.text(1182, 482, 'K1…K4', 15, weight=700); s.text(1182, 504, 'relés 5 V', 12)
s.text(1182, 524, 'ativo a LOW', 12, RED, weight=600)
s.pin(1110, 240, 'VCC', 'L', BLUE)
for i,(n,y) in enumerate(gp): s.pin(1110, y, f'IN{i+1}', 'L', GRN)
s.pin(1110, 590, 'GND', 'L'); s.wire((1110,590),(1100,590),(1100,B)); s.dot(1100,B)

xbus = 1330; xA = 1420; xC = 1510; xR = 1640
names = ['Nível 1 (baixo)','Nível 2','Nível 3','Nível 4 (topo)']
s.wire((xbus,T),(xbus, 240+3*95), c=RED)
for i in range(4):
    yc = 240 + i*95; yn = yc + 40
    s.pin(1300, yc, f'COM{i+1}', 'R', RED); s.wire((1300,yc),(xbus,yc), c=RED); s.dot(xbus,yc,RED)
    s.pin(1300, yn, f'NO{i+1}', 'R')
    s.wire((1300,yn),(xbus-7,yn)); s.hop(xbus, yn); s.wire((xbus+7,yn),(xA,yn))
    s.term(xA, yn); s.text(xA, yn-12, f'X1:{i+1}', 10, GREY)
    s.wire((xA+5,yn),(xC-10,yn))
    s.coil(xC-10, yn, 80)
    s.text(xC+30, yn-16, f'Y{i+1} trinco 12 V', 11, weight=600)
    s.text(xC+30, yn+38, names[i], 10, GREY)
    s.wire((xC+70,yn),(xR,yn))
    # díodo de roda-livre
    s.dot(xC-20, yn); s.dot(xC+70+5, yn)
    s.wire((xC-20,yn),(xC-20,yn+22)); s.diode_h(xC-20, xC+75, yn+22, GREY, 'left'); s.wire((xC+75,yn+22),(xC+75,yn))
    s.text(xC+28, yn+22+4, '', 9)
for i in range(1,4): s.dot(xR, 280+i*95)
s.wire((xR,280),(xR,B),(1425,B)); s.term(1420,B); s.text(1420,B-12,'X1:5',10,GREY); s.text(1550,B-8,'0 V comum dos trincos',10,GREY)
s.text(1572, 652, 'D1…D4 = 1N4007\n(roda-livre, junto\na cada trinco)', 10, GREY, anchor='middle')
open('esquema.svg','w').write(s.svg())
