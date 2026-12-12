"""Mechanically extract non-budget proposal content from the supplied DOCX.

Run only when intentionally refreshing the local source snapshot. Budget
tables are deliberately excluded: the project book owns its existing budget.
"""
from docx import Document
from pathlib import Path
import json

import sys
source = Path(sys.argv[1])
target = Path(__file__).resolve().parents[1] / 'data' / 'project-document-2.2.json'
document = Document(source)
paragraphs = document.paragraphs

def para(index):
    return paragraphs[index].text.strip()

def rows(table_index):
    return [
        {'time': row.cells[0].text.strip(), 'activity': row.cells[1].text.strip()}
        for row in document.tables[table_index].rows[1:]
        if row.cells[1].text.strip()
    ]

data = {
    'sourceLabel': 'DOCX',
    'title': para(0),
    'subtitle': para(1),
    'responsibleLines': [para(7)],
    'advisors': [],
    'rationale': [para(index).replace('26 ตุลาคม – 1 พฤศจิกายน 2569', '28 ตุลาคม – 3 พฤศจิกายน 2569').replace('ส่วนบนของฟอร์มส่วนล่างของฟอร์ม', '') for index in (14, 15, 16)],
    'sdgs': [{'goal': goal, 'desc': para(index)} for goal, index in ((2,20),(3,22),(4,24),(11,26),(15,28),(17,30))],
    'objectives': [para(index) for index in range(33,37)],
    'kpis': [para(index) for index in range(40,46)],
    'participants': [para(index).replace('จำนวนว', 'จำนวน') for index in range(47,53)],
    'committee': [{'name': para(index).split('\t')[0].strip(), 'role': para(index).split('\t')[-1].strip()} for index in range(56,78)],
    'activities': [{'title': para(title), 'description': para(description)} for title, description in ((80,81),(82,83),(84,85),(86,87),(89,90),(91,92),(93,94))],
    'scheduleSourceDates': ['2026-10-28','2026-10-29','2026-10-30','2026-10-31','2026-11-01','2026-11-02','2026-11-03'],
    'scheduleRows': [rows(index) for index in range(1,8)],
    'plan': [{'date': row.cells[0].text.strip(), 'activity': row.cells[1].text.strip(), 'owner': row.cells[2].text.strip()} for row in document.tables[8].rows[1:]],
    'expected': [para(index) for index in (148,149,150,152,153)],
    'evaluation': [para(index) for index in (156,157,158,159)],
    'problems': [row.cells[0].text.strip() for row in document.tables[20].rows[1:]],
    'solutions': [row.cells[1].text.strip() for row in document.tables[20].rows[1:]],
    'signers': [{'name': para(index).split('\t')[0].strip(), 'line1': '', 'line2': 'ผู้รับผิดชอบโครงการ'} for index in range(56,62)],
    'advisorSigners': [],
    'presidentSigner': '',
    'budgetIntentionallyExcluded': True,
}
target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'{target}: {len(data["scheduleRows"])} days; budget excluded')
