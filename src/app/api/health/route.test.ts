import { afterEach, describe, expect, it, vi } from "vitest";

const { getDbMock } = vi.hoisted(() => ({ getDbMock: vi.fn() }));
vi.mock("@/lib/db", () => ({ getDb: getDbMock }));

import { GET } from "./route";

describe("GET /api/health", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports record and enrichment counts", async () => {
    getDbMock.mockReturnValue({
      select: () => ({
        from: async () => [
          {
            recordsTotal: 1369,
            recordsEnriched: 842,
            lastEnrichmentRun: new Date("2026-12-15T10:00:00.000Z"),
          },
        ],
      }),
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      db: "degraded",
      records_total: 1369,
      records_enriched: 842,
      last_enrichment_run: "2026-12-15T10:00:00.000Z",
    });
  });

  it("reports database failures without returning success-shaped counts", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    getDbMock.mockImplementation(() => {
      throw new Error("database unavailable");
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({
      db: "down",
      records_total: null,
      records_enriched: null,
      last_enrichment_run: null,
    });
    expect(consoleError).toHaveBeenCalled();
  });
});
