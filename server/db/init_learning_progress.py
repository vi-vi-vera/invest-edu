from app.core.db import get_connection

create_sql = """
CREATE TABLE IF NOT EXISTS learning_progress (
    account_id INTEGER NOT NULL REFERENCES accounts (account_id),
    course_id TEXT NOT NULL,
    current_step_id INTEGER NOT NULL DEFAULT 1,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (account_id, course_id)
);
"""

conn = get_connection()
conn.execute(create_sql)
conn.commit()
conn.close()
print("Database initialized")