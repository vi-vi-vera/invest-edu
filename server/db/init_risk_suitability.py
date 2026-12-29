import json
from app.core.db import get_connection

COURSE_ID = "risk_suitability"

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
        "stage": "适当性",
        "body": "开户流程里会遇到风险测评问卷，先弄清它是什么：等级和门槛是市场规则，用来确认参与者对规则与风险的理解程度，不是给个人的操作建议。问卷教学属于正式课程，结果只用于学习展示，不导向产品、也不生成具体比例。",
        "question": {"text": "风险测评问卷的结果在课程里用来做什么？", "options": ["只用于学习展示", "直接给出操作比例"], "correct": 0},
        "feedback": {"right": "正确：结果只写学习进度与展示，不生成比例或结论。", "wrong": "再想想：问卷教学不导向产品，也不输出具体比例。"},
        "source": "产品文档 :100-108、F8、V7；技术文档 :358 V7",
    },
    {
        "stage": "适当性",
        "body": "适当性讲三件事：了解投资者（基本信息、经验、风险承受能力）、了解产品或服务（潜在风险与分级）、再把两者匹配。核心是「合适的给合适的人」，是规则层面的概念，不是替谁做决定。",
        "question": {"text": "适当性里的「匹配」指的是什么？", "options": ["把投资者情况与产品风险等级对应起来", "按名称随意配对"], "correct": 0},
        "feedback": {"right": "正确：匹配建立在了解投资者与了解产品两方面之上。", "wrong": "再想想：匹配要看风险承受能力与产品风险等级，不是看名字。"},
        "source": "产品文档 F8、8.3；技术文档 8.1 拒答触发",
    },
    {
        "stage": "适当性",
        "body": "等级有两类：一类是投资者的风险承受能力分级，一类是产品或服务的风险分级；都由具体规则与经营机构的标准决定。为什么某些板块要求资产、交易经验或风险等级？因为权限本身有门槛，开完户不等于所有板块都能直接参与。",
        "question": {"text": "开完户就能直接参与所有板块吗？", "options": ["不能，权限有资产、交易经验与风险等级要求", "能，账户开通即全部开放"], "correct": 0},
        "feedback": {"right": "正确：权限有资产、交易经验与风险等级要求。", "wrong": "再想想：开户只是起点，不同板块还有各自的门槛。"},
        "source": "产品文档 8.3 线框、:393 允许示例",
    },
    {
        "stage": "方法论",
        "body": "把规则用在自己身上：如实提供信息、读懂风险揭示、按「认知 → 规则 → 模拟 → 小额实盘 → 纪律」的路径推进，实操练习与真实下单分开。课程只帮你理解规则与判断方法，不替你做决定。",
        "question": {"text": "学习路径里「实操练习」和真实下单是什么关系？", "options": ["分开进行，练习不等于下单", "练习即真实下单"], "correct": 0},
        "feedback": {"right": "正确：练习与真实下单分离，是这条路径的基本边界。", "wrong": "再想想：路径明确把实操练习与真实下单分开。"},
        "source": "产品文档 :79 先认知后实操、:140 主链路",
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
print("risk_suitability course ready")
