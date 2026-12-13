# HSBC Coding Test — 房价预测全栈项目

本仓库包含完整的房价预测全栈作业：机器学习回归模型 + 模型推理服务，以及由其驱动的双应用房产门户（前后端分离）。

## 仓库结构

```
├── ML_house_predict/        # 任务一：机器学习模型与推理服务
│   ├── model_code/          #   线性回归 / 岭回归训练代码与模型产物（.joblib）
│   ├── predict_price_server/#   模型推理服务（FastAPI + Docker，/price_predict/predict）
│   ├── train_data/          #   训练数据集（House Price Dataset.csv）
│   └── test_data/           #   预测测试数据
│
└── navigation_door/         # 任务二：房产智能门户（详见 navigation_door/README.md）
    ├── common_front/        #   共享设计系统 + 门户首页应用（Next.js，:3002）
    ├── property_value_estimator/
    │   ├── front/           #   应用一前端：房产价值估算器（Next.js，:3000）
    │   └── python_backend/  #   应用一后端（FastAPI，:8000）
    └── property_market_analysis/
        ├── fronted/         #   应用二前端：房产市场分析（Next.js，:3001）
        └── backend_java/    #   应用二后端（Spring Boot，:8080）
```

## 系统架构

```
浏览器
  ├── 门户首页 :3002（统一导航）
  ├── 估算器前端 :3000 ──→ Python 后端 :8000 ──┐
  └── 分析前端   :3001 ──→ Java 后端   :8080 ──┤
                                                ▼
                              模型推理服务（任务一容器）
                              POST /price_predict/predict
```

两个后端均通过配置文件（`config.yaml` / `application.yml`）中的
`model_server_url` / `model.server.url` 指向模型服务，默认
`http://101.43.95.32:8001/price_predict/predict`。

## 快速开始

```bash
cd navigation_door
bash start_all.sh    # 一键启动全部 5 个服务（2 后端 + 3 前端）
```

启动后访问 **http://localhost:3002**（门户首页，可跳转两个应用）。
详细启动方式、环境要求与 API 文档见：

- [navigation_door/README.md](navigation_door/README.md) — 门户总览与启动指南
- [估算器前端](navigation_door/property_value_estimator/front/README.md) /
  [估算器后端](navigation_door/property_value_estimator/python_backend/README.md)
- [分析前端](navigation_door/property_market_analysis/fronted/README.md) /
  [分析后端](navigation_door/property_market_analysis/backend_java/README.md)

## 技术栈

| 模块 | 技术 |
|------|------|
| 机器学习 | scikit-learn（线性回归 / 岭回归）、pandas、joblib |
| 模型服务 | FastAPI、Docker |
| 前端 | Next.js（App Router）、TypeScript、Tailwind CSS、Recharts |
| 后端一 | Python 3、FastAPI、Pydantic |
| 后端二 | Java 17、Spring Boot、Maven（含缓存与 CSV/PDF 导出） |
