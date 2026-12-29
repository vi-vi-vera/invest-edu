import json
from app.core.db import get_connection

COURSE_ID = "financial_statements"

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
        "stage": "报表勾稽",
        "body": "三张报表不是三份互不相关的清单：资产负债表的净资产、利润表的净利润、现金流量表的经营性现金流入要放在一起看。单看某一期容易看偏，把多期报表连起来才能看出趋势和盈利质量。",
        "question": {"text": "想看一家公司多年财富与盈利的变化，应该怎么看？", "options": ["把多期三表连起来看", "只看最近一期利润表"], "correct": 0},
        "feedback": {"right": "正确：多期报表合看，才能看出趋势与质量。", "wrong": "再想想：单期快照看不出变化，也容易忽略现金与家底。"},
        "source": "产品文档 F6；技术文档 6.2 财务摘要",
    },
    {
        "stage": "指标口径",
        "body": "五类指标各有各的算式：流动比率与速动比率看流动资产对流动负债的覆盖，资产负债率看负债相对资产，周转率看收入或成本相对资产，毛利率与净利率看利润相对收入，净资产收益率看净利润相对净资产。分子分母不同，就是不同口径，不能混着比。",
        "question": {"text": "毛利率和净资产收益率能直接互相替代吗？", "options": ["不能，分子分母与回答的问题都不同", "能，都叫盈利率"], "correct": 0},
        "feedback": {"right": "正确：一个看利润相对收入，一个看净利润相对净资产。", "wrong": "再想想：名字相近不代表口径相同，先看分子分母。"},
        "source": "产品文档 F6；技术文档 6.2 估值指标",
    },
    {
        "stage": "报告期",
        "body": "读财务数字先确认报告期与所用年报数据：同一指标换年报时点，读数就会变。盈利增长还要看是不是来自偶发性事项，年报附注里能查到这类信息；多年趋势比单期快照更能说明问题。",
        "question": {"text": "一家公司某期利润突然增长，先要确认什么？", "options": ["报告期、数据来源与增长是否来自偶发性事项", "只看增长的百分比大小"], "correct": 0},
        "feedback": {"right": "正确：时点、来源与盈利质量都要先核对。", "wrong": "再想想：只看增幅，分不清持续增长与偶发性事项。"},
        "source": "产品文档 F6、:394 允许示例；技术文档 6.2 财务摘要",
    },
    {
        "stage": "口径与联动",
        "body": "统计口径要固定：统计范围、剔除规则、复权取值、数据更新时点都会影响读数，这正是「同一指标出现两种数值」的原因。像「某指数 PE 在近 10 年什么分位、这数字怎么算的」属于信息汇总与口径解释；数据页点开口径，还能一键唤起助教继续问。",
        "question": {"text": "同一个指标换统计范围和剔除规则，还能叫同一个口径吗？", "options": ["不能，要先核对口径再比较", "能，指标名没变就行"], "correct": 0},
        "feedback": {"right": "正确：范围与剔除规则变了，读数就不是同一口径。", "wrong": "再想想：同名不等于同口径，先把统计条件讲清楚。"},
        "source": "产品文档 :377 口径固定、:394、F7、F10；技术文档 7.3",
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
print("financial_statements course ready")
