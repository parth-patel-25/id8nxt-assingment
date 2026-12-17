# Service Usage Dashboard

Full-stack take-home assignment: a React + Vite + TypeScript frontend, an Express + TypeScript API, Tailwind CSS for styling and Recharts for the usage trend chart.

The API serves a cleaned, validated and aggregated view of `backend/data/service-usage.json`. Data quality issues found in the raw dataset are handled explicitly, reported in every API response (`dataQuality`) and surfaced in the UI.

## Preview

![Dashboard](docs/dashboard.png)

Filtered to `web-gateway` with the data quality panel expanded — the missing `2026-10-19` record appears as a real gap and the active-day count drops to 29:

![Filtered dashboard](docs/dashboard-filtered.png)

---

## Quick start

**Prerequisites:** Node.js `>= 20.19` (tested on Node 26.7 / npm 11.19).

From the repository root, one command installs all workspaces and starts both servers:

```bash
npm run dev
```

- API: <http://localhost:4000/api/usage>
- Dashboard: <http://localhost:5173> (Vite proxies `/api` to the API on port 4000)

Other root scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Installs workspaces, then runs API + web dev servers together |
| `npm install` | Installs all workspace dependencies only |
| `npm test` | Runs the backend test suite (Vitest) |
| `npm run typecheck` | Type-checks backend and frontend |
| `npm run build` | Compiles backend to `backend/dist`, builds frontend to `frontend/dist` |

If the backend is started with a different `PORT`, update the proxy target in `frontend/vite.config.ts`.

---

## Architecture

```
.
├── package.json                  # npm workspaces + root scripts (dev, test, build)
├── README.md
├── backend
│   ├── data/service-usage.json   # unchanged copy of the provided dataset
│   ├── src
│   │   ├── index.ts              # server bootstrap (loads dataset, fails fast)
│   │   ├── app.ts                # express app, CORS, health, 404 + error handlers
│   │   ├── data/loadDataset.ts   # reads JSON once, caches processed dataset
│   │   ├── routes/usage.ts       # GET /api/usage, query validation only
│   │   ├── services/usageService.ts  # pure validation/normalisation/dedup/aggregation
│   │   └── types/usage.ts        # API + dataset types
│   └── tests
│       ├── usageService.test.ts  # processing logic tests
│       └── usageApi.test.ts      # HTTP/API tests (supertest)
└── frontend
    ├── vite.config.ts            # React + Tailwind plugins, /api proxy
    └── src
        ├── App.tsx               # page shell + loading/empty/error/content switch
        ├── api/usage.ts          # typed fetch wrapper with error handling
        ├── hooks/useUsageData.ts # loading/error/data state, abort on filter change
        ├── components/           # FilterBar, StatsGrid, UsageTrendChart, table, ...
        ├── utils/format.ts       # number/currency/percent/date formatters
        └── types/usage.ts        # mirrors the API contract
```

**Request flow**

1. `loadDataset()` reads the JSON file once and calls `processUsageData()` (pure function).
2. `processUsageData()` validates every raw row, normalises service names, de-duplicates, rejects conflicts/invalid rows and records a `dataQuality` report.
3. `GET /api/usage` validates the optional `service` query parameter, then `buildUsageResponse()` computes summary metrics, per-service aggregates and the daily trend for the requested scope.
4. The React app fetches `/api/usage` (or `/api/usage?service=...`), renders the dashboard, and re-fetches when the dropdown changes. Each fetch is abortable, and the UI renders skeleton, empty and error states.

Data processing is fully separated from routing. The route module only validates query parameters and returns JSON.

---

## API

### `GET /api/usage`

Optional query parameter: `service` — service name, case-insensitive (e.g. `web-gateway`, `Payments-API`). Omit for all services.

Response shape (abridged):

```jsonc
{
  "meta": {
    "generatedAt": "2026-12-17T...",
    "dateRange": { "from": "2026-10-01", "to": "2026-10-30" },
    "rawRecordCount": 241,
    "validRecordCount": 239,
    "filter": { "service": null }
  },
  "summary": {
    "totalRequests": 44229319,
    "totalErrors": 167518,
    "errorRate": 0.003787,
    "averageDailyRequests": 1474310.63,
    "activeDays": 30,
    "mostUsedService": { "service": "web-gateway", "requests": 15859181, "shareOfRequests": 0.3586 },
    "totalCostUsd": 16713.25,
    "costExcludedRecords": 1,
    "missingP95Records": 2
  },
  "services": [
    {
      "service": "web-gateway",
      "region": "ap-south-1",
      "requests": 15859181,
      "errors": 16013,
      "errorRate": 0.00101,
      "averageP95Ms": 44.9,
      "costUsd": 3838.46,
      "activeDays": 29,
      "shareOfRequests": 0.3586,
      "missingP95Records": 0,
      "costExcludedRecords": 0
    }
  ],
  "trend": [
    { "date": "2026-10-01", "requests": 1683950, "errors": 5292, "costUsd": 636.58, "hasData": true }
  ],
  "availableServices": ["auth-api", "ledger", "media-resize", "notifications", "payments-api", "reports", "search", "web-gateway"],
  "dataQuality": {
    "rawRecordCount": 241,
    "validRecordCount": 239,
    "duplicateRecordsRemoved": 1,
    "rejectedRecordCount": 1,
    "issues": [
      { "type": "conflicting_record", "count": 1, "description": "...", "action": "...", "recordIndexes": [151] }
    ],
    "rejectedRecords": [
      { "index": 151, "reason": "Conflicting values for 2026-10-19 / payments-api / ap-south-1; record #146 was kept.", "record": { } }
    ]
  }
}
```

Errors:

| Status | When | Body |
|---|---|---|
| `400` | `service` is blank, repeated, or not a known service | `{ "error": "...", "availableServices": [...] }` |
| `404` | Unknown route | `{ "error": "Route not found." }` |
| `500` | Unexpected server/dataset failure | `{ "error": "Internal server error." }` |

`GET /api/health` returns `{ "status": "ok" }`.

---

## Metric definitions

| Metric | Definition |
|---|---|
| **Total usage** (`summary.totalRequests`) | Sum of `requests` over valid records in the selected scope |
| **Most-used service** | Service with the highest total `requests` in scope; card shows its share of scoped requests |
| **Avg daily usage** | `totalRequests / activeDays`, where `activeDays` = distinct dates with at least one valid record in scope |
| **Error rate** | `errors / requests` |
| **Avg p95** | Arithmetic mean of daily `p95_ms` values that are present (missing values excluded) |
| **Cost** | Sum of valid `cost_usd` values; rows with invalid/negative cost contribute usage but no cost |
| **Trend** | One point per date in the dataset's date range. If a filtered service has no record on a date, the point is `{ hasData: false, requests: null, errors: null, costUsd: null }` — rendered as a gap, never imputed |
| **Share of requests** | Service requests ÷ total requests in scope |

When a single service is selected, summary metrics and the table describe only that service; `availableServices` always lists all services so the dropdown stays complete.

---

## Dataset inspection & data quality

The provided dataset (`/home/parth-patel/Downloads/service-usage.json`) is a JSON array of **241 records** with the fields `date`, `service`, `region`, `requests`, `errors`, `p95_ms`, `cost_usd`. It covers **2026-10-01 → 2026-10-30** (30 days), 8 services and 4 regions; each service stays in one region. No fields were invented.

Raw file checksum (`sha256`): `b819e48538d09905f4a7a8b7c9cafab2da390ae0dc642480c698ec87220412c3`. The copy in `backend/data/` is byte-identical to the provided file and is never modified.

### Issues found and how they are handled

Record indexes are zero-based positions in the original JSON array and match `dataQuality.rejectedRecords[].index` / `issues[].recordIndexes`.

| # | Issue in the dataset | Records affected | Handling | Why this is safe |
|---|---|---|---|---|
| 1 | **Exact duplicate**: `2026-10-12 / payments-api / ap-south-1` appears twice with identical values (`92895` requests, `280` errors, `167 ms`, `$92.04`) | `#89` (kept), `#90` (removed) | Removed duplicate; first occurrence kept | Prevents double-counting 92,895 requests, 280 errors and $92.04 |
| 2 | **Case inconsistency + conflicting row**: `2026-10-19` has a row labelled `Payments-API` (`588035` requests, `737` errors, `46 ms`, `$147.03`). Lowercasing the name makes it collide with the existing `payments-api` row that day (`95398` requests, `445` errors, `183 ms`, `$96.98`) | `#151` | Normalised service names to lowercase; because the normalised key collides with different values, the conflicting row is **rejected** and listed in `rejectedRecords`. The original `payments-api` row is kept | Merging or summing these rows would corrupt `payments-api` metrics; silently dropping without disclosure would hide the anomaly. The row is excluded from all metrics and clearly reported |
| 3 | **Missing date**: `web-gateway` has no record for `2026-10-19` (29 of 30 days). Notably, the rejected `Payments-API` row's volume/latency/cost profile closely resembles `web-gateway`, so it may be a mislabelled `web-gateway` row | `web-gateway`, `2026-10-19` | **Not imputed and not reassigned.** Returned as `hasData: false` trend gap; `web-gateway` averages over 29 active days | Guessing the intended service would invent data. The dashboard shows the gap and `Active days 29 / 30` |
| 4 | **Missing `p95_ms`**: `p95_ms: null` | `#37` (`media-resize`, 2026-10-05), `#113` (`auth-api`, 2026-10-15) | Rows kept for requests/errors/cost; excluded from `averageP95Ms` (computed from 29 values instead of 30); marked with `*` in the table | No fake latency is substituted; request and cost totals stay complete |
| 5 | **Negative cost**: `cost_usd: -130.28` | `#66` (`search`, 2026-10-09) | Row kept for usage metrics; cost treated as invalid (`null`) and excluded from cost totals; disclosed in summary (`costExcludedRecords: 1`) and UI | Prevents a negative cost from silently reducing totals; does not throw away valid usage data |
| 6 | **Numeric representation**: three `cost_usd` values are integers (`20`, `38`, `49`) while the rest are floats | `#132`, `#164`, `#237` | Parsed as numbers, rounded to 2 decimals for aggregation | Not an error — recorded here for completeness |

Checks that passed without findings: all dates are valid ISO `YYYY-MM-DD`, every record has the same seven fields, `requests`/`errors` are non-negative integers, `errors` never exceeds `requests`, no missing `service` or `region`, regions are constant per service.

### Result after cleaning

- **241 raw rows → 239 valid rows**: 1 duplicate removed, 1 conflicting row rejected.
- **Total usage:** `44,229,319` requests · **167,518** errors (`0.38%`)
- **Most-used service:** `web-gateway` — `15,859,181` requests (`35.86%`), 29 active days
- **Total valid cost:** `$16,713.25` (excludes the one negative value)
- **Avg daily usage (all services):** `1,474,310.63` requests/day over 30 active days

### Data assumptions

1. A record is uniquely identified by `date + service + region`. Service names are canonicalised with `trim().toLowerCase()`.
2. A duplicate with identical metrics is redundant and dropped; a duplicate key with different metrics is a conflict and the later record is rejected. The first occurrence always wins.
3. All dates and currency values are interpreted as given (ISO `YYYY-MM-DD`, USD). Formatting uses `en-US` and UTC so output is deterministic.
4. `averageDailyRequests` uses **active days** (days with a valid record in scope) as the denominator. With all services this is 30 days; for `web-gateway` it is 29 days because `2026-10-19` is missing.
5. The raw dataset is validated at load time. A non-array JSON payload or unreadable file aborts startup (`index.ts` exits with an error) rather than serving unreliable numbers.
6. The rejected `Payments-API` row is **not** reassigned to `web-gateway`; the resemblance is documented as an observation only.

---

## Testing

```bash
npm test
```

9 tests across two files (Vitest + Supertest):

**`backend/tests/usageService.test.ts`** — pure processing logic:
- exact duplicates are removed and case-normalised conflicts are rejected without double counting; issues and rejected indexes are recorded
- structurally invalid records (`requests < 0`, `errors > requests`, invalid date, negative latency, non-object) are rejected; missing `p95_ms` is excluded from latency averages; negative cost is excluded from cost totals while usage is kept
- missing days become `null` trend gaps and do not inflate active-day averages; services are ranked by request volume
- a non-array dataset throws

**`backend/tests/usageApi.test.ts`** — API behaviour against the real bundled dataset:
- `GET /api/usage` returns 239 valid rows, 8 services, 30 trend points, exact totals and the expected data-quality findings and rejected record `#151`
- `?service=web-gateway` scopes summary/table/trend, returns the `2026-10-19` gap as `hasData: false`, keeps 29 active days and all 8 selectable services
- `?service=search` excludes the negative cost (`$3314.21`, 1 excluded cost)
- service filtering is case-insensitive (`Payments-API` → `payments-api`); unknown/blank values return `400`; unknown routes return `404`
- an empty dataset returns a zeroed payload (backs the frontend empty state)

---

## Frontend behaviour

- **Metrics cards:** total usage, most-used service (with share), average daily usage, total valid cost.
- **Service filter:** native accessible `<select>`; changing it re-fetches `/api/usage?service=...`; previous content dims while loading and a refresh button re-requests current data.
- **Trend chart:** Recharts area chart of daily requests; custom tooltip shows requests, errors and cost; days without a record render as a real gap (no interpolation) with a note when the selected service has gaps.
- **Service breakdown table:** requests, share, errors, error rate badge, average p95, cost, active days / dataset days; `*` marks metrics that exclude invalid/missing source values.
- **Data quality notice:** expandable panel listing every issue, its action and rejected rows, so users can see exactly what was excluded.
- **States:** animated skeleton on first load, error card with retry, empty state with filter reset when a selection has no valid records.

---

## Design decisions & scope

- **Server-side filtering** keeps a single source of truth for metrics, makes the API directly testable, and keeps the frontend thin.
- **Pure processing module** takes `unknown` input and returns typed, cleaned data; it has no Express or filesystem dependency, which is why it is easy to test.
- **Dataset loaded once and cached** in memory — no database is needed for a single-file dataset.
- **No extra features beyond the brief**: no auth, database, date-range picker, export or dark mode.
- Tailwind CSS v4 is used through `@tailwindcss/vite`; Recharts 3 renders the trend chart; Lucide provides icons.
