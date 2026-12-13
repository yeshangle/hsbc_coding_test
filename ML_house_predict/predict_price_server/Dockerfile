# syntax=docker/dockerfile:1
FROM python:3.12-slim

# 默认使用阿里云镜像加速；可通过 --build-arg PIP_INDEX_URL=... 替换。
ARG PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# 先安装依赖；pip 缓存挂载可跨构建保留已下载的安装包。
COPY requirements.txt ./requirements.txt
RUN --mount=type=cache,target=/root/.cache/pip \
    python -m pip install \
    --index-url "${PIP_INDEX_URL}" \
    --prefer-binary \
    --only-binary=:all: \
    --retries 10 \
    --timeout 120 \
    -r requirements.txt

# 仅复制服务代码和已训练的岭回归模型。
COPY app ./app
COPY model ./model

# 使用非 root 用户运行服务。
RUN useradd --create-home --uid 10001 appuser \
    && chown -R appuser:appuser /app
USER appuser

# 不使用 EXPOSE，避免把仅作说明的内部端口误认为已对外开放。
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
