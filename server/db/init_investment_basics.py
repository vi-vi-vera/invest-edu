import json
from app.core.db import get_connection

COURSE_ID = "investment_basics"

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
        "stage": "财报基础",
        "body": "看一家公司，先分清三张报表在回答什么：资产负债表回答「家底有多少」，总资产扣掉负债才是净资产；利润表回答「这段时间赚了多少」，从收入一路到净利润；现金流量表回答「钱从哪来、花到哪去」。三张表要合起来看，只挑一张容易看偏。",
        "question": {"text": "想知道一家公司扣掉负债后的家底，主要看哪张表？", "options": ["资产负债表", "现金流量表"], "correct": 0},
        "feedback": {"right": "正确：净资产来自总资产扣负债，属资产负债表的口径。", "wrong": "再想想：现金流量表记录钱的来去，不直接给净资产。"},
        "source": "产品文档 F6；技术文档 6.2 财务摘要",
    },
    {
        "stage": "财报基础",
        "body": "财务分析常分五类，每类回答不同问题：短期偿债看流动比率、速动比率；资本结构看资产负债率；经营效率看各类周转率；盈利能力看毛利率、净利率、净资产收益率；与股票价值相关的看市盈率、市净率、股息率。先想清楚要问什么，再挑指标。",
        "question": {"text": "想了解一家公司运用资产的效率，该看哪一类指标？", "options": ["周转率等经营效率指标", "流动比率等偿债指标"], "correct": 0},
        "feedback": {"right": "正确：周转率反映资产运用与经营效率。", "wrong": "再想想：流动比率看的是短期偿债，不是资产运用效率。"},
        "source": "产品文档 F6；技术文档 6.2 估值指标",
    },
    {
        "stage": "估值口径",
        "body": "市盈率看价格相对盈利的倍数，市净率看价格相对净资产，股息率看分红相对价格；三者都在回答「贵不贵」，但口径不同。同一个指标换统计范围、剔除规则或所用年报时点，读数就会变；历史分位说的是当前读数在过去一段区间里的相对位置，不是高低结论。",
        "question": {"text": "同一个市盈率指标换了统计范围和年报时点，读数能直接比吗？", "options": ["先核对口径再比较", "能，名字相同就可比"], "correct": 0},
        "feedback": {"right": "正确：范围与时点变了，就是不同口径的读数。", "wrong": "再想想：同名不等于同口径，先核对统计范围与数据时点。"},
        "source": "产品文档 :394 允许示例；技术文档 6.2 基金净值与指数估值",
    },
    {
        "stage": "估值口径",
        "body": "估值指标不是所有行业都适用：同一个问题，不同行业看的指标可能不同，强周期行业就常讨论市净率而不是只看市盈率。毛利率、净利率、净资产收益率都不能孤立看，要结合行业、经营环境和多年趋势；盈利增长还要分辨是不是来自偶发性事项。",
        "question": {"text": "一个估值指标在所有行业都能直接用吗？", "options": ["不能，要看适用条件与局限", "能，指标公式是通用的"], "correct": 0},
        "feedback": {"right": "正确：公式通用不代表适用条件相同，行业差异要先看。", "wrong": "再想想：公式一样，也要看行业特征与指标的局限。"},
        "source": "产品文档 :299、:393、F6；UI 文档 8.4",
    },
    {
        "stage": "方法论",
        "body": "风险与收益总是同时存在；等级和门槛是市场规则，不是对个人的建议。分散、纪律、先认知后实操，是方法论层面的概念，用来约束自己的判断过程，而不是给出某个具体比例或结论。这门课只讲怎么判断，不替你做决定。",
        "question": {"text": "课程里讲「分散与纪律」，目的是什么？", "options": ["约束自己的判断过程", "给出一套固定的比例"], "correct": 0},
        "feedback": {"right": "正确：它约束的是判断过程，不给固定比例或结论。", "wrong": "再想想：课程不输出具体比例，讲的是方法论。"},
        "source": "产品文档 :78、F8、V7；技术文档 8.1 拒答触发",
    },
    {
        "stage": "方法论",
        "body": "把一个数字变成自己的判断，顺序是：先看它怎么算、什么口径、什么适用条件，再问助教或查课程，最后自己判断。做历史统计研究时还要讲清计算时点与成本是否计入、结果能否复现；别用未来数据、缺失别自行填充。助教只讲方法论与数据口径。",
        "question": {"text": "看到不懂的指标，学习的顺序应该是什么？", "options": ["先问口径与适用条件，再自己判断", "先记住数值大小"], "correct": 0},
        "feedback": {"right": "正确：先懂口径与适用条件，才谈得上自己判断。", "wrong": "再想想：只记数值，不知道它怎么算、什么时候不适用。"},
        "source": "产品文档 F7、F10、:394；技术文档 8.1 检索范围",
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
print("investment_basics course ready")
