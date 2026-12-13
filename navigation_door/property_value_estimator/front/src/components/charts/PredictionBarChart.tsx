"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtMoney } from "@portal/shared/ui";

/** 预测结果柱状图：横轴为记录序号，纵轴为预测价格。 */
export function PredictionBarChart({
  data,
}: {
  data: { name: string; price: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
        <YAxis
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => `${Math.round(v / 10000)}万`}
        />
        <Tooltip
          formatter={(value) => [fmtMoney(Number(value)), "预测价格"]}
        />
        <Bar dataKey="price" fill="#3b5bdb" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
