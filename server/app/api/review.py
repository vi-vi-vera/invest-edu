from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from ..core.security import current_account
from ..core.db import get_connection
from ..core.utils import now_text

router = APIRouter()

WATCHLIST_LEVEL = 2


class OutputCreate(BaseModel):
    level: int
    output_type: str
    content: str
    related_target: str | None = None


@router.post("/review/outputs")
def create_output(body: OutputCreate, request: Request):
    account = current_account(request)
    if body.level < 1 or body.level > 5:
        raise HTTPException(status_code=400, detail="层级需在 1 到 5 之间")
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="内容不能为空")
    if body.related_target and body.level != WATCHLIST_LEVEL:
        raise HTTPException(status_code=400, detail="关联标的仅用于自选池记录")

    conn = get_connection()
    conn.execute(
        """INSERT INTO review_outputs
           (account_id, level, output_type, content, related_target, created_at, reviewed)
           VALUES (?, ?, ?, ?, ?, ?, 0)""",
        (
            account["account_id"],
            body.level,
            body.output_type,
            body.content.strip(),
            body.related_target,
            now_text(),
        ),
    )
    conn.commit()
    conn.close()
    return {"status": "ok"}


@router.get("/review/outputs")
def list_outputs(request: Request):
    account = current_account(request)
    conn = get_connection()
    rows = conn.execute(
        """SELECT id, level, output_type, content, related_target, created_at, reviewed
           FROM review_outputs WHERE account_id = ? ORDER BY level, created_at DESC""",
        (account["account_id"],),
    ).fetchall()
    conn.close()
    return [
        {
            "id": row["id"],
            "level": row["level"],
            "output_type": row["output_type"],
            "content": row["content"],
            "related_target": row["related_target"],
            "created_at": row["created_at"],
            "reviewed": row["reviewed"],
        }
        for row in rows
    ]


@router.post("/review/outputs/{output_id}/reviewed")
def mark_reviewed(output_id: int, request: Request):
    account = current_account(request)
    conn = get_connection()
    cursor = conn.execute(
        "UPDATE review_outputs SET reviewed = 1 WHERE id = ? AND account_id = ?",
        (output_id, account["account_id"]),
    )
    updated = cursor.rowcount
    conn.commit()
    conn.close()
    if updated == 0:
        raise HTTPException(status_code=404, detail="输出物不存在")
    return {"status": "ok"}
