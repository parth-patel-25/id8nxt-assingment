import { ChevronDown, RefreshCw } from "lucide-react";

interface FilterBarProps {
  service: string;
  services: string[];
  loading: boolean;
  onChange: (service: string) => void;
  onRefresh: () => void;
}

export function FilterBar({
  service,
  services,
  loading,
  onChange,
  onRefresh,
}: FilterBarProps) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">
          Overview
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Service usage
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Request volume, reliability and cost for the selected reporting window.
        </p>
      </div>

      <div className="flex items-end gap-2.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-500">Filter by service</span>
          <div className="relative">
            <select
              value={service}
              onChange={(event) => onChange(event.target.value)}
              disabled={loading && services.length === 0}
              className="h-10 w-56 appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">All services</option>
              {services.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>
        </label>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh dashboard data"
          title="Refresh data"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-slate-300 hover:text-slate-800 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
