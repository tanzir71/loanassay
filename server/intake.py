"""On-site extraction. Persist the rule snapshot and evidence used by the reviewer."""

import csv
import hashlib
import io
import re
import secrets
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Literal

import pypdfium2
from fastapi import APIRouter, Form, HTTPException, Request, Response, UploadFile
from PIL import Image
from pydantic import Field, ValidationError

from . import samples
from .cases import Input
from .files import DIGITS, MB, pdf_lock, persist, read_document, scan
from .store import (
    audit,
    can,
    cipher,
    decrypted,
    directory,
    encrypted,
    get,
    module_user,
    now,
    require,
    transaction,
)

api = APIRouter(prefix="/api/intake")


class Attribute(Input):
    key: str = Field(pattern="^[a-z][a-z0-9_]{0,39}$")
    label: str = Field(min_length=1, max_length=100)
    type: Literal["text", "money", "date", "id"] = "text"
    anchor: str = ""
    pattern: str = ""
    checks: list[
        Literal[
            "required", "sum_equals", "date_not_future", "id_format", "register_lookup"
        ]
    ] = ["required"]
    format: str = ""
    lines: str = r"(?im)^\s*(?:item|line)\b[^\n]*?\s([\d,.]+)\s*$"


class Kind(Input):
    id: str = Field(pattern="^[a-z][a-z0-9_]{0,39}$")
    label: str = Field(min_length=1, max_length=80)
    patterns: list[str] = Field(min_length=1, max_length=16)
    fields: list[Attribute] = Field(min_length=1, max_length=60)
    threshold: float = Field(default=0.90, ge=0, le=1)


def kind(key, name, patterns, *fields):
    return dict(
        id=key,
        label=name,
        patterns=patterns,
        fields=[
            dict(key=k, label=l, anchor=l, type=t, checks=["required", *checks])
            for k, l, t, *checks in fields
        ],
        threshold=0.90,
    )


KINDS = [
    kind(
        "invoice",
        "Invoice",
        ["invoice", "চালান"],
        ("invoice", "Invoice no", "id"),
        ("supplier", "Supplier", "text"),
        ("date", "Date", "date", "date_not_future"),
        ("bin", "BIN", "id", "id_format", "register_lookup"),
        ("total", "Total", "money", "sum_equals"),
    ),
    kind(
        "contract",
        "Contract",
        ["contract", "agreement", "চুক্তি"],
        ("parties", "Parties", "text"),
        ("start", "Start date", "date"),
        ("renewal", "Renewal", "text"),
        ("notice", "Notice period", "text"),
        ("termination", "Termination", "text"),
    ),
    kind(
        "claim",
        "Claim form",
        ["claim", "দাবি"],
        ("number", "Claim number", "id"),
        ("claimant", "Claimant", "text"),
        ("date", "Date", "date", "date_not_future"),
        ("amount", "Amount", "money"),
    ),
    kind(
        "delivery",
        "Delivery note",
        ["delivery note", "ডেলিভারি"],
        ("number", "Delivery no", "id"),
        ("recipient", "Recipient", "text"),
        ("date", "Date", "date", "date_not_future"),
        ("quantity", "Quantity", "text"),
    ),
]


def validate(values):
    require(
        isinstance(values, list) and 0 < len(values) <= 64,
        "Supply a list of document kinds",
        422,
    )
    try:
        kinds = [Kind.model_validate(v) for v in values]
        require(len(set(k.id for k in kinds)) == len(kinds), "Duplicate kind ID", 422)
        for k in kinds:
            require(
                len({f.key for f in k.fields}) == len(k.fields),
                "Duplicate field key",
                422,
            )
            for f in k.fields:
                require(
                    bool(f.anchor) != bool(f.pattern),
                    "Give either a pattern or an anchor for " + f.key,
                    422,
                )
                require(
                    "sum_equals" not in f.checks or re.compile(f.lines).groups >= 1,
                    "Capture the item amount in parentheses",
                    422,
                )
            for p in k.patterns + [
                expr
                for f in k.fields
                for expr in (f.format, f.lines, f.pattern)
                if expr
            ]:
                require(0 < len(p) <= 500, "Check expression length", 422)
                re.compile(p, re.I)
        return [k.model_dump() for k in kinds]
    except (ValidationError, re.error) as e:
        raise HTTPException(422, "Check field definitions and patterns") from e


def amount(value):
    clean = re.sub(r"(?i)^(?:BDT|TK\.?|৳)\s*", "", value.strip()).replace(",", "")
    if not re.fullmatch(r"-?\d{1,16}(?:\.\d{1,2})?", clean):
        raise InvalidOperation
    return Decimal(clean)


def issues(f, v, items):
    if not v:
        return ["Required"] if "required" in f.checks else []
    result = []
    if f.type == "date":
        for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
            try:
                d = datetime.strptime(v, fmt).date()
                if "date_not_future" in f.checks and d > date.today():
                    result.append("Future date")
                break
            except ValueError:
                continue
        else:
            result.append("Check date format")
    if "id_format" in f.checks:
        pattern = f.format or {
            "bin": r"\d{9}(-?\d{4})?",
            "nid": r"\d{10}|\d{13}|\d{17}",
            "tin": r"\d{12}",
        }.get(f.key, r"[\w/-]+")
        if not re.fullmatch(pattern, v):
            result.append("Check ID format")
    if f.type == "money" or "sum_equals" in f.checks:
        try:
            total = amount(v)
            if "sum_equals" in f.checks:
                if not items:
                    result.append("Verify line items manually")
                elif total != sum(amount(i) for i in items):
                    result.append(
                        "Items add up to " + str(sum(amount(i) for i in items))
                    )
        except InvalidOperation:
            result.append("Check amount")
    return result


def locate(words, value, offset, text):
    normalize = lambda v: re.sub(r"\s+", "", v.translate(DIGITS)).casefold()
    target = normalize(value)
    merge = ""
    spans = []
    for word, box, confidence in words:
        start = len(merge)
        merge += normalize(word)
        spans.append((start, len(merge), box, confidence))
    expect = len(normalize(text[:offset]))
    pos = min(
        (m.start() for m in re.finditer(re.escape(target), merge)),
        key=lambda n: abs(n - expect),
        default=-1,
    )
    found = (
        [
            (b, c)
            for start, end, b, c in spans
            if start < pos + len(target) and end > pos
        ]
        if pos >= 0
        else []
    )
    if not found:
        return None, 0
    return [
        fn(b[i] for b, c in found) for i, fn in enumerate((min, min, max, max))
    ], min(c for b, c in found)


def extract(sources, kind):
    fields = []
    pages = [(t.translate(DIGITS), w) for t, w in sources]
    for f in kind.fields:
        pattern = (
            f.pattern
            or r"^[ \t]*"
            + re.escape(f.anchor)
            + r"[ \t]*(?:[:=#-][ \t]*|[ \t]+)([^\n]{1,500})"
        )
        value = ""
        box = None
        confidence = 0
        page = 1
        for n, (text, words) in enumerate(pages, 1):
            match = re.search(pattern, text, re.M | re.I)
            if match:
                group = 1 if match.groups() else 0
                value = (match[group] or "").strip()[:500]
                if value:
                    page = n
                    box, confidence = locate(words, value, match.start(group), text)
                    break
        items = (
            [m[1] or "" for t, _ in pages for m in re.finditer(f.lines, t, re.I | re.M)]
            if "sum_equals" in f.checks
            else []
        )
        problems = issues(f, value, items)
        if confidence < kind.threshold and value:
            problems.append("Low confidence")
        if "register_lookup" in f.checks:
            problems.append("Check against register")
        fields.append(
            dict(
                key=f.key,
                label=f.label,
                value=value,
                original=value,
                page=page,
                box=box,
                confidence=round(confidence, 3),
                problems=problems,
                items=items,
            )
        )
    return fields


def actor(db, req):
    return module_user(db, req, "intake", "intake")


def permitted(me, data):
    return can(me, "intake", dict(maker=data["owner"], branch=data["branch"]))


def load(db, me, id):
    row = db.execute("SELECT data FROM intake WHERE id=?", (id,)).fetchone()
    require(row, "Unknown batch", 404)
    data = decrypted(row[0])
    require(permitted(me, data))
    return data


def record(db, me, d, event, note=""):
    d["revision"] += 1
    d["events"].append(dict(at=now(), actor=me["id"], event=event, note=note))
    d["review"] = sum(
        bool(v["problems"]) for doc in d["documents"] for v in doc["fields"]
    )
    db.execute(
        "INSERT OR REPLACE INTO intake VALUES (?,?,?,?,?,?)",
        (d["id"], d["at"], d["owner"], d["kind"], d["status"], encrypted(d)),
    )
    audit(db, me["id"], "intake." + event + " · " + d["id"])


def summary(d):
    return {
        k: d[k]
        for k in (
            "id",
            "at",
            "owner",
            "kind",
            "status",
            "review",
            "revision",
            "files",
            "sample",
        )
    }


def create(db, me, docs, kind, synthetic=False):
    batch = secrets.token_hex(8)
    documents = []
    for raw, meta, fields in docs:
        saved = next(persist(db, [(raw, meta)], me["id"]))
        db.execute("UPDATE uploads SET ref=? WHERE id=?", (batch, saved["id"]))
        documents.append(
            dict(id=meta["id"], file=meta["file"], pages=meta["pages"], fields=fields)
        )
    d = dict(
        id=batch,
        owner=me["id"],
        branch=me["branch"].split(",")[0],
        at=now(),
        events=[],
        kind=kind.label,
        definition=kind.model_dump(),
        revision=0,
        status="read",
        files=len(documents),
        documents=documents,
        sample=synthetic,
    )
    record(db, me, d, "read")
    d["status"] = "review"
    record(db, me, d, "review")
    return d


@api.get("")
def batches(req: Request):
    with transaction() as db:
        me = actor(db, req)
        return dict(
            kinds=[
                dict(id=k["id"], label=k["label"])
                for k in get(db, "intake_kinds", KINDS)
            ],
            batches=[
                summary(d)
                for r in db.execute("SELECT data FROM intake ORDER BY rowid DESC")
                if permitted(me, d := decrypted(r[0]))
            ],
        )


def process(raw, name, kinds, selected):
    require(0 < len(raw) <= 200 * MB, "File too large or empty", 413)
    clean = scan(raw)
    sources = []
    try:
        meta = read_document(name, raw, sources=sources)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(422, "Cannot read " + name) from e
    meta.update(
        sha=hashlib.sha256(raw).hexdigest(), id=secrets.token_hex(16), scan=clean
    )
    kind = next(
        (
            k
            for k in kinds
            if (
                selected == k.id
                if selected
                else any(
                    re.search(p, meta["text"][:6000] + " " + name, re.I)
                    for p in k.patterns
                )
            )
        ),
        None,
    )
    require(kind, "Choose a document kind for " + name, 422)
    return kind, (raw, meta, extract(sources, kind))


@api.post("")
def upload(req: Request, files: list[UploadFile], kind: str = Form("")):
    with transaction() as db:
        me = actor(db, req)
        kinds = [Kind.model_validate(k) for k in get(db, "intake_kinds", KINDS)]
    require(0 < len(files) <= 100, "Upload 1–100 files", 422)
    groups = {}
    for f in files:
        k, doc = process(
            f.file.read(200 * MB + 1),
            (f.filename or "").split("/")[-1][:200],
            kinds,
            kind,
        )
        groups.setdefault(k.id, (k, []))[1].append(doc)
    with transaction() as db:
        current = actor(db, req)
        require(current["id"] == me["id"])
        return [summary(create(db, current, docs, k)) for k, docs in groups.values()]


@api.post("/sample")
def sample(req: Request):
    with transaction() as db:
        me = actor(db, req)
    groups = {}
    for name, lines in samples.INTAKE:
        k, doc = process(
            samples.sample_pdf(lines), name, [Kind.model_validate(v) for v in KINDS], ""
        )
        groups.setdefault(k.id, (k, []))[1].append(doc)
    with transaction() as db:
        require(actor(db, req)["id"] == me["id"])
        return [summary(create(db, me, docs, k, True)) for k, docs in groups.values()]


@api.get("/{id}")
def detail(req: Request, id: str):
    with transaction() as db:
        return load(db, actor(db, req), id)


@api.get("/{id}/page/{key}/{n}")
def render(req: Request, id: str, key: str, n: int):
    with transaction() as db:
        d = load(db, actor(db, req), id)
        require(
            any(doc["id"] == key and 1 <= n <= doc["pages"] for doc in d["documents"]),
            "Unknown page",
            404,
        )
    raw = cipher().decrypt((directory() / "files" / key).read_bytes())
    out = io.BytesIO()
    if raw.startswith(b"%PDF"):
        with pdf_lock, pypdfium2.PdfDocument(raw) as pdf:
            p = pdf[n - 1]
            p.render(scale=min(2, 1800 / max(p.get_size()))).to_pil().save(out, "PNG")
    else:
        with Image.open(io.BytesIO(raw)) as im:
            im.thumbnail((1800, 1800))
            im.convert("RGB").save(out, "PNG")
    return Response(out.getvalue(), media_type="image/png")


class Correction(Input):
    revision: int
    document: str
    key: str
    value: str = Field(max_length=500)
    reason: str = Field(min_length=3, max_length=500)


@api.post("/{id}/field")
def correct(req: Request, id: str, data: Correction):
    with transaction() as db:
        me = actor(db, req)
        d = load(db, me, id)
        require(
            d["status"] == "review" and d["revision"] == data.revision,
            "Batch locked or changed. Refresh.",
            409,
        )
        row = next(
            (
                v
                for doc in d["documents"]
                if doc["id"] == data.document
                for v in doc["fields"]
                if v["key"] == data.key
            ),
            None,
        )
        require(row, "Unknown field", 422)
        f = next(
            f for f in Kind.model_validate(d["definition"]).fields if f.key == data.key
        )
        value = data.value.translate(DIGITS)
        problems = issues(f, value, row["items"])
        require(
            not problems or problems == ["Verify line items manually"],
            ", ".join(problems),
            422,
        )
        note = f"{row['label']} · {row['value']} → {value} · {data.reason}"
        row.update(value=value, problems=[], by=me["id"], reason=data.reason)
        record(db, me, d, "field_changed", note)
        return d


class Revision(Input):
    revision: int


@api.post("/{id}/signoff")
def sign(req: Request, id: str, data: Revision):
    with transaction() as db:
        me = actor(db, req)
        d = load(db, me, id)
        require(
            can(me, "signoff", dict(branch=d["branch"], maker=d["owner"]))
            and me["id"] != d["owner"]
            and not any(
                e["event"] == "field_changed" and e["actor"] == me["id"]
                for e in d["events"]
            ),
            "A different checker must sign",
        )
        require(
            d["status"] == "review"
            and d["revision"] == data.revision
            and not d["review"],
            "Resolve every field in the current revision",
            409,
        )
        d.update(status="signed_off", signedBy=me["id"], signedAt=now())
        record(db, me, d, "signed_off")
        return d


def safe(value):
    s = str(value)
    return "'" + s if re.match(r"^[\s]*[=+@-]", s) else s


def export(req, ids, format):
    with transaction() as db:
        me = actor(db, req)
        data = [load(db, me, key) for key in dict.fromkeys(ids)]
        for d in data:
            require(can(me, "export", dict(branch=d["branch"], maker=d["owner"])))
            require(
                d["status"] in ("signed_off", "exported"),
                "Sign off every selected batch before export",
                409,
            )
            d["status"] = "exported"
            record(db, me, d, "exported", format)
        if format == "json":
            return [
                dict(
                    summary(d),
                    signedBy=d["signedBy"],
                    signedAt=d["signedAt"],
                    documents=d["documents"],
                )
                for d in data
            ]
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "batch",
                "kind",
                "file",
                "field",
                "value",
                "original",
                "page",
                "confidence",
                "reason",
                "signed_by",
                "signed_at",
            ]
        )
        for d in data:
            for doc in d["documents"]:
                for row in doc["fields"]:
                    writer.writerow(
                        map(
                            safe,
                            [
                                d["id"],
                                d["kind"],
                                doc["file"],
                                row["key"],
                                row["value"],
                                row["original"],
                                row["page"],
                                row["confidence"],
                                row.get("reason", ""),
                                d["signedBy"],
                                d["signedAt"],
                            ],
                        )
                    )
        return Response(
            "\ufeff" + buf.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=batches.csv"},
        )


@api.get("/{id}/export")
def one(req: Request, id: str, format: Literal["json", "csv"] = "csv"):
    return export(req, [id], format)


class Selection(Input):
    ids: list[str] = Field(min_length=1, max_length=100)
    format: Literal["csv", "json"] = "csv"


@api.post("/export")
def many(req: Request, data: Selection):
    return export(req, data.ids, data.format)
