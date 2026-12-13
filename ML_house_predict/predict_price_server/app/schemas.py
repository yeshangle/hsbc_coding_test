"""FastAPI 请求和响应的数据结构。"""

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class HouseFeatures(BaseModel):
    """单条房屋特征；额外字段会被拒绝，避免拼写错误被静默忽略。"""

    model_config = ConfigDict(extra="forbid")

    square_footage: float = Field(gt=0, allow_inf_nan=False, examples=[2200])
    bedrooms: int = Field(ge=1, examples=[4])
    bathrooms: float = Field(ge=0, allow_inf_nan=False, examples=[2.5])
    year_built: int = Field(ge=1800, le=2100, examples=[2008])
    lot_size: float = Field(gt=0, allow_inf_nan=False, examples=[9600])
    distance_to_city_center: float = Field(
        ge=0, allow_inf_nan=False, examples=[7.0]
    )
    school_rating: float = Field(
        ge=0, le=10, allow_inf_nan=False, examples=[8.8]
    )


class BatchPredictionRequest(BaseModel):
    """批量请求限制在 1～1000 条，防止意外提交过大的请求体。"""

    samples: list[HouseFeatures] = Field(min_length=1, max_length=1000)


class SinglePredictionResponse(BaseModel):
    model_type: str
    predicted_price: float


class BatchPredictionResponse(BaseModel):
    model_type: str
    count: int
    predictions: list[float]


class ModelInfoResponse(BaseModel):
    model_type: str
    alpha: float | None
    feature_names: list[str]
    coefficients: dict[str, float]
    standardized_coefficients: dict[str, float] | None
    intercept: float
    training_rows: int
    performance_metrics: dict[str, Any]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_type: str
