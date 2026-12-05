import { afterEach, describe, expect, it, vi } from "vitest";
import { getLoadRecords, getPingRecords } from "@/services/api";

const now = Date.parse("2026-12-06T04:00:00Z");
const startMs = Date.parse("2026-12-03T08:00:00Z");
const window = { startMs, endMs: startMs + 3_600_000 };
const seconds = (ms: number) => ms / 1_000;
const jsonResponse = (payload: unknown) => new Response(JSON.stringify(payload), { status: 200 });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("absolute history windows", () => {
  it.each(["load", "ping"] as const)("fetches enough lookback and filters both boundaries for %s", async (series) => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    const times = [startMs - 1_000, startMs, startMs + 1_800_000, window.endMs, now];
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      step: 300,
      metrics: times.map((ts) => ({ ts: seconds(ts), cpu: 7 })),
      ping: times.map((ts) => ({ task_id: 2, ts: seconds(ts), latency: 20, loss: 2 })),
      probes: { 2: "Cloudflare" },
      loss: { 2: 72 },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const result = series === "load"
      ? await getLoadRecords("51", 1, { window })
      : await getPingRecords("51", 1, { window });

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/nodes/51/metrics?hours=68&points=1440&series=${series === "load" ? "metrics" : "ping"}`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(result.records.map((point) => point.time)).toEqual([seconds(startMs), seconds(startMs + 1_800_000)]);
    expect(result).toMatchObject({ count: 2, rangeStartMs: startMs, rangeEndMs: window.endMs, intervalSeconds: 300 });
    if ("tasks" in result) {
      expect(result.windowLoss).toBeUndefined();
      expect(result.stats).toBeUndefined();
      expect(result.tasks[0]?.loss).toBe(0);
      expect(result.records[0]?.loss).toBe(2);
    }
  });

  it.each(["load", "ping"] as const)("keeps the selected range and real coarse step for empty %s slices", async (series) => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => jsonResponse({
      step: 21_600,
      metrics: [{ ts: seconds(startMs - 7_200_000), cpu: 7 }],
      ping: [{ task_id: 2, ts: seconds(startMs - 7_200_000), latency: 20 }],
      probes: { 2: "Cloudflare" },
      loss: { 2: 90 },
    })));
    const result = series === "load"
      ? await getLoadRecords("52", 1, { window })
      : await getPingRecords("52", 1, { window });
    expect(result).toMatchObject({ count: 0, records: [], rangeStartMs: startMs, rangeEndMs: window.endMs, intervalSeconds: 21_600 });
    if ("tasks" in result) expect(result.windowLoss).toBeUndefined();
  });

  it("requests 8760 hours for a one-hour selection 365 days ago", async () => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ step: 25_200, ping: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const yearStart = now - 365 * 24 * 3_600_000;
    const result = await getPingRecords("53", 1, { window: { startMs: yearStart, endMs: yearStart + 3_600_000 } });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/nodes/53/metrics?hours=8760&points=1440&series=ping",
      expect.anything(),
    );
    expect(result.intervalSeconds).toBe(25_200);
  });

  it("isolates different calendar dates and different ends within one lookback bucket", async () => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ ping: [] }));
    vi.stubGlobal("fetch", fetchMock);
    await Promise.all([
      getPingRecords("54", 1, { window }),
      getPingRecords("54", 1, { window: { startMs, endMs: startMs + 1_800_000 } }),
      getPingRecords("54", 1, { window: { startMs: startMs - 86_400_000, endMs: window.endMs - 86_400_000 } }),
      getPingRecords("54", 68),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const paths = fetchMock.mock.calls.map(([path]) => path);
    expect(paths).toContain("/api/nodes/54/metrics?hours=68&points=720&series=ping");
    expect(paths).toContain("/api/nodes/54/metrics?hours=92&points=1440&series=ping");
  });

  it("preserves shared cancellation for identical absolute windows", async () => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    let resolveFetch!: (value: Response) => void;
    let networkSignal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
      resolveFetch = resolve;
      networkSignal = init?.signal;
      networkSignal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    const first = getPingRecords("55", 1, { window, signal: controller.signal });
    const second = getPingRecords("55", 1, { window });
    controller.abort();
    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    expect(networkSignal?.aborted).toBe(false);
    resolveFetch(jsonResponse({ ping: [{ task_id: 2, ts: seconds(startMs), latency: 20 }] }));
    await expect(second).resolves.toMatchObject({ count: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects an already cancelled window request without fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    controller.abort();
    await expect(getLoadRecords("56", 1, { window, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed explicit windows without fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(getPingRecords("57", 1, { window: { startMs, endMs: startMs } })).rejects.toThrow("Invalid history window");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps relative requests at 720 points with their original loss statistics", async () => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      step: 600, probes: { 2: "Cloudflare" }, loss: { 2: 8 },
      ping: [{ task_id: 2, ts: seconds(startMs), latency: 20 }],
    }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await getPingRecords("58", 6);
    expect(fetchMock).toHaveBeenCalledWith("/api/nodes/58/metrics?hours=6&points=720&series=ping", expect.anything());
    expect(result).toMatchObject({ count: 1, windowLoss: { 2: 8 }, intervalSeconds: 600, rangeStartMs: now - 6 * 3_600_000, rangeEndMs: now });
  });
});
