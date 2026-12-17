from test_access import signin


def test_versions(bank):
    c = signin(bank, "EMP-10021")
    cfg = c.get("/api/config").json()
    p = next(iter(cfg["products"].values()))
    assert c.post("/api/config/products", json=p).is_success
    assert c.post("/api/config/products", json=p).status_code == 409
    rules = cfg["rules"]
    assert c.post("/api/config/rules?test=true", json=rules).json()["same"] == 0
    assert c.post("/api/config/rules", json=rules).is_success
    rules["weights"]["Liability status"] = 0
    assert c.post("/api/config/rules", json=rules).status_code == 422
    assert c.post("/api/config/health").is_success
    assert c.post("/api/config/verify", json=cfg["verify"]).is_success
    assert c.get("/api/me").json()["steps"] == [
        "workspace",
        "products",
        "rules",
        "verify",
    ]
    c = signin(bank, "EMP-20417")
    assert c.get("/api/config").status_code == 403
    case = c.post(
        "/api/cases", json=dict(name="Fictional", amount=20000, branch="0112")
    ).json()
    detail = c.get("/api/cases/" + case).json()
    assert detail["rules"]["version"] == 2
    assert detail["policy"]["version"] == 1
