from app.core.db import get_connection

create_table_sql = """
CREATE TABLE IF NOT EXISTS collection_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL REFERENCES workflow_runs(id),
    code TEXT NOT NULL,
    rows_total INTEGER NOT NULL,
    inserted INTEGER NOT NULL,
    updated INTEGER NOT NULL,
    unchanged INTEGER NOT NULL,
    last_trade_date TEXT,
    source TEXT NOT NULL,
    caliber TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (run_id, code)
);
"""

create_index_sql = """
CREATE INDEX IF NOT EXISTS idx_collection_snapshots_run
    ON collection_snapshots(run_id);
"""

conn = get_connection()
conn.execute(create_table_sql)
conn.execute(create_index_sql)
conn.commit()
conn.close()
print("collection_snapshots table ready")
