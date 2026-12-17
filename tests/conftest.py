import hashlib

import pytest
from fastapi.testclient import TestClient

from server.init import bootstrap
from server.main import app
from server.store import transaction


@pytest.fixture
def bank(tmp_path, monkeypatch):
    # Use the full cost in the browser and Docker acceptance checks.
    scrypt = hashlib.scrypt

    def fast_scrypt(*args, **kw):
        kw["n"] = 1024
        return scrypt(*args, **kw)

    monkeypatch.setattr(hashlib, "scrypt", fast_scrypt)
    monkeypatch.setenv("LOANASSAY_DATA", str(tmp_path))
    with TestClient(app, headers={"X-LoanAssay": "1"}) as client:
        with transaction() as db:
            codes = bootstrap(db, True)
        yield client, {k.split(" · ")[1]: v for k, v in codes.items()}
