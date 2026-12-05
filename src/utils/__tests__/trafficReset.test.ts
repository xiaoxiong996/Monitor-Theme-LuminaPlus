import { describe, expect, it } from "vitest";
import { getTrafficResetDisplay, normalizeTrafficResetDay } from "@/utils/trafficReset";
import { NodeInfoSchema } from "@/types/models";

const local = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).getTime();
const now = local(2026, 9, 9);

describe("traffic reset keeps the original countdown using the backend reset day", () => {
  it.each([1, 15, 28, 29, 30, 31])("uses the actual reset day %i", (day) => {
    expect(normalizeTrafficResetDay(day)).toBe(day);
    expect(getTrafficResetDisplay(day, now)?.title).toContain(`每月${day}日重置`);
    expect(getTrafficResetDisplay(day, now)?.label).toMatch(/^\d+天后重置$/);
  });

  it("preserves the days-until-reset label independently of renewal", () => {
    expect(getTrafficResetDisplay(17, now)?.label).toBe("8天后重置");
    expect(getTrafficResetDisplay(30, now)?.label).toBe("21天后重置");
    expect(getTrafficResetDisplay(17, now)?.title).toContain("2026-09-17");
  });

  it("keeps today visible throughout the reset day and rolls over on the next day", () => {
    expect(getTrafficResetDisplay(15, local(2026, 9, 15, 0))?.label).toBe("今日重置");
    expect(getTrafficResetDisplay(15, local(2026, 9, 15, 23))?.label).toBe("今日重置");
    expect(getTrafficResetDisplay(15, local(2026, 9, 16, 0))?.label).toBe("29天后重置");
  });

  it("clamps short months without losing the original day in later months", () => {
    expect(getTrafficResetDisplay(31, local(2026, 2, 27))?.label).toBe("1天后重置");
    expect(getTrafficResetDisplay(31, local(2026, 2, 28))?.label).toBe("今日重置");
    expect(getTrafficResetDisplay(31, local(2026, 3, 1))?.title).toContain("2026-03-31");
    expect(getTrafficResetDisplay(31, local(2026, 4, 30))?.label).toBe("今日重置");
    expect(getTrafficResetDisplay(31, local(2026, 5, 1))?.title).toContain("2026-05-31");
    expect(getTrafficResetDisplay(31, local(2028, 2, 28))?.label).toBe("1天后重置");
    expect(getTrafficResetDisplay(31, local(2028, 2, 29))?.label).toBe("今日重置");
  });

  it("rolls December into the next year", () => {
    expect(getTrafficResetDisplay(5, local(2026, 12, 31))?.label).toBe("5天后重置");
    expect(getTrafficResetDisplay(5, local(2026, 12, 31))?.title).toContain("2027-01-05");
  });

  it("counts calendar days across daylight saving boundaries", () => {
    expect(getTrafficResetDisplay(10, local(2026, 3, 7, 23))?.label).toBe("3天后重置");
    expect(getTrafficResetDisplay(3, local(2026, 10, 31, 23))?.label).toBe("3天后重置");
  });

  it("documents local calendar estimation without changing the label", () => {
    const result = getTrafficResetDisplay(17, now);
    expect(result?.label).toBe("8天后重置");
    expect(result?.title).toContain("按浏览器本地日期估算");
    expect(result?.title).toContain("服务端账单时区及时间为准");
  });

  it("does not interpret expiration dates or timestamps as reset days", () => {
    for (const value of ["2027-11-30T00:00:00Z", Date.UTC(2027, 10, 30), 1_827_532_800]) {
      expect(getTrafficResetDisplay(value, now)).toBeNull();
    }
  });

  it("hides missing and invalid schedules instead of guessing", () => {
    for (const value of [undefined, null, "", "15", "invalid", 0, -1, 32, 15.5, NaN, Infinity, true, {}, []]) {
      expect(normalizeTrafficResetDay(value)).toBeNull();
      expect(getTrafficResetDisplay(value, now)).toBeNull();
    }
    for (const invalidNow of [NaN, Infinity, 1e99]) {
      expect(getTrafficResetDisplay(17, invalidNow)).toBeNull();
    }
  });

  it("keeps valid reset days through the node schema and rejects malformed API data", () => {
    expect(NodeInfoSchema.parse({ uuid: "a", traffic_reset_day: 31 }).traffic_reset_day).toBe(31);
    for (const value of [0, 32, 1.5, "15", NaN]) {
      expect(NodeInfoSchema.parse({ uuid: "a", traffic_reset_day: value }).traffic_reset_day).toBeNull();
    }
    expect(getTrafficResetDisplay(NodeInfoSchema.parse({ uuid: "a" }).traffic_reset_day, now)).toBeNull();
  });
});
