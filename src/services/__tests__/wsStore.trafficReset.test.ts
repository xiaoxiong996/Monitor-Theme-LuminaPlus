import { describe, expect, it, vi } from "vitest";
import { NodeInfoSchema } from "@/types/models";
import { getNodeMetaSnapshot, retainStore, subscribeToNodeMeta } from "@/services/wsStore";

const api = vi.hoisted(() => ({ getNodes: vi.fn(), getNodesLatestStatus: vi.fn() }));
vi.mock("@/services/api", () => api);

describe("traffic reset metadata refresh", () => {
  it("refreshes the card when only reset day changes or is removed", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      setInterval, clearInterval, setTimeout, clearTimeout,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    });
    let info = NodeInfoSchema.parse({ uuid: "7", traffic_reset_day: 17 });
    api.getNodes.mockImplementation(async () => [info]);
    api.getNodesLatestStatus.mockResolvedValue({});
    const changed = vi.fn();
    const unsubscribe = subscribeToNodeMeta("7", changed);
    const release = retainStore();
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(getNodeMetaSnapshot("7")?.traffic_reset_day).toBe(17);
      const first = getNodeMetaSnapshot("7");
      changed.mockClear();
      info = { ...info, traffic_reset_day: 23 };
      await vi.advanceTimersByTimeAsync(30_000);
      expect(getNodeMetaSnapshot("7")?.traffic_reset_day).toBe(23);
      expect(getNodeMetaSnapshot("7")).not.toBe(first);
      expect(changed).toHaveBeenCalledTimes(1);
      changed.mockClear();
      info = { ...info, traffic_reset_day: null };
      await vi.advanceTimersByTimeAsync(30_000);
      expect(getNodeMetaSnapshot("7")?.traffic_reset_day).toBeNull();
      expect(changed).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
      release();
      await vi.advanceTimersByTimeAsync(0);
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
