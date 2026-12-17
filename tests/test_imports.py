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
