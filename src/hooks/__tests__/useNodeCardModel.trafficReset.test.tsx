import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { NodeInfo } from "@/types/models";
import { NodeInfoSchema } from "@/types/models";
import { useNodeCardModel } from "@/hooks/useNodeCardModel";

const state = vi.hoisted(() => ({
  meta: {} as NodeInfo,
  now: new Date(2026, 11, 6, 12).getTime(),
  ping: { isAssigned: false, loadState: "ready", samples: [], lastValue: null, loss: null },
}));
vi.mock("@/hooks/useNode", () => ({
  useNodeCardSnapshots: () => ({
    meta: state.meta,
    metrics: {
      online: true, cpuPct: 0, ramUsed: 0, ramTotal: 1, ramPct: 0, swapUsed: 0,
      swapTotal: 0, diskUsed: 0, diskTotal: 1, diskPct: 0, netUp: 0, netDown: 0,
      trafficUp: 100, trafficDown: 200, uptime: 1, load1: 0, load5: 0, load15: 0,
      process: 0, connectionsTcp: 0, connectionsUdp: 0, updatedAt: 0,
    },
    trafficTrend: { up: [], down: [] },
  }),
}));
vi.mock("@/hooks/useClock", () => ({
  useHourlyClock: () => state.now,
  useMinuteClock: () => state.now,
}));
vi.mock("@/hooks/useThemeSettings", () => ({
  useThemeSettings: () => ({
    showCardGroup: false, fakePingForUnbound: false, fakePingLineCount: 1,
    enableHomepageMultiPing: false, homepageMultiPingTaskIds: [], homepageMultiPingNodeTaskIds: {},
  }),
}));
vi.mock("@/hooks/useFakePing", () => ({ useFakePingFallback: () => state.ping }));
vi.mock("@/hooks/usePingOverview", () => ({
  useNodePingOverview: () => state.ping,
  useNodePingOverviewLines: () => [],
  useAutoSimulatedPingLineCount: () => 1,
  usePingBuckets: () => [],
  buildPingBuckets: () => [],
}));

function Probe() {
  const model = useNodeCardModel("7");
  if (!("trafficReset" in model)) throw new Error("Expected a loaded node card model");
  return <span data-expire={JSON.stringify(model.expire)} data-expire-color={model.expireColor}>{model.trafficReset?.label ?? "无重置日"}</span>;
}

beforeEach(() => {
  state.now = new Date(2026, 11, 6, 12).getTime();
  state.meta = NodeInfoSchema.parse({
    uuid: "7", expired_at: "2027-01-01T00:00:00Z", traffic_reset_day: 17,
  });
});

describe("node card traffic reset and renewal stay independent", () => {
  it("keeps the countdown independent of renewal expiration", () => {
    const first = renderToStaticMarkup(<Probe />);
    expect(first).toContain("11天后重置");
    state.meta = { ...state.meta, expired_at: "2028-05-29T00:00:00Z" };
    const second = renderToStaticMarkup(<Probe />);
    expect(second).toContain("11天后重置");
    expect(second.match(/data-expire="[^"]*"/)?.[0]).not.toBe(first.match(/data-expire="[^"]*"/)?.[0]);
  });

  it("does not alter renewal days or color when only the reset day changes", () => {
    const first = renderToStaticMarkup(<Probe />);
    state.meta = { ...state.meta, traffic_reset_day: 23 };
    const second = renderToStaticMarkup(<Probe />);
    expect(second).toContain("17天后重置");
    expect(second.match(/data-expire="[^"]*"/)?.[0]).toBe(first.match(/data-expire="[^"]*"/)?.[0]);
    expect(second.match(/data-expire-color="[^"]*"/)?.[0]).toBe(first.match(/data-expire-color="[^"]*"/)?.[0]);
  });

  it("updates the reset countdown with the existing clock", () => {
    expect(renderToStaticMarkup(<Probe />)).toContain("11天后重置");
    state.now = new Date(2026, 11, 17, 23).getTime();
    expect(renderToStaticMarkup(<Probe />)).toContain("今日重置");
    state.now = new Date(2026, 11, 18).getTime();
    expect(renderToStaticMarkup(<Probe />)).toContain("30天后重置");
  });

  it("does not hide a real reset day on free or long-term nodes", () => {
    for (const expired_at of ["", "9999-12-31T00:00:00Z"]) {
      state.meta = { ...state.meta, expired_at };
      expect(renderToStaticMarkup(<Probe />)).toContain("11天后重置");
    }
  });

  it("does not invent a reset day when an older hub omits it", () => {
    state.meta = { ...state.meta, traffic_reset_day: undefined };
    expect(renderToStaticMarkup(<Probe />)).toContain("无重置日");
  });
});
