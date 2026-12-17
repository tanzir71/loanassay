import hmac, json
from server import sync
from server.store import now
from test_access import signin


def test_sample_feed(bank):
    c = signin(bank, "EMP-10021")
    cfg = c.get("/api/connector").json()["config"]
    assert c.post("/api/connector/test", json=cfg).json() == dict(
        received=3, created=0, errors=[]
    )
    assert c.post("/api/connector", json=cfg).is_success
    assert c.post("/api/pull").json()["created"] == 3
    assert c.post("/api/pull").json()["created"] == 0
    assert c.get("/api/sync").json()["items"][0]["state"] == "Done"
    c = signin(bank, "EMP-20417")
    assert len(c.get("/api/cases").json()["items"]) == 3
    assert c.get("/api/connector").status_code == 403


def test_signed_webhook_and_schedule(bank, monkeypatch):
    c = signin(bank, "EMP-10022")
    secret = "Unit test only!" * 3
    monkeypatch.setenv("LOS_WEBHOOK_SECRET", secret)
    monkeypatch.setenv("LOS_SYSTEM", "REST")
    cfg = sync.Connector(system="REST", interval=5)
    assert c.post("/api/connector", json=cfg.model_dump()).is_success
    rows = sync.examples()
    body = json.dumps(rows[:1]).encode()
    stamp = str(now())
    headers = {"X-Timestamp": stamp}
    assert c.post("/hooks/loanassay", content=body, headers=headers).status_code == 403
    headers["X-Signature"] = hmac.digest(
        secret.encode(), stamp.encode() + b"." + body, "sha256"
    ).hex()
    assert (
        c.post("/hooks/loanassay", content=body, headers=headers).json()["created"] == 1
    )
    assert c.post("/hooks/loanassay", content=body, headers=headers).status_code == 409
    monkeypatch.setattr(sync, "receive", lambda system: rows)
    monkeypatch.setattr(sync, "now", lambda: now() + 400)
    sync.scheduled()
    assert "2 created" in c.get("/api/sync").json()["items"][0]["detail"]
    assert c.post("/api/pull").json()["created"] == 0
    monkeypatch.setattr(
        sync, "receive", lambda system: [{"application": {"id": "Bad"}}]
    )
    for _ in range(3):
        assert c.post("/api/pull").status_code == 422
    assert c.get("/api/sync").json()["items"][0]["state"] == "Dead letter"
