import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { processUsageData } from "../src/services/usageService.js";

const app = createApp();

describe("GET /api/usage (bundled dataset)", () => {
  it("returns cleaned, aggregated data for the 239 valid rows", async () => {
    const response = await request(app).get("/api/usage").expect(200);
    const body = response.body;

    expect(body.meta.rawRecordCount).toBe(241);
    expect(body.meta.validRecordCount).toBe(239);
    expect(body.meta.filter).toEqual({ service: null });
    expect(body.meta.dateRange).toEqual({ from: "2026-10-01", to: "2026-10-30" });

    expect(body.availableServices).toEqual([
      "auth-api",
      "ledger",
      "media-resize",
      "notifications",
      "payments-api",
      "reports",
      "search",
      "web-gateway",
    ]);
    expect(body.services).toHaveLength(8);
    expect(body.trend).toHaveLength(30);

    expect(body.summary.totalRequests).toBe(44_229_319);
    expect(body.summary.totalErrors).toBe(167_518);
    expect(body.summary.totalCostUsd).toBe(16_713.25);
    expect(body.summary.activeDays).toBe(30);
    expect(body.summary.mostUsedService).toMatchObject({
      service: "web-gateway",
      requests: 15_859_181,
    });

    // Services are ordered by request volume, highest first.
    const requestVolumes = body.services.map((service: { requests: number }) => service.requests);
    expect(requestVolumes).toEqual([...requestVolumes].sort((a, b) => b - a));

    const quality = body.dataQuality;
    expect(quality.duplicateRecordsRemoved).toBe(1);
    expect(quality.rejectedRecordCount).toBe(1);
    expect(quality.rejectedRecords[0].index).toBe(151);
    expect(quality.issues.map((issue: { type: string }) => issue.type)).toEqual(
      expect.arrayContaining([
        "duplicate_record",
        "conflicting_record",
        "normalized_service_name",
        "missing_p95",
        "invalid_cost",
        "missing_date",
      ]),
    );
  });

  it("filters summary, table and trend for ?service= while keeping all services selectable", async () => {
    const filtered = await request(app).get("/api/usage?service=web-gateway").expect(200);
    const body = filtered.body;

    expect(body.meta.filter).toEqual({ service: "web-gateway" });
    expect(body.services).toHaveLength(1);
    expect(body.services[0].service).toBe("web-gateway");
    expect(body.summary.totalRequests).toBe(15_859_181);
    expect(body.summary.activeDays).toBe(29);
    expect(body.summary.averageDailyRequests).toBeCloseTo(15_859_181 / 29, 1);
    expect(body.summary.mostUsedService.service).toBe("web-gateway");

    // The missing 2026-10-19 record is returned as a gap, never imputed.
    expect(body.trend).toHaveLength(30);
    expect(body.trend.find((point: { date: string }) => point.date === "2026-10-19")).toMatchObject({
      hasData: false,
      requests: null,
      errors: null,
      costUsd: null,
    });

    expect(body.availableServices).toHaveLength(8);
    expect(body.dataQuality.rawRecordCount).toBe(241);
  });

  it("excludes the negative search cost from search cost totals", async () => {
    const response = await request(app).get("/api/usage?service=search").expect(200);
    const search = response.body.services[0];

    expect(search.requests).toBe(6_930_654);
    expect(search.costUsd).toBe(3314.21);
    expect(search.costExcludedRecords).toBe(1);
    expect(response.body.summary.totalCostUsd).toBe(3314.21);
  });

  it("normalizes the service query case-insensitively and rejects bad input with 400", async () => {
    const normalized = await request(app).get("/api/usage?service=Payments-API").expect(200);
    expect(normalized.body.meta.filter.service).toBe("payments-api");
    expect(normalized.body.services[0].service).toBe("payments-api");

    const unknown = await request(app).get("/api/usage?service=does-not-exist").expect(400);
    expect(unknown.body.error).toContain("Unknown service");
    expect(unknown.body.availableServices).toContain("search");

    const blank = await request(app).get("/api/usage?service=").expect(400);
    expect(blank.body.error).toContain("non-empty");

    const notFound = await request(app).get("/api/unknown").expect(404);
    expect(notFound.body.error).toBe("Route not found.");
  });

  it("returns a zeroed payload for an empty dataset (frontend empty state)", async () => {
    const emptyApp = createApp(processUsageData([]));
    const response = await request(emptyApp).get("/api/usage").expect(200);

    expect(response.body.summary).toMatchObject({
      totalRequests: 0,
      totalErrors: 0,
      averageDailyRequests: 0,
      activeDays: 0,
      mostUsedService: null,
      totalCostUsd: null,
    });
    expect(response.body.services).toEqual([]);
    expect(response.body.trend).toEqual([]);
    expect(response.body.availableServices).toEqual([]);
    expect(response.body.meta.dateRange).toBeNull();
  });
});
