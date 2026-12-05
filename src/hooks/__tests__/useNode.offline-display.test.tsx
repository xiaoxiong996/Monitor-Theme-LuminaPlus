import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { useHomeNodeSummaries, useNodeCardSnapshots, useNodeMetrics, useNodeOnlineSummaries } from "@/hooks/useNode";

const state = vi.hoisted(() => ({ enabled: false,
  metrics: vi.fn((_: string, enabled = false) => ({ online: enabled, cpuPct: 42 })),
  home: vi.fn((enabled = false) => [{ uuid: "1", online: enabled }]),
  online: vi.fn((enabled = false) => [{ uuid: "1", online: enabled }]),
}));
vi.mock("@/hooks/useThemeSettings", () => ({ useThemeSettings: () => ({ offlineAsOnline: state.enabled }) }));
vi.mock("@/services/wsStore", () => ({
  retainStore: () => () => undefined,
  getNodeMetricsSnapshot: state.metrics, getHomeNodeSummariesSnapshot: state.home,
  getNodeOnlineSummariesSnapshot: state.online,
  getAllNodeMetaSnapshot: () => [], getNodeMetaSnapshot: () => ({ uuid: "1" }),
  getNodeTrafficTrendSnapshot: () => ({ up: [], down: [] }),
  getVisibleNodeUuidsSnapshot: () => ["1"], getStoreStatusSnapshot: () => ({}),
  subscribeHomeNodeSummaries: () => () => undefined, subscribeNodeOnlineSummaries: () => () => undefined,
  subscribeAllNodes: () => () => undefined, subscribeStoreStatus: () => () => undefined,
  subscribeVisibleNodeUuids: () => () => undefined, subscribeToNodeMeta: () => () => undefined,
  subscribeToNodeMetrics: () => () => undefined, subscribeToNodeTrafficTrend: () => () => undefined,
}));
function Probe() {
  const metric = useNodeMetrics("1");
  const card = useNodeCardSnapshots("1");
  const home = useHomeNodeSummaries();
  const online = useNodeOnlineSummaries();
  return <output>{JSON.stringify([metric?.online, card.metrics?.online, home[0].online, online[0].online])}</output>;
}
beforeEach(() => { vi.clearAllMocks(); state.enabled = false; });
describe("offline display setting consumers", () => {
  it("uses actual offline state with the default disabled setting everywhere", () => {
    expect(renderToStaticMarkup(<Probe />)).toContain("[false,false,false,false]");
    expect(state.metrics).toHaveBeenCalledWith("1", false);
    expect(state.home).toHaveBeenCalledWith(false);
    expect(state.online).toHaveBeenCalledWith(false);
  });
  it("passes the enabled setting consistently to cards, detail metrics and both summaries", () => {
    state.enabled = true;
    expect(renderToStaticMarkup(<Probe />)).toContain("[true,true,true,true]");
    expect(state.metrics).toHaveBeenCalledWith("1", true);
    expect(state.home).toHaveBeenCalledWith(true);
    expect(state.online).toHaveBeenCalledWith(true);
  });
});
