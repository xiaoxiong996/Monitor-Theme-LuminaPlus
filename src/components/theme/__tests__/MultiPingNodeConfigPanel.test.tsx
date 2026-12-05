import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MultiPingNodeConfigPanel } from "@/components/theme/MultiPingNodeConfigPanel";
import type { AdminClient } from "@/types/models";
import { normalizeThemeSettings } from "@/utils/themeSettings";

// The project has no DOM test environment. SSR checks the real panel markup;
// only the portal is inlined so it can render without a browser document.
vi.mock("react-dom", async (importOriginal) => {
  const original = await importOriginal<typeof import("react-dom")>();
  return { ...original, createPortal: (children: ReactNode) => children };
});

const clients = [
  { uuid: "node-a", name: "Server A", group: "", region: "" },
  { uuid: "node-b", name: "Server B", group: "", region: "" },
] as AdminClient[];

function renderPanel(settings = normalizeThemeSettings({})) {
  return renderToStaticMarkup(
    <MultiPingNodeConfigPanel
      open
      clients={clients}
      tasks={[]}
      globalTaskIds={[]}
      nodeTaskIds={settings.homepageMultiPingNodeTaskIds}
      nodeHistoryDays={settings.homepagePingNodeHistoryDays}
      nodeHistoryHours={settings.homepageNodeHistoryHours}
      saving={false}
      saveDisabled={false}
      saveError={null}
      onChange={vi.fn()}
      onHistoryDaysChange={vi.fn()}
      onHistoryHoursChange={vi.fn()}
      onClose={vi.fn()}
      onSave={async () => true}
    />,
  );
}

beforeAll(() => {
  vi.stubGlobal("document", { body: {} });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("MultiPingNodeConfigPanel history ranges", () => {
  it("offers the removable default 30-day range even when a server has no probe tasks", () => {
    const html = renderPanel();
    expect(html).toContain("历史记录范围");
    expect(html).toContain("未单独配置，默认显示 30 天。");
    expect(html).toContain('aria-label="删除 30 天历史范围"');
    expect(html).toContain("默认打开最长的 30 天");
    expect(html).toContain("负载图与 Ping 共用这些历史区间");
    expect(html).toContain("精确到整数小时");
    expect(html).toContain('aria-label="历史范围单位"');
    expect(html).toContain('<option value="hours" selected="">小时</option>');
    for (const label of ["1 小时", "4 小时", "1 天", "7 天"]) {
      expect(html).toContain(`${label}（固定）`);
      expect(html).not.toContain(`aria-label="删除 ${label}历史范围"`);
    }
    expect(html).toContain("已单独配置 0 / 2 台");
    expect(html).toContain("实际数据取决于服务端保留时间");
  });

  it("counts a history-only empty override and renders only the fixed ranges after reload", () => {
    const saved = JSON.parse(JSON.stringify({ homepagePingNodeHistoryDays: { "node-a": [] } }));
    const html = renderPanel(normalizeThemeSettings(saved));
    expect(html).toContain("已单独配置 1 / 2 台");
    expect(html).toContain("仅显示固定范围，默认打开最长的 7 天。");
    expect(html).not.toContain('aria-label="删除 30 天历史范围"');
    expect(html).toContain("恢复默认 30 天");
  });

  it("renders sorted persisted ranges while counting task and history customizations once per server", () => {
    const saved = JSON.parse(JSON.stringify({
      homepageMultiPingNodeTaskIds: { "node-a": [1] },
      homepagePingNodeHistoryDays: { "node-a": [365, 8, 30, 30], "node-b": [90] },
    }));
    const html = renderPanel(normalizeThemeSettings(saved));
    expect(html).toContain("已单独配置 2 / 2 台");
    expect(html).toContain("默认打开最长的 365 天");
    const day8 = html.indexOf('aria-label="删除 8 天历史范围"');
    const day30 = html.indexOf('aria-label="删除 30 天历史范围"');
    const day365 = html.indexOf('aria-label="删除 365 天历史范围"');
    expect(day8).toBeGreaterThan(-1);
    expect(day30).toBeGreaterThan(day8);
    expect(day365).toBeGreaterThan(day30);
    expect(html).not.toContain('aria-label="删除 90 天历史范围"');
  });

  it("renders custom ranges from the new hours field at exact-hour precision", () => {
    const settings = normalizeThemeSettings({
      homepageNodeHistoryHours: { "node-a": [8760, 25, 168, 1, 24, 4, 25] },
    });
    const html = renderPanel(settings);
    expect(html).toContain("已单独配置 1 / 2 台");
    expect(html).toContain('aria-label="删除 25 小时历史范围"');
    expect(html).toContain('aria-label="删除 365 天历史范围"');
    expect(html).toContain("默认打开最长的 365 天");
    expect(html).not.toContain('aria-label="删除 1 小时历史范围"');
    expect(html).not.toContain('aria-label="删除 1 天历史范围"');
  });
});
