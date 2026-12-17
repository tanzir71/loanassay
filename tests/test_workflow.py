import io
import zipfile
from PIL import Image
from test_access import signin
from server.files import inspect
from server.store import directory


def image():
    buf = io.BytesIO()
    Image.new("RGB", (60, 100), "white").save(buf, format="PNG")
    return {"file": ("NID.png", buf.getvalue())}


def test_intake(bank):
    c = signin(bank, "BR-0112-07")
    values = dict(name="Test company", amount=200000, branch="0410")
    assert c.post("/api/cases", json=values).status_code == 403
    assert c.post("/api/upload", files={"file": ("bad.pdf", b"bad")}).status_code == 422
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w") as z:
        z.writestr("../doc.png", image()["file"][1])
    assert (
        c.post(
            "/api/upload", files={"file": ("batch.zip", archive.getvalue())}
        ).status_code
        == 422
    )
    doc = c.post("/api/upload", files=image()).json()["documents"][0]
    assert doc["kind"] == "NID"
    values.update(branch="0112", files={doc["id"]: "NID"})
    ref = c.post("/api/cases", json=values).json()
    root = "/api/cases/" + ref
    assert "risk" not in c.get(root).json()
    assert c.get("/api/original/" + doc["id"]).status_code == 403
    assert (directory() / "files" / doc["id"]).read_bytes() != image()["file"][1]
    token = c.post("/api/request-link?ref=" + ref).json().split("/")[-1]
    c.cookies.clear()
    assert c.get(root).status_code == 401
    args = dict(files=image(), headers={"X-Upload-Token": token})
    assert c.post("/api/submit", **args).is_success
    assert c.post("/api/submit", **args).status_code == 403
    c = signin(bank, "AUD-0007")
    assert len(c.get(root).json()["documents"]) == 1
    assert c.get("/api/original/" + doc["id"]).content == image()["file"][1]


def test_decision(bank):
    c = signin(bank, "EMP-20417")
    ref = c.post("/api/sample").json()
    root = "/api/cases/" + ref
    case = c.get(root).json()
    assert case["blocked"] and case["auth"] == 34 and case["worst"] == "SMA"
    assert len(c.get("/api/cases").json()["items"]) == 14
    data = dict(state="Approve", reason="Synthetic review", revision=case["revision"])
    assert c.post(root + "/decision", json=data).status_code == 403
    assert c.post(root + "/recommend", json=data).is_success
    assert c.post(root + "/recommend", json=data).status_code == 409
    c = signin(bank, "EMP-30114")
    data["revision"] += 1
    assert c.post(root + "/decision", json=data).status_code == 409
    data["state"] = "Reject"
    assert c.post(root + "/decision", json=data).is_success
    assert c.get(root).json()["stage"] == "Rejected"
    assert c.get("/api/cases").json()["pending"] == 1


def test_local_extraction():
    doc = inspect(
        "file.pdf",
        "Business name: Test Ltd\nLoan amount: ২০০০০\nDate Debit Credit Balance\n2026-01-02 0 20 20\n2026-01-03 1 0 100",
        1,
        [],
        "pdf",
        "",
    )
    assert doc["fields"] == dict(name="Test Ltd", amount=20000)
    assert doc["signals"][0][0] == "content.balance_break"


def test_facility_and_separate_anomalies():
    from server.policy import assess, DEFAULT_RULES

    statement = inspect(
        "statement.pdf",
        "Date Debit Credit Balance\n2026-08-01 0 30 30\n2026-08-02 10 0 50\n2026-08-03 1 0 100",
        1,
        [],
        "pdf",
        "",
    )
    report = inspect(
        "cib.pdf",
        "CIB report\nCIB Class: SMA\nFacility (lakh): Long-term | Fictional Bank | 50 | 42 | 2 | SMA | UC UC SMA",
        1,
        [],
        "pdf",
        "",
    )
    assert report["party"]["facilities"][0]["history"] == ["UC", "UC", "SMA"]
    flags = assess(
        dict(
            documents=[dict(**statement, id="statement")],
            parties=[],
            rules=DEFAULT_RULES,
            flows=[],
            reviews={},
            financial=dict(
                net=0, debt=0, sector=0, management=0, collateral=0, tax=0, turnover=0
            ),
            amount=50000,
            policy={"checklist": []},
            legal="",
            secured=False,
            tin="",
            nid="",
        )
    )["flags"]
    assert len({f["id"] for f in flags}) == 2
