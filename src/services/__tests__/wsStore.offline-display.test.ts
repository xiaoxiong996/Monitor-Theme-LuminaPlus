import { describe, expect, it, vi } from "vitest";
import { NodeInfoSchema } from "@/types/models";
import {
  getHomeNodeSummariesSnapshot, getNodeMetricsSnapshot, getNodeOnlineSummariesSnapshot,
  getNodeTrafficTrendSnapshot, retainStore,
} from "@/services/wsStore";

const api = vi.hoisted(() => ({ getNodes: vi.fn(), getNodesLatestStatus: vi.fn() }));
vi.mock("@/services/api", () => api);

describe("offline snapshot display", () => {
  it("freezes the last actual frame, projects only by opt-in, and resumes after reconnect", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setInterval, clearInterval, setTimeout, clearTimeout,
      addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value) });
    api.getNodes.mockResolvedValue(["live", "never"].map((uuid) => NodeInfoSchema.parse({ uuid })));
    const frame = { online: true, sample_available: true, cpu: { usage: 42 },
      ram: { used: 256, total: 1024 }, disk: { used: 50, total: 100 },
      network: { up: 88, down: 99, totalUp: 555, totalDown: 666 }, uptime: 1234,
      load: { load1: 1.5 }, updated_at: Date.now() };
    let response: Record<string, unknown> = { live: frame, never: { online: false, sample_available: false } };
    api.getNodesLatestStatus.mockImplementation(async () => response);
    const release = retainStore();
    try {
      await vi.advanceTimersByTimeAsync(0);
      const live = getNodeMetricsSnapshot("live")!;
      expect(live).toMatchObject({ online: true, cpuPct: 42, ramUsed: 256, netUp: 88, uptime: 1234 });
      const trend = getNodeTrafficTrendSnapshot("live");
      response = { live: { online: false, sample_available: false,
        cpu: { usage: 0 }, network: { up: 0, down: 0 }, updated_at: Date.now() + 1_000 },
        never: { online: false, sample_available: false } };
      await vi.advanceTimersByTimeAsync(2_000);
      const offline = getNodeMetricsSnapshot("live")!;
      expect(offline).toEqual({ ...live, online: false });
      expect(getNodeMetricsSnapshot("live", false)).toBe(offline);
      const shown = getNodeMetricsSnapshot("live", true)!;
      expect(shown).toEqual(live);
      expect(getNodeMetricsSnapshot("live", true)).toBe(shown);
      expect(getNodeMetricsSnapshot("live")).toBe(offline);
      expect(getNodeTrafficTrendSnapshot("live")).toBe(trend);
      expect(getHomeNodeSummariesSnapshot().find((item) => item.uuid === "live")?.online).toBe(false);
      expect(getHomeNodeSummariesSnapshot(true).find((item) => item.uuid === "live")?.online).toBe(true);
      expect(getNodeOnlineSummariesSnapshot(true).find((item) => item.uuid === "live")?.online).toBe(true);
      expect(getNodeOnlineSummariesSnapshot(true).find((item) => item.uuid === "never")?.online).toBe(false);
      expect(getHomeNodeSummariesSnapshot(true)).toBe(getHomeNodeSummariesSnapshot(true));
      expect(getNodeOnlineSummariesSnapshot(true)).toBe(getNodeOnlineSummariesSnapshot(true));
      expect(getNodeMetricsSnapshot("never", true)?.updatedAt).toBe(0);
      expect(getNodeMetricsSnapshot("never", true)?.online).toBe(false);
      await vi.advanceTimersByTimeAsync(6_000);
      expect(getNodeMetricsSnapshot("live", true)).toBe(shown);
      expect(getNodeMetricsSnapshot("live", true)?.updatedAt).toBe(live.updatedAt);
      expect(storage.size).toBe(1);
      response = { live: { ...frame, cpu: { usage: 73 }, uptime: 2000, updated_at: Date.now() }, never: false };
      await vi.advanceTimersByTimeAsync(2_000);
      expect(getNodeMetricsSnapshot("live", true)).toBe(getNodeMetricsSnapshot("live"));
      expect(getNodeMetricsSnapshot("live")).toMatchObject({ online: true, cpuPct: 73, uptime: 2000 });
      // A heartbeat without metrics is not a new resource sample.
      const last = getNodeMetricsSnapshot("live");
      response = { live: { online: true }, never: false };
      await vi.advanceTimersByTimeAsync(2_000);
      expect(getNodeMetricsSnapshot("live")).toBe(last);
    } finally {
      release();
      await vi.advanceTimersByTimeAsync(0);
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
