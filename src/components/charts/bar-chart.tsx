"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SERIES_GREEN } from "./metric-chart";

/** Columnas de una sola serie: ≤ 24 px, extremo redondeado 4 px, base recta. */
export function MonthlyBars({ data, label }: { data: Array<{ month: string; value: number }>; label: string }) {
  return (
    <div className="h-48" role="img" aria-label={`${label}: ${data.map((d) => `${d.month} ${d.value}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="#ececef" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9b9ba4" }} axisLine={{ stroke: "#ececef" }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#9b9ba4" }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "#f2f2f4" }}
            contentStyle={{ borderRadius: 8, border: "1px solid #e6e6e9", fontSize: 12, color: "#141417" }}
            formatter={(v) => [String(v), label]}
          />
          <Bar dataKey="value" fill={SERIES_GREEN} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
