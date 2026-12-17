import hashlib
import io
import json
import zipfile

import pytest
from fastapi import HTTPException
from PIL import Image
from test_access import signin

from server import files
from server.store import directory, transaction


def pack(change=""):
    buf = io.BytesIO()
    data = dict(
        schema="loanassay.intake-pack/1",
        created_at="2026-02-01T08:00:00+06:00",
        app=dict(name="rosid", version="2.0.0"),
        device=dict(model="Sample"),
        checklist=dict(id="bank_loan_sme", version=1),
        items=[],
        pages=[],
        key_details=[dict(name="Business", value="Hint only", confidence=0.75, page=1)],
    )
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("loan-pack.pdf", b"%PDF")
        for i, item in enumerate(
            [
                "trade_licence",
                "nid_owner",
                "nid_owner",
                "nid_owner",
                "tin_certificate",
                "bank_statement_12m",
                "rental_deed",
                "audited_accounts",
            ],
            1,
        ):
            data["items"].append(
                dict(
                    checklist_item=item,
                    expected_kind="document",
                    pages=[i] if i < 8 else [],
                    status="done" if i < 8 else "missing",
                )
            )
            if i == 8:
                break
            image = io.BytesIO()
            Image.new("RGB", (120, 80), (20 * i, 0, 0)).save(image, "JPEG")
            raw = image.getvalue()
            path = f"pages/{i:02}.jpg"
            data["pages"].append(
                dict(
                    file=path,
                    n=i,
                    sha256=hashlib.sha256(raw).hexdigest(),
                    ocr_lang="ben",
                    ocr_confidence=0.85,
                    uncertain_words=1,
                )
            )
            z.writestr(path, raw + (b"changed" if i == 7 and change == "page" else b""))
        data["pack_sha256"] = hashlib.sha256(
            json.dumps(
                data, ensure_ascii=False, sort_keys=True, separators=(",", ":")
            ).encode()
        ).hexdigest()
        if change == "manifest":
            data["device"]["model"] = "Other"
        z.writestr("manifest.json", json.dumps(data))
    return buf.getvalue()


def test_pack(bank, monkeypatch):
    c = signin(bank, "EMP-20417")
    reads = []

    def ocr(*args):
        reads.append(True)
        return "Business name: Sample Works"

    monkeypatch.setattr(files, "ocr", ocr)

    def upload(change):
        return c.post(
            "/api/upload", files={"file": ("APP-015-intake-pack.zip", pack(change))}
        )

    for change, name in [("page", "07.jpg"), ("manifest", "manifest.json")]:
        r = upload(change)
        assert r.status_code == 422 and name in r.text, r.text
    with pytest.raises(HTTPException):
        files.ingest("pack.zip", pack(), False)
    with transaction() as db:
        assert not db.execute("SELECT 1 FROM uploads").fetchone()
        assert not list((directory() / "files").glob("*"))
    assert not reads
    r = upload("")
    assert r.is_success, r.text
    docs = r.json()["documents"]
    assert len(reads) == len(docs) == 7
    assert (
        docs[0]["folder"] == "APP-015" and docs[0]["fields"]["name"] == "Sample Works"
    )
    assert docs[1]["kind"] == "NID" and docs[-1]["kind"] == "Rent agreement"
    data = dict(
        name="Sample Works",
        amount=810000,
        product="WC",
        branch="0112",
        files={d["id"]: d["kind"] for d in docs},
    )
    ref = c.post(
        "/api/batch", json=dict(rows=[data], batch="rosid-test", commit=True)
    ).json()["refs"][0]
    result = c.get("/api/cases/" + ref)
    assert "Hint only" not in result.text
    info = result.json()["packs"][0]
    assert (
        info["matched"] == 7
        and info["total"] == 8
        and info["missing"] == ["Audited financials"]
    )
    c = signin(bank, "EMP-30114")
    assert "Hint only" in c.get("/api/cases/" + ref).text
    assert "intake_pack.imported" in c.get("/api/audit").text
