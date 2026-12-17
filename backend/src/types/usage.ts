export interface UsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costUsd: number | null;
}

export type DataQualityIssueType =
  | "duplicate_record"
  | "conflicting_record"
  | "normalized_service_name"
  | "missing_p95"
  | "invalid_cost"
  | "missing_date"
  | "invalid_record";

export interface DataQualityIssue {
  type: DataQualityIssueType;
  count: number;
  description: string;
  action: string;
  recordIndexes: number[];
}

export interface RejectedRecord {
  index: number;
  reason: string;
  record: unknown;
}

export interface DataQualityReport {
  rawRecordCount: number;
  validRecordCount: number;
  duplicateRecordsRemoved: number;
  rejectedRecordCount: number;
  issues: DataQualityIssue[];
  rejectedRecords: RejectedRecord[];
}

export interface ProcessedDataset {
  records: UsageRecord[];
  services: string[];
  dates: string[];
  dataQuality: DataQualityReport;
}

export interface ServiceUsage {
  service: string;
  region: string;
  requests: number;
  errors: number;
  errorRate: number;
  averageP95Ms: number | null;
  costUsd: number | null;
  activeDays: number;
  shareOfRequests: number;
  missingP95Records: number;
  costExcludedRecords: number;
}

export interface UsageSummary {
  totalRequests: number;
  totalErrors: number;
  errorRate: number;
  averageDailyRequests: number;
  activeDays: number;
  mostUsedService: {
    service: string;
    requests: number;
    shareOfRequests: number;
  } | null;
  totalCostUsd: number | null;
  costExcludedRecords: number;
  missingP95Records: number;
}

export interface TrendPoint {
  date: string;
  requests: number | null;
  errors: number | null;
  costUsd: number | null;
  hasData: boolean;
}

export interface UsageResponse {
  meta: {
    generatedAt: string;
    dateRange: { from: string; to: string } | null;
    rawRecordCount: number;
    validRecordCount: number;
    filter: { service: string | null };
  };
  summary: UsageSummary;
  services: ServiceUsage[];
  trend: TrendPoint[];
  availableServices: string[];
  dataQuality: DataQualityReport;
}
