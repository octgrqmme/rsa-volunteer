# -*- coding: utf-8 -*-
"""อ่านไฟล์ .evalproj จากเว็บ "ระบบวิเคราะห์ผลประเมินโครงการ" (eval-analyzer)
→ โครงสร้างส่วนที่ 16 ของเล่มสรุป (คำนวณสูตรเดียวกับเว็บ: x̄, S.D.(n-1), ความถี่ 5→1,
แถวรวมแบบ pooled, SDG สอดคล้อง/ไม่สอดคล้อง, ข้อมูลทั่วไปจากคอลัมน์สถานะ)"""
import json
import math
import re

RATING_TEXT = {
    "มากที่สุด": 5, "ดีมาก": 5, "เห็นด้วยอย่างยิ่ง": 5, "พึงพอใจมากที่สุด": 5,
    "มาก": 4, "ดี": 4, "เห็นด้วย": 4, "พึงพอใจมาก": 4,
    "ปานกลาง": 3, "เฉย ๆ": 3, "เฉยๆ": 3, "พอใช้": 3,
    "น้อย": 2, "ไม่เห็นด้วย": 2, "ควรปรับปรุง": 1, "น้อยที่สุด": 1,
    "ไม่เห็นด้วยอย่างยิ่ง": 1, "แย่": 1,
}
RATING_CONTAINS = [
    ("ไม่เห็นด้วยอย่างยิ่ง", 1), ("เห็นด้วยอย่างยิ่ง", 5), ("ไม่เห็นด้วย", 2), ("เห็นด้วย", 4),
    ("มากที่สุด", 5), ("น้อยที่สุด", 1), ("ควรปรับปรุง", 1), ("ปรับปรุง", 1),
    ("ดีมาก", 5), ("ปานกลาง", 3), ("พอใช้", 3), ("มาก", 4), ("น้อย", 2), ("ดี", 4),
]


def parse_rating(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v) if 1 <= v <= 5 else None
    s = str(v).strip()
    if s in RATING_TEXT:
        return float(RATING_TEXT[s])
    m = re.match(r"^([1-5])(?:\s*[-–.(].*)?$", s)
    if m:
        return float(m.group(1))
    for word, score in RATING_CONTAINS:
        if word in s:
            return float(score)
    return None


def is_agree(s):
    return bool(re.search(r"(สอดคล้อง|บรรลุ)", s)) and "ไม่" not in s


def stats(vals):
    n = len(vals)
    freq = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    if not n:
        return {"n": 0, "mean": None, "sd": None, "freq": freq}
    for v in vals:
        freq[round(v)] = freq.get(round(v), 0) + 1
    mean = sum(vals) / n
    sd = math.sqrt(sum((v - mean) ** 2 for v in vals) / (n - 1)) if n > 1 else 0.0
    return {"n": n, "mean": mean, "sd": sd, "freq": freq}


def _dist_pct(freq, n):
    if not n:
        return [0, 0, 0, 0, 0]
    return [round(freq.get(k, 0) / n * 100, 2) for k in (5, 4, 3, 2, 1)]


def parse_evalproj(blob: bytes):
    try:
        obj = json.loads(blob.decode("utf-8"))
    except Exception as e:
        raise ValueError(f"ไฟล์ไม่ใช่ .evalproj ที่ถูกต้อง: {e}")
    if obj.get("kind") != "project" or not isinstance(obj.get("headers"), list) \
            or not isinstance(obj.get("rows"), list):
        raise ValueError("โครงสร้างไฟล์ .evalproj ไม่ถูกต้อง (ต้อง export จากเว็บวิเคราะห์ผลประเมิน)")

    headers = obj["headers"]
    rows = obj["rows"]
    col_types = obj.get("colTypes") or []
    warnings = []

    columns = []
    for i, h in enumerate(headers):
        meta = col_types[i] if i < len(col_types) else {}
        columns.append({
            "i": i, "header": str(h or ""),
            "type": meta.get("type") or "ignore",
            "group": meta.get("group"), "item": meta.get("item"),
            "noReport": bool(meta.get("noReport")),
        })
    if not col_types:
        warnings.append("ไฟล์ไม่มีการตั้งค่าคอลัมน์ — ระบบเดาชนิดคำถามเองแบบพื้นฐาน")
        for c in columns:
            vals = [str(r[c["i"]]).strip() for r in rows
                    if c["i"] < len(r) and str(r[c["i"]]).strip()]
            if not vals:
                continue
            if all(re.search(r"(สอดคล้อง|บรรลุ)", v) for v in vals):
                c["type"] = "sdg"
            elif sum(1 for v in vals if parse_rating(v) is not None) / len(vals) >= 0.9:
                c["type"] = "rating"
                m = re.match(r"^(.*?)\s*\[(.+)\]\s*$", c["header"])
                c["group"] = (m.group(1).strip() if m else "ผลการประเมิน") or "ผลการประเมิน"
                c["item"] = m.group(2).strip() if m else c["header"]
            elif len(set(vals)) <= 20:
                c["type"] = "categorical"

    def cell(r, i):
        return r[i] if i < len(r) else None

    # --- ตารางคะแนนรายด้าน ---
    rating_cols = [c for c in columns if c["type"] == "rating" and not c["noReport"]]
    group_names = []
    for c in rating_cols:
        g = c["group"] or "ผลการประเมิน"
        if g not in group_names:
            group_names.append(g)
    sections = []
    for gname in group_names:
        sec_rows, dists, pooled = [], [], []
        for c in [x for x in rating_cols if (x["group"] or "ผลการประเมิน") == gname]:
            vals = [v for v in (parse_rating(cell(r, c["i"])) for r in rows) if v is not None]
            if not vals:
                continue
            st = stats(vals)
            sec_rows.append({"item": c["item"] or c["header"],
                             "mean": round(st["mean"], 2), "sd": round(st["sd"], 2)})
            dists.append(_dist_pct(st["freq"], st["n"]))
            pooled.extend(vals)
        if not sec_rows:
            continue
        tot = stats(pooled)
        sections.append({
            "title": gname, "rows": sec_rows, "dist": dists,
            "totalMean": round(tot["mean"], 2), "totalSd": round(tot["sd"], 2),
        })

    # --- SDG ---
    sdg_rows = []
    for c in [x for x in columns if x["type"] == "sdg" and not x["noReport"]]:
        agree = n = 0
        for r in rows:
            v = str(cell(r, c["i"]) or "").strip()
            if not v:
                continue
            n += 1
            if is_agree(v):
                agree += 1
        sdg_rows.append({"name": c["header"], "agree": agree, "disagree": n - agree})

    # --- ข้อมูลทั่วไป (คอลัมน์สถานะ/ชุดแบบประเมิน) ---
    general = []
    stat_col = next((c for c in columns if c["type"] == "categorical"
                     and re.search(r"สถานะ|ชุดแบบประเมิน", c["header"])), None)
    if stat_col is None:
        stat_col = next((c for c in columns if c["type"] == "categorical"), None)
    if stat_col:
        freq = {}
        for r in rows:
            v = str(cell(r, stat_col["i"]) or "").strip()
            if v:
                freq[v] = freq.get(v, 0) + 1
        general = [{"label": k, "count": v}
                   for k, v in sorted(freq.items(), key=lambda kv: -kv[1])]

    return {
        "projectName": obj.get("projectName") or "",
        "respondents": len(rows),
        "respTarget": obj.get("respTarget"),
        "exportedBy": obj.get("exportedBy") or "",
        "general": general,
        "sections": sections,
        "sdgRows": sdg_rows,
        "warnings": warnings,
    }
