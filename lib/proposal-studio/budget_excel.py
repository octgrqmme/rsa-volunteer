# -*- coding: utf-8 -*-
"""อ่านไฟล์งบประมาณ .xlsx แบบยืดหยุ่น → โครงสร้างหมวดงบประมาณของเล่มโครงการ

รองรับหลายรูปแบบ:
- หัวตาราง ลำดับ/รายการ/ปริมาณ/หน่วย/หน่วยละ(ราคา)/รวมเป็นเงิน (ครบ → หมวดแบบ items)
- มีแค่ รายการ + รวมเงิน (→ หมวดแบบ lump)
- แถว "หมวด..." คั่น = ขึ้นหมวดใหม่ / หลายชีต = หลายหมวด (ใช้ชื่อชีตเป็นชื่อหมวด)
- แถว "รวม..." ถูกข้าม (ระบบคำนวณเอง)
"""
import io
import re

from openpyxl import load_workbook

HEAD_KEYWORDS = {
    "no": ["ลำดับ", "ที่", "no", "ลำดับที่"],
    "item": ["รายการ", "รายการ/ขนาด", "ชื่อรายการ", "รายละเอียด", "item", "description"],
    "qty": ["ปริมาณ", "จำนวน", "qty", "amount", "จํานวน"],
    "unit": ["หน่วย", "หน่วยนับ", "unit"],
    "unitPrice": ["หน่วยละ", "ราคาต่อหน่วย", "ราคา/หน่วย", "ราคา", "@", "price", "ต่อหน่วย"],
    "total": ["รวมเป็นเงิน", "รวมเงิน", "รวม", "จำนวนเงิน", "เป็นเงิน", "total", "รวมทั้งสิ้น"],
}


def _clean(v):
    if v is None:
        return ""
    if isinstance(v, float) and v == int(v):
        return str(int(v))
    return str(v).strip()


def _num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).replace(",", "").replace("บาท", "").strip()
    try:
        return float(s)
    except ValueError:
        return None


def _match_header(cells):
    """คืน dict col_index -> field ถ้าแถวนี้ดูเป็นหัวตาราง"""
    mapping = {}
    for i, raw in enumerate(cells):
        text = _clean(raw).lower().replace(" ", "")
        if not text:
            continue
        for field, kws in HEAD_KEYWORDS.items():
            if field in mapping.values():
                continue
            for kw in kws:
                k = kw.lower().replace(" ", "")
                if text == k or (len(k) > 2 and k in text):
                    mapping[i] = field
                    break
            else:
                continue
            break
    fields = set(mapping.values())
    if "item" in fields and ("total" in fields or {"qty", "unitPrice"} <= fields):
        return mapping
    return None


def _is_category_row(cells):
    joined = " ".join(_clean(c) for c in cells if _clean(c))
    m = re.match(r"^\s*(?:\d+\s*[.)]\s*)?(หมวด\s*\S.*)$", joined)
    if m and len(joined) < 120:
        return m.group(1).strip()
    return None


def _is_total_row(cells):
    for c in cells:
        t = _clean(c)
        if t and re.match(r"^\s*รวม", t):
            return True
    return False


def parse_budget_xlsx(blob: bytes):
    wb = load_workbook(io.BytesIO(blob), data_only=True)
    categories = []
    warnings = []

    for ws in wb.worksheets:
        rows = [[c.value for c in row] for row in ws.iter_rows()]
        if not rows:
            continue
        header_map = None
        current = None
        sheet_named = len(wb.worksheets) > 1 and not ws.title.lower().startswith("sheet")

        def start_category(name):
            nonlocal current
            name = re.sub(r"^หมวด\s*", "", name).strip() or ws.title
            current = {"name": name, "type": "lump", "rows": []}
            categories.append(current)

        for row in rows:
            cat_name = _is_category_row(row)
            if cat_name:
                start_category(cat_name)
                header_map = None
                continue
            hm = _match_header(row)
            if hm:
                header_map = hm
                if current is None:
                    start_category(ws.title if sheet_named else "ค่าวัสดุ")
                continue
            if _is_total_row(row):
                continue
            if header_map is None:
                continue
            get = {f: row[i] if i < len(row) else None for i, f in header_map.items()}
            item = _clean(get.get("item"))
            total = _num(get.get("total"))
            qty = _clean(get.get("qty"))
            unit = _clean(get.get("unit"))
            unit_price = _num(get.get("unitPrice"))
            if not item and total is None:
                continue
            if not item:
                continue
            if current is None:
                start_category(ws.title if sheet_named else "ค่าวัสดุ")
            r = {"no": _clean(get.get("no")), "item": item}
            if qty or unit or unit_price is not None:
                current["type"] = "items"
                r.update({
                    "qty": qty, "unit": unit,
                    "unitPrice": "" if unit_price is None else (
                        str(int(unit_price)) if unit_price == int(unit_price) else str(unit_price)),
                    "total": "" if total is None else (
                        str(int(total)) if total == int(total) else str(total)),
                })
            else:
                r.update({"total": "" if total is None else (
                    str(int(total)) if total == int(total) else str(total)),
                    "isHeader": False})
            current["rows"].append(r)

    # เติมหมายเลขลำดับที่ว่าง + ปรับชนิดแถว lump
    for cat in categories:
        n = 0
        for r in cat["rows"]:
            if cat["type"] == "items":
                r.setdefault("qty", "")
                r.setdefault("unit", "")
                r.setdefault("unitPrice", "")
                r.setdefault("total", "")
            if not r.get("isHeader"):
                n += 1
                if not r.get("no"):
                    r["no"] = str(n)
    categories = [c for c in categories if c["rows"]]
    if not categories:
        warnings.append("ไม่พบตารางงบประมาณในไฟล์ — ตรวจว่ามีหัวตาราง เช่น รายการ/ปริมาณ/หน่วยละ/รวมเป็นเงิน")
    return {"categories": categories, "warnings": warnings}
