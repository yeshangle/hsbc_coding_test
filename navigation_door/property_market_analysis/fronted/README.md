# Fronted — 房产市场分析前端（应用二）

基于 **Next.js App Router** 的市场分析客户端，与同目录的 `../backend_java`（Spring Boot，:8080）配套。

## 快速开始

```bash
# 在仓库根目录（navigation_door）安装全部工作区依赖
npm install

# 启动本前端（http://localhost:3001）
npm run dev --workspace @portal/analysis-front
# 或在根目录：npm run dev:analysis
```

后端请求通过 Next.js rewrites 代理：`/backend/*` → `http://localhost:8080/*`（可用环境变量 `JAVA_API_URL` 覆盖）。

## 页面（App Router）

| 路由 | 功能 |
| --- | --- |
| `/` | 交互式仪表盘：筛选器 + 汇总统计卡片 + 价格分布图 + 细分市场分析（按卧室数 / 距离 / 年代 / 价格区间） |
| `/what-if` | What-If 情景分析：设定基准房产，扫描单个特征，展示价格敏感性曲线与明细表 |
| `/data` | 响应式数据表格（列排序 / 条件筛选 / 分页），导出 CSV（后端生成，与筛选一致）与 PDF（前端 jsPDF 生成） |

## 共享与私有代码

- 布局 / 导航 / 设计系统 / API 客户端 / 类型：来自共享包 `@portal/shared`（`common_front`），通过顶部导航可跳转到价值估算器应用（默认 `http://localhost:3000`，`NEXT_PUBLIC_ESTIMATOR_URL` 可配置）。
- 本应用私有组件：`src/components/analysis/FilterPanel.tsx`。
- 布局级状态：`loading.tsx` / `error.tsx` / `not-found.tsx`。
