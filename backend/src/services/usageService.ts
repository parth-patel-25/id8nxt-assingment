import type {
  DataQualityIssue,
  ProcessedDataset,
  RejectedRecord,
  ServiceUsage,
  TrendPoint,
  UsageRecord,
  UsageResponse,
  UsageSummary,
} from "../types/usage.js";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function mean(values: number[]): number {
  return values.length > 0 ? sum(values) / values.length : 0;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isSameRecord(a: UsageRecord, b: UsageRecord): boolean {
  return (
    a.requests === b.requests &&
    a.errors === b.errors &&
    a.p95Ms === b.p95Ms &&
    a.costUsd === b.costUsd
  );
}

function formatIndexes(indexes: number[]): string {
  return indexes.map((index) => `#${index}`).join(", ");
}

interface AcceptedRecord {
  record: UsageRecord;
  index: number;
}

/**
 * Validates, normalizes, de-duplicates and aggregates raw dataset records.
 * Pure function: never mutates its input.
 *
 * Safety rules:
 * - structurally invalid rows are rejected and reported, never counted
 * - exact duplicates are removed (first occurrence wins)
 * - same-key rows with different values are rejected as conflicts
 * - missing p95_ms is tolerated but excluded from latency averages
 * - negative / non-numeric cost is treated as missing (null) and disclosed
 */
export function processUsageData(input: unknown): ProcessedDataset {
  if (!Array.isArray(input)) {
    throw new Error("Usage dataset must be an array of records.");
  }

  const rawRecordCount = input.length;
  const records: UsageRecord[] = [];
  const rejectedRecords: RejectedRecord[] = [];
  const byKey = new Map<string, AcceptedRecord>();

  const invalidRecordIndexes: number[] = [];
  const conflictingIndexes: number[] = [];
  const duplicateIndexes: number[] = [];
  const missingP95Indexes: number[] = [];
  const invalidCostIndexes: number[] = [];
  const normalizedNames = new Map<string, { canonical: string; count: number }>();

  const rejectInvalid = (index: number, reason: string, raw: unknown): void => {
    invalidRecordIndexes.push(index);
    rejectedRecords.push({ index, reason, record: raw });
  };

  input.forEach((raw, index) => {
    if (!isObject(raw)) {
      rejectInvalid(index, "Record is not an object.", raw);
      return;
    }

    const date = raw.date;
    if (!isValidIsoDate(date)) {
      rejectInvalid(index, "Invalid or missing date (expected YYYY-MM-DD).", raw);
      return;
    }

    if (typeof raw.service !== "string" || raw.service.trim() === "") {
      rejectInvalid(index, "Missing or invalid service name.", raw);
      return;
    }

    if (typeof raw.region !== "string" || raw.region.trim() === "") {
      rejectInvalid(index, "Missing or invalid region.", raw);
      return;
    }

    if (!isNonNegativeInteger(raw.requests)) {
      rejectInvalid(index, "requests must be a non-negative integer.", raw);
      return;
    }

    if (!isNonNegativeInteger(raw.errors)) {
      rejectInvalid(index, "errors must be a non-negative integer.", raw);
      return;
    }

    if (raw.errors > raw.requests) {
      rejectInvalid(index, "errors cannot exceed requests.", raw);
      return;
    }

    let p95Ms: number | null = null;
    let missingP95 = false;
    const rawP95 = raw.p95_ms;
    if (rawP95 === null || rawP95 === undefined) {
      missingP95 = true;
    } else if (isPositiveNumber(rawP95)) {
      p95Ms = roundTo(rawP95, 1);
    } else {
      rejectInvalid(index, "p95_ms must be a positive number when provided.", raw);
      return;
    }

    let costUsd: number | null = null;
    let costIsInvalid = true;
    const rawCost = raw.cost_usd;
    if (typeof rawCost === "number" && Number.isFinite(rawCost) && rawCost >= 0) {
      costUsd = roundTo(rawCost, 2);
      costIsInvalid = false;
    }

    const originalService = raw.service.trim();
    const service = originalService.toLowerCase();
    if (service !== originalService) {
      const existingName = normalizedNames.get(originalService);
      if (existingName) existingName.count += 1;
      else normalizedNames.set(originalService, { canonical: service, count: 1 });
    }

    const region = raw.region.trim();
    const record: UsageRecord = {
      date,
      service,
      region,
      requests: raw.requests,
      errors: raw.errors,
      p95Ms,
      costUsd,
    };

    const key = `${date}|${service}|${region}`;
    const existing = byKey.get(key);
    if (existing) {
      if (isSameRecord(existing.record, record)) {
        duplicateIndexes.push(index);
      } else {
        conflictingIndexes.push(index);
        rejectedRecords.push({
          index,
          reason: `Conflicting values for ${date} / ${service} / ${region}; record #${existing.index} was kept.`,
          record: raw,
        });
      }
      return;
    }

    byKey.set(key, { record, index });
    records.push(record);

    if (missingP95) missingP95Indexes.push(index);
    if (costIsInvalid) invalidCostIndexes.push(index);
  });

  const dates = [...new Set(records.map((record) => record.date))].sort();
  const services = [...new Set(records.map((record) => record.service))].sort();

  const issues: DataQualityIssue[] = [];

  if (invalidRecordIndexes.length > 0) {
    issues.push({
      type: "invalid_record",
      count: invalidRecordIndexes.length,
      description: `${invalidRecordIndexes.length} record(s) failed validation (record ${formatIndexes(invalidRecordIndexes)}).`,
      action: "Excluded from all metrics; reasons are listed in rejectedRecords.",
      recordIndexes: invalidRecordIndexes,
    });
  }

  if (normalizedNames.size > 0) {
    const mappings = [...normalizedNames.entries()]
      .map(([original, info]) => `"${original}" → "${info.canonical}" (${info.count})`)
      .join(", ");
    const normalizedCount = [...normalizedNames.values()].reduce(
      (total, info) => total + info.count,
      0,
    );
    issues.push({
      type: "normalized_service_name",
      count: normalizedCount,
      description: `Service name letter case was inconsistent: ${mappings}.`,
      action: "Normalized to lowercase before aggregation so one service is not split into multiple series.",
      recordIndexes: [],
    });
  }

  if (conflictingIndexes.length > 0) {
    issues.push({
      type: "conflicting_record",
      count: conflictingIndexes.length,
      description: `${conflictingIndexes.length} record(s) reused an existing date/service/region key with different values (record ${formatIndexes(conflictingIndexes)}).`,
      action: "Excluded the conflicting record(s) and kept the first valid record for that key; rejected rows are listed in rejectedRecords.",
      recordIndexes: conflictingIndexes,
    });
  }

  if (duplicateIndexes.length > 0) {
    issues.push({
      type: "duplicate_record",
      count: duplicateIndexes.length,
      description: `${duplicateIndexes.length} exact duplicate record(s) repeated an existing date/service/region key (record ${formatIndexes(duplicateIndexes)}).`,
      action: "Removed duplicates and kept the first occurrence so usage is not double counted.",
      recordIndexes: duplicateIndexes,
    });
  }

  if (missingP95Indexes.length > 0) {
    issues.push({
      type: "missing_p95",
      count: missingP95Indexes.length,
      description: `${missingP95Indexes.length} record(s) have no p95_ms value (record ${formatIndexes(missingP95Indexes)}).`,
      action: "Records are kept for request, error and cost metrics but excluded from latency averages.",
      recordIndexes: missingP95Indexes,
    });
  }

  if (invalidCostIndexes.length > 0) {
    issues.push({
      type: "invalid_cost",
      count: invalidCostIndexes.length,
      description: `${invalidCostIndexes.length} record(s) have a missing, non-numeric or negative cost_usd value (record ${formatIndexes(invalidCostIndexes)}).`,
      action: "Records are kept for usage metrics but the invalid cost is excluded from cost totals.",
      recordIndexes: invalidCostIndexes,
    });
  }

  const missingDates: string[] = [];
  for (const service of services) {
    const serviceDates = new Set(
      records.filter((record) => record.service === service).map((record) => record.date),
    );
    for (const date of dates) {
      if (!serviceDates.has(date)) {
        missingDates.push(`${service} has no record for ${date}`);
      }
    }
  }

  if (missingDates.length > 0) {
    issues.push({
      type: "missing_date",
      count: missingDates.length,
      description: `${missingDates.join("; ")}.`,
      action: "Missing days are not imputed: they appear as gaps in the trend and are excluded from active-day averages.",
      recordIndexes: [],
    });
  }

  return {
    records,
    services,
    dates,
    dataQuality: {
      rawRecordCount,
      validRecordCount: records.length,
      duplicateRecordsRemoved: duplicateIndexes.length,
      rejectedRecordCount: invalidRecordIndexes.length + conflictingIndexes.length,
      issues,
      rejectedRecords,
    },
  };
}

interface ServiceAccumulator {
  service: string;
  regions: Set<string>;
  requests: number;
  errors: number;
  costs: number[];
  p95Values: number[];
  dates: Set<string>;
  missingP95Records: number;
  costExcludedRecords: number;
}

function summarizeByService(records: UsageRecord[], totalRequests: number): ServiceUsage[] {
  const groups = new Map<string, ServiceAccumulator>();

  for (const record of records) {
    let group = groups.get(record.service);
    if (!group) {
      group = {
        service: record.service,
        regions: new Set<string>(),
        requests: 0,
        errors: 0,
        costs: [],
        p95Values: [],
        dates: new Set<string>(),
        missingP95Records: 0,
        costExcludedRecords: 0,
      };
      groups.set(record.service, group);
    }

    group.regions.add(record.region);
    group.requests += record.requests;
    group.errors += record.errors;
    group.dates.add(record.date);

    if (record.p95Ms === null) group.missingP95Records += 1;
    else group.p95Values.push(record.p95Ms);

    if (record.costUsd === null) group.costExcludedRecords += 1;
    else group.costs.push(record.costUsd);
  }

  return [...groups.values()]
    .map(
      (group): ServiceUsage => ({
        service: group.service,
        region: [...group.regions].sort().join(", "),
        requests: group.requests,
        errors: group.errors,
        errorRate: group.requests > 0 ? group.errors / group.requests : 0,
        averageP95Ms: group.p95Values.length > 0 ? roundTo(mean(group.p95Values), 1) : null,
        costUsd: group.costs.length > 0 ? roundTo(sum(group.costs), 2) : null,
        activeDays: group.dates.size,
        shareOfRequests: totalRequests > 0 ? group.requests / totalRequests : 0,
        missingP95Records: group.missingP95Records,
        costExcludedRecords: group.costExcludedRecords,
      }),
    )
    .sort((a, b) => b.requests - a.requests || a.service.localeCompare(b.service));
}

/**
 * Builds the dashboard payload for an optional canonical service filter.
 * When a service has no record for a dataset date, that trend point is
 * returned with `hasData: false` and null metrics instead of being imputed.
 */
export function buildUsageResponse(
  dataset: ProcessedDataset,
  serviceFilter: string | null = null,
): UsageResponse {
  const scopedRecords = serviceFilter
    ? dataset.records.filter((record) => record.service === serviceFilter)
    : dataset.records;

  const activeDays = new Set(scopedRecords.map((record) => record.date)).size;
  const totalRequests = sum(scopedRecords.map((record) => record.requests));
  const totalErrors = sum(scopedRecords.map((record) => record.errors));

  const validCosts = scopedRecords
    .map((record) => record.costUsd)
    .filter((cost): cost is number => cost !== null);
  const costExcludedRecords = scopedRecords.filter((record) => record.costUsd === null).length;
  const missingP95Records = scopedRecords.filter((record) => record.p95Ms === null).length;

  const services = summarizeByService(scopedRecords, totalRequests);
  const topService = services[0] ?? null;

  const summary: UsageSummary = {
    totalRequests,
    totalErrors,
    errorRate: totalRequests > 0 ? totalErrors / totalRequests : 0,
    averageDailyRequests: activeDays > 0 ? roundTo(totalRequests / activeDays, 2) : 0,
    activeDays,
    mostUsedService: topService
      ? {
          service: topService.service,
          requests: topService.requests,
          shareOfRequests: topService.shareOfRequests,
        }
      : null,
    totalCostUsd: validCosts.length > 0 ? roundTo(sum(validCosts), 2) : null,
    costExcludedRecords,
    missingP95Records,
  };

  const recordsByDate = new Map<string, UsageRecord[]>();
  for (const record of scopedRecords) {
    const bucket = recordsByDate.get(record.date);
    if (bucket) bucket.push(record);
    else recordsByDate.set(record.date, [record]);
  }

  const trend: TrendPoint[] = dataset.dates.map((date) => {
    const dayRecords = recordsByDate.get(date);
    if (!dayRecords || dayRecords.length === 0) {
      return { date, requests: null, errors: null, costUsd: null, hasData: false };
    }

    const dayCosts = dayRecords
      .map((record) => record.costUsd)
      .filter((cost): cost is number => cost !== null);

    return {
      date,
      requests: sum(dayRecords.map((record) => record.requests)),
      errors: sum(dayRecords.map((record) => record.errors)),
      costUsd: dayCosts.length > 0 ? roundTo(sum(dayCosts), 2) : null,
      hasData: true,
    };
  });

  const firstDate = dataset.dates[0];
  const lastDate = dataset.dates[dataset.dates.length - 1];

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      dateRange: firstDate && lastDate ? { from: firstDate, to: lastDate } : null,
      rawRecordCount: dataset.dataQuality.rawRecordCount,
      validRecordCount: dataset.dataQuality.validRecordCount,
      filter: { service: serviceFilter },
    },
    summary,
    services,
    trend,
    availableServices: dataset.services,
    dataQuality: dataset.dataQuality,
  };
}
