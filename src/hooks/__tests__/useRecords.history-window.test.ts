import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLoadRecords, usePingRecords } from "@/hooks/useRecords";

interface CapturedQuery {
  queryKey: unknown[];
  queryFn: (context: { signal: AbortSignal }) => unknown;
  enabled: boolean;
}

const { queries, getLoadRecords, getPingRecords } = vi.hoisted(() => ({
  queries: [] as CapturedQuery[],
  getLoadRecords: vi.fn(),
  getPingRecords: vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: CapturedQuery) => { queries.push(options); return options; },
}));
vi.mock("@/services/api", () => ({ getLoadRecords, getPingRecords }));

beforeEach(() => {
  queries.length = 0;
  vi.clearAllMocks();
});

describe("history window query identity", () => {
  it.each(["load", "ping"] as const)("includes both boundaries in %s keys and forwards the window and signal", (series) => {
    const hook = series === "load" ? useLoadRecords : usePingRecords;
    const getter = series === "load" ? getLoadRecords : getPingRecords;
    const first = { startMs: 100_000, endMs: 200_000 };
    const second = { startMs: 100_000, endMs: 300_000 };
    hook("1", 1, true, first);
    hook("1", 1, true, second);
    expect(queries[0]?.queryKey).toEqual(["records", series, "1", 1, first.startMs, first.endMs]);
    expect(queries[0]?.queryKey).not.toEqual(queries[1]?.queryKey);
    const signal = new AbortController().signal;
    queries[0]?.queryFn({ signal });
    expect(getter).toHaveBeenCalledWith("1", 1, { signal, window: first });
  });

  it("keeps the existing enabled third argument and relative requests", () => {
    useLoadRecords("1", 6, false);
    usePingRecords("", 6, true);
    expect(queries.map((query) => query.enabled)).toEqual([false, false]);
    expect(queries[0]?.queryKey).toEqual(["records", "load", "1", 6, undefined, undefined]);
    const signal = new AbortController().signal;
    queries[0]?.queryFn({ signal });
    expect(getLoadRecords).toHaveBeenCalledWith("1", 6, { signal, window: undefined });
  });
});
