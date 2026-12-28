from app.core.db import get_connection

create_table_sql = """
CREATE TABLE IF NOT EXISTS review_outputs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL REFERENCES accounts(account_id),
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
    output_type TEXT NOT NULL,
    content TEXT NOT NULL,
    related_target TEXT,
    created_at TEXT NOT NULL,
    reviewed INTEGER NOT NULL DEFAULT 0 CHECK (reviewed IN (0, 1))
);
"""

create_index_sql = """
CREATE INDEX IF NOT EXISTS idx_review_outputs_account
    ON review_outputs(account_id, level);
"""

conn = get_connection()
conn.execute(create_table_sql)
conn.execute(create_index_sql)
conn.commit()
conn.close()
print("review_outputs table ready")