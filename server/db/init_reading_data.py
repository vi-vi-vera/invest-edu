import json
from app.core.db import get_connection

COURSE_ID = "reading_data"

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
        "stage": "看数据",
        "body": "看到一个数值，先别急着看大小：点开它，确认数据源、采集时间、复权口径三个留痕字段。口径全站统一并明示，同一个指标换口径就可能是两种数值。",
        "question": {"text": "数据页看到一个数值，第一步该做什么？", "options": ["展开来源、采集时间、口径", "只看数值大小"], "correct": 0},
        "feedback": {"right": "正确：三留痕字段是数字可回溯的依据，先确认口径再比较。", "wrong": "再想想：不知道来源、时间和口径，数值大小没有可比性。"},
        "source": "产品文档 9 数字可回溯；技术文档 6.1、7.3 口径固定",
    },
    {
        "stage": "看数据",
        "body": "缺失和采集失败是正常状态，不是异常弹窗。没有记录时显示「暂无数据」并说明原因，不补估算值；采集失败显示来源与重试状态；状态都配文字，不只靠颜色。",
        "question": {"text": "某天没有采集记录，页面应该怎么显示？", "options": ["暂无数据 + 原因，不补值", "用相邻两天的平均值填上"], "correct": 0},
        "feedback": {"right": "正确：不补估算值是规则，缺失原因要写明。", "wrong": "再想想：填平均值就是估算值，会让人以为那天真的有数据。"},
        "source": "产品文档 9 缺失不补值；UI 文档 7 状态规范",
    },
    {
        "stage": "看数据",
        "body": "指标要连着口径看：先看统计范围、剔除规则和所用财务数据的时点，再看数值本身。指标有适用条件和局限，别孤立下结论；看不懂就点「展开口径」，或唤起助教问这个指标什么意思、什么行业不适用。",
        "question": {"text": "同一个指标换了统计范围，两个数值能直接比较吗？", "options": ["先核对口径与适用条件再判断", "能，指标名相同就可比"], "correct": 0},
        "feedback": {"right": "正确：范围与剔除规则变了，读数就不是同一个口径。", "wrong": "再想想：同名不等于同口径，先核对统计范围再比。"},
        "source": "产品文档 6.3、8.4、F6、F10",
    },
    {
        "stage": "做研究",
        "body": "核对一个数字的顺序：从数值展开出处 → 回到内容源 → 看采集时间与口径。看历史统计结果时，还要分清计算时点、成本与滑点有没有计入；示例数据只是教学演示，不等于真实业绩。",
        "question": {"text": "核对一份历史统计结果，先看什么？", "options": ["计算口径、数据时点与成本是否计入", "结果曲线好不好看"], "correct": 0},
        "feedback": {"right": "正确：先把口径、时点与成本讲清楚，结果才可核对。", "wrong": "再想想：只看形状，无法判断这个结果是怎么算出来的。"},
        "source": "技术文档 8.1 检索范围；产品文档 9 数字可回溯",
    },
    {
        "stage": "做研究",
        "body": "常见数据坑清单：别用未来数据、停牌日单独处理、缺失别自行填充、费用别重复计算、首日别漏、换数据源后重新标注来源。口径会变，固定取值前要复核一次。",
        "question": {"text": "换了数据源，原来的来源标注还能沿用吗？", "options": ["不能，要重新标注数据源", "能，数值一样就不用改"], "correct": 0},
        "feedback": {"right": "正确：切换后必须重新标注来源，不得沿用原来源。", "wrong": "再想想：数值相同也不代表来源相同，留痕字段要如实更新。"},
        "source": "技术文档 6.1、7.2 步骤 6；产品文档 9 口径固定",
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
print("reading_data course ready")
