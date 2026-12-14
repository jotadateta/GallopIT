import re
def svg(f): return open(f).read()
esq, b1, b2 = svg('esquema.svg'), svg('blocos_v1.svg'), svg('blocos_v2.svg')
W = '<span class="w">a confirmar</span>'
N = 6
def foot(n, t): return f'<div class="foot"><span>GallopIT · Esquema elétrico do protótipo · Rev. A · 14/12/2026</span><span>{t}</span><span>Folha {n}/{N}</span></div>'
html = f'''<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><title>GallopIT – Esquema elétrico</title>
<style>
@page {{ size: A4 landscape; margin: 0 }}
* {{ box-sizing: border-box }}
body {{ margin:0; font-family: Inter, 'DejaVu Sans', sans-serif; color:#1d1d1f; font-size: 10.5pt; line-height:1.42 }}
.page {{ width:297mm; height:210mm; padding:13mm 15mm 16mm; position:relative; page-break-after: always; overflow:hidden }}
h1 {{ font-size: 25pt; margin: 0 0 2mm; letter-spacing:-.5px }}
h2 {{ font-size: 15pt; margin: 0 0 4mm; letter-spacing:-.2px }}
h3 {{ font-size: 11.5pt; margin: 4mm 0 1.5mm }}
.kicker {{ text-transform: uppercase; letter-spacing: 1.5px; font-size: 8.5pt; color:#8a5a2b; font-weight:700 }}
.sub {{ color:#555; font-size: 12pt; margin-bottom: 6mm }}
.foot {{ position:absolute; left:15mm; right:15mm; bottom:7mm; display:flex; justify-content:space-between; font-size:8pt; color:#888; border-top:1px solid #ddd; padding-top:2mm }}
.w {{ display:inline-block; background:#fff4d6; color:#8a5a00; border:1px solid #e9c46a; border-radius:3px; padding:0 4px; font-size:8pt; font-weight:600; white-space:nowrap }}
.add {{ display:inline-block; background:#e8f3ea; color:#2e6b36; border:1px solid #a9d1af; border-radius:3px; padding:0 4px; font-size:8pt; font-weight:600; white-space:nowrap }}
.ok {{ display:inline-block; background:#eef1f6; color:#3a4a66; border:1px solid #c5cedd; border-radius:3px; padding:0 4px; font-size:8pt; font-weight:600; white-space:nowrap }}
table {{ border-collapse: collapse; width:100%; font-size: 9.5pt }}
th {{ text-align:left; background:#f2f2f4; font-weight:600; padding: 1.4mm 2mm; border-bottom:1px solid #ccc }}
td {{ padding: 1.1mm 2mm; border-bottom:1px solid #eee; vertical-align: top }}
.cols {{ display:flex; gap: 9mm }} .cols > div {{ flex:1 }}
.legend {{ display:flex; gap:6mm; font-size:9pt; margin-top:3mm; flex-wrap:wrap }}
.legend i {{ display:inline-block; width:22px; height:4px; border-radius:2px; vertical-align:middle; margin-right:5px }}
.card {{ border:1px solid #e3e3e6; border-radius:8px; padding:3.5mm 4.5mm; background:#fcfcfd }}
.card.warn {{ border-color:#efd9a6; background:#fffbf1 }}
ol, ul {{ margin: 1mm 0; padding-left: 5mm }} li {{ margin: .9mm 0 }}
.tb {{ position:absolute; right:15mm; bottom:14mm; border:1.5px solid #1d1d1f; font-size:8pt; display:grid; grid-template-columns: auto auto; }}
.tb div {{ padding: 1mm 2.5mm; border:0.5px solid #999 }}
.tb b {{ font-size: 10pt }}
svg {{ display:block; width:100% }}
.num {{ display:inline-flex; width:18px; height:18px; border-radius:50%; background:#1d1d1f; color:#fff; font-size:8.5pt; align-items:center; justify-content:center; margin-right:6px; font-weight:700 }}
.step {{ display:flex; align-items:flex-start; margin: 1.6mm 0 }}
</style></head><body>

<!-- 1 -->
<section class="page">
<div class="kicker">GallopIT · Documentação técnica</div>
<h1>Esquema elétrico do protótipo</h1>
<div class="sub">Dispensador de feno com 4 prateleiras em cascata · versão v1 (protótipo atual) · Revisão A, 14 de dezembro de 2026</div>
<div class="cols" style="margin-bottom:6mm">
<div class="card"><b>O que faz a parte elétrica</b><br>Liga à tomada (230 V), transforma em 12 V e, quando chega a hora, o ESP32 manda um relé dar 4 segundos de corrente ao trinco de uma prateleira. O trinco solta, a prateleira cai e a dose de feno desce pela rampa.</div>
<div class="card"><b>Regras que o circuito tem de cumprir</b><br>Abre um nível de cada vez, de baixo (nível 1) para cima (nível 4). Cada trinco tem a sua própria saída no ESP32, sem interruptores em cascata entre prateleiras.</div>
<div class="card warn"><b>Como ler este documento</b><br>O esquema vem do firmware e das notas do projeto. O que está marcado {W} tem de ser verificado no protótipo; o que está marcado <span class="add">a acrescentar</span> é recomendado e ainda não existe (ou não sabemos se existe).</div>
</div>
<h2>Visão geral (diagrama de blocos)</h2>
{b1}
<div class="legend"><span><i style="background:#8a5a2b"></i>230 V~ rede</span><span><i style="background:#c0392b"></i>12 V⎓ potência</span><span><i style="background:#1f5fa8"></i>5 V⎓ eletrónica</span><span><i style="background:#2e8540"></i>sinais 3,3 V do ESP32</span><span><i style="background:#1d1d1f"></i>0 V (comum)</span></div>
{foot(1,'Visão geral')}
</section>

<!-- 2 -->
<section class="page" style="padding-top:10mm">
<h2>Esquema elétrico completo (v1)</h2>
<div style="margin-top:-1mm">{esq}</div>
<div class="tb"><div>Projeto</div><div><b>GallopIT</b> · armário 4 níveis</div><div>Desenho</div><div>Esquema elétrico v1</div><div>Revisão</div><div>A · 14/12/2026</div><div>Estado</div><div>Rascunho para verificar</div></div>
{foot(2,'Esquema')}
</section>

<!-- 3 -->
<section class="page">
<h2>Tabela de ligações</h2>
<div class="cols">
<div>
<table>
<tr><th>De</th><th>Para</th><th>O quê</th></tr>
<tr><td>Rede L</td><td>F1 → S1 → PS1 L</td><td>fase 230 V~</td></tr>
<tr><td>Rede N</td><td>PS1 N</td><td>neutro</td></tr>
<tr><td>Rede PE</td><td>PS1 ⏚ e estrutura de alumínio</td><td>terra de proteção</td></tr>
<tr><td>PS1 +V</td><td>F2 → barramento +12 V</td><td>12 V⎓</td></tr>
<tr><td>PS1 −V</td><td>barramento 0 V</td><td>0 V comum</td></tr>
<tr><td>+12 V / 0 V</td><td>U1 IN+ / IN−</td><td>entrada do conversor</td></tr>
<tr><td>U1 OUT+</td><td>ESP32 5V (VIN) e relés VCC</td><td>+5 V</td></tr>
<tr><td>U1 OUT−, ESP32 GND, relés GND</td><td>barramento 0 V</td><td>0 V comum</td></tr>
<tr><td>+12 V</td><td>COM1, COM2, COM3, COM4</td><td>12 V para os contactos</td></tr>
<tr><td>NO1…NO4</td><td>X1:1…X1:4 → trinco Y1…Y4 (+)</td><td>12 V comutado</td></tr>
<tr><td>Trincos Y1…Y4 (−)</td><td>X1:5 → 0 V</td><td>regresso comum</td></tr>
</table>
<p style="font-size:9pt;color:#555">Para o cabo entre a caixa e os trincos chegam 5 condutores: 4 positivos (um por nível) e 1 negativo comum.</p>
</div>
<div>
<table>
<tr><th>GPIO do ESP32</th><th>Entrada relé</th><th>Relé</th><th>Trinco</th><th>Prateleira</th></tr>
<tr><td><b>GPIO17</b></td><td>IN1</td><td>K1</td><td>Y1</td><td>Nível 1 (a mais baixa, 1.ª dose)</td></tr>
<tr><td><b>GPIO5</b></td><td>IN2</td><td>K2</td><td>Y2</td><td>Nível 2</td></tr>
<tr><td><b>GPIO18</b></td><td>IN3</td><td>K3</td><td>Y3</td><td>Nível 3</td></tr>
<tr><td><b>GPIO19</b></td><td>IN4</td><td>K4</td><td>Y4</td><td>Nível 4 (a mais alta)</td></tr>
<tr><td><b>GPIO2</b></td><td colspan="4">LED de estado da placa: pisca lento à procura de Wi-Fi ou em modo setup, aceso 4 s durante uma abertura</td></tr>
</table>
<p style="font-size:9pt;color:#555">Fonte: <code>firmware/src/config.h</code> (<code>RELAY_PINS = {{17, 5, 18, 19}}</code>, <code>RELAY_ACTIVE_LOW = true</code>, <code>SOLENOID_PULSE_MS = 4000</code>). Se algum pino mudar, muda também na app, no tester e em <code>docs/protocolo-mqtt.md</code>.</p>
</div>
</div>
{foot(3,'Ligações')}
</section>

<!-- material -->
<section class="page">
<h2>Lista de material</h2>
<table>
<tr><th style="width:9%">Ref.</th><th style="width:24%">Componente</th><th>Especificação sugerida</th><th style="width:13%">Estado</th></tr>
<tr><td>PS1</td><td>Fonte 230 V~ / 12 V⎓</td><td>Pelo menos 1,5× a corrente de um trinco + 0,5 A da eletrónica (ex.: 12 V 3 A). Se “abrir todas” se mantiver, tem de aguentar os 4 trincos juntos.</td><td>{W}</td></tr>
<tr><td>F1, S1</td><td>Fusível e interruptor de rede</td><td>Fusível lento 1–2 A em porta-fusível; interruptor geral (de preferência bipolar, corta L e N).</td><td>{W}</td></tr>
<tr><td>F2</td><td>Fusível 12 V</td><td>Fusível lamelar ou de vidro com o valor da fonte (ex.: 3–5 A).</td><td><span class="add">a acrescentar</span></td></tr>
<tr><td>U1</td><td>Conversor 12 V → 5 V</td><td>Buck ≥ 1 A (ex.: LM2596 ou MP1584). Hoje o ESP32 pode estar a ser alimentado por USB.</td><td>{W}</td></tr>
<tr><td>U2</td><td>ESP32 DevKit</td><td>ESP32-WROOM-32, alimentado pelo pino 5V/VIN.</td><td><span class="ok">no protótipo</span></td></tr>
<tr><td>K1–K4</td><td>Módulo de 4 relés</td><td>5 V, entradas com optoacoplador, ativo a LOW, contactos 10 A.</td><td><span class="ok">no protótipo</span></td></tr>
<tr><td>Y1–Y4</td><td>Trincos elétricos 12 V</td><td>Fechadura de solenoide 12 V⎓. Medir a corrente de cada um (típico 0,5–1,5 A).</td><td>{W}</td></tr>
<tr><td>D1–D4</td><td>Díodo de roda-livre</td><td>1N4007, em paralelo com cada trinco, risca (cátodo) do lado do +.</td><td><span class="add">a acrescentar</span></td></tr>
<tr><td>X1</td><td>Régua de bornes / ficha</td><td>5 vias (ou ficha de aviação GX16-5) para desligar o armário da caixa. Cabo 5 × 0,75 mm², bucins PG.</td><td>{W}</td></tr>
</table>
<div class="card warn" style="margin-top:6mm"><b>O que medir ou confirmar no protótipo</b> (para passar este documento a Revisão B)
<div class="cols" style="gap:6mm;margin-top:1.5mm"><ul style="list-style:'☐  '">
<li>Modelo e potência da fonte (etiqueta)</li>
<li>Corrente de cada trinco a 12 V (multímetro em série)</li>
<li>Como o ESP32 é alimentado hoje: USB ou conversor</li>
<li>Se existem fusíveis na entrada 230 V e na saída 12 V</li>
</ul><ul style="list-style:'☐  '">
<li>Se os trincos já têm díodo</li>
<li>Se o relé 2 (GPIO5) dá estalo ao ligar a corrente</li>
<li>Cores reais dos fios e numeração dos bornes</li>
<li>Fotografia do interior da caixa para anexar</li>
</ul></div></div>
{foot(4,'Material')}
</section>

<!-- 4 -->
<section class="page">
<h2>Como funciona, passo a passo</h2>
<div class="cols">
<div>
<div class="step"><span class="num">1</span><div><b>Energia.</b> A rede de 230 V entra na caixa estanque, passa pelo fusível F1 e pelo interruptor S1 e chega à fonte PS1, que dá 12 V.</div></div>
<div class="step"><span class="num">2</span><div><b>Dois níveis de tensão.</b> Os 12 V vão para os contactos dos relés (para os trincos) e para o conversor U1, que faz 5 V para o ESP32 e para as bobinas dos relés. Todos os 0 V estão ligados entre si.</div></div>
<div class="step"><span class="num">3</span><div><b>A ordem.</b> O ESP32 recebe a ordem pela app (Wi-Fi/MQTT), pela sequência temporizada ou pela agenda. Põe o pino do nível a LOW durante 4 s.</div></div>
<div class="step"><span class="num">4</span><div><b>O relé.</b> Como o módulo é ativo a LOW, o relé liga: fecha COM com NO e os 12 V chegam ao trinco.</div></div>
<div class="step"><span class="num">5</span><div><b>O trinco.</b> O solenoide puxa a lingueta, a prateleira roda na dobradiça e o feno cai pela rampa.</div></div>
<div class="step"><span class="num">6</span><div><b>Fim do pulso.</b> Passados 4 s o pino volta a HIGH, o relé desliga e o trinco fica sem corrente. O díodo absorve o pico de tensão do solenoide. O ESP32 guarda na memória (NVS) que o nível está ABERTO.</div></div>
<div class="step"><span class="num">7</span><div><b>Rearmar.</b> A prateleira é fechada à mão e o trinco engata sozinho. Na app marca-se o nível como ARMADO.</div></div>
<h3>Tempos</h3>
<table><tr><th>Parâmetro</th><th>Valor</th></tr>
<tr><td>Pulso de abertura por trinco</td><td>4 s</td></tr>
<tr><td>Ordem de abertura</td><td>Nível 1 → 2 → 3 → 4</td></tr>
<tr><td>Aviso prévio (LED a piscar)</td><td>5 s previstos, ainda não ativo (falta a luz)</td></tr>
</table>
</div>
<div>
<div class="card warn">
<b>Pontos de atenção</b>
<ul>
<li><b>“Abrir todas” liga os 4 trincos ao mesmo tempo.</b> O firmware atual faz isto (<code>cmd/open</code> com <code>"all"</code>). O pico de corrente é 4 vezes maior. Já ficou decidido bloquear isto e abrir em sequência.</li>
<li><b>GPIO5 é um pino de arranque do ESP32.</b> Pode dar impulsos quando a placa liga. Vale a pena testar se o relé 2 dá um estalo ao ligar a corrente; se der, a prateleira 2 pode cair. Solução: mudar para GPIO16, 23 ou 25.</li>
<li><b>Díodos nos trincos.</b> Um solenoide sem díodo dá picos de tensão que estragam contactos e podem reiniciar o ESP32.</li>
<li><b>230 V dentro da caixa.</b> Manter a parte de 230 V separada e tapada, a estrutura de alumínio ligada à terra e bucins nas entradas de cabos. A caixa tem de ficar fora do caminho do feno (pendência MEC-02).</li>
<li><b>Arranque seguro.</b> Com relés ativos a LOW, enquanto o ESP32 arranca os pinos ficam em HIGH e os trincos ficam fechados. Bom comportamento, a manter.</li>
<li><b>Relés a 5 V comandados a 3,3 V.</b> Normalmente funciona com módulos com optoacoplador. Se algum relé falhar, alimentar o módulo pelo JD-VCC ou usar um módulo de 3,3 V.</li>
</ul>
</div>
</div>
</div>
{foot(5,'Funcionamento')}
</section>

<!-- 5 -->
<section class="page">
<h2>Próxima versão (proposta, por validar)</h2>
{b2}
<div class="cols" style="margin-top:4mm">
<div class="card"><b>O que muda e porquê</b>
<ul>
<li><b>24 V de uma fonte central</b> da cavalariça, com bateria pequena de reserva: o armário fica no corredor e deixa de ter 230 V lá dentro.</li>
<li><b>Relógio RTC com pilha</b> (DS3231, I²C nos GPIO21/22): a agenda corre sem internet. O fuso horário vem da app.</li>
<li><b>Luz RGB</b> visível ao longe: tem feno, está a meio, vai dispensar (é também o aviso prévio).</li>
<li><b>MOSFET em vez de relés</b> (opcional): sem estalidos nem desgaste. Continua uma saída própria por trinco.</li>
<li><b>Um trinco de cada vez</b>, imposto pelo firmware, para a fonte não ter picos.</li>
</ul></div>
<div class="card"><b>Para o vídeo: a parte elétrica em 60 segundos</b>
<ol>
<li>Abrir a caixa e mostrar o caminho da energia pelas cores: castanho (230 V), vermelho (12 V), azul (5 V).</li>
<li>Mostrar o ESP32 como o “cérebro” e os 4 fios verdes, um por prateleira.</li>
<li>Carregar em “abrir nível 1” na app: ouve-se o relé, acende o LED do relé, o trinco solta, cai o feno.</li>
<li>Multímetro no trinco: 12 V durante 4 s e depois 0 V.</li>
<li>Fechar com a v2: 24 V, relógio próprio e luz RGB.</li>
</ol></div>
</div>
{foot(6,'Próxima versão e vídeo')}
</section>
</body></html>'''
open('esquema-eletrico.html','w').write(html)
