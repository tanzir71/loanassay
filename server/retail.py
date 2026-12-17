"""Retail applications. Browser links authorize one submission or the resulting status view."""

import csv
import io
import os
import re
import secrets
from typing import Literal

from fastapi import APIRouter, Form, HTTPException, Request, Response, UploadFile
from pydantic import Field, ValidationError

from . import files, ledger
from .access import config
from .cases import Input
from .intake import safe
from .store import (
    audit,
    can,
    cipher,
    decrypted,
    digest,
    directory,
    encrypted,
    get,
    now,
    require,
    transaction,
    user,
)

api = APIRouter(prefix="/api/retail")
DOCS = ["NID front", "NID back", "Selfie", "Salary or bank statement", "Purpose"]
PRODUCTS = ["Wedding", "Personal", "Travel", "Education"]
RULES = {
    p: dict(
        minimum=50000,
        maximum=limit,
        terms=terms,
        rate=rate,
        score=70,
        debt=50,
        multiple=2.5,
    )
    for p, limit, terms, rate in zip(
        PRODUCTS,
        [300000, 500000, 300000, 500000],
        [[6, 12, 18], [12, 18, 24, 36], [6, 9, 12], [12, 18, 24, 36]],
        [11, 12.5, 11, 11],
        strict=True,
    )
}


class Rule(Input):
    minimum: int = Field(ge=1)
    maximum: int = Field(le=100000000)
    terms: list[int] = Field(min_length=1, max_length=12)
    rate: float = Field(gt=0, le=100)
    score: int = Field(ge=0, le=100)
    debt: int = Field(gt=0, le=100)
    multiple: float = Field(gt=0, le=100)


def validate(rules):
    require(
        isinstance(rules, dict) and rules.keys() == RULES.keys(),
        "Supply rules for all four products",
        422,
    )
    try:
        values = {k: Rule.model_validate(v) for k, v in rules.items()}
        require(
            all(
                r.maximum >= r.minimum and all(1 <= n <= 120 for n in r.terms)
                for r in values.values()
            ),
            "Check amount limits and terms",
            422,
        )
        return {k: v.model_dump() for k, v in values.items()}
    except ValidationError as exc:
        raise HTTPException(422, "Check retail rule values") from exc


def payment(amount, rate, n):
    r = rate / 1200
    return round(amount * r / (1 - (1 + r) ** -n))


def status(d):
    if not d.get("ledger"):
        return "none"
    return "checked" if all(v["ok"] for v in checks(d)) else "review"


def checks(d):
    l = d.get("ledger")
    if not l:
        return []
    thin = [m["label"] for m in l["months"] if m["days"] < 20]
    verified = d.get("verification", {})
    salary = verified.get("salary", 0)
    return [
        dict(title=t, detail=detail, ok=ok)
        for t, detail, ok in [
            (
                "Matches the Bengal Ledger CSV format",
                f"{l['rows']:,} transactions",
                True,
            ),
            (
                "Covers the requested months",
                f"{l['coverage']} of 12 months",
                l["coverage"] == 12,
            ),
            (
                "Salary matches the statement",
                f"Median salary credit {l['salary']:,.0f} · statement {salary:,.0f}"
                if salary
                else "Enter the statement salary to compare",
                bool(salary and abs(l["salary"] - salary) <= 0.01 * salary),
            ),
            (
                "No obvious editing signals",
                f"{l['duplicates']} duplicate rows · "
                + ("ordered" if l["ordered"] else "mixed date order")
                + (" · future dates" if l["future"] else ""),
                not l["duplicates"] and l["ordered"] and not l["future"],
            ),
            (
                "Not seen on another application",
                "Previously uploaded" if l["reused"] else "First use of this file hash",
                not l["reused"],
            ),
            (
                "Phone matches the NID check",
                "Officer confirmed"
                if verified.get("matched")
                else "Verify manually against the bank record",
                bool(verified.get("matched")),
            ),
            (
                "SMS coverage",
                "Under 20 recorded days · " + ", ".join(thin)
                if thin
                else "At least 20 recorded days each month",
                not thin,
            ),
        ]
    ]


def proposed(d):
    v = d.get("verification", {})
    rule = d["rules"][d["product"]]
    salary = v.get("salary", 0)
    emi = v.get("emi", 0)
    monthly = payment(d["amount"], rule["rate"], d["months"])
    debt = round(100 * (emi + monthly) / salary, 2) if salary else None
    score = v.get("score")
    eligible = (
        score is not None
        and score >= rule["score"]
        and debt < rule["debt"]
        and d["amount"] <= rule["multiple"] * salary
        and v.get("matched")
        and v.get("documents")
        and v.get("cib") == "Clear"
    )
    return dict(
        monthly=monthly,
        debt=debt,
        score=score,
        eligible=bool(eligible),
        rate=rule["rate"],
    )


def summary(d):
    return {
        **{
            k: d[k]
            for k in (
                "ref",
                "at",
                "name",
                "product",
                "amount",
                "months",
                "stage",
                "revision",
                "branch",
                "owner",
                "expires",
            )
        },
        **proposed(d),
        "file": status(d),
        "count": len(d.get("documents", [])),
        "submitted": d.get("submitted"),
        "offered": d.get("offer", {}).get("at"),
    }


def write(db, d, actor, event):
    d["revision"] += 1
    d["events"].append(dict(at=now(), actor=actor, event=event))
    db.execute(
        "INSERT OR REPLACE INTO retail VALUES(?,?,?,?)",
        (d["ref"], d["at"], d.get("ledger", {}).get("hash"), encrypted(d)),
    )
    audit(db, actor, "retail." + event + " · " + d["ref"])


def find(db, me, ref, action):
    r = db.execute("SELECT data FROM retail WHERE ref=?", (ref,)).fetchone()
    require(r, "Unknown application", 404)
    d = decrypted(r[0])
    require(can(me, action, dict(maker=d["owner"], branch=d["branch"])))
    return d


def issue(db, me, d, days):
    token = secrets.token_urlsafe(32)
    mode = "apply" if d["stage"] == "Invited" else "track"
    d["expires"] = now() + days * 86400
    db.execute("DELETE FROM retail_links WHERE ref=?", (d["ref"],))
    db.execute(
        "INSERT INTO retail_links VALUES(?,?,?,?)",
        (digest(token), d["ref"], mode, d["expires"]),
    )
    write(db, d, me["id"], "link_issued")
    return dict(
        ref=d["ref"],
        expires=d["expires"],
        url=config()["origin"] + "/#" + mode + "/" + token,
        contact=d["contact"],
    )


class Invite(Input):
    name: str = Field(min_length=2, max_length=100)
    product: str
    contact: str = Field(max_length=150)
    days: int = Field(ge=1, le=30, default=7)
    external: str = Field(default="", max_length=64)
    branch: str = Field(default="", max_length=24)


def create(db, me, v):
    rules = get(db, "retail_rules", RULES)
    require(
        v.product in rules
        and re.fullmatch(r"(?:\+?[\d -]{7,24}|[\w.+-]+@[\w.-]+\.\w{2,})", v.contact),
        "Choose a product and enter a phone or email",
        422,
    )
    branch = v.branch or me["branch"].split(",")[0]
    require(can(me, "start", dict(branch=branch, maker=me["id"])))
    if v.external:
        require(
            not db.execute(
                "SELECT 1 FROM retail_ids WHERE id=?", (digest(v.external),)
            ).fetchone(),
            "Duplicate application ID",
            409,
        )
    ref = "LN-R-" + secrets.token_hex(5).upper()
    if v.external:
        db.execute("INSERT INTO retail_ids VALUES(?,?)", (digest(v.external), ref))
    rule = rules[v.product]
    d = dict(
        ref=ref,
        name=v.name,
        contact=v.contact,
        external=v.external,
        product=v.product,
        branch=branch,
        owner=me["id"],
        at=now(),
        revision=0,
        stage="Invited",
        rules=rules,
        events=[],
        amount=min(rule["maximum"], max(rule["minimum"], 150000)),
        months=12 if 12 in rule["terms"] else rule["terms"][0],
    )
    return issue(db, me, d, v.days)


@api.post("/invite")
def invite(req: Request, v: Invite):
    with transaction() as db:
        return create(db, user(db, req, "start"), v)


@api.post("/bulk")
def bulk(req: Request, file: UploadFile, commit: bool = False):
    with transaction() as db:
        user(db, req, "start")
    require(file.filename.lower().endswith((".csv", ".xlsx")), "Use CSV or XLSX", 422)
    _, sheets = files.ingest(file.filename, file.file.read(16 * files.MB + 1))
    table = next(iter(sheets.values()), [])
    require(
        1 < len(table) <= 501 and set(Invite.model_fields) == set(table[0]),
        "Use the invitation template, up to 500 rows",
        422,
    )
    with transaction() as db:
        me = user(db, req, "start")
        links = []
        db.execute("SAVEPOINT preview")
        for i, row in enumerate(table[1:], 2):
            try:
                v = Invite.model_validate(dict(zip(table[0], row)))
                require(v.external, "Include a unique external ID", 422)
                links.append(create(db, me, v))
            except (HTTPException, ValidationError) as e:
                raise HTTPException(
                    422,
                    f"Row {i} · "
                    + (
                        e.detail
                        if isinstance(e, HTTPException)
                        else "Check invitation fields"
                    ),
                ) from e
        if not commit:
            db.execute("ROLLBACK TO preview")
        else:
            audit(db, me["id"], "retail.links_exported")
        return dict(count=len(links), links=links if commit else [])


@api.get("")
def queue(req: Request):
    with transaction() as db:
        me = user(db, req)
        action = "see" if can(me, "see") else "start"
        require(can(me, action))
        return dict(
            rules=get(db, "retail_rules", RULES),
            items=[
                summary(d)
                for r in db.execute(
                    "SELECT data FROM retail ORDER BY at DESC,rowid DESC"
                )
                if can(
                    me,
                    action,
                    dict(branch=(d := decrypted(r[0]))["branch"], maker=d["owner"]),
                )
            ],
        )


@api.post("/export")
def export(req: Request):
    with transaction() as db:
        me = user(db, req, "export")
        buf = io.StringIO()
        writer = csv.writer(buf)
        keys = [
            "external",
            "ref",
            "name",
            "branch",
            "stage",
            "product",
            "amount",
            "months",
            "file",
            "score",
            "rate",
            "monthly",
            "revision",
        ]
        writer.writerow(keys)
        for r in db.execute("SELECT data FROM retail"):
            d = decrypted(r[0])
            if can(me, "export", dict(branch=d["branch"], maker=d["owner"])) and can(
                me, "see", dict(branch=d["branch"], maker=d["owner"])
            ):
                data = dict(summary(d), external=d["external"])
                writer.writerow(
                    [safe(data[k] if data[k] is not None else "") for k in keys]
                )
        audit(db, me["id"], "retail.exported")
        return Response("\ufeff" + buf.getvalue(), media_type="text/csv")


@api.get("/case/{ref}")
def detail(req: Request, ref: str):
    with transaction() as db:
        me = user(db, req)
        d = find(db, me, ref, "see" if can(me, "see") else "start")
        if not can(me, "see"):
            return summary(d)
        d.pop("contact")
        return dict(d, **summary(d), checks=checks(d))


@api.post("/case/{ref}/resend")
def resend(req: Request, ref: str, days: int = 7):
    require(1 <= days <= 30, "Choose 1–30 days", 422)
    with transaction() as db:
        me = user(db, req, "start")
        return issue(db, me, find(db, me, ref, "start"), days)


def linked(db, token, mode):
    row = db.execute(
        "SELECT data FROM retail JOIN retail_links USING(ref) WHERE token=? AND mode=? AND expires>?",
        (digest(token), mode, now()),
    ).fetchone()
    require(row, "Link expired or used. Ask the bank for another link.", 410)
    return decrypted(row[0])


def safe_view(d):
    l = d.get("ledger")
    return dict(
        ref=d["ref"],
        stage=d["stage"],
        product=d["product"],
        amount=d["amount"],
        months=d["months"],
        rules=d["rules"],
        offer=d.get("offer"),
        received=d.get("submitted"),
        verified=bool(d.get("verification", {}).get("documents")),
        bank=config()["bank"],
        ledgerUrl=os.getenv("LEDGER_APP_URL", ""),
        ledger=dict(rows=l["rows"], coverage=l["coverage"]) if l else None,
    )


class Access(Input):
    token: str = Field(min_length=20, max_length=100)
    mode: Literal["track", "apply"]


@api.post("/open")
def open_link(req: Request, v: Access):
    with transaction() as db:
        return safe_view(linked(db, v.token, v.mode))


@api.post("/send")
def send(
    token: str = Form(),
    product: str = Form(),
    amount: int = Form(),
    months: int = Form(),
    consent: bool = Form(),
    documents: list[UploadFile] = [],
    ledger_file: UploadFile | None = None,
    ledger_consent: bool = Form(False),
):
    with transaction() as db:
        d = linked(db, token, "apply")
        rule = d["rules"].get(product)
        require(
            d["stage"] == "Invited"
            and rule
            and rule["minimum"] <= amount <= rule["maximum"]
            and months in rule["terms"],
            "Check loan terms",
            422,
        )
    require(
        consent and 4 <= len(documents) <= 5,
        "Consent and four documents are required",
        422,
    )
    loaded = []
    for doc in documents:
        require(
            doc.filename.lower().endswith(
                (".jpg", ".jpeg", ".png", ".heic", ".heif", ".pdf")
            ),
            "Choose an image or PDF",
            422,
        )
        raw = doc.file.read(16 * files.MB + 1)
        require(len(raw) <= 16 * files.MB, "Maximum document size is 16 MB", 422)
        parts, _ = files.ingest(doc.filename, raw, False)
        require(
            len(parts) == 1 and len(parts[0][0]) <= 16 * files.MB,
            "Maximum document size is 16 MB",
            422,
        )
        loaded += parts
    require(
        len({m["sha"] for _, m in loaded}) == len(loaded),
        "Use different files for each document",
        422,
    )
    l = None
    if ledger_file:
        require(ledger_consent, "Confirm use of the Ledger file", 422)
        l = ledger.read(ledger_file.file.read(8 * files.MB + 1))
    with transaction() as db:
        d = linked(db, token, "apply")
        ref = d["ref"]
        db.execute("DELETE FROM retail_links WHERE ref=?", (ref,))
        if l:
            l["reused"] = bool(
                db.execute(
                    "SELECT 1 FROM retail WHERE fingerprint=?", (l["hash"],)
                ).fetchone()
            )
            d["ledger"] = l
        docs = []
        for i, m in enumerate(files.persist(db, loaded, ref)):
            db.execute("UPDATE uploads SET ref=? WHERE id=?", (ref, m["id"]))
            docs.append(
                dict(
                    id=m["id"],
                    kind=DOCS[i],
                    pages=m["pages"],
                    file=m["file"],
                    scan=m["scan"],
                )
            )
        d.update(
            documents=docs,
            product=product,
            amount=amount,
            months=months,
            stage="Under review",
            submitted=now(),
            consent=dict(
                at=now(),
                version=1,
                documents=True,
                ledger=bool(l),
                purpose="Review this application only",
            ),
        )
        status_token = secrets.token_urlsafe(32)
        d["expires"] = now() + 30 * 86400
        db.execute(
            "INSERT INTO retail_links VALUES(?,?,?,?)",
            (digest(status_token), ref, "track", d["expires"]),
        )
        write(db, d, "Applicant", "submitted")
        return dict(token=status_token, application=safe_view(d))


@api.get("/case/{ref}/file/{id}")
def original(req: Request, ref: str, id: str):
    with transaction() as db:
        me = user(db, req, "identity")
        d = find(db, me, ref, "identity")
        require(can(me, "see", dict(branch=d["branch"], maker=d["owner"])))
        item = next((v for v in d.get("documents", []) if v["id"] == id), None)
        require(item, "File unavailable", 404)
        raw = cipher().decrypt((directory() / "files" / id).read_bytes())
        audit(db, me["id"], "retail.document_exported · " + ref)
        ext = item["file"].rsplit(".", 1)[-1].lower()
        return Response(
            raw,
            media_type="application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename={id}.{ext}"},
        )


class Verify(Input):
    revision: int
    salary: float = Field(gt=0, le=10**9)
    emi: float = Field(ge=0, le=10**9)
    score: int = Field(ge=0, le=100)
    matched: bool
    documents: bool
    cib: Literal["Clear", "Review", "Unknown"]
    reason: str = Field(min_length=4, max_length=500)


@api.post("/case/{ref}/verify")
def verify(req: Request, ref: str, data: Verify):
    with transaction() as db:
        me = user(db, req, "edit")
        d = find(db, me, ref, "edit")
        require(
            d["stage"] in ("Under review", "On hold")
            and d["revision"] == data.revision,
            "Case changed. Refresh.",
            409,
        )
        d.update(
            verification=dict(data.model_dump(), by=me["id"]), stage="Under review"
        )
        write(db, d, me["id"], "verified")
        return summary(d)


class Decision(Input):
    revision: int
    action: Literal["offer", "hold", "decline"]
    reason: str = Field(min_length=4, max_length=500)


@api.post("/case/{ref}/decision")
def decide(req: Request, ref: str, data: Decision):
    with transaction() as db:
        me = user(db, req, "approve")
        d = find(db, me, ref, "approve")
        v = d.get("verification", {})
        require(
            me["id"] not in (v.get("by"), d["owner"]), "Independent officer required"
        )
        require(
            d["stage"] in ("Under review", "On hold")
            and d["revision"] == data.revision,
            "Case changed. Refresh.",
            409,
        )
        if data.action == "offer":
            p = proposed(d)
            require(
                p["eligible"] and (not me["limit"] or d["amount"] <= me["limit"]),
                "Review evidence, eligibility and approval limits",
                409,
            )
            l = d.get("ledger", {})
            d["offer"] = dict(
                at=now(),
                expires=now() + 7 * 86400,
                monthly=p["monthly"],
                rate=p["rate"],
                emi=v["emi"],
                salary=[bool(m["salary"]) for m in l.get("months", [])],
                bills=[m["bills"] and not m["late"] for m in l.get("months", [])],
                agreement=f"{config()['bank']} · Evaluation only. {d['product']} loan of BDT {d['amount']:,} over {d['months']} months at {p['rate']}% annually, monthly payment approximately BDT {p['monthly']:,}. No funds are disbursed in shadow mode.",
            )
        d.update(
            stage={"offer": "Offered", "hold": "On hold", "decline": "Declined"}[
                data.action
            ],
            decision=dict(by=me["id"], reason=data.reason),
        )
        write(db, d, me["id"], data.action)
        return summary(d)


class ResponseAction(Input):
    token: str
    action: Literal["withdraw", "accept", "change"]
    amount: int | None = None


@api.post("/respond")
def respond(data: ResponseAction):
    with transaction() as db:
        d = linked(db, data.token, "track")
        if data.action == "withdraw":
            require(
                d.get("ledger") and d["stage"] in ("Under review", "On hold"),
                "Withdrawal unavailable",
                409,
            )
            del d["ledger"]
            d.pop("verification", None)
            d["consent"].update(withdrawn=now(), ledger=False)
        else:
            require(
                d["stage"] == "Offered" and d["offer"]["expires"] >= now(),
                "Offer expired or already answered",
                409,
            )
            if data.action == "accept":
                d.update(stage="Accepted", accepted=now())
            else:
                r = d["rules"][d["product"]]
                require(
                    data.amount and r["minimum"] <= data.amount <= r["maximum"],
                    "Check the amount",
                    422,
                )
                d.update(amount=data.amount, stage="Under review")
                for key in ("decision", "offer", "verification"):
                    d.pop(key, None)
        write(db, d, "Applicant", data.action)
        return safe_view(d)
