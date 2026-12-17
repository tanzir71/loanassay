"""Disposable, offline acceptance check. Run as python -m server.doctor."""

import csv
import io
import os
import secrets
import tempfile
import zipfile
from datetime import date
from pathlib import Path

import pyotp
from fastapi.testclient import TestClient

from .cases import unseal
from .init import bootstrap
from .main import app
from .maintenance import backup, verify_log, verify_modules
from .samples import COPY
from .store import require, transaction


def check(root):
    scratch = root / "test"
    os.environ.update(
        LOANASSAY_DATA=str(scratch),
        PUBLIC_URL="http://testserver",
        LLM_URL="",
        LOS_SYSTEM="",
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

        def enter(staff):
            c.cookies.clear()
            password = next(
                value for key, value in codes.items() if key.endswith(" · " + staff)
            )
            login = dict(login=staff, password=password)
            seed = post("login", login)["seed"]
            post(
                "login",
                dict(
                    **login,
                    replacement=secrets.token_urlsafe(24),
                    code=pyotp.TOTP(seed).now(),
                ),
            )

        enter("EMP-20417")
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
        require(
            len(post("manual/reports", dict(refs=refs))["reviews"]) == 3,
            "Bulk review export failed",
        )
        maker_session = c.cookies.get("session")
        contract = post("intake/sample", {})[1]
        enter("EMP-30114")
        signed = post(
            "intake/" + contract["id"] + "/signoff", {"revision": contract["revision"]}
        )
        require(signed["status"] == "signed_off", "Independent document check failed")
        enter("EMP-10021")
        change = post("config/modules", dict(training=True, voice=True, intake=True))
        enter("EMP-10022")
        post("team/review/" + str(change["id"]) + "?accept=true", {})
        enter("TRAIN-01")
        quiz = post("training/sample", {})
        path = "training/quizzes/" + quiz["id"]
        sent = post(path + "/submit", dict(revision=quiz["revision"]))
        enter("COMP-01")
        post(path + "/approve", dict(revision=sent["revision"]))
        assignment = post(
            "training/assign",
            dict(
                quiz=quiz["id"],
                type="person",
                target="EMP-20417",
                due=date.today().isoformat(),
            ),
        )
        c.cookies.clear()
        c.cookies.set("session", maker_session)
        result = post("training/attempt/" + assignment["id"], dict(answers=[1]))
        require(
            c.get("/api/training/certificates/" + result["code"]).json()["valid"],
            "Certificate verification failed",
        )
        enter("WRITE-01")
        draft = post("voice", dict(COPY, text="Demo Bank has a list."))
        path = "voice/" + draft["id"]
        sent = post(path + "/submit", dict(revision=draft["revision"]))
        enter("EDIT-01")
        post(path + "/approve", dict(revision=sent["revision"]))
        require(
            "Demo Bank has a list." in c.get("/api/" + path + "/export").text,
            "Approved copy export failed",
        )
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
        "PASS · isolated workspace · 3 cases · duplicate and stale files rejected · CSV reconciliation · JSON export · independent sign-off · certificate · approved copy · backup, restore and audit chain · no connector or model"
    )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as root:
        check(Path(root))
