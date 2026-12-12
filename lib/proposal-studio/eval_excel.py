# -*- coding: utf-8 -*-
"""แม่แบบ + ตัวอ่านไฟล์ Excel ผลการประเมินโครงการ → โครงสร้างส่วนที่ 16 ของเล่มสรุป"""
import io

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

LEVEL_COLS = ["% มากที่สุด (5)", "% มาก (4)", "% ปานกลาง (3)", "% น้อย (2)", "% ควรปรับปรุง (1)"]


def _num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).replace(",", "").replace("%", "").strip())
    except ValueError:
        return None


def build_template() -> bytes:
    wb = Workbook()
    bold = Font(bold=True)
    fill = PatternFill("solid", fgColor="D6E4F0")
    note_font = Font(italic=True, color="777777")

    ws1 = wb.active
    ws1.title = "ข้อมูลทั่วไป"
    ws1.append(["สถานะของผู้ตอบแบบสอบถาม", "จำนวน (คน)"])
    for c in "AB":
        ws1[f"{c}1"].font = bold
        ws1[f"{c}1"].fill = fill
    ws1.append(["นักเรียนที่เข้าร่วมกิจกรรม", 74])
    ws1.append(["สโมสรฯ/ชุมนุม", 21])
    ws1.append(["ครู/ชุมชน", 6])
    ws1["D1"] = "ระบบคำนวณร้อยละและเรียงลำดับให้อัตโนมัติ"
    ws1["D1"].font = note_font
    ws1.column_dimensions["A"].width = 36
    ws1.column_dimensions["B"].width = 14

    ws2 = wb.create_sheet("ผลการประเมิน")
    head = ["ด้าน/หมวดตาราง", "รายการประเมิน", "ค่าเฉลี่ย", "S.D."] + LEVEL_COLS
    ws2.append(head)
    for i in range(1, len(head) + 1):
        cell = ws2.cell(row=1, column=i)
        cell.font = bold
        cell.fill = fill
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws2.append(["ด้านคุณภาพกิจกรรม", "กิจกรรมมีความน่าสนใจ สนุก และเหมาะสมกับผู้เข้าร่วม",
                4.35, 0.71, 46.8, 46.8, 6.4, 0, 0])
    ws2.append(["ด้านคุณภาพกิจกรรม", "รูปแบบกิจกรรมช่วยให้เข้าใจเนื้อหาได้ง่าย",
                4.10, 1.00, 40, 40, 15, 5, 0])
    ws2.append(["ด้านการเรียนรู้และพัฒนาตนเอง", "ได้รับความรู้ ทักษะ หรือประสบการณ์ใหม่",
                3.86, 1.01, 30, 40, 20, 6, 4])
    ws2["K1"] = "แถวที่มี 'ด้าน' เดียวกันจะรวมเป็นตารางเดียว · คอลัมน์ % ใส่หรือไม่ใส่ก็ได้ (ใส่แล้วระบบวาดแผนภูมิให้)"
    ws2["K1"].font = note_font
    ws2.column_dimensions["A"].width = 30
    ws2.column_dimensions["B"].width = 52
    for c in "CDEFGHI":
        ws2.column_dimensions[c].width = 12

    ws3 = wb.create_sheet("SDGs")
    ws3.append(["เป้าหมาย (ข้อความที่จะแสดงในตาราง)", "สอดคล้อง (คน)", "ไม่สอดคล้อง (คน)"])
    for c in "ABC":
        ws3[f"{c}1"].font = bold
        ws3[f"{c}1"].fill = fill
    ws3.append(["SDG 4 : Quality Education การศึกษาที่มีคุณภาพ โครงการช่วยเสริมการเรียนรู้ของนักเรียน", 32, 0])
    ws3.append(["SDG 15 : Life on Land ระบบนิเวศบนบก โครงการส่งเสริมการฟื้นฟูสภาพแวดล้อม", 30, 2])
    ws3.column_dimensions["A"].width = 70
    ws3.column_dimensions["B"].width = 15
    ws3.column_dimensions["C"].width = 15

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def parse_eval_xlsx(blob: bytes):
    wb = load_workbook(io.BytesIO(blob), data_only=True)
    result = {"general": [], "sections": [], "sdgRows": []}
    warnings = []

    def rows_of(ws):
        return [[c.value for c in row] for row in ws.iter_rows()]

    for ws in wb.worksheets:
        rows = rows_of(ws)
        if not rows:
            continue
        head = [str(c or "").strip() for c in rows[0]]
        joined = " ".join(head)
        # ชีตข้อมูลทั่วไป
        if "สถานะ" in joined and "จำนวน" in joined:
            for r_ in rows[1:]:
                label = str(r_[0] or "").strip()
                cnt = _num(r_[1] if len(r_) > 1 else None)
                if label and cnt is not None and label != "รวม":
                    result["general"].append({"label": label, "count": int(cnt)})
        # ชีต SDGs
        elif "สอดคล้อง" in joined:
            for r_ in rows[1:]:
                name = str(r_[0] or "").strip()
                if not name:
                    continue
                a = _num(r_[1] if len(r_) > 1 else None) or 0
                d = _num(r_[2] if len(r_) > 2 else None) or 0
                result["sdgRows"].append({"name": name, "agree": int(a), "disagree": int(d)})
        # ชีตผลการประเมิน
        elif "รายการประเมิน" in joined or ("ค่าเฉลี่ย" in joined and "S.D" in joined.upper()):
            # หา index คอลัมน์
            def col(*kws):
                for i, h in enumerate(head):
                    for kw in kws:
                        if kw.lower() in h.lower().replace(" ", ""):
                            return i
                return None
            ci_sec = col("ด้าน/หมวด", "ด้าน", "หมวด")
            ci_item = col("รายการ")
            ci_mean = col("ค่าเฉลี่ย", "mean", "x̄")
            ci_sd = col("s.d", "sd", "ส่วนเบี่ยงเบน")
            ci_lv = [col(f"({n})") for n in (5, 4, 3, 2, 1)]
            if ci_item is None or ci_mean is None:
                warnings.append(f"ชีต {ws.title}: ไม่พบคอลัมน์ รายการประเมิน/ค่าเฉลี่ย")
                continue
            sections = {}
            order = []
            for r_ in rows[1:]:
                def g(ci):
                    return r_[ci] if ci is not None and ci < len(r_) else None
                item = str(g(ci_item) or "").strip()
                mean = _num(g(ci_mean))
                if not item or mean is None or item == "รวม":
                    continue
                sec_name = str(g(ci_sec) or "").strip() or "ผลการประเมิน"
                if sec_name not in sections:
                    sections[sec_name] = {"title": sec_name, "rows": [], "dist": []}
                    order.append(sec_name)
                sd = _num(g(ci_sd))
                sections[sec_name]["rows"].append({
                    "item": item, "mean": mean, "sd": sd if sd is not None else ""})
                lv = [_num(g(ci)) for ci in ci_lv]
                sections[sec_name]["dist"].append([v or 0 for v in lv])
            for name in order:
                sec = sections[name]
                if not any(any(d) for d in sec["dist"]):
                    sec["dist"] = None
                result["sections"].append(sec)

    if not (result["general"] or result["sections"] or result["sdgRows"]):
        warnings.append("ไม่พบข้อมูลที่รู้จักในไฟล์ — ใช้ไฟล์แม่แบบเป็นตัวอย่างโครงสร้าง")
    result["warnings"] = warnings
    return result
