import { afterEach, describe, expect, it, vi } from "vitest";
import { NodeInfoSchema, type NodeMetrics } from "@/types/models";
import { readNodeSnapshots, writeNodeSnapshots } from "@/services/nodeSnapshotCache";
import { getNodeMetricsSnapshot, retainStore } from "@/services/wsStore";

const api = vi.hoisted(() => ({ getNodes: vi.fn(), getNodesLatestStatus: vi.fn() }));
vi.mock("@/services/api", () => api);
const metrics: NodeMetrics = {
  online: true, cpuPct: 55, ramUsed: 200, ramTotal: 1000, ramPct: 20,
  swapUsed: 0, swapTotal: 0, diskUsed: 50, diskTotal: 100, diskPct: 50,
  netUp: 80, netDown: 90, trafficUp: 500, trafficDown: 600, uptime: 900,
  load1: 1, load5: 2, load15: 3, process: 40, connectionsTcp: 5,
  connectionsUdp: 6, updatedAt: 1_800_000_000_000,
};
function memoryStorage() {
  const entries = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value) });
  return entries;
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("node last-sample cache", () => {
  it("restores numeric samples as actually offline, without changing their observation time", () => {
    memoryStorage();
    writeNodeSnapshots({ saved: metrics, empty: { ...metrics, updatedAt: 0 } });
    expect(readNodeSnapshots().get("saved")).toEqual({ ...metrics, online: false });
    expect(readNodeSnapshots().has("empty")).toBe(false);
  });
  it("ignores corrupt and incomplete entries and survives unavailable storage", () => {
    const entries = memoryStorage();
    writeNodeSnapshots({ saved: metrics });
    const key = [...entries.keys()][0];
    entries.set(key, JSON.stringify({ broken: { cpuPct: 9, updatedAt: 1_800_000_000_000 } }));
    expect(readNodeSnapshots().size).toBe(0);
    entries.set(key, "{");
    expect(readNodeSnapshots().size).toBe(0);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("disabled"); },
      setItem: () => { throw new Error("disabled"); } });
    expect(readNodeSnapshots().size).toBe(0);
    expect(() => writeNodeSnapshots({ saved: metrics })).not.toThrow();
  });
  it("hydrates a previously seen offline node on fresh store startup and never another UUID", async () => {
    vi.useFakeTimers();
    memoryStorage();
    writeNodeSnapshots({ saved: metrics });
    vi.stubGlobal("window", { setInterval, clearInterval, setTimeout, clearTimeout,
      addEventListener: vi.fn(), removeEventListener: vi.fn() });
    api.getNodes.mockResolvedValue(["saved", "unseen"].map((uuid) => NodeInfoSchema.parse({ uuid })));
    api.getNodesLatestStatus.mockResolvedValue({ saved: false, unseen: false });
    const release = retainStore();
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(getNodeMetricsSnapshot("saved")).toEqual({ ...metrics, online: false });
      expect(getNodeMetricsSnapshot("saved", true)).toEqual(metrics);
      expect(getNodeMetricsSnapshot("unseen", true)).toMatchObject({ online: false, updatedAt: 0 });
    } finally {
      release();
      await vi.advanceTimersByTimeAsync(0);
    }
  });
});
