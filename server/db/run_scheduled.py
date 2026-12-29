from app.collection.calendar import skip_reason
from app.collection.engine import run_workflow
from app.core.db import get_connection


def main() -> None:
    reason = skip_reason()
    if reason:
        print(f"跳过定时触发：{reason}（不生成运行记录）")
        return

    conn = get_connection()
    rows = conn.execute(
        """SELECT id, name FROM workflow_definitions
           WHERE trigger_type = ? AND enabled = 1 ORDER BY id""",
        ("schedule",),
    ).fetchall()
    conn.close()

    if not rows:
        print("没有启用的定时流程")
        return

    for row in rows:
        try:
            run_id = run_workflow(row["id"], trigger_type="schedule")
            print(f"已运行：{row['name']}（流程 {row['id']}，运行 {run_id}）")
        except ValueError as exc:
            print(f"跳过：{row['name']}（{exc}）")


if __name__ == "__main__":
    main()
