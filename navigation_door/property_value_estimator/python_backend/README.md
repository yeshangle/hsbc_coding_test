# Property Value Estimator — Python 后端

房产价值估算器的后端服务（应用一）。基于 **FastAPI**，负责接收前端估值表单提交、执行严格的数据校验、调用任务一的回归模型容器，并维护估值历史记录以支撑历史查询与多套房产对比视图。

---

## 目录

- [架构概览](#架构概览)
- [快速开始](#快速开始)
- [配置说明](#配置说明)
- [API 接口文档](#api-接口文档)
- [数据契约与校验规则](#数据契约与校验规则)
- [错误处理约定](#错误处理约定)
- [历史记录存储](#历史记录存储)
- [目录结构](#目录结构)
- [测试](#测试)

---

## 架构概览

```
前端 (Next.js)  ──POST /api/predict──>  本服务 (FastAPI :8000)
                                             │
                                             ├─ Pydantic 校验 (HouseFeatures)
                                             ├─ 调用模型服务  ──>  模型容器 (101.43.95.32:8001/price_predict/predict)
                                             ├─ 写入历史记录 (data/history.json)
                                             └─ 返回统一 PredictionResponse
```

分层职责：

| 模块 | 职责 |
| --- | --- |
| `app/main.py` | FastAPI 应用入口、CORS、全局校验异常处理、健康检查、字段元数据接口 |
| `app/config.py` | 加载 `config.yaml`，支持环境变量覆盖 |
| `app/models.py` | 请求/响应模型（HouseFeatures 等）与字段元数据 |
| `app/model_client.py` | 模型服务 HTTP 客户端，含超时、错误映射与响应解析 |
| `app/history_store.py` | 历史记录 JSON 文件持久化（协程安全） |
| `app/routes.py` | `/api/*` 路由：预测、批量预测、历史、对比 |

## 快速开始

前置条件：Python 3.11+（本项目使用 conda 环境 `house_price`），模型服务已在 `101.43.95.32:8001` 运行。

```bash
cd property_value_estimator/python_backend

# 1. 安装依赖到 conda 环境 house_price（已装过可跳过）
D:\anaconda\envs\house_price\python.exe -m pip install -r requirements.txt
# 或先激活环境：conda activate house_price，再 pip install -r requirements.txt

# 2. 启动服务（默认 8000 端口）
conda activate house_price
python run.py
# 或： uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 在 PyCharm 中运行

1. **配置解释器**：`File → Settings → Project → Python Interpreter → Add Interpreter → Add Local Interpreter → Conda Environment → Use existing environment`，选择 `house_price`（解释器路径为 `D:\anaconda\envs\house_price\python.exe`）。
2. **打开项目目录**：把 `python_backend` 作为项目根目录打开（或将 `python_backend` 标记为 Sources Root），确保 `app` 包可以被导入。
3. **运行**：直接打开 `run.py` 点击运行按钮即可；或新建 Run Configuration，脚本选 `run.py`，工作目录选 `python_backend`。
4. 启动后访问 <http://localhost:8000/docs> 验证。

启动后访问：

- 交互式 API 文档（Swagger UI）：<http://localhost:8000/docs>
- 健康检查：<http://localhost:8000/health>

## 配置说明

所有配置集中在 **`config.yaml`**：

```yaml
# 模型服务地址（任务一中的回归模型容器）
model_server_url: "http://101.43.95.32:8001/price_predict/predict"

# 请求模型服务的超时时间（秒）
model_timeout_seconds: 10

# 历史记录持久化文件
history_file: "data/history.json"

# 历史记录最大保存数量（超出后淘汰最旧记录）
history_max_size: 200
```

环境变量 `MODEL_SERVER_URL` 可覆盖 `model_server_url`，便于容器化部署：

```bash
MODEL_SERVER_URL=http://101.43.95.32:8001/price_predict/predict python run.py
```

## API 接口文档

### 1. 单条估值

`POST /api/predict`

**请求体**（`HouseFeatures`，多余字段会被拒绝）：

```json
{
  "square_footage": 2200,
  "bedrooms": 4,
  "bathrooms": 2.5,
  "year_built": 2008,
  "lot_size": 9600,
  "distance_to_city_center": 7.0,
  "school_rating": 8.8
}
```

**响应** `201 Created`：

```json
{
  "id": "a1b2c3d4e5f6",
  "features": { "square_footage": 2200, "...": "..." },
  "predicted_price": 487500.0,
  "currency": "USD",
  "model_version": "v1.2",
  "created_at": "2026-12-13T14:30:00.000000+00:00"
}
```

每次成功估值都会自动写入历史记录。

### 2. 批量估值（对比视图）

`POST /api/predict/batch`

```json
{
  "items": [
    { "square_footage": 1500, "bedrooms": 3, "...": "..." },
    { "square_footage": 3200, "bedrooms": 5, "...": "..." }
  ]
}
```

- `items` 长度限制为 **2 - 10** 条。
- 响应为 `PredictionResponse` 数组，每条同样写入历史。
- 任意一条调用模型失败则整体返回 `502`。

### 3. 查询历史记录

`GET /api/history?limit=100&offset=0`

```json
{
  "total": 42,
  "items": [ { "id": "...", "predicted_price": 487500.0, "...": "..." } ]
}
```

- 按时间倒序（最新在前）。
- `limit` 范围 1 - 200，默认 100。

### 4. 按 ID 取回（对比视图）

`POST /api/history/compare`

请求体为 id 数组（1 - 10 个）：`["a1b2c3d4e5f6", "f6e5d4c3b2a1"]`

- 全部找到：返回 `200` + 记录数组。
- 有缺失：返回 `404`，`detail.message` 列出缺失的 id。

### 5. 清空历史

`DELETE /api/history` → `{"removed": 42}`

### 6. 字段元数据

`GET /api/fields`

返回 7 个模型字段的元数据（名称、中文标签、类型、取值范围、示例、说明），前端据此动态渲染表单并实现与后端一致的客户端校验。

### 7. 健康检查

`GET /health`

```json
{
  "status": "ok",
  "model_server": "reachable",
  "model_server_url": "http://101.43.95.32:8001/price_predict/predict"
}
```

会向模型服务发送一条最小合法样本做真实探测；不可达时 `status` 为 `degraded`。

## 数据契约与校验规则

`HouseFeatures` 与模型服务入参严格一致（`extra="forbid"`，拼写错误的多余字段会被直接拒绝）：

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `square_footage` | float | > 0 | 建筑面积（平方英尺） |
| `bedrooms` | int | >= 1 | 卧室数 |
| `bathrooms` | float | >= 0 | 卫生间数 |
| `year_built` | int | 1800 - 2100 | 建造年份 |
| `lot_size` | float | > 0 | 地块面积（平方英尺） |
| `distance_to_city_center` | float | >= 0 | 距市中心距离 |
| `school_rating` | float | 0 - 10 | 学区评分 |

所有 float 字段禁止 NaN / Inf（`allow_inf_nan=False`）。

## 错误处理约定

统一错误格式：

```json
{
  "detail": {
    "code": "VALIDATION_ERROR",
    "message": "请求参数校验失败，请检查表单字段。",
    "details": [
      { "field": "square_footage", "message": "Input should be greater than 0", "type": "greater_than" }
    ]
  }
}
```

| HTTP 状态 | code | 触发场景 |
| --- | --- | --- |
| 422 | `VALIDATION_ERROR` | 字段缺失、越界、类型错误、含多余字段 |
| 404 | `NOT_FOUND` | 对比接口中存在未找到的历史 id |
| 502 | `MODEL_SERVER_ERROR` | 模型服务超时 / 不可达 / 返回非 2xx / 响应无法解析 |

模型服务响应解析兼容多种结构：`{"price": x}`、`{"predicted_price": x}`、`{"prediction": x}`、`{"predictions": [x]}`、裸数值或单元素数组。

## 历史记录存储

- 存储位置：`data/history.json`（由 `history_file` 配置）。
- 写入方式：先写临时文件再原子替换，避免半写状态；`asyncio.Lock` 保证并发安全。
- 容量控制：超出 `history_max_size` 后淘汰最旧记录。
- 如需切换为数据库（SQLite/PostgreSQL），只需替换 `app/history_store.py` 的四个函数实现，接口保持不变。

## 目录结构

```
property_value_estimator/python_backend/
├── config.yaml            # 服务配置（模型地址、超时、历史存储）
├── requirements.txt
├── run.py                 # 开发启动入口
├── smoke_test.py          # 冒烟测试（桩掉模型服务）
├── app/
│   ├── __init__.py
│   ├── main.py            # FastAPI 入口 / CORS / 异常处理 / 健康检查
│   ├── config.py          # 配置加载
│   ├── models.py          # 数据模型与字段元数据
│   ├── model_client.py    # 模型服务客户端
│   ├── history_store.py   # 历史记录持久化
│   └── routes.py          # /api 路由
└── data/                  # 历史记录（运行时生成）
```

> 前端代码位于同级的 `../front`（Next.js 应用），通过 `/backend/*` 代理访问本服务。

## 测试

冒烟测试通过桩（stub）替代模型服务，覆盖全部端点与错误路径（使用 conda 环境 `house_price` 运行）：

```bash
conda activate house_price
python smoke_test.py
```

预期输出包含：单条预测 `201`、非法请求 `422`（含字段级错误明细）、历史查询、批量预测、对比接口与字段元数据。
