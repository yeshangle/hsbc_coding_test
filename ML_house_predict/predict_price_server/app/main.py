"""房屋价格岭回归预测 API。"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI, HTTPException

from app.model_service import RidgeModelService
from app.schemas import (
    BatchPredictionRequest,
    BatchPredictionResponse,
    HealthResponse,
    HouseFeatures,
    ModelInfoResponse,
    SinglePredictionResponse,
)


SERVER_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_PATH = SERVER_ROOT / "model" / "ridge_regression.joblib"
MODEL_PATH = Path(os.getenv("RIDGE_MODEL_PATH", str(DEFAULT_MODEL_PATH)))
model_service = RidgeModelService(MODEL_PATH)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """服务启动时加载一次模型，启动失败可尽早暴露模型配置问题。"""
    model_service.load()
    yield


app = FastAPI(
    title="House Price Prediction API",
    description="使用岭回归模型提供房屋价格单条及批量预测。",
    version="1.0.0",
    lifespan=lifespan,
)


def _ensure_model_loaded() -> None:
    if not model_service.is_loaded:
        raise HTTPException(status_code=503, detail="岭回归模型尚未加载")


@app.get("/price_predict/health", response_model=HealthResponse, tags=["system"])
def health() -> HealthResponse:
    """健康检查：确认 API 正在运行且模型已经加载。"""
    return HealthResponse(
        status="ok" if model_service.is_loaded else "unavailable",
        model_loaded=model_service.is_loaded,
        model_type="ridge_regression",
    )


@app.post(
    "/price_predict/predict",
    response_model=SinglePredictionResponse | BatchPredictionResponse,
    tags=["prediction"],
)
def predict(
    request: HouseFeatures | BatchPredictionRequest,
) -> SinglePredictionResponse | BatchPredictionResponse:
    """接收单条房屋特征或 samples 批量请求，并返回预测房价。"""
    _ensure_model_loaded()

    if isinstance(request, HouseFeatures):
        prediction = model_service.predict([request.model_dump()])[0]
        return SinglePredictionResponse(
            model_type="ridge_regression",
            predicted_price=round(float(prediction), 2),
        )

    samples = [sample.model_dump() for sample in request.samples]
    predictions = model_service.predict(samples)
    return BatchPredictionResponse(
        model_type="ridge_regression",
        count=len(predictions),
        predictions=[round(float(value), 2) for value in predictions],
    )


@app.get("/price_predict/model_info", response_model=ModelInfoResponse, tags=["model"])
def model_info() -> dict:
    """返回模型系数、截距、正则化参数及交叉验证性能指标。"""
    _ensure_model_loaded()
    return model_service.model_info()
