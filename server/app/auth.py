import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel

from .config import SESSION_COOKIE_NAME
from .db import get_connection

router = APIRouter()

FAIL_MESSAGE = "账号或密码错误"
UNAUTHENTICATED = "未登录"
DUMMY_HASH = "scrypt$16384$8$1$" + "0" * 32 + "$" + "0" * 128
SESSION_TTL_SECONDS = 86400


class LoginRequest(BaseModel):
    username: str
    password: str


def now_text() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_password(password: str, stored: str) -> bool:
    algorithm, n, r, p, salt_hex, hash_hex = stored.split("$")
    if algorithm != "scrypt":
        return False
    salt = bytes.fromhex(salt_hex)
    expected = bytes.fromhex(hash_hex)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=int(n),
        r=int(r),
        p=int(p),
        dklen=len(expected),
    )
    return hmac.compare_digest(derived, expected)


def current_account(request: Request):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail=UNAUTHENTICATED)
    conn = get_connection()
    row = conn.execute(
        """SELECT a.account_id, a.username, s.expires_at
           FROM login_sessions s JOIN accounts a ON a.account_id = s.account_id
           WHERE s.session_id = ? AND s.expires_at > ? AND a.enabled = 1""",
        (token_hash(token), now_text()),
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=401, detail=UNAUTHENTICATED)
    return row


@router.post("/login")
def login(body: LoginRequest, response: Response):
    conn = get_connection()
    row = conn.execute(
        "SELECT account_id, username, password_hash FROM accounts WHERE username = ? AND enabled = 1",
        (body.username,),
    ).fetchone()
    conn.close()

    stored = row["password_hash"] if row else DUMMY_HASH
    valid = verify_password(body.password, stored)
    if not row or not valid:
        raise HTTPException(status_code=401, detail=FAIL_MESSAGE)

    token = secrets.token_urlsafe(32)
    created_at = now_text()
    expires_at = (
        datetime.now(timezone.utc) + timedelta(seconds=SESSION_TTL_SECONDS)
    ).strftime("%Y-%m-%dT%H:%M:%SZ")

    conn = get_connection()
    conn.execute(
        "INSERT INTO login_sessions (session_id, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token_hash(token), row["account_id"], created_at, expires_at),
    )
    conn.commit()
    conn.close()

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        path="/",
    )
    return {"account_id": row["account_id"], "username": row["username"]}


@router.get("/auth/me")
def me(request: Request):
    row = current_account(request)
    return {"account_id": row["account_id"], "username": row["username"]}


@router.post("/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if token:
        conn = get_connection()
        conn.execute("DELETE FROM login_sessions WHERE session_id = ?", (token_hash(token),))
        conn.commit()
        conn.close()
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")
    return {"status": "ok"}
