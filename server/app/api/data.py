from fastapi import APIRouter, Request

from ..core.db import get_connection
from ..core.security import current_account

router = APIRouter()


@router.get("/data/quotes")
def list_quotes(request: Request, code: str | None = None, limit: int = 60):
    current_account(request)
    limit = min(max(limit, 1), 200)
    conn = get_connection()
    codes = [
        row["code"]
        for row in conn.execute("SELECT DISTINCT code FROM daily_quotes ORDER BY code").fetchall()
    ]
    selected = code if code in codes else (codes[0] if codes else None)
    quotes = []
    if selected:
        rows = conn.execute(
            """SELECT id, code, trade_date, open, high, low, close, volume, amount,
                      source, collected_at, caliber
               FROM daily_quotes WHERE code = ? ORDER BY trade_date DESC LIMIT ?""",
            (selected, limit),
        ).fetchall()
        quotes = [dict(row) for row in reversed(rows)]
    run = conn.execute(
        """SELECT id, status, started_at, finished_at, failure_reason
           FROM workflow_runs ORDER BY id DESC LIMIT 1"""
    ).fetchone()
    conn.close()
    return {
        "codes": codes,
        "code": selected,
        "quotes": quotes,
        "updated_at": (run["finished_at"] or run["started_at"]) if run else None,
        "last_run": dict(run) if run else None,
    }
