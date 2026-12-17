"""Rosid pack v1. Verify the whole manifest and all images before reading any page."""

import hashlib
import json
import re
from datetime import datetime

from .store import require

SCHEMA = "loanassay.intake-pack/1"
TYPES = {
    "trade_licence": "Trade licence",
    "nid_owner": "NID",
    "tin_certificate": "e-TIN",
    "bank_statement_12m": "Bank statement",
    "rental_deed": "Rent agreement",
    "property_papers": "Land papers",
    "audited_accounts": "Audited financials",
}
KINDS = {
    "id": "NID",
    "certificate": "e-TIN",
    "licence": "Trade licence",
    "land": "Land papers",
    "bill": "Other",
    "document": "Other",
}


def unique(pairs):
    require(len(dict(pairs)) == len(pairs), "Duplicate manifest key", 422)
    return dict(pairs)


def read(z, name, allow, reader):
    require(allow, "Rosid packs are for signed-in staff only", 422)
    files = [entry for entry in z.infolist() if not entry.is_dir()]
    require(
        len(files) <= 102
        and len(set(e.filename for e in files)) == len(files)
        and all(not e.flag_bits & 1 and e.file_size <= 200 * 1024**2 for e in files),
        "Invalid pack contents or file count",
        422,
    )
    require(
        z.getinfo("manifest.json").file_size <= 2 * 1024**2, "Manifest too large", 422
    )
    try:
        manifest = json.loads(
            z.read("manifest.json").decode("utf8"), object_pairs_hook=unique
        )
        signature = manifest.pop("pack_sha256")
        actual = hashlib.sha256(
            json.dumps(
                manifest,
                sort_keys=True,
                ensure_ascii=False,
                separators=(",", ":"),
                allow_nan=False,
            ).encode()
        ).hexdigest()
        require(
            signature == actual and manifest["schema"] == SCHEMA,
            "manifest.json hash or schema mismatch",
            422,
        )
        app = manifest["app"]
        device = manifest["device"]
        checklist = manifest["checklist"]
        require(
            app.get("name", app.get("id")) == "rosid"
            and set(device) == {"model"}
            and datetime.fromisoformat(manifest["created_at"]).tzinfo
            and checklist["id"] in ("bank_loan", "bank_loan_sme"),
            "Invalid manifest metadata",
            422,
        )
        info = dict(
            hash=signature,
            version=str(app["version"])[:50],
            model=str(device["model"])[:100],
            captured=manifest["created_at"],
            checklist=checklist["id"],
            revision=str(checklist["version"])[:30],
        )
        pages = manifest["pages"]
        items = manifest["items"]
        require(
            0 < len(pages) <= 100 and 0 < len(items) <= 100,
            "Invalid manifest page or item count",
            422,
        )
        mapping = {}
        missing = []
        for item in items:
            key = item["checklist_item"]
            kind = TYPES.get(key, KINDS.get(item["expected_kind"]))
            require(
                kind
                and item["status"] in ("done", "missing")
                and isinstance(item["pages"], list)
                and bool(item["pages"]) == (item["status"] == "done"),
                "Invalid manifest checklist item",
                422,
            )
            if not item["pages"]:
                missing.append(TYPES.get(key, str(key)[:80]))
            for n in item["pages"]:
                require(
                    type(n) is int and 1 <= n <= len(pages) and n not in mapping,
                    "Invalid manifest page assignment",
                    422,
                )
                mapping[n] = kind
        require(len(mapping) == len(pages), "Unassigned manifest page", 422)
        info.update(
            matched=len(items) - len(missing), total=len(items), missing=missing
        )
        hints = manifest.get("key_details", [])
        require(
            isinstance(hints, list)
            and len(hints) <= 1000
            and all(
                isinstance(x, dict)
                and x["page"] in mapping
                and 0 <= x["confidence"] <= 1
                for x in hints
            ),
            "Invalid manifest hints",
            422,
        )
    except (ValueError, KeyError, TypeError, AttributeError, OverflowError) as e:
        raise ValueError("Invalid manifest") from e
    blobs = []
    seen = set()
    for n, p in enumerate(pages, 1):
        filename = f"pages/{n:02}.jpg"
        require(
            isinstance(p, dict)
            and p.get("n") == n
            and p.get("file") == filename
            and filename in z.namelist(),
            "Missing or misnumbered " + filename,
            422,
        )
        try:
            raw = z.read(filename)
        except Exception:
            require(False, "Cannot read " + filename, 422)
        sha = hashlib.sha256(raw).hexdigest()
        require(
            sha == p.get("sha256") and sha not in seen and raw.startswith(b"\xff\xd8"),
            "Invalid, duplicate or changed " + filename,
            422,
        )
        seen.add(sha)
        blobs.append(raw)
    require(
        set(e.filename for e in files)
        == {"manifest.json", "loan-pack.pdf", *(p["file"] for p in pages)},
        "Unexpected files or missing loan-pack.pdf",
        422,
    )
    # The bundle PDF is a convenience copy, never used as evidence or persisted.
    folder = re.sub(r"(?i)(-intake-pack)?\.zip$", "", name)[:80]
    result = []
    for n, raw in enumerate(blobs, 1):
        meta = reader(f"Rosid-{signature[:12]}-{n:02}.jpg", raw, folder)
        meta.update(
            kind=mapping[n],
            source="Rosid",
            pack=info,
            packPages=len(pages),
            hints=[x for x in hints if x["page"] == n],
        )
        result.append((raw, meta))
    return result
