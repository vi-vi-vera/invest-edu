from app.core.db import get_connection

create_table_sql = """
CREATE TABLE IF NOT EXISTS content_summaries (
    summary_id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL REFERENCES workflow_runs(id),
    source_ref TEXT,
    summary_text TEXT NOT NULL,
    model TEXT NOT NULL,
    model_version TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    created_at TEXT NOT NULL,
    ai_generated INTEGER NOT NULL DEFAULT 1 CHECK (ai_generated IN (0, 1)),
    source TEXT NOT NULL,
    collected_at TEXT NOT NULL,
    caliber TEXT NOT NULL,
    license_checked INTEGER NOT NULL DEFAULT 0 CHECK (license_checked IN (0, 1)),
    experiment_channel INTEGER NOT NULL DEFAULT 0 CHECK (experiment_channel IN (0, 1)),
    status TEXT NOT NULL,
    failure_reason TEXT,
    UNIQUE (run_id, prompt_version)
);
"""

create_index_sql = """
CREATE INDEX IF NOT EXISTS idx_content_summaries_run
    ON content_summaries(run_id, status);
"""

conn = get_connection()
conn.execute(create_table_sql)
conn.execute(create_index_sql)
conn.commit()
conn.close()
print("content_summaries table ready")
