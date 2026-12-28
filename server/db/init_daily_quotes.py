from app.core.db import get_connection

create_table_sql = """
CREATE TABLE IF NOT EXISTS daily_quotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    trade_date TEXT NOT NULL,
    open REAL,
    high REAL,
    low REAL,
    close REAL,
    volume REAL,
    amount REAL,
    source TEXT NOT NULL,
    collected_at TEXT NOT NULL,
    caliber TEXT NOT NULL,
    UNIQUE (code, trade_date, caliber)
);
"""

create_index_sql = """
CREATE INDEX IF NOT EXISTS idx_daily_quotes_code_date
    ON daily_quotes(code, trade_date);
"""

conn = get_connection()
conn.execute(create_table_sql)
conn.execute(create_index_sql)
conn.commit()
conn.close()
print("daily_quotes table ready")
