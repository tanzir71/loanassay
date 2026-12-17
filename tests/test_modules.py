import httpx
import pytest
from fastapi import BackgroundTasks
from test_access import signin

from server import llm
from server.maintenance import verify_log
from server.store import put, transaction


def test_module_gates(bank):
    c = signin(bank, "EMP-10021")
    assert c.get("/api/me").json()["modules"] == dict(
        intake=True, training=False, voice=False
    )
    assert c.get("/api/training").status_code == 404
    assert c.get("/api/voice").status_code == 404
    settings = dict(intake=False, training=True, voice=True)
    result = c.post("/api/config/modules", json=settings)
    assert result.is_success, result.text
    url = f"/api/team/review/{result.json()['id']}?accept=true"
    assert c.post(url).status_code == 403
    assert c.get("/api/info").json()["modules"] != settings
    c = signin(bank, "EMP-10022")
    assert c.get("/api/config/modules").json()["pending"][0]["settings"] == settings
    assert c.post(url).is_success
    assert c.get("/api/info").json()["modules"] == settings
    assert c.post("/api/intake").status_code == 404
    assert (
        c.post(
            "/api/config/modules", json={"version": 0, "settings": settings}
        ).status_code
        == 409
    )
    c = signin(bank, "EMP-20417")
    assert c.post("/api/config/modules", json=settings).status_code == 403
    with transaction() as db:
        assert verify_log(db)


def test_local_model(bank, monkeypatch):
    monkeypatch.setenv("LLM_URL", "")
    assert llm.probe() == llm.OFF
    monkeypatch.setenv("LLM_URL", "https://203.0.113.2/v1/chat/completions")
    monkeypatch.setenv("LLM_MODEL", "sample-local")
    with pytest.raises(llm.HTTPException):
        llm.endpoint()
    monkeypatch.setenv("LLM_URL", "http://127.0.0.1:8000/v1/chat/completions")

    def responder(req):
        return httpx.Response(
            200, json={"choices": [{"message": {"content": "Sample answer"}}]}
        )

    monkeypatch.setattr(
        llm,
        "client",
        lambda timeout: httpx.Client(transport=httpx.MockTransport(responder)),
    )
    c = signin(bank, "WRITE-01")
    with transaction() as db:
        put(db, "modules", {"voice": True})
        job = llm.enqueue(
            db, BackgroundTasks(), "voice", "WRITE-01", "Test prompt", {}
        )["job"]
    llm.run("voice", job)
    path = f"/api/voice/jobs/{job}"
    assert c.get(path).json()["result"] == "Sample answer"
    assert "Reachable" in llm.probe()
    c = signin(bank, "EMP-10021")
    assert c.get(path).status_code == 403
    assert "Sample answer" not in c.get("/api/sync").text
    events = c.get("/api/audit").text
    assert (
        "sample-local" in events
        and "Test prompt" not in events
        and "Sample answer" not in events
    )
