"""Revisa TI account API. Run with uvicorn api:app from this directory."""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

DATA = Path(os.environ.get("RT_DATA", Path.home() / ".revisati-servidor")).resolve()
DATA.mkdir(mode=0o700, parents=True, exist_ok=True)
LIMIT = 32 * 1024 * 1024
TTL = 7 * 86400
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
origins = os.environ.get("RT_ORIGINS", "http://127.0.0.1:5500,http://localhost:5500").split(",")
app.add_middleware(CORSMiddleware, allow_origins=[s.strip() for s in origins],
                   allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])

@contextmanager
def database():
    conn = sqlite3.connect(DATA / "contas.sqlite", timeout=10)
    try:
        with conn:
            yield conn
    finally:
        conn.close()

with database() as db:
    db.executescript("""
        CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, name TEXT UNIQUE, salt BLOB, verifier BLOB);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS snapshots(owner TEXT, revision INTEGER, created INTEGER, payload TEXT,
                                             PRIMARY KEY(owner,revision));
        CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY, starts INTEGER, count INTEGER);
    """)

@app.middleware("http")
async def private_responses(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response

async def body(request, limit):
    if request.headers.get("content-type","").split(";")[0] != "application/json":
        raise HTTPException(415,"Envie JSON.")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > limit:
            raise HTTPException(413,"Arquivo excede o limite.")
        raw.extend(chunk)
    try:
        value = json.loads(raw)
        if not isinstance(value,dict):
            raise ValueError()
        return value
    except (ValueError,UnicodeError,RecursionError):
        raise HTTPException(400,"JSON inválido.")

def login_attempt(ip):
    now = int(time.time())
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM limits WHERE starts <= ?",(now - 900,))
        db.execute("INSERT INTO limits VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1",(ip,now))
        n, = db.execute("SELECT count FROM limits WHERE bucket=?",(ip,)).fetchone()
    if n > 30:
        raise HTTPException(429,"Muitas tentativas. Aguarde 15 minutos.")

def verifier(password, salt):
    return hashlib.scrypt(password.encode(),salt=salt,n=2**15,r=8,p=3,maxmem=64*1024*1024)

def credentials(data, create, ip):
    login_attempt(ip)
    name, password = data.get("name"), data.get("password")
    if (not isinstance(name, str) or not re.fullmatch(r"[a-z0-9._-]{3,64}", name)
            or not isinstance(password, str) or not 12 <= len(password) <= 256):
        raise HTTPException(400,"Use um usuário de 3 a 64 caracteres e senha de 12 a 256 caracteres.")
    with database() as db:
        if create:
            owner, salt = secrets.token_hex(16), secrets.token_bytes(16)
            key = verifier(password,salt)
            try:
                db.execute("INSERT INTO accounts VALUES (?,?,?,?)",(owner,name,salt,key))
            except sqlite3.IntegrityError:
                raise HTTPException(409,"Nome de usuário indisponível.")
        else:
            row = db.execute("SELECT id,salt,verifier FROM accounts WHERE name=?",(name,)).fetchone()
            key = verifier(password,row[1] if row else bytes(16))
            if not row or not hmac.compare_digest(key,row[2]):
                raise HTTPException(401,"Usuário ou senha inválidos.")
            owner = row[0]
        token = secrets.token_urlsafe(32)
        expires = int(time.time())+TTL
        db.execute("DELETE FROM sessions WHERE expires <= ?",(int(time.time()),))
        db.execute("INSERT INTO sessions VALUES (?,?,?)",(hashlib.sha256(token.encode()).hexdigest(),owner,expires))
        return dict(id=owner,name=name,token=token,expires=expires)

@app.post("/api/register")
@app.post("/api/login")
async def authenticate(request: Request):
    data = await body(request,4096)
    return await run_in_threadpool(credentials,data,request.url.path.endswith("/register"),request.client.host)

def session(request):
    header=request.headers.get("authorization","")
    if not header.startswith("Bearer "):
        raise HTTPException(401,"Entre na conta.")
    token=hashlib.sha256(header[7:].encode()).hexdigest()
    with database() as db:
        row=db.execute("SELECT owner FROM sessions WHERE token=? AND expires>?",(token,int(time.time()))).fetchone()
    if not row:
        raise HTTPException(401,"Sessão expirada. Entre novamente na mesma conta.")
    return row[0],token

@app.post("/api/logout")
def logout(request: Request):
    _,token=session(request)
    with database() as db:
        db.execute("DELETE FROM sessions WHERE token=?",(token,))
    return {"ok":True}

@app.get("/api/backups")
def history(request: Request):
    owner,_=session(request)
    with database() as db:
        rows=db.execute("SELECT revision,created FROM snapshots WHERE owner=? ORDER BY revision DESC",(owner,)).fetchall()
    return [{"revision":v,"created":t} for v,t in rows]

@app.get("/api/backups/{revision}")
def get_backup(revision: int, request: Request):
    owner,_=session(request)
    with database() as db:
        row=db.execute("SELECT payload FROM snapshots WHERE owner=? AND revision=?",(owner,revision)).fetchone()
    if not row:
        raise HTTPException(404,"Cópia não encontrada.")
    return {"revision":revision,"snapshot":json.loads(row[0])}

def save(owner, data):
    parent, snap=data.get("parent"),data.get("snapshot")
    if type(parent) is not int or parent < 0 or not isinstance(snap,dict) or snap.get("schema")!="revisati-full-v1" or not isinstance(snap.get("values"),dict) or not isinstance(snap.get("flash"),dict):
        raise HTTPException(400,"Backup inválido.")
    try:
        encoded=json.dumps(snap,ensure_ascii=True,separators=(",",":"),sort_keys=True,allow_nan=False)
    except (ValueError,RecursionError):
        raise HTTPException(400,"Dados inválidos.")
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        last=db.execute("SELECT revision,payload FROM snapshots WHERE owner=? ORDER BY revision DESC LIMIT 1",(owner,)).fetchone()
        head=last[0] if last else 0
        if last and last[1]==encoded:
            return {"revision":head}
        if head!=parent:
            raise HTTPException(409,"Outro dispositivo enviou uma versão mais recente.")
        db.execute("INSERT INTO snapshots VALUES (?,?,?,?)",(owner,head+1,int(time.time()),encoded))
        return {"revision":head+1}

@app.post("/api/backups")
async def upload(request: Request):
    owner,_=session(request)
    data=await body(request,LIMIT)
    return await run_in_threadpool(save,owner,data)
