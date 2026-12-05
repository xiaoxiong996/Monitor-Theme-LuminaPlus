import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Instance } from "@/pages/Instance";
import { normalizeThemeSettings } from "@/utils/themeSettings";
import type { HistoryWindow } from "@/utils/historyWindow";

const state = vi.hoisted(() => ({
  uuid: "1",
  ready: true,
  chart: "ping" as "load" | "ping",
  days: {} as Record<string, number[]>,
  hours: {} as Record<string, number[]>,
  selection: null as { uuid: string; rangeKey: string; hours: number } | null,
  calendar: null as { uuid: string; window: { startMs: number; endMs: number } } | null,
  nullStateIndex: 0,
}));

// SSR checks page wiring and the first render with controlled prior selections.
// It does not execute effects or claim to verify browser clicks or SPA navigation.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useState: (initial: unknown) => react.useState(initial === null
      ? state.nullStateIndex++ === 0 ? state.selection : state.calendar
      : initial === "load" ? state.chart : initial),
  };
});
vi.mock("react-router-dom", () => ({
  useParams: () => ({ uuid: state.uuid }),
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock("@/hooks/useThemeSettings", () => ({
  useThemeSettings: () => ({
    ...normalizeThemeSettings({ homepageNodeHistoryHours: state.hours, homepagePingNodeHistoryDays: state.days }),
    isReady: state.ready,
  }),
}));
vi.mock("@/hooks/useNode", () => ({
  useNodeMeta: () => ({ name: "Server" }),
  useNodeStoreStatus: () => ({ hydrated: true }),
}));
vi.mock("@/components/instance/InstanceDetails", () => ({ InstanceDetails: () => null }));
vi.mock("@/components/instance/HistoryWindowPicker", () => ({
  HistoryWindowPicker: ({ value, disabled }: { value?: HistoryWindow; disabled?: boolean }) =>
    <output data-picker="calendar" data-start={value?.startMs} data-end={value?.endMs} data-disabled={String(disabled)} />,
}));
vi.mock("@/components/instance/LoadChart", () => ({
  LoadChart: ({ uuid, hours, window, active }: { uuid: string; hours: number; window?: HistoryWindow; active?: boolean }) =>
    <output data-chart="load" data-node={uuid} data-hours={hours} data-start={window?.startMs} data-end={window?.endMs} data-active={String(active)} />,
}));
vi.mock("@/components/instance/PingChart", () => ({
  PingChart: ({ uuid, hours, window, active }: { uuid: string; hours: number; window?: HistoryWindow; active?: boolean }) =>
    <output data-chart="ping" data-node={uuid} data-hours={hours} data-start={window?.startMs} data-end={window?.endMs} data-active={String(active)} />,
}));

beforeEach(() => {
  state.uuid = "1";
  state.ready = true;
  state.chart = "ping";
  state.days = {};
  state.hours = {};
  state.selection = null;
  state.calendar = null;
});

function render() { state.nullStateIndex = 0; return renderToStaticMarkup(<Instance />); }
function expectHours(hours: number) {
  const html = render();
  for (const chart of ["load", "ping"]) {
    expect(html).toContain(`data-chart="${chart}" data-node="${state.uuid}" data-hours="${hours}"`);
  }
}

describe("shared per-server history on the instance page", () => {
  it("keeps the default 30-day window on both charts", () => {
    expectHours(720);
    expect(render()).toContain("30 天");
  });

  it("keeps legacy day configurations through 365 days without a 30-day cap", () => {
    state.days = { "1": [365, 14, 90, 30] };
    const html = render();
    expectHours(8760);
    for (const label of ["1 小时", "4 小时", "1 天", "7 天", "14 天", "30 天", "90 天", "365 天"]) expect(html).toContain(label);
    expect(html.indexOf("14 天")).toBeLessThan(html.indexOf("30 天"));
  });

  it("uses hour precision and gives canonical hours precedence over legacy days", () => {
    state.days = { "1": [365] };
    state.hours = { "1": [12, 36, 336] };
    expectHours(336);
    expect(render()).toContain("12 小时");
    expect(render()).toContain("36 小时");
    expect(render()).not.toContain("365 天");
  });

  it("keeps the fixed ranges for explicit [] and defaults to the longest seven-day option", () => {
    state.days = { "1": [365] };
    state.hours = { "1": [] };
    expectHours(168);
    state.hours = { "1": [1] };
    expectHours(168);
  });

  it("waits for asynchronous settings before enabling either history request", () => {
    state.ready = false;
    const html = render();
    expect(html).not.toContain('data-chart="ping"');
    expect(html).toContain('data-chart="load" data-node="1" data-hours="720" data-active="false"');
    expect(html).toContain('data-disabled="true"');
    state.ready = true;
    state.hours = { "1": [12, 8760] };
    expectHours(8760);
  });

  it("shares a manual hour choice between load and Ping only for the matching server", () => {
    state.hours = { "1": [12, 8760], "2": [36, 2160] };
    state.selection = { uuid: "1", rangeKey: "1,4,12,24,168,8760", hours: 12 };
    expectHours(12);
    state.chart = "load";
    expectHours(12);
    state.uuid = "2";
    expectHours(2160);
    state.uuid = "3";
    expectHours(720);
  });

  it("falls back to the longest option when the range configuration changes", () => {
    state.hours = { "1": [12, 8760] };
    state.selection = { uuid: "1", rangeKey: "1,4,12,24,168,8760", hours: 12 };
    expectHours(12);
    state.hours = { "1": [36, 2160] };
    expectHours(2160);
  });

  it("passes the identical selected calendar window to the picker and both charts", () => {
    const window = { startMs: Date.UTC(2026, 11, 4, 8), endMs: Date.UTC(2026, 11, 4, 12) };
    state.calendar = { uuid: "1", window };
    for (const chartType of ["ping", "load"] as const) {
      state.chart = chartType;
      const html = render();
      for (const chart of ["ping", "load"]) {
        expect(html).toContain(`data-chart="${chart}" data-node="1" data-hours="4" data-start="${window.startMs}" data-end="${window.endMs}"`);
      }
      expect(html).toContain(`data-picker="calendar" data-start="${window.startMs}" data-end="${window.endMs}"`);
      expect(html).not.toContain('aria-pressed="true">4 小时');
    }
  });

  it("ignores a previous server's calendar window on the first render", () => {
    state.calendar = { uuid: "2", window: { startMs: 1, endMs: 3_600_001 } };
    expectHours(720);
    expect(render()).not.toContain('data-start="1"');
  });

  it("keeps load realtime available without giving Ping a zero-hour request", () => {
    state.chart = "load";
    state.selection = { uuid: "1", rangeKey: "1,4,24,168,720", hours: 0 };
    const html = render();
    expect(html).toContain('data-chart="load" data-node="1" data-hours="0"');
    expect(html).toContain('data-chart="ping" data-node="1" data-hours="720"');
  });
});
