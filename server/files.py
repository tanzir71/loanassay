"""Private intake. Store only opaque identifiers on disk and never serve files as HTML."""

import csv
import hashlib
import io
import os
import re
import secrets
import shutil
import socket
import struct
import threading
import time
import zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import quote

import openpyxl
import pdfplumber
import pypdfium2
import pytesseract
import zxingcpp
from fastapi import APIRouter, HTTPException, Request, Response, UploadFile
from PIL import Image
from pillow_heif import register_heif_opener

from .access import config
from .cases import Facility, Party, attach, closed, find, save, seal, unseal
from .store import (
    audit,
    can,
    cipher,
    digest,
    directory,
    now,
    require,
    transaction,
    user,
)

api = APIRouter(prefix="/api")
pdf_lock = threading.Lock()
MB = 1024 * 1024
register_heif_opener()
Image.MAX_IMAGE_PIXELS = 24000000
TAGS = {
    "Trade licence": "trade licen[cs]e|ট্রেড লাইসেন্স",
    "CIB report": r"\bcib\b|credit information bureau",
    "Bank statement": "bank statement|account statement|opening balance|ব্যাংক স্টেটমেন্ট",
    "Audited financials": "audit(ed|or)|balance sheet",
    "e-TIN": r"e.?tin|taxpayer identification",
    "NID": r"\bnid\b|national id|জাতীয় পরিচয়পত্র",
    "Land papers": "khatian|land record|খতিয়ান",
    "Rent agreement": "rent agreement|tenancy",
    "RJSC documents": "rjsc|incorporation",
    "BIN / VAT": "vat certificate",
    "Partnership deed": "partnership deed",
}
NUMBERS = {
    "amount": r"loan amount|amount requested|ঋণের পরিমাণ",
    "turnover": r"turnover|annual revenue",
    "tax": "taxable income",
    "net": "net operating income",
    "debt": "debt service",
    "collateral": "collateral value",
}
DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


def scan(raw):
    host = os.getenv("CLAMD_HOST")
    if not host:
        require(
            os.getenv("REQUIRE_SCAN", "0") != "1", "Malware scanner not configured", 503
        )
        return "Not configured"
    try:
        with socket.create_connection((host, 3310), timeout=25) as sock:
            sock.sendall(b"zINSTREAM\0")
            for i in range(0, len(raw), 65536):
                part = raw[i : i + 65536]
                sock.sendall(struct.pack(">I", len(part)) + part)
            sock.sendall(b"\0" * 4)
            require(
                sock.recv(512).rstrip(b"\0\n") == b"stream: OK",
                "File blocked by scanner",
                422,
            )
        return "Clean"
    except OSError:
        require(False, "Malware scanner unavailable", 503)


def fields(text):
    text = text.translate(DIGITS)
    out = {}
    for k, pattern in {
        "name": "business name|applicant name|trade name|প্রতিষ্ঠানের নাম",
        "tin": r"e.?tin|tin|টিআইএন",
        "nid": r"owner nid|nid|national id|জাতীয় পরিচয়পত্র",
        "legal": "legal form",
        "external": "application id",
        "branch": "branch code",
        "code": "cib class|classification",
        "product": "product",
        "date": "report date|issue date",
        **NUMBERS,
    }.items():
        m = re.search(r"(?im)^(?:" + pattern + r")\s*[:=]\s*([^\r\n]{1,120})", text)
        if not m:
            continue
        v = m[1].strip()
        if k in NUMBERS:
            number = re.search(r"-?[\d,]+(?:\.\d+)?", v)
            if not number:
                continue
            try:
                v = float(number[0].replace(",", ""))
            except ValueError:
                continue
            if abs(v) > 10**14:
                continue
        if k in ("tin", "nid"):
            v = re.sub(r"[ -]", "", v)
        out[k] = v
    return out


def inspect(file, text, page_count, signals, reader, folder):
    normalized = re.sub(r"[\u200b\u202a-\u202e\ufeff]", "", text).translate(DIGITS)
    values = fields(normalized)
    candidates = (normalized[:1500], file.replace("_", " ").replace("-", " "))
    kind = next(
        (
            k
            for s in candidates
            for k, pattern in TAGS.items()
            if re.search(pattern, s, re.I)
        ),
        "Other",
    )
    flows = []
    previous = None
    # A statement must explicitly identify the column order. Never guess reversed debit/credit columns.
    table = re.search(
        r"(?im)^date[,|\s]+debit[,|\s]+credit[,|\s]+balance\s*$", normalized
    )
    if table:
        kind = "Bank statement"
        for line in normalized[table.end() :].splitlines():
            row = re.split(r"[,|\s]+", line.strip())
            if len(row) != 4 or not re.fullmatch(r"[\d/-]{6,10}", row[0]):
                continue
            if not all(re.fullmatch(r"-?\d{1,14}(\.\d{1,2})?", n) for n in row[1:]):
                continue
            debit, credit, balance = map(float, row[1:])
            if previous is not None and abs(previous + credit - debit - balance) > 0.01:
                signals.append(
                    [
                        "content.balance_break",
                        "Critical",
                        f"Balance does not reconcile · {row[0]}",
                    ]
                )
            previous = balance
            flows.append(
                dict(month=row[0], debit=debit, credit=credit, balance=balance)
            )
    date = 0
    if "date" in values:
        for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
            try:
                date = int(time.mktime(time.strptime(values["date"], fmt)))
                break
            except ValueError:
                pass
    party = None
    if kind == "CIB report" and values.get("code") in [
        "UC",
        "SMA",
        "SS",
        "DF",
        "BL",
        "BLW",
    ]:
        facilities = []
        # Only accept an explicitly labelled lakh table. Other layouts need an officer.
        for line in normalized.splitlines():
            if not line.casefold().startswith("facility (lakh):"):
                continue
            try:
                kind, lender, limit, balance, overdue, code, *history = [
                    v.strip() for v in line.split(":", 1)[1].split("|")
                ]
                months = history[0].strip().upper().split() if history else []
                if any(k not in ["UC", "SMA", "SS", "DF", "BL", "BLW"] for k in months):
                    raise ValueError()
                facilities.append(
                    Facility(
                        kind=kind,
                        lender=lender,
                        limit=limit,
                        outstanding=balance,
                        overdue=overdue,
                        code=code.upper(),
                        history=months,
                    )
                )
            except ValueError:
                signals.append(["cib.table", "Medium", "Check a facility row manually"])
        party = Party(
            facilities=facilities[:200],
            name=values.get("name") or "Applicant",
            type="Applicant",
            code=values["code"],
            date=date,
        ).model_dump()
    if not normalized.strip():
        signals.append(["read.manual", "Medium", "No readable text. Review manually."])
    if kind == "Other":
        signals.append(["type.unknown", "Medium", "Choose document type"])
    score = max(
        0,
        100
        - sum({"Critical": 55, "High": 25, "Medium": 10}.get(s[1], 5) for s in signals),
    )
    return dict(
        file=file,
        folder=folder,
        kind=kind,
        pages=page_count,
        reader=reader,
        fields=values,
        party=party,
        verified="Pending",
        date=date,
        signals=signals[:100],
        flows=flows[:500],
        text=normalized[:30000],
        score=score if normalized.strip() else None,
        source="Applicant",
    )


def ocr(image, signals, words=None):
    if zxingcpp.read_barcodes(image):
        signals.append(["qr.present", "Low", "QR detected · verify with issuer"])
    if not shutil.which("tesseract"):
        return ""
    try:
        if words is not None:
            data = pytesseract.image_to_data(
                image,
                lang=os.getenv("OCR_LANG", "eng+ben"),
                timeout=25,
                output_type=pytesseract.Output.DICT,
            )
            lines = {}
            for i, text in enumerate(data["text"]):
                if not text.strip():
                    continue
                key = tuple(data[k][i] for k in ("block_num", "par_num", "line_num"))
                lines.setdefault(key, []).append(text)
                x, y, w, h = (data[k][i] for k in ("left", "top", "width", "height"))
                words.append(
                    (
                        text,
                        [
                            x / image.width,
                            y / image.height,
                            (x + w) / image.width,
                            (y + h) / image.height,
                        ],
                        max(0, float(data["conf"][i]) / 100),
                    )
                )
            return "\n".join(" ".join(line) for line in lines.values())
        return pytesseract.image_to_string(
            image, lang=os.getenv("OCR_LANG", "eng+ben"), timeout=25
        )
    except (RuntimeError, pytesseract.TesseractError):
        return ""


def read_document(file, raw, folder="", sources=None):
    ext = Path(file).suffix.lower()
    signals = []
    if ext == ".pdf":
        require(raw.startswith(b"%PDF") and b"%%EOF" in raw[-4096:], "Invalid PDF", 422)
        require(
            not re.search(rb"/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b", raw),
            "Active PDF content rejected",
            422,
        )
        if raw.count(b"%%EOF") > 1:
            signals.append(["structure.revision", "High", "Multiple PDF revisions"])
        pages = []
        with pdfplumber.open(io.BytesIO(raw)) as pdf:
            count = len(pdf.pages)
            require(0 < count <= 250, "PDF requires 1–250 pages", 422)
            for i, p in enumerate(pdf.pages):
                hidden = any(
                    re.search(rb"\b3\s+Tr\b", s.get_data()) for s in p.page_obj.contents
                )
                if hidden:
                    signals.append(
                        ["structure.hidden", "High", f"Hidden text layer · p.{i + 1}"]
                    )
                fonts = {c["fontname"].split("+")[-1] for c in p.chars}
                if len(fonts) > 10:
                    signals.append(
                        ["structure.fonts", "Medium", f"Multiple typefaces · p.{i + 1}"]
                    )
                text = "" if hidden else p.extract_text()
                words = [] if sources is not None else None
                if words is not None and text.strip():
                    words.extend(
                        (
                            w["text"],
                            [
                                w["x0"] / p.width,
                                w["top"] / p.height,
                                w["x1"] / p.width,
                                w["bottom"] / p.height,
                            ],
                            1.0,
                        )
                        for w in p.extract_words()
                    )
                if not text.strip() and i < 20 and shutil.which("tesseract"):
                    with pdf_lock, pypdfium2.PdfDocument(raw) as rendered:
                        frame = rendered[i]
                        scale = min(2, 2400 / max(frame.get_size()))
                        text = ocr(frame.render(scale=scale).to_pil(), signals, words)
                if sources is not None:
                    sources.append((text, words))
                pages.append(text)
                p.close()
        return inspect(
            file, "\n".join(pages), count, signals, "PDF + local OCR", folder
        )
    require(
        ext in (".png", ".jpg", ".jpeg", ".heic", ".heif"),
        "Use PDF, JPG, PNG, HEIC, CSV, Excel or ZIP",
        422,
    )
    with Image.open(io.BytesIO(raw)) as image:
        require(
            image.format in ("JPEG", "PNG", "HEIF")
            and image.width * image.height <= 24000000,
            "Invalid or oversized image",
            422,
        )
        image.thumbnail((3200, 3200))
        words = [] if sources is not None else None
        text = ocr(image.convert("RGB"), signals, words)
        if sources is not None:
            sources.append((text, words))
        return inspect(file, text, 1, signals, "Local OCR", folder)


def archive(raw):
    z = zipfile.ZipFile(io.BytesIO(raw))
    require(
        len(z.infolist()) <= 1000
        and sum(f.file_size for f in z.infolist()) <= 256 * MB,
        "Archive expands beyond allowed size",
        422,
    )
    return z


def spreadsheet(name, raw):
    if name.lower().endswith(".csv"):
        text = raw.decode("utf-8-sig")
        rows = list(csv.reader(io.StringIO(text)))
        return {"CSV": rows}
    with archive(raw) as z:
        require(
            not any("vbaProject" in n or "externalLinks" in n for n in z.namelist()),
            "External data and macros are not supported",
            422,
        )
    wb = openpyxl.load_workbook(
        io.BytesIO(raw), read_only=True, data_only=True, keep_links=False
    )
    result = {}
    for sheet in wb:
        require(
            (sheet.max_row or 0) <= 5001 and (sheet.max_column or 0) <= 100,
            "Sheet too large",
            422,
        )
        result[sheet.title] = [
            ["" if v is None else str(v) for v in row]
            for row in sheet.iter_rows(values_only=True)
        ]
    wb.close()
    return result


def ingest(name, raw, allow_sheet=True):
    require(
        0 < len(raw) <= 200 * MB, "Files must be non-empty and at most 200 MB each", 413
    )
    clean = scan(raw)
    documents = []
    try:
        name = Path(name.replace("\\", "/")).name[:200]
        if allow_sheet and name.lower().endswith((".csv", ".xlsx")):
            require(len(raw) <= 16 * MB, "Maximum spreadsheet size is 16 MB", 413)
            sheets = spreadsheet(name, raw)
            require(
                all(
                    len(rows) <= 5001 and all(len(row) <= 100 for row in rows)
                    for rows in sheets.values()
                ),
                "Limit each sheet to 5000 rows and 100 columns",
                422,
            )
            return [], sheets
        if name.lower().endswith(".zip"):
            with archive(raw) as z:
                if "manifest.json" in z.namelist():
                    from . import packs

                    try:
                        documents = packs.read(z, name, allow_sheet, read_document)
                    except ValueError as exc:
                        raise HTTPException(422, "Invalid manifest.json") from exc
                for entry in [] if documents else z.infolist():
                    if entry.is_dir():
                        continue
                    path = PurePosixPath(entry.filename.replace("\\", "/"))
                    require(
                        not path.is_absolute()
                        and ".." not in path.parts
                        and not entry.flag_bits & 1,
                        "Invalid archive path or encryption",
                        422,
                    )
                    require(
                        len(documents) < 100 and entry.file_size <= 200 * MB,
                        "Archive too large",
                        422,
                    )
                    part = z.read(entry)
                    documents.append(
                        (
                            part,
                            read_document(
                                path.name,
                                part,
                                path.parts[0] if len(path.parts) > 1 else "",
                            ),
                        )
                    )
        else:
            documents = [(raw, read_document(name, raw))]
    except HTTPException:
        raise
    except Exception:
        require(
            False, "Cannot read file. Check the type, password or file contents.", 422
        )
    require(documents, "No documents found", 422)
    for raw, meta in documents:
        meta.update(
            scan=clean, sha=hashlib.sha256(raw).hexdigest(), id=secrets.token_hex(16)
        )
    return documents, {}


def preview(meta):
    return {
        k: v for k, v in meta.items() if k not in ("text", "flows", "party", "hints")
    }


def persist(db, docs, owner):
    folder = directory() / "files"
    folder.mkdir(exist_ok=True, mode=0o700)
    seen = set()
    for raw, meta in docs:
        if meta["sha"] in seen:
            continue
        seen.add(meta["sha"])
        (folder / meta["id"]).write_bytes(cipher().encrypt(raw))
        db.execute(
            "INSERT INTO uploads VALUES(?,?,NULL,?,?,?)",
            (meta["id"], owner, now(), meta["sha"], seal(meta)),
        )
        yield meta


@api.post("/upload")
def upload(req: Request, file: UploadFile):
    with transaction() as db:
        me = user(db, req, "start")
    docs, sheets = ingest(file.filename, file.file.read(200 * MB + 1))
    with transaction() as db:
        require(user(db, req, "start")["id"] == me["id"])
        saved = list(persist(db, docs, me["id"]))
        matches = []
        for row in db.execute("SELECT data FROM cases"):
            c = unseal(row[0])
            if can(me, "start", c) and c["stage"] not in closed:
                for doc in saved:
                    if any(
                        c[k] and c[k].casefold() == doc["fields"].get(k, "").casefold()
                        for k in ("name", "tin", "nid")
                    ):
                        matches.append({"name": c["name"], "ref": c["ref"]})
                        break
        audit(
            db,
            me["id"],
            "Intake · spreadsheet" if sheets else f"Intake · {len(saved)} files",
        )
        return {
            "documents": [preview(d) for d in saved],
            "sheets": sheets,
            "matches": matches,
        }


@api.get("/original/{key}")
def original(req: Request, key: str):
    with transaction() as db:
        me = user(db, req, "identity")
        row = db.execute(
            "SELECT * FROM uploads WHERE id=? AND ref IS NOT NULL", (key,)
        ).fetchone()
        require(row, "File unavailable", 404)
        find(db, row["ref"], me, "identity")
        audit(
            db, me["id"], "Original document accessed · " + row["sha"][:12], row["ref"]
        )
        name = unseal(row["meta"])["file"]
    return Response(
        cipher().decrypt((directory() / "files" / row["id"]).read_bytes()),
        media_type="application/octet-stream",
        headers={"Content-Disposition": "attachment; filename*=UTF-8''" + quote(name)},
    )


@api.post("/request-link")
def link(req: Request, ref: str):
    with transaction() as db:
        me = user(db, req, "request")
        c = find(db, ref, me, "request")
        require(c["stage"] not in closed, "Case already decided", 409)
        token = secrets.token_urlsafe(32)
        db.execute(
            "INSERT INTO grants VALUES(?,?,?,?)",
            (digest(token), me["id"], ref, now() + 86400),
        )
        audit(db, me["id"], "One-time upload link created", ref)
        return config()["origin"] + "/#submit/" + token


@api.post("/submit")
def submit(req: Request, file: UploadFile):
    token = digest(req.headers.get("X-Upload-Token", ""))
    with transaction() as db:
        require(
            db.execute(
                "SELECT 1 FROM grants WHERE token=? AND expires>?", (token, now())
            ).fetchone(),
            "Link is invalid or expired",
        )
    docs, _ = ingest(file.filename, file.file.read(200 * MB + 1), False)
    with transaction() as db:
        grant = db.execute(
            "DELETE FROM grants WHERE token=? AND expires>? RETURNING *", (token, now())
        ).fetchone()
        require(grant, "Link already used")
        c = unseal(
            db.execute(
                "SELECT data FROM cases WHERE ref=?", (grant["ref"],)
            ).fetchone()[0]
        )
        require(c["stage"] not in closed, "Case already decided", 409)
        files = {d["id"]: d["kind"] for d in persist(db, docs, token)}
        if attach(db, c, "Applicant", files, owner=token):
            c.update(stage="Under review", recommendation=None, reviews={})
            c.pop("sampleScores", None)
            c["history"].append(
                dict(
                    operation="attach",
                    state="",
                    reason="Requested files received",
                    by="Applicant",
                    at=now(),
                )
            )
            save(db, c, "Applicant", "Received requested files")
        return True
