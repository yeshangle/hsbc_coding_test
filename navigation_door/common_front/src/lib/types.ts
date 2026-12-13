/** 与后端契约对齐的类型定义（两个应用共享）。 */

/** 房屋特征 —— 与模型服务 / 两个后端的入参契约一致。 */
export interface HouseFeatures {
  square_footage: number;
  bedrooms: number;
  bathrooms: number;
  year_built: number;
  lot_size: number;
  distance_to_city_center: number;
  school_rating: number;
}

/** 字段元数据（Python 后端 /api/fields 返回），驱动表单渲染与客户端校验。 */
export interface FieldMeta {
  name: keyof HouseFeatures;
  label: string;
  type: "number" | "integer";
  min?: number;
  max?: number;
  exclusiveMin?: boolean;
  example: number;
  description: string;
}

export interface Prediction {
  id: string;
  features: HouseFeatures;
  predicted_price: number;
  currency: string;
  model_version: string | null;
  created_at: string;
  label?: string | null;
}

export interface HistoryResponse {
  total: number;
  items: Prediction[];
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: { field: string; message: string; type?: string }[] | null;
}

/* ---------- 市场分析（Java 后端） ---------- */

export interface House {
  id: number;
  squareFootage: number;
  bedrooms: number;
  bathrooms: number;
  yearBuilt: number;
  lotSize: number;
  distanceToCityCenter: number;
  schoolRating: number;
  price: number;
}

export interface PriceBucket {
  range: string;
  count: number;
}

export interface MarketSummary {
  totalCount: number;
  avgPrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  avgPricePerSqft: number;
  avgSquareFootage: number;
  avgBedrooms: number;
  avgBathrooms: number;
  avgSchoolRating: number;
  avgDistanceToCityCenter: number;
  avgYearBuilt: number;
  priceDistribution: PriceBucket[];
}

export interface SegmentStat {
  segment: string;
  count: number;
  avgPrice: number;
  medianPrice: number;
  avgPricePerSqft: number;
  avgSquareFootage: number;
  avgSchoolRating: number;
}

export interface PagedResponse<T> {
  total: number;
  page: number;
  size: number;
  items: T[];
}

export interface WhatIfResponse {
  baselinePrice: number;
  varyField: string;
  points: { value: number; predictedPrice: number; deltaVsBaseline: number }[];
}

export interface MarketFilter {
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  maxBedrooms?: number;
  maxDistance?: number;
  minSchoolRating?: number;
}
