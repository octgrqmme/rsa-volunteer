# -*- coding: utf-8 -*-
"""สร้าง "รายงานสรุปผลการดำเนินการโครงการ/กิจกรรม" (.docx) ตามรูปแบบเล่มสรุปค่ายสัญจร
โครงสร้าง: ปกโลโก้ ม.อ. (section แยก ไม่มี header) → ใบปะหน้าเดียวกับเล่มโครงการ →
หัวข้อเลขกำกับ 1-19 รวมตารางประเมินผล+คำแปลผลอัตโนมัติ+แผนภูมิ, ภาพกิจกรรม,
รหัสนักศึกษา และหน้าลายเซ็น — ทุกหน้า (ยกเว้นปก) มี header โลโก้+ชื่อรายงาน"""
import json
import os

from generator import (ASSETS, CHECK, DocBuilder, SECTPR, empty, fmt_amount,
                       img_run, list_text, mark_rpr, p, png_size, r, tbl, tc, to_num, tr)

KIT_SUMMARY = os.path.join(ASSETS, "format-kit-summary", "word")

# style ids ใน styles.xml ของเล่มสรุป
S2_NOSPACE = "af2"   # No Spacing (line 240)
S2_LIST = "a9"       # List Paragraph
S2_WEB = "af6"       # Normal (Web) — line 240 after 0
S2_TITLE = "a3"      # Title (line 240 after 80 contextual)
S2_H1 = "1"          # heading 1
S2_H2 = "2"          # heading 2
T2_GRID = "af3"      # Table Grid

with open(os.path.join(ASSETS, "sdg_th.json"), encoding="utf-8") as _f:
    SDG_TH = {g["n"]: g for g in json.load(_f)["goals"]}

EVAL_HEADS = ["รายการประเมิน", "x̄", "S.D.", "ระดับผลการประเมิน"]
DEFAULT_NOTE = ("เกณฑ์การแปลผลค่าเฉลี่ย: 4.51–5.00 = มากที่สุด, 3.51–4.50 = มาก, "
                "2.51–3.50 = ปานกลาง, 1.51–2.50 = น้อย, 1.00–1.50 = ควรปรับปรุง "
                "และแปลผลความสอดคล้อง SDGs โดยถือว่าสอดคล้องเมื่อร้อยละความสอดคล้อง ≥ 50")


def level_of(mean):
    m = to_num(mean)
    if m is None:
        return ""
    if m >= 4.51:
        return "มากที่สุด"
    if m >= 3.51:
        return "มาก"
    if m >= 2.51:
        return "ปานกลาง"
    if m >= 1.51:
        return "น้อย"
    return "ควรปรับปรุง"


def fmt2(v):
    n = to_num(v)
    return f"{n:.2f}" if n is not None else str(v or "")


def xbar_runs(text, sz=32, b=False):
    """แตกข้อความที่มี x̄ (x + combining macron) เป็น run แบบต้นฉบับ (macron ใช้ฟอนต์ Arial)"""
    out = []
    parts = text.split("x̄")
    for i, part in enumerate(parts):
        if i:
            out.append(r("x", sz=sz, b=b))
            out.append('<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'
                       f'<w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/></w:rPr>'
                       '<w:t xml:space="preserve">̄</w:t></w:r>')
        if part:
            out.append(r(part, sz=sz, b=b))
    return out


class SummaryBuilder(DocBuilder):
    KIT_DIR = KIT_SUMMARY
    WITH_HEADER = True
    T_GRID = T2_GRID

    # ---------------- sections ----------------
    def build(self):
        self.sec_front_cover()
        self.sec_cover_title()      # 6 บรรทัดใบปะหน้า (inherit)
        self.sec_cover_table()      # ตาราง checkbox (inherit)
        self.add(empty())
        self.sec_responsible_num()
        self.sec_advisor_num()
        self.sec_rationale_num()
        self.sec_sdgs_num()
        self.sec_objectives_num()
        self.sec_kpis_num()
        self.sec_kpi_results()
        self.sec_participants_num()
        self.sec_dateplace_num()
        self.sec_budget_summary()
        self.sec_activities()
        self.sec_sustainable("12.แนวทางปฏิบัติเบื้องต้นสำหรับการจัดงานอย่างยั่งยืน "
                             "Sustainable Events Basic Guidelines")
        self.sec_pdca()
        self.sec_photos()
        self.sec_expected_num()
        self.sec_evaluation()
        self.sec_student_ids()
        self.sec_problems()
        self.sec_suggestions()
        self.sec_signatures_sum()
        return self

    def heading_num(self, text):
        self.add(p(r(text, b=True), spacing={"after": "0", "line": "240", "lineRule": "auto"},
                   mark_b=True))

    def sec_front_cover(self):
        d = self.d
        logo = os.path.join(ASSETS, "psu", "psu-logo-cover.jpg")
        if os.path.exists(logo):
            rid, _ = self.add_image(logo, "psu-cover")
            self.add(p(img_run(rid, 937895, 1686560, self.docpr()), jc="center", mark_sz=52))
        cp = {"spacing": {"after": "0"}, "jc": "center"}
        self.add(p(r("รายงานสรุปผลการดำเนินการโครงการ/กิจกรรม", sz=36, b=True),
                   mark_sz=36, mark_b=True, **cp))
        self.add(p(r(f"ประจำปีการศึกษา {d.get('academicYear', '')}", sz=36, b=True),
                   mark_sz=36, mark_b=True, **cp))
        self.add(empty(spacing={"after": "0"}, mark_sz=36))
        for line in d.get("titleLines3", []):
            self.add(p(r(line, sz=36, b=True), jc="center",
                       spacing={"after": "0", "line": "240", "lineRule": "auto"},
                       mark_sz=36, mark_b=True))
        self.add(empty(jc="center", spacing={"after": "0", "line": "240", "lineRule": "auto"},
                       mark_sz=36))
        self.add(p(r("โดย", sz=36, b=True), mark_sz=36, mark_b=True, **cp))
        for i, m in enumerate(d.get("responsible", [])):
            line = f"{i + 1}. {m.get('name', '')}\tเบอร์โทรศัพท์ {m.get('phone', '')}"
            self.add(p(r(line, sz=36, b=True), style=S2_TITLE,
                       spacing={"after": "0"}, ind={"left": "720"},
                       tabs=[("left", "5760")], mark_sz=36, mark_b=True))
        self.add(empty(spacing={"after": "0"}, mark_sz=36))
        self.add(empty(spacing={"after": "0"}, mark_sz=36))
        for line in d.get("orgLines", []):
            self.add(p(r(line, sz=36, b=True), mark_sz=36, mark_b=True, **cp))
        self.add(p(r(d.get("coverDateLine", ""), sz=36, b=True), mark_sz=36, mark_b=True, **cp))
        # ตัดหน้า + จบ section ปก (ไม่มี header)
        self.add(f"<w:p><w:pPr>{SECTPR}{mark_rpr(36)}</w:pPr></w:p>")

    def sec_responsible_num(self):
        d = self.d
        self.add(p(r("1.ผู้รับผิดชอบโครงการ", b=True),
                   ind={"right": "1329"},
                   spacing={"before": "100", "line": "240", "lineRule": "auto"}, mark_b=True))
        nid = self.new_list()
        sp = {"after": "0", "line": "240", "lineRule": "auto"}
        for m in d.get("responsible", []):
            self.add(p(r(f"{m.get('name', '')}\t\tเบอร์โทรศัพท์ {m.get('phone', '')}"),
                       style=S2_LIST, num=(nid, 0), spacing=sp, tabs=[("left", "4500")]))
            if m.get("role"):
                self.add(p(r(m["role"]), style=S2_LIST, ind={"left": "920"},
                           spacing=sp, tabs=[("left", "4500")]))
        org = " ".join(self.d.get("orgLines", []))
        if org:
            self.add(p(r(org), style=S2_LIST, ind={"left": "920"}, spacing=sp,
                       tabs=[("left", "4500")]))

    def sec_advisor_num(self):
        self.add(p(r("2.อาจารย์ที่ปรึกษาโครงการ", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        for a in self.d.get("advisors", []):
            self.add(p(r(f"{a.get('name', '')}  \t{a.get('dept', '')}"),
                       style=S2_WEB, ind={"firstLine": "720"}))
            if a.get("program"):
                self.add(p(r(a["program"]), style=S2_WEB,
                           ind={"left": "2160", "firstLine": "720"}))

    def sec_rationale_num(self):
        self.add(p(r("3. หลักการและเหตุผล", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        for t in self.d.get("rationale", []):
            self.add(p(r("\t" + t), style=S2_TITLE, jc="thaiDistribute"))

    def sec_sdgs_num(self):
        sdgs = self.d.get("sdgs", [])
        self.add(p(r("4.เป้าหมายโครงการในกรอบ SDGs (Sustainable Development Goals)", b=True),
                   style=S2_NOSPACE, jc="thaiDistribute", spacing={"before": "240"}, mark_b=True))
        runs = []
        for s in sdgs:
            icon = os.path.join(ASSETS, "sdg", f"sdg-{int(s['goal']):02d}.png")
            if not os.path.exists(icon):
                continue
            rid, size = self.add_image(icon, f"sdg-{int(s['goal']):02d}")
            cy = 840100
            cx = int(cy * (size[0] / size[1])) if size else cy
            if runs:
                runs.append(r(" "))
            runs.append(img_run(rid, cx, cy, self.docpr()))
        if runs:
            self.add(p(runs, jc="center"))
        for s in sdgs:
            name = SDG_TH.get(int(s["goal"]), {}).get("th", "")
            label = f"เป้าหมายที่ {s['goal']} {name}".rstrip()
            self.add(p([r(label, b=True), r(" คือ "), r(s.get("desc", ""))],
                       jc="thaiDistribute", ind={"firstLine": "720"}, mark_b=True))

    def _num_list(self, items, style=S2_NOSPACE, jc=None):
        nid = self.new_list()
        for t in items:
            text = list_text(t)
            if text:
                self.add(p(r(text), style=style, num=(nid, 0), jc=jc))

    def sec_objectives_num(self):
        self.add(p(r("5.วัตถุประสงค์", b=True), style=S2_NOSPACE, jc="thaiDistribute", mark_b=True))
        self._num_list(self.d.get("objectives", []))
        goal = str(self.d.get("goal", "")).strip()
        if goal:
            self.add(p([r("เป้าหมายของโครงการ  ", b=True), r(goal)],
                       style=S2_NOSPACE, jc="thaiDistribute", ind={"firstLine": "720"}))

    def sec_kpis_num(self):
        self.add(p(r("6. ตัวชี้วัดความสำเร็จของโครงการ/กิจกรรม", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        self._num_list(self.d.get("kpis", []), jc="thaiDistribute")

    def sec_kpi_results(self):
        self.add(p(r("7. สรุปตัวชี้วัดความสำเร็จของโครงการ/กิจกรรม", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        self._num_list(self.d.get("kpiResults", []), jc="thaiDistribute")

    def sec_participants_num(self):
        self.add(p(r("8. ผู้เข้าร่วมโครงการ", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        self._num_list(self.d.get("actualParticipants") or self.d.get("participants", []), jc="thaiDistribute")
        total = self.d.get("participantsTotal", "")
        if total:
            self.add(p(r(f"\tรวมทั้งสิ้น {total} คน", b=True), style=S2_NOSPACE,
                       jc="thaiDistribute", ind={"left": "5400", "firstLine": "360"},
                       spacing={"after": "240"}, mark_b=True))
        self.add(empty(spacing={"after": "0", "line": "240", "lineRule": "auto"}))

    def sec_dateplace_num(self):
        self.add(p(r("9. วัน เวลา และสถานที่การดำเนินงาน", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        self.add(p(r("\t" + (self.d.get("datePlaceActual") or self.d.get("datePlace", ""))), jc="both", spacing={"after": "0"}))

    def sec_activities(self):
        acts = self.d.get("activities", [])
        if not acts:
            return
        self.add(p(r("11. สรุปรายละเอียดของกิจกรรมโดยสังเขป", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        for i, act in enumerate(acts):
            self.add(p(r(f"\t11.{i + 1} {list_text(act.get('title', ''))}", b=True), style=S2_H1,
                       spacing={"before": "0", "after": "0"}, mark_b=True))
            if act.get("desc"):
                self.add(p(r("\t" + act["desc"]), jc="thaiDistribute",
                           spacing={"after": "0", "line": "276", "lineRule": "auto"}))
            for j, sub in enumerate(act.get("subs", [])):
                self.add(p(r(f"\t\t11.{i + 1}.{j + 1} {list_text(sub.get('title', ''))}", b=True),
                           style=S2_H2, spacing={"before": "240" if j else "0", "after": "0"},
                           mark_b=True))
                if sub.get("desc"):
                    self.add(p(r("\t\t\t" + sub["desc"]), jc="thaiDistribute",
                               spacing={"after": "0", "line": "276", "lineRule": "auto"}))

    def sec_budget_summary(self):
        d = self.d
        sp = {"after": "0", "line": "240", "lineRule": "auto"}
        self.add(p(r("10. งบประมาณ", b=True), spacing=sp, mark_b=True))
        req = d.get("budgetRequested", {})
        self.add(p(r("\t10.1 งบประมาณที่ขอเบิก", b=True), spacing=sp, mark_b=True))
        self.add(p(r(f"งบประมาณที่ขอ {fmt_amount(req.get('amount'))} บาท"),
                   style=S2_LIST, ind={"left": "1140"}, spacing=sp))
        requested_grouped = {}
        for it in d.get("requestedBudgetRows", []):
            if not str(it.get("label", "")).strip():
                continue
            source = str(it.get("source") or "ยังไม่ระบุแหล่งเงิน").strip()
            requested_grouped.setdefault(source, []).append(it)
        for si, (source, entries) in enumerate(requested_grouped.items(), 1):
            self.add(p(r(f"\t{si}. {source if source.startswith('เบิกจาก') else 'เบิกจาก' + source}", b=True), spacing=sp, mark_b=True))
            subtotal = 0.0
            for it in entries:
                amt = to_num(it.get("amount"))
                subtotal += amt if amt is not None else 0
                self.add(p(r(f"\t\t{it.get('label', '')}\t{fmt_amount(it.get('amount'))}\tบาท"),
                           ind={"left": "720"}, spacing=sp,
                           tabs=[("left", "1440"), ("right", "7480"), ("left", "7620")]))
            self.add(p(r(f"\tรวมแหล่งนี้\t{fmt_amount(subtotal)}\tบาท", b=True),
                       ind={"left": "720"}, spacing=sp,
                       tabs=[("left", "4820"), ("right", "7480"), ("left", "7620")], mark_b=True))
        if not requested_grouped and req.get("source"):
            self.add(p(r(f"\tแหล่งเงิน: {req['source']}"), style=S2_LIST, spacing=sp))
        self.add(p(r("\t10.2 งบประมาณที่ใช้จริง", b=True), spacing={"after": "0"}, mark_b=True))
        total = 0.0
        rows = d.get("actualBudget", [])
        grouped = {}
        for it in rows:
            if not str(it.get("label", "")).strip():
                continue
            source = str(it.get("source") or req.get("source") or "ไม่ระบุแหล่งเงิน").strip()
            grouped.setdefault(source, []).append(it)
        for si, (source, entries) in enumerate(grouped.items(), 1):
            self.add(p(r(f"\t{si}. {source if source.startswith('เบิกจาก') else 'เบิกจาก' + source}", b=True), spacing=sp, mark_b=True))
            subtotal = 0.0
            for it in entries:
                amt = to_num(it.get("amount"))
                if amt is not None:
                    total += amt
                    subtotal += amt
                self.add(p(r(f"\t\t{it.get('label', '')}\t{fmt_amount(it.get('amount'))}\tบาท"),
                           ind={"left": "720"}, spacing={"after": "0"},
                           tabs=[("left", "1440"), ("right", "7480"), ("left", "7620")]))
            self.add(p(r(f"\tรวมแหล่งนี้\t{fmt_amount(subtotal)}\tบาท", b=True),
                       ind={"left": "720"}, spacing=sp,
                       tabs=[("left", "4820"), ("right", "7480"), ("left", "7620")], mark_b=True))
        self.add(p(r(f"\tรวมทั้งสิ้น\t{fmt_amount(total)}\tบาท", b=True),
                   ind={"left": "720"}, spacing={"after": "0"},
                   tabs=[("left", "4820"), ("right", "7480"), ("left", "7620")], mark_b=True))
        self.add(empty(spacing={"before": "240", "after": "0"}))

    def sec_pdca(self):
        pdca = self.d.get("pdca") or {}
        if not any(pdca.values()):
            return
        self.add(p(r("13. สรุปการทำงานแบบครบวงจรคุณภาพ PDCA", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        self.add(empty(spacing={"after": "0", "line": "240", "lineRule": "auto"}))
        sp = {"line": "240", "lineRule": "auto"}
        rows = [tr([
            tc([p(r("กระบวนการ", b=True), jc="center", spacing=sp, mark_b=True)],
               w=1417, valign="center"),
            tc([p(r("ขั้นตอน", b=True), jc="center", spacing=sp, mark_b=True)],
               w=8076, valign="center"),
        ], header=True, jc_row="center")]
        for key, label in [("plan", "Plan"), ("do", "Do"), ("check", "Check"), ("act", "Act")]:
            rows.append(tr([
                tc([p(r(label), jc="center", spacing=sp)], w=1417, valign="center"),
                tc([p(r(pdca.get(key, "")), jc="thaiDistribute", spacing=sp)], w=8076),
            ], jc_row="center"))
        self.add(tbl(["1417", "8076"], rows, style=self.T_GRID, w=9493, wtype="dxa",
                     borders=True, layout=None))
        for _ in range(2):
            self.add(empty(spacing={"after": "0", "line": "240", "lineRule": "auto"}))

    def sec_photos(self):
        if (self.d.get("sectionVisibility") or {}).get("photos") is False:
            return
        photos = self.d.get("photos", [])  # list ของ path ไฟล์จริง
        self.add(p(r("14. ภาพถ่ายการจัดโครงการ/กิจกรรม", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        if photos:
            cells_paras = []
            for idx, path in enumerate(photos):
                if not os.path.exists(path):
                    continue
                rid, size = self.add_image(path, f"photo-{idx:02d}")
                # ปรับให้พอดีกรอบ ~2.2 นิ้ว (2011680 EMU) ตามสัดส่วนภาพ
                box = 2011680
                if size:
                    w_px, h_px = size
                    if w_px >= h_px:
                        cx, cy = box, int(box * h_px / w_px)
                    else:
                        cy, cx = box, int(box * w_px / h_px)
                else:
                    cx = cy = box
                cells_paras.append(p(img_run(rid, cx, cy, self.docpr()), jc="center"))
            rows = []
            for i in range(0, len(cells_paras), 2):
                pair = cells_paras[i:i + 2]
                if len(pair) < 2:
                    pair.append(empty(jc="center"))
                rows.append(tr([tc([pair[0]], w=4675, valign="center"),
                                tc([pair[1]], w=4675, valign="center")], jc_row="center"))
            if rows:
                self.add(tbl(["4675", "4675"], rows, style=self.T_GRID, w=0, wtype="auto",
                             borders=True, layout=None))
        self.add(empty(spacing={"after": "100", "line": "240", "lineRule": "auto"}))
        cap = self.d.get("photosCaption", "")
        if cap:
            self.add(p(r(cap, b=True), jc="center",
                       spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        for _ in range(2):
            self.add(empty(spacing={"after": "0", "line": "240", "lineRule": "auto"}))

    def sec_expected_num(self):
        items = self.d.get("expected") or []
        self.add(p(r("15. ผลที่ได้รับ/บรรลุวัตถุประสงค์", b=True),
                   spacing={"after": "0", "line": "240", "lineRule": "auto"}, mark_b=True))
        nid = self.new_list()
        for t in items:
            self.add(p(r(t), style=S2_LIST, num=(nid, 0),
                       spacing={"after": "0", "line": "276", "lineRule": "auto"}))

    # ---------- 16. ผลการประเมิน ----------
    def _eval_table(self, rows_data, widths, header):
        head_cells = []
        for htext, w_ in zip(header, widths):
            head_cells.append(tc([p(xbar_runs(htext, b=True) if "x̄" in htext
                                    else r(htext, b=True), jc="center",
                                    spacing={"line": "240", "lineRule": "auto"}, mark_b=True)],
                                 w=w_, wtype="pct", valign="center"))
        rows = [tr(head_cells, header=True, jc_row="center")]
        for cells in rows_data:
            is_total = cells[0] in ("รวม", "รวมทุกด้าน")
            row_cells = []
            for ci, (val, w_) in enumerate(zip(cells, widths)):
                row_cells.append(tc([p(r(str(val), b=is_total),
                                       jc=(None if ci == 0 else "center"),
                                       spacing={"line": "240", "lineRule": "auto"},
                                       mark_b=is_total)],
                                    w=w_, wtype="pct", valign="center"))
            rows.append(tr(row_cells, jc_row="center"))
        self.add(tbl([str(int(w_ * 9360 / 5000)) for w_ in widths], rows, style=self.T_GRID,
                     w=5000, wtype="pct", borders=True, layout=None))

    def _caption(self, num, text):
        self.add(p([r(f"ตารางที่ {num}", b=True), r("  " + text)], style=S2_WEB,
                   spacing={"before": "120", "after": "40"}, mark_b=True))

    def _commentary(self, text):
        self.add(p(xbar_runs(text), style=S2_WEB, jc="both", ind={"firstLine": "720"},
                   spacing={"before": "120", "after": "120"}))

    def _chart(self, png_bytes, num, caption):
        fname = f"chart-{num:02d}"
        self.media[fname + ".png"] = png_bytes
        rid = f"rId{100 + len(self.rels)}"
        self.rels.append((rid, "image", f"media/{fname}.png"))
        size = png_size(png_bytes)
        max_w = 5300000
        cx = max_w
        cy = int(max_w * size[1] / size[0]) if size else 1800000
        self.add(p(img_run(rid, cx, cy, self.docpr()), style=S2_WEB, jc="center",
                   spacing={"before": "200", "after": "120"}))
        self.add(p([r(f"แผนภูมิที่ {num}", b=True), r("  " + caption)], style=S2_WEB,
                   jc="center", spacing={"after": "120"}, mark_b=True))

    def sec_evaluation(self):
        ev = self.d.get("evaluation") or {}
        impact = self.d.get("impactReport") or {}
        show_impact = (self.d.get("sectionVisibility") or {}).get("impact") is not False
        try:
            import eval_charts
        except Exception:
            eval_charts = None
        sp240 = {"after": "0", "line": "240", "lineRule": "auto"}
        self.add(p(r("16. ผลการประเมินโครงการ", b=True), spacing=sp240, mark_b=True))
        intro = self.d.get("evalIntro") or ev.get("intro") or ""
        if intro:
            self.add(p([r("\t")] + xbar_runs(intro), spacing=sp240))

        tno = 0   # เลขตาราง
        cno = 0   # เลขแผนภูมิ

        # ตอนที่ 1
        general = ev.get("general") or []
        if general:
            self.add(p(r("ตอนที่ 1 ข้อมูลทั่วไปของผู้ตอบแบบสอบถาม", b=True), style=S2_WEB,
                       spacing={"before": "120", "after": "120"}, mark_b=True))
            tno += 1
            self._caption(tno, "จำนวนและร้อยละของผู้ตอบแบบสอบถาม จำแนกตามสถานะของผู้ตอบแบบสอบถาม")
            total = sum(int(to_num(g.get("count")) or 0) for g in general)
            rows_data = []
            ordered = sorted(general, key=lambda g: -(to_num(g.get("count")) or 0))
            for g in general:
                cnt = int(to_num(g.get("count")) or 0)
                pct = (cnt / total * 100) if total else 0
                rows_data.append([g.get("label", ""), str(cnt), f"{pct:.2f}"])
            rows_data.append(["รวม", str(total), "100.00"])
            self._eval_table(rows_data, [2757, 1333, 903], ["สถานะของผู้ตอบแบบสอบถาม", "จำนวน (คน)", "ร้อยละ"])
            if ordered:
                t1 = ordered[0]
                c1 = int(to_num(t1.get("count")) or 0)
                text = (f"จากตารางที่ {tno} พบว่า ผู้ตอบแบบสอบถามส่วนใหญ่เป็น{t1.get('label', '')} "
                        f"จำนวน {c1} คน คิดเป็นร้อยละ {c1 / total * 100:.2f}")
                if len(ordered) > 1:
                    t2 = ordered[1]
                    c2 = int(to_num(t2.get("count")) or 0)
                    text += (f" รองลงมาคือ{t2.get('label', '')} จำนวน {c2} คน "
                             f"คิดเป็นร้อยละ {c2 / total * 100:.2f}")
                if len(ordered) > 2:
                    t3 = ordered[-1]
                    c3 = int(to_num(t3.get("count")) or 0)
                    text += (f" และน้อยที่สุดคือ{t3.get('label', '')} จำนวน {c3} คน "
                             f"คิดเป็นร้อยละ {c3 / total * 100:.2f} ตามลำดับ")
                self._commentary(text)

        # ตอนที่ 2
        sections = ev.get("sections") or []
        if sections:
            self.add(p(r("ตอนที่ 2 ผลการประเมินโครงการ", b=True), style=S2_WEB,
                       spacing={"before": "120", "after": "120"}, mark_b=True))
        summary_rows = []
        for sec in sections:
            rows = sec.get("rows") or []
            if not rows:
                continue
            means = [to_num(x.get("mean")) for x in rows if to_num(x.get("mean")) is not None]
            sds = [to_num(x.get("sd")) for x in rows if to_num(x.get("sd")) is not None]
            avg_m = sec.get("totalMean")
            avg_sd = sec.get("totalSd")
            avg_m = to_num(avg_m) if avg_m is not None else (sum(means) / len(means) if means else None)
            avg_sd = to_num(avg_sd) if avg_sd is not None else (sum(sds) / len(sds) if sds else None)
            tno += 1
            title = sec.get("title", "")
            self._caption(tno, f"ค่าเฉลี่ย ส่วนเบี่ยงเบนมาตรฐาน และระดับผลการประเมิน {title}")
            rows_data = [[x.get("item", ""), fmt2(x.get("mean")), fmt2(x.get("sd")),
                          level_of(x.get("mean"))] for x in rows]
            rows_data.append(["รวม", fmt2(avg_m), fmt2(avg_sd), level_of(avg_m)])
            self._eval_table(rows_data, [3100, 500, 500, 900], EVAL_HEADS)
            summary_rows.append({"title": title, "mean": avg_m, "sd": avg_sd})
            # คำแปลผล
            hi = max(rows, key=lambda x: to_num(x.get("mean")) or 0)
            lo = min(rows, key=lambda x: to_num(x.get("mean")) or 99)
            text = (f"จากตารางที่ {tno} พบว่า ผลการประเมิน{title}ในภาพรวมอยู่ในระดับ{level_of(avg_m)} "
                    f"(x̄ = {fmt2(avg_m)}, S.D. = {fmt2(avg_sd)}) เมื่อพิจารณาเป็นรายข้อ พบว่า "
                    f"ข้อที่มีค่าเฉลี่ยสูงสุด คือ {hi.get('item', '')} "
                    f"(x̄ = {fmt2(hi.get('mean'))}, S.D. = {fmt2(hi.get('sd'))}) "
                    f"และข้อที่มีค่าเฉลี่ยต่ำสุด คือ {lo.get('item', '')} "
                    f"(x̄ = {fmt2(lo.get('mean'))}, S.D. = {fmt2(lo.get('sd'))})")
            self._commentary(text)
            dist = sec.get("dist")
            if dist and eval_charts:
                cno += 1
                png = eval_charts.dist_chart([x.get("item", "") for x in rows], dist)
                self._chart(png, cno, f"ร้อยละการกระจายระดับคะแนน{title}")

        # ตารางสรุปทุกด้าน
        if len(summary_rows) > 1:
            tno += 1
            self._caption(tno, "สรุปผลการประเมินโดยรวมทุกด้าน")
            all_m = [s["mean"] for s in summary_rows if s["mean"] is not None]
            all_sd = [s["sd"] for s in summary_rows if s["sd"] is not None]
            g_m = sum(all_m) / len(all_m) if all_m else None
            g_sd = sum(all_sd) / len(all_sd) if all_sd else None
            rows_data = [[s["title"], fmt2(s["mean"]), fmt2(s["sd"]), level_of(s["mean"])]
                         for s in summary_rows]
            rows_data.append(["รวมทุกด้าน", fmt2(g_m), fmt2(g_sd), level_of(g_m)])
            self._eval_table(rows_data, [3000, 500, 500, 1000], ["ด้านการประเมิน"] + EVAL_HEADS[1:])
            hi = max(summary_rows, key=lambda s: s["mean"] or 0)
            lo = min(summary_rows, key=lambda s: s["mean"] or 99)
            self._commentary(
                f"จากตารางที่ {tno} พบว่า ผลการประเมินโครงการโดยรวมทุกด้านอยู่ในระดับ{level_of(g_m)} "
                f"(x̄ = {fmt2(g_m)}, S.D. = {fmt2(g_sd)}) โดยด้านที่มีค่าเฉลี่ยสูงสุด คือ "
                f"{hi['title']} (x̄ = {fmt2(hi['mean'])}) และด้านที่มีค่าเฉลี่ยต่ำสุด คือ "
                f"{lo['title']} (x̄ = {fmt2(lo['mean'])})")
            if eval_charts:
                cno += 1
                png = eval_charts.mean_chart([s["title"] for s in summary_rows],
                                             [s["mean"] or 0 for s in summary_rows])
                self._chart(png, cno, "เปรียบเทียบค่าเฉลี่ยผลการประเมินรายด้าน")

        # ตอนที่ 3 SDGs
        sdg_rows = ev.get("sdgRows") or []
        if sdg_rows:
            self.add(p(r("ตอนที่ 3 ความสอดคล้องกับเป้าหมายการพัฒนาที่ยั่งยืน (SDGs)", b=True),
                       style=S2_WEB, spacing={"before": "120", "after": "120"}, mark_b=True))
            tno += 1
            self._caption(tno, "จำนวน ร้อยละ และผลการประเมินความสอดคล้องของโครงการ"
                               "กับเป้าหมายการพัฒนาที่ยั่งยืน (SDGs)")
            rows_data = []
            labels = []
            pcts = []
            goals_ok = []
            for x in sdg_rows:
                a = int(to_num(x.get("agree")) or 0)
                dgr = int(to_num(x.get("disagree")) or 0)
                pct = a / (a + dgr) * 100 if (a + dgr) else 0
                verdict = "สอดคล้อง" if pct >= 50 else "ไม่สอดคล้อง"
                rows_data.append([x.get("name", ""), str(a), str(dgr), f"{pct:.2f}", verdict])
                m = x.get("name", "")
                short = m.split(":")[0].strip() if ":" in m else m[:12]
                labels.append(short)
                pcts.append(pct)
                if verdict == "สอดคล้อง":
                    goals_ok.append(short)
            head = ["เป้าหมายการพัฒนาที่ยั่งยืน", "สอดคล้อง / บรรลุ (คน)", "ไม่สอดคล้อง (คน)",
                    "ร้อยละที่สอดคล้อง", "ผลการประเมิน"]
            self._eval_table(rows_data, [2200, 740, 696, 698, 666], head)
            self._commentary(
                f"จากตารางที่ {tno} พบว่า ผู้ตอบแบบสอบถามประเมินว่าโครงการมีความสอดคล้องกับ"
                f"เป้าหมายการพัฒนาที่ยั่งยืน จำนวน {len(goals_ok)} เป้าหมาย ได้แก่ "
                + ", ".join(goals_ok))
            if eval_charts:
                cno += 1
                png = eval_charts.sdg_chart(labels, pcts)
                self._chart(png, cno, "ร้อยละความสอดคล้องของโครงการกับ SDGs")

        note = self.d.get("evalNote") or DEFAULT_NOTE
        self.add(p([r("หมายเหตุ", b=True), r(" " + note)], style=S2_WEB,
                   spacing={"before": "120", "after": "120"}, mark_b=True))
        if show_impact and impact.get("sroi"):
            self.add(p(r("การประเมินคุณค่าทางสังคม (SROI)", b=True), style=S2_WEB,
                       spacing={"before": "120", "after": "120"}, mark_b=True))
            self.add(p(r(impact["sroi"]), style=S2_WEB, spacing={"after": "120"}))
        if show_impact and impact.get("carbon"):
            self.add(p(r("การประเมินการปล่อยก๊าซเรือนกระจก (Low Carbon)", b=True), style=S2_WEB,
                       spacing={"before": "120", "after": "120"}, mark_b=True))
            self.add(p(r(impact["carbon"]), style=S2_WEB, spacing={"after": "120"}))
        self.add(empty(spacing={"after": "0", "line": "240", "lineRule": "auto"}))

    def sec_student_ids(self):
        if (self.d.get("sectionVisibility") or {}).get("studentCodes") is False:
            return
        groups = self.d.get("studentGroups", [])
        if not groups:
            return
        sp = {"after": "0", "line": "240", "lineRule": "auto"}
        self.add(p(r("17. รหัสนักศึกษาที่เข้าร่วม (ชั่วโมงกิจกรรม)", b=True), spacing=sp, mark_b=True))
        for g in groups:
            self.add(p(r(f"\t- {g.get('label', '')}", b=True), spacing=sp, mark_b=True))
            self.add(empty(spacing=sp))
            ids = [i for i in g.get("ids", []) if str(i).strip()]
            rows = [tr([tc([p(r("รหัสนักศึกษา"), spacing=sp)], w=2337) for _ in range(4)])]
            for i in range(0, len(ids), 4):
                chunk = ids[i:i + 4]
                cells = []
                for k in range(4):
                    txt = chunk[k] if k < len(chunk) else ""
                    cells.append(tc([p(r(str(txt)), spacing=sp)], w=2337))
                rows.append(tr(cells))
            self.add(tbl(["2337", "2337", "2338", "2338"], rows, w=0, wtype="auto", layout=None))
        self.add(empty(spacing=sp))

    def sec_problems(self):
        problems = self.d.get("problems") or []
        sp = {"after": "0", "line": "240", "lineRule": "auto"}
        self.add(p(r("18. ปัญหา/อุปสรรคจากการดำเนินกิจกรรมและแนวทางแก้ไข", b=True),
                   spacing=sp, mark_b=True))
        for pr in problems:
            self.add(p(r("\t" + pr.get("title", ""), b=True), spacing=sp, mark_b=True))
            self.add(p(r(pr.get("text", "")), jc="thaiDistribute", spacing=sp))

    def sec_suggestions(self):
        suggestions = [str(item).strip() for item in self.d.get("suggestions", []) if str(item).strip()]
        if not suggestions:
            return
        self.add(p(r("แนวทางแก้ไขและข้อเสนอแนะ", b=True), mark_b=True))
        self._num_list(suggestions, jc="thaiDistribute")

    def sec_signatures_sum(self):
        if self.sec_verified_signatures("19. หน้าลงนามและอนุมัติเล่มสรุปโครงการ"):
            return
        signers = list(self.d.get("signers", []))
        advisors = list(self.d.get("advisorSigners", []))
        self.add(empty(spacing={"after": "0"}))
        self.add(p(r("19. ลายมือชื่อผู้รับผิดชอบโครงการ", b=True),
                   spacing={"after": "0"}, mark_b=True))
        self.add(empty(spacing={"after": "0"}))
        tabs = [("center", "2340"), ("center", "7020")]
        pairs = [signers[i:i + 2] for i in range(0, len(signers), 2)]
        for pi, pair in enumerate(pairs):
            for _ in range(4 if pi else 1):
                self.add(empty())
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
            for _ in range(4):
                self.add(empty(jc="center"))
            self.add(p(r(f"( {adv.get('name', '')} )"), jc="center"))
            for key in ("line1", "line2"):
                if adv.get(key):
                    self.add(p(r(adv[key]), jc="center"))


def build_summary_docx(data: dict) -> bytes:
    return SummaryBuilder(data).build().to_bytes()


if __name__ == "__main__":
    import sys
    HERE = os.path.dirname(os.path.abspath(__file__))
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "sample_summary.json")
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "output", "summary.docx")
    with open(src, encoding="utf-8") as f:
        data = json.load(f)
    # เติมข้อมูลที่ใช้ร่วมกับเล่มโครงการจาก sample_data.json (จำลองปุ่ม "ดึงจากเล่มโครงการ")
    with open(os.path.join(HERE, "sample_data.json"), encoding="utf-8") as f:
        prop = json.load(f)
    for key in ("titleLines", "cover", "advisors", "sdgs", "objectives", "goal",
                "kpis", "participants", "datePlace", "sustainable", "signers",
                "advisorSigners"):
        data.setdefault(key, prop.get(key))
    blob = build_summary_docx(data)
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    with open(dst, "wb") as f:
        f.write(blob)
    print(f"wrote {dst} ({len(blob):,} bytes)")
