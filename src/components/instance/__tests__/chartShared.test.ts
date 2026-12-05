import { describe, expect, it } from "vitest";
import {
  buildLoadTimeRangeOptions,
  buildPingTimeRangeOptions,
} from "@/components/instance/chartShared";

const fixedRanges = [
  { label: "1 小时", value: 1 },
  { label: "4 小时", value: 4 },
  { label: "1 天", value: 24 },
  { label: "7 天", value: 168 },
];

describe("shared hourly detail chart ranges", () => {
  it("keeps the default 30-day history for both charts despite legacy retention hints", () => {
    for (const retention of [undefined, null, 0, 1, 48, 7 * 24, 30 * 24, 90 * 24]) {
      const expected = [...fixedRanges, { label: "30 天", value: 720 }];
      expect(buildPingTimeRangeOptions(retention)).toEqual(expected);
      expect(buildLoadTimeRangeOptions(retention)).toEqual([{ label: "实时", value: 0 }, ...expected]);
    }
  });

  it("uses identical sorted integer-hour ranges for load and Ping through 8760 hours", () => {
    const customHours = [8760, 12, 36, 336, 25, 12, 24, 1];
    const expected = [
      { label: "1 小时", value: 1 },
      { label: "4 小时", value: 4 },
      { label: "12 小时", value: 12 },
      { label: "1 天", value: 24 },
      { label: "25 小时", value: 25 },
      { label: "36 小时", value: 36 },
      { label: "7 天", value: 168 },
      { label: "14 天", value: 336 },
      { label: "365 天", value: 8760 },
    ];
    expect(buildPingTimeRangeOptions(720, customHours)).toEqual(expected);
    expect(buildLoadTimeRangeOptions(720, customHours)).toEqual([{ label: "实时", value: 0 }, ...expected]);
  });

  it("shows only fixed history ranges for explicit [] while preserving load realtime", () => {
    expect(buildPingTimeRangeOptions(1, [])).toEqual(fixedRanges);
    expect(buildLoadTimeRangeOptions(1, [])).toEqual([{ label: "实时", value: 0 }, ...fixedRanges]);
  });

  it("rejects invalid hours and never includes realtime in Ping options", () => {
    const customHours = [0, -1, 1.5, NaN, Infinity, 8761, 2];
    const ping = buildPingTimeRangeOptions(48, customHours);
    const load = buildLoadTimeRangeOptions(48, customHours);
    expect(ping.map((range) => range.value)).toEqual([1, 2, 4, 24, 168]);
    expect(load.slice(1)).toEqual(ping);
    expect(ping.every((range) => range.value > 0)).toBe(true);
  });

  it("does not expose mutable shared range objects between charts", () => {
    const load = buildLoadTimeRangeOptions(undefined, [12]);
    load[1].label = "changed";
    expect(buildPingTimeRangeOptions(undefined, [12])[0]).toEqual({ label: "1 小时", value: 1 });
  });
});
