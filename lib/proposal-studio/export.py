"""Stdin JSON -> stdout DOCX; reusable SAMO template, no storage/auth imports."""
import json
import sys
from generator import build_docx

try:
    raw = sys.stdin.buffer.read(100_001)
    if len(raw) > 100_000:
        raise ValueError("payload limit")
    payload = json.loads(raw)
    if not isinstance(payload, dict) or not isinstance(payload.get('titleLines'), list):
        raise ValueError("invalid proposal")
    sys.stdout.buffer.write(build_docx(payload))
except Exception:
    print('INVALID_PROPOSAL', file=sys.stderr)
    sys.exit(1)
