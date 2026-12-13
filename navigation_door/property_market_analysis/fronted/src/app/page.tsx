"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analysisApi, ApiError } from "@portal/shared/api";
import type { MarketFilter, MarketSummary, SegmentStat } from "@portal/shared/types";
import { FilterPanel } from "@/components/analysis/FilterPanel";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  Spinner,
  StatCard,
  fmtMoney,
  fmtNumber,
} from "@portal/shared/ui";

const DIMENSIONS = [
  { key: "bedrooms", label: "按卧室数" },
  { key: "distance", label: "按距离" },
  { key: "era", label: "按年代" },
  { key: "price", label: "按价格区间" },
];

/**
 * 应用二主页面：交互式市场仪表盘。
 * 汇总统计卡片 + 价格分布图 + 细分市场分析，全部响应筛选条件。
 */
export default function AnalysisDashboardPage() {
  const [filter, setFilter] = useState<MarketFilter>({});
  const [dimension, setDimension] = useState("bedrooms");
  const [summary, setSummary] = useState<MarketSummary | null>(null);
  const [segments, setSegments] = useState<SegmentStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, seg] = await Promise.all([
        analysisApi.summary(filter),
        analysisApi.segments(dimension, filter),
      ]);
      setSummary(s);
      setSegments(seg);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "无法加载市场数据，请确认 Java 后端已启动 (localhost:8080)。"
      );
    } finally {
      setLoading(false);
    }
  }, [filter, dimension]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 300); // 防抖
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="房产市场仪表盘"
        description="基于住房数据集的实时市场统计。筛选条件变化后图表自动刷新，统计结果由后端缓存加速。"
      />

      <FilterPanel
        value={filter}
        onChange={setFilter}
        onReset={() => setFilter({})}
      />

      {loading && !summary ? (
        <Spinner text="加载市场数据…" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : summary && summary.totalCount === 0 ? (
        <EmptyState text="当前筛选条件下没有数据，请放宽条件。" />
      ) : summary ? (
        <>
          {/* 汇总统计卡片 */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard title="样本数量" value={fmtNumber(summary.totalCount, 0)} hint="套房产" />
            <StatCard title="平均价格" value={fmtMoney(summary.avgPrice)} hint={`中位数 ${fmtMoney(summary.medianPrice)}`} />
            <StatCard title="平均单价" value={`${fmtMoney(summary.avgPricePerSqft)}/sqft`} hint={`价格区间 ${fmtMoney(summary.minPrice)} - ${fmtMoney(summary.maxPrice)}`} />
            <StatCard title="平均面积" value={`${fmtNumber(summary.avgSquareFootage, 0)} sqft`} hint={`平均学区 ${fmtNumber(summary.avgSchoolRating)} 分`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* 价格分布 */}
            <div className="card">
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                价格分布
              </h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={summary.priceDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip formatter={(v) => [v, "房产数量"]} />
                  <Bar dataKey="count" fill="#0ca678" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* 细分市场 */}
            <div className="card">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  细分市场分析
                </h2>
                <div className="flex gap-1">
                  {DIMENSIONS.map((d) => (
                    <button
                      key={d.key}
                      onClick={() => setDimension(d.key)}
                      className={`rounded-lg px-2.5 py-1 text-xs transition-colors ${
                        dimension === d.key
                          ? "bg-brand-500 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={segments}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="segment" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v: number) => `${Math.round(v / 10000)}万`}
                  />
                  <Tooltip
                    formatter={(v, name) =>
                      name === "avgPrice" ? [fmtMoney(Number(v)), "平均价格"] : [v, name]
                    }
                  />
                  <Bar dataKey="avgPrice" fill="#3b5bdb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>

              {/* 细分市场明细表 */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-surface-border">
                      <th className="th">细分市场</th>
                      <th className="th text-right">数量</th>
                      <th className="th text-right">平均价格</th>
                      <th className="th text-right">平均单价</th>
                      <th className="th text-right">平均学区</th>
                    </tr>
                  </thead>
                  <tbody>
                    {segments.map((s) => (
                      <tr
                        key={s.segment}
                        className="border-b border-surface-border last:border-0 hover:bg-slate-50"
                      >
                        <td className="td font-medium">{s.segment}</td>
                        <td className="td text-right">{s.count}</td>
                        <td className="td text-right">{fmtMoney(s.avgPrice)}</td>
                        <td className="td text-right">
                          {fmtMoney(s.avgPricePerSqft)}/sqft
                        </td>
                        <td className="td text-right">{s.avgSchoolRating}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
