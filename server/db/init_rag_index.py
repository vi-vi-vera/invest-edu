from app.core.db import get_connection

chunks_sql = """
CREATE TABLE IF NOT EXISTS content_chunks (
    chunk_id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_type TEXT NOT NULL,
    source_id INTEGER NOT NULL,
    source TEXT NOT NULL,
    license_checked INTEGER NOT NULL DEFAULT 0 CHECK (license_checked IN (0, 1)),
    created_at TEXT NOT NULL,
    UNIQUE (source_type, source_id)
);
"""

embeddings_sql = """
CREATE TABLE IF NOT EXISTS content_embeddings (
    chunk_id INTEGER NOT NULL REFERENCES content_chunks(chunk_id),
    embedding TEXT,
    embedding_model TEXT NOT NULL,
    embedding_version TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (chunk_id, embedding_model, embedding_version)
);
"""

create_index_sql = """
CREATE INDEX IF NOT EXISTS idx_content_chunks_source
    ON content_chunks(source_type, source_id);
"""

conn = get_connection()
conn.execute(chunks_sql)
conn.execute(embeddings_sql)
conn.execute(create_index_sql)
conn.commit()
conn.close()
print("rag index tables ready")
