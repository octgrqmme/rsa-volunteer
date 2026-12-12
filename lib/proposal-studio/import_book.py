"""Bounded stdin Excel/evalproj parser from the original SAMO Proposal Studio."""
import json
import sys

from budget_excel import parse_budget_xlsx
from eval_excel import parse_eval_xlsx, build_template
from evalproj import parse_evalproj

mode = sys.argv[1] if len(sys.argv) > 1 else ''
try:
    if mode == 'template-evaluation':
        sys.stdout.buffer.write(build_template())
    else:
        raw = sys.stdin.buffer.read(5 * 1024 * 1024 + 1)
        if len(raw) > 5 * 1024 * 1024:
            raise ValueError('ไฟล์เกิน 5 MB')
        if mode == 'budget':
            result = parse_budget_xlsx(raw)
        elif mode == 'evaluation':
            result = parse_eval_xlsx(raw)
        elif mode == 'evalproj':
            result = parse_evalproj(raw)
        else:
            raise ValueError('ไม่รู้จักรูปแบบไฟล์')
        sys.stdout.write(json.dumps(result, ensure_ascii=False))
except Exception as error:
    print(str(error)[:300], file=sys.stderr)
    sys.exit(1)
