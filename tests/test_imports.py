from test_access import signin


def test_atomic_batch(bank):
    c = signin(bank, "EMP-20417")
    row = dict(
        name="Sample", amount="5 lakh", product="WC", branch="112", external="X1"
    )
    data = dict(
        batch="batch001",
        rows=[row, {**row, "branch": "9999", "external": "X2"}],
        commit=True,
    )
    assert c.post("/api/batch", json=data).json()["errors"][0][0] == 2
    assert not c.get("/api/cases").json()["items"]
    data["rows"][1]["branch"] = "0112"
    assert len(c.post("/api/batch", json=data).json()["refs"]) == 2
    assert c.post("/api/batch", json=data).status_code == 409
    data["batch"] = "batch002"
    assert c.post("/api/batch", json=data).json()["valid"] == 0
    assert c.get("/api/cases").json()["items"][0]["amount"] == 500000
    mapping = dict(name="Branch worksheet", columns={"Loan amount": "amount"})
    assert c.post("/api/mappings", json=mapping).is_success
    assert c.get("/api/mappings").json()["Branch worksheet"] == mapping["columns"]
    assert c.post("/api/mappings", json={**mapping, "shared": True}).status_code == 403


def test_manual_round_trip(bank):
    import csv
    import io

    from server.maintenance import verify_log
    from server.store import put, transaction

    c = signin(bank, "EMP-20417")
    with transaction() as db:
        put(db, "failures", 4)
        put(db, "connector", {"system": "REST", "version": 1, "interval": 0})
    rows = [
        dict(
            external="ID-" + str(n),
            name="Sample branch " + str(n),
            amount=512000,
            product="WC",
            branch="0112",
        )
        for n in range(3)
    ]
    data = dict(rows=rows, batch="offline-0001", commit=True)
    refs = c.post("/api/batch", json=data).json()["refs"]
    assert len(refs) == 3
    data["batch"] = "offline-0002"
    assert not c.post("/api/batch", json=data).json()["refs"]
    payload = c.post("/api/manual/export", json={"refs": refs}).json()
    assert payload[0]["application_id"] == "ID-0"
    bundle = c.post("/api/manual/reports", json={"refs": refs}).json()
    assert len(bundle["reviews"]) == 3
    assert all("mappedValues" in row and "history" in row for row in bundle["reviews"])
    payload[0].update(amount=555000, reason="Updated request")

    def post(commit):
        buf = io.StringIO()
        w = csv.DictWriter(buf, fieldnames=payload[0])
        w.writeheader()
        w.writerows(payload)
        return c.post(
            "/api/manual/reconcile?commit=" + str(commit),
            files={"file": ("return.csv", buf.getvalue().encode())},
        ).json()

    payload[1]["revision"] += 1
    assert not post(True)["committed"]
    payload[1]["revision"] -= 1
    assert len(post(False)["changes"]) == 1
    assert c.get("/api/cases/" + refs[0]).json()["amount"] == 512000
    assert post(True)["committed"]
    assert c.get("/api/cases/" + refs[0]).json()["amount"] == 555000
    assert not post(True)["committed"]
    assert c.post("/api/report/" + refs[0], json={}).is_success
    with transaction() as db:
        assert verify_log(db)
    assert (
        signin(bank, "BR-0112-07")
        .post("/api/manual/export", json={"refs": refs})
        .status_code
        == 403
    )
