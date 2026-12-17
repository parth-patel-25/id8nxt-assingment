import { AlertTriangle, ChevronDown } from "lucide-react";
import type { DataQualityReport } from "../types/usage";

interface DataQualityPanelProps {
  report: DataQualityReport;
}

export function DataQualityPanel({ report }: DataQualityPanelProps) {
  if (report.issues.length === 0) return null;

  const excluded = report.rawRecordCount - report.validRecordCount;

  return (
    <details className="group mt-6 rounded-2xl border border-amber-200/80 bg-amber-50/70">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3.5 text-sm [&::-webkit-details-marker]:hidden sm:px-6">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="font-semibold text-amber-900">Data quality notice</span>
        <span className="text-amber-800/80">
          {excluded > 0
            ? `${excluded} of ${report.rawRecordCount} raw rows excluded`
            : `${report.rawRecordCount} raw rows`}{" "}
          · {report.validRecordCount} valid rows used
        </span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-amber-800">
          Details
          <ChevronDown
            className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </span>
      </summary>

      <div className="border-t border-amber-200/70 px-5 py-4 text-sm sm:px-6">
        <p className="text-amber-900/80">
          Issues found during dataset inspection are handled explicitly below. Invalid or
          conflicting values are never silently counted in metrics.
        </p>

        <ul className="mt-3 space-y-3">
          {report.issues.map((issue) => (
            <li
              key={issue.type}
              className="rounded-xl bg-white/70 p-3 ring-1 ring-amber-200/60"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-slate-800">{issue.description}</p>
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  {issue.count}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{issue.action}</p>
            </li>
          ))}
        </ul>

        {report.rejectedRecords.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-900/70">
              Rejected rows
            </p>
            <ul className="mt-2 space-y-1.5">
              {report.rejectedRecords.map((rejected) => (
                <li
                  key={rejected.index}
                  className="rounded-lg bg-white/70 px-3 py-2 text-xs text-slate-600 ring-1 ring-amber-200/60"
                >
                  <span className="font-semibold text-slate-800">
                    Record #{rejected.index}
                  </span>{" "}
                  — {rejected.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
