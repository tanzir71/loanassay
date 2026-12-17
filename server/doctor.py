"""Disposable, offline acceptance check. Run as python -m server.doctor."""

import csv
import io
import os
import secrets
import tempfile
import zipfile
from pathlib import Path

import pyotp
from fastapi.testclient import TestClient

from .cases import unseal
from .init import bootstrap
from .main import app
from .maintenance import backup, verify_log, verify_modules
from .store import require, transaction


def check(root):
    scratch = root / "test"
    os.environ.update(
        LOANASSAY_DATA=str(scratch),
        PUBLIC_URL="http://testserver",
        LLM_URL="",
        CLAMD_HOST="",
        REQUIRE_SCAN="0",
        SAML_IDP_URL="",
    )
    with TestClient(app, headers={"X-LoanAssay": "1"}) as c:

        def post(path, values=None, **kwargs):
            result = c.post("/api/" + path, json=values, **kwargs)
            result.raise_for_status()
            return result.json()

        with transaction() as db:
            codes = bootstrap(db, True)
        login = dict(login="EMP-20417", password=codes["Maker · EMP-20417"])
        seed = post("login", login)["seed"]
        post(
            "login",
            dict(
                **login,
                replacement=secrets.token_urlsafe(24),
                code=pyotp.TOTP(seed).now(),
            ),
        )
        sheet = "external,name,product,amount,branch\n" + "".join(
            f"TEST-{n},Sample {n},WC,520000,0112\n" for n in range(3)
        )
        data = post("upload", files={"file": ("sample.csv", sheet.encode())})
        head, *values = next(iter(data["sheets"].values()))
        batch = dict(
            rows=[dict(zip(head, row, strict=True)) for row in values], commit=True
        )
        refs = post("batch", dict(**batch, batch="test-batch-1"))["refs"]
        require(len(refs) == 3, "Import failed")
        require(
            not post("batch", dict(**batch, batch="test-batch-2"))["refs"],
            "Duplicate IDs accepted",
        )
        rows = post("manual/export", dict(refs=refs))
        rows[0].update(amount=540000, reason="Updated sample amount")
        out = io.StringIO()
        writer = csv.DictWriter(out, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
        file = {"file": ("return.csv", out.getvalue().encode())}
        require(
            len(post("manual/reconcile", files=file)["changes"]) == 1, "Preview failed"
        )
        require(
            post("manual/reconcile?commit=true", files=file)["committed"],
            "Reconciliation failed",
        )
        require(
            not post("manual/reconcile?commit=true", files=file)["committed"],
            "Stale revision accepted",
        )
        require(post("report/" + refs[0], {}), "Review export failed")
        with transaction() as db:
            last = verify_log(db)
        backup(root / "snapshot.zip")
    restored = root / "restore"
    with zipfile.ZipFile(root / "snapshot.zip") as snapshot:
        snapshot.extractall(restored)
    (restored / "key").write_bytes((scratch / "key").read_bytes())
    os.environ["LOANASSAY_DATA"] = str(restored)
    with transaction() as db:
        verify_modules(db)
        require(verify_log(db) == last and last, "Audit verification failed")
        cases = {
            ref: unseal(data) for ref, data in db.execute("SELECT ref,data FROM cases")
        }
        require(
            len(cases) == 3 and cases[refs[0]]["amount"] == 540000,
            "Restored case mismatch",
        )
        require(
            not db.execute("SELECT 1 FROM sessions").fetchone(),
            "Session included in backup",
        )
    print(
        "PASS · isolated workspace · 3 cases · duplicate and stale files rejected · CSV reconciliation · JSON export · backup, restore and audit chain · no connector or model"
    )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as root:
        check(Path(root))
