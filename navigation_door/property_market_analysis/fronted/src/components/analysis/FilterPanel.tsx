"use client";

import type { MarketFilter } from "@portal/shared/types";

/** 市场筛选面板：价格区间 / 卧室数 / 距离 / 学区评分。 */
export function FilterPanel({
  value,
  onChange,
  onReset,
}: {
  value: MarketFilter;
  onChange: (next: MarketFilter) => void;
  onReset: () => void;
}) {
  function num(name: keyof MarketFilter, raw: string) {
    const v = raw.trim() === "" ? undefined : Number(raw);
    onChange({ ...value, [name]: v });
  }

  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">筛选条件</h2>
        <button onClick={onReset} className="text-xs text-brand-600 hover:underline">
          重置
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div>
          <label className="label">最低价格</label>
          <input
            type="number"
            className="input"
            placeholder="如 300000"
            value={value.minPrice ?? ""}
            onChange={(e) => num("minPrice", e.target.value)}
          />
        </div>
        <div>
          <label className="label">最高价格</label>
          <input
            type="number"
            className="input"
            placeholder="如 800000"
            value={value.maxPrice ?? ""}
            onChange={(e) => num("maxPrice", e.target.value)}
          />
        </div>
        <div>
          <label className="label">最少卧室</label>
          <input
            type="number"
            className="input"
            placeholder="如 2"
            value={value.minBedrooms ?? ""}
            onChange={(e) => num("minBedrooms", e.target.value)}
          />
        </div>
        <div>
          <label className="label">最多卧室</label>
          <input
            type="number"
            className="input"
            placeholder="如 4"
            value={value.maxBedrooms ?? ""}
            onChange={(e) => num("maxBedrooms", e.target.value)}
          />
        </div>
        <div>
          <label className="label">最远距离 (km)</label>
          <input
            type="number"
            className="input"
            placeholder="如 15"
            value={value.maxDistance ?? ""}
            onChange={(e) => num("maxDistance", e.target.value)}
          />
        </div>
        <div>
          <label className="label">最低学区评分</label>
          <input
            type="number"
            className="input"
            placeholder="如 7"
            value={value.minSchoolRating ?? ""}
            onChange={(e) => num("minSchoolRating", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
