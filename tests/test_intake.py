from test_access import signin

from server.maintenance import verify_log, verify_modules
from server.samples import INTAKE, sample_pdf
from server.store import transaction


def test_intake(bank):
    c = signin(bank, "EMP-20417")
    base = "/api/intake"
    uploaded = c.post(base, files={"files": ("invoice.pdf", sample_pdf(INTAKE[0][1]))})
    assert uploaded.is_success, uploaded.text
    batches = c.post(base + "/sample").json()
    assert len(batches) == 2 and batches[0]["review"] == 4, batches
    url = base + "/" + batches[0]["id"]
    d = c.get(url).json()
    assert d["status"] == "review"
    doc = d["documents"][0]
    assert doc["fields"][0]["box"] and doc["fields"][0]["confidence"] == 1
    assert c.get(url + "/page/" + doc["id"] + "/1").content.startswith(b"\x89PNG")
    assert c.get(url + "/export").status_code == 409
    for doc in d["documents"]:
        for field in doc["fields"]:
            if field["problems"]:
                value = "12400" if field["key"] == "total" else field["value"]
                change = dict(
                    document=doc["id"],
                    key=field["key"],
                    value=value,
                    revision=d["revision"],
                )
                assert c.post(url + "/field", json=change).status_code == 422
                d = c.post(
                    url + "/field",
                    json=dict(**change, reason="Verified from sample register"),
                ).json()
    assert not d["review"]
    revision = dict(revision=d["revision"])
    assert c.post(url + "/signoff", json=revision).status_code == 403
    c = signin(bank, "EMP-30114")
    assert c.post(url + "/signoff", json=revision).is_success
    assert "12400" in c.get(url + "/export").text
    assert c.get(url + "/export?format=json").json()[0]["signedBy"] == "EMP-30114"
    assert (
        c.post(base + "/export", json=dict(ids=[d["id"], batches[1]["id"]])).status_code
        == 409
    )
    assert (
        c.post(url + "/field", json=dict(**change, reason="Cannot edit")).status_code
        == 409
    )
    other = base + "/" + batches[1]["id"]
    assert c.post(other + "/signoff", json={"revision": 2}).is_success
    assert c.post(
        base + "/export", json=dict(ids=[d["id"], batches[1]["id"]])
    ).is_success
    with transaction() as db:
        verify_modules(db)
        assert verify_log(db)
    c = signin(bank, "BR-0112-07")
    assert not c.get(base).json()["batches"]
    assert c.get(url).status_code == 403


def test_changed_by_checker(bank):
    c = signin(bank, "EMP-20417")
    doc = c.post("/api/intake/sample").json()[1]
    c = signin(bank, "EMP-30114")
    url = "/api/intake/" + doc["id"]
    d = c.get(url).json()
    assert c.post(
        url + "/field",
        json=dict(
            revision=2,
            document=d["documents"][0]["id"],
            key="notice",
            value="10 days",
            reason="Sample change",
        ),
    ).is_success
    assert c.post(url + "/signoff", json={"revision": 3}).status_code == 403


def test_kinds(bank):
    c = signin(bank, "EMP-10021")
    kinds = c.get("/api/config/modules").json()["settings"]["intake_kinds"]
    assert c.post("/api/config/intake_kinds", json=dict(settings=kinds)).is_success
    kinds[0]["patterns"] = ["("]
    assert (
        c.post("/api/config/intake_kinds", json=dict(settings=kinds)).status_code == 422
    )
