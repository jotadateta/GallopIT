import sys; sys.path.insert(0,'.')
from svg import *
def blk(s,x,y,w,h,t,sub='',fill='#fff',c=BLK):
    s.box(x,y,w,h,fill=fill,c=c,r=10)
    s.text(x+w/2,y+h/2-(6 if sub else -5),t,16,weight=700)
    if sub: s.text(x+w/2,y+h/2+16,sub,12,GREY)
# ---- v1 ----
s=S(1500,330)
Y=170;H=90;W=180
xs=[20,265,510,755,1000,1245]
blk(s,xs[0],Y,200,H,'Tomada','230 V~',fill='#fbf5ef',c=BRN)
blk(s,xs[1],Y,W,H,'Fonte PS1','230 V~ → 12 V⎓')
blk(s,xs[2],Y,W,H,'Conversor U1','12 V → 5 V')
blk(s,xs[3],Y,W,H,'ESP32 U2','cérebro, Wi-Fi',fill='#eef6ee',c=GRN)
blk(s,xs[4],Y,W,H,'4 relés K1–K4','interruptores')
blk(s,xs[5],Y,235,H,'4 trincos Y1–Y4','1 por prateleira',fill='#fdf0ef',c=RED)
cy=Y+H/2
s.arrow(xs[0]+200,cy,xs[1]-4,cy,BRN); s.text((xs[0]+200+xs[1])/2,cy-10,'230 V',12,BRN,weight=600)
s.arrow(xs[1]+W,cy,xs[2]-4,cy,RED); s.text((xs[1]+W+xs[2])/2,cy-10,'12 V',12,RED,weight=600)
s.arrow(xs[2]+W,cy,xs[3]-4,cy,BLUE); s.text((xs[2]+W+xs[3])/2,cy-10,'5 V',12,BLUE,weight=600)
s.arrow(xs[3]+W,cy,xs[4]-4,cy,GRN); s.text((xs[3]+W+xs[4])/2,cy-10,'4 sinais',12,GRN,weight=600)
s.arrow(xs[4]+W,cy,xs[5]-4,cy,RED); s.text((xs[4]+W+xs[5])/2,cy-10,'12 V 4 s',12,RED,weight=600)
# 12V direto para relés
s.wire((xs[1]+W/2,Y),(xs[1]+W/2,Y-40),(xs[4]+W/2,Y-40),c=RED,w=3,dash='2 0'); s.arrow(xs[4]+W/2,Y-40,xs[4]+W/2,Y-4,RED)
s.text((xs[2]+xs[3])/2+W/2,Y-48,'12 V para os trincos (passa pelos relés)',12,RED)
# 5V para relés
s.wire((xs[2]+W/2,Y+H),(xs[2]+W/2,Y+H+40),(xs[4]+W/2,Y+H+40),c=BLUE,w=3); s.arrow(xs[4]+W/2,Y+H+40,xs[4]+W/2,Y+H+4,BLUE)
s.text((xs[3]+W/2),Y+H+58,'5 V para as bobinas dos relés',12,BLUE)
# nuvem
s.box(xs[3]-10,10,W+20,64,fill='#f3f4f8',c=GREY,r=30)
s.text(xs[3]+W/2,38,'App GallopIT',14,weight=700); s.text(xs[3]+W/2,58,'Wi-Fi · MQTT',12,GREY)
s.wire((xs[3]+W/2,74),(xs[3]+W/2,Y),c=GREY,w=2,dash='6 5')
open('blocos_v1.svg','w').write(s.svg())

# ---- v2 ----
s=S(1500,400)
blk(s,20,150,210,90,'Fonte central','24 V⎓ (cavalariça)',fill='#fdf0ef',c=RED)
blk(s,20,290,210,80,'Bateria reserva','pequena, p/ falhas de luz')
blk(s,330,150,200,90,'Conversor','24 V → 5 V / 3,3 V')
blk(s,620,130,220,130,'Microcontrolador','ESP32 (ou outro)\nagenda guardada',fill='#eef6ee',c=GRN)
blk(s,620,10,220,80,'RTC DS3231','relógio + pilha CR2032')
blk(s,620,300,220,80,'Luz RGB','visível ao longe')
blk(s,930,130,230,130,'4 saídas','MOSFET ou relé\n1 saída por trinco')
blk(s,1250,130,230,130,'4 trincos','24 V',fill='#fdf0ef',c=RED)
s.arrow(230,195,326,195,RED); s.arrow(125,290,125,244,GREY)
s.arrow(530,195,616,195,BLUE)
s.wire((730,90),(730,128),c=GRN,w=3); s.text(745,124,'I²C',12,GRN,anchor='start',weight=600)
s.arrow(730,262,730,296,GRN); s.text(745,284,'1 GPIO',12,GRN,anchor='start',weight=600)
s.arrow(840,195,926,195,GRN); s.text(883,185,'4 GPIO',12,GRN,weight=600)
s.arrow(1160,195,1246,195,RED); s.text(1203,185,'24 V',12,RED,weight=600)
s.wire((125,150),(125,104),(1045,104),c=RED,w=3); s.arrow(1045,104,1045,126,RED)
s.text(400,96,'24 V para os trincos',12,RED,anchor='start')
open('blocos_v2.svg','w').write(s.svg())
