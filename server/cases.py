import datetime as dt
import json
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from .policy import CODES, DEFAULT_RULES, PRODUCTS, TYPES, assess, products
from .store import (
    audit,
    can,
    cipher,
    defaults,
    digest,
    encode,
    get,
    now,
    put,
    require,
    transaction,
    user,
)

api = APIRouter(prefix="/api")
closed = {"Approved", "Rejected"}


@api.post("/sample")
def sample(req: Request):
    from .samples import load_samples

    with transaction() as db:
        me = user(db, req, "start")
        require(
            get(db, "sample") and me["base"] == "Maker",
            "Use a training workspace and sign in as a maker",
        )
        return load_samples(db, me)


class Input(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        allow_inf_nan=False,
        extra="forbid",
        str_max_length=256,
    )


class Flow(Input):
    month: str = Field(min_length=1)
    credit: float = Field(ge=0, le=10**14)
    debit: float = Field(ge=0, le=10**14)
    balance: float = Field(ge=-(10**14), le=10**14)


class Financial(Input):
    icrrs: int = Field(default=0, ge=0, le=6)
    turnover: float = Field(default=0, ge=0, le=10**14)
    tax: float = Field(default=0, ge=0)
    debt: float = Field(default=0, ge=0)
    net: float = 0
    collateral: float = Field(default=0, ge=0)
    sector: int = Field(default=0, ge=0, le=100)
    management: int = Field(default=0, ge=0, le=100)


class Facility(Input):
    kind: str
    lender: str
    limit: float = Field(ge=0)
    outstanding: float = Field(ge=0)
    overdue: float = Field(ge=0)
    code: str = Field(pattern="^(UC|SMA|SS|DF|BL|BLW)$")
    history: list[str] = Field(default=[], max_length=24)


class Party(Input):
    type: str
    name: str = Field(min_length=1)
    date: int = Field(ge=0)
    code: str = Field(pattern="^(UC|SMA|SS|DF|BL|BLW)$")
    facilities: list[Facility] = Field(default=[], max_length=200)
    npi: int = Field(default=0, ge=0)
    recentNpi: int = Field(default=0, ge=0)
    requests: int = Field(default=0, ge=0)
    rescheduled: int = Field(default=0, ge=0)
    terminated: int = Field(default=0, ge=0)
    pg: int = Field(default=0, ge=0)
    forced: bool = False
    stay: bool = False
    days: int = Field(default=0, ge=0)
    emi: float = Field(default=0, ge=0)
    extra: dict[str, float] = {}
    vintages: list[float] = Field(default=[], max_length=12)


class Application(Input):
    name: str = Field(min_length=2, max_length=120)
    amount: float = Field(gt=0, le=10**12)
    product: str = PRODUCTS[0]
    branch: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,24}$")
    legal: str = "Proprietorship"
    tin: str = ""
    nid: str = ""
    cif: str = ""
    rm: str = ""
    external: str = ""
    secured: bool = False
    guarantor: str = ""
    sister: str = ""
    established: str = ""
    remarks: str = ""
    turnover: float = Field(ge=0, default=0)
    files: dict[str, str] = {}


def seal(data):
    return cipher().encrypt(encode(data).encode())


def unseal(data):
    return json.loads(cipher().decrypt(data))


def save(db, c, actor, event):
    c["revision"] += 1
    c["updated"] = now()
    db.execute(
        "UPDATE cases SET data=?,revision=? WHERE ref=?",
        (seal(c), c["revision"], c["ref"]),
    )
    audit(db, actor, event, c["ref"])


def find(db, ref, me, permission=None):
    row = db.execute("SELECT data FROM cases WHERE ref=?", (ref,)).fetchone()
    require(row, "Case not found", 404)
    c = unseal(row[0])
    require(
        can(me, permission, c)
        if permission
        else can(me, "see", c) or can(me, "start", c)
    )
    return c


def attach(db, c, staff, files, owner=None):
    seen = {d["sha"] for d in c["documents"]}
    added = 0
    packs = {}
    for key, kind in files.items():
        row = db.execute(
            "SELECT * FROM uploads WHERE id=? AND owner=? AND ref IS NULL",
            (key, owner or staff),
        ).fetchone()
        require(row, "Upload no longer available", 409)
        if row["sha"] in seen:
            continue
        seen.add(row["sha"])
        meta = unseal(row["meta"])
        if "pack" in meta:
            info = meta["pack"]
            require(
                not kind or kind == meta["kind"],
                "Keep the original Rosid checklist types",
                422,
            )
            packs.setdefault(info["hash"], []).append(meta)
        if kind:
            require(kind in TYPES, "Unknown file type", 422)
            meta["kind"] = kind
        verify = get(db, "verify", {})
        if meta["kind"] == "Bank statement":
            if verify.get("sources", {}).get("Statement QR") == "Off":
                meta["signals"] = [s for s in meta["signals"] if s[0] != "qr.present"]
            for template in verify.get("templates", []):
                text = meta["text"].casefold()
                if template["samples"] >= 5 and template["issuer"].casefold() in text:
                    if template["marker"].casefold() not in text:
                        meta["signals"].append(
                            [
                                "template.marker",
                                "High",
                                "Expected issuer text missing · " + template["issuer"],
                            ]
                        )
                        if meta["score"] is not None:
                            meta["score"] = max(0, meta["score"] - 25)
        meta["version"] = 1
        for old in c["documents"]:
            if old["file"] == meta["file"] and not old.get("superseded"):
                # Replace automatically extracted inputs, preserving any officer edits.
                if old.get("party") and old["party"] in c["parties"]:
                    c["parties"].remove(old["party"])
                if old.get("flows") and old["flows"] == c["flows"]:
                    c["flows"] = []
                old["superseded"] = True
                meta["version"] = old["version"] + 1
        c["documents"].append(meta)
        db.execute("UPDATE uploads SET ref=? WHERE id=?", (c["ref"], key))
        audit(
            db,
            staff,
            "File attached · " + meta["kind"] + " · " + row["sha"][:12],
            c["ref"],
        )
        added += 1
        if meta["kind"] == "Bank statement" and meta.get("flows") and not c["flows"]:
            c["flows"] = meta["flows"]
        if meta["kind"] == "CIB report" and meta.get("party"):
            c["parties"].append(meta["party"])
        for field in ("turnover", "tax", "net", "debt", "collateral"):
            if not c["financial"][field] and field in meta["fields"]:
                c["financial"][field] = meta["fields"][field]
    for pages in packs.values():
        info = pages[0]["pack"]
        require(
            len(pages) == pages[0]["packPages"],
            "Attach every page from the Rosid pack together",
            422,
        )
        c.setdefault("packs", []).append(info)
        audit(
            db,
            staff,
            "intake_pack.imported · "
            + encode({k: v for k, v in info.items() if k != "missing"}),
            c["ref"],
        )
    return added


def create_case(db, me, app, origin="Manual", ref=None):
    policy = products(db).get(app.product)
    require(policy, "Unknown product", 422)
    require(
        policy["minimum"] <= app.amount <= policy["maximum"],
        "Amount outside product limits",
        422,
    )
    if app.external:
        require(
            not db.execute(
                "SELECT ref FROM cases WHERE external=?", (digest(app.external),)
            ).fetchone(),
            "Duplicate application",
            409,
        )
    if not ref:
        number = db.execute("SELECT coalesce(max(rowid),0)+1001 FROM cases").fetchone()[
            0
        ]
        ref = f"LN-{dt.date.today():%y}-{number:05d}"
    c = dict(
        **app.model_dump(exclude={"files", "turnover"}),
        ref=ref,
        maker=me["id"],
        stage="Under review",
        created=now(),
        revision=0,
        origin=origin,
        policy=policy,
        rules=get(
            db,
            "corporate" if app.product.startswith("Corporate") else "rules",
            DEFAULT_RULES,
        ),
        financial=Financial(turnover=app.turnover).model_dump(),
        flows=[],
        parties=[],
        reviews={},
        requests=[],
        documents=[],
        history=[],
        recommendation=None,
    )
    require(me.get("system") or can(me, "start", c))
    db.execute(
        "INSERT INTO cases VALUES(?,?,?,?)",
        (ref, digest(app.external) if app.external else None, 0, seal(c)),
    )
    attach(db, c, me["id"], app.files)
    save(db, c, me["id"], "Case created · " + origin)
    return c


def summary(c, me):
    a = assess(c)
    data = {
        k: c[k]
        for k in (
            "ref",
            "maker",
            "name",
            "product",
            "amount",
            "branch",
            "stage",
            "created",
            "updated",
            "revision",
            "origin",
            "cif",
            "external",
        )
    }
    data.update(
        required=len(a["needed"]),
        received=len(a["needed"]) - len(a["missing"]),
        files=len(c["documents"]),
        requests=len(c["requests"]),
    )
    if can(me, "see", c):
        flags = [
            f
            for f in a["flags"]
            if not f["review"] or f["review"]["state"] != "Dismissed"
        ]
        data.update(
            {k: a[k] for k in ("auth", "cib", "worst", "cash", "risk", "grade")}
        )
        data.update(
            signal=flags[0]["message"] if flags else "",
            levels=[f["level"] for f in flags],
            minutes=(c["history"][0]["at"] - c["created"]) / 60
            if c["history"]
            else None,
        )
    return data


def details(c, me):
    if not can(me, "see", c):
        return {
            **summary(c, me),
            "missing": assess(c)["missing"],
            "requests": c["requests"],
        }
    result = {**c, **assess(c)}
    if not can(me, "identity", c):
        result["nid"] = "•••• " + c["nid"][-4:] if c["nid"] else ""
        for d in result["documents"]:
            d["fields"].pop("nid", None)
            d.pop("text", None)
            d.pop("hints", None)
    return result


@api.get("/cases")
def queue(req: Request, q: str = ""):
    with transaction() as db:
        me = user(db, req)
        rows = []
        if can(me, "start") or can(me, "see"):
            for row in db.execute("SELECT data FROM cases ORDER BY rowid DESC"):
                c = unseal(row[0])
                if not (can(me, "see", c) or can(me, "start", c)):
                    continue
                if (
                    q
                    and q.casefold()
                    not in " ".join(
                        c[k]
                        for k in ("name", "ref", "tin", "nid", "cif", "external")
                        if k != "nid" or can(me, "identity", c)
                    ).casefold()
                ):
                    continue
                rows.append(summary(c, me))
        return {
            "items": rows,
            "products": products(db),
            "types": TYPES,
            "layouts": {
                key: get(db, "metrics:" + key)
                for key in [
                    "me:" + me["id"],
                    "all",
                    *[
                        "role:" + r
                        for r in (
                            get(db, "roles", defaults())
                            if can(me, "manage")
                            else [me["role"]]
                        )
                    ],
                ]
            },
            "roles": list(get(db, "roles", defaults())),
            "lastPull": get(db, "lastPull", 0),
            "system": get(db, "connector", {}).get("system", ""),
            "dead": db.execute(
                "SELECT count(*) FROM jobs WHERE state='Dead letter'"
            ).fetchone()[0],
            "pending": db.execute(
                "SELECT count(*) FROM jobs WHERE kind NOT LIKE 'llm.%' AND state!='Done'"
            ).fetchone()[0],
        }


@api.post("/cases")
def create(req: Request, app: Application):
    with transaction() as db:
        return create_case(db, user(db, req, "start"), app)["ref"]


@api.get("/cases/{ref}")
def read_case(ref: str, req: Request):
    with transaction() as db:
        me = user(db, req)
        return details(find(db, ref, me), me)


class Action(Input):
    revision: int
    reason: str = ""
    state: str = ""
    source: str = ""
    files: dict[str, str] = {}
    financial: Financial | None = None
    flows: list[Flow] = Field(default=[], max_length=500)
    parties: list[Party] = Field(default=[], max_length=100)


def record(c, me, operation, data):
    c["history"].append(
        dict(
            by=me["id"],
            at=now(),
            operation=operation,
            reason=data.reason,
            state=data.state,
        )
    )


@api.post("/cases/{ref}/{operation}")
def mutate(req: Request, ref: str, operation: str, data: Action):
    perm = {
        "attach": "start",
        "request": "request",
        "financial": "edit",
        "cib": "edit",
        "review": "edit",
        "verify": "edit",
        "label": "edit",
        "recommend": "recommend",
        "decision": "approve",
    }.get(operation)
    require(perm, "Unknown operation", 404)
    with transaction() as db:
        me = user(db, req, perm)
        c = find(db, ref, me, perm)
        require(
            c["revision"] == data.revision,
            "Case changed. Reload before continuing.",
            409,
        )
        require(c["stage"] not in closed, "Case already decided", 409)
        if operation in ("request", "verify", "review", "recommend", "decision"):
            require(len(data.reason) >= 3, "Include a reason", 422)
        if operation == "attach":
            require(
                attach(db, c, me["id"], data.files) > 0, "All files are duplicates", 409
            )
        elif operation == "request":
            c["requests"].append(dict(by=me["id"], at=now(), reason=data.reason))
        elif operation == "financial":
            require(data.financial, "Missing financial data", 422)
            c.update(
                financial=data.financial.model_dump(),
                flows=[r.model_dump() for r in data.flows],
            )
        elif operation == "cib":
            for p in data.parties:
                require(
                    p.date <= now()
                    and all(
                        code in CODES + [""] for f in p.facilities for code in f.history
                    ),
                    "Invalid date or history",
                    422,
                )
            c["parties"] = [p.model_dump() for p in data.parties]
        elif operation == "review":
            require(
                data.state in ("Confirmed", "Dismissed")
                and data.source in [f["id"] for f in assess(c)["flags"]],
                "Select a signal",
                422,
            )
            c["reviews"][data.source] = dict(
                state=data.state, reason=data.reason, by=me["id"]
            )
        elif operation in ("verify", "label"):
            doc = next((d for d in c["documents"] if d["id"] == data.source), None)
            require(
                doc and not doc.get("superseded"), "Unknown or superseded file", 422
            )
            if operation == "label":
                require(data.state in TYPES, "Unknown type", 422)
                doc["kind"] = data.state
            else:
                require(
                    data.state in ("Verified", "Mismatch", "Pending"),
                    "Invalid result",
                    422,
                )
                doc.update(verified=data.state, note=data.reason, reviewer=me["id"])
        else:
            require(
                data.state in ("Approve", "Reject", "Return", "Escalate"),
                "Choose a decision",
                422,
            )
            a = assess(c)
            if operation == "recommend":
                require(
                    data.state in ("Approve", "Reject", "Escalate"),
                    "Choose a recommendation",
                    422,
                )
                c["recommendation"] = dict(
                    by=me["id"], reason=data.reason, state=data.state, at=now()
                )
                c["stage"] = "With checker"
            else:
                require(
                    c["recommendation"] and c["stage"] == "With checker",
                    "A maker must recommend first",
                    409,
                )
                require(
                    me["id"] not in (c["maker"], c["recommendation"]["by"]),
                    "A maker cannot decide the same case",
                )
                if data.state in ("Approve", "Reject"):
                    require(c["amount"] <= me["limit"], "Outside approval limit")
                if data.state == "Approve":
                    require(
                        not a["blocked"]
                        and not a["referral"]
                        and not a["missing"]
                        and a["risk"] is not None,
                        "Resolve missing documents, thresholds or committee referral first",
                        409,
                    )
                    require(
                        all(f["review"] for f in a["flags"]),
                        "Review all signals before approval",
                        409,
                    )
                c["stage"] = {
                    "Approve": "Approved",
                    "Reject": "Rejected",
                    "Return": "Under review",
                    "Escalate": "Committee",
                }[data.state]
                if c["stage"] in closed:
                    db.execute(
                        "INSERT INTO jobs(at,ref,kind,state,detail) VALUES(?,?,'Decision','Held','Shadow mode')",
                        (now(), ref),
                    )
                elif data.state == "Return":
                    c["recommendation"] = None
        if operation not in ("recommend", "decision"):
            c["recommendation"] = None
            c["stage"] = "Awaiting docs" if operation == "request" else "Under review"
            if operation in ("financial", "cib", "attach", "verify", "label"):
                c["reviews"] = {}
            if operation in ("financial", "cib", "attach"):
                c.pop("sampleScores", None)
        record(c, me, operation, data)
        save(db, c, me["id"], operation.capitalize() + " · " + data.state)
        return {"ref": ref, "revision": c["revision"]}


@api.get("/audit")
def trail(req: Request, ref: str = ""):
    with transaction() as db:
        me = user(db, req, "audit")
        if ref:
            find(db, ref, me, "audit")
        query = "SELECT * FROM audit WHERE (?='' OR ref=?)"
        params = [ref, ref]
        if me["permissions"]["audit"] != "full":
            query += " AND (actor=? OR ref IN (SELECT ref FROM cases WHERE ref=?))"
            params.extend([me["id"], ref])
        if me["branch"] != "*" and not ref:
            visible = {
                row[0]
                for row in db.execute("SELECT ref,data FROM cases")
                if can(me, "audit", unseal(row[1]))
            }
        else:
            visible = None
        return [
            dict(r)
            for r in db.execute(query + " ORDER BY id DESC LIMIT 2000", params)
            if visible is None or r["ref"] in visible or r["actor"] == me["id"]
        ]


class Metric(Input):
    label: str = Field(min_length=1, max_length=32)
    viz: Literal["Trend", "Ring", "Bullet", "Class", "Severity"]
    filter: (
        Literal["Authenticity below", "Amount above", "Age over (days)", "Risk above"]
        | None
    ) = None
    product: str = ""
    limit: float = Field(default=0, ge=0, le=10**14)


@api.post("/layouts")
def layout(req: Request, scope: str, items: list[Metric] | None = None):
    with transaction() as db:
        me = user(db, req)
        require(
            scope == "me:" + me["id"]
            or (
                can(me, "manage")
                and (
                    scope == "all"
                    or scope in ["role:" + r for r in get(db, "roles", defaults())]
                )
            )
        )
        require(
            items is None or 1 <= len(items) <= 6,
            "Pick up to six metrics",
            422,
        )
        put(db, "metrics:" + scope, [m.model_dump() for m in items] if items else None)
        audit(db, me["id"], "Dashboard layout saved")
        return True


@api.post("/report/{ref}")
def report(req: Request, ref: str):
    with transaction() as db:
        me = user(db, req, "export")
        c = find(db, ref, me, "export")
        require(can(me, "see", c))
        values = assess(c)
        fields = {
            "requests": c["requests"],
            "authenticity": values["auth"],
            "cib": values["cib"],
            "flags": [f["code"] for f in values["flags"]],
            "decision": c["stage"] if c["stage"] in closed else None,
            "status": c["stage"],
        }
        mapping = get(db, "connector", {}).get("output", {})
        audit(db, me["id"], "Exported shadow review", ref)
        return {
            "mode": "Shadow · review only",
            "case": summary(c, me),
            "policy": c["policy"]["name"],
            "rulesVersion": c["rules"]["version"],
            "documents": [
                {k: d[k] for k in ["kind", "sha", "version", "verified"]}
                for d in c["documents"]
            ],
            "missing": values["missing"],
            "flags": values["flags"],
            "history": c["history"],
            "mappedValues": {mapping.get(k) or k: v for k, v in fields.items()},
        }
