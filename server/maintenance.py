"""Offline operator tasks. Attached documents are retained until the bank archives the installation."""

import argparse
import hashlib
import sqlite3
import tempfile
import zipfile
from pathlib import Path

from cryptography.fernet import InvalidToken

from .store import (
    audit,
    cipher,
    decrypted,
    digest,
    directory,
    encode,
    now,
    require,
    transaction,
)


def verify_log(db):
    previous = ""
    for row in db.execute("SELECT * FROM audit ORDER BY id"):
        entry = [row[k] for k in ("at", "actor", "ref", "event", "previous")]
        require(
            previous == row["previous"] and digest(encode(entry)) == row["hash"],
            "Invalid audit record " + str(row["id"]),
            409,
        )
        previous = row["hash"]
    return previous


def verify_modules(db):
    require(
        db.execute("PRAGMA quick_check").fetchone()[0] == "ok",
        "Database check failed",
        409,
    )
    for table in (
        "cases",
        "intake",
        "policies",
        "quizzes",
        "attempts",
        "drafts",
        "retail",
    ):
        for row in db.execute("SELECT data FROM " + table):
            decrypted(row[0])
    for row in db.execute("SELECT target FROM assignments"):
        decrypted(row[0])
    for key, sha, meta in db.execute(
        "SELECT id,sha,meta FROM uploads WHERE ref IS NOT NULL"
    ):
        path = directory() / "files" / key
        require(path.is_file(), "Missing attachment " + key, 409)
        try:
            details = decrypted(meta)
            content = cipher().decrypt(path.read_bytes())
        except InvalidToken:
            require(False, "Unreadable attachment " + key, 409)
        require(
            details["id"] == key
            and details["sha"] == sha == hashlib.sha256(content).hexdigest(),
            "Attachment checksum mismatch " + key,
            409,
        )


def expire(db):
    for table in ("sessions", "saml"):
        db.execute("DELETE FROM " + table + " WHERE until<=?", (now(),))
    for table in ("grants", "hooks", "retail_links"):
        db.execute("DELETE FROM " + table + " WHERE expires<=?", (now(),))
    stale = db.execute(
        "SELECT id FROM uploads WHERE ref IS NULL AND at<?", (now() - 86400,)
    ).fetchall()
    for row in stale:
        (directory() / "files" / row[0]).unlink(missing_ok=True)
        db.execute("DELETE FROM uploads WHERE id=?", (row[0],))
    audit(db, "System", f"Expired {len(stale)} unattached files")
    return len(stale)


def backup(destination):
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "workspace.sqlite"
        source = sqlite3.connect(directory() / "workspace.sqlite")
        target = sqlite3.connect(path)
        try:
            source.backup(target)
            # Archive one self-contained file, including all redactions even for a WAL source.
            target.execute("PRAGMA journal_mode=DELETE")
            target.execute("DELETE FROM sessions")
            target.execute("DELETE FROM saml")
            target.execute("DELETE FROM grants")
            target.execute("DELETE FROM retail_links")
            target.execute("DELETE FROM jobs WHERE kind LIKE 'llm.%'")
            target.execute("DELETE FROM uploads WHERE ref IS NULL")
            target.commit()
            target.execute("VACUUM")
            target.row_factory = sqlite3.Row
            verify_log(target)
            verify_modules(target)
            with zipfile.ZipFile(
                destination, "x", compression=zipfile.ZIP_DEFLATED
            ) as archive:
                archive.write(path, "workspace.sqlite")
                for row in target.execute(
                    "SELECT id FROM uploads WHERE ref IS NOT NULL"
                ):
                    archive.write(directory() / "files" / row[0], "files/" + row[0])
        finally:
            source.close()
            target.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("audit", "expire", "backup"))
    parser.add_argument("--to", type=Path)
    args = parser.parse_args()
    require((directory() / "workspace.sqlite").is_file(), "Workspace is missing")
    if args.action == "backup":
        if not args.to:
            parser.error("Provide a new path with --to")
        backup(args.to)
        print("Snapshot saved. Secure it and separately retain the workspace key.")
    else:
        with transaction() as db:
            if args.action == "audit":
                verify_modules(db)
            print(verify_log(db) if args.action == "audit" else expire(db))
