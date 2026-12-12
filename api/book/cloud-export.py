"""Authenticated DOCX generation for the hosted workspace.

Only saved Supabase drafts are rendered; the browser cannot supply document
content, signature images, or private photo paths.
"""
import hashlib
import json
import os
import re
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "lib" / "proposal-studio"))
from generator import build_docx  # noqa: E402
from generator_summary import build_summary_docx  # noqa: E402

SUPABASE_URL = os.environ.get("RSA46_SUPABASE_URL", "").rstrip("/")
PUBLISHABLE_KEY = os.environ.get("RSA46_SUPABASE_PUBLISHABLE_KEY", "")
TOKEN_PATTERN = re.compile(r"^Bearer ([A-Za-z0-9._-]{50,5000})$")
PHOTO_ID_PATTERN = re.compile(r"^[a-f0-9-]{36}$")
PHOTO_PATH_PATTERN = re.compile(r"^book/[a-fA-F0-9-]{36}\.(?:jpg|jpeg|png|webp)$")


class ExportError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


def supabase(path, token, binary=False, method="GET", body=None):
    headers = {"apikey": PUBLISHABLE_KEY, "Authorization": f"Bearer {token}"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    request = Request(SUPABASE_URL + path, data=body, method=method, headers=headers)
    try:
        with urlopen(request, timeout=15) as response:
            content = response.read(9 * 1024 * 1024 + 1)
    except HTTPError as exc:
        raise ExportError(403 if exc.code in (401, 403, 404) else 502, "ไม่มีสิทธิ์อ่านข้อมูลเล่ม") from exc
    except URLError as exc:
        raise ExportError(503, "เชื่อมต่อฐานข้อมูลไม่สำเร็จ") from exc
    if len(content) > 9 * 1024 * 1024:
        raise ExportError(413, "ภาพหรือข้อมูลเล่มใหญ่เกินกำหนด")
    return content if binary else json.loads(content)


def record(kind, identifier, token):
    filters = {"select": "version,value", "kind": f"eq.{kind}", "id": f"eq.{identifier}"}
    query = urlencode(filters)
    rows = supabase("/rest/v1/rsa46_records?" + query, token)
    if len(rows) != 1:
        raise ExportError(403, "ยังไม่มีสิทธิ์อ่านแบบร่างเล่ม")
    return rows[0]


def signed_slots(book, version, digest, token):
    slot_filters = {"select": "id,book_kind,slot_kind,position,signer_user_id,display_name,position_title", "book_kind": f"eq.{book}", "order": "position.asc"}
    slot_query = urlencode(slot_filters)
    slots = supabase("/rest/v1/rsa46_approval_slots?" + slot_query, token)
    if not slots:
        return []
    approval_filters = {"select": "slot_id,draft_version,draft_sha256,signer_user_id,display_name,position_title,signature_png,approved_at", "book_kind": f"eq.{book}", "draft_version": f"lte.{version}", "revoked_at": "is.null", "order": "draft_version.desc,approved_at.desc"}
    approval_query = urlencode(approval_filters)
    approvals = supabase("/rest/v1/rsa46_approvals?" + approval_query, token)
    result = []
    for slot in slots:
        approved = next((item for item in approvals if item["slot_id"] == slot["id"]
                         and item["signer_user_id"] == slot["signer_user_id"]
                         and item["display_name"] == slot["display_name"]
                         and item["position_title"] == slot["position_title"]
                         and (item["draft_version"] < version or item["draft_sha256"] == digest)), None)
        date = ""
        if approved:
            stamp = datetime.fromisoformat(approved["approved_at"].replace("Z", "+00:00")).astimezone(ZoneInfo("Asia/Bangkok"))
            date = f"{stamp.year:04d}.{stamp.month:02d}.{stamp.day:02d} {stamp.hour:02d}:{stamp.minute:02d}:{stamp.second:02d} +07:00"
        result.append({"kind": slot["slot_kind"], "position": slot["position"],
                       "displayName": slot["display_name"], "positionTitle": slot["position_title"],
                       "signaturePng": approved["signature_png"] if approved else "", "approvedAt": date,
                       "signedVersion": approved["draft_version"] if approved else None, "currentVersion": version})
    return result


def proposal_photo_ids(payload):
    activities = payload.get("activityDetails") or []
    if not isinstance(activities, list):
        raise ExportError(400, "รายการกิจกรรมในเล่มไม่ถูกต้อง")
    photos = []
    for activity in activities:
        if not isinstance(activity, dict) or not isinstance(activity.get("imageRows") or [], list):
            raise ExportError(400, "รายการภาพในเล่มไม่ถูกต้อง")
        for row in activity.get("imageRows") or []:
            if not isinstance(row, dict):
                raise ExportError(400, "รายการภาพในเล่มไม่ถูกต้อง")
            if row.get("kind") == "table":
                continue
            if str(row.get("columns")) not in ("1", "2") or not isinstance(row.get("photos"), list):
                raise ExportError(400, "รายการภาพในเล่มไม่ถูกต้อง")
            photos.extend(identifier for identifier in row["photos"][:int(row["columns"])] if identifier)
    return list(dict.fromkeys(photos))


def photo_path_allowed(identifier, storage_path):
    if not isinstance(storage_path, str):
        return False
    return bool(PHOTO_PATH_PATTERN.fullmatch(storage_path) and storage_path.startswith(f"book/{identifier}."))


def download_photos(photos, token, directory, book):
    query = urlencode({"select": "id,storage_path,mime", "id": "in.(" + ",".join(photos) + ")"})
    rows = supabase("/rest/v1/rsa46_photos?" + query, token)
    by_id = {row["id"]: row for row in rows}
    for identifier in photos:
        row = by_id.get(identifier)
        if (not row or not photo_path_allowed(identifier, row["storage_path"])
                or (book == "proposal" and row["mime"] not in ("image/jpeg", "image/png"))):
            raise ExportError(403, "ไม่มีสิทธิ์อ่านภาพกิจกรรม")

    def download(identifier):
        row = by_id[identifier]
        remote = "/storage/v1/object/authenticated/rsa46-private/" + "/".join(quote(part, safe="") for part in row["storage_path"].split("/"))
        content = supabase(remote, token, binary=True)
        if len(content) > 8 * 1024 * 1024:
            raise ExportError(413, "ภาพใหญ่เกิน 8 MB")
        path = Path(directory) / (identifier + Path(row["storage_path"]).suffix)
        path.write_bytes(content)
        return str(path)

    with ThreadPoolExecutor(max_workers=8) as executor:
        return list(executor.map(download, photos))


def compact_summary_photos(paths, directory):
    compact = []
    for index, source in enumerate(paths):
        with Image.open(source) as image:
            if image.width * image.height > 25_000_000:
                raise ExportError(413, "ภาพมีขนาดพิกเซลใหญ่เกินไป")
            image = ImageOps.exif_transpose(image)
            image.thumbnail((800, 800))
            if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                white = Image.new("RGB", image.size, "white")
                white.paste(image, mask=image.getchannel("A"))
                image = white
            else:
                image = image.convert("RGB")
            path = Path(directory) / f"summary-{index:02d}.jpg"
            image.save(path, "JPEG", quality=48, optimize=True)
            compact.append(str(path))
    return compact


def merge_summary_fields(payload, proposal):
    merged = dict(payload)
    for key in ("titleLines", "cover", "advisors", "sdgs", "objectives", "goal", "kpis", "participants", "datePlace", "sustainable", "signers", "advisorSigners"):
        if key in ("cover", "sdgs") and key in merged:
            continue
        if merged.get(key) in (None, "", []):
            merged[key] = proposal.get(key)
    if isinstance(merged.get("cover"), dict) and isinstance(proposal.get("cover"), dict):
        merged["cover"] = {**proposal["cover"], **merged["cover"]}
    return merged


def make_document(book, version, token):
    proposal_record = record("bookDrafts", "rsa-proposal", token)
    draft = proposal_record if book == "proposal" else record("summaryDrafts", "rsa-summary", token)
    if draft["version"] != version:
        raise ExportError(409, "แบบร่างเปลี่ยนไปแล้ว กรุณาโหลดข้อมูลล่าสุด")
    proposal = json.loads(proposal_record["value"]["payloadJson"])
    payload_json = draft["value"]["payloadJson"]
    payload = json.loads(payload_json)
    payload.pop("_rsaSignedSlots", None)
    payload.pop("_rsaPhotoPaths", None)
    digest = hashlib.sha256(payload_json.encode("utf-8")).hexdigest()
    slots = signed_slots(book, version, digest, token)
    if slots:
        payload["_rsaSignedSlots"] = slots
    if book == "summary":
        payload = merge_summary_fields(payload, proposal)
    if book == "proposal":
        photos = proposal_photo_ids(payload)
    else:
        photos = payload.get("photos") or []
    if not isinstance(photos, list) or len(photos) > (40 if book == "summary" else 30):
        raise ExportError(400, "รายการภาพในเล่มไม่ถูกต้อง")
    with tempfile.TemporaryDirectory(prefix="rsa46-book-") as directory:
        for identifier in photos:
            if not isinstance(identifier, str) or not PHOTO_ID_PATTERN.fullmatch(identifier):
                raise ExportError(400, "รหัสภาพไม่ถูกต้อง")
        paths = download_photos(photos, token, directory, book) if photos else []
        if book == "proposal":
            payload["_rsaPhotoPaths"] = dict(zip(photos, paths))
            return build_docx(payload)
        payload["photos"] = compact_summary_photos(paths, directory)
        return build_summary_docx(payload)


class handler(BaseHTTPRequestHandler):
    def send_json(self, status, message):
        payload = json.dumps({"error": message}, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        try:
            if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", SUPABASE_URL) or not PUBLISHABLE_KEY.startswith("sb_publishable_"):
                raise ExportError(503, "ระบบส่งออกเล่มยังไม่ตั้งค่า")
            match = TOKEN_PATTERN.fullmatch(self.headers.get("Authorization", ""))
            if not match:
                raise ExportError(401, "กรุณาเข้าสู่ระบบก่อนสร้างเล่ม")
            length = int(self.headers.get("Content-Length", "0"))
            if length < 2 or length > 4096 or self.headers.get("Content-Type", "").split(";")[0] != "application/json":
                raise ExportError(400, "คำขอสร้างเล่มไม่ถูกต้อง")
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict) or set(data) - {"book", "version", "format"}:
                raise ExportError(400, "คำขอสร้างเล่มไม่ถูกต้อง")
            book, version, output_format = data.get("book"), data.get("version"), data.get("format")
            if book not in ("proposal", "summary") or type(version) is not int or version < 1 or output_format not in ("docx", "pdf"):
                raise ExportError(400, "ชนิดเล่มหรือรูปแบบไฟล์ไม่ถูกต้อง")
            if output_format == "pdf":
                raise ExportError(501, "การสร้าง PDF บนเว็บออนไลน์ยังไม่พร้อม กรุณาดาวน์โหลด DOCX แล้วบันทึกเป็น PDF ชั่วคราว")
            token = match.group(1)
            role = supabase("/rest/v1/rpc/rsa46_join", token, method="POST", body=b"{}")
            if role not in ("owner", "lead", "member", "finance", "viewer", "advisor"):
                raise ExportError(403, "บัญชีนี้ยังไม่ได้รับอนุมัติ")
            output = make_document(book, version, token)
            if len(output) > 4 * 1024 * 1024:
                raise ExportError(413, "เล่มใหญ่เกินขนาดส่งออกออนไลน์")
            self.send_response(200)
            self.send_header("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
            self.send_header("Content-Disposition", f'attachment; filename="R-SA-Sci46-{book}-draft.docx"')
            self.send_header("Cache-Control", "private, no-store")
            self.send_header("Content-Length", str(len(output)))
            self.end_headers()
            self.wfile.write(output)
        except ExportError as exc:
            self.send_json(exc.status, str(exc))
        except (ValueError, KeyError, TypeError, json.JSONDecodeError):
            self.send_json(422, "ข้อมูลแบบร่างไม่ถูกต้อง")
        except Exception:
            self.send_json(500, "สร้างเล่มไม่สำเร็จ กรุณาแจ้งเจ้าของระบบ")
