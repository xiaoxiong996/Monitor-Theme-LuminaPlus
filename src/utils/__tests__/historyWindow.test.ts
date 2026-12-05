import { describe, expect, it } from "vitest";
import {
  calendarHistoryDateBounds,
  formatHistoryWindow,
  historyWindowSamplingLabel,
  localHistoryDate,
  resolveCalendarHistoryWindow,
} from "@/utils/historyWindow";

const HOUR = 3_600_000;
const now = new Date(2026, 11, 6, 13, 30).getTime();

describe("calendar history windows in local time", () => {
  it("selects a past date and its exact one-hour interval, rather than the most recent hour", () => {
    expect(resolveCalendarHistoryWindow("2026-12-05", 8, 9, now)).toEqual({
      ok: true,
      window: { startMs: new Date(2026, 11, 5, 8).getTime(), endMs: new Date(2026, 11, 5, 9).getTime() },
    });
  });

  it("treats 24:00 as next local midnight and supports the full selected day", () => {
    expect(resolveCalendarHistoryWindow("2026-12-05", 0, 24, now)).toEqual({
      ok: true,
      window: { startMs: new Date(2026, 11, 5).getTime(), endMs: new Date(2026, 11, 6).getTime() },
    });
    expect(resolveCalendarHistoryWindow("2026-12-05", 23, 24, now)).toEqual({
      ok: true,
      window: { startMs: new Date(2026, 11, 5, 23).getTime(), endMs: new Date(2026, 11, 6).getTime() },
    });
  });

  it("clips today's unfinished interval to the actual application time", () => {
    expect(resolveCalendarHistoryWindow("2026-12-06", 8, 24, now)).toEqual({
      ok: true, window: { startMs: new Date(2026, 11, 6, 8).getTime(), endMs: now },
    });
  });

  it.each(["2026-12-07", "2026-12-31"])("rejects a future date %s", (date) => {
    expect(resolveCalendarHistoryWindow(date, 0, 24, now).ok).toBe(false);
  });

  it("rejects future hours on today", () => {
    expect(resolveCalendarHistoryWindow("2026-12-06", 14, 15, now).ok).toBe(false);
  });

  it.each(["", "2026-2-01", "2026-02-30", "2026-13-01", "2026-00-10", "2026-12-00", "2026-12-05T08:00", "invalid"])("rejects invalid date %s", (date) => {
    expect(resolveCalendarHistoryWindow(date, 0, 24, now).ok).toBe(false);
  });

  it.each([[8, 8], [9, 8], [-1, 1], [24, 24], [0, 25], [0.5, 1], [0, 1.5], [0, Infinity], [NaN, 1]])("rejects invalid hour pair %s–%s", (start, end) => {
    expect(resolveCalendarHistoryWindow("2026-12-05", start, end, now).ok).toBe(false);
  });

  it("uses calendar validation for valid leap days", () => {
    expect(resolveCalendarHistoryWindow("2028-02-29", 8, 9, new Date(2028, 2, 1).getTime()).ok).toBe(true);
    expect(resolveCalendarHistoryWindow("2027-02-29", 8, 9, new Date(2027, 2, 1).getTime()).ok).toBe(false);
  });

  it("accepts the exact 8760-hour boundary but rejects an older start", () => {
    const exactNow = new Date(2026, 11, 6, 12).getTime();
    const boundary = new Date(exactNow - 8760 * HOUR);
    const hour = boundary.getHours();
    expect(resolveCalendarHistoryWindow(localHistoryDate(boundary), hour, hour + 1, exactNow).ok).toBe(true);
    const earlier = new Date(boundary.getTime() - HOUR);
    expect(resolveCalendarHistoryWindow(localHistoryDate(earlier), earlier.getHours(), earlier.getHours() + 1, exactNow).ok).toBe(false);
  });

  it("formats date input bounds and summaries without UTC date shifting", () => {
    expect(calendarHistoryDateBounds(now)).toEqual({ min: localHistoryDate(now - 8760 * HOUR), max: "2026-12-06" });
    expect(localHistoryDate(new Date(2026, 11, 5, 0, 10))).toBe("2026-12-05");
    expect(formatHistoryWindow({ startMs: new Date(2026, 11, 5, 8).getTime(), endMs: new Date(2026, 11, 5, 12).getTime() }))
      .toBe("2026-12-05 08:00 – 2026-12-05 12:00");
  });

  it("preserves coarse server precision in the visible sampling label", () => {
    expect(historyWindowSamplingLabel(25200)).toContain("7 小时");
    expect(historyWindowSamplingLabel(25200)).toContain("无法还原");
    expect(historyWindowSamplingLabel(600)).toContain("10 分钟");
    expect(historyWindowSamplingLabel(30)).toContain("30 秒");
    expect(historyWindowSamplingLabel(undefined)).toContain("未提供");
    expect(historyWindowSamplingLabel(0)).toContain("未提供");
  });
});
