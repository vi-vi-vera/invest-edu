import json
import time

from ..core.config import source_interval_seconds
from ..core.db import get_connection
from ..core.utils import now_text
from .providers import PROVIDERS
from .source_chain import fetch_records
from .summary import run_summary_node

RETRY_BY_KIND = {"接口异常/限流": 0, "接口异常": 2}
BACKOFF_SECONDS = 1


def placeholder(node: dict, _run_id: int) -> None:
    return None


COMPARE_FIELDS = ("open", "high", "low", "close", "volume", "amount", "source")


def run_source_node(node: dict, run_id: int) -> dict:
    if node.get("provider") not in PROVIDERS:
        raise ValueError("未知数据源")
    symbols = node.get("symbols")
    if symbols is not None:
        if not isinstance(symbols, list) or not all(isinstance(s, str) and s.strip() for s in symbols):
            raise ValueError("symbols 必须是股票代码字符串列表")
    else:
        symbols = [node.get("symbol")] if node.get("symbol") is not None else [None]
    records = []
    provider_used = None
    for index, symbol in enumerate(symbols or [None]):
        if index and source_interval_seconds() > 0:
            time.sleep(source_interval_seconds())
        item = dict(node)
        if symbol is not None:
            item["symbol"] = symbol
        batch, provider_used = fetch_records(item)
        records.extend(batch)
    conn = get_connection()
    counters: dict[tuple[str, str], dict] = {}
    for r in records:
        existing = conn.execute(
            """SELECT open, high, low, close, volume, amount, source
               FROM daily_quotes WHERE code = ? AND trade_date = ? AND caliber = ?""",
            (r["code"], r["trade_date"], r["caliber"]),
        ).fetchone()
        changed = existing is None or any(existing[field] != r[field] for field in COMPARE_FIELDS)
        conn.execute(
            """INSERT INTO daily_quotes
               (code, trade_date, open, high, low, close, volume, amount,
                source, collected_at, caliber)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (code, trade_date, caliber) DO UPDATE SET
                   open = excluded.open,
                   high = excluded.high,
                   low = excluded.low,
                   close = excluded.close,
                   volume = excluded.volume,
                   amount = excluded.amount,
                   source = excluded.source,
                   collected_at = excluded.collected_at""",
            (
                r["code"], r["trade_date"], r["open"], r["high"], r["low"],
                r["close"], r["volume"], r["amount"], r["source"],
                r["collected_at"], r["caliber"],
            ),
        )
        key = (r["code"], r["caliber"])
        bucket = counters.setdefault(key, {
            "rows_total": 0, "inserted": 0, "updated": 0, "unchanged": 0,
            "last_trade_date": None, "source": r["source"],
        })
        bucket["rows_total"] += 1
        if existing is None:
            bucket["inserted"] += 1
        elif changed:
            bucket["updated"] += 1
        else:
            bucket["unchanged"] += 1
        if bucket["last_trade_date"] is None or r["trade_date"] > bucket["last_trade_date"]:
            bucket["last_trade_date"] = r["trade_date"]
        bucket["source"] = r["source"]

    created_at = now_text()
    for (code, caliber), bucket in counters.items():
        conn.execute(
            """INSERT INTO collection_snapshots
               (run_id, code, rows_total, inserted, updated, unchanged,
                last_trade_date, source, caliber, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (run_id, code) DO UPDATE SET
                   rows_total = collection_snapshots.rows_total + excluded.rows_total,
                   inserted = collection_snapshots.inserted + excluded.inserted,
                   updated = collection_snapshots.updated + excluded.updated,
                   unchanged = collection_snapshots.unchanged + excluded.unchanged,
                   last_trade_date = MAX(collection_snapshots.last_trade_date, excluded.last_trade_date),
                   source = excluded.source,
                   caliber = excluded.caliber,
                   created_at = excluded.created_at""",
            (
                run_id, code, bucket["rows_total"], bucket["inserted"],
                bucket["updated"], bucket["unchanged"], bucket["last_trade_date"],
                bucket["source"], caliber, created_at,
            ),
        )
    conn.commit()
    conn.close()
    return {"provider_used": provider_used}


NODE_RUNNERS = {
    "placeholder": placeholder,
    "source": run_source_node,
    "summary": run_summary_node,
}


def run_workflow(workflow_id: int, trigger_type: str = "manual") -> int:
    conn = get_connection()
    row = conn.execute(
        "SELECT id, enabled, definition_json FROM workflow_definitions WHERE id = ?",
        (workflow_id,),
    ).fetchone()
    if row is None:
        conn.close()
        raise ValueError("流程不存在")
    if not row["enabled"]:
        conn.close()
        raise ValueError("流程已停用")

    nodes = json.loads(row["definition_json"]).get("nodes", [])
    cursor = conn.execute(
        """INSERT INTO workflow_runs (workflow_id, status, trigger_type, started_at)
           VALUES (?, ?, ?, ?)""",
        (workflow_id, "running", trigger_type, now_text()),
    )
    run_id = cursor.lastrowid
    conn.commit()

    final_status = "success"
    failure_reason = None

    for index, node in enumerate(nodes, start=1):
        conn.execute(
            """INSERT INTO workflow_run_steps
               (run_id, step_index, node_type, node_name, status, provider, started_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                run_id,
                index,
                node.get("node_type", "unknown"),
                node.get("node_name", "未命名节点"),
                "running",
                node.get("provider"),
                now_text(),
            ),
        )
        conn.commit()

        attempts = 0
        while True:
            try:
                runner = NODE_RUNNERS.get(node.get("node_type"))
                if runner is None:
                    raise ValueError("未知节点类型")
                result = runner(node, run_id)
            except Exception as exc:
                kind = getattr(exc, "kind", "")
                retries = RETRY_BY_KIND.get(kind, 0)
                if attempts < retries:
                    attempts += 1
                    time.sleep(BACKOFF_SECONDS)
                    continue
                reason = f"{exc}；重试 {attempts} 次"
                conn.execute(
                    """UPDATE workflow_run_steps
                       SET status = ?, failure_reason = ?, finished_at = ?
                       WHERE run_id = ? AND step_index = ?""",
                    ("failed", reason, now_text(), run_id, index),
                )
                conn.commit()
                final_status = "failed"
                failure_reason = reason
                break
            else:
                if isinstance(result, dict) and result.get("provider_used"):
                    conn.execute(
                        "UPDATE workflow_run_steps SET provider = ? WHERE run_id = ? AND step_index = ?",
                        (result["provider_used"], run_id, index),
                    )
                conn.execute(
                    "UPDATE workflow_run_steps SET status = ?, finished_at = ? WHERE run_id = ? AND step_index = ?",
                    ("success", now_text(), run_id, index),
                )
                conn.commit()
                break

    conn.execute(
        "UPDATE workflow_runs SET status = ?, finished_at = ?, failure_reason = ? WHERE id = ?",
        (final_status, now_text(), failure_reason, run_id),
    )
    conn.commit()
    conn.close()
    return run_id
