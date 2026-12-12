import { describe, expect, it, vi } from "vitest";
import { createMpcbRequestScheduler } from "../compliance-dashboard";

describe("createMpcbRequestScheduler", () => {
  it("spaces requests by at least the configured interval", async () => {
    let now = 0;
    const starts: number[] = [];
    const waits: number[] = [];
    const fetcher = vi.fn(async () => {
      starts.push(now);
      return new Response("{}", { status: 200 });
    });
    const sleep = async (milliseconds: number) => {
      waits.push(milliseconds);
      now += milliseconds;
    };
    const request = createMpcbRequestScheduler(
      fetcher,
      60_000,
      () => now,
      sleep,
    );

    await request("https://example.test/first");
    await Promise.all([
      request("https://example.test/second"),
      request("https://example.test/third"),
    ]);

    expect(starts).toEqual([0, 60_000, 120_000]);
    expect(waits).toEqual([60_000, 60_000]);
  });
});
