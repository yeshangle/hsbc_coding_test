"""Property Value Estimator — Python 后端（FastAPI）。

职责：
- 接收前端估值表单提交并做严格的数据校验；
- 转发请求到任务一的回归模型容器（config.yaml -> model_server_url）；
- 维护估值历史记录，支持分页查询、清空与按 id 取回（对比视图）；
- 提供字段元数据接口，供前端动态渲染表单与客户端校验。
"""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .model_client import check_model_server
from .models import ApiError, FIELD_METADATA, HealthResponse
from .routes import router

app = FastAPI(
    title="Property Value Estimator API",
    version="1.0.0",
    description="房产价值估算器后端：表单处理、数据校验、模型服务集成与历史记录。",
)

# CORS：开发环境放开本地前端端口，生产环境按需收紧
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """把 Pydantic 校验错误规整为统一错误格式，附带字段级明细。"""
    details = [
        {
            "field": ".".join(str(loc) for loc in err["loc"] if loc != "body"),
            "message": err["msg"],
            "type": err["type"],
        }
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "detail": ApiError(
                code="VALIDATION_ERROR",
                message="请求参数校验失败，请检查表单字段。",
                details=details,
            ).model_dump()
        },
    )


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    settings = get_settings()
    reachable = await check_model_server()
    return HealthResponse(
        status="ok" if reachable else "degraded",
        model_server="reachable" if reachable else "unreachable",
        model_server_url=settings.model_server_url,
    )


@app.get("/api/fields")
async def fields() -> dict:
    """返回表单字段元数据，供前端动态渲染与客户端校验。"""
    return {"fields": FIELD_METADATA}
