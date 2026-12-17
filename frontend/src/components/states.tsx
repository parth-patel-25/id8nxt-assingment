import { AlertCircle, Inbox, RotateCcw } from "lucide-react";

export function LoadingState() {
  return (
    <div
      className="mt-6 space-y-6"
      role="status"
      aria-live="polite"
      aria-label="Loading dashboard data"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
              <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-100" />
            </div>
            <div className="mt-4 h-8 w-32 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-3 w-28 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
        <div className="mt-2 h-3 w-56 animate-pulse rounded bg-slate-100" />
        <div className="mt-6 h-64 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-9 w-full animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      </div>

      <span className="sr-only">Loading dashboard data…</span>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center"
      role="alert"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">Could not load usage data</h2>
      <p className="mt-1.5 max-w-md text-sm text-slate-500">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-900/10"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

interface EmptyStateProps {
  canReset: boolean;
  onReset: () => void;
}

export function EmptyState({ canReset, onReset }: EmptyStateProps) {
  return (
    <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">No usage data to show</h2>
      <p className="mt-1.5 max-w-md text-sm text-slate-500">
        There are no valid records for the current selection. Try a different service or reset
        the filter.
      </p>
      {canReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-900/10"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Show all services
        </button>
      )}
    </div>
  );
}
