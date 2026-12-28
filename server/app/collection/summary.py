from ..core.db import get_connection
from ..core.utils import now_text

MODEL = "placeholder"
MODEL_VERSION = "未接入模型服务"
PROMPT_VERSION = "summary-placeholder-v1"


def classify_summary_error(exc: Exception) -> str:
    text = str(exc)
    name = type(exc).__name__
    if "RateLimit" in name or "限流" in text:
        return "限流"
    if "Quota" in name or "Budget" in name or "额度" in text:
        return "额度耗尽"
    if "Auth" in name or "Unauthorized" in name or "认证" in text:
        return "认证错误"
    if isinstance(exc, (TimeoutError, ConnectionError)) or "无响应" in text:
        return "上游无响应"
    return "生成失败"


def build_summary_text(run_id: int) -> tuple[str, str, str, str]:
    conn = get_connection()
    run = conn.execute(
        "SELECT status, trigger_type, failure_reason FROM workflow_runs WHERE id = ?",
        (run_id,),
    ).fetchone()
    steps = conn.execute(
        "SELECT status FROM workflow_run_steps WHERE run_id = ? ORDER BY step_index",
        (run_id,),
    ).fetchall()
    quote = conn.execute(
        "SELECT source, collected_at, caliber FROM daily_quotes ORDER BY id DESC LIMIT 1"
    ).fetchone()
    conn.close()

    ok = sum(1 for step in steps if step["status"] == "success")
    failed = sum(1 for step in steps if step["status"] == "failed")
    source = quote["source"] if quote else "暂无数值"
    collected_at = quote["collected_at"] if quote else now_text()
    caliber = quote["caliber"] if quote else "未采集到数值"

    text = (
        f"本次采集运行 {run_id} 的状态为 {run['status']}，触发方式为 {run['trigger_type']}；"
        f"节点成功 {ok} 个、失败 {failed} 个。"
        f"数据来源：{source}；采集时间：{collected_at}；口径：{caliber}。"
        "本文为汇总与口径说明，不含具体标的结论，不构成投资建议。"
    )
    if run["failure_reason"]:
        text += f" 运行失败原因：{run['failure_reason']}。"
    return text, source, collected_at, caliber


def _write_summary(
    run_id: int,
    node: dict,
    status: str,
    text: str,
    source: str,
    collected_at: str,
    caliber: str,
    failure_reason: str | None,
) -> None:
    conn = get_connection()
    conn.execute(
        """INSERT INTO content_summaries
           (run_id, source_ref, summary_text, model, model_version, prompt_version,
            created_at, ai_generated, source, collected_at, caliber,
            license_checked, experiment_channel, status, failure_reason)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 0, 0, ?, ?)
           ON CONFLICT (run_id, prompt_version) DO UPDATE SET
               summary_text = excluded.summary_text,
               created_at = excluded.created_at,
               source = excluded.source,
               collected_at = excluded.collected_at,
               caliber = excluded.caliber,
               status = excluded.status,
               failure_reason = excluded.failure_reason""",
        (
            run_id, node.get("source_ref"), text,
            MODEL, MODEL_VERSION, PROMPT_VERSION, now_text(),
            source, collected_at, caliber, status, failure_reason,
        ),
    )
    conn.commit()
    conn.close()


def run_summary_node(node: dict, run_id: int) -> None:
    conn = get_connection()
    existing = conn.execute(
        "SELECT status FROM content_summaries WHERE run_id = ? AND prompt_version = ?",
        (run_id, PROMPT_VERSION),
    ).fetchone()
    conn.close()
    if existing and existing["status"] == "success":
        return

    try:
        text, source, collected_at, caliber = build_summary_text(run_id)
    except Exception as exc:
        reason = f"{classify_summary_error(exc)}: {exc}"
        _write_summary(
            run_id, node, "failed", "总结未生成",
            "暂无数值", now_text(), "未采集到数值", reason,
        )
        return

    _write_summary(run_id, node, "success", text, source, collected_at, caliber, None)
