import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PingChart } from "@/components/instance/PingChart";
import { LoadChart } from "@/components/instance/LoadChart";
import type { LoadRecordsResponse, PingRecordsResponse } from "@/types/models";

const state = vi.hoisted(() => ({
  ping: undefined as PingRecordsResponse | undefined,
  load: undefined as LoadRecordsResponse | undefined,
  usePing: vi.fn(),
  useLoad: vi.fn(),
}));
vi.mock("@/hooks/useRecords", () => ({
  usePingRecords: (...args: unknown[]) => { state.usePing(...args); return { data: state.ping, isError: false, isLoading: false, isFetching: false, refetch: vi.fn() }; },
  useLoadRecords: (...args: unknown[]) => { state.useLoad(...args); return { data: state.load, isError: false, isLoading: false, isFetching: false, refetch: vi.fn() }; },
}));
vi.mock("@/hooks/usePreferences", () => ({ usePreferences: () => ({ resolvedAppearance: "light" }) }));
vi.mock("@/hooks/useNode", () => ({ useNodeMetrics: () => null, useNodeMeta: () => null }));
vi.mock("uplot-react", () => ({ default: () => null }));
vi.mock("@/components/instance/chartShared", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/instance/chartShared")>(),
  useResponsiveChartSize: () => ({ w: 800, h: 300, ref: { current: null } }),
}));
vi.mock("@/components/instance/PingHistoryPlot", () => ({
  PingHistoryPlot: ({ metric, xRange }: { metric: string; xRange?: [number, number] }) =>
    <output data-metric={metric} data-start={xRange?.[0]} data-end={xRange?.[1]} />,
}));

const window = { startMs: Date.UTC(2026, 11, 4, 8), endMs: Date.UTC(2026, 11, 4, 9) };
beforeEach(() => {
  state.usePing.mockClear(); state.useLoad.mockClear();
  state.ping = { count: 0, records: [], tasks: [], ...{ rangeStartMs: window.startMs, rangeEndMs: window.endMs }, intervalSeconds: 25200 };
  state.load = { count: 0, records: [], rangeStartMs: window.startMs, rangeEndMs: window.endMs, intervalSeconds: 25200 };
});

describe("calendar window chart consumers", () => {
  it("passes the same explicit window to both history hooks", () => {
    renderToStaticMarkup(<LoadChart uuid="1" hours={1} window={window} />);
    renderToStaticMarkup(<PingChart uuid="1" hours={1} window={window} />);
    expect(state.useLoad).toHaveBeenCalledWith("1", 1, true, window);
    expect(state.usePing).toHaveBeenCalledWith("1", 1, true, window);
  });

  it("explains empty selected hours and preserves coarse seven-hour precision", () => {
    const load = renderToStaticMarkup(<LoadChart uuid="1" hours={1} window={window} />);
    const ping = renderToStaticMarkup(<PingChart uuid="1" hours={1} window={window} />);
    expect(load).toContain("所选时段没有可用负载采样点");
    expect(ping).toContain("所选时段没有可用延迟或丢包采样点");
    for (const html of [load, ping]) {
      expect(html).toContain("7 小时");
      expect(html).toContain("无法还原");
    }
  });

  it("keeps latency/loss axes synchronized without showing an unrelated cumulative loss", () => {
    state.ping = {
      count: 2,
      records: [
        { task_id: 1, time: window.startMs / 1000, value: 10, client: "1", count: 1, loss: 25 },
        { task_id: 1, time: window.startMs / 1000 + 600, value: 20, client: "1", count: 1, loss: 0 },
      ],
      tasks: [{ id: 1, interval: 600, name: "Probe", clients: ["1"], loss: 99, type: "tcp", target: "", weight: 1 }],
      windowLoss: { 1: 99 },
      rangeStartMs: window.startMs, rangeEndMs: window.endMs, intervalSeconds: 600,
    };
    const html = renderToStaticMarkup(<PingChart uuid="1" hours={1} window={window} />);
    for (const metric of ["latency", "loss"]) {
      expect(html).toContain(`data-metric="${metric}" data-start="${window.startMs / 1000}" data-end="${window.endMs / 1000}"`);
    }
    expect(html).toContain("不提供所选时段的精确累计丢包率");
    expect(html).not.toContain("99.0%");
    expect(html).toContain("丢包 —");
  });
});
