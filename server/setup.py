"""Versioned bank policy and local verification capabilities."""

import importlib.metadata
import os
import shutil
import socket
import subprocess
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import Field

from . import llm
from .cases import Input, unseal
from .policy import CODES, DEFAULT_RULES, TYPES, WEIGHTS, assess, products
from .store import (
    MODULES,
    audit,
    can,
    complete,
    decrypted,
    encode,
    encrypted,
    get,
    modules,
    now,
    put,
    require,
    transaction,
    user,
)

api = APIRouter(prefix="/api/config")
SOURCES = [
    "National ID · EC",
    "NBR tax return",
    "ICAB DVS",
    "RJSC e-certificates",
    "CIB Online",
    "Land records",
    "Statement QR",
    "Trade licence issuers",
]
CONDITIONS = [
    "Always",
    "Above 5 lakh",
    "Above 40 lakh",
    "Secured only",
    "Limited company",
    "Partnership",
    "Optional",
]


class Check(Input):
    kind: str
    enabled: bool
    party: str
    condition: str
    days: int = Field(ge=0, le=3650)
    source: str
    checks: str


class Product(Input):
    name: str = Field(min_length=2, max_length=70)
    minimum: float = Field(ge=0)
    maximum: float = Field(gt=0, le=10**12)
    tenor: int = Field(gt=0, le=600)
    cover: float = Field(gt=0, le=100)
    checklist: list[Check] = Field(min_length=1, max_length=12)
    version: int = 0


class Rules(Input):
    version: int
    weights: dict[str, int]
    parameters: list[tuple[str, float, float, float, float]] = Field(
        min_length=7, max_length=30
    )
    maxAge: int = Field(ge=1, le=365)
    threshold: int = Field(ge=0, le=100)
    bands: list[int] = Field(min_length=3, max_length=3)
    reject: list[str]
    refer: list[str]


class Template(Input):
    issuer: str = Field(min_length=2, max_length=80)
    marker: str = Field(min_length=3, max_length=80)
    formats: str = Field(min_length=2, max_length=100)
    samples: int = Field(ge=0, le=50000)


class Registry(Input):
    version: int = 0
    sources: dict[str, Literal["Manual", "Off", "Local QR"]]
    templates: list[Template] = Field(max_length=100)


def registry(db):
    return get(
        db,
        "verify",
        {
            "version": 0,
            "sources": {
                k: "Local QR" if k == "Statement QR" else "Manual" for k in SOURCES
            },
            "templates": [],
        },
    )


@api.get("")
def settings(req: Request):
    with transaction() as db:
        user(db, req, "policy")
        return dict(
            modules=modules(db),
            model=llm.settings(),
            products=products(db),
            rules=get(db, "rules", DEFAULT_RULES),
            corporate=get(db, "corporate", DEFAULT_RULES),
            verify=registry(db),
            conditions=CONDITIONS,
            versions=get(db, "versions", [])[-50:][::-1],
            health=get(db, "health", {}),
        )


def version(db, actor, step, key, current, proposed):
    require(
        proposed["version"] == current.get("version", 0),
        "Configuration changed. Reload before publishing.",
        409,
    )
    proposed["version"] += 1
    versions = get(db, "versions", [])
    entry = dict(
        key=key, by=actor, at=now(), version=proposed["version"], id=len(versions) + 1
    )
    put(db, "history:" + str(entry["id"]), current)
    put(db, "versions", versions + [entry])
    complete(db, step)
    audit(db, actor, "Published " + key + " · v" + str(proposed["version"]))
    return proposed


@api.get("/history/{number}")
def previous(req: Request, number: int):
    with transaction() as db:
        user(db, req, "policy")
        return get(db, "history:" + str(number))


@api.post("/products")
def product(req: Request, data: Product):
    with transaction() as db:
        actor = user(db, req, "policy")["id"]
        rules = products(db)
        require(
            data.minimum < data.maximum
            and len({r.kind for r in data.checklist}) == len(data.checklist)
            and all(
                r.kind in TYPES and r.condition in CONDITIONS for r in data.checklist
            )
            and any(r.enabled and r.condition == "Always" for r in data.checklist),
            "Check the range and unique document rules. Require at least one document.",
            422,
        )
        rules[data.name] = version(
            db,
            actor,
            "products",
            data.name,
            rules.get(data.name, {}),
            data.model_dump(),
        )
        put(db, "products", rules)
        return data.name


def validate(data):
    require(
        data.weights.keys() == WEIGHTS.keys()
        and min(data.weights.values()) >= 0
        and sum(data.weights.values()) == 100,
        "Weights must total 100",
        422,
    )
    require(
        set(data.reject + data.refer) <= set(CODES)
        and not set(data.reject) & set(data.refer),
        "Overlapping or invalid CIB rules",
        422,
    )
    require(
        0 < data.bands[0] < data.bands[1] < data.bands[2] <= 100,
        "Set three increasing bands",
        422,
    )
    require(
        [r[0] for r in data.parameters[:7]]
        == [r[0] for r in DEFAULT_RULES["parameters"]]
        and len(set(r[0] for r in data.parameters)) == len(data.parameters)
        and all(
            k and -1e10 <= a <= b <= 1e10 and 0 <= partial <= full <= 100
            for k, a, b, full, partial in data.parameters
        )
        and sum(r[3] for r in data.parameters) > 0,
        "Review parameter names, bounds and points",
        422,
    )


@api.post("/rules")
def publish(
    req: Request,
    data: Rules,
    profile: Literal["SME", "Corporate"] = "SME",
    test: bool = False,
):
    with transaction() as db:
        me = user(db, req, "policy")
        validate(data)
        key = "rules" if profile == "SME" else "corporate"
        proposed = data.model_dump()
        if test:
            counts = {"same": 0, "stricter": 0, "looser": 0}
            for row in db.execute("SELECT data FROM cases ORDER BY rowid DESC"):
                c = unseal(row[0])
                if (
                    c["stage"] not in ("Approved", "Rejected")
                    or (profile == "Corporate") != c["product"].startswith("Corporate")
                    or (
                        me["branch"] != "*"
                        and c["branch"] not in me["branch"].split(",")
                    )
                ):
                    continue
                c.update(rules=proposed)
                c.pop("sampleScores", None)
                result = assess(c)
                pass_gate = (
                    not (result["blocked"] or result["referral"] or result["missing"])
                    and result["cib"] is not None
                    and result["cib"] >= data.bands[0]
                )
                counts[
                    "same"
                    if pass_gate == (c["stage"] == "Approved")
                    else "looser"
                    if pass_gate
                    else "stricter"
                ] += 1
                if sum(counts.values()) == 20:
                    break
            audit(db, me["id"], "Back-tested proposed scorecard")
            return counts
        put(
            db,
            key,
            version(
                db, me["id"], "rules", profile, get(db, key, DEFAULT_RULES), proposed
            ),
        )
        return True


@api.post("/verify")
def verify_settings(req: Request, data: Registry):
    with transaction() as db:
        me = user(db, req, "policy")
        require(
            set(data.sources) == set(SOURCES)
            and all(
                v != "Local QR" or k == "Statement QR" for k, v in data.sources.items()
            ),
            "Invalid verification methods",
            422,
        )
        require(
            len(set(r.issuer.casefold() for r in data.templates))
            == len(data.templates),
            "Duplicate issuer",
            422,
        )
        put(
            db,
            "verify",
            version(
                db, me["id"], "verify", "Verification", registry(db), data.model_dump()
            ),
        )
        return True


@api.post("/health")
def probe(req: Request):
    with transaction() as db:
        me = user(db, req, "policy")
    result = {
        name: importlib.metadata.version(name)
        for name in ("pdfplumber", "zxing-cpp", "pillow", "openpyxl")
    }
    result["Local model"] = llm.probe()
    result["Tesseract"] = "Unavailable"
    if shutil.which("tesseract"):
        try:
            langs = subprocess.check_output(
                ["tesseract", "--list-langs"], timeout=5, text=True
            ).splitlines()[1:]
            result["Tesseract"] = " · ".join(langs)
        except (OSError, subprocess.SubprocessError):
            pass
    result["ClamAV"] = "Not configured"
    if os.getenv("CLAMD_HOST"):
        result["ClamAV"] = "Unavailable"
        try:
            with socket.create_connection(
                (os.environ["CLAMD_HOST"], 3310), timeout=3
            ) as sock:
                sock.sendall(b"zPING\0")
                if sock.recv(32).startswith(b"PONG"):
                    result["ClamAV"] = "Online"
        except OSError:
            pass
    with transaction() as db:
        put(db, "health", dict(at=now(), checks=result))
        audit(db, me["id"], "Checked local verification services")
        return result


from . import intake, retail, voice


def module_values(db):
    values = {
        "modules": modules(db),
        "retail_rules": get(db, "retail_rules", retail.RULES),
    }
    if modules(db)["intake"]:
        values["intake_kinds"] = get(db, "intake_kinds", intake.KINDS)
    if modules(db)["voice"]:
        values["voice_guides"] = voice.guides(db)
    return values


@api.post("/retail_rules")
def set_retail(req: Request, data: dict):
    return propose_settings(req, "retail_rules", data)


@api.post("/voice_guides")
def set_guides(req: Request, data: dict):
    return propose_settings(req, "voice_guides", data)


@api.post("/intake_kinds")
def set_kinds(req: Request, data: dict):
    return propose_settings(req, "intake_kinds", data)


def validate_settings(key, values):
    if key == "retail_rules":
        return retail.validate(values)
    if key == "voice_guides":
        return voice.validate(values)
    if key == "intake_kinds":
        return intake.validate(values)
    if key == "modules":
        require(
            isinstance(values, dict)
            and values.keys() == MODULES.keys()
            and all(type(v) is bool for v in values.values()),
            "Supply all three module switches",
            422,
        )
        return values
    require(False, "Unknown configuration", 404)


@api.get("/modules")
def list_modules(req: Request):
    with transaction() as db:
        user(db, req, "policy")
        values = module_values(db)
        return dict(
            settings=values,
            versions={key: get(db, "version:" + key, 0) for key in values},
            model=llm.settings(),
            pending=[
                dict(
                    id=r["id"],
                    creator=r["creator"],
                    key=r["target"],
                    **decrypted(r["body"]),
                )
                for r in db.execute(
                    "SELECT * FROM changes WHERE kind='config' AND state='Pending' ORDER BY id"
                )
            ],
        )


@api.post("/modules")
def set_modules(req: Request, data: dict):
    return propose_settings(req, "modules", data)


def propose_settings(req, key, data):
    with transaction() as db:
        me = user(db, req, "policy")
        require(key in module_values(db), "Module unavailable", 404)
        values = validate_settings(key, data.get("settings", data))
        rev = get(db, "version:" + key, 0)
        require(
            rev == data.get("version", rev), "Refresh before requesting a change", 409
        )
        require(
            not db.execute(
                "SELECT 1 FROM changes WHERE kind='config' AND target=? AND state='Pending'",
                (key,),
            ).fetchone(),
            "Another proposal is pending",
            409,
        )
        require(len(encode(values)) <= 500000, "Settings too large", 422)
        ident = db.execute(
            "INSERT INTO changes(kind,target,body,creator,created) VALUES('config',?,?,?,?)",
            (key, encrypted({"settings": values, "version": rev}), me["id"], now()),
        ).lastrowid
        audit(db, me["id"], "Requested configuration change · " + key)
        return {"id": ident}


def review_settings(db, me, item, accept):
    require(can(me, "policy") and can(me, "manage") and me["id"] != item["creator"])
    key = item["target"]
    if accept:
        payload = decrypted(item["body"])
        require(key in module_values(db), "Module unavailable", 404)
        new = validate_settings(key, payload["settings"])
        current = dict(
            settings=module_values(db)[key], version=get(db, "version:" + key, 0)
        )
        published = version(
            db,
            me["id"],
            "workspace",
            key,
            current,
            dict(settings=new, version=payload["version"]),
        )
        put(db, key, new)
        put(db, "version:" + key, published["version"])
    state = "Approved" if accept else "Declined"
    db.execute(
        "UPDATE changes SET state=?,reviewer=? WHERE id=?",
        (state, me["id"], item["id"]),
    )
    audit(db, me["id"], f"{state} {key} requested by {item['creator']}")
    return {"state": state}
