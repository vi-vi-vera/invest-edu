from app.core.db import get_connection

accounts_sql = """
CREATE TABLE IF NOT EXISTS accounts (
    account_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1))
);
"""

session_sql = """
CREATE TABLE IF NOT EXISTS login_sessions (
    session_id TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts (account_id),
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);
"""

conn = get_connection()
conn.executescript(accounts_sql + session_sql)
conn.commit()
conn.close()

print("Database initialized")