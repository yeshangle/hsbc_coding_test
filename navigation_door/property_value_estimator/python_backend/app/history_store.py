"""历史记录存储。

使用 JSON 文件持久化，线程/协程安全通过 asyncio.Lock 保证。
数据量受 config.yaml 的 history_max_size 限制，超出后淘汰最旧记录。
"""

from __future__ import annotations

import asyncio
import json

from .config import get_settings
from .models import HistoryEntry

_lock = asyncio.Lock()


def _read_all() -> list[dict]:
    path = get_settings().history_file
    if not path.exists():
        return []
    try:
        with path.open("r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def _write_all(entries: list[dict]) -> None:
    path = get_settings().history_file
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as fh:
        json.dump(entries, fh, ensure_ascii=False, indent=2, default=str)
    tmp.replace(path)


async def add_entry(entry: HistoryEntry) -> HistoryEntry:
    async with _lock:
        entries = _read_all()
        entries.append(entry.model_dump(mode="json"))
        max_size = get_settings().history_max_size
        if len(entries) > max_size:
            entries = entries[-max_size:]
        _write_all(entries)
    return entry


async def list_entries(limit: int = 100, offset: int = 0) -> tuple[list[HistoryEntry], int]:
    """返回 (倒序记录, 总数)。"""
    async with _lock:
        entries = _read_all()
    items = [HistoryEntry(**raw) for raw in entries]
    items.reverse()  # 最新在前
    return items[offset : offset + limit], len(items)


async def clear_entries() -> int:
    async with _lock:
        count = len(_read_all())
        _write_all([])
    return count


async def get_entries_by_ids(ids: list[str]) -> list[HistoryEntry]:
    async with _lock:
        entries = _read_all()
    by_id = {raw.get("id"): raw for raw in entries}
    return [HistoryEntry(**by_id[i]) for i in ids if i in by_id]
