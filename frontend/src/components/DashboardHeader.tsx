import { Activity, CalendarRange } from "lucide-react";
import { formatDateRange } from "../utils/format";

interface DashboardHeaderProps {
  dateRange: { from: string; to: string } | null;
}

export function DashboardHeader({ dateRange }: DashboardHeaderProps) {
  const range = formatDateRange(dateRange);

  return (
    <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/30">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight text-slate-900">Pulse Analytics</p>
            <p className="text-xs text-slate-500">Service usage dashboard</p>
          </div>
        </div>
        {range && (
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
            <CalendarRange className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {range}
          </div>
        )}
      </div>
    </header>
  );
}
