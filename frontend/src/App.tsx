import { useState } from "react";
import { DataQualityPanel } from "./components/DataQualityPanel";
import { DashboardHeader } from "./components/DashboardHeader";
import { FilterBar } from "./components/FilterBar";
import { ServiceUsageTable } from "./components/ServiceUsageTable";
import { StatsGrid } from "./components/StatsGrid";
import { EmptyState, ErrorState, LoadingState } from "./components/states";
import { UsageTrendChart } from "./components/UsageTrendChart";
import { useUsageData } from "./hooks/useUsageData";

export default function App() {
  const [service, setService] = useState("");
  const { data, loading, error, refetch } = useUsageData(service);

  const hasData =
    data !== null && data.services.length > 0 && data.summary.totalRequests > 0;
  const showSkeleton = loading && data === null;

  return (
    <div className="min-h-screen bg-[radial-gradient(1200px_500px_at_15%_-10%,#eef2ff_0%,transparent_60%)]">
      <DashboardHeader dateRange={data?.meta.dateRange ?? null} />

      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <FilterBar
          service={service}
          services={data?.availableServices ?? []}
          loading={loading}
          onChange={setService}
          onRefresh={refetch}
        />

        {error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : showSkeleton || !data ? (
          <LoadingState />
        ) : !hasData ? (
          <EmptyState canReset={service !== ""} onReset={() => setService("")} />
        ) : (
          <div
            className={`transition-opacity duration-200 ${loading ? "opacity-60" : "opacity-100"}`}
            aria-busy={loading}
          >
            <DataQualityPanel report={data.dataQuality} />
            <StatsGrid summary={data.summary} />
            <UsageTrendChart trend={data.trend} service={data.meta.filter.service} />
            <ServiceUsageTable services={data.services} totalDays={data.trend.length} />

            <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <p>
                Metrics are computed server-side from validated records. Excluded records are
                disclosed in the data quality notice.
              </p>
              <p className="font-mono">GET /api/usage</p>
            </footer>
          </div>
        )}
      </main>
    </div>
  );
}
