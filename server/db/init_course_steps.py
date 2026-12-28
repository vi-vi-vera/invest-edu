import json
from app.core.db import get_connection

create_sql = """
CREATE TABLE IF NOT EXISTS course_steps (
    course_id TEXT NOT NULL,
    stage TEXT NOT NULL,
    step_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    question_json TEXT NOT NULL,
    feedback_json TEXT NOT NULL,
    source TEXT NOT NULL,
    license_checked INTEGER NOT NULL DEFAULT 0 CHECK (license_checked IN (0, 1)),
    PRIMARY KEY (course_id, step_id)
);
"""

QUESTION = {
    "text": "看懂规则之后，先确认材料顺序，再进入下一步吗？",
    "options": ["是，先确认顺序", "直接跳到最后一步"],
    "correct": 0,
}

FEEDBACK = {
    "right": "正确：顺序本身就是规则的一部分，跳步容易漏掉前置条件。",
    "wrong": "再想想：跳步会漏掉前置条件，按顺序核对才是教程要练的习惯。",
}

STEPS = [
    "认识规则：开户流程按真实顺序分步讲解，先弄懂每一步在做什么。",
    "准备材料：按教程列出的材料逐项核对，不跳步、不替用户决定。",
    "按顺序操作：按真实顺序完成每一步，每步只做一件事。",
    "核对结果：最后核对结果与前置条件，确认没有漏掉的环节。",
]

conn = get_connection()
conn.execute(create_sql)

for step_id,body in enumerate(STEPS,start=1):
    conn.execute(
        """INSERT INTO course_steps
        (course_id, stage, step_id, body, question_json, feedback_json, source, license_checked)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0)
        ON CONFLICT (course_id, step_id) DO UPDATE SET
            stage = excluded.stage,
            body = excluded.body,
            question_json = excluded.question_json,
            feedback_json = excluded.feedback_json,
            source = excluded.source
        """,
        ("account_opening", "规则", step_id, body, json.dumps(QUESTION, ensure_ascii=False), json.dumps(FEEDBACK, ensure_ascii=False), "产品文档 6.2 单节课"),
    )

conn.commit()
conn.close()
print("Database initialized")