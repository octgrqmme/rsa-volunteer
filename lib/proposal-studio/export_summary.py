"""Stdin JSON -> stdout DOCX using the user's SAMO summary template."""
import json
import os
import sys

from generator_summary import build_summary_docx

try:
    raw = sys.stdin.buffer.read(100_001)
    if len(raw) > 100_000:
        raise ValueError("payload limit")
    payload = json.loads(raw)
    if not isinstance(payload, dict) or not isinstance(payload.get('titleLines'), list):
        raise ValueError("invalid summary")
    # Only the server can resolve private photo IDs to paths. Reject any path
    # outside its dedicated upload directory, even if a future caller is buggy.
    root = os.environ.get('RSA_BOOK_PHOTO_DIR', '')
    photos = payload.get('photos') or []
    if not isinstance(photos, list) or len(photos) > 40:
        raise ValueError('invalid photos')
    if photos:
        if not root:
            raise ValueError('photo directory unavailable')
        root = os.path.realpath(root)
        for path in photos:
            if not isinstance(path, str) or os.path.commonpath([root, os.path.realpath(path)]) != root or not os.path.isfile(path) or os.path.getsize(path) > 8*1024*1024:
                raise ValueError('unsafe photo path')
    sys.stdout.buffer.write(build_summary_docx(payload))
except Exception:
    print('INVALID_SUMMARY', file=sys.stderr)
    sys.exit(1)
