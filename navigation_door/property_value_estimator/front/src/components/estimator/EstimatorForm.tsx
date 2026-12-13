"use client";

import { useEffect, useMemo, useState } from "react";
import { estimatorApi, ApiError } from "@portal/shared/api";
import type { FieldMeta, HouseFeatures, Prediction } from "@portal/shared/types";
import { Spinner } from "@portal/shared/ui";

type FormValues = Record<keyof HouseFeatures, string>;
type FormErrors = Partial<Record<keyof HouseFeatures, string>>;

/** 后端字段元数据兜底（接口不可用时也可渲染表单）。 */
const FALLBACK_FIELDS: FieldMeta[] = [
  { name: "square_footage", label: "建筑面积 (sq ft)", type: "number", min: 0, exclusiveMin: true, example: 2200, description: "房屋室内建筑面积，必须大于 0" },
  { name: "bedrooms", label: "卧室数", type: "integer", min: 1, example: 4, description: "卧室数量，至少为 1" },
  { name: "bathrooms", label: "卫生间数", type: "number", min: 0, example: 2.5, description: "卫生间数量，可以为 0.5 的倍数" },
  { name: "year_built", label: "建造年份", type: "integer", min: 1800, max: 2100, example: 2008, description: "房屋建造年份（1800 - 2100）" },
  { name: "lot_size", label: "地块面积 (sq ft)", type: "number", min: 0, exclusiveMin: true, example: 9600, description: "地块总面积，必须大于 0" },
  { name: "distance_to_city_center", label: "距市中心 (km)", type: "number", min: 0, example: 7.0, description: "到市中心的距离，不能为负" },
  { name: "school_rating", label: "学校评分 (0-10)", type: "number", min: 0, max: 10, example: 8.8, description: "周边学校综合评分（0 - 10）" },
];

/** 客户端校验：规则与后端 HouseFeatures 契约一致。 */
function validateField(meta: FieldMeta, raw: string): string | null {
  if (raw.trim() === "") return "该字段为必填项";
  const value = Number(raw);
  if (Number.isNaN(value)) return "请输入有效数字";
  if (!Number.isFinite(value)) return "数值不能为无穷大";
  if (meta.type === "integer" && !Number.isInteger(value))
    return "请输入整数";
  if (meta.min !== undefined) {
    if (meta.exclusiveMin && value <= meta.min)
      return `必须大于 ${meta.min}`;
    if (!meta.exclusiveMin && value < meta.min)
      return `不能小于 ${meta.min}`;
  }
  if (meta.max !== undefined && value > meta.max)
    return `不能大于 ${meta.max}`;
  return null;
}

export function EstimatorForm({
  onResult,
  submitText = "获取估值",
}: {
  onResult?: (p: Prediction) => void;
  submitText?: string;
}) {
  const [fields, setFields] = useState<FieldMeta[]>(FALLBACK_FIELDS);
  const [values, setValues] = useState<FormValues>(() =>
    Object.fromEntries(
      FALLBACK_FIELDS.map((f) => [f.name, String(f.example)])
    ) as FormValues
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Prediction | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // 尝试从后端拉取字段元数据（失败则使用兜底）
  useEffect(() => {
    estimatorApi
      .fields()
      .then((r) => setFields(r.fields))
      .catch(() => {})
      .finally(() => setLoadingMeta(false));
  }, []);

  const parsed = useMemo(() => {
    const out = {} as HouseFeatures;
    for (const f of fields) out[f.name] = Number(values[f.name]);
    return out;
  }, [fields, values]);

  function handleChange(name: keyof HouseFeatures, raw: string) {
    setValues((v) => ({ ...v, [name]: raw }));
    // 输入时即时校验
    const meta = fields.find((f) => f.name === name);
    if (meta) {
      const err = validateField(meta, raw);
      setErrors((e) => ({ ...e, [name]: err ?? undefined }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // 提交前全量校验
    const nextErrors: FormErrors = {};
    for (const f of fields) {
      const err = validateField(f, values[f.name] ?? "");
      if (err) nextErrors[f.name] = err;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setServerError(null);
    try {
      const prediction = await estimatorApi.predict(parsed);
      setResult(prediction);
      onResult?.(prediction);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(`${err.message}（${err.code}）`);
      } else {
        setServerError("提交失败，请稍后重试。");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingMeta) return <Spinner text="加载表单…" />;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((meta) => (
          <div key={meta.name}>
            <label className="label" htmlFor={meta.name}>
              {meta.label}
            </label>
            <input
              id={meta.name}
              type="number"
              step={meta.type === "integer" ? 1 : "any"}
              className={`input ${errors[meta.name] ? "input-error" : ""}`}
              value={values[meta.name] ?? ""}
              placeholder={String(meta.example)}
              onChange={(e) => handleChange(meta.name, e.target.value)}
              aria-invalid={Boolean(errors[meta.name])}
            />
            {errors[meta.name] ? (
              <p className="error-text">{errors[meta.name]}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-400">{meta.description}</p>
            )}
          </div>
        ))}
      </div>

      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
        {submitting ? "估值中…" : submitText}
      </button>

      {result && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
          <p className="text-xs font-medium text-accent-600">模型估值结果</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {new Intl.NumberFormat("zh-CN", {
              style: "currency",
              currency: result.currency,
              maximumFractionDigits: 0,
            }).format(result.predicted_price)}
          </p>
          {result.model_version && (
            <p className="mt-1 text-xs text-slate-400">
              模型版本: {result.model_version}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
