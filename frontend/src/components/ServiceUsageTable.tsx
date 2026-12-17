import type { ServiceUsage } from "../types/usage";
import {
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
} from "../utils/format";

interface ServiceUsageTableProps {
  services: ServiceUsage[];
  totalDays: number;
}

function errorRateClasses(errorRate: number): string {
  if (errorRate >= 0.03) return "bg-rose-50 text-rose-700 ring-rose-600/15";
  if (errorRate >= 0.01) return "bg-amber-50 text-amber-700 ring-amber-600/15";
  return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
}

export function ServiceUsageTable({ services, totalDays }: ServiceUsageTableProps) {
  const hasExclusions = services.some(
    (service) => service.missingP95Records > 0 || service.costExcludedRecords > 0,
  );

  return (
    <section
      aria-labelledby="table-heading"
      className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgb(15_23_42_/_0.04),0_12px_32px_-20px_rgb(15_23_42_/_0.25)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
        <div>
          <h2 id="table-heading" className="text-base font-semibold text-slate-900">
            Service breakdown
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {services.length === 1 ? "Selected service" : "All services"} aggregated across{" "}
            {totalDays} days.
          </p>
        </div>
        <p className="text-xs text-slate-400">Sorted by request volume</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <caption className="sr-only">
            Usage, reliability and cost metrics by service
          </caption>
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-xs uppercase tracking-wider text-slate-500">
              <th scope="col" className="px-5 py-3 font-semibold sm:px-6">
                Service
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Requests
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Share
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Errors
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Error rate
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Avg p95
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Cost (USD)
              </th>
              <th scope="col" className="px-5 py-3 text-right font-semibold sm:px-6">
                Active days
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {services.map((service) => (
              <tr key={service.service} className="transition-colors hover:bg-slate-50/70">
                <td className="px-5 py-4 sm:px-6">
                  <div className="font-medium text-slate-900">{service.service}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{service.region}</div>
                </td>
                <td className="px-4 py-4 text-right font-medium tabular-nums text-slate-900">
                  {formatNumber(service.requests)}
                </td>
                <td className="px-4 py-4 text-right tabular-nums text-slate-600">
                  {formatPercent(service.shareOfRequests)}
                </td>
                <td className="px-4 py-4 text-right tabular-nums text-slate-700">
                  {formatNumber(service.errors)}
                </td>
                <td className="px-4 py-4 text-right">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset ${errorRateClasses(service.errorRate)}`}
                  >
                    {formatPercent(service.errorRate)}
                  </span>
                </td>
                <td
                  className="px-4 py-4 text-right tabular-nums text-slate-700"
                  title={
                    service.missingP95Records > 0
                      ? `${service.missingP95Records} record(s) without p95 excluded`
                      : undefined
                  }
                >
                  {formatLatency(service.averageP95Ms)}
                  {service.missingP95Records > 0 && (
                    <span className="ml-1 text-xs text-amber-600">*</span>
                  )}
                </td>
                <td
                  className="px-4 py-4 text-right tabular-nums text-slate-700"
                  title={
                    service.costExcludedRecords > 0
                      ? `${service.costExcludedRecords} record(s) with invalid cost excluded`
                      : undefined
                  }
                >
                  {service.costUsd === null ? "—" : formatCurrency(service.costUsd)}
                  {service.costExcludedRecords > 0 && (
                    <span className="ml-1 text-xs text-amber-600">*</span>
                  )}
                </td>
                <td className="px-5 py-4 text-right tabular-nums sm:px-6">
                  <span
                    className={
                      service.activeDays < totalDays
                        ? "font-medium text-amber-600"
                        : "text-slate-700"
                    }
                  >
                    {service.activeDays}
                  </span>
                  <span className="text-slate-400"> / {totalDays}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hasExclusions && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500 sm:px-6">
          <span className="font-medium text-amber-600">*</span> Excludes records with missing or
          invalid values. See the data quality notice above for details.
        </div>
      )}
    </section>
  );
}
