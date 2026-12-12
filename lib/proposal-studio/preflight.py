"""Advisory completeness checks, not a certification of institutional compliance."""
import math
import re


def number(value):
    try:
        result = float(str(value).replace(',', '').strip())
        return result if math.isfinite(result) else None
    except (ValueError, TypeError):
        return None


def filled(value):
    return isinstance(value, str) and bool(value.strip()) and not re.search(r'…{2,}|\.{3,}|25\.\.', value)


def inspect(doc, book='proposal', photos=()):
    p, s, issues = doc.get('proposal') or {}, doc.get('summary') or {}, []
    def issue(code, message, step, target='proposal', severity='warning'):
        issues.append(dict(code=code, message=message, step=step, book=target, severity=severity))
    titles = p.get('titleLines') or []
    if not titles or not filled(titles[0]):
        issue('title', 'ยังไม่ได้ระบุชื่อโครงการบนปก หรือยังมีข้อความเว้นไว้', 'title')
    for key, label, step in [('rationale', 'หลักการและเหตุผล', 'rationale'), ('objectives', 'วัตถุประสงค์', 'objectives'), ('kpis', 'ตัวชี้วัด', 'objectives')]:
        if not any(filled(x) for x in p.get(key, [])):
            issue(key, 'ยังไม่ได้กรอก' + label, step)
    if not filled(p.get('goal')):
        issue('goal', 'ยังไม่ได้กรอกเป้าหมาย', 'rationale')
    if not filled(p.get('datePlace')):
        issue('datePlace', 'กรุณาระบุวันและสถานที่จัดกิจกรรม', 'objectives')
    for key, label, step in [('advisors', 'อาจารย์ที่ปรึกษา', 'people'), ('signers', 'ผู้ลงนาม', 'closing')]:
        if not any(filled(x.get('name')) for x in p.get(key, [])):
            issue(key, 'ยังไม่ได้ระบุ' + label, step)
    if not any(any(filled(r.get('activity')) for r in d.get('rows', [])) for d in p.get('schedule', [])):
        issue('schedule', 'ยังไม่มีกำหนดการกิจกรรม', 'schedule')
    details = p.get('activityDetails') or []
    if not details or any(not filled(item.get('title')) or not filled(item.get('description')) for item in details):
        issue('activity-details', 'กรุณาระบุชื่อและรายละเอียดของทุกกิจกรรมย่อยที่ใช้ในเล่ม', 'activities')
    total, row_count = 0, 0
    for cat in (p.get('budget') or {}).get('categories', []):
        for row in cat.get('rows', []):
            if row.get('isHeader'):
                continue
            row_count += 1
            qty, price, amount = (number(row.get(k)) for k in ('qty', 'unitPrice', 'total'))
            label = row.get('item') or ('รายการที่ ' + str(row_count))
            if any(x is not None and x < 0 for x in (qty, price, amount)):
                issue('negative-budget', label + ': มีจำนวนหรือราคาติดลบ', 'budget', severity='error')
            if amount is not None and qty is not None and price is not None and abs(amount - qty * price) > 0.01:
                issue('budget-mismatch', label + ': ยอดรวมไม่ตรงกับจำนวน × ราคาต่อหน่วย', 'budget')
            if amount is None and (qty is None or price is None):
                issue('budget-invalid', label + ': ยอดเงินไม่ครบหรือไม่ใช่ตัวเลข', 'budget', severity='error')
            total += amount if amount is not None else (qty * price if qty is not None and price is not None else 0)
    if not row_count:
        issue('budget-empty', 'ยังไม่มีรายการงบประมาณ หากไม่มีค่าใช้จ่ายให้ระบุเหตุผลในแบบฟอร์ม', 'budget')
    actual = 0
    if book == 'summary':
        if not filled(s.get('academicYear')):
            issue('year', 'ยังไม่ได้ระบุปีการศึกษา', 'sumcover', 'summary')
        if not any(filled(x.get('name')) for x in s.get('responsible', [])):
            issue('responsible', 'ยังไม่ได้ระบุผู้รับผิดชอบเล่มสรุป', 'sumcover', 'summary')
        if not any(filled(x.get('title')) for x in s.get('activities', [])):
            issue('activities', 'ยังไม่ได้สรุปกิจกรรมที่จัด', 'sumact', 'summary')
        for row in s.get('actualBudget', []):
            amount = number(row.get('amount'))
            if filled(row.get('label')) and (amount is None or amount < 0):
                issue('actual-invalid', 'ค่าใช้จ่ายจริงต้องเป็นตัวเลขที่ไม่ติดลบ', 'sumbudget', 'summary', 'error')
            actual += amount or 0
        if total and actual > total:
            issue('overspend', 'ยอดใช้จริงสูงกว่างบที่เสนอ กรุณาตรวจสอบหรืออธิบายส่วนต่าง', 'sumbudget', 'summary')
        missing = set(s.get('photos') or []) - set(photos)
        if missing:
            issue('missing-photo', 'มีรูปที่เลือกไว้แต่ไฟล์ถูกลบหรือสูญหาย', 'sumphotos', 'summary', 'error')
        if not photos:
            issue('photos-empty', 'ยังไม่มีรูปกิจกรรม', 'sumphotos', 'summary')
        if not (s.get('evaluation') or {}).get('sections'):
            issue('evaluation', 'ยังไม่มีผลประเมินกิจกรรม', 'sumeval', 'summary')
    return {'version': doc['version'], 'book': book, 'issues': issues, 'budgetTotal': total, 'actualTotal': actual}
