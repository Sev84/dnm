from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor,Color,black,white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pathlib import Path
p=Path(__file__).parent
pdfmetrics.registerFont(TTFont('D','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DB','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
c=canvas.Canvas(str(p/'PIKAS_R01_Sembolik_Devre.pdf'),pagesize=(842,595))
c.setTitle('PIKAS R01 - Sembolik bağlantı şeması')
def text(x,y,s,size=9,bold=False,color=black):
 c.setFillColor(color);c.setFont('DB' if bold else 'D',size);c.drawString(x,y,s)
def box(x,y,w,h,title,subtitle):
 c.setFillColor(HexColor('#f2f3f5'));c.setStrokeColor(HexColor('#3d4148'));c.roundRect(x,y,w,h,8,fill=1)
 text(x+12,y+h-22,title,11,True);text(x+12,y+h-40,subtitle,8)
def line(points,color,width=1.4):
 c.setStrokeColor(HexColor(color));c.setLineWidth(width);path=c.beginPath();path.moveTo(*points[0]);
 for q in points[1:]:path.lineTo(*q)
 c.drawPath(path)
text(32,557,'PİKAS | ESP32 + çift I2S mikrofon',21,True)
text(32,536,'SEMBOLİK BAĞLANTI ŞEMASI • R01 • 05.12.2026',10,True,HexColor('#b4222c'))
text(32,518,'Fiziksel prototip bağlantı planıdır; kurulmuş devre fotoğrafı veya doğrulanmış akustik test değildir.',9)
box(35,365,195,135,'DIŞ MİKROFON','INMP441 / sol kanal')
box(35,195,195,135,'İÇ MİKROFON','INMP441 / sağ kanal')
box(360,245,150,255,'ESP32 DevKit','Klasik ESP32 / USB besleme')
box(645,380,165,120,'OLED 128×64','SSD1306 / adres 0x3C')
for x,y,s in [(47,381,'VDD = 3V3 • GND = GND'),(47,211,'VDD = 3V3 • GND = GND'),(47,369,'L/R = GND'),(47,199,'L/R = 3V3'),(372,259,'Ortak toprak = GND'),(657,392,'VCC = 3V3 • GND')]:text(x,y,s,8)
colors=['#146d48','#245b9b','#bf670b']; ys=[442,422,402]; inner=[272,252,232]; buses=[280,300,320]
for idx,(sig,pin) in enumerate([('SCK','GPIO26'),('WS','GPIO25'),('SD','GPIO33')]):
 y=ys[idx];yi=inner[idx];bus=buses[idx];cl=colors[idx]
 text(190,y+3,sig,8,True);text(190,yi+3,sig,8,True);text(372,y+3,pin,9,True)
 line([(230,y),(360,y)],cl);line([(230,yi),(bus,yi),(bus,y)],cl)
 c.setFillColor(HexColor(cl));c.circle(bus,y,2.4,fill=1,stroke=0)
text(45,348,'ORTAK I2S: 16 kHz / stereo',8,True)
line([(320,242),(342,242),(342,222)],'#bf670b');c.setFillColor(HexColor('#bf670b'));c.circle(320,242,2.4,fill=1,stroke=0)
c.setStrokeColor(black);c.setFillColor(white);c.rect(337,202,10,20,fill=1);line([(342,202),(342,195)],'#383d44');text(353,209,'100 kΩ',8);text(329,184,'GND',7)
text(372,368,'2048 örnek/kanal',8);text(372,352,'128 ms pencere',8)
text(372,320,'Wi-Fi → Firebase',8,True);text(372,302,'Özet RMS; ses yok',8)
for y,pin,sig in [(442,'GPIO21','SDA'),(422,'GPIO22','SCL')]:
 text(462,y+3,pin,8,True);text(657,y+3,sig,8,True);line([(510,y),(645,y)],'#383d44')
text(540,452,'I2C',8,True)
text(462,339,'GPIO13',8,True);line([(510,335),(565,335)],'#b4222c');c.setStrokeColor(black);c.setFillColor(white);c.rect(565,329,35,12,fill=1)
text(566,349,'330 Ω',8);line([(600,335),(655,335)],'#b4222c');c.setFillColor(HexColor('#b4222c'));c.circle(661,335,6,fill=1,stroke=0);line([(667,335),(715,335),(715,310)],'#383d44')
text(648,353,'LED',8,True);text(694,296,'GND',8);text(540,276,'LED: son paket bulutça kabul edildi',8)
text(540,258,'Sürekli ses veya bağlantı garantisi değildir.',7.5)
c.setStrokeColor(HexColor('#c7cbd1'));c.setLineWidth(.7);c.line(32,180,810,180)
text(32,158,'BAĞLANTI NOTLARI',10,True)
notes=['• İki SD çıkışı ortak: L/R seçimleri birbirinin zıttı olmalı.',
'• SD hattına 100 kΩ GND pulldown ekleyin.',
'• Her mikrofon VDD–GND hattına yakın 100 nF decoupling.',
'• 3,3 V mikrofonlar; kısa kablo ve ortak GND kullanın.',
'• Dış/İç kanal sırası fiziksel kartta tek tek doğrulanmalıdır.']
for i,s in enumerate(notes):text(32,141-i*16,s,8)
text(454,158,'SİMÜLASYON VE CAD SINIRI',10,True)
notes=['Wokwi: dış pot SIG → GPIO34; iç pot SIG → GPIO35.',
'Pot uçları 3V3 / GND; değerler sentetiktir, dB değildir.',
'ESP32 ilk aşamada dış tezgâh taşıyıcısında kullanılır.',
'6 mm mikrofon yuvası ve 20×28 mm kart aralığı,',
'gerçek modül ölçüleriyle henüz doğrulanmış değildir.']
for i,s in enumerate(notes):text(454,141-i*16,s,8)
text(32,31,'Dayanak: TDK INMP441 veri sayfası; Espressif I2S belgeleri. Ayrıntı: BAGLANTI_VE_DENEME.md',7.5)
text(32,18,'Şemadaki aynı isimli 3V3 ve GND noktaları elektriksel olarak ortaktır. Kask/kulaklık koruma sertifikası oluşturmaz.',7.5)
c.save()
