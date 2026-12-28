from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from ..core.answer import DISCLAIMER, build_answer
from ..core.db import get_connection
from ..core.guard import classify_question
from ..core.security import current_account
from ..core.utils import now_text

router = APIRouter()


class AskRequest(BaseModel):
    question: str


@router.post("/assistant/ask")
def ask(body: AskRequest, request: Request):
    account = current_account(request)
    question = body.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="问题不能为空")

    answer_type = classify_question(question)
    answer = build_answer(question, answer_type)
    citation = "；".join(answer["citations"])

    conn = get_connection()
    cursor = conn.execute(
        """INSERT INTO qa_traces
           (account_id, created_at, question, answer_type, content, citation,
            ai_generated, experiment_channel)
           VALUES (?, ?, ?, ?, ?, ?, 1, 0)""",
        (
            account["account_id"], now_text(), question,
            answer_type, answer["content"], citation,
        ),
    )
    trace_id = cursor.lastrowid
    conn.commit()
    conn.close()

    return {
        "trace_id": trace_id,
        "question": question,
        "answer_type": answer_type,
        "content": answer["content"],
        "citations": answer["citations"],
        "ai_generated": True,
        "disclaimer": DISCLAIMER,
        "retrieved": answer["retrieved"],
    }

@router.get("/assistant/traces")
def list_traces(request: Request):
    account = current_account(request)
    conn = get_connection()
    rows = conn.execute(
        """SELECT trace_id, created_at, question, answer_type, citation,
                  ai_generated, experiment_channel
           FROM qa_traces WHERE account_id = ?
           ORDER BY trace_id DESC LIMIT 50""",
        (account["account_id"],),
    ).fetchall()
    conn.close()
    return [
        {
            "trace_id": row["trace_id"],
            "created_at": row["created_at"],
            "question": row["question"],
            "answer_type": row["answer_type"],
            "citation": row["citation"],
            "ai_generated": bool(row["ai_generated"]),
            "experiment_channel": bool(row["experiment_channel"]),
        }
        for row in rows
    ]
