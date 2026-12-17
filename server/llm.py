"""Operator-configured, local-first draft generation. Only the requesting author sees a result."""

import ipaddress
import os
import socket
import threading
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request

from .store import (
    audit,
    decrypted,
    digest,
    encrypted,
    get,
    module_user,
    modules,
    now,
    put,
    require,
    transaction,
)

api = APIRouter(prefix="/api")
OFF = "Connect a model your bank runs to generate drafts"
PERMISSIONS = {"training": "train_author", "voice": "voice_write"}
locks = {module: threading.Lock() for module in PERMISSIONS}


def settings():
    return dict(
        model=os.getenv("LLM_MODEL", "").strip(),
        enabled=bool(
            os.getenv("LLM_URL", "").strip() and os.getenv("LLM_MODEL", "").strip()
        ),
        allowPublic=os.getenv("LLM_ALLOW_PUBLIC") == "1",
    )


def endpoint():
    config = settings()
    require(config["enabled"], OFF, 409)
    try:
        src = urlsplit(os.environ["LLM_URL"].strip())
        require(
            src.scheme in {"http", "https"}
            and src.hostname
            and not src.username
            and not src.password
            and not src.fragment
            and not src.query,
            "Invalid model URL",
            422,
        )
        addresses = {
            ipaddress.ip_address(a[4][0])
            for a in socket.getaddrinfo(
                src.hostname,
                src.port or (443 if src.scheme == "https" else 80),
                type=socket.SOCK_STREAM,
            )
        }
        require(addresses, "Unable to resolve the model server", 422)
        local = [
            ipaddress.ip_network(n)
            for n in (
                "10.0.0.0/8",
                "172.16.0.0/12",
                "192.168.0.0/16",
                "127.0.0.0/8",
                "::1/128",
                "fc00::/7",
            )
        ]
        require(
            config["allowPublic"]
            or all(any(ip in network for network in local) for ip in addresses),
            "The model server must be on a private network",
            422,
        )
        address = sorted(addresses, key=lambda a: a.version)[0]
        # Pin the checked address for this request, retaining Host and certificate verification.
        target = httpx.URL(src.geturl()).copy_with(host=str(address))
        return target, {"Host": src.netloc}, {"sni_hostname": src.hostname}
    except (OSError, ValueError, httpx.InvalidURL) as e:
        raise HTTPException(422, "Check the local model server address") from e


def client(timeout):
    return httpx.Client(timeout=timeout, trust_env=False, follow_redirects=False)


def probe():
    config = settings()
    if not config["enabled"]:
        return OFF
    try:
        url, headers, extensions = endpoint()
        with client(4) as c:
            result = c.get(
                url.copy_with(
                    path=url.path.removesuffix("/chat/completions") + "/models"
                ),
                headers=headers,
                extensions=extensions,
            )
        state = "Reachable" if result.is_success else f"HTTP {result.status_code}"
    except HTTPException as exc:
        state = exc.detail
    except httpx.HTTPError:
        state = "Unavailable"
    with transaction() as db:
        return (
            f"{config['model']} · {state} · Last error: {get(db, 'llm_error', 'none')}"
        )


def enqueue(
    db, tasks: BackgroundTasks, module: str, actor: str, prompt: str, context: dict
):
    config = settings()
    require(config["enabled"], OFF, 409)
    require(0 < len(prompt) <= 64000, "Shorten the selected text", 422)
    payload = dict(owner=actor, prompt=prompt, context=context)
    job = db.execute(
        "INSERT INTO jobs(at,kind,state,detail) VALUES(?,?,'Queued',?)",
        (now(), "llm." + module, encrypted(payload)),
    ).lastrowid
    audit(db, actor, f"{module}.generation_queued · {job}")
    tasks.add_task(run, module, job)
    return {"job": job}


def run(module, job):
    with locks[module]:
        with transaction() as db:
            row = db.execute(
                "SELECT * FROM jobs WHERE id=? AND state='Queued' AND kind=?",
                (job, "llm." + module),
            ).fetchone()
            if not row:
                return
            data = decrypted(row["detail"])
            enabled = modules(db)[module]
            db.execute(
                "UPDATE jobs SET state='Running',tries=tries+1 WHERE id=?", (job,)
            )
        model = settings()["model"]
        response = ""
        result = None
        error = None
        try:
            require(enabled, "Module disabled", 404)
            url, headers, extensions = endpoint()
            with client(max(1, min(600, float(os.getenv("LLM_TIMEOUT", "60"))))) as c:
                r = c.post(
                    url,
                    headers=headers,
                    extensions=extensions,
                    json=dict(
                        model=model,
                        max_tokens=max(
                            1, min(16000, int(os.getenv("LLM_MAX_TOKENS", "1200")))
                        ),
                        messages=[{"role": "user", "content": data["prompt"]}],
                    ),
                )
                r.raise_for_status()
                response = r.json()["choices"][0]["message"]["content"]
                if not isinstance(response, str) or len(response) > 100000:
                    response = ""
                    raise ValueError()
                if module == "training":
                    from .training import checked_drafts

                    result = checked_drafts(response, data["context"]["clauses"])
                else:
                    result = response.strip()
                if not result:
                    raise ValueError()
        except HTTPException as exc:
            error = exc.detail
        except (
            ValueError,
            KeyError,
            IndexError,
            TypeError,
            httpx.HTTPError,
            OverflowError,
        ):
            error = (
                "Could not obtain a usable draft. Check the model or continue manually."
            )
        with transaction() as db:
            if error:
                put(db, "llm_error", error)
            actor = data["owner"]
            detail = encrypted(dict(owner=actor, result=result, error=error))
            db.execute(
                "UPDATE jobs SET state=?,detail=? WHERE id=?",
                ("Failed" if error else "Done", detail, job),
            )
            audit(
                db,
                actor,
                f"llm.{module} · {model} · {digest(data['prompt'])} · {digest(response)} · {'failed' if error else 'done'}",
            )
            if not error:
                audit(db, actor, module + ".generated · " + str(job))


@api.get("/{module}/jobs/{job}")
def progress(module: str, job: int, req: Request):
    require(module in PERMISSIONS, "Not found", 404)
    with transaction() as db:
        me = module_user(db, req, module, PERMISSIONS[module])
        row = db.execute(
            "SELECT state,detail FROM jobs WHERE id=? AND kind=?",
            (job, "llm." + module),
        ).fetchone()
        require(row, "Job not found", 404)
        data = decrypted(row["detail"])
        require(data["owner"] == me["id"])
        return dict(
            state=row["state"], result=data.get("result"), error=data.get("error")
        )
