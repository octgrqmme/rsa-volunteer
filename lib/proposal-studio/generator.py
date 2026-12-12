# -*- coding: utf-8 -*-
"""
สร้างเล่มโครงการ (.docx) ให้เหมือนต้นฉบับ "ค่ายสัญจร" ของสโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ.
วิธีการ: ประกอบ OOXML (document.xml + numbering.xml) ตรง ๆ แล้วแพ็ครวมกับ styles/fontTable/
settings/theme ที่คัดลอกมาจากไฟล์ต้นฉบับ ทำให้ฟอนต์ TH SarabunPSK, การกระจายแบบไทย
(thaiDistribute), ระยะขอบ, เส้นตาราง ฯลฯ ตรงกับเล่มจริงทุกจุด
"""
import io
import base64
import json
import os
import re
import struct
import zipfile
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
KIT = os.path.join(ASSETS, "format-kit", "word")

FONT = "TH SarabunPSK"
CHECK = "\U0001F5F8"  # 🗸 ตัวเดียวกับต้นฉบับ

# style ids ตามไฟล์ styles.xml ของต้นฉบับ
S_NOSPACE = "af0"       # No Spacing (line 240)
S_LIST = "a9"           # List Paragraph (line 276 + contextualSpacing)
S_WEB = "af"            # Normal (Web) — ใช้ในเซลล์ตารางกรรมการ/แผนงาน (มี autospacing)
T_GRID = "ae"           # Table Grid (เส้นตาราง single 4)
T_NORMAL1 = "TableNormal1"  # ตารางกรรมการ (ไม่มีเส้น, margin 0)

ROOT_ATTRS = (
    'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" '
    'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '
    'xmlns:o="urn:schemas-microsoft-com:office:office" '
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
    'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" '
    'xmlns:v="urn:schemas-microsoft-com:vml" '
    'xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" '
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" '
    'xmlns:w10="urn:schemas-microsoft-com:office:word" '
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
    'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" '
    'xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" '
    'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" '
    'mc:Ignorable="w14 w15 wp14"'
)

SECTPR = (
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
    '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" '
    'w:header="708" w:footer="708" w:gutter="0"/>'
    '<w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>'
)

def list_text(value):
    """Legacy drafts may already contain list labels; Word supplies the labels."""
    text = str(value or "").strip()
    prefix = r"^(?:[0-9๐-๙]+(?:\.[0-9๐-๙]+)*[.)](?![0-9๐-๙])\s*|[-•]\s+)"
    while re.match(prefix, text):
        text = re.sub(prefix, "", text, count=1).strip()
    return text

# ---------------------------------------------------------------- image dims

def png_size(data):
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", data[16:24])
        return w, h
    if data[:2] == b"\xff\xd8":  # jpeg
        i = 2
        while i < len(data) - 9:
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3):
                h, w = struct.unpack(">HH", data[i + 5:i + 9])
                return w, h
            i += 2 + struct.unpack(">H", data[i + 2:i + 4])[0]
    return None

# ---------------------------------------------------------------- run / para

def _fmt_text_runs(text):
    """แปลง \t → <w:tab/>, \n → <w:br/> ภายใน run เดียว"""
    parts = []
    for chunk in re.split(r"(\t|\n)", text):
        if chunk == "\t":
            parts.append("<w:tab/>")
        elif chunk == "\n":
            parts.append("<w:br/>")
        elif chunk:
            parts.append(f'<w:t xml:space="preserve">{escape(chunk)}</w:t>')
    return "".join(parts)


THAI_RE = re.compile("[฀-๿]")


def r(text="", sz=32, b=False, color=None, u=None):
    """สร้าง w:r ด้วยฟอนต์ TH SarabunPSK — run ที่มีอักษรไทยติดธง complex script
    (<w:cs/> + hint="cs") เพื่อให้ Word ตัดคำ/กระจายแบบไทยถูกต้องเหมือนต้นฉบับ"""
    is_thai = bool(THAI_RE.search(text))
    hint = ' w:hint="cs"' if is_thai else ""
    rpr = [f'<w:rFonts w:ascii="{FONT}" w:hAnsi="{FONT}" w:cs="{FONT}"{hint}/>']
    if b:
        rpr.append("<w:b/><w:bCs/>")
    if color:
        rpr.append(f'<w:color w:val="{color}"/>')
    rpr.append(f'<w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/>')
    if u:
        rpr.append(f'<w:u w:val="{u}"/>')
    if is_thai:
        rpr.append("<w:cs/>")
    return f'<w:r><w:rPr>{"".join(rpr)}</w:rPr>{_fmt_text_runs(text)}</w:r>'


def mark_rpr(sz=32, b=False):
    """rPr ของ paragraph mark — กำหนดความสูงบรรทัดของย่อหน้า (สำคัญกับย่อหน้าว่าง)"""
    parts = [f'<w:rFonts w:ascii="{FONT}" w:hAnsi="{FONT}" w:cs="{FONT}"/>']
    if b:
        parts.append("<w:b/><w:bCs/>")
    parts.append(f'<w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/>')
    return "<w:rPr>" + "".join(parts) + "</w:rPr>"


def img_run(rid, cx, cy, doc_id):
    a = "http://schemas.openxmlformats.org/drawingml/2006/main"
    pic = "http://schemas.openxmlformats.org/drawingml/2006/picture"
    return (
        '<w:r><w:rPr><w:noProof/></w:rPr><w:drawing>'
        f'<wp:inline distT="0" distB="0" distL="0" distR="0">'
        f'<wp:extent cx="{cx}" cy="{cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>'
        f'<wp:docPr id="{doc_id}" name="Picture {doc_id}"/>'
        f'<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="{a}" noChangeAspect="1"/></wp:cNvGraphicFramePr>'
        f'<a:graphic xmlns:a="{a}"><a:graphicData uri="{pic}">'
        f'<pic:pic xmlns:pic="{pic}">'
        f'<pic:nvPicPr><pic:cNvPr id="{doc_id}" name="Picture {doc_id}"/><pic:cNvPicPr/></pic:nvPicPr>'
        f'<pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'
        f'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
        f'</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
    )


def p(runs="", style=None, jc=None, ind=None, spacing=None, num=None,
      tabs=None, contextual=False, pagebreak=False, mark_sz=32, mark_b=False):
    """สร้าง w:p — ind/spacing เป็น dict, num เป็น (numId, ilvl), tabs เป็น [(val,pos)]"""
    ppr = []
    if style:
        ppr.append(f'<w:pStyle w:val="{style}"/>')
    if pagebreak:
        ppr.append("<w:pageBreakBefore/>")
    if num:
        ppr.append(f'<w:numPr><w:ilvl w:val="{num[1]}"/><w:numId w:val="{num[0]}"/></w:numPr>')
    if tabs:
        t = "".join(f'<w:tab w:val="{v}" w:pos="{pos}"/>' for v, pos in tabs)
        ppr.append(f"<w:tabs>{t}</w:tabs>")
    if spacing:
        attrs = " ".join(f'w:{k}="{v}"' for k, v in spacing.items())
        ppr.append(f"<w:spacing {attrs}/>")
    if ind:
        attrs = " ".join(f'w:{k}="{v}"' for k, v in ind.items())
        ppr.append(f"<w:ind {attrs}/>")
    if contextual:
        ppr.append("<w:contextualSpacing/>")
    if jc:
        ppr.append(f'<w:jc w:val="{jc}"/>')
    ppr.append(mark_rpr(mark_sz, mark_b))
    ppr_xml = f"<w:pPr>{''.join(ppr)}</w:pPr>"
    if isinstance(runs, (list, tuple)):
        runs = "".join(runs)
    return f"<w:p>{ppr_xml}{runs}</w:p>"


def empty(style=None, jc=None, ind=None, spacing=None, pagebreak=False, mark_sz=32):
    return p("", style=style, jc=jc, ind=ind, spacing=spacing,
             pagebreak=pagebreak, mark_sz=mark_sz)


def thai_prose_alignment(text):
    """Distribute only sustained Thai prose, not short labels or table cells."""
    content = str(text or "")
    return "thaiDistribute" if THAI_RE.search(content) and len(re.sub(r"\s+", "", content)) >= 100 else None

# ---------------------------------------------------------------- tables

def tc(paras, w=None, wtype="dxa", span=None, valign=None, shade=None):
    tcpr = []
    if w is not None:
        tcpr.append(f'<w:tcW w:w="{w}" w:type="{wtype}"/>')
    if span:
        tcpr.append(f'<w:gridSpan w:val="{span}"/>')
    if valign:
        tcpr.append(f'<w:vAlign w:val="{valign}"/>')
    if shade:
        tcpr.append(f'<w:shd w:fill="{shade}"/>')
    if isinstance(paras, (list, tuple)):
        paras = "".join(paras)
    return f'<w:tc><w:tcPr>{"".join(tcpr)}</w:tcPr>{paras}</w:tc>'


def tr(cells, header=False, height=None, jc_row=None, cant_split=False):
    trpr = []
    if cant_split:
        trpr.append("<w:cantSplit/>")
    if height:
        trpr.append(f'<w:trHeight w:val="{height}"/>')
    if header:
        trpr.append("<w:tblHeader/>")
    if jc_row:
        trpr.append(f'<w:jc w:val="{jc_row}"/>')
    pre = f"<w:trPr>{''.join(trpr)}</w:trPr>" if trpr else ""
    return f"<w:tr>{pre}{''.join(cells)}</w:tr>"


def tbl(grid, rows, style=None, w=None, wtype="dxa", ind=None, borders=False,
        layout="fixed", cellmar_zero=False):
    tblpr = []
    if style:
        tblpr.append(f'<w:tblStyle w:val="{style}"/>')
    if w is not None:
        tblpr.append(f'<w:tblW w:w="{w}" w:type="{wtype}"/>')
    if ind is not None:
        tblpr.append(f'<w:tblInd w:w="{ind}" w:type="dxa"/>')
    if borders:
        b = '<w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>' \
            '<w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>' \
            '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>' \
            '<w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>' \
            '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>' \
            '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>'
        tblpr.append(f"<w:tblBorders>{b}</w:tblBorders>")
    if layout:
        tblpr.append(f'<w:tblLayout w:type="{layout}"/>')
    if cellmar_zero:
        tblpr.append('<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/>'
                     '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>')
    tblpr.append('<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" '
                 'w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>')
    gridx = "".join(f'<w:gridCol w:w="{g}"/>' for g in grid)
    return (f'<w:tbl><w:tblPr>{"".join(tblpr)}</w:tblPr>'
            f"<w:tblGrid>{gridx}</w:tblGrid>{''.join(rows)}</w:tbl>")

# ---------------------------------------------------------------- helpers

def fmt_amount(v):
    """จัดรูปแบบตัวเลขเงิน ใส่ comma; ข้อความอื่น (เช่น '-') ปล่อยผ่าน"""
    s = str(v if v is not None else "").strip()
    if not s:
        return ""
    try:
        n = float(s.replace(",", ""))
        if n == int(n):
            return f"{int(n):,}"
        return f"{n:,.2f}"
    except ValueError:
        return s


def to_num(v):
    try:
        return float(str(v).replace(",", "").strip())
    except (ValueError, TypeError):
        return None


def row_total(row):
    """รวมเงินของแถว: ใช้ total ที่กรอกไว้ก่อน ถ้าไม่มีค่อยคำนวณ qty×unitPrice"""
    t = to_num(row.get("total"))
    if t is not None:
        return t
    q, u = to_num(row.get("qty")), to_num(row.get("unitPrice"))
    if q is not None and u is not None:
        return q * u
    return None

# ---------------------------------------------------------------- fixed texts

with open(os.path.join(ASSETS, "fixed_texts.json"), encoding="utf-8") as _f:
    SUSTAINABLE_ITEMS = json.load(_f)["sustainableItems"]

with open(os.path.join(ASSETS, "sdg_th.json"), encoding="utf-8") as _f:
    SDG_TH_NAMES = {g["n"]: g["th"] for g in json.load(_f)["goals"]}

PROJECT_TYPES = [
    "บำเพ็ญประโยชน์รักษาสิ่งแวดล้อม", "วิชาการ", "ศิลปวัฒนธรรม",
    "กีฬาและส่งเสริมสุขภาพ", "นันทนาการ", "ส่งเสริมประประชาธิปไตย",
    "คุณธรรม จริยธรรมและความความเป็นไทย", "สร้างภูมิคุ้มกันภัยจากยาเสพติด", "อื่นๆ",
]
GRAD_ATTRS = ["คุณธรรม", "ปัญญา", "จิตอาสา", "ทำงานอย่างมืออาชีพ"]
GRAD_ATTR_ITEMS = [
    "ด้านคุณธรรม จริธรรม", "ด้านความรู้", "ด้านจรรยาบรรณ", "ทักษะทางปัญญา",
    "ทักษะความสัมพันธ์ระหว่างบุคคลและความรับผิดชอบ",
    "ทักษะการวิเคราะห์เชิง ตัวเลข การสื่อสาร และการใช้เทคโนโลยี ",
]
IDENTITY_ITEMS = ["ซื่อสัตย์", "ใฝ่ปัญญา", "มีวินัย", "จิตสาธารณะ"]
COMPETENCY_ITEMS = [
    "กิจกรรมเสริมสร้างการพัฒนาทักษะการใช้ชีวิตอย่างมีความสุข เป็นส่วนหนึ่งของมหาวิทยาลัย ชุมชน สังคมและมีความเป็นพลเมืองโลก",
    "กิจกรรมเสริมสร้างการพัฒนาทักษะแห่งศตวรรษที่ 21",
    "กิจกรรมเสริมสร้างทักษะการมีส่วนร่วมทางสังคม โดยมุ่งเน้นประโยชน์ของเพื่อนมนุษย์ เรียนรู้สังคม เรียนรู้ชุมชน สามารถทำงานร่วมกับชุมชนได้",
    "กิจกรรมเสริมสร้างทักษะภาวะผู้นำ การทำงานเป็นทีม การทำงานร่วมกับผู้อื่น",
    "กิจกรรมเสริมสร้างการพัฒนาทักษะภาษาต่างประเทศและสมรรถนะสากล มีความเข้าใจในสังคมและวัฒนธรรมต่างประเทศ",
    "กิจกรรมเสริมสร้างทักษะการเป็นผู้ประกอบการและทักษะที่จำเป็นในการเตรียมความพร้อมเพื่อการทำงาน",
    "กิจกรรมเสริมสร้างการพัฒนาทักษะดิจิทัลและเทคโนโลยี",
    "กิจกรรมเสริมสร้างการพัฒนาทักษะวิชาชีพ",
    "กิจกรรมเสริมสร้างความซื่อสัตย์ มีวินัย คุณธรรม จริยธรรม",
]
INTEREST_ITEMS = [
    "กิจกรรมเสริมสร้างความรู้ทางวิชาการ", "กิจกรรมเสริมสร้างความเป็นประชาธิปไตย",
    "กิจกรรมเสริมสร้างความภูมิใจในมหาวิทยาลัย", "กิจกรรมส่งเสริมศิลปวัฒนธรรมและศาสนา",
    "กิจกรรมเสริมสร้างพัฒนาสุขภาพกายและใจ", "กิจกรรมเสริมสร้างความสุขและนันทนาการ",
    "กิจกรรมส่งเสริมความเป็นสังคมพหุวัฒนธรรม",
]
PSU5H_ITEMS = [
    "Critical thinking & Complex problem solving (Head, Hand) การคิดวิเคราะห์และการแก้ไขปัญหาที่ซับซ้อน (ความคิด การกระทำ)",
    "C2 - Communications, Information, and Media Literacy (ทักษะด้านการสื่อสาร สารสนเทศ และรู้เท่าทันสื่อ) ",
    "Innovative thinking and Entrepreneurial mindset (Head, Hand) ความคิดเชิงนวัตกรรมและการมีแนวคิดของผู้ประกอบการ (ความคิด การกระทำ)",
    "Technology Literacy & Communication skills (Head, Hand, Habit) การรู้เทคโนโลยีและการมีทักษะการสื่อสาร (ความคิด การกระทำ ลักษณะนิสัย)",
    "Emotional intelligence & Professional behavior (Head, Heart, Habit) ความฉลาดทางอารมณ์ และพฤติกรรมแบบมืออาชีพ (ความคิด จิตใจ ลักษณะนิสัย)",
    "Social Engagement (Hand, Heart, Health, Habit) การมีส่วนร่วมทางสังคม (การกระทำ จิตใจ สุขภาพ ลักษณะนิสัย)",
]
PSU5H_NUMBERS = ["1. ", None, "2. ", "3. ", "4. ", "5. "]  # C2 ไม่มีเลขนำหน้า (ตามต้นฉบับ)


def chk(flag):
    return f"( {CHECK} )" if flag else "(   )"

# ================================================================ builder


class DocBuilder:
    KIT_DIR = KIT            # โฟลเดอร์ format-kit (เล่มสรุปใช้ของตัวเอง)
    WITH_HEADER = False      # เล่มสรุปมี header (โลโก้+ชื่อรายงาน) ทุกหน้า
    T_GRID = T_GRID          # style id ของ Table Grid ใน kit นั้น ๆ

    def __init__(self, data):
        self.d = data
        self.body = []
        self.media = {}          # filename -> bytes
        self.rels = []           # (rid, type, target)
        self.numids = []         # allocated list instances
        self._docpr = 100

    # ---- infra ----
    def add(self, xml):
        self.body.append(xml)

    def new_list(self):
        nid = len(self.numids) + 1
        self.numids.append(nid)
        return nid

    def add_image(self, path, name):
        with open(path, "rb") as f:
            data = f.read()
        ext = "png" if data[:8] == b"\x89PNG\r\n\x1a\n" else "jpeg"
        fname = f"{name}.{ext}"
        self.media[fname] = data
        rid = f"rId{100 + len(self.rels)}"
        self.rels.append((rid, "image", f"media/{fname}"))
        return rid, png_size(data)

    def add_signature_png(self, data_uri, name):
        if not re.fullmatch(r"data:image/png;base64,[A-Za-z0-9+/=]{80,120000}", data_uri or ""):
            raise ValueError("INVALID_PROPOSAL: signature image")
        data = base64.b64decode(data_uri.split(",", 1)[1], validate=True)
        if data[:8] != b"\x89PNG\r\n\x1a\n" or len(data) > 90000:
            raise ValueError("INVALID_PROPOSAL: signature PNG")
        width, height = png_size(data)
        if not (50 <= width <= 2000 and 20 <= height <= 1000):
            raise ValueError("INVALID_PROPOSAL: signature dimensions")
        fname = f"signature-{name}.png"
        self.media[fname] = data
        rid = f"rId{100 + len(self.rels)}"
        self.rels.append((rid, "image", f"media/{fname}"))
        scale = min(1_800_000 / width, 460_000 / height)
        return rid, round(width * scale), round(height * scale)

    def president_signature_run(self, data_uri, name):
        """Place the verified autograph across the middle of the club seal."""
        stamp_path = os.path.join(ASSETS, "club-president-stamp.png")
        if not os.path.exists(stamp_path):
            rid, cx, cy = self.add_signature_png(data_uri, name)
            self._docpr += 1
            return img_run(rid, cx, cy, self._docpr)
        stamp_rid, stamp_size = self.add_image(stamp_path, f"club-president-stamp-{name}")
        stamp_cy = 1_200_000
        stamp_cx = round(stamp_cy * stamp_size[0] / stamp_size[1])
        self._docpr += 1
        stamp = img_run(stamp_rid, stamp_cx, stamp_cy, self._docpr)
        signature_rid, signature_cx, signature_cy = self.add_signature_png(data_uri, name)
        signature_scale = min(1_300_000 / signature_cx, 360_000 / signature_cy)
        signature_cx = round(signature_cx * signature_scale)
        signature_cy = round(signature_cy * signature_scale)
        self._docpr += 1
        signature = img_run(signature_rid, signature_cx, signature_cy, self._docpr)
        inline = '<wp:inline distT="0" distB="0" distL="0" distR="0">'
        anchor = ('<wp:anchor distT="0" distB="0" distL="0" distR="0" '
                  'simplePos="0" relativeHeight="251658240" behindDoc="0" locked="0" '
                  'layoutInCell="1" allowOverlap="1">'
                  '<wp:simplePos x="0" y="0"/>'
                  '<wp:positionH relativeFrom="character"><wp:posOffset>'
                  f'{-round((stamp_cx + signature_cx) / 2)}</wp:posOffset></wp:positionH>'
                  '<wp:positionV relativeFrom="paragraph"><wp:posOffset>'
                  f'{round((stamp_cy - signature_cy) / 2)}</wp:posOffset></wp:positionV>')
        signature = signature.replace(inline, anchor, 1)
        signature = signature.replace('<wp:effectExtent l="0" t="0" r="0" b="0"/>',
                                      '<wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>', 1)
        signature = signature.replace('</wp:inline>', '</wp:anchor>', 1)
        return stamp + signature

    def sec_verified_signatures(self, title="หน้าลงนามและอนุมัติโครงการ"):
        slots = self.d.get("_rsaSignedSlots")
        if not isinstance(slots, list) or not slots:
            return False
        if len(slots) > 30:
            raise ValueError("INVALID_PROPOSAL: too many signing slots")
        responsible = sorted((x for x in slots if x.get("kind") == "responsible"), key=lambda x: x.get("position", 0))
        rows = [responsible[i:i + 2] for i in range(0, len(responsible), 2)]
        president = next((x for x in slots if x.get("kind") == "president"), None)
        if president:
            rows.append([None, president])
        advisors = sorted((x for x in slots if x.get("kind") == "advisor"), key=lambda x: x.get("position", 0))
        # A book may name both advisors even when only one approval slot has been assigned.
        # Keep the missing advisor visible as unsigned; never fabricate an approval.
        named_advisors = self.d.get("advisorSigners") or self.d.get("advisors") or []
        existing_names = {str(slot.get("displayName") or "").strip() for slot in advisors}
        for person in named_advisors:
            name = str(person.get("name") or "").strip() if isinstance(person, dict) else ""
            if name and name not in existing_names:
                advisors.append({"kind": "advisor", "position": len(advisors), "displayName": name,
                                 "positionTitle": person.get("line1") or "อาจารย์ที่ปรึกษาโครงการ"})
                existing_names.add(name)
        rows.extend(advisors[i:i + 2] for i in range(0, len(advisors), 2))
        if not rows:
            return False
        self.add(empty(pagebreak=True, mark_sz=2, spacing={"before": "0", "after": "0", "line": "20"}))
        table_rows = []
        for row_number, pair in enumerate(rows):
            left = pair[0] if pair else None
            right = pair[1] if len(pair) > 1 else None
            cells = []
            for side, slot in enumerate((left, right)):
                image = r(" ", sz=32)
                if slot and slot.get("signaturePng"):
                    if slot.get("kind") == "president":
                        image = self.president_signature_run(slot["signaturePng"], f"{row_number}-{side}")
                    else:
                        rid, cx, cy = self.add_signature_png(slot["signaturePng"], f"{row_number}-{side}")
                        self._docpr += 1
                        image = img_run(rid, cx, cy, self._docpr)
                compact = {"before": "0", "after": "0", "line": "240"}
                paras = [p(image if slot else "", jc="center", spacing=compact, mark_sz=32)]
                paras.append(p(r("___________________" if slot else "", sz=20, color="B8BEC8"), jc="center", spacing=compact, mark_sz=20))
                for key in ("approvedAt", "displayName", "positionTitle"):
                    value = str(slot.get(key) or "") if slot else ""
                    if slot and key == "displayName":
                        value = f"({value})" if value else "(รอระบุชื่อ)"
                    if slot and key == "approvedAt":
                        value = f"ลงนามผ่านระบบ: {value}" if value else "ยังไม่อนุมัติ"
                    size = 24 if key == "approvedAt" else 32
                    paras.append(p(r(value, sz=size, color="747B86" if key == "approvedAt" else None), jc="center", spacing=compact, mark_sz=size))
                if slot and slot.get("signaturePng") and slot.get("signedVersion") and slot.get("currentVersion") and slot["signedVersion"] < slot["currentVersion"]:
                    notice = f"ลงนามเล่มรุ่น {slot['signedVersion']} · แก้ไขภายหลังเป็นรุ่น {slot['currentVersion']}"
                    paras.append(p(r(notice, sz=22, color="815D24"), jc="center", spacing=compact, mark_sz=22))
                paras.append(empty(mark_sz=8, spacing={"before": "0", "after": "0", "line": "100"}))
                cells.append(tc(paras, w=4513, valign="top"))
            table_rows.append(tr(cells, cant_split=True))
        self.add(tbl(["4513", "4513"], table_rows, w=9026, borders=False, cellmar_zero=True))
        return True

    def docpr(self):
        self._docpr += 1
        return self._docpr

    def heading(self, text, before_empty=True):
        if before_empty:
            self.add(empty())
        self.add(p(r(text, b=True)))

    # ---- sections ----
    def build(self):
        d = self.d
        self.sec_cover_title()
        self.sec_cover_table()
        self.add(empty())
        self.sec_responsible()
        self.sec_rationale()
        self.sec_sdgs()
        self.sec_objectives()
        self.sec_goal()
        self.sec_kpis()
        self.sec_participants()
        self.sec_dateplace()
        self.sec_committee()
        self.sec_activity_details()
        self.sec_schedule()
        self.sec_plan()
        self.sec_sustainable()
        self.sec_budget()
        self.sec_lists()
        self.sec_signatures()
        return self

    def sec_cover_title(self):
        for line in self.d.get("titleLines", []):
            self.add(p(r(line, sz=28, b=True), jc="center",
                       spacing={"after": "0", "line": "240", "lineRule": "auto"},
                       mark_sz=28, mark_b=True))

    WEB_ZERO = {"before": "0", "beforeAutospacing": "0",
                "after": "0", "afterAutospacing": "0"}

    def _cover_cell_a(self, c):
        out = []
        def cp(text, b=False, web=False):
            out.append(p(r(text, sz=18, b=b),
                         style=(S_WEB if web else None),
                         spacing=(self.WEB_ZERO if web else None),
                         mark_sz=18, mark_b=b))
        nums = (c.get("projectTypeNumbers") or "").strip()
        cp(f"(1) ประเภทโครงการ …{nums or '……'}, …", b=True)
        for i, t in enumerate(PROJECT_TYPES):
            cp(f"   {i + 1}. {t}")
        gnums = (c.get("gradAttrNumbers") or "").strip()
        cp(f"(2) คุณลักษณะบัณฑิตที่พึงประสงค์ของคณะ {gnums}", b=True)
        checks = c.get("gradChecks") or [False] * 4
        for i, t in enumerate(GRAD_ATTRS):
            cp(f"{chk(checks[i])}  {t}", b=(i == 3))
        for i, t in enumerate(GRAD_ATTR_ITEMS):
            cp(f"   {i + 1}. {t}", b=(i == 0))
        cp("อัตลักษณ์นักศึกษา ม.อ.", b=True, web=True)
        ic = c.get("identityChecks") or [False] * 4
        pad1 = "  " * 8 + " "
        pad2 = "  " * 9 + " "
        cp(f"{chk(ic[0])}  ซื่อสัตย์{pad1}{chk(ic[1])}  ใฝ่ปัญญา", b=True, web=True)
        cp(f"{chk(ic[2])}  มีวินัย{pad2}{chk(ic[3])}  จิตสาธารณะ", web=True)
        return out

    def _cover_cell_b(self, c):
        out = []
        def cp(text, b=False):
            out.append(p(r(text, sz=18, b=b), style=S_WEB,
                         spacing=self.WEB_ZERO, mark_sz=18, mark_b=b))
        cp("(3) หมวดกิจกรรมนักศึกษารหัส 60 ขึ้นไป", b=True)
        cp(f"{chk(c.get('competencyChecked'))}   กิจกรรมเสริมสร้างสมรรถนะ")
        ct = (c.get("competencyTypes") or "").strip()
        ch = (c.get("competencyHours") or "").strip()
        cp(f"ประเภท ….{ct or '………'},… จำนวน …..{ch or '…'}….. ชม.")
        for i, t in enumerate(COMPETENCY_ITEMS):
            cp(f"{i + 1}. {t}")
        cp(f"{chk(c.get('interestChecked'))}   เลือกเข้าร่วมตามความสนใจ", b=True)
        it = (c.get("interestTypes") or "").strip()
        ih = (c.get("interestHours") or "").strip()
        cp(f"ประเภท ….{it + ',' if it else '……………………………….'} จำนวน …{ih or ''} ชม.")
        for i, t in enumerate(INTEREST_ITEMS):
            cp(f"{i + 1}. {t}")
        return out

    def _cover_cell_bottom(self, c):
        out = []
        def cp(runs_, mark_b=False):
            out.append(p(runs_, style=S_WEB, spacing=self.WEB_ZERO,
                         mark_sz=16, mark_b=mark_b))
        nums5h = (c.get("psu5hNumbers") or "").strip()
        cp(r("(4) PSU Student-Competency : Holistic Development withs 5Hs "
             f"(Head , Hand, Heart, Health, Habit) {nums5h}", sz=16, b=True), mark_b=True)
        for prefix, t in zip(PSU5H_NUMBERS, PSU5H_ITEMS):
            txt = (prefix or "") + t
            cp(r(txt, sz=16, color="333333"))
        sdg_nums = ", ".join(str(s["goal"]) for s in self.d.get("sdgs", []))
        cp(r(f"(5) SDG {sdg_nums}", sz=16, b=True), mark_b=True)
        if c.get("showBanner", True):
            banner = os.path.join(ASSETS, "sdg", "banner.png")
            if os.path.exists(banner):
                rid, _ = self.add_image(banner, "sdg-banner")
                cp(img_run(rid, 3657600, 1138224, self.docpr()))
        return out

    def sec_cover_table(self):
        c = self.d.get("cover", {})
        row0 = tr([
            tc(self._cover_cell_a(c), w=2423, wtype="pct"),
            tc(self._cover_cell_b(c), w=2577, wtype="pct"),
        ])
        row1 = tr([tc(self._cover_cell_bottom(c), w=5000, wtype="pct", span=2)])
        self.add(tbl(["4531", "4819"], [row0, row1], style=self.T_GRID,
                     w=5000, wtype="pct", borders=True, layout=None))

    def sec_responsible(self):
        self.add(p(r("ผู้รับผิดชอบโครงการ", b=True),
                   spacing={"before": "100", "line": "240", "lineRule": "auto"},
                   ind={"right": "1329"}))
        for line in self.d.get("responsibleLines", []):
            self.add(p([r("\t", b=True), r(line)],
                       spacing={"before": "100", "line": "240", "lineRule": "auto"},
                       ind={"right": "1329"}))
        self.add(p(r("อาจารย์ที่ปรึกษาโครงการ", b=True)))
        for a in self.d.get("advisors", []):
            parts = [a.get("name", ""), a.get("dept", ""), a.get("program", "")]
            line = "\t".join(x for x in parts if x)
            self.add(p([r("\t", b=True), r(line)]))

    def sec_rationale(self):
        self.add(p(r("หลักการและเหตุผล", b=True), style=S_NOSPACE, mark_b=True))
        for i, para_text in enumerate(self.d.get("rationale", [])):
            self.add(p(r(para_text), style=("af1" if i == 0 else None),
                       jc=thai_prose_alignment(para_text), ind={"firstLine": "720"}))
        self.add(empty(ind={"firstLine": "720"}))
        self.add(empty(style=S_NOSPACE))

    def sec_sdgs(self):
        sdgs = self.d.get("sdgs", [])
        if not sdgs:
            return
        self.add(p(r("เป้าหมายโครงการในกรอบ SDGs (Sustainable Development Goals)", b=True),
                   style=S_NOSPACE, mark_b=True))
        self.add(empty(ind={"firstLine": "720"}, mark_sz=10))
        # แถวไอคอน
        runs = []
        for s in sdgs:
            icon = os.path.join(ASSETS, "sdg", f"sdg-{int(s['goal']):02d}.png")
            if not os.path.exists(icon):
                continue
            rid, size = self.add_image(icon, f"sdg-{int(s['goal']):02d}")
            cy = 539750
            cx = int(cy * (size[0] / size[1])) if size else 539750
            if runs:
                runs.append(r(" "))
            runs.append(img_run(rid, cx, cy, self.docpr()))
        if runs:
            self.add(p(runs, jc="center"))
            self.add(empty(jc="center", mark_sz=10))
        for i, s in enumerate(sdgs):
            name = SDG_TH_NAMES.get(int(s["goal"]), "")
            label = f"เป้าหมายที่ {s['goal']} {name}".rstrip()
            last = (i == len(sdgs) - 1)
            self.add(p([r(label, b=True), r(" คือ ", ), r(s.get("desc", ""))],
                       style=(S_NOSPACE if last else None),
                       jc=thai_prose_alignment(label + " คือ " + str(s.get("desc", ""))), ind={"firstLine": "720"},
                       mark_b=(i == 0)))
        self.add(empty(style=S_NOSPACE, ind={"firstLine": "720"}))

    def _numbered(self, items, style=S_NOSPACE, jc=None):
        nid = self.new_list()
        for t in items:
            text = list_text(t)
            if not text:
                continue
            self.add(p(r(text), style=style, num=(nid, 0), jc=thai_prose_alignment(text) if jc == "auto" else jc,
                       contextual=(style == S_LIST)))

    def sec_objectives(self):
        self.add(p(r("วัตถุประสงค์", b=True), style=S_NOSPACE))
        self._numbered(self.d.get("objectives", []), jc="auto")
        self.add(empty(style=S_NOSPACE, ind={"left": "360"}))

    def sec_goal(self):
        self.add(p(r("เป้าหมายของโครงการ ", b=True), style=S_NOSPACE))
        lines = [line.strip() for line in str(self.d.get("goal", "")).splitlines() if line.strip()]
        if len(lines) > 1:
            self._numbered(lines, jc="auto")
        else:
            self.add(p(r(list_text(lines[0]) if lines else ""), style=S_NOSPACE,
                       jc=thai_prose_alignment(lines[0] if lines else ""), ind={"firstLine": "720"}))
        self.add(empty(style=S_NOSPACE, ind={"firstLine": "720"}))

    def sec_kpis(self):
        self.add(p(r("ตัวชี้วัดความสำเร็จของโครงการ", b=True), style=S_NOSPACE))
        self._numbered(self.d.get("kpis", []), jc="auto")
        self.add(empty(ind={"right": "5884"}, spacing={"before": "86"}))

    def sec_participants(self):
        self.add(p(r("ผู้เข้าร่วมโครงการ", b=True),
                   ind={"right": "5884"}, spacing={"before": "86"}))
        self._numbered(self.d.get("participants", []), jc="auto")
        self.add(empty(style=S_NOSPACE))

    def sec_dateplace(self):
        self.add(p(r("วัน เวลา และสถานที่", b=True), style=S_NOSPACE))
        self.add(p(r(self.d.get("datePlace", "")), style=S_NOSPACE, jc=thai_prose_alignment(self.d.get("datePlace", "")), ind={"firstLine": "720"}))
        self.add(empty(style=S_NOSPACE))

    def sec_committee(self):
        members = self.d.get("committee", [])
        if not members:
            return
        self.add(p(r("คณะผู้รับผิดชอบการดำเนินโครงการ", b=True), style=S_NOSPACE))
        rows = []
        for i, m in enumerate(members):
            rows.append(tr([
                tc([p(r(str(i + 1)))], w=239, wtype="pct"),
                tc([p(r(m.get("name", "")), style=S_WEB)], w=2380, wtype="pct"),
                tc([p(r(m.get("role", "")), style=S_WEB)], w=2380, wtype="pct"),
            ]))
        self.add(tbl(["448", "4453", "4453"], rows, style=T_NORMAL1,
                     w=4997, wtype="pct", ind=5, layout=None, cellmar_zero=True))
        self.add(empty())

    def sec_schedule(self):
        days = self.d.get("schedule", [])
        if not days:
            return
        self.add(p(r("กำหนดการ", b=True)))
        intro = self.d.get("scheduleIntro", "")
        if intro:
            self.add(p(r(intro, b=True), ind={"right": "1776"}, spacing={"before": "115"}))
        for di, day in enumerate(days):
            rows = [tr([tc([p(r(day.get("title", ""), b=True))], w=9350, span=2)])]
            for row in day.get("rows", []):
                acts = [p(r(line)) for line in (row.get("activity", "") or "").split("\n")]
                rows.append(tr([
                    tc([p(r(row.get("time", "")))], w=2130),
                    tc(acts or [empty()], w=7220),
                ]))
            self.add(tbl(["2130", "7220"], rows, w=9350, wtype="dxa", layout=None))
            self.add(empty())

    def sec_activity_details(self):
        activities = [item for item in self.d.get("activityDetails", [])
                      if isinstance(item, dict) and (str(item.get("description", "")).strip() or item.get("imageRows"))
                      and str(item.get("title", "")).strip()]
        if not activities:
            return
        self.add(p(r("รายละเอียดการจัดกิจกรรม", b=True)))
        intro = str(self.d.get("activityIntro", "")).strip()
        if intro:
            self.add(p(r(intro), ind={"firstLine": "720"}, jc=thai_prose_alignment(intro)))
        photo_paths = self.d.get("_rsaPhotoPaths") or {}
        for index, activity in enumerate(activities, 1):
            self.add(p(r(f"{index}.  {list_text(activity.get('title', ''))}", b=True),
                       ind={"left": "360"}, spacing={"before": "100"}))
            description = str(activity.get("description", "")).strip()
            if description:
                detail = "รายละเอียดกิจกรรม : " + description
                self.add(p(r(detail), ind={"firstLine": "720"}, jc=thai_prose_alignment(detail)))
            for row_index, row in enumerate(activity.get("imageRows") or []):
                if not isinstance(row, dict):
                    continue
                if row.get("kind") == "table":
                    cells = row.get("cells") or []
                    if cells and isinstance(cells[0], list) and 2 <= len(cells[0]) <= 8:
                        count = len(cells[0])
                        first = 3600 if count == 4 else 9350 // count
                        remaining = 9350 - first
                        widths = [first] + [remaining // (count - 1)] * (count - 1)
                        widths[-1] += 9350 - sum(widths)
                        table_rows = []
                        for cell_index, values in enumerate(cells):
                            if not isinstance(values, list) or len(values) != count:
                                continue
                            is_header = cell_index == 0
                            is_total = not is_header and str(values[0]).strip().startswith("รวม")
                            table_rows.append(tr([
                                tc([p(r(str(value), b=is_header or is_total), style=S_WEB,
                                      jc="left" if column == 0 else "right")],
                                   w=widths[column], valign="center",
                                   shade="EAF0F8" if is_header else "F6F8FC" if is_total else None)
                                for column, value in enumerate(values)
                            ], header=is_header))
                        self.add(tbl([str(width) for width in widths], table_rows,
                                     w=9350, borders=True, layout="fixed"))
                        self.add(empty())
                    for paragraph in str(row.get("afterText") or "").splitlines():
                        if paragraph.strip():
                            self.add(p(r(paragraph.strip()), ind={"firstLine": "720"},
                                       jc=thai_prose_alignment(paragraph)))
                    continue
                columns = 2 if str(row.get("columns")) == "2" else 1
                identifiers = (row.get("photos") or [])[:columns]
                if any(identifier in photo_paths for identifier in identifiers):
                    width = 9350 if columns == 1 else 4675
                    max_width = 4_600_000 if columns == 1 else 2_160_000
                    max_height = 2_900_000 if columns == 1 else 2_130_000
                    cells = []
                    for photo_index in range(columns):
                        identifier = identifiers[photo_index] if photo_index < len(identifiers) else ""
                        if identifier in photo_paths:
                            rid, size = self.add_image(photo_paths[identifier], f"activity-{index}-{row_index}-{photo_index}")
                            if size:
                                scale = min(max_width / size[0], max_height / size[1])
                                cx, cy = round(size[0] * scale), round(size[1] * scale)
                            else:
                                cx, cy = max_width, max_height
                            content = p(img_run(rid, cx, cy, self.docpr()), jc="center")
                        else:
                            content = empty()
                        cells.append(tc([content], w=width, valign="center"))
                    self.add(tbl([str(width)] * columns, [tr(cells, cant_split=True)], w=9350, layout="fixed"))
                    caption = str(row.get("caption", "")).strip()
                    if caption:
                        self.add(p(r(caption), jc="center", spacing={"after": "80"}))
                for paragraph in str(row.get("afterText") or "").splitlines():
                    if paragraph.strip():
                        self.add(p(r(paragraph.strip()), ind={"firstLine": "720"},
                                   jc=thai_prose_alignment(paragraph)))
            self.add(empty(style=S_NOSPACE))

    def sec_plan(self):
        plan = self.d.get("plan", [])
        if not plan:
            return
        self.add(p(r("แผนการดำเนินงาน", b=True), ind={"right": "1776"}, spacing={"before": "115"}))
        head = tr([
            tc([p(r("วัน/เดือน/ปี", b=True), style=S_WEB, jc="center")], w=2830, valign="center"),
            tc([p(r("กิจกรรม", b=True), style=S_WEB, jc="center")], w=3969, valign="center"),
            tc([p(r("ผู้รับผิดชอบ", b=True), style=S_WEB, jc="center")], w=2551, valign="center"),
        ], header=True, jc_row="center")
        rows = [head]
        for it in plan:
            rows.append(tr([
                tc([p(r(it.get("date", "")), style=S_WEB)], w=2830),
                tc([p(r(it.get("activity", "")), style=S_WEB)], w=3969),
                tc([p(r(it.get("owner", "")), style=S_WEB)], w=2551),
            ], jc_row="center"))
        self.add(tbl(["2830", "3969", "2551"], rows, style=self.T_GRID,
                     w=9350, wtype="dxa", layout=None))
        self.add(empty())

    def sec_sustainable(self, heading="แนวทางปฏิบัติเบื้องต้นสำหรับการจัดงานอย่างยั่งยืน "
                        "Sustainable Events Basic Guidelines"):
        checks = self.d.get("sustainable")
        if checks is None:
            return
        self.add(p(r(heading, b=True), mark_b=True))
        rows = [tr([
            tc([p(r("ลำดับ", b=True), jc="center")], w=900),
            tc([p(r("แนวทางปฏิบัติเบื้องต้นสำหรับการจัดงานอย่างยั่งยืน", b=True), jc="center")], w=7600),
            tc([p(r(CHECK, b=True), jc="center")], w=851),
        ], header=True, jc_row="center")]
        for i, item in enumerate(SUSTAINABLE_ITEMS):
            checked = bool(checks[i]) if i < len(checks) else False
            rows.append(tr([
                tc([p(r(f"{i + 1}."), jc="center")], w=900),
                tc([p(r(item))], w=7600),
                tc([p(r(CHECK if checked else ""), jc="center")], w=851),
            ], jc_row="center", cant_split=True))
        self.add(tbl(["900", "7600", "851"], rows, style=self.T_GRID,
                     w=9351, wtype="dxa", layout=None))
        self.add(empty())

    # ---- budget ----
    SINGLE = {"line": "240", "lineRule": "auto"}  # เซลล์ตารางงบประมาณใช้ระยะบรรทัดเดี่ยวตามต้นฉบับ

    @staticmethod
    def _legacy_budget_layout(cat, imported_at):
        """Restore quantified rows flattened by the older workspace import."""
        if not imported_at or cat.get("type") != "lump" or cat.get("formatPinned"):
            return cat
        original = cat.get("rows", [])
        if any(row.get("isHeader") for row in original):
            return cat
        rows = []
        restored = False
        for row in original:
            match = re.fullmatch(r"(.*) \(([\d,.]+)\s+([^()]*) × ([\d,.]+) บาท\)", str(row.get("item", "")))
            if match and not any(row.get(key) for key in ("qty", "unit", "unitPrice")):
                row = {**row, "item": match.group(1), "qty": match.group(2),
                       "unit": match.group(3), "unitPrice": match.group(4)}
                restored = True
            rows.append(row)
        return {**cat, "type": "items", "rows": rows} if restored else cat

    def _budget_items_table(self, cat):
        sp = self.SINGLE
        grid = ["988", "4110", "993", "992", "992", "1418"]
        heads = ["ลำดับ", "รายการ/ขนาด", "ปริมาณ", "หน่วย", "หน่วยละ", "รวมเป็นเงิน"]
        rows = [tr([tc([p(r(h, b=True), jc="center", spacing=sp, mark_b=True)],
                       w=int(g), valign="center")
                    for h, g in zip(heads, grid)], header=True, height=56, jc_row="center")]
        total = 0.0
        subgroup_name = ""
        subgroup_total = 0.0
        def append_subtotal():
            if subgroup_name:
                rows.append(tr([
                    tc([p(r("รวม " + subgroup_name, b=True), jc="right", spacing=sp, mark_b=True)], w=8075, span=5, valign="center"),
                    tc([p(r(fmt_amount(subgroup_total), b=True), jc="center", spacing=sp, mark_b=True)], w=1418, valign="center"),
                ], jc_row="center"))
        for i, it in enumerate(cat.get("rows", [])):
            if it.get("isHeader"):
                append_subtotal()
                subgroup_name = str(it.get("item", "")).strip()
                subgroup_total = 0.0
                rows.append(tr([tc([p(r(subgroup_name, b=True), spacing=sp, mark_b=True)], w=9493, span=6, valign="center")], jc_row="center"))
                continue
            rt = row_total(it)
            if rt is not None:
                total += rt
                subgroup_total += rt
            no = str(it.get("no") or (i + 1))
            cells = [
                tc([p(r(no), jc="center", spacing=sp)], w=988, valign="center"),
                tc([p(r(it.get("item", "")), spacing=sp)], w=4110, valign="center"),
                tc([p(r(str(it.get("qty", ""))), jc="center", spacing=sp)], w=993, valign="center"),
                tc([p(r(str(it.get("unit", ""))), jc="center", spacing=sp)], w=992, valign="center"),
                tc([p(r(fmt_amount(it.get("unitPrice"))), jc="center", spacing=sp)], w=992, valign="center"),
                tc([p(r(fmt_amount(rt)), jc="center", spacing=sp)], w=1418, valign="center"),
            ]
            rows.append(tr(cells, jc_row="center"))
        append_subtotal()
        rows.append(tr([
            tc([p(r(""), jc="center", spacing=sp)], w=988, valign="center"),
            tc([p(r("รวมเป็นเงิน", b=True), jc="center", spacing=sp, mark_b=True)], w=4110, valign="center"),
            tc([p(r(fmt_amount(total), b=True), jc="center", spacing=sp, mark_b=True)], w=4395, span=4, valign="center"),
        ], jc_row="center"))
        self.add(tbl(grid, rows, w=9493, wtype="dxa", borders=True, layout=None))
        return total

    def _budget_lump_table(self, cat):
        sp = self.SINGLE
        # Older drafts can contain the same subsection more than once because
        # imported budget lines arrived interleaved. Group them for export too.
        grouped = []
        positions = {}
        current = None
        for item in cat.get("rows", []):
            if item.get("isHeader"):
                name = " ".join(str(item.get("item", "")).split())
                if name:
                    if name not in positions:
                        positions[name] = len(grouped)
                        grouped.append({"header": item, "details": []})
                    current = positions[name]
                else:
                    current = None
                continue
            if current is None:
                grouped.append({"header": None, "details": [item]})
            else:
                grouped[current]["details"].append(item)
        ordered_rows = [row for group in grouped for row in ([group["header"]] if group["header"] else []) + group["details"]]
        grid = ["8080", "1417"]
        rows = [tr([
            tc([p(r("รายการ/รายละเอียด", b=True), jc="center", spacing=sp, mark_b=True)], w=8080, valign="center"),
            tc([p(r("รวมเป็นเงิน", b=True), jc="center", spacing=sp, mark_b=True)], w=1417, valign="center"),
        ], header=True, height=56, jc_row="center")]
        total = 0.0
        subgroup_name = ""
        subgroup_total = 0.0
        def append_subtotal():
            if not subgroup_name:
                return
            rows.append(tr([
                tc([p(r("รวม " + subgroup_name, b=True), jc="right", spacing=sp, mark_b=True)], w=8080, valign="center"),
                tc([p(r(fmt_amount(subgroup_total), b=True), jc="center", spacing=sp, mark_b=True)], w=1417, valign="center"),
            ], jc_row="center"))
        for it in ordered_rows:
            if it.get("isHeader"):
                append_subtotal()
                subgroup_name = str(it.get("item", "")).strip()
                subgroup_total = 0.0
                rows.append(tr([
                    tc([p(r(subgroup_name, b=True), spacing=sp, mark_b=True)], w=9497, span=2, valign="center"),
                ], jc_row="center"))
                continue
            rt = row_total(it)
            if rt is not None:
                total += rt
                subgroup_total += rt
            rows.append(tr([
                tc([p(r(it.get("item", "")), style=S_LIST, spacing=sp)], w=8080, valign="center"),
                tc([p(r(fmt_amount(rt)), jc="center", spacing=sp)], w=1417, valign="center"),
            ], jc_row="center"))
        append_subtotal()
        rows.append(tr([
            tc([p(r("รวมเป็นเงิน", b=True), jc="right", spacing=sp, mark_b=True)], w=8080, valign="center"),
            tc([p(r(fmt_amount(total), b=True), jc="center", spacing=sp, mark_b=True)], w=1417, valign="center"),
        ], jc_row="center"))
        self.add(tbl(grid, rows, w=9497, wtype="dxa", borders=True, layout=None))
        return total

    def sec_budget(self):
        b = self.d.get("budget", {})
        cats = b.get("categories", [])
        if not cats:
            return
        self.add(p(r("รายละเอียดการใช้งบประมาณ", b=True), mark_b=True))
        total = 0.0
        funding = {}
        funding_categories = {}
        funding_mode = b.get("fundingMode")
        for i, cat in enumerate(cats):
            cat = self._legacy_budget_layout(cat, (self.d.get("_rsa") or {}).get("budgetImportedAt"))
            self.add(p(r(f"{i + 1}. {list_text(cat.get('name', ''))}", b=True),
                       ind={"right": "1776"}, spacing={"before": "115"}, mark_b=True))
            if cat.get("type") == "items":
                category_total = self._budget_items_table(cat)
            else:
                category_total = self._budget_lump_table(cat)
            total += category_total
            if funding_mode == "split":
                allocations = cat.get("fundingAllocations") or []
                if not allocations:
                    raise ValueError(f"หมวด {cat.get('name', i + 1)} ยังไม่ได้แบ่งยอดตามแหล่งเงิน")
                allocated = 0.0
                for entry in allocations:
                    source = str(entry.get("source") or "").strip()
                    allocated_amount = to_num(entry.get("amount"))
                    if allocated_amount is None:
                        raise ValueError(f"หมวด {cat.get('name', i + 1)} ระบุยอดแหล่งเงินไม่ถูกต้อง")
                    if not source or not (0 <= allocated_amount < float("inf")):
                        raise ValueError(f"หมวด {cat.get('name', i + 1)} ระบุชื่อแหล่งเงินและจำนวนเงินให้ครบ")
                    allocated += allocated_amount
                    funding[source] = funding.get(source, 0) + allocated_amount
                    source_categories = funding_categories.setdefault(source, {})
                    source_categories[i] = (cat, source_categories.get(i, (cat, 0))[1] + allocated_amount)
                if round(allocated * 100) != round(category_total * 100):
                    raise ValueError(f"หมวด {cat.get('name', i + 1)} ยอดแยกแหล่งเงินไม่เท่ากับยอดหมวด")
            else:
                source = (cat.get("fundingSource") if funding_mode == "category" else b.get("sharedSource")) or "ยังไม่ระบุแหล่งเงิน"
                source = str(source).strip() or "ยังไม่ระบุแหล่งเงิน"
                funding[source] = funding.get(source, 0) + category_total
                funding_categories.setdefault(source, {})[i] = (cat, category_total)
            for _ in range(int(cat.get("gapAfter", 1) or 1)):
                self.add(empty(ind={"right": "1776"}, spacing={"before": "115"}))
        if b.get("averagingNote", True):
            self.add(p(r("***ขอถัวเฉลี่ยทุกรายการ***", b=True), jc="center"))
            self.add(empty())
        self.add(p(r("แหล่งที่มาของงบประมาณ", b=True)))
        if len(funding) == 1:
            source = next(iter(funding))
            source = re.sub(r"^เบิกจาก\s*", "", source)
            indices = ",".join(str(i + 1) for i in range(len(cats)))
            self.add(p(r(f"เบิกจาก{source} รายการที่ {indices} จำนวนเงิน {fmt_amount(total)} บาท"), ind={"firstLine": "720"}))
        else:
            for index, (source, amount) in enumerate(funding.items(), 1):
                name = re.sub(r"^เบิกจาก\s*", "", source)
                self.add(p(r(f"{index}. เบิกจาก{name}", b=True), spacing={"before": "180", "after": "80"}))
                funding_rows = []
                for i, (cat, category_total) in funding_categories[source].items():
                    funding_rows.append(tr([
                        tc([p(r(f"รายการที่ {i + 1}. {list_text(cat.get('name', ''))}"), spacing=self.SINGLE)], w=5700),
                        tc([p(r("รวมเป็นเงิน"), jc="right", spacing=self.SINGLE)], w=1400),
                        tc([p(r(f"{fmt_amount(category_total)} บาท"), jc="right", spacing=self.SINGLE)], w=1900)
                    ], cant_split=True))
                funding_rows.append(tr([
                    tc([p(r(""), spacing=self.SINGLE)], w=5700),
                    tc([p(r("เป็นเงินทั้งสิ้น", b=True), jc="right", spacing=self.SINGLE)], w=1400),
                    tc([p(r(f"{fmt_amount(amount)} บาท", b=True), jc="right", spacing=self.SINGLE)], w=1900)
                ], cant_split=True))
                self.add(tbl(["5700", "1400", "1900"], funding_rows, w=9000, borders=False, cellmar_zero=True))
            self.add(p(r(f"งบประมาณรวมทั้งโครงการ {fmt_amount(total)} บาท", b=True), spacing={"before": "180"}))
        for s in b.get("sources", []):
            if s.strip():
                s = s if s.startswith("\t") else "\t" + s
                self.add(p(r(s)))

    def sec_lists(self):
        blocks = [
            ("ปัญหาและอุปสรรคในปีที่ผ่านมา", self.d.get("problems", [])),
            ("แนวทางการแก้ไขปัญหาและข้อเสนอแนะ", self.d.get("solutions", [])),
            ("ผลที่คาดว่าจะได้รับ", self.d.get("expected", [])),
            ("วิธีการประเมินผล ", self.d.get("evaluation", [])),
        ]
        first = True
        for title, items in blocks:
            if not items:
                continue
            if first:
                self.add(p(r(title, b=True)))
                first = False
            else:
                self.add(empty())
                self.add(p(r(title, b=True)))
            self._numbered(items, style=S_LIST, jc="auto")

    def sec_signatures(self):
        if self.sec_verified_signatures():
            return
        signers = list(self.d.get("signers", []))
        advisors = list(self.d.get("advisorSigners", []))
        if not signers and not advisors:
            return
        def gap(n, **kw):
            for _ in range(n):
                self.add(empty(**kw))
        # ช่องว่างนำหน้าบล็อกลายเซ็น (ตามต้นฉบับ: ให้ไหลตามเนื้อหา ไม่บังคับขึ้นหน้าใหม่)
        self.add(empty(ind={"left": "360"}))
        gap(8)
        tabs = [("center", "2340"), ("center", "7020")]
        pairs = [signers[i:i + 2] for i in range(0, len(signers), 2)]
        for pi, pair in enumerate(pairs):
            if pi > 0:
                gap(4)
            a = pair[0]
            b = pair[1] if len(pair) > 1 else None
            def line(key, fmt=lambda x: x):
                ra = fmt(a.get(key, "") or "")
                rb = fmt(b.get(key, "") or "") if b else ""
                self.add(p(r("\t" + ra + ("\t" + rb if b else "")), tabs=tabs))
            line("name", lambda x: f"({x})" if x else "")
            line("line1")
            line("line2")
        for adv in advisors:
            gap(4, jc="center")
            self.add(p(r(f"( {adv.get('name', '')} )"), jc="center"))
            for key in ("line1", "line2"):
                if adv.get(key):
                    self.add(p(r(adv[key]), jc="center"))
        self.add(empty(ind={"left": "360"}))

    # ---- packaging ----
    def final_sectpr(self):
        if not self.WITH_HEADER:
            return SECTPR
        return SECTPR.replace(
            "<w:sectPr>",
            '<w:sectPr><w:headerReference w:type="default" r:id="rId90"/>')

    def document_xml(self):
        return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                f"<w:document {ROOT_ATTRS}><w:body>"
                + "".join(self.body) + self.final_sectpr() + "</w:body></w:document>")

    def numbering_xml(self):
        lvls = []
        for ilvl in range(3):
            left = 720 + ilvl * 360
            lvls.append(
                f'<w:lvl w:ilvl="{ilvl}"><w:start w:val="1"/>'
                f'<w:numFmt w:val="decimal"/><w:lvlText w:val="%{ilvl + 1}."/>'
                f'<w:lvlJc w:val="left"/>'
                f'<w:pPr><w:ind w:left="{left}" w:hanging="360"/></w:pPr></w:lvl>'
            )
        abstract = (f'<w:abstractNum w:abstractNumId="0">'
                    f'<w:multiLevelType w:val="hybridMultilevel"/>'
                    + "".join(lvls) + "</w:abstractNum>")
        nums = "".join(
            f'<w:num w:numId="{nid}"><w:abstractNumId w:val="0"/>'
            + "".join(f'<w:lvlOverride w:ilvl="{i}"><w:startOverride w:val="1"/></w:lvlOverride>'
                      for i in range(3))
            + "</w:num>"
            for nid in self.numids
        )
        return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                f'<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                f"{abstract}{nums}</w:numbering>")

    def rels_xml(self):
        NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
        base = [
            ("rId1", f"{NS}/styles", "styles.xml"),
            ("rId2", f"{NS}/settings", "settings.xml"),
            ("rId3", f"{NS}/webSettings", "webSettings.xml"),
            ("rId4", f"{NS}/fontTable", "fontTable.xml"),
            ("rId5", f"{NS}/theme", "theme/theme1.xml"),
            ("rId6", f"{NS}/numbering", "numbering.xml"),
            ("rId7", f"{NS}/endnotes", "endnotes.xml"),
            ("rId8", f"{NS}/footnotes", "footnotes.xml"),
        ]
        rels = "".join(f'<Relationship Id="{rid}" Type="{typ}" Target="{tgt}"/>'
                       for rid, typ, tgt in base)
        if self.WITH_HEADER:
            rels += f'<Relationship Id="rId90" Type="{NS}/header" Target="header1.xml"/>'
        rels += "".join(
            f'<Relationship Id="{rid}" Type="{NS}/image" Target="{tgt}"/>'
            for rid, _, tgt in self.rels
        )
        return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                + rels + "</Relationships>")

    def content_types(self):
        overrides = {
            "/word/document.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
            "/word/styles.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml",
            "/word/settings.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml",
            "/word/webSettings.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.webSettings+xml",
            "/word/fontTable.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml",
            "/word/numbering.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml",
            "/word/endnotes.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml",
            "/word/footnotes.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml",
            "/word/theme/theme1.xml": "application/vnd.openxmlformats-officedocument.theme+xml",
            "/docProps/core.xml": "application/vnd.openxmlformats-package.core-properties+xml",
            "/docProps/app.xml": "application/vnd.openxmlformats-officedocument.extended-properties+xml",
        }
        if self.WITH_HEADER:
            overrides["/word/header1.xml"] = ("application/vnd.openxmlformats-officedocument"
                                              ".wordprocessingml.header+xml")
        parts = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
                 '<Default Extension="xml" ContentType="application/xml"/>',
                 '<Default Extension="png" ContentType="image/png"/>',
                 '<Default Extension="jpeg" ContentType="image/jpeg"/>']
        parts += [f'<Override PartName="{k}" ContentType="{v}"/>' for k, v in overrides.items()]
        return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                + "".join(parts) + "</Types>")

    def core_xml(self):
        title = escape((self.d.get("titleLines") or [""])[0])
        return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
                'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" '
                'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
                f"<dc:title>{title}</dc:title>"
                "<dc:creator>SAMO Proposal Studio</dc:creator>"
                "<cp:lastModifiedBy>SAMO Proposal Studio</cp:lastModifiedBy>"
                "</cp:coreProperties>")

    def app_xml(self):
        return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" '
                'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
                "<Application>SAMO Proposal Studio</Application>"
                "</Properties>")

    def to_bytes(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("[Content_Types].xml", self.content_types())
            z.writestr("_rels/.rels",
                       '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
                       '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                       '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
                       '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
                       '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>'
                       "</Relationships>")
            z.writestr("docProps/core.xml", self.core_xml())
            z.writestr("docProps/app.xml", self.app_xml())
            z.writestr("word/document.xml", self.document_xml())
            z.writestr("word/numbering.xml", self.numbering_xml())
            z.writestr("word/_rels/document.xml.rels", self.rels_xml())
            for part in ("styles.xml", "settings.xml", "webSettings.xml",
                         "fontTable.xml", "endnotes.xml", "footnotes.xml"):
                with open(os.path.join(self.KIT_DIR, part), "rb") as f:
                    z.writestr(f"word/{part}", f.read())
            with open(os.path.join(self.KIT_DIR, "theme", "theme1.xml"), "rb") as f:
                z.writestr("word/theme/theme1.xml", f.read())
            if self.WITH_HEADER:
                with open(os.path.join(self.KIT_DIR, "header1.xml"), "rb") as f:
                    z.writestr("word/header1.xml", f.read())
                with open(os.path.join(self.KIT_DIR, "_rels", "header1.xml.rels"), "rb") as f:
                    z.writestr("word/_rels/header1.xml.rels", f.read())
                logo = os.path.join(ASSETS, "psu", "psu-logo-header.png")
                with open(logo, "rb") as f:
                    z.writestr("word/media/image57.png", f.read())
            for fname, data in self.media.items():
                z.writestr(f"word/media/{fname}", data)
        return buf.getvalue()


def build_docx(data: dict) -> bytes:
    return DocBuilder(data).build().to_bytes()


if __name__ == "__main__":
    import sys
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "sample_data.json")
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "output", "sample.docx")
    with open(src, encoding="utf-8") as f:
        data = json.load(f)
    blob = build_docx(data)
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    with open(dst, "wb") as f:
        f.write(blob)
    print(f"wrote {dst} ({len(blob):,} bytes)")
