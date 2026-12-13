/**
 * 统一 API 客户端（两个前端应用共用）。
 * 每个前端把同源 /backend/* 代理到自己的后端：
 *   估算器前端  -> Python (localhost:8000)
 *   市场分析前端 -> Java   (localhost:8080)
 */

import type {
  ApiErrorBody,
  FieldMeta,
  HistoryResponse,
  House,
  HouseFeatures,
  MarketFilter,
  MarketSummary,
  PagedResponse,
  Prediction,
  SegmentStat,
  WhatIfResponse,
} from "./types";

const ESTIMATOR = "/backend";
const ANALYSIS = "/backend";

/** 统一错误对象，携带后端返回的结构化错误信息。 */
export class ApiError extends Error {
  code: string;
  details?: ApiErrorBody["details"];
  status: number;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.code = body.code;
    this.details = body.details;
    this.status = status;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiError(0, {
      code: "NETWORK_ERROR",
      message: "无法连接后端服务，请确认服务已启动。",
    });
  }

  if (!resp.ok) {
    let body: ApiErrorBody;
    try {
      const payload = await resp.json();
      body = (payload.detail ?? payload) as ApiErrorBody;
    } catch {
      body = { code: "HTTP_ERROR", message: `请求失败 (HTTP ${resp.status})` };
    }
    throw new ApiError(resp.status, body);
  }
  return resp.json() as Promise<T>;
}

/* ---------- 应用一：房产价值估算器（Python） ---------- */

export const estimatorApi = {
  fields: () => request<{ fields: FieldMeta[] }>(`${ESTIMATOR}/api/fields`),

  predict: (features: HouseFeatures) =>
    request<Prediction>(`${ESTIMATOR}/api/predict`, {
      method: "POST",
      body: JSON.stringify(features),
    }),

  predictBatch: (items: HouseFeatures[]) =>
    request<Prediction[]>(`${ESTIMATOR}/api/predict/batch`, {
      method: "POST",
      body: JSON.stringify({ items }),
    }),

  history: (limit = 100, offset = 0) =>
    request<HistoryResponse>(`${ESTIMATOR}/api/history?limit=${limit}&offset=${offset}`),

  clearHistory: () =>
    request<{ removed: number }>(`${ESTIMATOR}/api/history`, { method: "DELETE" }),

  compare: (ids: string[]) =>
    request<Prediction[]>(`${ESTIMATOR}/api/history/compare`, {
      method: "POST",
      body: JSON.stringify(ids),
    }),

  health: () =>
    request<{ status: string; model_server: string; model_server_url: string }>(
      `${ESTIMATOR}/health`
    ),
};

/* ---------- 应用二：房产市场分析（Java） ---------- */

function filterQuery(filter: MarketFilter): string {
  const params = new URLSearchParams();
  Object.entries(filter).forEach(([k, v]) => {
    if (v !== undefined && v !== null && !Number.isNaN(v)) params.set(k, String(v));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const analysisApi = {
  summary: (filter: MarketFilter = {}) =>
    request<MarketSummary>(`${ANALYSIS}/api/market/summary${filterQuery(filter)}`),

  segments: (dimension: string, filter: MarketFilter = {}) =>
    request<SegmentStat[]>(
      `${ANALYSIS}/api/market/segments?dimension=${dimension}${filterQuery(filter).replace("?", "&")}`
        .replace(/&$/, "")
    ),

  data: (
    page: number,
    size: number,
    sortBy: string,
    sortDir: "asc" | "desc",
    filter: MarketFilter = {}
  ) =>
    request<PagedResponse<House>>(
      `${ANALYSIS}/api/market/data?page=${page}&size=${size}&sortBy=${sortBy}&sortDir=${sortDir}` +
        filterQuery(filter).replace("?", "&")
    ),

  whatIf: (baseline: HouseFeatures, varyField: string, varyValues?: number[]) =>
    request<WhatIfResponse>(`${ANALYSIS}/api/market/what-if`, {
      method: "POST",
      body: JSON.stringify({ baseline, varyField, varyValues }),
    }),

  exportCsvUrl: (filter: MarketFilter = {}) =>
    `${ANALYSIS}/api/market/export/csv${filterQuery(filter)}`,
};
