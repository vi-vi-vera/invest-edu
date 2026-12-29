import pandas as pd

from ..core.utils import now_text


class SourceError(Exception):
    def __init__(self, kind: str, message: str):
        super().__init__(f"{kind}: {message}")
        self.kind = kind


def classify_source_error(exc: Exception) -> str:
    text = str(exc)
    if (
        "RateLimit" in type(exc).__name__
        or "限流" in text
        or isinstance(exc, (TimeoutError, ConnectionError))
    ):
        return "接口异常/限流"
    return "接口异常"


def placeholder_fetch(node: dict) -> list[dict]:
    collected_at = now_text()
    source = node.get("source", "示意数据源")
    caliber = node.get("caliber", "前复权（示意）")
    return [
        {
            "code": item["code"],
            "trade_date": item["trade_date"],
            "open": item.get("open"),
            "high": item.get("high"),
            "low": item.get("low"),
            "close": item.get("close"),
            "volume": item.get("volume"),
            "amount": item.get("amount"),
            "source": source,
            "collected_at": collected_at,
            "caliber": caliber,
        }
        for item in node.get("records", [])
    ]


EM_COLUMNS = {
    "open": "开盘",
    "close": "收盘",
    "high": "最高",
    "low": "最低",
    "volume": "成交量",
    "amount": "成交额",
}

SINA_COLUMNS = {
    "open": "open",
    "close": "close",
    "high": "high",
    "low": "low",
    "amount": "amount",
}


def normalize_hist_em(df, source: str, caliber: str) -> list[dict]:
    collected_at = now_text()
    records = []
    for _, row in df.iterrows():
        record = {
            "code": str(row["股票代码"]).strip(),
            "trade_date": str(row["日期"]).replace("-", "").strip(),
        }
        for field, column in EM_COLUMNS.items():
            value = row[column]
            record[field] = (
                None if pd.isna(value)
                else int(value) if field == "volume"
                else float(value)
            )
        record["source"] = source
        record["collected_at"] = collected_at
        record["caliber"] = caliber
        records.append(record)
    return records


def with_market_prefix(symbol: str) -> str:
    """把 000001 补成 sz000001、600519 补成 sh600519，已有前缀则原样返回。"""
    symbol = str(symbol).strip()
    if symbol[:2] in ("sh", "sz", "bj"):
        return symbol
    if symbol.startswith(("6", "9")):
        return "sh" + symbol
    if symbol.startswith(("8", "4")):
        return "bj" + symbol
    return "sz" + symbol


def normalize_hist_tx(df, symbol: str, source: str, caliber: str) -> list[dict]:
    collected_at = now_text()
    code = str(symbol).strip()[2:]
    records = []
    for _, row in df.iterrows():
        record = {
            "code": code,
            "trade_date": str(row["date"]).replace("-", "").strip(),
        }
        for field in ("open", "close", "high", "low", "amount"):
            value = row[field]
            record[field] = None if pd.isna(value) else float(value)
        volume = row["volume"]
        record["volume"] = None if pd.isna(volume) else float(volume) / 100  # 股 → 手，与东财/新浪口径一致
        record["source"] = source
        record["collected_at"] = collected_at
        record["caliber"] = caliber
        records.append(record)
    return records


def normalize_hist_sina(df, symbol: str, source: str, caliber: str) -> list[dict]:
    collected_at = now_text()
    code = str(symbol).strip()[2:]  # 去掉 sh / sz / bj 前缀
    records = []
    for _, row in df.iterrows():
        record = {
            "code": code,
            "trade_date": str(row["date"]).replace("-", "").strip(),
        }
        for field, column in SINA_COLUMNS.items():
            value = row[column]
            record[field] = None if pd.isna(value) else float(value)
        volume = row["volume"]
        record["volume"] = None if pd.isna(volume) else float(volume) / 100  # 股 → 手
        record["source"] = source
        record["collected_at"] = collected_at
        record["caliber"] = caliber
        records.append(record)
    return records


def akshare_fetch(node: dict) -> list[dict]:
    import akshare as ak

    source = node.get("source", "akshare:stock_zh_a_hist_em:eastmoney")
    try:
        df = ak.stock_zh_a_hist_em(
            symbol=node["symbol"],
            period=node.get("period", "daily"),
            start_date=node["start_date"],
            end_date=node["end_date"],
            adjust=node.get("adjust", "qfq"),
        )
    except Exception as exc:
        raise SourceError(
            classify_source_error(exc),
            f"来源={source}；代码={node.get('symbol')}；{type(exc).__name__}: {exc}；接口报错建议先升级 akshare 再重试",
        ) from exc
    if df is None or df.empty:
        return []
    caliber = node.get("caliber", "前复权(qfq)")
    return normalize_hist_em(df, source, caliber)


def akshare_tx_fetch(node: dict) -> list[dict]:
    import akshare as ak

    source = node.get("source", "akshare:stock_zh_a_hist_tx:tencent")
    symbol = with_market_prefix(node["symbol"])
    try:
        df = ak.stock_zh_a_hist_tx(
            symbol=symbol,
            start_date=node["start_date"],
            end_date=node["end_date"],
            adjust=node.get("adjust", "qfq"),
        )
    except Exception as exc:
        raise SourceError(
            classify_source_error(exc),
            f"来源={source}；代码={node.get('symbol')}；{type(exc).__name__}: {exc}；接口报错建议先升级 akshare 再重试",
        ) from exc
    if df is None or df.empty:
        return []
    caliber = node.get("caliber", "前复权(qfq), 成交量按手")
    return normalize_hist_tx(df, symbol, source, caliber)


def akshare_sina_fetch(node: dict) -> list[dict]:
    import akshare as ak

    source = node.get("source", "akshare:stock_zh_a_hist_sina:sina")
    symbol = with_market_prefix(node["symbol"])
    try:
        df = ak.stock_zh_a_hist_sina(
            symbol=symbol,
            period=node.get("period", "daily"),
            start_date=node["start_date"],
            end_date=node["end_date"],
            adjust=node.get("adjust", "qfq"),
        )
    except Exception as exc:
        raise SourceError(
            classify_source_error(exc),
            f"来源={source}；代码={node.get('symbol')}；{type(exc).__name__}: {exc}；接口报错建议先升级 akshare 再重试",
        ) from exc
    if df is None or df.empty:
        return []
    caliber = node.get("caliber", "前复权(qfq), 成交量按手")
    return normalize_hist_sina(df, symbol, source, caliber)


PROVIDERS = {
    "placeholder": placeholder_fetch,
    "akshare_tx": akshare_tx_fetch,
    "akshare_sina": akshare_sina_fetch,
    "akshare": akshare_fetch,
}
