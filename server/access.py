import base64
import hashlib
import hmac
import io
import json
import os
import secrets
from urllib.parse import urlsplit

import pyotp
import qrcode
from fastapi import APIRouter, Request, Response, UploadFile
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .store import (
    BUILTINS,
    LEVELS,
    RULES,
    audit,
    cipher,
    complete,
    defaults,
    digest,
    get,
    modules,
    now,
    public_user,
    put,
    require,
    transaction,
    user,
)

api = APIRouter(prefix="/api")


def passwd(password, salt=None):
    salt = salt or secrets.token_hex(16)
    value = hashlib.scrypt(
        password.encode(),
        salt=bytes.fromhex(salt),
        n=2**17,
        r=8,
        p=1,
        maxmem=256 * 2**20,
    )
    return salt + ":" + value.hex()


def config():
    return {
        "bank": os.getenv("BANK_NAME", "Demo Bank PLC"),
        "location": os.getenv("SITE_NAME", "Dhaka DC-1"),
        "sso": bool(os.getenv("SAML_IDP_URL")),
        "origin": os.getenv("PUBLIC_URL", "http://127.0.0.1:8090").rstrip("/"),
    }


class Staff(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{2,48}$")
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=180)
    branch: str = Field(pattern=r"^(\*|[\w-]+(,[\w-]+)*)$", max_length=200)
    role: str
    unit: str = Field(default="", max_length=100)
    mobile: str = Field(default="", max_length=30)
    method: str = Field(pattern="^(SSO|Local)$")


def provision(db, staff):
    temp = secrets.token_urlsafe(16) if staff.method == "Local" else None
    db.execute(
        """INSERT INTO users(id,name,email,mobile,role,branch,method,state,hash,secret,expires,unit)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            staff.id,
            staff.name,
            staff.email,
            staff.mobile,
            staff.role,
            staff.branch,
            staff.method,
            "Invited" if temp else "Active",
            passwd(temp) if temp else None,
            cipher().encrypt(pyotp.random_base32().encode()) if temp else None,
            now() + 86400 if temp else None,
            staff.unit,
        ),
    )
    return temp


def session(db, staff, resp):
    value = secrets.token_urlsafe(36)
    db.execute("DELETE FROM sessions WHERE until<=?", (now(),))
    db.execute(
        "INSERT INTO sessions VALUES(?,?,?)", (digest(value), staff, now() + 8 * 3600)
    )
    db.execute(
        "UPDATE users SET last=?,failures=0,locked=0,state='Active' WHERE id=?",
        (now(), staff),
    )
    audit(db, staff, "Signed in")
    resp.set_cookie(
        "session",
        value,
        max_age=8 * 3600,
        httponly=True,
        samesite="strict",
        secure=config()["origin"].startswith("https:"),
    )


class Login(BaseModel):
    login: str = Field(max_length=180)
    password: str = Field(max_length=256)
    code: str = Field(default="", max_length=8)
    replacement: str = Field(default="", max_length=256)


@api.get("/info")
def info():
    with transaction() as db:
        return {
            **config(),
            "modules": modules(db),
            "initialized": bool(db.execute("SELECT 1 FROM users").fetchone()),
        }


@api.post("/login")
def login(data: Login, response: Response):
    with transaction() as db:
        row = db.execute(
            "SELECT * FROM users WHERE id=? OR email=?", (data.login.strip(),) * 2
        ).fetchone()
        if not row or row["method"] != "Local":
            passwd(data.password)
        elif public_user(row)["state"] in ("Active", "Invited"):
            staff = row["id"]
            invited = row["state"] == "Invited"
            if invited:
                require(
                    row["expires"] > now(),
                    "Invitation expired. Ask an admin to reset access.",
                    401,
                )
            correct = hmac.compare_digest(
                row["hash"], passwd(data.password, row["hash"].split(":")[0])
            )
            otp = pyotp.TOTP(cipher().decrypt(row["secret"]).decode())
            if correct and not data.code:
                if not invited:
                    return {"challenge": True}
                png = io.BytesIO()
                qrcode.make(otp.provisioning_uri(staff, issuer_name="LoanAssay")).save(
                    png, format="PNG"
                )
                return {
                    "challenge": True,
                    "seed": otp.secret,
                    "qr": base64.b64encode(png.getvalue()).decode(),
                }
            step = now() // otp.interval
            # A code entered just before rollover may arrive one interval later.
            matched = next(
                (
                    step - offset
                    for offset in (0, 1)
                    if data.code.isascii()
                    and hmac.compare_digest(
                        data.code, otp.at((step - offset) * otp.interval)
                    )
                ),
                -1,
            )
            if correct and matched > row["otp_step"]:
                if invited:
                    require(
                        len(data.replacement) >= 12
                        and data.replacement != data.password,
                        "Choose a different password of at least 12 characters",
                        422,
                    )
                    db.execute(
                        "UPDATE users SET hash=?,expires=NULL WHERE id=?",
                        (passwd(data.replacement), staff),
                    )
                db.execute("UPDATE users SET otp_step=? WHERE id=?", (matched, staff))
                session(db, staff, response)
                return {"ok": True}
            failures = row["failures"] + 1
            db.execute(
                "UPDATE users SET failures=?,locked=? WHERE id=?",
                (failures % 5, now() + 900 if failures >= 5 else 0, staff),
            )
            audit(db, staff, "Sign-in locked" if failures >= 5 else "Sign-in failed")
    require(
        False,
        "Sign-in failed. Check your credentials and use a fresh code, or ask an admin.",
        401,
    )


@api.post("/logout")
def logout(req: Request, response: Response):
    with transaction() as db:
        db.execute(
            "DELETE FROM sessions WHERE token=?",
            (digest(req.cookies.get("session", "")),),
        )
    response.delete_cookie("session")
    return {"ok": True}


def saml_auth(req, post=None):
    from onelogin.saml2.auth import OneLogin_Saml2_Auth

    origin = config()["origin"]
    require(
        config()["sso"] and origin.startswith("https://"),
        "Configure bank SSO over HTTPS first",
        409,
    )
    settings = {
        "strict": True,
        "debug": False,
        "sp": {
            "entityId": origin,
            "assertionConsumerService": {"url": origin + "/api/sso/acs"},
        },
        "idp": {
            "entityId": os.environ["SAML_IDP_ENTITY"],
            "singleSignOnService": {"url": os.environ["SAML_IDP_URL"]},
            "x509cert": os.environ["SAML_IDP_CERT"],
        },
        "security": {
            "wantMessagesSigned": True,
            "wantAssertionsSigned": True,
            "rejectDeprecatedAlgorithm": True,
        },
    }
    return OneLogin_Saml2_Auth(
        {
            "https": "on",
            "http_host": urlsplit(origin).netloc,
            "script_name": req.url.path,
            "get_data": dict(req.query_params),
            "post_data": post or {},
        },
        settings,
    )


@api.get("/sso")
def sso(req: Request):
    auth = saml_auth(req)
    token = secrets.token_urlsafe(32)
    redirect = RedirectResponse(auth.login(return_to=config()["origin"]))
    with transaction() as db:
        db.execute("DELETE FROM saml WHERE until<=?", (now(),))
        db.execute(
            "INSERT INTO saml VALUES(?,?,?)",
            (digest(token), auth.get_last_request_id(), now() + 300),
        )
    redirect.set_cookie(
        "saml", token, max_age=300, secure=True, httponly=True, samesite="none"
    )
    return redirect


@api.post("/sso/acs")
async def callback(req: Request):
    auth = saml_auth(req, dict(await req.form()))
    with transaction() as db:
        pending = db.execute(
            "DELETE FROM saml WHERE id=? AND until>? RETURNING request_id",
            (digest(req.cookies.get("saml", "")), now()),
        ).fetchone()
    require(pending, "SSO request expired")
    auth.process_response(request_id=pending[0])
    require(
        auth.is_authenticated()
        and auth.get_last_response_in_response_to() == pending[0],
        "Invalid SSO response",
    )
    resp = RedirectResponse("/", status_code=303)
    with transaction() as db:
        row = db.execute(
            "SELECT * FROM users WHERE email=? AND method='SSO'", (auth.get_nameid(),)
        ).fetchone()
        require(
            row and public_user(row)["state"] == "Active",
            "Account needs admin approval",
        )
        groups = auth.get_attributes().get(
            os.getenv("SAML_GROUP_ATTRIBUTE", "groups"), []
        )
        group = json.loads(os.getenv("SAML_ROLE_GROUPS", "{}")).get(row["role"])
        require(
            not group or group in groups, "Directory group does not match approved role"
        )
        session(db, row["id"], resp)
    return resp


@api.get("/team")
def team(req: Request):
    with transaction() as db:
        user(db, req, "manage")
        return {
            "users": [public_user(u) for u in db.execute("SELECT * FROM users")],
            "roles": get(db, "roles", defaults()),
            "templates": defaults(),
            "previous": get(db, "previousRoles", {}),
            "rules": RULES,
            "changes": [
                {**dict(c), "body": json.loads(c["body"])}
                for c in db.execute(
                    "SELECT * FROM changes WHERE state='Pending' AND kind!='config' ORDER BY id DESC"
                )
            ],
        }


class Change(BaseModel):
    kind: str = Field(pattern="^(invite|access|role|reset|lock|unlock)$")
    target: str = Field(min_length=2, max_length=50, pattern=r"^[\w .-]+$")
    staff: Staff | None = None
    base: str = ""
    permissions: dict[str, str] = {}
    limit: int = Field(default=0, ge=0, le=10**12)


def validate_change(db, data):
    roles = get(db, "roles", defaults())
    target = data.target
    if data.kind == "role":
        require(
            data.base in BUILTINS
            and target not in BUILTINS
            and target not in {"__proto__", "constructor", "prototype"},
            "Use a new role name and a built-in parent",
            422,
        )
        base = defaults()[data.base]["permissions"]
        require(
            set(data.permissions) == set(base)
            and all(
                v in LEVELS and LEVELS.index(v) <= LEVELS.index(base[k])
                for k, v in data.permissions.items()
            ),
            "Roles may only narrow their parent permissions",
            422,
        )
        require(
            target not in roles or roles[target]["base"] == data.base,
            "Cannot change parent",
            409,
        )
        return
    current = db.execute("SELECT * FROM users WHERE id=?", (target,)).fetchone()
    if data.kind == "invite":
        require(
            not current
            and data.staff
            and not db.execute(
                "SELECT 1 FROM users WHERE email=?", (data.staff.email,)
            ).fetchone(),
            "Account already exists or details missing",
            409,
        )
    else:
        require(current and current["id"] == target, "Unknown account", 404)
    if data.kind in ("invite", "access"):
        staff = data.staff
        require(
            staff and staff.id == target and staff.role in roles,
            "Check staff details",
            422,
        )
        require(
            staff.branch != "*" or roles[staff.role]["base"] != "Branch uploader",
            "Choose a branch",
            422,
        )
    if data.kind == "reset":
        require(current["method"] == "Local", "Reset SSO in your directory", 422)
    if current and current["role"] == "Admin" and data.kind in ("lock", "access"):
        require(
            db.execute(
                "SELECT COUNT(*) FROM users WHERE role='Admin' AND state='Active' AND id!=?",
                (target,),
            ).fetchone()[0]
            >= 2,
            "Keep two active administrators",
            409,
        )


@api.post("/team/change")
def request_change(req: Request, data: Change):
    with transaction() as db:
        me = user(db, req, "manage")
        validate_change(db, data)
        require(
            not db.execute(
                "SELECT 1 FROM changes WHERE target=? COLLATE NOCASE AND state='Pending'",
                (data.target,),
            ).fetchone(),
            "A change is already pending",
            409,
        )
        db.execute(
            "INSERT INTO changes(kind,target,body,creator,created) VALUES(?,?,?,?,?)",
            (data.kind, data.target, data.model_dump_json(), me["id"], now()),
        )
        audit(db, me["id"], f"Requested {data.kind} · {data.target}")
        return {"pending": True}


@api.post("/team/review/{change_id}")
def review(req: Request, change_id: int, accept: bool):
    with transaction() as db:
        me = user(db, req, "manage")
        item = db.execute(
            "SELECT * FROM changes WHERE id=? AND state='Pending'", (change_id,)
        ).fetchone()
        require(item, "Change no longer pending", 409)
        require(me["id"] != item["creator"], "Another admin must review this change")
        if item["kind"] == "config":
            from .setup import review_settings

            return review_settings(db, me, item, accept)
        data = Change.model_validate_json(item["body"])
        target = data.target
        temp = None
        if accept:
            validate_change(db, data)
            if data.kind == "invite":
                temp = provision(db, data.staff)
            elif data.kind == "role":
                roles = get(db, "roles", defaults())
                put(db, "previousRoles", roles)
                roles[target] = data.model_dump(
                    include={"base", "limit", "permissions"}
                )
                put(db, "roles", roles)
            elif data.kind == "access":
                db.execute(
                    "UPDATE users SET role=?,branch=?,unit=? WHERE id=?",
                    (data.staff.role, data.staff.branch, data.staff.unit, target),
                )
            elif data.kind == "reset":
                temp = secrets.token_urlsafe(16)
                db.execute(
                    """UPDATE users SET hash=?,secret=?,otp_step=-1,expires=?,state='Invited',
                           last=0,failures=0,locked=0 WHERE id=?""",
                    (
                        passwd(temp),
                        cipher().encrypt(pyotp.random_base32().encode()),
                        now() + 86400,
                        target,
                    ),
                )
            else:
                require(
                    data.kind != "unlock"
                    or db.execute(
                        "SELECT expires FROM users WHERE id=?", (target,)
                    ).fetchone()[0]
                    is None,
                    "Reset the invitation instead",
                    409,
                )
                db.execute(
                    "UPDATE users SET state=?,locked=0,failures=0,last=0 WHERE id=?",
                    ("Active" if data.kind == "unlock" else "Locked", target),
                )
            if data.kind != "role":
                db.execute("DELETE FROM sessions WHERE staff=?", (target,))
        if accept:
            complete(db, "team")
        result = "Approved" if accept else "Declined"
        db.execute(
            "UPDATE changes SET state=?,reviewer=? WHERE id=?",
            (result, me["id"], change_id),
        )
        audit(
            db,
            me["id"],
            f"{result} {data.kind} · {target} requested by {item['creator']}",
        )
        return {"password": temp}


@api.post("/team/directory")
def directory_sync(req: Request, file: UploadFile, commit: bool = False):
    from .files import MB, ingest

    with transaction() as db:
        user(db, req, "manage")
    require(
        file.filename.lower().endswith((".xlsx", ".csv")),
        "Upload a directory export",
        422,
    )
    _, sheets = ingest(file.filename, file.file.read(16 * MB + 1))
    rows = next(iter(sheets.values()), [])
    require(
        1 < len(rows) <= 201
        and rows[0]
        in (
            ["id", "name", "email", "role", "branch"],
            ["id", "name", "email", "role", "branch", "unit"],
        ),
        "Use the directory template with 1–200 rows",
        422,
    )
    proposals = []
    seen = set()
    with transaction() as db:
        me = user(db, req, "manage")
        for i, row in enumerate(rows[1:], 2):
            try:
                staff = Staff(**dict(zip(rows[0], row)), method="SSO")
            except ValidationError:
                require(False, f"Check directory row {i}", 422)
            require(
                staff.id.lower() not in seen and staff.email.lower() not in seen,
                f"Repeated ID or email at row {i}",
                422,
            )
            seen.update([staff.id.lower(), staff.email.lower()])
            existing = db.execute(
                "SELECT * FROM users WHERE id=?", (staff.id,)
            ).fetchone()
            if existing:
                if "unit" not in rows[0]:
                    staff.unit = existing["unit"]
                require(
                    existing["method"] == "SSO"
                    and existing["email"].lower() == staff.email.lower(),
                    f"Review identity in row {i}",
                    409,
                )
                if (
                    existing["role"] == staff.role
                    and existing["branch"] == staff.branch
                    and existing["unit"] == staff.unit
                ):
                    continue
            data = Change(
                kind="access" if existing else "invite", target=staff.id, staff=staff
            )
            validate_change(db, data)
            require(
                not db.execute(
                    "SELECT 1 FROM changes WHERE target=? COLLATE NOCASE AND state='Pending'",
                    (staff.id,),
                ).fetchone(),
                f"Change already pending at row {i}",
                409,
            )
            proposals.append(data)
            if commit:
                db.execute(
                    "INSERT INTO changes(kind,target,body,creator,created) VALUES(?,?,?,?,?)",
                    (data.kind, data.target, data.model_dump_json(), me["id"], now()),
                )
        if commit:
            audit(db, me["id"], f"Proposed {len(proposals)} directory changes")
        return proposals
