"""请求 / 响应数据模型与字段元数据。"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field


class HouseFeatures(BaseModel):
    """单条房屋特征；额外字段会被拒绝，避免拼写错误被静默忽略。

    与模型服务（任务一）的入参契约保持一致。
    """

    model_config = ConfigDict(extra="forbid")

    square_footage: float = Field(gt=0, allow_inf_nan=False, examples=[2200])
    bedrooms: int = Field(ge=1, examples=[4])
    bathrooms: float = Field(ge=0, allow_inf_nan=False, examples=[2.5])
    year_built: int = Field(ge=1800, le=2100, examples=[2008])
    lot_size: float = Field(gt=0, allow_inf_nan=False, examples=[9600])
    distance_to_city_center: float = Field(ge=0, allow_inf_nan=False, examples=[7.0])
    school_rating: float = Field(ge=0, le=10, allow_inf_nan=False, examples=[8.8])


class PredictionResponse(BaseModel):
    """一次估值的结果。"""

    id: str = Field(default_factory=lambda: uuid4().hex[:12])
    features: HouseFeatures
    predicted_price: float
    currency: str = "USD"
    model_version: str | None = None
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )


class HistoryEntry(PredictionResponse):
    """历史记录条目，附带可选标签便于对比视图使用。"""

    label: str | None = None


class BatchPredictRequest(BaseModel):
    """批量预测请求（对比视图使用）。"""

    model_config = ConfigDict(extra="forbid")

    items: list[HouseFeatures] = Field(min_length=2, max_length=10)


class ApiError(BaseModel):
    """统一错误响应格式。"""

    code: str
    message: str
    details: list[dict] | None = None


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    model_server: Literal["reachable", "unreachable"]
    model_server_url: str


# 提供给前端的字段元数据，用于动态渲染表单与校验规则
FIELD_METADATA: list[dict] = [
    {
        "name": "square_footage",
        "label": "建筑面积 (sq ft)",
        "type": "number",
        "min": 0,
        "exclusiveMin": True,
        "example": 2200,
        "description": "房屋室内建筑面积，必须大于 0",
    },
    {
        "name": "bedrooms",
        "label": "卧室数",
        "type": "integer",
        "min": 1,
        "example": 4,
        "description": "卧室数量，至少为 1",
    },
    {
        "name": "bathrooms",
        "label": "卫生间数",
        "type": "number",
        "min": 0,
        "example": 2.5,
        "description": "卫生间数量，可以为 0.5 的倍数",
    },
    {
        "name": "year_built",
        "label": "建造年份",
        "type": "integer",
        "min": 1800,
        "max": 2100,
        "example": 2008,
        "description": "房屋建造年份（1800 - 2100）",
    },
    {
        "name": "lot_size",
        "label": "地块面积 (sq ft)",
        "type": "number",
        "min": 0,
        "exclusiveMin": True,
        "example": 9600,
        "description": "地块总面积，必须大于 0",
    },
    {
        "name": "distance_to_city_center",
        "label": "距市中心 (km)",
        "type": "number",
        "min": 0,
        "example": 7.0,
        "description": "到市中心的距离，不能为负",
    },
    {
        "name": "school_rating",
        "label": "学校评分 (0-10)",
        "type": "number",
        "min": 0,
        "max": 10,
        "example": 8.8,
        "description": "周边学校综合评分（0 - 10）",
    },
]
