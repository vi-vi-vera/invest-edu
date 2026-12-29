import json
from app.core.db import get_connection

COURSE_ID = "account_opening"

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

STEPS = [
    {
        "stage": "开户",
        "body": "准备材料：这一步在真实 App 里对应「上传身份证件、核对个人信息」。开户前先备好有效身份证件，按提示如实填写基本信息；材料不齐或信息不实，后面每一步都会被卡住。自然人办理证券账户要通过证券公司等开户代理机构。",
        "question": {"text": "准备材料这一步，真实 App 里主要对应什么？", "options": ["上传身份证件、核对个人信息", "直接提交交易委托"], "correct": 0},
        "feedback": {"right": "正确：先备齐材料、核对身份信息，才有后面的步骤。", "wrong": "再想想：提交委托是开户之后的事，材料核对才是第一步。"},
        "source": "产品文档 6.2 开户真实顺序；8.3 课程线框",
    },
    {
        "stage": "开户",
        "body": "身份验证：这一步在真实 App 里对应「身份核验与本人确认」。证券账户涉及切身利益，需要本人办理并确认开户意愿，账户实名是前置条件；不要把账户相关信息交给他人代劳，也不要替别人做决定。",
        "question": {"text": "身份核验为什么要求本人办理？", "options": ["要确认本人意愿与账户实名", "只是走个形式"], "correct": 0},
        "feedback": {"right": "正确：实名与本人意愿是开户审核的前提。", "wrong": "再想想：身份核验不是形式，它关系到账户与资金安全。"},
        "source": "产品文档 6.2、8.3；技术文档 9.1 登录边界",
    },
    {
        "stage": "开户",
        "body": "绑卡：这一步在真实 App 里对应「绑定资金账户与银行卡」。证券账户记录证券持有及变动，资金账户用于资金结算；两类账户都开立后，才能在证券公司提供的委托方式下交易，交易由交易所系统撮合完成。",
        "question": {"text": "证券账户和资金账户分别管什么？", "options": ["持有与变动 / 资金结算", "都用来记录持仓"], "correct": 0},
        "feedback": {"right": "正确：一类记持有与变动，一类管资金结算。", "wrong": "再想想：两类账户分工不同，绑卡连的是资金结算这一侧。"},
        "source": "产品文档 6.2；技术文档 6.2 实体清单",
    },
    {
        "stage": "开户",
        "body": "风险测评问卷：这一步在真实 App 里对应「填写风险测评问卷、阅读风险揭示」。等级与门槛是市场规则，不是给个人的建议；问卷教学的结果只用于学习展示，不导向产品，也不生成具体比例。",
        "question": {"text": "开完户就能直接交易所有板块吗？", "options": ["不能，权限有资产、交易经验与风险等级要求", "能，账户开通即全部开放"], "correct": 0},
        "feedback": {"right": "正确：权限有资产、交易经验与风险等级要求。", "wrong": "再想想：开户只是起点，不同板块还有各自的门槛。"},
        "source": "产品文档 8.3 线框、:100-108、V7",
    },
    {
        "stage": "开户",
        "body": "提交：这一步在真实 App 里对应「确认并提交开户申请、等待审核结果」。按准备材料 → 身份验证 → 绑卡 → 风险测评问卷 → 提交的顺序逐项核对前置条件，最后一步只做确认，不跳步、不替用户决定。",
        "question": {"text": "提交前发现前面有一步没做，应该怎么办？", "options": ["回到那一步补齐再提交", "直接提交，审核会兜底"], "correct": 0},
        "feedback": {"right": "正确：顺序本身就是规则的一部分，前置条件要逐项核对。", "wrong": "再想想：跳步会漏掉前置条件，审核不负责替你补步骤。"},
        "source": "产品文档 6.2 开户真实顺序；V2 教程顺序",
    },
]

conn = get_connection()
conn.execute(create_sql)

for step_id, step in enumerate(STEPS, start=1):
    conn.execute(
        """INSERT INTO course_steps
           (course_id, stage, step_id, body, question_json, feedback_json, source, license_checked)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0)
           ON CONFLICT (course_id, step_id) DO UPDATE SET
               stage = excluded.stage,
               body = excluded.body,
               question_json = excluded.question_json,
               feedback_json = excluded.feedback_json,
               source = excluded.source""",
        (
            COURSE_ID, step["stage"], step_id, step["body"],
            json.dumps(step["question"], ensure_ascii=False),
            json.dumps(step["feedback"], ensure_ascii=False),
            step["source"],
        ),
    )

conn.commit()
conn.close()
print("Database initialized")
