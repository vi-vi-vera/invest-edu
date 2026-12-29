import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.environ.get("INVEST_EDU_DB_PATH", str(DATA_DIR / "invest-edu.sqlite")))

API_PORT = 5181
SESSION_COOKIE_NAME = "invest_edu_session"


def source_cooldown_seconds() -> float:
    """数据源被限流后的冷却秒数，默认 300（对应上游提示的首次限流约 5 分钟）。"""
    return float(os.environ.get("INVEST_EDU_SOURCE_COOLDOWN", "300"))


def source_cache_ttl() -> float:
    """同参数抓取响应的缓存秒数，默认 300；命中时不请求上游。"""
    return float(os.environ.get("INVEST_EDU_SOURCE_CACHE_TTL", "300"))


def source_interval_seconds() -> float:
    """多标的串行抓取时每只票之间的间隔秒数，默认 1。"""
    return float(os.environ.get("INVEST_EDU_SOURCE_INTERVAL", "1"))


def holiday_dates() -> set[str]:
    """交易所公布的休市日（YYYYMMDD，逗号分隔），只从环境变量读取，不在代码里猜。"""
    return {
        item.strip()
        for item in os.environ.get("INVEST_EDU_HOLIDAYS", "").split(",")
        if item.strip()
    }
