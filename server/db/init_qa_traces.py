from app.core.db import get_connection

create_table_sql = """
CREATE TABLE IF NOT EXISTS qa_traces (
    trace_id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL REFERENCES accounts(account_id),
    created_at TEXT NOT NULL,
    question TEXT NOT NULL,
    answer_type TEXT NOT NULL,
    content TEXT NOT NULL,
    citation TEXT,
    ai_generated INTEGER NOT NULL DEFAULT 1 CHECK (ai_generated IN (0, 1)),
    experiment_channel INTEGER NOT NULL DEFAULT 0 CHECK (experiment_channel IN (0, 1))
);
"""

create_index_sql = """
CREATE INDEX IF NOT EXISTS idx_qa_traces_account
    ON qa_traces(account_id, created_at);
"""

conn = get_connection()
conn.execute(create_table_sql)
conn.execute(create_index_sql)
conn.commit()
conn.close()
print("qa_traces table ready")
