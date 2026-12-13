"""服务配置加载。

从项目根目录的 config.yaml 读取配置，支持通过环境变量覆盖关键项，
方便容器化部署时注入不同的模型服务地址。
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

import yaml

_CONFIG_PATH = Path(__file__).resolve().parent.parent / "config.yaml"


class Settings:
    """不可变配置对象。"""

    def __init__(self, raw: dict) -> None:
        self.model_server_url: str = raw["model_server_url"]
        self.model_timeout_seconds: float = float(raw.get("model_timeout_seconds", 10))
        self.history_file: Path = (
            Path(__file__).resolve().parent.parent / raw.get("history_file", "data/history.json")
        )
        self.history_max_size: int = int(raw.get("history_max_size", 200))


@lru_cache
def get_settings() -> Settings:
    with _CONFIG_PATH.open("r", encoding="utf-8") as fh:
        raw = yaml.safe_load(fh)

    # 环境变量优先，便于部署时覆盖
    if env_url := os.getenv("MODEL_SERVER_URL"):
        raw["model_server_url"] = env_url
    return Settings(raw)
