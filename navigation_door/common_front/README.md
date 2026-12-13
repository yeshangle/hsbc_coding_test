# Common Front — 门户共享包（@portal/shared）

两个前端应用（`property_value_estimator/front` 与 `property_market_analysis/fronted`）共用的共享代码包，保证**统一导航与布局**和**一致的设计系统**。

## 内容

| 导出 | 说明 |
| --- | --- |
| `@portal/shared/nav` | `SiteNav` 统一导航组件：应用内用 Next.js Link 跳转，跨应用用绝对地址（`NEXT_PUBLIC_ESTIMATOR_URL` / `NEXT_PUBLIC_ANALYSIS_URL`，默认 3000 / 3001） |
| `@portal/shared/ui` | 通用组件：`StatCard`、`PageHeader`、`Spinner`、`ErrorBox`、`EmptyState`、金额/数字格式化 |
| `@portal/shared/api` | 统一 API 客户端（`estimatorApi` / `analysisApi`），统一错误对象 `ApiError`；两个前端各自把 `/backend/*` 代理到自己的后端 |
| `@portal/shared/types` | 类型契约（`HouseFeatures` 等与两个后端及模型服务一致） |
| `@portal/shared/styles/globals.css` | 设计系统基础样式（卡片 / 按钮 / 输入框 / 表格组件类） |
| `tailwind.preset.ts` | Tailwind 共享预设（色板 `brand`/`accent`、圆角、阴影、字体），两个前端的 `tailwind.config.ts` 以 `presets` 引入 |

## 使用方式（npm workspaces）

本包是工作区成员，不独立运行。在仓库根目录安装依赖后，两个前端通过 `"@portal/shared": "*"` 引用，并在 `next.config.ts` 中配置 `transpilePackages: ["@portal/shared"]`：

```bash
# 仓库根目录
npm install
npm run dev:estimator   # 估算器前端  -> http://localhost:3000
npm run dev:analysis    # 市场分析前端 -> http://localhost:3001
```

修改本包内的组件 / 样式 / API 客户端，会同时生效于两个前端应用。
