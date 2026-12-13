"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analysisApi, ApiError } from "@portal/shared/api";
import type { HouseFeatures, WhatIfResponse } from "@portal/shared/types";
import { ErrorBox, PageHeader, fmtMoney } from "@portal/shared/ui";

const FIELD_DEFS: {
  key: keyof HouseFeatures;
  label: string;
  step?: number;
}[] = [
  { key: "square_footage", label: "建筑面积 (sq ft)" },
  { key: "bedrooms", label: "卧室数", step: 1 },
  { key: "bathrooms", label: "卫生间数", step: 0.5 },
  { key: "year_built", label: "建造年份", step: 1 },
  { key: "lot_size", label: "地块面积 (sq ft)" },
  { key: "distance_to_city_center", label: "距市中心 (km)" },
  { key: "school_rating", label: "学区评分 (0-10)", step: 0.1 },
];

const DEFAULT_BASELINE: HouseFeatures = {
  square_footage: 2200,
  bedrooms: 4,
  bathrooms: 2.5,
  year_built: 2008,
  lot_size: 9600,
  distance_to_city_center: 7.0,
  school_rating: 8.8,
};

/**
 * What-If 分析工具：设定基准房产，扫描单个特征，
 * 通过模型观察预测价格的边际变化。
 */
export default function WhatIfPage() {
  const [baseline, setBaseline] = useState<HouseFeatures>(DEFAULT_BASELINE);
  const [varyField, setVaryField] = useState<keyof HouseFeatures>("square_footage");
  const [result, setResult] = useState<WhatIfResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      setResult(await analysisApi.whatIf(baseline, varyField));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "分析失败。");
    } finally {
      setLoading(false);
    }
  }

  const varyLabel = FIELD_DEFS.find((f) => f.key === varyField)?.label ?? varyField;

  return (
    <div className="space-y-6">
      <PageHeader
        title="What-If 情景分析"
        description="固定其他特征，调整单个变量，观察模型预测价格如何变化。"
      />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* 基准配置 */}
        <div className="card space-y-4 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">基准房产</h2>
          <div className="grid grid-cols-2 gap-3">
            {FIELD_DEFS.map((f) => (
              <div key={f.key}>
                <label className="label">{f.label}</label>
                <input
                  type="number"
                  step={f.step ?? "any"}
                  className="input"
                  value={baseline[f.key]}
                  onChange={(e) =>
                    setBaseline((b) => ({ ...b, [f.key]: Number(e.target.value) }))
                  }
                />
              </div>
            ))}
          </div>

          <div>
            <label className="label">扫描变量</label>
            <select
              className="input"
              value={varyField}
              onChange={(e) => setVaryField(e.target.value as keyof HouseFeatures)}
            >
              {FIELD_DEFS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-400">
              以基准值为中心，自动取 9 个等距取值逐一预测。
            </p>
          </div>

          <button onClick={run} className="btn-accent w-full" disabled={loading}>
            {loading ? "分析中…" : "运行分析"}
          </button>
        </div>

        {/* 结果区 */}
        <div className="space-y-6 lg:col-span-3">
          {error && <ErrorBox message={error} onRetry={run} />}

          {result && (
            <>
              <div className="card">
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="text-base font-semibold text-slate-900">
                    {varyLabel} 变化对价格的影响
                  </h2>
                  <p className="text-sm text-slate-500">
                    基准价格：
                    <span className="font-semibold text-brand-600">
                      {fmtMoney(result.baselinePrice)}
                    </span>
                  </p>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={result.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="value"
                      tick={{ fontSize: 12 }}
                      label={{ value: varyLabel, position: "insideBottom", offset: -2, fontSize: 11 }}
                    />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      domain={["auto", "auto"]}
                      tickFormatter={(v: number) => `${Math.round(v / 10000)}万`}
                    />
                    <Tooltip
                      formatter={(v, name) =>
                        name === "predictedPrice"
                          ? [fmtMoney(Number(v)), "预测价格"]
                          : [fmtMoney(Number(v)), "较基准变化"]
                      }
                      labelFormatter={(v) => `${varyLabel}: ${v}`}
                    />
                    <Legend />
                    <ReferenceLine
                      y={result.baselinePrice}
                      stroke="#94a3b8"
                      strokeDasharray="4 4"
                      label={{ value: "基准", fontSize: 10 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="predictedPrice"
                      name="预测价格"
                      stroke="#3b5bdb"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="card overflow-x-auto">
                <h2 className="mb-4 text-base font-semibold text-slate-900">
                  明细数据
                </h2>
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-surface-border">
                      <th className="th">{varyLabel}</th>
                      <th className="th text-right">预测价格</th>
                      <th className="th text-right">较基准变化</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.points.map((p) => (
                      <tr
                        key={p.value}
                        className="border-b border-surface-border last:border-0 hover:bg-slate-50"
                      >
                        <td className="td">{p.value}</td>
                        <td className="td text-right font-medium">
                          {fmtMoney(p.predictedPrice)}
                        </td>
                        <td
                          className={`td text-right font-medium ${
                            p.deltaVsBaseline > 0
                              ? "text-accent-600"
                              : p.deltaVsBaseline < 0
                                ? "text-red-600"
                                : "text-slate-500"
                          }`}
                        >
                          {p.deltaVsBaseline > 0 ? "+" : ""}
                          {fmtMoney(p.deltaVsBaseline)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {!result && !error && (
            <div className="card py-12 text-center text-sm text-slate-400">
              配置基准房产与扫描变量后，点击“运行分析”查看价格敏感性曲线。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
