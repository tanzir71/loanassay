import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import (
    access,
    cases,
    files,
    imports,
    intake,
    llm,
    retail,
    setup,
    sync,
    training,
    voice,
)
from .store import MODULES, get, modules, setup_db, transaction, user

bundle = Path(__file__).resolve().parent.parent / "app-dist"


@asynccontextmanager
async def lifespan(app):
    setup_db()
    task = asyncio.create_task(sync.poll())
    try:
        yield
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(access.api)
app.include_router(cases.api)
app.include_router(files.api)
app.include_router(imports.api)
app.include_router(setup.api)
app.include_router(sync.api)
app.include_router(llm.api)
app.include_router(intake.api)
app.include_router(training.api)
app.include_router(voice.api)
app.include_router(retail.api)


@app.exception_handler(RequestValidationError)
async def invalid(req, error):
    err = error.errors()[0]
    return JSONResponse({"detail": f"{err['loc'][-1]} · {err['msg']}"}, 422)


@app.middleware("http")
async def boundary(req: Request, nxt):
    if req.method not in ("HEAD", "GET") and req.url.path not in (
        "/api/sso/acs",
        "/hooks/loanassay",
    ):
        if (
            req.headers.get("X-LoanAssay") != "1"
            or req.headers.get("origin", access.config()["origin"])
            != access.config()["origin"]
        ):
            return JSONResponse({"detail": "Open the configured workspace URL"}, 403)
    if int(req.headers.get("content-length", "0")) > 256 * 1024**2:
        return JSONResponse({"detail": "Upload at most 256 MB per batch"}, 413)
    parts = req.url.path.split("/")
    if len(parts) >= 3 and parts[1] == "api" and parts[2] in MODULES:
        with transaction() as db:
            if not modules(db)[parts[2]]:
                return JSONResponse({"detail": "Not found"}, 404)
    resp = await nxt(req)
    resp.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
            "X-Frame-Options": "DENY",
            "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
        }
    )
    return resp


@app.get("/api/me")
def current(req: Request):
    with transaction() as db:
        me = user(db, req)
        return {
            "me": me,
            "steps": get(db, "steps", ["workspace"]),
            "modules": modules(db),
            "generation": llm.settings()["enabled"],
            "shadow": True,
            "sample": get(db, "sample", False),
        }


@app.get("/apply.webmanifest")
def manifest():
    return JSONResponse(
        {
            "name": access.config()["bank"] + " · Loan application",
            "short_name": access.config()["bank"],
            "start_url": "/",
            "display": "standalone",
            "background_color": "#f1f3f5",
            "theme_color": "#002956",
            "icons": [{"src": "/bank.svg", "type": "image/svg+xml", "sizes": "any"}],
        },
        media_type="application/manifest+json",
    )


@app.get("/bank.svg")
def icon():
    return FileResponse(
        Path(__file__).with_name("bank.svg"), media_type="image/svg+xml"
    )


@app.get("/")
def home():
    return FileResponse(bundle / "app.html")


app.mount("/assets", StaticFiles(directory=bundle / "assets", check_dir=False))
