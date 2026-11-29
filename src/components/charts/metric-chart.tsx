"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, formatNumber } from "@/lib/utils";

/** Color de serie validado (contraste ≥ 3:1, croma ≥ 0,10 sobre blanco). */
export const SERIES_GREEN = "#2f8a52";
const GRID = "#ece9e2";
const AXIS_TEXT = "#6b7268";

export interface MetricPoint {
  date: string;
  value: number;
}

/**
 * Evolución de una sola métrica (sin leyenda: el título nombra la serie).
 * Línea de 2 px, puntos ≥ 8 px con anillo blanco, rejilla fina y tooltip con cursor.
 */
export function MetricChart({ title, unit, data }: { title: string; unit: string; data: MetricPoint[] }) {
  const last = data.at(-1);
  const first = data[0];
  const delta = last && first && data.length > 1 ? last.value - first.value : null;

  return (
    <figure className="rounded-[var(--radius-card)] border border-sand-200 bg-white p-4">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-ink-soft">{title}</span>
        {last && (
          <span className="text-right">
            <span className="text-lg font-semibold tabular-nums text-ink">{formatNumber(last.value, unit)}</span>
            {delta != null && (
              <span className="ml-2 text-xs tabular-nums text-ink-muted">
                {delta > 0 ? "+" : ""}
                {formatNumber(delta)} desde el inicio
              </span>
            )}
          </span>
        )}
      </figcaption>
      {data.length < 2 ? (
        <p className="py-10 text-center text-sm text-ink-muted">
          {data.length === 0 ? "Sin datos todavía." : "Se necesitan al menos dos mediciones para ver la evolución."}
        </p>
      ) : (
        <div className="h-44" role="img" aria-label={`Evolución de ${title}: de ${formatNumber(first.value, unit)} a ${formatNumber(last!.value, unit)}`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => formatDate(d).replace(/ \d{4}$/, "")}
                tick={{ fontSize: 11, fill: AXIS_TEXT }}
                axisLine={{ stroke: GRID }}
                tickLine={false}
                minTickGap={24}
                padding={{ left: 8, right: 8 }}
              />
              <YAxis
                domain={[(min: number) => Math.floor(min - 0.5), (max: number) => Math.ceil(max + 0.5)]}
                allowDecimals={false}
                tickCount={5}
                tick={{ fontSize: 11, fill: AXIS_TEXT }}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(v: number) => formatNumber(v)}
              />
              <Tooltip
                cursor={{ stroke: "#d3cec2", strokeWidth: 1 }}
                contentStyle={{ borderRadius: 8, border: "1px solid #e5e1d8", fontSize: 12, color: "#1f2a22" }}
                labelFormatter={(d) => formatDate(String(d))}
                formatter={(v) => [formatNumber(Number(v), unit), title]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={SERIES_GREEN}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={{ r: 4, fill: SERIES_GREEN, stroke: "#fff", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: SERIES_GREEN, stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  );
}
