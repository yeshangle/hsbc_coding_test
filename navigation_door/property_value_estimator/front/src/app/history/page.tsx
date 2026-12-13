"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { estimatorApi, ApiError } from "@portal/shared/api";
import type { Prediction } from "@portal/shared/types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  Spinner,
  fmtMoney,
} from "@portal/shared/ui";

/**
 * 历史记录页：展示此前的估值结果，支持选择记录进入对比视图、清空历史。
 */
export default function HistoryPage() {
  const [items, setItems] = useState<Prediction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await estimatorApi.history(200);
      setItems(r.items);
      setTotal(r.total);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "加载历史记录失败。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 4) next.add(id);
      return next;
    });
  }

  async function handleClear() {
    if (!confirm("确定清空全部历史记录吗？")) return;
    await estimatorApi.clearHistory();
    setSelected(new Set());
    void load();
  }

  if (loading) return <Spinner text="加载历史记录…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="历史记录"
        description={`共 ${total} 条估值记录。勾选 2-4 条可进入对比视图。`}
        actions={
          <div className="flex gap-2">
            <Link
              href={`/compare?ids=${[...selected].join(",")}`}
              className={`btn-primary ${selected.size < 2 ? "pointer-events-none opacity-50" : ""}`}
              aria-disabled={selected.size < 2}
            >
              对比所选 ({selected.size})
            </Link>
            <button onClick={handleClear} className="btn-secondary">
              清空历史
            </button>
          </div>
        }
      />

      {items.length === 0 ? (
        <EmptyState text="暂无历史记录，先去价值估算器提交一次估值吧。" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-surface-border">
                <th className="th w-10"></th>
                <th className="th">时间</th>
                <th className="th">面积 (sq ft)</th>
                <th className="th">卧室</th>
                <th className="th">卫生间</th>
                <th className="th">建造年份</th>
                <th className="th">地块 (sq ft)</th>
                <th className="th">距市中心 (km)</th>
                <th className="th">学区评分</th>
                <th className="th text-right">预测价格</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr
                  key={r.id}
                  className={`border-b border-surface-border last:border-0 hover:bg-slate-50 ${
                    selected.has(r.id) ? "bg-brand-50/60" : ""
                  }`}
                >
                  <td className="td">
                    <input
                      type="checkbox"
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      aria-label={`选择记录 ${r.id}`}
                    />
                  </td>
                  <td className="td whitespace-nowrap">
                    {new Date(r.created_at).toLocaleString("zh-CN")}
                  </td>
                  <td className="td">{r.features.square_footage}</td>
                  <td className="td">{r.features.bedrooms}</td>
                  <td className="td">{r.features.bathrooms}</td>
                  <td className="td">{r.features.year_built}</td>
                  <td className="td">{r.features.lot_size}</td>
                  <td className="td">{r.features.distance_to_city_center}</td>
                  <td className="td">{r.features.school_rating}</td>
                  <td className="td text-right font-semibold text-brand-600">
                    {fmtMoney(r.predicted_price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
