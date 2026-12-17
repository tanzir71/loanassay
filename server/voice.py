"""Deterministic copy checks. Export only a locked version, never publish."""

import html
import re
import secrets
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response
from pydantic import Field, ValidationError

from . import llm, samples
from .cases import Input
from .store import (
    audit,
    can,
    decrypted,
    digest,
    encode,
    encrypted,
    get,
    module_user,
    now,
    require,
    transaction,
)

api = APIRouter(prefix="/api/voice")


class Guide(Input):
    id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,49}$")
    name: str = Field(min_length=1, max_length=120)
    tone: str = Field(min_length=1, max_length=4000)
    banned: dict[str, str]
    required: list[str]
    claims: list[str]
    reading: float = Field(ge=0, le=100)
    limits: dict[Literal["post", "email", "page", "release"], int]


def validate(values):
    require(
        isinstance(values, list) and 0 < len(values) <= 100,
        "Supply a list of guides",
        422,
    )
    try:
        guides = [Guide.model_validate(v) for v in values]
        require(len({g.id for g in guides}) == len(guides), "Duplicate guide ID", 422)
        for g in guides:
            require(
                len(g.limits) == 4 and all(1 <= n <= 50000 for n in g.limits.values()),
                "Give character limits for all four formats",
                422,
            )
            require(
                all(0 < len(v) <= 160 for v in [*g.banned, *g.required, *g.claims]),
                "Check guide terms",
                422,
            )
            for pattern in g.claims:
                re.compile(pattern, re.I)
        return [g.model_dump() for g in guides]
    except (ValidationError, re.error) as e:
        raise HTTPException(
            422, "Check tone, terms, claim patterns and format limits"
        ) from e


def guides(db):
    return get(db, "voice_guides", [samples.GUIDE])


def readability(text):
    words = re.findall(r"[a-zA-Z]+", text.lower())
    if not words or re.search(r"[\u0980-\u09ff]", text):
        return None
    sentences = max(1, len(re.findall(r"[.!?]+(?:\s|$)", text)))
    syllables = sum(
        max(1, len(re.findall(r"[aeiouy]+", w.removesuffix("e")))) for w in words
    )
    return round(
        206.835 - 1.015 * len(words) / sentences - 84.6 * syllables / len(words), 1
    )


class Brief(Input):
    format: Literal["post", "email", "page", "release"]
    audience: str = Field(min_length=1, max_length=500)
    points: str = Field(min_length=1, max_length=5000)
    sources: str = Field(max_length=10000, default="")


def checks(text, brief, g):
    findings = []

    def mark(kind, start, end, note):
        findings.append(dict(kind=kind, start=start, end=end, note=note))

    for category, terms in (("Banned", g["banned"]), ("Casing", g["required"])):
        for term in terms:
            for m in re.finditer(r"(?<!\w)" + re.escape(term) + r"(?!\w)", text, re.I):
                if category == "Casing" and m[0] == term:
                    continue
                replacement = term if category == "Casing" else terms[term]
                mark(
                    category,
                    *m.span(),
                    ("Use " + replacement) if replacement else "Remove " + m[0],
                )
    sources = [s for s in brief["sources"].splitlines() if s.strip()]
    for sentence in re.finditer(r".+?(?:[.!?।](?=\s|$)|\n|$)", text, re.S):
        fragment = sentence[0]
        if any(
            1 <= int(n) <= len(sources) for n in re.findall(r"\[(\d{1,4})\]", fragment)
        ):
            continue
        clean = re.sub(r"\[\d{1,4}\]", lambda m: " " * len(m[0]), fragment)
        for pattern in [
            r"(?<!\w)\d+(?:[.,]\d+)*%?",
            r"\b(?:best|fastest|guaranteed)\b",
            *g["claims"],
        ]:
            for m in re.finditer(pattern, clean, re.I):
                if m[0]:
                    mark(
                        "Claim",
                        sentence.start() + m.start(),
                        sentence.start() + m.end(),
                        "Add a source marker in this sentence",
                    )
    limit = g["limits"][brief["format"]]
    if len(text) > limit:
        mark("Length", limit, len(text), f"Shorten by {len(text) - limit} characters")
    score = readability(text)
    if score is not None and score < g["reading"]:
        mark("Reading", 0, len(text), "Shorten sentences and use simpler words")
    return dict(
        findings=sorted(findings, key=lambda r: r["start"]), score=score, limit=limit
    )


def user(db, req, role=None):
    me = module_user(db, req, "voice", role)
    require(can(me, "voice_write") or can(me, "voice_approve"))
    return me


def load(db, id):
    r = db.execute("SELECT data FROM drafts WHERE id=?", (id,)).fetchone()
    require(r, "Unknown draft", 404)
    return decrypted(r[0])


def record(db, me, d, event, note=""):
    d["revision"] += 1
    d["events"].append(dict(actor=me["id"], at=now(), event=event, note=note))
    db.execute(
        "INSERT OR REPLACE INTO drafts VALUES(?,?,?,?,?,?)",
        (d["id"], now(), d["owner"], d["guide"], d["status"], encrypted(d)),
    )
    audit(db, me["id"], "voice." + event + " · " + d["id"] + " · " + d.get("hash", ""))
    return d


class RequestDraft(Input):
    guide: str
    brief: Brief


class Copy(RequestDraft):
    id: str = ""
    revision: int = 0
    text: str = Field(min_length=1, max_length=50000)


def select(db, key):
    g = next((v for v in guides(db) if v["id"] == key), None)
    require(g, "Select an active guide", 422)
    return g


@api.get("")
def workspace(req: Request):
    with transaction() as db:
        me = user(db, req)
        rows = [
            d
            for r in db.execute("SELECT data FROM drafts ORDER BY rowid DESC")
            if (d := decrypted(r[0]))["owner"] == me["id"]
            or can(me, "voice_approve")
            and d["status"] != "draft"
        ]
        return dict(guides=guides(db), drafts=rows)


@api.post("/generate")
def generate(req: Request, data: RequestDraft, tasks: BackgroundTasks):
    with transaction() as db:
        me = user(db, req, "voice_write")
        guide = select(db, data.guide)
        prompt = (
            "Draft plain text only using this guide and brief. Use [1], [2] to cite the corresponding source line for claims. Do not invent facts. "
            + encode(dict(guide=guide, brief=data.brief.model_dump()))
        )
        return llm.enqueue(db, tasks, "voice", me["id"], prompt, {})


def save(db, me, data, g, sample=False):
    d = (
        load(db, data.id)
        if data.id
        else dict(
            id=secrets.token_hex(10),
            owner=me["id"],
            events=[],
            versions=[],
            revision=0,
            status="draft",
            sample=sample,
        )
    )
    require(d["owner"] == me["id"])
    require(
        d["status"] == "draft" and d["revision"] == data.revision,
        "Version changed or locked. Reload.",
        409,
    )
    brief = data.brief.model_dump()
    version = dict(
        text=data.text,
        brief=brief,
        author=me["id"],
        at=now(),
        rules=g,
        **checks(data.text, brief, g),
    )
    d.update(guide=data.guide)
    d["versions"].append(version)
    return record(db, me, d, "draft_saved")


@api.post("")
def write(req: Request, data: Copy):
    with transaction() as db:
        me = user(db, req, "voice_write")
        g = (
            select(db, data.guide)
            if not data.id or not load(db, data.id)["sample"]
            else samples.GUIDE
        )
        require(g["id"] == data.guide, "Keep the sample guide", 422)
        return save(db, me, data, g)


@api.post("/sample")
def sample(req: Request):
    with transaction() as db:
        me = user(db, req, "voice_write")
        return save(db, me, Copy(**samples.COPY), samples.GUIDE, True)


class Review(Input):
    revision: int
    note: str = Field(max_length=2000, default="")


@api.post("/{id}/{action}")
def act(
    req: Request, id: str, action: Literal["submit", "return", "approve"], data: Review
):
    with transaction() as db:
        me = user(db, req, "voice_write" if action == "submit" else "voice_approve")
        d = load(db, id)
        v = d["versions"][-1]
        require(d["revision"] == data.revision, "Version changed. Reload.", 409)
        if action == "submit":
            require(me["id"] == d["owner"] and d["status"] == "draft")
            d["status"] = "in_review"
            return record(db, me, d, "submitted")
        require(
            me["id"] not in (d["owner"], v["author"]) and d["status"] == "in_review",
            "A different editor must review",
        )
        if action == "return":
            require(data.note, "Explain the change needed", 422)
            d["status"] = "draft"
            return record(db, me, d, "returned", data.note)
        require(
            not v["findings"] or data.note,
            "Explain why the remaining flags are acceptable",
            422,
        )
        d.update(status="approved", hash=digest(encode(v)), approvedBy=me["id"])
        return record(db, me, d, "approved", data.note)


@api.get("/{id}/export")
def export(req: Request, id: str, format: Literal["txt", "md", "html"] = "txt"):
    with transaction() as db:
        me = user(db, req)
        d = load(db, id)
        require(d["owner"] == me["id"] or can(me, "voice_approve"))
        v = d["versions"][-1]
        require(
            d["status"] in ("approved", "exported") and d["hash"] == digest(encode(v)),
            "Approval required for this version",
            409,
        )
        d["status"] = "exported"
        record(db, me, d, "exported", format)
        body = v["text"]
        if v["brief"]["sources"]:
            body += "\n\nSources\n" + "\n".join(
                f"[{i}] {s}"
                for i, s in enumerate(
                    (s for s in v["brief"]["sources"].splitlines() if s.strip()), 1
                )
            )
        if format == "html":
            body = (
                '<!doctype html><meta charset="utf-8"><title>Approved copy</title><article>'
                + html.escape(body).replace("\n", "<br>")
                + "</article>"
            )
        elif format == "md":
            body = body.replace("<", "&lt;").replace(">", "&gt;")
        return Response(
            body,
            media_type={
                "txt": "text/plain",
                "html": "text/html",
                "md": "text/markdown",
            }[format],
            headers={"Content-Disposition": "attachment; filename=approved." + format},
        )
