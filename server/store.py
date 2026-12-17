"""One data directory per installation. No tenant or permissions are chosen by the browser."""

import hashlib
import json
import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

from cryptography.fernet import Fernet
from fastapi import HTTPException, Request


def now():
    return int(time.time())


def require(condition, message="Access denied", status=403):
    if not condition:
        raise HTTPException(status, message)


def directory():
    return Path(os.getenv("LOANASSAY_DATA", "var")).resolve()


def cipher():
    return Fernet((directory() / "key").read_bytes())


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


RULES = {
    "start": "Drop files and start a case",
    "see": "See scores, CIB and forensics",
    "edit": "Edit scorecard inputs",
    "request": "Request documents from applicant",
    "recommend": "Recommend a decision",
    "approve": "Approve or reject",
    "write": "Write back to LOS or CRM",
    "export": "Export case files and reports",
    "identity": "See full NID and account numbers",
    "connect": "Connectors and field mapping",
    "policy": "Scorecards, rules and models",
    "manage": "Users and roles",
    "audit": "Audit log",
}
LEVELS = ["none", "scoped", "full"]
BUILTINS = {
    "Branch uploader": "1001000000000",
    "Maker": "2222200100001",
    "Checker": "2202012210002",
    "Auditor": "0200000220002",
    "Admin": "0000000002222",
}


def defaults():
    return {
        name: dict(
            base=name,
            limit=5000000 if name == "Checker" else 0,
            permissions={k: LEVELS[int(n)] for k, n in zip(RULES, mask, strict=True)},
        )
        for name, mask in BUILTINS.items()
    }


def setup_db():
    root = directory()
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    if not (root / "key").exists():
        require(
            not (root / "workspace.sqlite").exists(),
            "Restore the workspace key first",
            500,
        )
        with os.fdopen(
            os.open(root / "key", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb"
        ) as f:
            f.write(Fernet.generate_key())
    with transaction() as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS users(
          id TEXT PRIMARY KEY COLLATE NOCASE, name TEXT, email TEXT UNIQUE COLLATE NOCASE,
          mobile TEXT, role TEXT, branch TEXT, method TEXT, state TEXT, hash TEXT, secret TEXT,
          expires INTEGER, last INTEGER DEFAULT 0, failures INTEGER DEFAULT 0,
          locked INTEGER DEFAULT 0, otp_step INTEGER DEFAULT -1);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, staff TEXT, until INTEGER);
        CREATE TABLE IF NOT EXISTS changes(id INTEGER PRIMARY KEY, kind TEXT, target TEXT, body TEXT,
           creator TEXT, created INTEGER, reviewer TEXT, state TEXT DEFAULT 'Pending');
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at INTEGER, actor TEXT,
           ref TEXT, event TEXT, previous TEXT, hash TEXT);
        CREATE TABLE IF NOT EXISTS cases(ref TEXT PRIMARY KEY, external TEXT UNIQUE, revision INTEGER, data TEXT);
        CREATE TABLE IF NOT EXISTS uploads(id TEXT PRIMARY KEY, owner TEXT, ref TEXT, at INTEGER, sha TEXT, meta TEXT);
        CREATE TABLE IF NOT EXISTS hooks(token TEXT PRIMARY KEY,expires INTEGER);
        CREATE TABLE IF NOT EXISTS grants(token TEXT PRIMARY KEY, owner TEXT, ref TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS saml(id TEXT PRIMARY KEY, request_id TEXT, until INTEGER);
        CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, at INTEGER, ref TEXT, kind TEXT,
          state TEXT, tries INTEGER DEFAULT 0, detail TEXT);
        CREATE TRIGGER IF NOT EXISTS audit_del BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'append only'); END;
        CREATE TRIGGER IF NOT EXISTS audit_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'append only'); END;
        """)


@contextmanager
def transaction():
    db = sqlite3.connect(directory() / "workspace.sqlite", timeout=20)
    db.row_factory = sqlite3.Row
    try:
        db.execute("BEGIN IMMEDIATE")
        yield db
        db.commit()
    finally:
        db.close()


def get(db, key, fallback=None):
    row = db.execute("SELECT data FROM config WHERE key=?", (key,)).fetchone()
    return json.loads(row[0]) if row else fallback


def put(db, key, value):
    db.execute("INSERT OR REPLACE INTO config VALUES(?, ?)", (key, encode(value)))


def audit(db, actor, event, ref=None):
    previous = db.execute("SELECT hash FROM audit ORDER BY id DESC LIMIT 1").fetchone()
    entry = [now(), actor, ref, event, previous[0] if previous else ""]
    db.execute(
        "INSERT INTO audit(at,actor,ref,event,previous,hash) VALUES(?,?,?,?,?,?)",
        [*entry, digest(encode(entry))],
    )


def public_user(row):
    result = {
        k: row[k]
        for k in ("id", "name", "role", "email", "branch", "state", "last", "method")
    }
    if row["locked"] > now() or (row["last"] and row["last"] < now() - 60 * 86400):
        result["state"] = "Locked"
    return result


def user(db, req: Request, action=None):
    row = db.execute(
        """SELECT users.* FROM users JOIN sessions ON users.id=sessions.staff
        WHERE token=? AND until>?""",
        (digest(req.cookies.get("session", "")), now()),
    ).fetchone()
    require(row and public_user(row)["state"] == "Active", "Please sign in", 401)
    me = public_user(row)
    me.update(get(db, "roles", defaults())[me["role"]])
    if action:
        require(can(me, action))
    return me


def can(me, action, case=None):
    level = me["permissions"].get(action, "none")
    if level == "none":
        return False
    if case is None:
        return True
    if me["branch"] != "*" and case["branch"] not in me["branch"].split(","):
        return False
    if level == "scoped" and action not in ("approve", "identity"):
        return case["maker"] == me["id"]
    return True


def complete(db, step):
    steps = get(db, "steps", ["workspace"])
    if step not in steps:
        put(db, "steps", steps + [step])
