import json

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from ..core.security import current_account
from ..core.db import get_connection
from ..core.utils import now_text

router = APIRouter()

DEFAULT_COURSE_ID = "account_opening"


class AnswerRequest(BaseModel):
    choice: int
    course_id: str | None = None


def resolve_course(conn, course_id: str | None) -> str:
    selected = course_id or DEFAULT_COURSE_ID
    if not conn.execute(
        "SELECT 1 FROM course_steps WHERE course_id = ? LIMIT 1", (selected,)
    ).fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="课程不存在")
    return selected


def ensure_progress(conn, account_id: int, course_id: str):
    conn.execute(
        """
        INSERT INTO learning_progress (account_id, course_id, current_step_id, completed, updated_at)
        VALUES (?, ?, 1, 0, ?)
        ON CONFLICT (account_id, course_id) DO NOTHING
        """,
        (account_id, course_id, now_text()),
    )
    conn.commit()
    return conn.execute(
        "SELECT current_step_id, completed FROM learning_progress WHERE account_id = ? AND course_id = ?",
        (account_id, course_id),
    ).fetchone()

@router.get("/course/list")
def list_courses(request: Request):
    current_account(request)
    conn = get_connection()
    rows = conn.execute(
        """SELECT course_id, COUNT(*) AS total FROM course_steps
           GROUP BY course_id ORDER BY course_id"""
    ).fetchall()
    conn.close()
    return [{"course_id": row["course_id"], "total": row["total"]} for row in rows]


@router.get("/course/step")
def get_step(request: Request, course_id: str | None = None):
    account = current_account(request)
    conn = get_connection()
    selected = resolve_course(conn, course_id)
    progress = ensure_progress(conn, account["account_id"], selected)
    step = conn.execute(
        "SELECT step_id, body, question_json, source FROM course_steps WHERE course_id = ? AND step_id = ?",
        (selected, progress["current_step_id"]),
    ).fetchone()
    total = conn.execute(
        "SELECT COUNT(*) FROM course_steps WHERE course_id = ?", (selected,)
    ).fetchone()[0]
    conn.close()

    if not step:
        raise HTTPException(status_code=404, detail="课程步骤不存在")

    question = json.loads(step["question_json"])
    return {
        "course_id": selected,
        "step_id": step["step_id"],
        "total": total,
        "body": step["body"],
        "question": {"text": question["text"], "options": question["options"]},
        "source": step["source"],
        "completed": progress["completed"],
    }


@router.post("/course/answer")
def answer(body: AnswerRequest, request: Request):
    account = current_account(request)
    conn = get_connection()
    selected = resolve_course(conn, body.course_id)
    progress = ensure_progress(conn, account["account_id"], selected)
    step = conn.execute(
        "SELECT step_id, question_json, feedback_json FROM course_steps WHERE course_id = ? AND step_id = ?",
        (selected, progress["current_step_id"]),
    ).fetchone()

    if not step:
        conn.close()
        raise HTTPException(status_code=404, detail="课程步骤不存在")

    question = json.loads(step["question_json"])
    feedback = json.loads(step["feedback_json"])
    correct = body.choice == question["correct"]

    if correct:
        total = conn.execute(
            "SELECT COUNT(*) FROM course_steps WHERE course_id = ?", (selected,)
        ).fetchone()[0]
        next_step = step["step_id"] + 1
        if next_step > total:
            conn.execute(
                "UPDATE learning_progress SET completed = 1, updated_at = ? WHERE account_id = ? AND course_id = ?",
                (now_text(), account["account_id"], selected),
            )
        else:
            conn.execute(
                "UPDATE learning_progress SET current_step_id = ?, updated_at = ? WHERE account_id = ? AND course_id = ?",
                (next_step, now_text(), account["account_id"], selected),
            )
        conn.commit()

    conn.close()
    return {"correct": correct, "feedback": feedback["right" if correct else "wrong"]}
