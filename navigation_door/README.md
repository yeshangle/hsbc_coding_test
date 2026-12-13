# 房产智能门户（Property Portal）

由机器学习回归模型驱动的房产门户，包含两个应用，每个应用前后端分离，共享统一的设计系统与导航。

## 目录结构

```
navigation_door/
├── package.json                        # npm workspaces 根（一次安装全部前端依赖）
├── start_all.sh / stop_all.sh          # 一键启动 / 停止全部 5 个服务
├── common_front/                       # @portal/shared：共享包 + 门户首页应用（:3002）
│   ├── tailwind.preset.ts
│   └── src/{app,components,lib,styles}
├── property_value_estimator/           # 应用一：房产价值估算器
│   ├── front/                          #   前端（Next.js，:3000）
│   └── python_backend/                 #   后端（FastAPI，:8000，config.yaml 配置模型地址）
└── property_market_analysis/           # 应用二：房产市场分析
    ├── fronted/                        #   前端（Next.js，:3001）
    └── backend_java/                   #   后端（Spring Boot，:8080，application.yml 配置模型地址）
```

两个后端的配置文件中均以 `model_server_url` / `model.server.url` 指向模型服务
`http://101.43.95.32:8001/price_predict/predict`（任务一的回归模型容器）。

## 启动顺序

### 方式一：一键启动（推荐）

Git Bash 中执行：

```bash
bash start_all.sh    # 启动全部 5 个服务，Ctrl+C 停止全部
bash stop_all.sh     # 或者在另一个终端执行停止脚本
```

启动后访问 **http://localhost:3002**（门户首页，可跳转到两个应用）。
日志写入 `logs/` 目录；`CONDA_PYTHON` / `JAVA_HOME` 环境变量可覆盖默认工具链路径。

### 方式二：逐个手动启动

```bash
# 0. 模型服务（任务一）在 101.43.95.32:8001 运行（远程，无需本地启动）

# 1. 应用一后端（Python，:8000，使用 conda 环境 house_price）
cd property_value_estimator/python_backend
conda activate house_price
pip install -r requirements.txt   # 首次需要；house_price 已装 fastapi/uvicorn/pydantic
python run.py

# 2. 应用二后端（Java，:8080，JDK 17 + tools/maven）
cd property_market_analysis/backend_java
export JAVA_HOME="D:\Install\Ideal\PyCharm 2024.1.7\jbr"
../../tools/maven/bin/mvn spring-boot:run

# 3. 两个前端 + 门户（在仓库根目录，先 npm install 一次）
npm install
npm run dev:estimator   # 估算器   -> http://localhost:3000
npm run dev:analysis    # 市场分析 -> http://localhost:3001
npm run dev:portal      # 门户首页 -> http://localhost:3002
```

两个前端顶部导航可互相跳转（地址可用 `NEXT_PUBLIC_ESTIMATOR_URL` / `NEXT_PUBLIC_ANALYSIS_URL` 配置）。

## 各模块详细文档

- [common_front/README.md](common_front/README.md) — 共享包说明
- [property_value_estimator/front/README.md](property_value_estimator/front/README.md) — 估算器前端
- [property_value_estimator/python_backend/README.md](property_value_estimator/python_backend/README.md) — 估算器后端（API 文档）
- [property_market_analysis/fronted/README.md](property_market_analysis/fronted/README.md) — 市场分析前端
- [property_market_analysis/backend_java/README.md](property_market_analysis/backend_java/README.md) — 市场分析后端（API 文档）
