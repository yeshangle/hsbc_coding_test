# Front — 房产价值估算器前端（应用一）

基于 **Next.js App Router** 的估算器客户端，与同目录的 `../python_backend`（FastAPI，:8000）配套。

## 快速开始

```bash
# 在仓库根目录（navigation_door）安装全部工作区依赖
npm install

# 启动本前端（http://localhost:3000）
npm run dev --workspace @portal/estimator-front
# 或在根目录：npm run dev:estimator
```

后端请求通过 Next.js rewrites 代理：`/backend/*` → `http://localhost:8000/*`（可用环境变量 `PYTHON_API_URL` 覆盖）。

## 页面（App Router）

| 路由 | 功能 |
| --- | --- |
| `/` | 估值表单（字段元数据驱动，客户端校验与后端 `HouseFeatures` 规则一致）+ 结果表格 + 柱状图 + 特征明细 |
| `/history` | 历史记录：分页数据来自后端，勾选 2-4 条进入对比，支持清空 |
| `/compare?ids=...` | 对比视图：特征并排表格 + 估值对比图 + 特征差异图 |

## 共享与私有代码

- 布局 / 导航 / 设计系统 / API 客户端 / 类型：来自共享包 `@portal/shared`（`common_front`），通过顶部导航可跳转到市场分析应用（默认 `http://localhost:3001`，`NEXT_PUBLIC_ANALYSIS_URL` 可配置）。
- 本应用私有组件：`src/components/estimator/EstimatorForm.tsx`、`src/components/charts/PredictionBarChart.tsx`。
- 布局级状态：`loading.tsx` / `error.tsx` / `not-found.tsx`。
