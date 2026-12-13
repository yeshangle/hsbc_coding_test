# Property Market Analysis — Java 后端

房产市场分析的后端服务（应用二）。基于 **Spring Boot 3 + Java 17**，提供市场汇总统计、细分市场分析、分页/排序/筛选数据查询、CSV 导出，并集成任务一的回归模型容器实现 What-If 情景分析。统计结果通过 **Caffeine 缓存**加速。

---

## 目录

- [架构概览](#架构概览)
- [快速开始](#快速开始)
- [配置说明](#配置说明)
- [API 接口文档](#api-接口文档)
- [数据集](#数据集)
- [缓存设计](#缓存设计)
- [错误处理约定](#错误处理约定)
- [目录结构](#目录结构)

---

## 架构概览

```
前端 (Next.js)  ──GET /api/market/*──>  本服务 (Spring Boot :8080)
                                             │
                                             ├─ DatasetService：启动时加载 housing.csv 到内存
                                             ├─ StatsService：汇总 / 细分市场统计（@Cacheable 缓存）
                                             ├─ WhatIfService ──> ModelClient ──> 模型容器 (101.43.95.32:8001/price_predict/predict)
                                             └─ ExportService：CSV 导出
```

分层职责：

| 模块 | 职责 |
| --- | --- |
| `PropertyMarketAnalysisApplication` | 应用入口，启用缓存 |
| `config/AppConfig` | RestClient（超时配置）与 Caffeine CacheManager |
| `config/ModelServerProperties` | 绑定 `model.server.*` 配置 |
| `config/CorsConfig` | 开发环境 CORS |
| `model/HouseFeatures` | 模型入参（Jakarta Validation，规则与 Python 端一致） |
| `model/House` | 数据集记录，含细分市场归类方法 |
| `service/DatasetService` | CSV 数据集加载（内存驻留） |
| `service/StatsService` | 汇总统计、细分市场、价格分布（带缓存） |
| `service/ModelClient` | 模型服务 HTTP 客户端 |
| `service/WhatIfService` | What-If 扫描分析 |
| `service/ExportService` | CSV 序列化 |
| `controller/MarketController` | `/api/market/*` REST 端点 |
| `controller/GlobalExceptionHandler` | 统一错误响应 |

## 快速开始

前置条件：**JDK 17+**、**Maven 3.8+**，模型服务已在 `101.43.95.32:8001` 运行。

```bash
cd property_market_analysis/backend_java

# 启动（默认 8080 端口）
mvn spring-boot:run

# 或打包后运行
mvn clean package
java -jar target/property-market-analysis-1.0.0.jar
```

启动后访问健康检查：<http://localhost:8080/health>

```json
{"status":"ok","datasetSize":500,"modelServerUrl":"http://101.43.95.32:8001/price_predict/predict"}
```

> 数据集已提交在 `src/main/resources/data/housing.csv`。如需重新生成：
> `python scripts/generate_dataset.py`（固定随机种子，结果可复现）。

## 配置说明

所有配置集中在 **`src/main/resources/application.yml`**：

```yaml
server:
  port: 8080

# 模型服务配置（任务一中的回归模型容器）
model:
  server:
    url: http://101.43.95.32:8001/price_predict/predict   # 模型推理端点
    connect-timeout-ms: 3000
    read-timeout-ms: 10000

# 市场分析数据集
dataset:
  path: classpath:data/housing.csv

# 缓存策略（Caffeine）
cache:
  ttl-minutes: 10     # 写入后过期时间
  max-size: 500       # 最大缓存条目

# 跨域配置（开发环境允许 Next.js 前端）
cors:
  allowed-origins: http://localhost:3000,http://127.0.0.1:3000
```

Spring Boot 支持环境变量覆盖，例如：

```bash
MODEL_SERVER_URL=http://101.43.95.32:8001/price_predict/predict  # 对应 model.server.url（ relaxed binding ）
java -jar target/property-market-analysis-1.0.0.jar
```

## API 接口文档

所有端点前缀 `/api/market`。过滤器参数均可选，可任意组合。

**通用过滤参数**：`minPrice`、`maxPrice`、`minBedrooms`、`maxBedrooms`、`maxDistance`、`minSchoolRating`。

### 1. 市场汇总统计（缓存）

`GET /api/market/summary?minPrice=300000&minSchoolRating=7`

```json
{
  "totalCount": 500,
  "avgPrice": 521340.55,
  "medianPrice": 512000,
  "minPrice": 120000,
  "maxPrice": 1385000,
  "avgPricePerSqft": 246.83,
  "avgSquareFootage": 2105.4,
  "avgBedrooms": 3.2,
  "avgBathrooms": 2.4,
  "avgSchoolRating": 7.21,
  "avgDistanceToCityCenter": 9.05,
  "avgYearBuilt": 1997.9,
  "priceDistribution": [ { "range": "120-247k", "count": 38 }, "...": "..." ]
}
```

### 2. 细分市场统计（缓存）

`GET /api/market/segments?dimension=bedrooms&maxDistance=15`

- `dimension` 可选：`bedrooms`（按卧室数）、`distance`（按距市中心距离）、`era`（按建造年代）、`price`（按价格区间）。

```json
[
  {
    "segment": "3 室",
    "count": 182,
    "avgPrice": 489230.12,
    "medianPrice": 481000,
    "avgPricePerSqft": 238.4,
    "avgSquareFootage": 2051.3,
    "avgSchoolRating": 7.3
  }
]
```

### 3. 价格分布（缓存）

`GET /api/market/distribution?minPrice=200000&maxPrice=900000`

返回 10 个等宽价格桶：`[{ "range": "200-270k", "count": 45 }, ...]`

### 4. 数据表格（分页 + 排序 + 过滤）

`GET /api/market/data?page=0&size=20&sortBy=price&sortDir=desc&minBedrooms=3`

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `page` | 0 | 页码（从 0 开始） |
| `size` | 20 | 每页条数（1 - 100） |
| `sortBy` | price | 排序字段：`price`、`squareFootage`、`bedrooms`、`bathrooms`、`yearBuilt`、`lotSize`、`distanceToCityCenter`、`schoolRating` |
| `sortDir` | desc | `asc` / `desc` |

```json
{
  "total": 500,
  "page": 0,
  "size": 20,
  "items": [ { "id": 7, "price": 1385000, "squareFootage": 4890, "...": "..." } ]
}
```

### 5. What-If 分析

`POST /api/market/what-if`

**请求体**：

```json
{
  "baseline": {
    "square_footage": 2200,
    "bedrooms": 4,
    "bathrooms": 2.5,
    "year_built": 2008,
    "lot_size": 9600,
    "distance_to_city_center": 7.0,
    "school_rating": 8.8
  },
  "varyField": "square_footage",
  "varyValues": [1500, 2000, 2500, 3000]
}
```

- `varyField`：要扫描的字段（7 个特征字段之一，snake_case）。
- `varyValues` 可省略：服务会以基准值为中心自动生成 9 个合法等距取值（自动过滤越界值，如负面积、学区 > 10）。

**响应**：

```json
{
  "baselinePrice": 487500.0,
  "varyField": "square_footage",
  "points": [
    { "value": 1500, "predictedPrice": 352100.0, "deltaVsBaseline": -135400.0 },
    { "value": 2000, "predictedPrice": 442300.0, "deltaVsBaseline": -45200.0 }
  ]
}
```

每个扫描点都会真实调用模型服务，因此该接口可直观展示模型对各特征的敏感性。

### 6. 导出 CSV

`GET /api/market/export/csv?minBedrooms=3&maxDistance=15`

下载与当前过滤条件一致的数据集 CSV（`Content-Disposition: attachment`），列与数据集一致。

### 7. 健康检查

`GET /health` → `{"status":"ok","datasetSize":500,"modelServerUrl":"..."}`

## 数据集

`src/main/resources/data/housing.csv`，500 条合成住房记录，列：

`id, square_footage, bedrooms, bathrooms, year_built, lot_size, distance_to_city_center, school_rating, price`

- 由 `scripts/generate_dataset.py` 生成（`random.seed(42)`，可复现）。
- 前 8 列与模型特征契约一致，`price` 为市场成交价，仅用于统计分析。
- 服务启动时一次性加载到内存，后续统计 / 筛选 / 导出零 IO。
- **更新 housing.csv 后必须重启服务才能生效**（数据集仅在启动时加载一次）。
  文件可带 UTF-8 BOM（如 Excel 直接保存），加载器会自动处理。
  如果文件是复制而来、修改时间比 `target/classes` 中的副本旧，Maven 可能跳过资源拷贝；
  `pom.xml` 已配置资源插件 `overwrite=true` 规避此问题，常规 `mvn spring-boot:run` 重启即可。

## 缓存设计

| 缓存名 | 内容 | Key |
| --- | --- | --- |
| `marketSummary` | 汇总统计 | 6 个过滤参数组合 |
| `marketSegments` | 细分市场统计 | 维度 + 过滤参数组合 |
| `priceDistribution` | 价格分布 | 过滤参数组合 |

- 实现：Caffeine，`expireAfterWrite = cache.ttl-minutes`（默认 10 分钟），`maximumSize = 500`，开启统计（`recordStats`）。
- 数据集在运行期只读，因此按过滤器组合缓存是安全的；如未来支持数据集热更新，调用 `CacheManager` 逐出即可。

## 错误处理约定

统一错误格式（与 Python 后端对齐）：

```json
{ "code": "VALIDATION_ERROR", "message": "请求参数校验失败，请检查表单字段。", "details": [ { "field": "baseline.square_footage", "message": "must be greater than 0" } ] }
```

| HTTP 状态 | code | 触发场景 |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | 不支持的维度 / 排序字段 / 扫描字段 |
| 422 | `VALIDATION_ERROR` | What-If 请求体校验失败（字段级明细） |
| 502 | `MODEL_SERVER_ERROR` | 模型服务超时 / 不可达 / 响应无法解析 |

## 目录结构

```
property_market_analysis/backend_java/
├── pom.xml
├── scripts/
│   └── generate_dataset.py          # 数据集生成脚本
└── src/main/
    ├── resources/
    │   ├── application.yml          # 服务配置（模型地址 / 缓存 / CORS / 数据集）
    │   └── data/housing.csv         # 住房数据集（500 条）
    └── java/com/hsbc/portal/market/
        ├── PropertyMarketAnalysisApplication.java
        ├── config/
        │   ├── AppConfig.java                 # RestClient + Caffeine 缓存
        │   ├── ModelServerProperties.java     # model.server.* 绑定
        │   └── CorsConfig.java
        ├── model/
        │   ├── HouseFeatures.java             # 模型入参（校验规则与模型服务一致）
        │   └── House.java                     # 数据集记录 + 细分市场归类
        ├── dto/
        │   ├── MarketSummary.java  SegmentStat.java  WhatIfRequest.java
        │   ├── WhatIfResponse.java PagedResponse.java ApiError.java
        ├── service/
        │   ├── DatasetService.java            # CSV 加载（内存驻留）
        │   ├── StatsService.java              # 统计（@Cacheable）
        │   ├── ModelClient.java               # 模型服务客户端
        │   ├── WhatIfService.java             # What-If 扫描
        │   └── ExportService.java             # CSV 导出
        └── controller/
            ├── MarketController.java          # /api/market/*
            ├── HealthController.java          # /health
            └── GlobalExceptionHandler.java    # 统一错误处理
```

> 前端代码位于同级的 `../fronted`（Next.js 应用），通过 `/backend/*` 代理访问本服务。
