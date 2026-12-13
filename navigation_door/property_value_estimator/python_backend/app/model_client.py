"""模型服务客户端。

负责把校验后的特征转发给任务一的回归模型容器
（config.yaml -> model_server_url），并把上游返回规整为统一的预测结果。
"""

from __future__ import annotations

import httpx

from .config import get_settings
from .models import HouseFeatures


class ModelServerError(Exception):
    """模型服务调用失败（网络错误 / 超时 / 非 2xx 响应）。"""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


def _extract_price(payload) -> float:
    """兼容多种上游返回结构，尽力提取预测价格。

    支持：{"price": x}、{"predicted_price": x}、{"prediction": x}、
    {"predictions": [x]}，或直接返回数值 / [数值]。
    """
    if isinstance(payload, (int, float)):
        return float(payload)
    if isinstance(payload, list) and payload:
        return _extract_price(payload[0])
    if isinstance(payload, dict):
        for key in ("predicted_price", "price", "prediction", "value"):
            if key in payload:
                return float(payload[key])
        if "predictions" in payload:
            return _extract_price(payload["predictions"])
    raise ModelServerError(f"无法从模型服务响应中解析预测价格: {payload!r}")


def _extract_version(payload) -> str | None:
    if isinstance(payload, dict):
        version = payload.get("model_version") or payload.get("version")
        return str(version) if version is not None else None
    return None


async def predict_price(features: HouseFeatures) -> tuple[float, str | None]:
    """调用模型服务，返回 (预测价格, 模型版本)。"""
    settings = get_settings()
    body = features.model_dump()

    try:
        async with httpx.AsyncClient(
            timeout=settings.model_timeout_seconds
        ) as client:
            resp = await client.post(settings.model_server_url, json=body)
    except httpx.TimeoutException as exc:
        raise ModelServerError(f"模型服务响应超时: {exc}") from exc
    except httpx.HTTPError as exc:
        raise ModelServerError(f"无法连接模型服务: {exc}") from exc

    if resp.status_code != 200:
        raise ModelServerError(
            f"模型服务返回错误状态 {resp.status_code}: {resp.text[:300]}",
            status_code=resp.status_code,
        )

    try:
        payload = resp.json()
    except ValueError as exc:
        raise ModelServerError("模型服务返回了非 JSON 响应") from exc

    return _extract_price(payload), _extract_version(payload)


async def check_model_server() -> bool:
    """探测模型服务是否可达（GET 不通时尝试发一条最小合法样本 POST）。"""
    settings = get_settings()
    sample = HouseFeatures(
        square_footage=2200,
        bedrooms=4,
        bathrooms=2.5,
        year_built=2008,
        lot_size=9600,
        distance_to_city_center=7.0,
        school_rating=8.8,
    )
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(
                settings.model_server_url, json=sample.model_dump()
            )
        return resp.status_code == 200
    except httpx.HTTPError:
        return False
