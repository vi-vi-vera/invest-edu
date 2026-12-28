from .guard import ANSWER_REJECT, reject_template
from .retrieval import retrieve

DISCLAIMER = "本回答由 AI 生成，仅用于个人学习与教学演示，不构成投资建议；市场有风险，投资需谨慎。"


def build_answer(question: str, answer_type: str) -> dict:
    if answer_type == ANSWER_REJECT:
        return {
            "content": reject_template(question),
            "citations": [],
            "retrieved": False,
        }

    context = retrieve()
    citations = list(dict.fromkeys(context["citations"]))

    if not context["found"]:
        content = context["note"] + "。可先查看课程或数据页了解口径。"
    elif answer_type == "数据口径解释":
        quote = context["quotes"][0] if context["quotes"] else None
        caliber = (
            f"数据源：{quote['source']}；采集时间：{quote['collected_at']}；口径：{quote['caliber']}。"
            if quote else "暂无数值口径记录。"
        )
        content = (
            "这个问题属于数据口径解释。" + caliber
            + "每条数值都带数据源、采集时间、口径三个留痕字段；没有记录时显示「暂无数据」并说明原因，不补估算值。"
        )
    else:
        content = (
            "这个问题属于方法论讲解。建议按课程里的步骤先看概念与风险，再到数据页核对口径；"
            "本平台不提供买卖时机或具体标的结论。"
        )

    return {"content": content, "citations": citations, "retrieved": True}
