import { PageHeader } from "../components/ui";

const ESTIMATOR_URL =
  process.env.NEXT_PUBLIC_ESTIMATOR_URL ?? "http://localhost:3000";
const ANALYSIS_URL =
  process.env.NEXT_PUBLIC_ANALYSIS_URL ?? "http://localhost:3001";

/** 门户首页：两个应用的统一入口。 */
export default function PortalHomePage() {
  return (
    <div>
      <PageHeader
        title="房产智能门户"
        description="统一的房产价值估算与市场分析平台，由机器学习模型驱动。选择下方应用进入。"
      />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card flex flex-col">
          <span className="mb-3 inline-flex w-fit rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600">
            应用一 · Python 后端 :8000 · 前端 :3000
          </span>
          <h2 className="text-lg font-semibold text-slate-900">
            房产价值估算器
          </h2>
          <p className="mt-2 flex-1 text-sm text-slate-500">
            录入房产特征（面积、卧室、地段、学区等），调用回归模型获得估值；
            支持历史记录回溯与多套房产并排对比。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={ESTIMATOR_URL} className="btn-primary">
              开始估值 →
            </a>
            <a href={`${ESTIMATOR_URL}/history`} className="btn-secondary">
              历史记录
            </a>
            <a href={`${ESTIMATOR_URL}/compare`} className="btn-secondary">
              对比分析
            </a>
          </div>
        </div>

        <div className="card flex flex-col">
          <span className="mb-3 inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-accent-600">
            应用二 · Java 后端 :8080 · 前端 :3001
          </span>
          <h2 className="text-lg font-semibold text-slate-900">
            房产市场分析
          </h2>
          <p className="mt-2 flex-1 text-sm text-slate-500">
            交互式市场仪表盘：价格分布、细分市场统计、What-If 情景分析，
            以及可排序筛选的数据表格与 CSV / PDF 导出。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={ANALYSIS_URL} className="btn-accent">
              打开仪表盘 →
            </a>
            <a href={`${ANALYSIS_URL}/what-if`} className="btn-secondary">
              What-If 分析
            </a>
            <a href={`${ANALYSIS_URL}/data`} className="btn-secondary">
              数据与导出
            </a>
          </div>
        </div>
      </div>

      <div className="card mt-6">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          后端服务状态
        </h2>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <a
            href="http://localhost:8000/health"
            target="_blank"
            className="rounded-lg border border-surface-border p-3 hover:border-brand-500"
          >
            <p className="font-medium text-slate-800">Python 估算器后端</p>
            <p className="text-xs text-slate-400">
              http://localhost:8000/health · API 文档 /docs
            </p>
          </a>
          <a
            href="http://localhost:8080/health"
            target="_blank"
            className="rounded-lg border border-surface-border p-3 hover:border-accent-500"
          >
            <p className="font-medium text-slate-800">Java 市场分析后端</p>
            <p className="text-xs text-slate-400">
              http://localhost:8080/health
            </p>
          </a>
        </div>
      </div>
    </div>
  );
}
