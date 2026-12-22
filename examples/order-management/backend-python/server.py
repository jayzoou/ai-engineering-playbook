"""Only synthetic local sessions. Run one worker, with PGDATABASE=orders_lab."""
import os
import re
import secrets
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from psycopg import RawCursor
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

if os.getenv("PGDATABASE") != "orders_lab":
    raise RuntimeError("Set PGDATABASE=orders_lab")
sql = {p.stem: p.read_text() for p in (Path(__file__).resolve().parents[1] / "database").glob("*.sql")}
db = ConnectionPool(open=False, min_size=1, max_size=6,
                    kwargs={"cursor_factory": RawCursor, "row_factory": dict_row})
sessions: dict[str, str] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.open(wait=True)
    yield
    db.close()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def no_cache(request, call_next):
    result = await call_next(request)
    result.headers["Cache-Control"] = "no-store"
    return result


def error(code, label):
    return JSONResponse({"error": label}, status_code=code)


def actor(req):
    return sessions.get(req.cookies.get("lab"))


@app.post("/api/session")
async def login(req: Request, response: Response):
    try:
        payload = await req.json()
    except ValueError:
        return error(400, "invalid")
    if not isinstance(payload, dict) or payload.get("actor") not in ("lin", "zhou"):
        return error(400, "invalid")
    sessions.pop(req.cookies.get("lab"), None)
    sid = secrets.token_hex(24)
    sessions[sid] = payload["actor"]
    response.set_cookie("lab", sid, httponly=True, samesite="strict")
    return {"actor": payload["actor"]}


@app.get("/api/session")
def session(req: Request):
    return {"actor": actor(req)} if actor(req) else error(401, "login")


@app.delete("/api/session")
def logout(req: Request):
    sessions.pop(req.cookies.get("lab"), None)
    response = Response(status_code=204)
    response.delete_cookie("lab")
    return response


@app.get("/api/orders")
def listing(req: Request):
    name = actor(req)
    if not name:
        return error(401, "login")
    query = req.query_params
    status, page, q = query.get("status"), query.get("page", "1"), query.get("q", "")
    if (any(len(query.getlist(k)) > 1 for k in ("status", "page", "q"))
            or status not in (None, "pending", "paid", "cancelled")
            or not re.fullmatch("[1-9][0-9]{0,3}", page) or len(q) > 60):
        return error(400, "invalid")
    with db.connection() as conn:
        return conn.execute(sql["list"], (name, status, q.strip(), (int(page)-1)*5)).fetchone()


@app.get("/api/orders/{id}")
@app.post("/api/orders/{id}/cancel")
def one(id: str, req: Request):
    name = actor(req)
    if not name:
        return error(401, "login")
    if not re.fullmatch("[1-9][0-9]{0,9}", id) or int(id) > 2147483647:
        return error(404, "missing")
    args = (int(id), name)
    with db.connection() as conn:
        if req.method == "POST":
            row = conn.execute(sql["cancel"], args).fetchone()
            if row:
                return row
        row = conn.execute(sql["detail"], args).fetchone()
        if not row:
            return error(404, "missing")
        return row if req.method == "GET" else error(409, "conflict")
