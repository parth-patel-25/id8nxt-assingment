import {
  Activity,
  CalendarDays,
  CircleDollarSign,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { UsageSummary } from "../types/usage";
import { formatCurrency, formatNumber, formatPercent } from "../utils/format";

interface StatCard {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: string;
}

interface StatsGridProps {
  summary: UsageSummary;
}

export function StatsGrid({ summary }: StatsGridProps) {
  const top = summary.mostUsedService;

  const cards: StatCard[] = [
    {
      label: "Total usage",
      value: formatNumber(summary.totalRequests),
      hint: `requests across ${summary.activeDays} active day${summary.activeDays === 1 ? "" : "s"}`,
      icon: Activity,
      tone: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    },
    {
      label: "Most-used service",
      value: top?.service ?? "—",
      hint: top ? `${formatPercent(top.shareOfRequests)} of requests` : "No usage recorded",
      icon: Trophy,
      tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    },
    {
      label: "Avg daily usage",
      value: formatNumber(Math.round(summary.averageDailyRequests)),
      hint: "requests per active day",
      icon: CalendarDays,
      tone: "bg-sky-50 text-sky-600 ring-sky-100",
    },
    {
      label: "Total cost",
      value: summary.totalCostUsd === null ? "—" : formatCurrency(summary.totalCostUsd),
      hint:
        summary.costExcludedRecords > 0
          ? `excludes ${summary.costExcludedRecords} invalid cost value${summary.costExcludedRecords === 1 ? "" : "s"}`
          : "valid cost entries only",
      icon: CircleDollarSign,
      tone: "bg-violet-50 text-violet-600 ring-violet-100",
    },
  ];

  return (
    <section
      aria-label="Key metrics"
      className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_0_rgb(15_23_42_/_0.04),0_12px_32px_-20px_rgb(15_23_42_/_0.25)]"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-slate-500">{card.label}</p>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${card.tone}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p
              className="mt-3 truncate text-[1.7rem] font-semibold leading-none tracking-tight text-slate-900 tabular-nums"
              title={card.value}
            >
              {card.value}
            </p>
            <p className="mt-2 text-xs text-slate-500">{card.hint}</p>
          </article>
        );
      })}
    </section>
  );
}
