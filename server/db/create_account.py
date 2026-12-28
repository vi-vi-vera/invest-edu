import getpass
import hashlib
import secrets

from app.core.db import get_connection

N = 16384
R = 8
P = 1
DKLEN = 64

def build_password_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=N, 
        r=R, 
        p=P, 
        dklen=DKLEN
    )
    return f"scrypt${N}${R}${P}${salt.hex()}${derived.hex()}"

username = input("Username: ").strip()
password = getpass.getpass("Password: ")
if not username or not password:
    raise SystemExit("Username and password are required")

password_hash = build_password_hash(password)

conn = get_connection()
conn.execute(
    """INSERT INTO accounts (username, password_hash, enabled)
    VALUES (?, ?, 1)
    ON CONFLICT (username) DO UPDATE SET
        password_hash = excluded.password_hash,
        enabled = 1""",
    (username, password_hash)
)
conn.commit()
conn.close()
print(f"Account saved: {username}")