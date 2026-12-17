import io
import json
import zipfile
from datetime import date

from test_access import signin

from server.maintenance import verify_log, verify_modules
from server.samples import QUESTION
from server.store import defaults, put, transaction
from server.training import checked_drafts, split


def test_training(bank):
    with transaction() as db:
        put(db, "modules", dict(training=True))
        roles = defaults()
        roles["Training author"]["permissions"]["train_approve"] = "full"
        put(db, "roles", roles)
    c = signin(bank, "TRAIN-01")
    root = "/api/training"
    r = c.post(root + "/sample")
    assert r.is_success, r.text
    q = r.json()
    key = q["id"]
    path = root + "/quizzes/" + key
    assert (
        c.post(
            root + "/generate", json=dict(policy=q["policy"], clauses=["1.2"])
        ).status_code
        == 409
    )
    assert c.post(path + "/submit", json=dict(revision=1)).is_success
    assert c.post(path + "/approve", json=dict(revision=2)).status_code == 403
    cookie = c.cookies.get("session")
    c = signin(bank, "COMP-01")
    assert c.post(path + "/return", json=dict(revision=2)).status_code == 422
    assert c.post(
        path + "/approve", json=dict(revision=2, acceptBangla=True)
    ).is_success
    a = c.post(
        root + "/assign",
        json=dict(quiz=key, type="unit", target="Gulshan", due=str(date.today())),
    ).json()["id"]
    assert c.post(root + "/remind").json()["count"] >= 1
    assert c.post(root + "/attempt/" + a, json=dict(answers=[1])).status_code == 403
    c = signin(bank, "EMP-20417")
    view = c.get(root).json()
    assert view["mine"][0]["notice"]
    t = view["mine"][0]["questions"][0]
    assert t["bn"] and "correct" not in t and "source" not in t
    assert not view["quizzes"]
    fail = c.post(root + "/attempt/" + a, json=dict(answers=[0])).json()
    assert not fail["passed"] and not fail["code"]
    result = c.post(root + "/attempt/" + a, json=dict(answers=[1])).json()
    assert result["passed"] and result["feedback"][0]["source"]["id"] == "1.2"
    assert c.get(root + "/certificates/" + result["code"]).json()["score"] == 100
    assert c.get(root + "/certificates/invalid").status_code == 404
    assert c.get(root + "/export/attempts").status_code == 403
    c.cookies.clear()
    c.cookies.set("session", cookie)
    assert "EMP-20417" in c.get(root + "/export/attempts").text
    assert "True" in c.get(root + "/export/completion").text
    new = c.post(
        root + "/quizzes",
        json=dict(id=key, policy=q["policy"], revision=3, questions=[QUESTION]),
    )
    assert new.json()["version"] == 2 and new.json()["id"] != key
    with transaction() as db:
        verify_modules(db)
        assert verify_log(db)


def test_quotes_and_docx(bank):
    clauses = split(
        [
            "Sample title\n§ ১.২  A different   checker approves.\nMore text.",
            "2.1 Next heading",
        ]
    )
    assert clauses[1]["page"] == 2
    assert (
        len(
            checked_drafts(
                json.dumps([QUESTION, dict(QUESTION, quote="wrong"), None]), clauses
            )
        )
        == 1
    )
    with transaction() as db:
        put(db, "modules", dict(training=True))
    c = signin(bank, "TRAIN-01")
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(
            "word/document.xml",
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>§ ৪.২ Check first.</w:t></w:r></w:p></w:document>',
        )
    r = c.post(
        "/api/training/policies", files={"file": ("practice.docx", buf.getvalue())}
    )
    assert r.json()["clauses"][0]["id"] == "4.2"
    assert c.post(
        "/api/training/policies/" + r.json()["id"] + "/clauses",
        json=[dict(page=1, id="4.3", text="Corrected")],
    ).is_success
