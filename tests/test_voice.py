from test_access import signin

from server.maintenance import verify_log
from server.samples import COPY, GUIDE
from server.store import defaults, put, transaction
from server.voice import checks


def test_checks():
    b = COPY["brief"]
    f = checks(COPY["text"] + " extraordinarily complicated" * 30, b, GUIDE)["findings"]
    assert {v["kind"] for v in f} == {"Casing", "Banned", "Claim", "Reading", "Length"}
    text = "নমুনা ১০% [1]"
    assert checks(text, b, GUIDE)["score"] is None
    assert checks(text, b, GUIDE)["findings"] == []
    assert checks(text, dict(b, sources=""), GUIDE)["findings"][0]["start"] == 6
    assert checks("Demo Bank has a list.", b, GUIDE)["findings"] == []


def test_voice(bank):
    with transaction() as db:
        put(db, "modules", dict(voice=True))
        roles = defaults()
        roles["Writer"]["permissions"]["voice_approve"] = "full"
        put(db, "roles", roles)
    root = "/api/voice"
    c = signin(bank, "WRITE-01")
    d = c.post(root + "/sample").json()
    url = root + "/" + d["id"]
    assert c.get(url + "/export").status_code == 409
    assert (
        c.post(
            root + "/generate", json=dict(guide="sample", brief=COPY["brief"])
        ).status_code
        == 409
    )
    r = c.post(
        root,
        json=dict(COPY, id=d["id"], revision=1, text="Demo Bank has a list. <script>"),
    )
    assert len(r.json()["versions"]) == 2
    assert c.post(url + "/submit", json=dict(revision=2)).is_success
    assert c.post(url + "/approve", json=dict(revision=3)).status_code == 403
    c = signin(bank, "EDIT-01")
    result = c.post(url + "/approve", json=dict(revision=3, note="Reviewed sample"))
    assert len(result.json()["hash"]) == 64
    for fmt in ("md", "txt", "html"):
        res = c.get(url + "/export?format=" + fmt)
        assert res.is_success and "Demo Bank" in res.text
        if fmt == "html":
            assert "&lt;script&gt;" in res.text
    with transaction() as db:
        assert verify_log(db)
