"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { estimatorApi, ApiError } from "@portal/shared/api";
import type { Prediction } from "@portal/shared/types";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  Spinner,
  fmtMoney,
} from "@portal/shared/ui";

const FEATURES: { key: keyof Prediction["features"]; label: string }[] = [
  { key: "square_footage", label: "建筑面积 (sq ft)" },
  { key: "bedrooms", label: "卧室数" },
  { key: "bathrooms", label: "卫生间数" },
  { key: "year_built", label: "建造年份" },
  { key: "lot_size", label: "地块面积 (sq ft)" },
  { key: "distance_to_city_center", label: "距市中心 (km)" },
  { key: "school_rating", label: "学区评分" },
];

const COLORS = ["#3b5bdb", "#0ca678", "#f59f00", "#e64980"];
const MAX_SELECT = 4;

/** 历史记录选择器：勾选 2-4 条记录进行对比。 */
function HistoryPicker({
  initialSelected,
  onCompare,
}: {
  initialSelected: string[];
  onCompare: (ids: string[]) => void;
}) {
  const [items, setItems] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(
    new Set(initialSelected)
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await estimatorApi.history(100);
      setItems(r.items);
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
      else if (next.size < MAX_SELECT) next.add(id);
      return next;
    });
  }

  if (loading) return <Spinner text="加载历史记录…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (items.length < 2) {
    return (
      <EmptyState text="至少需要 2 条历史记录才能对比。请先到价值估算器提交几次估值。" />
    );
  }

  const count = selected.size;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          从历史记录中勾选 <strong>2 - {MAX_SELECT}</strong> 套房产进行对比：
          <span className="ml-1 font-medium text-brand-600">已选 {count} 套</span>
        </p>
        <button
          className="btn-primary"
          disabled={count < 2}
          onClick={() => onCompare([...selected])}
        >
          开始对比 ({count})
        </button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-surface-border">
              <th className="th w-10"></th>
              <th className="th">时间</th>
              <th className="th">面积 (sq ft)</th>
              <th className="th">卧室</th>
              <th className="th">建造年份</th>
              <th className="th">距市中心 (km)</th>
              <th className="th">学区评分</th>
              <th className="th text-right">预测价格</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => {
              const checked = selected.has(r.id);
              return (
                <tr
                  key={r.id}
                  onClick={() => toggle(r.id)}
                  className={`cursor-pointer border-b border-surface-border last:border-0 hover:bg-slate-50 ${
                    checked ? "bg-brand-50/60" : ""
                  }`}
                >
                  <td className="td">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(r.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`选择记录 ${r.id}`}
                    />
                  </td>
                  <td className="td whitespace-nowrap">
                    {new Date(r.created_at).toLocaleString("zh-CN")}
                  </td>
                  <td className="td">{r.features.square_footage}</td>
                  <td className="td">{r.features.bedrooms}</td>
                  <td className="td">{r.features.year_built}</td>
                  <td className="td">{r.features.distance_to_city_center}</td>
                  <td className="td">{r.features.school_rating}</td>
                  <td className="td text-right font-semibold text-brand-600">
                    {fmtMoney(r.predicted_price)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 对比结果视图：并排表格 + 图表。 */
function CompareResult({
  ids,
  onReselect,
}: {
  ids: string[];
  onReselect: () => void;
}) {
  const [items, setItems] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await estimatorApi.compare(ids));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "加载对比数据失败。");
    } finally {
      setLoading(false);
    }
  }, [ids]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner text="加载对比数据…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (items.length < 2) {
    return (
      <div className="space-y-4">
        <EmptyState text="未找到足够的对比记录，请重新选择。" />
        <button onClick={onReselect} className="btn-secondary">
          重新选择
        </button>
      </div>
    );
  }

  const priceChartData = items.map((p, i) => ({
    name: `房产 ${i + 1}`,
    price: p.predicted_price,
  }));
  const featureChartData = FEATURES.map((f) => {
    const row: Record<string, string | number> = { feature: f.label };
    items.forEach((p, i) => {
      row[`房产 ${i + 1}`] = p.features[f.key];
    });
    return row;
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button onClick={onReselect} className="btn-secondary">
          重新选择房产
        </button>
      </div>

      {/* 并排对比表格 */}
      <div className="card overflow-x-auto">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          特征并排对比
        </h2>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-surface-border">
              <th className="th">特征</th>
              {items.map((_, i) => (
                <th key={i} className="th text-right">
                  <span
                    className="mr-1 inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}
                  />
                  房产 {i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FEATURES.map((f) => (
              <tr
                key={f.key}
                className="border-b border-surface-border last:border-0"
              >
                <td className="td font-medium">{f.label}</td>
                {items.map((p, i) => (
                  <td key={i} className="td text-right">
                    {p.features[f.key]}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-brand-50/50">
              <td className="td font-semibold">预测价格</td>
              {items.map((p, i) => (
                <td
                  key={i}
                  className="td text-right text-base font-bold"
                  style={{ color: COLORS[i % COLORS.length] }}
                >
                  {fmtMoney(p.predicted_price)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* 价格对比图 + 特征差异图 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            估值对比
          </h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={priceChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis
                tick={{ fontSize: 12 }}
                tickFormatter={(v: number) => `${Math.round(v / 10000)}万`}
              />
              <Tooltip formatter={(v) => [fmtMoney(Number(v)), "预测价格"]} />
              <Bar dataKey="price" fill="#3b5bdb" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            特征差异
          </h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={featureChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="feature" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              {items.map((_, i) => (
                <Bar
                  key={i}
                  dataKey={`房产 ${i + 1}`}
                  fill={COLORS[i % COLORS.length]}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function CompareContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const idsParam = (searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const [ids, setIds] = useState<string[]>(idsParam);

  function handleCompare(nextIds: string[]) {
    setIds(nextIds);
    router.replace(`/compare?ids=${nextIds.join(",")}`);
  }

  function handleReselect() {
    router.replace("/compare");
    setIds([]);
  }

  return ids.length >= 2 ? (
    <CompareResult ids={ids} onReselect={handleReselect} />
  ) : (
    <HistoryPicker initialSelected={ids} onCompare={handleCompare} />
  );
}

/** 对比视图：从历史记录中自选 2-4 套房产并排分析。 */
export default function ComparePage() {
  return (
    <div>
      <PageHeader
        title="对比分析"
        description="从历史记录中选取想要对比的房产（2-4 套），并排分析特征差异与估值结果。"
        actions={
          <Link href="/history" className="btn-secondary">
            返回历史记录
          </Link>
        }
      />
      <Suspense fallback={<Spinner text="加载对比数据…" />}>
        <CompareContent />
      </Suspense>
    </div>
  );
}
