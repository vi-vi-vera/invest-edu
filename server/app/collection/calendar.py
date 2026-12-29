import datetime

from ..core.config import holiday_dates


def skip_reason(day: datetime.date | None = None) -> str | None:
    """定时触发前的轻量交易日历判断；返回 None 表示可以跑。

    只判周末与配置里明确列出的休市日，不把交易所公布安排硬编码进代码。
    """
    day = day or datetime.date.today()
    if day.weekday() >= 5:
        return "周末休市"
    if day.strftime("%Y%m%d") in holiday_dates():
        return "交易所休市日"
    return None
