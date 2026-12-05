from pathlib import Path
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
p=Path(__file__).parent
doc=Document();sec=doc.sections[0];sec.page_width=Inches(8.5);sec.page_height=Inches(11)
for k in ('top_margin','bottom_margin','left_margin','right_margin'):setattr(sec,k,Inches(1))
for name in ('Normal','Title','Heading 1'):
 s=doc.styles[name];s.font.name='Times New Roman';s.font.color.rgb=RGBColor(0,0,0)
 s.font.size=Pt(12 if name=='Normal' else 18)
 s.paragraph_format.space_after=Pt(6);s.paragraph_format.line_spacing=1.1
 for e in s.element.xpath('.//w:rFonts'):
  for a in ['asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme']:
   e.attrib.pop(qn('w:'+a),None)
for border in doc.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):border.set(qn('w:val'),'nil')
doc.add_paragraph('PİKAS öğrenci doğrulama föyü','Title')
doc.add_paragraph('R01, 5 Aralık 2026. Her satırı yalnız kontrolü yaptıktan sonra işaretleyin. Kanıt dosyasının adını, tarihi ve gerçekten katkı veren öğrenciyi yazın. Bu föy TÜBİTAK ana raporunun yerine geçmez.')
doc.add_paragraph('Öğrenci / ekip: __________________    Oturum: __________________')
items=['3,3 V besleme, ortak GND ve kısa devre kontrolü yapıldı.','Dış ve iç mikrofon ayrı uyarılarak kanal sırası doğrulandı.','2048 örnek/kanal ve 16 kHz fiziksel kartta doğrulandı.','Kanal eşleştirme ve mikrofon yer değiştirme denemesi kaydedildi.','Sessiz arka plan ve sabit kaynak koşulu ayrı kaydedildi.','Kırpılan, sabit/sıfır ve eksik pencere kayıtları belirlendi.','Kontrol ve malzeme koşulunda kaynak, konum ve mesafe sabit tutuldu.','Simülasyon kayıtları fiziksel ölçümlerden ayrı tutuldu.','Firebase yalnız kayıtlı cihaz yazma ve yetkili okuma ile sınandı.','Wi-Fi kesilince buluta kayıt olmadığı doğrulandı.','Ham kayıt yolu ve grafik üretim adımları kaydedildi.','Sonucun neyi göstermediği ve gerçek öğrenci katkıları açıklandı.']
t=doc.add_table(rows=1,cols=3);t.style='Table Grid';t.autofit=False
widths=[.6,3.4,2.5]
for col,w in zip(t.columns,widths):col.width=Inches(w)
for cell,w in zip(t.rows[0].cells,widths):cell.width=Inches(w)
for c,txt in zip(t.rows[0].cells,['Durum','Kontrol','Kanıt / öğrenci / tarih']):
 c.text=txt
 for r in c.paragraphs[0].runs:r.bold=True;r.font.size=Pt(10)
 sh=OxmlElement('w:shd');sh.set(qn('w:fill'),'E7E7E7');c._tc.get_or_add_tcPr().append(sh)
trpr=t.rows[0]._tr.get_or_add_trPr();repeat=OxmlElement('w:tblHeader');trpr.append(repeat)
for item in items:
 row=t.add_row();row.height=Inches(.35)
 for cell,w in zip(row.cells,widths):cell.width=Inches(w)
 row.cells[0].text='[  ]';row.cells[1].text=item;row.cells[2].text=''
 for cell in row.cells:
  for para in cell.paragraphs:
   para.paragraph_format.space_after=Pt(4);para.paragraph_format.space_before=Pt(4);para.paragraph_format.line_spacing=1
   for run in para.runs:run.font.size=Pt(10)
 nr=OxmlElement('w:cantSplit');row._tr.get_or_add_trPr().append(nr)
p1=doc.add_paragraph('Sınır: Kalibrasyon tamamlanmadı; dB SPL veya işitme koruma başarısı çıkarılamaz. ESP32 ilk aşamada dış taşıyıcıdadır; mikrofon ve kartın CAD yuvalarına gerçek uyumu ayrıca ölçülmelidir.')
for r in p1.runs:r.font.size=Pt(10)
doc.core_properties.author='PIKAS';doc.save(p/'PIKAS_R01_Ogrenci_Kontrol_Foyu.docx')
