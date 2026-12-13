"use client";

import { useState } from "react";
import { EstimatorForm } from "@/components/estimator/EstimatorForm";
import { PredictionBarChart } from "@/components/charts/PredictionBarChart";
import { EmptyState, PageHeader, fmtMoney } from "@portal/shared/ui";
import type { Prediction } from "@portal/shared/types";

const FEATURE_LABELS: Record<string, string> = {
  square_footage: "建筑面积 (sq ft)",
  bedrooms: "卧室数",
  bathrooms: "卫生间数",
  year_built: "建造年份",
  lot_size: "地块面积 (sq ft)",
  distance_to_city_center: "距市中心 (km)",
  school_rating: "学校评分",
};

/**
 * 应用一主页面：估值表单 + 结果表格 + 可视化图表。
 * 本次会话内的估值结果会累积展示。
 */
export default function EstimatorPage() {
  const [results, setResults] = useState<Prediction[]>([]);

  return (
    <div>
      <PageHeader
        title="房产价值估算器"
        description="填写房产特征，由机器学习回归模型输出估值。所有字段均经过客户端与服务端双重校验。"
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            房产信息
          </h2>
          <EstimatorForm
            onResult={(p) => setResults((prev) => [p, ...prev].slice(0, 20))}
          />
        </div>

        <div className="space-y-6 lg:col-span-3">
          {results.length === 0 ? (
            <EmptyState text="提交左侧表单后，估值结果将以表格和图表形式展示在这里。" />
          ) : (
            <>
              <div className="card">
                <h2 className="mb-4 text-base font-semibold text-slate-900">
                  估值结果（表格）
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-surface-border">
                        <th className="th">时间</th>
                        <th className="th">面积</th>
                        <th className="th">卧室</th>
                        <th className="th">年份</th>
                        <th className="th">学区</th>
                        <th className="th text-right">预测价格</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r) => (
                        <tr
                          key={r.id}
                          className="border-b border-surface-border last:border-0 hover:bg-slate-50"
                        >
                          <td className="td">
                            {new Date(r.created_at).toLocaleTimeString("zh-CN")}
                          </td>
                          <td className="td">{r.features.square_footage}</td>
                          <td className="td">{r.features.bedrooms}</td>
                          <td className="td">{r.features.year_built}</td>
                          <td className="td">{r.features.school_rating}</td>
                          <td className="td text-right font-semibold text-brand-600">
                            {fmtMoney(r.predicted_price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <h2 className="mb-4 text-base font-semibold text-slate-900">
                  估值走势（图表）
                </h2>
                <PredictionBarChart
                  data={[...results].reverse().map((r, i) => ({
                    name: `#${i + 1}`,
                    price: r.predicted_price,
                  }))}
                />
              </div>

              <div className="card">
                <h2 className="mb-4 text-base font-semibold text-slate-900">
                  最新估值特征明细
                </h2>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Object.entries(results[0].features).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-surface-muted p-3">
                      <dt className="text-xs text-slate-500">
                        {FEATURE_LABELS[k] ?? k}
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-slate-800">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
