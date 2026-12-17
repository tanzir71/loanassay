from test_access import signin

from server.ledger import HEADER
from server.maintenance import verify_log, verify_modules
from server.samples import sample_pdf
from server.store import now, transaction


def invite(c):
    data = dict(
        name="Sample Applicant",
        product="Wedding",
        contact="+8801700000000",
        branch="0112",
    )
    link = c.post("/api/retail/invite", json=data).json()
    return link["ref"], link["url"].split("/")[-1]


def request(token, with_file=True):
    data = dict(
        token=token,
        product="Wedding",
        amount=150000,
        months=12,
        consent=True,
        ledger_consent=with_file,
    )
    files = [
        ("documents", (str(i) + ".pdf", sample_pdf(["SAMPLE document " + str(i)])))
        for i in range(4)
    ]
    if with_file:
        body = (
            ",".join(HEADER)
            + "\r\n"
            + "".join(
                f'2025-{i:02}-04,10:51,62400,BDT,BD,Income,Bank,"Salary, paid",,,,private note\r\n'
                for i in range(1, 13)
            )
        )
        files += [("ledger_file", ("transactions.csv", body.encode()))]
    return dict(data=data, files=files)


def test_retail(bank):
    c = signin(bank, "EMP-20417")
    assert c.get("/apply.webmanifest").json()["icons"]
    root = "/api/retail"
    ref, old = invite(c)
    path = root + "/case/" + ref
    link = c.post(path + "/resend").json()
    assert c.post(root + "/open", json=dict(token=old, mode="apply")).status_code == 410
    token = link["url"].split("/")[-1]
    q = request(token)
    q["data"]["ledger_consent"] = False
    assert c.post(root + "/send", **q).status_code == 422
    q["data"]["ledger_consent"] = True
    result = c.post(root + "/send", **q)
    assert result.is_success, result.text
    assert c.post(root + "/send", **q).status_code == 410
    assert (
        c.post(root + "/open", json=dict(token=token, mode="track")).status_code == 410
    )
    tracking = result.json()["token"]
    r = c.get(path)
    assert "private note" not in r.text and len(r.json()["checks"]) == 7
    assert r.json()["ledger"]["coverage"] == 12
    assert c.get(path + "/file/" + r.json()["documents"][0]["id"]).status_code == 403
    v = dict(
        revision=r.json()["revision"],
        salary=62400,
        emi=8500,
        score=78,
        matched=True,
        documents=True,
        cib="Clear",
        reason="Checked sample documents",
    )
    verified = c.post(path + "/verify", json=v).json()
    assert verified["eligible"]
    assert c.post(path + "/verify", json=v).status_code == 409
    decision = dict(
        revision=verified["revision"], action="offer", reason="Staff reviewed"
    )
    assert c.post(path + "/decision", json=decision).status_code == 403
    other, key = invite(c)
    status = c.post(root + "/send", **request(key)).json()["token"]
    assert c.get(root + "/case/" + other).json()["ledger"]["reused"]
    assert c.post(
        root + "/respond", json=dict(action="withdraw", token=status)
    ).is_success
    assert "ledger" not in c.get(root + "/case/" + other).json()
    c = signin(bank, "EMP-30114")
    assert c.get(path + "/file/" + r.json()["documents"][0]["id"]).content.startswith(
        b"%PDF"
    )
    assert c.post(path + "/decision", json=decision).is_success
    c.cookies.clear()
    view = c.post(root + "/open", json=dict(token=tracking, mode="track")).json()
    assert view["offer"]["rate"] == 11 and "contact" not in view
    accept = dict(token=tracking, action="accept")
    assert c.post(root + "/respond", json=accept).json()["stage"] == "Accepted"
    assert c.post(root + "/respond", json=accept).status_code == 409
    with transaction() as db:
        verify_modules(db)
        assert verify_log(db)


def test_documents_only_and_bulk(bank):
    c = signin(bank, "EMP-20417")
    root = "/api/retail"
    _, token = invite(c)
    result = c.post(root + "/send", **request(token, False))
    assert result.json()["application"]["ledger"] is None
    data = b"external,name,contact,branch,product,days\nAPP1,Sample,sample@example.test,0112,Personal,7"
    f = dict(file=("list.csv", data))
    assert c.post(root + "/bulk", files=f).json()["count"] == 1
    assert len(c.get(root).json()["items"]) == 1
    result = c.post(root + "/bulk?commit=true", files=f).json()
    assert len(result["links"]) == 1
    assert c.post(root + "/bulk?commit=true", files=f).status_code == 422
    assert "APP1" in c.post(root + "/export").text
    with transaction() as db:
        db.execute("UPDATE retail_links SET expires=?", (now() - 1,))
    assert (
        c.post(
            root + "/open",
            json=dict(mode="apply", token=result["links"][0]["url"].split("/")[-1]),
        ).status_code
        == 410
    )
