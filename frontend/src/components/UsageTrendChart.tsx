import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendPoint } from "../types/usage";
import {
  formatCompactNumber,
  formatCurrency,
  formatLongDate,
  formatNumber,
  formatShortDate,
} from "../utils/format";

interface UsageTrendChartProps {
  trend: TrendPoint[];
  service: string | null;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TrendPoint }>;
}

function ChartTooltip({ active, payload }: ChartTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="min-w-[190px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur">
      <p className="text-xs font-semibold text-slate-700">{formatLongDate(point.date)}</p>
      {point.hasData ? (
        <dl className="mt-2 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-6">
            <dt className="text-slate-500">Requests</dt>
            <dd className="font-semibold tabular-nums text-slate-900">
              {formatNumber(point.requests ?? 0)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-6">
            <dt className="text-slate-500">Errors</dt>
            <dd className="font-semibold tabular-nums text-slate-900">
              {formatNumber(point.errors ?? 0)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-6">
            <dt className="text-slate-500">Cost</dt>
            <dd className="font-semibold tabular-nums text-slate-900">
              {point.costUsd === null ? "—" : formatCurrency(point.costUsd)}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500">
          No record for this day — not imputed.
        </p>
      )}
    </div>
  );
}

export function UsageTrendChart({ trend, service }: UsageTrendChartProps) {
  const hasGaps = trend.some((point) => !point.hasData);
  const peak = trend.reduce((highest, point) => {
    const requests = point.requests ?? 0;
    return requests > highest ? requests : highest;
  }, 0);

  return (
    <section
      aria-labelledby="trend-heading"
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_0_rgb(15_23_42_/_0.04),0_12px_32px_-20px_rgb(15_23_42_/_0.25)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="trend-heading" className="text-base font-semibold text-slate-900">
            Usage trend
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {service ? (
              <>
                Daily requests for{" "}
                <span className="font-medium text-slate-700">{service}</span>
              </>
            ) : (
              "Daily requests across all services"
            )}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
            Requests
          </span>
          <span>Peak {formatCompactNumber(peak)}</span>
        </div>
      </div>

      <div className="mt-5 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={trend} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="usageFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#64748b", fontSize: 12 }}
              minTickGap={28}
              dy={8}
            />
            <YAxis
              tickFormatter={formatCompactNumber}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#64748b", fontSize: 12 }}
              width={46}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ stroke: "#c7d2fe", strokeWidth: 1, strokeDasharray: "4 4" }}
            />
            <Area
              type="monotone"
              dataKey="requests"
              stroke="#4f46e5"
              strokeWidth={2.25}
              fill="url(#usageFill)"
              connectNulls={false}
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 4, fill: "#4f46e5", stroke: "#ffffff", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {hasGaps && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
          Missing days appear as gaps in the chart and are excluded from averages.
        </p>
      )}
    </section>
  );
}
