"""Regenerate the public, fictional seed from code. No installed workspace is opened."""
import json
import sqlite3
from pathlib import Path
from unittest.mock import patch

from server.policy import DEFAULT_RULES, TYPES, products
from server.samples import SAMPLES, example_parties

# Convert report dates to offsets relative to a site visit.
anchor = 1_000_000_000
with sqlite3.connect(":memory:") as db, patch("server.samples.now", return_value=anchor):
    db.execute("CREATE TABLE config(key TEXT PRIMARY KEY, data TEXT)")
    policies = products(db)
    context = {
        "cases": SAMPLES,
        "principal": example_parties(SAMPLES[0][0], "SMA", True),
        "rules": DEFAULT_RULES,
        "types": TYPES,
        "products": list(policies),
        "policy": next(iter(policies.values())),
    }

for party in context["principal"]:
    party["date"] -= anchor

target = Path(__file__).resolve().parents[1] / "src/demo/seed.json"
target.parent.mkdir(exist_ok=True)
target.write_text(json.dumps(context, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
