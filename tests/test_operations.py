import hashlib
import sqlite3
import zipfile

import pytest
from fastapi import HTTPException
from test_access import signin

from server.files import persist
from server.maintenance import backup, expire, verify_log
from server.store import cipher, now, transaction


def test_directory_sync(bank, tmp_path):
    c = signin(bank, "EMP-10021")
    args = dict(
        files={
            "file": (
                "directory.csv",
                b"id,name,email,role,branch\nSSO-8,A User,user@example.test,Maker,0112",
            )
        }
    )
    assert len(c.post("/api/team/directory", **args).json()) == 1
    assert c.get("/api/team").json()["changes"] == []
    assert c.post("/api/team/directory?commit=true", **args).is_success
    assert c.post("/api/team/review/1?accept=true").status_code == 403
    c = signin(bank, "EMP-10022")
    assert c.post("/api/team/review/1?accept=true").is_success
    assert c.get("/api/team").json()["users"][-1]["method"] == "SSO"
    assert c.post("/api/team/directory", **args).json() == []
    with transaction() as db:
        assert verify_log(db)
        with pytest.raises(sqlite3.IntegrityError):
            db.execute("DELETE FROM audit")
        db.execute("INSERT INTO grants VALUES('expired','8','1',?)", (now() - 1,))
        expire(db)
        assert not db.execute("SELECT 1 FROM grants").fetchone()
    backup(tmp_path / "snapshot.zip")
    with zipfile.ZipFile(tmp_path / "snapshot.zip") as z:
        assert z.namelist() == ["workspace.sqlite"]
        with sqlite3.connect(
            z.extract("workspace.sqlite", tmp_path / "restored")
        ) as snapshot:
            assert not snapshot.execute("SELECT * FROM sessions").fetchone()
            snapshot.row_factory = sqlite3.Row
            assert verify_log(snapshot)


def test_referral_and_shadow_export(bank):
    c = signin(bank, "EMP-20417")
    ref = c.post("/api/sample").json()
    root = "/api/cases/" + ref
    assert c.post("/api/report/" + ref).json()["mappedValues"]["decision"] is None
    first = c.get(root).json()
    assert "nid" in first and first["nid"].startswith("••••")
    assert "text" not in first["documents"][0]
    assert c.get("/api/cases?q=0000007781").json()["items"] == []
    assert (
        c.post(
            "/api/layouts?scope=all", json=[{"label": "Test", "viz": "Ring"}]
        ).status_code
        == 403
    )
    assert (
        c.post(
            "/api/layouts?scope=me:EMP-20417", json=[{"label": {}, "viz": "Ring"}]
        ).status_code
        == 422
    )
    assert c.post(
        "/api/layouts?scope=me:EMP-20417", json=[{"label": "Test", "viz": "Ring"}]
    ).is_success
    assert c.post(
        "/api/cases/" + ref + "/recommend",
        json=dict(revision=first["revision"], state="Escalate", reason="Risk referral"),
    ).is_success
    c = signin(bank, "EMP-30114")
    assert c.get(root).json()["nid"] == "0000007781"
    assert c.post(
        root + "/decision",
        json=dict(
            revision=first["revision"] + 1, state="Escalate", reason="Review required"
        ),
    ).is_success
    assert c.get(root).json()["stage"] == "Committee"


def test_approval_limit_and_independence(bank):
    from server.cases import save, unseal

    c = signin(bank, "EMP-20417")
    c.post("/api/sample")
    ref = "LN-26-0378"
    root = "/api/cases/" + ref
    with transaction() as db:
        data = unseal(
            db.execute("SELECT data FROM cases WHERE ref=?", (ref,)).fetchone()[0]
        )
        data["documents"].append(
            {**data["documents"][1], "id": "sample-rent", "kind": "Rent agreement"}
        )
        save(db, data, "Test", "Training fixture")
    c = signin(bank, "EMP-30114")
    payload = dict(
        revision=data["revision"], reason="Synthetic test approval", state="Approve"
    )
    assert c.post(root + "/decision", json=payload).status_code == 403
    with transaction() as db:
        data["amount"] = 2500000
        data["maker"] = "EMP-30114"
        save(db, data, "Test", "Training fixture")
    payload["revision"] = data["revision"]
    assert c.post(root + "/decision", json=payload).status_code == 403
    with transaction() as db:
        data["maker"] = "EMP-20417"
        save(db, data, "Test", "Training fixture")
    payload["revision"] = data["revision"]
    assert c.post(root + "/decision", json=payload).is_success
    assert c.post("/api/report/" + ref).json()["mappedValues"]["decision"] == "Approved"
    assert c.get("/api/sync").json()["items"][0]["state"] == "Held"


def test_verify_backup_documents(bank, tmp_path):
    content = b"manual review"
    meta = {"id": "file1", "sha": hashlib.sha256(content).hexdigest()}
    with transaction() as db:
        list(persist(db, [(content, meta)], "EMP-20417"))
        db.execute("UPDATE uploads SET ref='sample' WHERE id='file1'")
    backup(tmp_path / "working.zip")
    with zipfile.ZipFile(tmp_path / "working.zip") as archive:
        assert cipher().decrypt(archive.read("files/file1")) == content
    attachment = tmp_path / "files" / "file1"
    invalid = tmp_path / "invalid.zip"
    for data, reason in [
        (cipher().encrypt(b"wrong"), "checksum"),
        (b"truncated", "Unreadable"),
        (None, "Missing"),
    ]:
        if data:
            attachment.write_bytes(data)
        else:
            attachment.unlink()
        with pytest.raises(HTTPException, match=reason):
            backup(invalid)
        assert not invalid.exists()
