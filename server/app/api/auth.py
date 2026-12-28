import secrets

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel

from ..core.config import SESSION_COOKIE_NAME
from ..core.db import get_connection
from ..core.security import DUMMY_HASH, current_account, token_hash, verify_password
from ..core.utils import later_text, now_text

router = APIRouter()

FAIL_MESSAGE = "账号或密码错误"
SESSION_TTL_SECONDS = 86400


class LoginRequest(BaseModel):
    username: str
    password: str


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
    expires_at = later_text(SESSION_TTL_SECONDS)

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
