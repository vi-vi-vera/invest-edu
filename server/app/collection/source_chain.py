import json
import time

from ..core.config import source_cache_ttl, source_cooldown_seconds
from .providers import PROVIDERS, SourceError

# 主源在前，东财（akshare）只排在最后兜底，不作为主源。
FALLBACKS = {
    "akshare_tx": ["akshare_sina", "akshare"],
    "akshare_sina": ["akshare_tx", "akshare"],
    "akshare": ["akshare_tx", "akshare_sina"],
}

CACHE_FIELDS = (
    "provider", "symbol", "period", "start_date", "end_date",
    "adjust", "source", "caliber", "records",
)

_cooldown_until: dict[str, float] = {}
_cache: dict[str, tuple[float, list[dict]]] = {}


def candidate_providers(primary: str) -> list[str]:
    chain = [primary] + [item for item in FALLBACKS.get(primary, []) if item != primary]
    return [item for item in chain if item in PROVIDERS and _cooldown_until.get(item, 0) <= time.monotonic()]


def _cache_key(node: dict, provider: str) -> str:
    payload = {field: node[field] for field in CACHE_FIELDS if field in node}
    payload["_provider"] = provider
    return json.dumps(payload, ensure_ascii=False, sort_keys=True, default=str)


def fetch_records(node: dict) -> tuple[list[dict], str]:
    """按主源→备源尝试，返回 (记录, 实际使用的 provider)。

    被限流的源进入冷却，冷却期内不再向上游发请求；同参数响应在 TTL 内复用。
    冷却与缓存都是进程内状态，重启即清空，不落库、不写文件。
    """
    primary = node.get("provider", "")
    candidates = candidate_providers(primary)
    if not candidates:
        raise SourceError("接口异常/限流", "所有候选数据源都在冷却中（近期被限流），本次不请求上游")

    errors: list[str] = []
    for provider in candidates:
        key = _cache_key(node, provider)
        hit = _cache.get(key)
        if hit and time.monotonic() - hit[0] < source_cache_ttl():
            return list(hit[1]), provider

        item = dict(node)
        item["provider"] = provider
        try:
            records = PROVIDERS[provider](item)
        except Exception as exc:
            if getattr(exc, "kind", "") == "接口异常/限流":
                _cooldown_until[provider] = time.monotonic() + source_cooldown_seconds()
            errors.append(f"{provider}: {exc}")
            continue
        _cache[key] = (time.monotonic(), records)
        return records, provider

    kind = "接口异常/限流" if any("限流" in text for text in errors) else "接口异常"
    raise SourceError(kind, "；".join(errors))
