"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { analysisApi, ApiError } from "@portal/shared/api";
import type { House, MarketFilter, PagedResponse } from "@portal/shared/types";
import { FilterPanel } from "@/components/analysis/FilterPanel";
import {
  EmptyState,
  ErrorBox,
  PageHeader,
  Spinner,
  fmtMoney,
} from "@portal/shared/ui";

type SortKey = keyof House & string;

const COLUMNS: { key: SortKey; label: string; sortable: boolean }[] = [
  { key: "id", label: "ID", sortable: false },
  { key: "price", label: "价格", sortable: true },
  { key: "squareFootage", label: "面积 (sq ft)", sortable: true },
  { key: "bedrooms", label: "卧室", sortable: true },
  { key: "bathrooms", label: "卫生间", sortable: true },
  { key: "yearBuilt", label: "建造年份", sortable: true },
  { key: "lotSize", label: "地块 (sq ft)", sortable: true },
  { key: "distanceToCityCenter", label: "距市中心 (km)", sortable: true },
  { key: "schoolRating", label: "学区评分", sortable: true },
];

const FILTER_LABELS: Record<keyof MarketFilter, string> = {
  minPrice: "价格 ≥",
  maxPrice: "价格 ≤",
  minBedrooms: "卧室 ≥",
  maxBedrooms: "卧室 ≤",
  maxDistance: "距离 ≤",
  minSchoolRating: "学区 ≥",
};

/** 排序指示：非排序列置灰双箭头，激活时显示方向。 */
function SortIcon({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
  if (!active) return <span className="text-slate-300">↕</span>;
  return <span className="text-brand-600">{dir === "asc" ? "↑" : "↓"}</span>;
}

/**
 * 数据与导出页：支持排序 / 筛选 / 分页的响应式数据表格。
 * - 桌面端：完整表格（表头吸顶、点击表头排序）
 * - 移动端：自动切换为卡片列表
 * - 激活的筛选条件以标签形式展示，可单独移除
 * - 导出 CSV（后端生成，与筛选一致）与 PDF（前端生成，含全部筛选结果）
 */
export default function DataPage() {
  const [filter, setFilter] = useState<MarketFilter>({});
  const [sortBy, setSortBy] = useState<SortKey>("price");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [data, setData] = useState<PagedResponse<House> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      setData(await analysisApi.data(page, size, sortBy, sortDir, filter));
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "无法加载数据，请确认 Java 后端已启动 (localhost:8080)。"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, size, sortBy, sortDir, filter]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    setPage(0); // 筛选变化回到第一页
  }, [filter]);

  function handleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir("desc");
    }
  }

  // 激活的筛选条件标签
  const activeFilters = useMemo(
    () =>
      (Object.entries(filter) as [keyof MarketFilter, number][]).filter(
        ([, v]) => v !== undefined && v !== null && !Number.isNaN(v)
      ),
    [filter]
  );

  function removeFilter(key: keyof MarketFilter) {
    setFilter((f) => ({ ...f, [key]: undefined }));
  }

  function exportCsv() {
    window.open(analysisApi.exportCsvUrl(filter), "_blank");
  }

  /** PDF：拉取全部筛选结果（每页 100，上限 500 条）后生成。 */
  async function exportPdf() {
    setExporting(true);
    try {
      const all: House[] = [];
      let p = 0;
      for (;;) {
        const resp = await analysisApi.data(p, 100, sortBy, sortDir, filter);
        all.push(...resp.items);
        if (all.length >= resp.total || all.length >= 500 || resp.items.length === 0)
          break;
        p += 1;
      }

      const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const doc = new JsPDF();
      doc.setFontSize(14);
      doc.text("Housing Market Data Export", 14, 16);
      doc.setFontSize(9);
      doc.text(
        `Filters: ${JSON.stringify(filter)} | Sort: ${sortBy} ${sortDir} | Rows: ${all.length}`,
        14,
        22
      );
      autoTable(doc, {
        startY: 26,
        head: [
          ["ID", "Price", "SqFt", "Bed", "Bath", "Year", "Lot", "Dist(km)", "School"],
        ],
        body: all.map((h) => [
          h.id,
          Math.round(h.price),
          h.squareFootage,
          h.bedrooms,
          h.bathrooms,
          h.yearBuilt,
          h.lotSize,
          h.distanceToCityCenter,
          h.schoolRating,
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 91, 219] },
      });
      doc.save("housing_market.pdf");
    } finally {
      setExporting(false);
    }
  }

  const totalPages = data ? Math.max(Math.ceil(data.total / data.size), 1) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="数据浏览与导出"
        description="全量住房数据：点击表头排序，筛选条件即时生效，支持分页浏览与 CSV / PDF 导出。"
        actions={
          <div className="flex gap-2">
            <button onClick={exportCsv} className="btn-secondary">
              导出 CSV
            </button>
            <button
              onClick={exportPdf}
              className="btn-primary"
              disabled={!data || exporting}
            >
              {exporting ? "生成中…" : "导出 PDF"}
            </button>
          </div>
        }
      />

      <FilterPanel
        value={filter}
        onChange={setFilter}
        onReset={() => setFilter({})}
      />

      {/* 激活筛选条件标签 */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">当前筛选：</span>
          {activeFilters.map(([key, v]) => (
            <button
              key={key}
              onClick={() => removeFilter(key)}
              className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-100"
              title="点击移除此条件"
            >
              {FILTER_LABELS[key]} {v}
              <span aria-hidden>×</span>
            </button>
          ))}
          <button
            onClick={() => setFilter({})}
            className="text-xs text-slate-400 underline hover:text-brand-600"
          >
            全部清除
          </button>
        </div>
      )}

      {loading && !data ? (
        <Spinner text="加载数据…" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState text="当前筛选条件下没有数据。" />
      ) : (
        <div
          className={`transition-opacity ${refreshing ? "pointer-events-none opacity-60" : ""}`}
        >
          {/* ===== 桌面端：完整表格 ===== */}
          <div className="card hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {COLUMNS.map((col) => (
                      <th
                        key={col.key}
                        className="th whitespace-nowrap border-b border-surface-border bg-surface"
                      >
                        {col.sortable ? (
                          <button
                            onClick={() => handleSort(col.key)}
                            className="inline-flex items-center gap-1 hover:text-brand-600"
                            aria-sort={
                              sortBy === col.key
                                ? sortDir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                          >
                            {col.label}
                            <SortIcon active={sortBy === col.key} dir={sortDir} />
                          </button>
                        ) : (
                          col.label
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((h) => (
                    <tr
                      key={h.id}
                      className="border-b border-surface-border last:border-0 hover:bg-slate-50"
                    >
                      <td className="td">{h.id}</td>
                      <td className="td font-medium text-brand-600">
                        {fmtMoney(h.price)}
                      </td>
                      <td className="td">{h.squareFootage}</td>
                      <td className="td">{h.bedrooms}</td>
                      <td className="td">{h.bathrooms}</td>
                      <td className="td">{h.yearBuilt}</td>
                      <td className="td">{h.lotSize}</td>
                      <td className="td">{h.distanceToCityCenter}</td>
                      <td className="td">{h.schoolRating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ===== 移动端：卡片列表 ===== */}
          <div className="space-y-3 md:hidden">
            {/* 移动端排序选择 */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">排序：</label>
              <select
                className="input w-auto py-1 text-xs"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
              >
                {COLUMNS.filter((c) => c.sortable).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                className="btn-secondary px-3 py-1 text-xs"
                onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
              >
                {sortDir === "asc" ? "升序 ↑" : "降序 ↓"}
              </button>
            </div>

            {data.items.map((h) => (
              <div key={h.id} className="card p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-400">#{h.id}</span>
                  <span className="text-lg font-bold text-brand-600">
                    {fmtMoney(h.price)}
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-x-2 gap-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-slate-400">面积</dt>
                    <dd>{h.squareFootage} sqft</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">卧室</dt>
                    <dd>{h.bedrooms}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">卫生间</dt>
                    <dd>{h.bathrooms}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">年份</dt>
                    <dd>{h.yearBuilt}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">距市中心</dt>
                    <dd>{h.distanceToCityCenter} km</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">学区</dt>
                    <dd>{h.schoolRating}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          {/* 分页 */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              共 {data.total} 条 · 第 {page + 1} / {totalPages} 页
              {refreshing && " · 刷新中…"}
            </p>
            <div className="flex items-center gap-2">
              <select
                className="input w-auto py-1 text-xs"
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setPage(0);
                }}
              >
                {[10, 20, 50, 100].map((s) => (
                  <option key={s} value={s}>
                    每页 {s} 条
                  </option>
                ))}
              </select>
              <button
                className="btn-secondary px-3 py-1 text-xs"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                上一页
              </button>
              <button
                className="btn-secondary px-3 py-1 text-xs"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                下一页
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
