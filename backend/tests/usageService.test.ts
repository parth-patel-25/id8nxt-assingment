import { describe, expect, it } from "vitest";
import { buildUsageResponse, processUsageData } from "../src/services/usageService.js";

const base = {
  date: "2026-10-01",
  service: "auth-api",
  region: "ap-south-1",
  requests: 100,
  errors: 2,
  p95_ms: 50,
  cost_usd: 10,
};

function raw(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...base, ...overrides };
}

describe("processUsageData", () => {
  it("removes exact duplicates and rejects case-normalized conflicts without double counting", () => {
    const dataset = processUsageData([
      raw(),
      raw(),
      raw({ service: "Auth-API", requests: 999, cost_usd: 99 }),
    ]);

    expect(dataset.records).toHaveLength(1);
    expect(dataset.records[0]?.requests).toBe(100);
    expect(dataset.records[0]?.service).toBe("auth-api");

    const quality = dataset.dataQuality;
    expect(quality.rawRecordCount).toBe(3);
    expect(quality.validRecordCount).toBe(1);
    expect(quality.duplicateRecordsRemoved).toBe(1);
    expect(quality.rejectedRecordCount).toBe(1);
    expect(quality.rejectedRecords).toHaveLength(1);
    expect(quality.rejectedRecords[0]?.index).toBe(2);

    const issueTypes = quality.issues.map((issue) => issue.type);
    expect(issueTypes).toEqual(
      expect.arrayContaining([
        "duplicate_record",
        "conflicting_record",
        "normalized_service_name",
      ]),
    );

    const response = buildUsageResponse(dataset);
    expect(response.summary.totalRequests).toBe(100);
    expect(response.services[0]?.requests).toBe(100);
  });

  it("rejects structurally invalid records and excludes missing latency / negative cost from aggregates", () => {
    const dataset = processUsageData([
      raw({ date: "2026-10-01", p95_ms: null, cost_usd: 10 }),
      raw({ date: "2026-10-02", p95_ms: 100, cost_usd: -5 }),
      raw({ date: "2026-10-03", requests: -1 }),
      raw({ date: "2026-10-04", requests: 10, errors: 11 }),
      raw({ date: "2026-13-01" }),
      raw({ date: "2026-10-05", p95_ms: -3 }),
      "not-an-object",
    ]);

    const quality = dataset.dataQuality;
    expect(quality.validRecordCount).toBe(2);
    expect(quality.rejectedRecordCount).toBe(5);
    expect(quality.rejectedRecords.map((entry) => entry.index)).toEqual([2, 3, 4, 5, 6]);

    const issueTypes = quality.issues.map((issue) => issue.type);
    expect(issueTypes).toEqual(
      expect.arrayContaining(["invalid_record", "missing_p95", "invalid_cost"]),
    );

    const response = buildUsageResponse(dataset);
    expect(response.summary.totalRequests).toBe(200);
    expect(response.summary.totalErrors).toBe(4);
    expect(response.summary.totalCostUsd).toBe(10);
    expect(response.summary.costExcludedRecords).toBe(1);
    expect(response.summary.missingP95Records).toBe(1);
    expect(response.summary.activeDays).toBe(2);
    expect(response.summary.averageDailyRequests).toBe(100);

    const service = response.services[0];
    expect(service?.requests).toBe(200);
    expect(service?.costUsd).toBe(10);
    expect(service?.costExcludedRecords).toBe(1);
    expect(service?.missingP95Records).toBe(1);
    // Only the valid p95 (100) contributes; the null row is excluded.
    expect(service?.averageP95Ms).toBe(100);
    // The record with negative cost keeps its requests but contributes no cost.
    expect(service?.activeDays).toBe(2);
  });

  it("shows missing days as trend gaps and averages over active days only", () => {
    const dataset = processUsageData([
      raw({ date: "2026-10-01", service: "web-gateway", requests: 300 }),
      raw({ date: "2026-10-01", service: "auth-api", requests: 100 }),
      raw({ date: "2026-10-02", service: "auth-api", requests: 400 }),
      raw({ date: "2026-10-03", service: "web-gateway", requests: 500 }),
      raw({ date: "2026-10-03", service: "auth-api", requests: 600 }),
    ]);

    const filtered = buildUsageResponse(dataset, "web-gateway");
    expect(filtered.trend.map((point) => point.requests)).toEqual([300, null, 500]);
    expect(filtered.trend[1]).toMatchObject({ date: "2026-10-02", hasData: false });
    expect(filtered.summary.activeDays).toBe(2);
    expect(filtered.summary.averageDailyRequests).toBe(400);
    expect(filtered.availableServices).toEqual(["auth-api", "web-gateway"]);

    const missingDateIssue = filtered.dataQuality.issues.find(
      (issue) => issue.type === "missing_date",
    );
    expect(missingDateIssue?.count).toBe(1);
    expect(missingDateIssue?.description).toContain("web-gateway has no record for 2026-10-02");

    const all = buildUsageResponse(dataset);
    expect(all.trend.map((point) => point.requests)).toEqual([400, 400, 1100]);
    expect(all.summary.totalRequests).toBe(1900);
    expect(all.summary.mostUsedService?.service).toBe("auth-api");
  });

  it("throws when the dataset is not an array", () => {
    expect(() => processUsageData({ records: [] })).toThrow(
      "Usage dataset must be an array of records.",
    );
  });
});
