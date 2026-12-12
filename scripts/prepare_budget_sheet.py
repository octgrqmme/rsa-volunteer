#!/usr/bin/env python3
"""Normalize the six side-by-side budget tables in the supplied Google Sheet export.

The source workbook is read only. This creates a reviewable JSON snapshot and SQL
preview/import scripts; it never changes the Google Sheet or the project book.
"""

import json
import os
import sys
from pathlib import Path

from openpyxl import load_workbook


SHEET_URL = os.getenv("BUDGET_SHEET_URL", "")
ROOT = Path(__file__).resolve().parents[1]
SECTIONS = [
    ("construction", "ก่อสร้างและบำเพ็ญ", 2, range(11, 44)),
    ("academic", "สื่อวิชาการ", 9, range(10, 27)),
    ("welfare", "สวัสดิการ อาหาร และพยาบาล", 16, range(11, 28)),
    ("community", "ค่าวิทยากรกิจกรรมชุมชนสัมพันธ์", 23, range(10, 12)),
    ("drivers", "เงินช่วยเหลือและค่าใช้จ่ายพนักงานขับรถ", 23, range(16, 20)),
    ("transport", "น้ำมันเชื้อเพลิงและค่าล้างรถ", 23, range(24, 28)),
]
EXPECTED_COUNTS = [33, 17, 16, 2, 4, 4]
EXPECTED_TOTALS = json.loads(os.getenv("BUDGET_SECTION_TOTALS", "[]"))


def number(value):
    if value is None or str(value).strip() in ("", "-"):
        return None
    result = float(str(value).replace(",", ""))
    return int(result) if result.is_integer() else result


def sql_literal(value):
    return "'" + value.replace("'", "''") + "'"


def normalize(path):
    if len(EXPECTED_TOTALS) != len(SECTIONS) or not all(type(v) is int and v >= 0 for v in EXPECTED_TOTALS):
        raise ValueError("Set BUDGET_SECTION_TOTALS to six reviewed integer totals in JSON")
    wb = load_workbook(path, data_only=True, read_only=True)
    ws = wb["งบประมาณ"]
    items = []
    for (code, category, col, rows), expected_count, expected_total in zip(
        SECTIONS, EXPECTED_COUNTS, EXPECTED_TOTALS
    ):
        section = []
        for row in rows:
            number_cell = number(ws.cell(row, col).value)
            title = ws.cell(row, col + 1).value
            if number_cell is None or not title:
                continue
            if not isinstance(number_cell, int):
                raise ValueError(f"Unexpected item index at {code}:{row}")
            planned = number(ws.cell(row, col + 5).value)
            if planned is None and not (code == "welfare" and row == 26):
                raise ValueError(f"Missing budget at {code}:{row}")
            section.append(
                {
                    "sourceKey": f"sheet-20261001-{code}-{row}",
                    "sourceRow": row,
                    "sourceCode": code,
                    "title": " ".join(str(title).split()),
                    "category": category,
                    "quantity": number(ws.cell(row, col + 2).value),
                    "unit": str(ws.cell(row, col + 3).value or "").strip(),
                    "unitPrice": number(ws.cell(row, col + 4).value),
                    "planned": planned,
                }
            )
        total = sum(item["planned"] or 0 for item in section)
        if len(section) != expected_count or total != expected_total:
            raise ValueError(f"Source changed at {code}: {len(section)} rows, {total} baht")
        items += section
    if len(items) != 76 or sum(item["planned"] or 0 for item in items) != sum(EXPECTED_TOTALS):
        raise ValueError("Source total no longer matches the reviewed 76 items")
    return items


def source_cte(items):
    body = sql_literal(json.dumps(items, ensure_ascii=False, separators=(",", ":")))
    return f"""with source as (
  select * from jsonb_to_recordset({body}::jsonb) as s(
    \"sourceKey\" text, \"sourceRow\" integer, \"sourceCode\" text,
    title text, category text, quantity numeric, unit text,
    \"unitPrice\" numeric, planned numeric
  )
), existing as (
  select r.id, r.version, r.value,
    regexp_replace(lower(trim(replace(replace(replace(r.value->>'title',
      'ใบตัดเหล็กหินเจียร','ใบตัดเหล็กเครื่องเจียร'),
      'เกรียงโป๊ว','เกรียงโปีว'),
      'คีมเอนกประสงค์','คีมอเนกประสงค์'))), '\\s+', ' ', 'g') as match_title
  from public.rsa46_records r where r.kind='budget'
), matched as (
  select s.*, e.id as existing_id, e.version as existing_version,
    row_number() over (partition by s.\"sourceKey\" order by e.id) as source_match_rank,
    row_number() over (partition by e.id order by s.\"sourceKey\") as existing_match_rank
  from source s left join existing e on e.match_title=regexp_replace(lower(trim(s.title)), '\\s+', ' ', 'g')
)
"""


def preview_sql(items):
    return "-- Read-only reconciliation. Review unmatched old rows before importing.\n" + source_cte(items) + """
select 'source-summary' as section, null::text as title,
  count(*)::text as detail, sum(coalesce(planned,0))::text as amount
from source
union all
select 'unmatched-old', e.value->>'title', e.id,
  coalesce(e.value->>'planned','null')
from existing e where not exists (select 1 from matched m where m.existing_id=e.id)
union all
select 'duplicate-match', m.title, m.existing_id,
  coalesce(m.planned::text,'null')
from matched m where m.existing_id is not null
  and (m.source_match_rank>1 or m.existing_match_rank>1)
order by section, title;
"""


def import_sql(items):
    return """-- Project main budget only; never changes proposal/summary book budget.
-- Run preview first. This migration is idempotent and keeps audit history.
-- Existing BEFORE values are retained by rsa46_audit_record on every update.
begin;
""" + source_cte(items) + """select 1/(
  case when exists(select 1 from matched where existing_id is not null
    and (source_match_rank>1 or existing_match_rank>1)) then 0 else 1 end
) as unambiguous_match;

-- Each source row updates one prior item (by normalized name) or inserts a new one.
""" + source_cte(items) + """
update public.rsa46_records r
set updated_by=null, version=r.version+1,
    value=(r.value - 'sourceUrl') || jsonb_build_object(
      'version',r.version+1,'title',m.title,'category',m.category,
      'quantity',m.quantity,'unit',m.unit,'unitPrice',m.\"unitPrice\",
      'planned',m.planned,'sourceSheetUrl',""" + sql_literal(SHEET_URL) + """,
      'sourceSheetRow',m.\"sourceRow\",
      'notes',case when r.value ? 'sourceUrl' then '' else coalesce(r.value->>'notes','') end
    )
from matched m
where r.kind='budget' and r.id=m.existing_id
  and m.source_match_rank=1 and m.existing_match_rank=1
  and (r.value->>'sourceSheetRow' is distinct from m.\"sourceRow\"::text
       or r.value->>'planned' is distinct from m.planned::text
       or r.value->>'title' is distinct from m.title
       or r.value->>'category' is distinct from m.category
       or r.value->>'quantity' is distinct from m.quantity::text
       or r.value->>'unit' is distinct from m.unit
       or r.value->>'unitPrice' is distinct from m.\"unitPrice\"::text
       or r.value ? 'sourceUrl');

""" + source_cte(items) + """
insert into public.rsa46_records(kind,id,version,value,updated_by)
select 'budget',m.\"sourceKey\",1,
  jsonb_build_object('id',m.\"sourceKey\",'version',1,'title',m.title,
    'category',m.category,'quantity',m.quantity,'unit',m.unit,
    'unitPrice',m.\"unitPrice\",'planned',m.planned,'actual',null,
    'status','วางแผน','notes','','sourceSheetUrl',""" + sql_literal(SHEET_URL) + """,
    'sourceSheetRow',m.\"sourceRow\"),null
from matched m where m.existing_id is null
on conflict (kind,id) do nothing;

-- Keep old records and audit trail; exclude obsolete rows from the active plan.
""" + source_cte(items) + """
update public.rsa46_records r
set updated_by=null, version=r.version+1,
    value=r.value || jsonb_build_object('version',r.version+1,
      'status','ยกเลิก','notes',concat_ws(' · ',nullif(r.value->>'notes',''),
        'แทนที่ด้วยงบล่าสุดจากชีท 1 ต.ค. 2569'))
where r.kind='budget' and coalesce(r.value->>'status','')<>'ยกเลิก'
  and not exists(select 1 from matched m where m.existing_id=r.id)
  and not exists(select 1 from matched m where m.\"sourceKey\"=r.id);

do $$
declare v_count integer; v_total numeric;
begin
  select count(*),sum(coalesce((value->>'planned')::numeric,0))
    into v_count,v_total from public.rsa46_records
    where kind='budget' and value->>'status'<>'ยกเลิก';
  if v_count<>76 or v_total<>""" + str(sum(EXPECTED_TOTALS)) + """ then
    raise exception 'budget import failed verification: % items, % baht',v_count,v_total;
  end if;
end $$;

commit;
"""


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: prepare_budget_sheet.py exported-sheet.xlsx")
    items = normalize(Path(sys.argv[1]))
    (ROOT / "data/budget-sheet-2026-10-01.json").write_text(
        json.dumps({"source": SHEET_URL, "items": items}, ensure_ascii=False, indent=2) + "\n"
    )
    (ROOT / "supabase/budget-sheet-preview-2026-10-01.sql").write_text(preview_sql(items))
    sql = import_sql(items)
    (ROOT / "supabase/budget-sheet-import-2026-10-01.sql").write_text(sql)
    print(json.dumps({"items": len(items), "total": sum(i["planned"] or 0 for i in items)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
