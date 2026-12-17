"""Spreadsheet and document batches use the same application contract as the LOS."""

from fastapi import APIRouter, Request, UploadFile, HTTPException
from pydantic import Field, ValidationError
from .cases import Application, Input, create_case
from .files import ingest, MB
from .policy import PRODUCTS, products
from .store import audit, now, transaction, require, get, put, digest, user, can

api = APIRouter(prefix="/api")
FIELDS = set(Application.model_fields) - {"files"}
REQUIRED = {"name", "product", "amount", "branch"}


@api.post("/sheet")
def sheet(req: Request, file: UploadFile):
    with transaction() as db:
        user(db, req, "policy")
    require(
        file.filename.lower().endswith((".csv", ".xlsx")), "Choose a spreadsheet", 422
    )
    _, sheets = ingest(file.filename, file.file.read(16 * MB + 1))
    require(sheets, "Empty file", 422)
    return next(iter(sheets.values()))


def normalize(row):
    row = {k: v for k, v in row.items() if v != "" and v is not None}
    require(
        REQUIRED <= row.keys(),
        "Missing " + ", ".join(sorted(REQUIRED - row.keys())),
        422,
    )
    for key in ("turnover", "amount"):
        if key in row:
            value = (
                str(row[key]).strip().lower().replace(",", "").replace("৳", "").strip()
            )
            for suffix, multiplier in (
                ("lakh", 100000),
                ("crore", 10000000),
                ("cr", 10000000),
            ):
                if value.endswith(suffix):
                    value = float(value.removesuffix(suffix).strip()) * multiplier
                    break
            row[key] = value
    if str(row["branch"]).isdigit():
        row["branch"] = str(row["branch"]).zfill(4)
    aliases = {"WC": 0, "CC": 0, "CMSME-WC": 0, "TL": 1, "CMSME-TL": 1}
    if row["product"] in aliases:
        row["product"] = PRODUCTS[aliases[row["product"]]]
    if row.get("legal") == "PROP":
        row["legal"] = "Proprietorship"
    return Application.model_validate(row)


def verify(db, me, rows, skip_existing=False):
    cfg = products(db)
    seen = set()
    errors = []
    result = []
    for i, row in enumerate(rows, 1):
        try:
            app = normalize(row)
            rule = cfg.get(app.product)
            require(rule, "Unknown product")
            require(
                rule["minimum"] <= app.amount <= rule["maximum"],
                "Outside product limits",
            )
            require(
                me.get("system")
                or can(me, "start", dict(branch=app.branch, maker=me["id"])),
                "Branch outside scope",
            )
            if app.external:
                require(app.external not in seen, "Repeated application ID")
                seen.add(app.external)
                if db.execute(
                    "SELECT 1 FROM cases WHERE external=?", (digest(app.external),)
                ).fetchone():
                    if skip_existing:
                        continue
                    require(False, "Application ID already used")
            for key in app.files:
                require(
                    key not in seen
                    and db.execute(
                        "SELECT 1 FROM uploads WHERE id=? AND ref IS NULL AND owner=?",
                        (key, me["id"]),
                    ).fetchone(),
                    "Document unavailable or repeated",
                )
                seen.add(key)
            result.append(app)
        except ValidationError as e:
            err = e.errors()[0]
            errors.append([i, str(err["loc"][-1]) + " · " + err["msg"]])
        except HTTPException as e:
            errors.append([i, e.detail])
        except (ValueError, TypeError):
            errors.append([i, "Invalid amount or field type"])
    return result, errors


class Batch(Input):
    rows: list[dict] = Field(min_length=1, max_length=5000)
    batch: str = Field(pattern=r"^[a-zA-Z0-9-]{8,64}$")
    commit: bool = False


@api.post("/batch")
def batch(req: Request, data: Batch):
    with transaction() as db:
        me = user(db, req, "start")
        key = "batch:" + me["id"] + ":" + data.batch
        require(not get(db, key), "Batch already committed", 409)
        apps, errors = verify(db, me, data.rows)
        refs = []
        if data.commit and not errors:
            refs = [create_case(db, me, a, "Bulk")["ref"] for a in apps]
            put(db, key, now())
            audit(db, me["id"], f"Imported {len(refs)} applications")
        return {"errors": errors, "valid": len(apps), "refs": refs}


class Mapping(Input):
    name: str = Field(min_length=1, max_length=60)
    columns: dict[str, str] = Field(max_length=100)
    shared: bool = False


@api.get("/mappings")
def mappings(req: Request):
    with transaction() as db:
        me = user(db, req, "start")
        return {**get(db, "sharedMaps", {}), **get(db, "maps:" + me["id"], {})}


@api.post("/mappings")
def store_mapping(req: Request, data: Mapping):
    with transaction() as db:
        me = user(db, req, "start")
        require(
            set(data.columns.values()) <= FIELDS | {""}
            and all(0 < len(k) <= 160 for k in data.columns),
            "Invalid mapping",
            422,
        )
        if data.shared:
            require(can(me, "connect"))
        key = "sharedMaps" if data.shared else "maps:" + me["id"]
        put(db, key, {**get(db, key, {}), data.name: data.columns})
        audit(db, me["id"], "Field mapping saved")
        return True
