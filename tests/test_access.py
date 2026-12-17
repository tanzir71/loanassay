import pyotp
import pytest
from fastapi.testclient import TestClient
from server.init import bootstrap
from server.main import app
from server.store import transaction, defaults


@pytest.fixture
def bank(tmp_path, monkeypatch):
    monkeypatch.setenv("LOANASSAY_DATA", str(tmp_path))
    with TestClient(app, headers={"X-LoanAssay": "1"}) as client:
        with transaction() as db:
            codes = bootstrap(db, True)
        yield client, {k.split(" · ")[1]: v for k, v in codes.items()}


def signin(bank, staff):
    client, codes = bank
    client.cookies.clear()
    data = dict(login=staff, password=codes[staff])
    challenge = client.post("/api/login", json=data).json()
    data.update(
        replacement="Long passphrase for unit tests",
        code=pyotp.TOTP(challenge["seed"]).now(),
    )
    assert client.post("/api/login", json=data).status_code == 200
    return client


def test_dual_control(bank):
    c = signin(bank, "EMP-10021")
    who = dict(
        id="BR-11",
        name="Branch staff",
        branch="0112",
        email="new@bank.example",
        role="Branch uploader",
        method="Local",
    )
    assert c.post(
        "/api/team/change", json=dict(kind="invite", target=who["id"], staff=who)
    ).is_success
    assert c.post("/api/team/review/1?accept=true").status_code == 403
    assert len(c.get("/api/team").json()["users"]) == 6
    c = signin(bank, "EMP-10022")
    password = c.post("/api/team/review/1?accept=true").json()["password"]
    assert password
    assert c.post("/api/team/review/1?accept=true").status_code == 409
    bank[1]["BR-11"] = password
    c = signin(bank, "BR-11")
    assert c.get("/api/team").status_code == 403
    assert c.post("/api/logout").is_success
    assert c.get("/api/me").status_code == 401


def test_lockout(bank):
    c, codes = bank
    staff = "EMP-20417"
    for _ in range(5):
        assert (
            c.post("/api/login", json=dict(login=staff, password="bad")).status_code
            == 401
        )
    assert (
        c.post("/api/login", json=dict(login=staff, password=codes[staff])).status_code
        == 401
    )


def test_escalation(bank):
    c = signin(bank, "EMP-10021")
    matrix = defaults()["Admin"]["permissions"]
    matrix["approve"] = "full"
    change = dict(kind="role", target="Another", base="Admin", permissions=matrix)
    assert c.post("/api/team/change", json=change).status_code == 422
    assert (
        c.post(
            "/api/team/change",
            json=change,
            headers={"Origin": "https://elsewhere.example"},
        ).status_code
        == 403
    )
