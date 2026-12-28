import json
import time

from ..core.db import get_connection
from ..core.utils import now_text
from .providers import PROVIDERS
from .summary import run_summary_node

RETRY_BY_KIND = {"接口异常/限流": 0, "接口异常": 2}
BACKOFF_SECONDS = 1


def placeholder(node: dict, _run_id: int) -> None:
    return None


def run_source_node(node: dict, _run_id: int) -> None:
    fetch = PROVIDERS.get(node.get("provider"))
    if fetch is None:
        raise ValueError("未知数据源")
    records = fetch(node)
    conn = get_connection()
    for r in records:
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
    conn.commit()
    conn.close()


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
                runner(node, run_id)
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
