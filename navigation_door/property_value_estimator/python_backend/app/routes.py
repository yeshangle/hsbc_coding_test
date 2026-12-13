"""API 路由：预测与历史记录。"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from .history_store import add_entry, clear_entries, get_entries_by_ids, list_entries
from .model_client import ModelServerError, predict_price
from .models import (
    ApiError,
    BatchPredictRequest,
    HistoryEntry,
    HouseFeatures,
    PredictionResponse,
)

router = APIRouter(prefix="/api")


def _model_error(exc: ModelServerError) -> HTTPException:
    status = 502 if exc.status_code is None else 502
    return HTTPException(
        status_code=status,
        detail=ApiError(code="MODEL_SERVER_ERROR", message=str(exc)).model_dump(),
    )


@router.post("/predict", response_model=PredictionResponse, status_code=201)
async def predict(features: HouseFeatures) -> PredictionResponse:
    """处理单条估值请求：校验 -> 调用模型服务 -> 写入历史。"""
    try:
        price, version = await predict_price(features)
    except ModelServerError as exc:
        raise _model_error(exc)

    result = PredictionResponse(
        features=features, predicted_price=round(price, 2), model_version=version
    )
    await add_entry(HistoryEntry(**result.model_dump()))
    return result


@router.post("/predict/batch", response_model=list[PredictionResponse], status_code=201)
async def predict_batch(payload: BatchPredictRequest) -> list[PredictionResponse]:
    """批量预测（对比视图）。任意一条失败则整体失败并返回 502。"""
    results: list[PredictionResponse] = []
    for features in payload.items:
        try:
            price, version = await predict_price(features)
        except ModelServerError as exc:
            raise _model_error(exc)
        results.append(
            PredictionResponse(
                features=features,
                predicted_price=round(price, 2),
                model_version=version,
            )
        )
    for r in results:
        await add_entry(HistoryEntry(**r.model_dump()))
    return results


@router.get("/history")
async def history(
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> dict:
    """分页查询历史估值记录（最新在前）。"""
    items, total = await list_entries(limit=limit, offset=offset)
    return {"total": total, "items": items}


@router.delete("/history", status_code=200)
async def clear_history() -> dict:
    removed = await clear_entries()
    return {"removed": removed}


@router.post("/history/compare", response_model=list[HistoryEntry])
async def compare(ids: list[str]) -> list[HistoryEntry]:
    """按 id 列表取回历史记录，用于对比视图。"""
    if not ids or len(ids) > 10:
        raise HTTPException(
            status_code=422,
            detail=ApiError(
                code="INVALID_IDS", message="对比需要提供 1-10 条历史记录 id"
            ).model_dump(),
        )
    found = await get_entries_by_ids(ids)
    missing = set(ids) - {e.id for e in found}
    if missing:
        raise HTTPException(
            status_code=404,
            detail=ApiError(
                code="NOT_FOUND",
                message=f"以下 id 未找到: {sorted(missing)}",
            ).model_dump(),
        )
    return found
