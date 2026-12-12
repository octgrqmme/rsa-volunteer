import json
import os
import re
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "lib" / "proposal-studio"))
from budget_excel import parse_budget_xlsx  # noqa: E402
from eval_excel import parse_eval_xlsx  # noqa: E402
from evalproj import parse_evalproj  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def respond(self, status, value):
        output = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(output)))
        self.end_headers()
        self.wfile.write(output)

    def do_POST(self):
        token = re.fullmatch(r"Bearer ([A-Za-z0-9._-]{50,5000})", self.headers.get("Authorization", ""))
        if not token:
            return self.respond(401, {"error": "กรุณาเข้าสู่ระบบ"})
        url = os.environ.get("RSA46_SUPABASE_URL", "").rstrip("/")
        key = os.environ.get("RSA46_SUPABASE_PUBLISHABLE_KEY", "")
        if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", url) or not key.startswith("sb_publishable_"):
            return self.respond(503, {"error": "ระบบนำเข้ายังไม่ตั้งค่า"})
        auth = Request(url + "/rest/v1/rpc/rsa46_join", data=b"{}", method="POST", headers={"apikey": key, "Authorization": self.headers["Authorization"], "Content-Type": "application/json"})
        try:
            with urlopen(auth, timeout=10) as response:
                role = json.load(response)
            if role not in ("owner", "lead", "member", "finance", "viewer"):
                return self.respond(403, {"error": "บัญชียังไม่ได้รับอนุมัติ"})
        except (HTTPError, URLError, ValueError):
            return self.respond(403, {"error": "ตรวจสอบสิทธิ์ไม่สำเร็จ"})
        kind = parse_qs(urlparse(self.path).query).get("type", [""])[0]
        length = int(self.headers.get("Content-Length", "0"))
        mime = self.headers.get("Content-Type", "").split(";")[0].lower()
        if kind not in ("budget", "evaluation", "evalproj") or length < 1 or length > 5 * 1024 * 1024:
            return self.respond(400, {"error": "ชนิดหรือขนาดไฟล์ไม่ถูกต้อง"})
        if kind == "evalproj" and mime not in ("application/json", "application/octet-stream"):
            return self.respond(415, {"error": "ชนิดไฟล์ไม่ถูกต้อง"})
        if kind != "evalproj" and mime not in ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream"):
            return self.respond(415, {"error": "ชนิดไฟล์ไม่ถูกต้อง"})
        try:
            content = self.rfile.read(length)
            result = {"budget": parse_budget_xlsx, "evaluation": parse_eval_xlsx, "evalproj": parse_evalproj}[kind](content)
            self.respond(200, result)
        except Exception as exc:
            self.respond(422, {"error": str(exc)[:300]})
