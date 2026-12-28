ANSWER_METHOD = "方法论讲解"
ANSWER_CALIBER = "数据口径解释"
ANSWER_REJECT = "拒答转方法论"

BLOCK_KEYWORDS = (
    "推荐", "买哪只", "选哪只", "买卖时机", "何时买入", "何时卖出",
    "什么时候买", "什么时候卖", "买入", "卖出",
    "预测", "涨到", "涨跌幅预测", "配置比例", "仓位", "具体标的",
)

CALIBER_KEYWORDS = (
    "口径", "复权", "数据源", "数据来源", "采集时间", "指标", "数值", "暂无数据",
)


def classify_question(question: str) -> str:
    text = question.strip()
    if any(word in text for word in BLOCK_KEYWORDS):
        return ANSWER_REJECT
    if any(word in text for word in CALIBER_KEYWORDS):
        return ANSWER_CALIBER
    return ANSWER_METHOD


def reject_template(question: str) -> str:
    return (
        "这个问题涉及具体标的选择、买卖时机、分析预测或个人配置比例，本平台不提供这类结论。"
        "可以改看方法论：先理解数据口径与风险，再按课程里的步骤自己判断。"
        "相关内容和口径可前往「课程」或「数据」页查看。"
    )
