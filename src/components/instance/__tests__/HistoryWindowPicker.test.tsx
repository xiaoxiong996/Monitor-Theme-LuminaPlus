import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HistoryWindowPicker } from "@/components/instance/HistoryWindowPicker";
import { calendarHistoryDateBounds, formatHistoryWindow } from "@/utils/historyWindow";

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 6, 13, 30)); });
afterEach(() => vi.useRealTimers());

// The actual form markup is rendered here; date validation is tested separately.
// No browser interaction is simulated by SSR.
describe("shared calendar and hour picker", () => {
  it("provides a date box and all 24 start/end hour choices", () => {
    const html = renderToStaticMarkup(<HistoryWindowPicker onApply={vi.fn()} onClear={vi.fn()} />);
    const bounds = calendarHistoryDateBounds();
    // Native details keeps the form mounted while its closed state hides it.
    expect(html).toMatch(/^<details\b/);
    expect(html.slice(0, html.indexOf(">"))).not.toMatch(/\bopen(?:=|\s|$)/);
    expect(html).toContain("<summary");
    expect(html).toContain("展开");
    expect(html).toContain("收起");
    expect(html).toContain('type="date"');
    expect(html).toContain(`min="${bounds.min}" max="${bounds.max}"`);
    expect(html).toContain('aria-label="历史日期"');
    expect(html).toContain('aria-label="开始小时"');
    expect(html).toContain('aria-label="结束小时"');
    expect(html.match(/<option /g)).toHaveLength(48);
    expect(html).toContain("24:00（次日 00:00）");
    expect(html).toContain("查看所选时段");
    expect(html).toContain("浏览器本地时区");
    expect(html).toContain("多小时汇总");
  });

  it("shows the identical active date interval shared by load, latency and loss", () => {
    const window = { startMs: new Date(2026, 11, 5, 8).getTime(), endMs: new Date(2026, 11, 5, 12).getTime() };
    const html = renderToStaticMarkup(<HistoryWindowPicker value={window} onApply={vi.fn()} onClear={vi.fn()} />);
    const summary = html.slice(html.indexOf("<summary"), html.indexOf("</summary>"));
    expect(summary).toContain(formatHistoryWindow(window));
    expect(summary).toContain('role="status"');
    expect(html).toContain("延迟、丢包与负载共用");
    expect(html).toContain("返回快捷范围");
  });

  it("disables the date and hour form before settings are ready", () => {
    const html = renderToStaticMarkup(<HistoryWindowPicker disabled onApply={vi.fn()} onClear={vi.fn()} />);
    expect(html.match(/disabled=""/g)).toHaveLength(4);
  });
});
