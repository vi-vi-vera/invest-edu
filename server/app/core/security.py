import hashlib
import hmac

from fastapi import HTTPException, Request

from .config import SESSION_COOKIE_NAME
from .db import get_connection
from .utils import now_text

UNAUTHENTICATED = "未登录"
DUMMY_HASH = "scrypt$16384$8$1$" + "0" * 32 + "$" + "0" * 128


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
