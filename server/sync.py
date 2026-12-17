"""Read-only adapters. Only operators choose endpoints or supply credentials."""

import asyncio
import csv
import hashlib
import hmac
import io
import json
import os
import ssl
import threading
from urllib.parse import urlsplit
import httpx
import paramiko
from fastapi import APIRouter, Request, HTTPException
from pydantic import Field
from .store import (
    get,
    put,
    now,
    require,
    audit,
    transaction,
    user,
    can,
    complete,
    digest,
)
from .cases import Input, create_case, unseal
from .imports import FIELDS, REQUIRED, verify
from .files import scan

api = APIRouter()
lock = threading.Lock()
MAPPING = {
    "external": "application.id",
    "product": "application.product",
    "amount": "application.amount",
    "branch": "application.branch.code",
    "rm": "application.rm.id",
    "name": "customer.trade_name",
    "legal": "customer.constitution",
    "tin": "customer.etin",
    "nid": "customer.owner.nid",
    "cif": "customer.cif",
    "guarantor": "application.guarantors",
    "sister": "customer.related_entities",
    "turnover": "customer.turnover",
}
OUT = {
    "requests": "application.doc_requests",
    "authenticity": "application.ext.doc_score",
    "cib": "application.ext.cib_score",
    "flags": "application.ext.flags",
    "decision": "application.ext.decision",
    "status": "application.status",
}
SYSTEMS = [
    "Sample",
    "REST",
    "SFTP",
    "Salesforce",
    "Dataverse",
    "Twenty",
    "CSV",
    "Manual",
]
MAX = 16 * 1024 * 1024
required = REQUIRED | {"external"}


class Connector(Input):
    system: str = "Sample"
    mapping: dict[str, str] = MAPPING
    output: dict[str, str] = OUT
    interval: int = Field(default=0, ge=0, le=1440)
    version: int = 0


def validate(config):
    require(
        config.system in SYSTEMS and (config.interval == 0 or config.interval >= 5),
        "Invalid system or schedule",
        422,
    )
    if config.system in ("Manual", "CSV"):
        require(config.interval == 0, "File and manual intake do not poll", 422)
        return
    paths = [v for v in config.mapping.values() if v]
    require(
        config.mapping.keys() <= FIELDS
        and set(config.output) <= set(OUT)
        and all(config.mapping.get(k) for k in required)
        and len(set(paths)) == len(paths),
        "Map the five required fields, using distinct source names",
        422,
    )
    require(
        all(
            len(x) <= 160 and all(k and not k.startswith("__") for k in x.split("."))
            for x in paths + list(config.output.values())
            if x
        ),
        "Invalid field path",
        422,
    )


def examples():
    return [
        {
            "application": {
                "id": f"DEMO-{i + 1}",
                "amount": (i + 1) * 550000,
                "product": "WC",
                "branch": {"code": "0112"},
                "rm": {"id": "TEST-RM"},
            },
            "customer": {
                "trade_name": name,
                "constitution": "PROP",
                "cif": "TEST-" + str(i + 1),
            },
        }
        for i, name in enumerate(
            ["Example Flour Mills", "Sample Textiles", "Training Agro Ltd"]
        )
    ]


def value(row, path):
    if not path:
        return ""
    if path in row:
        return row[path]
    for key in path.split("."):
        if not isinstance(row, dict):
            return ""
        row = row.get(key, "")
    return row


def mapped(rows, config):
    result = []
    for row in rows:
        require(isinstance(row, dict), "Expected a list of applications", 422)
        app = {}
        for k, path in config.mapping.items():
            v = value(row, path)
            if v is None or v == "":
                continue
            if isinstance(v, list):
                v = ", ".join(
                    str(item.get("name", "")) if isinstance(item, dict) else str(item)
                    for item in v
                )
            app[k] = str(v)
        require(
            app.get("external", "").strip(),
            "Every synced application needs an external ID",
            422,
        )
        result.append(app)
    return result


def https(url):
    p = urlsplit(url)
    require(
        p.scheme == "https" and p.hostname and not p.username and not p.password,
        "Configure an operator-approved HTTPS endpoint",
        422,
    )
    return url


def credentials(client):
    if os.getenv("LOS_TOKEN_URL"):
        form = {
            "grant_type": "client_credentials",
            "client_id": os.environ["LOS_CLIENT_ID"],
            "client_secret": os.environ["LOS_CLIENT_SECRET"],
        }
        if os.getenv("LOS_SCOPE"):
            form["scope"] = os.environ["LOS_SCOPE"]
        response = client.post(https(os.environ["LOS_TOKEN_URL"]), data=form)
        response.raise_for_status()
        return response.json()["access_token"]
    return os.environ["LOS_TOKEN"]


def receive(system):
    if system == "Sample":
        return examples()
    require(
        system == os.getenv("LOS_SYSTEM"),
        "Configure this system on the server first",
        422,
    )
    if system == "SFTP":
        with paramiko.SSHClient() as client:
            client.load_host_keys(os.environ["LOS_KNOWN_HOSTS"])
            client.connect(
                os.environ["LOS_HOST"],
                port=int(os.getenv("LOS_PORT", "22")),
                username=os.environ["LOS_USER"],
                key_filename=os.environ["LOS_PRIVATE_KEY"],
                timeout=12,
                banner_timeout=12,
                auth_timeout=12,
                look_for_keys=False,
                allow_agent=False,
            )
            with client.open_sftp() as sftp:
                sftp.get_channel().settimeout(20)
                with sftp.open(os.environ["LOS_MANIFEST"], "rb") as f:
                    raw = f.read(MAX + 1)
        require(len(raw) <= MAX, "Manifest too large", 413)
        scan(raw)
        return list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    url = https(os.environ["LOS_URL"])
    with httpx.Client(
        timeout=20,
        trust_env=False,
        verify=ssl.create_default_context(cafile=os.getenv("LOS_CA") or None),
        follow_redirects=False,
    ) as client:
        headers = {
            "Authorization": "Bearer " + credentials(client),
            "Accept": "application/json",
        }
        with client.stream("GET", url, headers=headers) as r:
            r.raise_for_status()
            body = bytearray()
            for part in r.iter_bytes():
                body.extend(part)
                require(len(body) <= MAX, "Feed too large", 413)
    data = json.loads(body)
    if isinstance(data, list):
        return data
    require(isinstance(data, dict), "Invalid upstream response", 422)
    require(
        not (
            data.get("nextRecordsUrl")
            or data.get("@odata.nextLink")
            or data.get("pageInfo", {}).get("hasNextPage")
        ),
        "Feed is paginated. Use a bounded manifest.",
        422,
    )
    key = (
        os.getenv("LOS_LIST_PATH")
        or {
            "REST": "applications",
            "Salesforce": "records",
            "Dataverse": "value",
            "Twenty": "data.opportunities",
        }[system]
    )
    return value(data, key)


def read(db):
    return Connector.model_validate(get(db, "connector", {}))


def public_info():
    system = os.getenv("LOS_SYSTEM", "")
    return {
        "system": system,
        "host": urlsplit(os.getenv("LOS_URL", "")).hostname
        if system != "SFTP"
        else os.getenv("LOS_HOST"),
        "auth": "SSH key"
        if system == "SFTP"
        else "OAuth · client credentials"
        if os.getenv("LOS_TOKEN_URL")
        else "Bearer token",
        "signed": bool(os.getenv("LOS_WEBHOOK_SECRET")),
    }


def job(db, actor, state, detail):
    db.execute(
        "INSERT INTO jobs(at,kind,state,detail) VALUES(?,'Pull',?,?)",
        (now(), state, detail),
    )
    audit(db, actor, "Pull · " + state + " · " + detail)


def process(db, config, rows, actor, mode):
    require(
        isinstance(rows, list) and len(rows) <= 5000,
        "Expected at most 5000 applications",
        422,
    )
    system = dict(id="LOS", system=True)
    apps, errors = verify(
        db, system, mapped(rows, config), skip_existing=mode != "test"
    )
    if mode == "test":
        # Existing IDs are legitimate on repeat pulls.
        errors = [e for e in errors if e[1] != "Application ID already used"]
        audit(db, actor, "Connector test · " + str(len(rows)) + " applications")
        return dict(received=len(rows), created=0, errors=errors[:50])
    require(
        not errors,
        "Invalid feed · row " + str(errors[0][0]) + " · " + errors[0][1]
        if errors
        else "",
        422,
    )
    for application in apps:
        create_case(
            db,
            system,
            application,
            "Sample pull" if config.system == "Sample" else "LOS",
        )
    put(db, "lastPull", now())
    put(db, "failures", 0)
    job(db, actor, "Done", f"{len(apps)} created · {len(rows) - len(apps)} skipped")
    return dict(received=len(rows), created=len(apps), errors=[])


def fetch(config, actor, test=False):
    validate(config)
    require(
        config.system not in ("CSV", "Manual"), "Use manual intake or bulk upload", 422
    )
    require(lock.acquire(blocking=False), "Another pull is running", 409)
    try:
        rows = receive(config.system)
        with transaction() as db:
            require(
                config.version == read(db).version, "Settings changed during pull", 409
            )
            return process(db, config, rows, actor, "test" if test else "pull")
    except Exception as error:
        with transaction() as db:
            if not test:
                fails = get(db, "failures", 0) + 1
                put(db, "failures", fails)
                job(
                    db,
                    actor,
                    "Failed" if fails < 3 else "Dead letter",
                    "Check credentials, feed shape and mapping",
                )
            else:
                audit(db, actor, "Connector test failed")
        if isinstance(error, HTTPException):
            raise
        raise HTTPException(
            502, "Pull failed. Check the server settings and upstream response."
        ) from None
    finally:
        lock.release()


@api.get("/api/connector")
def connector(req: Request):
    with transaction() as db:
        user(db, req, "connect")
        return dict(
            config=read(db),
            server=public_info(),
            systems=SYSTEMS,
            example=examples()[0],
            default=MAPPING,
        )


@api.post("/api/connector")
def save(req: Request, data: Connector):
    validate(data)
    with transaction() as db:
        me = user(db, req, "connect")
        require(data.version == read(db).version, "Configuration changed", 409)
        if data.system not in ("Manual", "CSV", "Sample"):
            require(
                data.system == os.getenv("LOS_SYSTEM"),
                "Set LOS_SYSTEM on the server",
                422,
            )
        if data.system == "Sample":
            require(not data.interval, "Sample pulls only run manually", 422)
        data.version += 1
        put(db, "connector", data.model_dump())
        put(db, "lastAttempt", now())
        put(db, "failures", 0)
        if data.system not in ("Manual", "CSV"):
            put(
                db,
                "sharedMaps",
                {
                    **get(db, "sharedMaps", {}),
                    "LOS sync · applications": {
                        v: k for k, v in data.mapping.items() if v
                    },
                },
            )
        complete(db, "connector")
        audit(db, me["id"], "Connector saved · " + data.system)
        return data


@api.post("/api/connector/test")
def test(req: Request, data: Connector):
    with transaction() as db:
        me = user(db, req, "connect")
    return fetch(data, me["id"], True)


@api.post("/api/pull")
def pull(req: Request):
    with transaction() as db:
        me = user(db, req)
        require(can(me, "connect") or can(me, "start") and me["base"] == "Maker")
        data = read(db)
        require(
            data.version and (data.system != "Sample" or get(db, "sample")),
            "Set up a connector first",
            409,
        )
    return fetch(data, me["id"])


@api.get("/api/sync")
def monitor(req: Request):
    with transaction() as db:
        me = user(db, req)
        require(can(me, "connect") or can(me, "audit") or me["base"] == "Maker")
        config = read(db)
        jobs = []
        for r in db.execute("SELECT * FROM jobs WHERE kind NOT LIKE 'llm.%' ORDER BY id DESC LIMIT 500"):
            if r["ref"] and not can(me, "connect"):
                c = unseal(
                    db.execute(
                        "SELECT data FROM cases WHERE ref=?", (r["ref"],)
                    ).fetchone()[0]
                )
                if not can(me, "see", c):
                    continue
            jobs.append(dict(r))
        return dict(
            items=jobs,
            system=config.system if config.version else "",
            interval=config.interval,
            last=get(db, "lastPull", 0),
            failures=get(db, "failures", 0),
        )


@api.post("/hooks/loanassay")
async def webhook(req: Request):
    secret = os.getenv("LOS_WEBHOOK_SECRET", "")
    timestamp = req.headers.get("X-Timestamp", "")
    require(
        len(secret) >= 32
        and timestamp.isascii()
        and timestamp.isdigit()
        and len(timestamp) <= 12
        and abs(now() - int(timestamp)) <= 300
    )
    body = await req.body()
    require(len(body) <= MAX, "Manifest too large", 413)
    sig = hmac.new(
        secret.encode(), timestamp.encode() + b"." + body, hashlib.sha256
    ).hexdigest()
    require(
        hmac.compare_digest(sig.encode(), req.headers.get("X-Signature", "").encode())
    )
    try:
        rows = json.loads(body)
    except ValueError:
        raise HTTPException(422, "Invalid JSON")
    with transaction() as db:
        cfg = read(db)
        require(
            cfg.system == "REST" and cfg.version and os.getenv("LOS_SYSTEM") == "REST"
        )
        db.execute("DELETE FROM hooks WHERE expires<=?", (now(),))
        require(
            not db.execute(
                "SELECT token FROM hooks WHERE token=?", (digest(sig),)
            ).fetchone(),
            "Already received",
            409,
        )
        db.execute("INSERT INTO hooks VALUES(?,?)", (digest(sig), now() + 601))
        return process(db, cfg, rows, "Webhook", "pull")


def scheduled():
    with transaction() as db:
        cfg = read(db)
        if (
            not cfg.version
            or not cfg.interval
            or cfg.system in ("Sample", "CSV", "Manual")
            or get(db, "failures", 0) >= 3
        ):
            return
        if now() - get(db, "lastAttempt", 0) < cfg.interval * 60:
            return
        put(db, "lastAttempt", now())
    fetch(cfg, "Scheduler")


async def poll():
    while True:
        await asyncio.sleep(30)
        try:
            await asyncio.to_thread(scheduled)
        except HTTPException:
            pass
