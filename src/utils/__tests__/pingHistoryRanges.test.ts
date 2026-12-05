import { describe, expect, it } from "vitest";
import {
  buildNodeHistoryRanges,
  buildPingHistoryRanges,
  DEFAULT_NODE_HISTORY_HOURS,
  defaultPingHistoryHours,
  DEFAULT_PING_HISTORY_DAYS,
  formatNodeHistoryHours,
  MAX_NODE_HISTORY_HOURS,
  MAX_PING_HISTORY_DAYS,
  normalizeHomepageNodeHistoryHours,
  normalizeHomepagePingNodeHistoryDays,
  normalizeNodeHistoryHours,
  normalizePingHistoryDays,
  parseNodeHistoryHoursInput,
  resetNodeHistoryOverrides,
  resolveNodeHistoryHours,
  resolvePingHistoryDays,
  type HomepageNodeHistoryHours,
} from "@/utils/pingHistoryRanges";

const fixedRanges = [
  { label: "1 小时", value: 1 },
  { label: "4 小时", value: 4 },
  { label: "1 天", value: 24 },
  { label: "7 天", value: 168 },
];

describe("normalizePingHistoryDays", () => {
  it("keeps both inclusive boundaries, sorts, and deduplicates without mutating input", () => {
    const input = [365, 30, 8, 30, 14, 365];
    expect(MAX_PING_HISTORY_DAYS).toBe(365);
    expect(normalizePingHistoryDays(input)).toEqual([8, 14, 30, 365]);
    expect(input).toEqual([365, 30, 8, 30, 14, 365]);
  });

  it("rejects out-of-range, fractional, coercible, and non-finite values", () => {
    expect(
      normalizePingHistoryDays([
        -1, 0, 1, 4, 7, 7.9, 8.1, 364.9, 366, 1000,
        NaN, Infinity, -Infinity, "8", "30", null, undefined, true, {}, [30], 8, 365,
      ]),
    ).toEqual([8, 365]);
  });

  it.each([undefined, null, false, 30, "30", {}, new Set([30])])(
    "ignores a non-array value: %s",
    (input) => {
      expect(normalizePingHistoryDays(input)).toEqual([]);
    },
  );
});

describe("normalizeHomepagePingNodeHistoryDays", () => {
  it("trims and orders server keys, ignores invalid entries, and preserves explicit empty arrays", () => {
    const normalized = normalizeHomepagePingNodeHistoryDays({
      " node-z ": [90, 30, 90],
      "node-b": [],
      "node-a": [7, "30", 30, 365, 366],
      "node-invalid": "30",
      "node-null": null,
      "node-object": { days: [30] },
      "   ": [30],
    });

    expect(normalized).toEqual({ "node-a": [30, 365], "node-b": [], "node-z": [30, 90] });
    expect(Object.keys(normalized)).toEqual(["node-a", "node-b", "node-z"]);
    expect(Object.hasOwn(normalized, "node-invalid")).toBe(false);
    expect(Object.hasOwn(normalized, "node-b")).toBe(true);
  });

  it("keeps an all-invalid array as an explicit empty override", () => {
    const normalized = normalizeHomepagePingNodeHistoryDays({ node: [0, 7, 366, "30"] });
    expect(normalized).toEqual({ node: [] });
    expect(resolvePingHistoryDays(normalized, "node")).toEqual([]);
  });

  it.each([undefined, null, false, 30, "30", [], [[30]]])(
    "rejects a non-map value: %s",
    (input) => {
      expect(normalizeHomepagePingNodeHistoryDays(input)).toEqual({});
    },
  );

  it("only reads own entries and safely preserves special server keys through JSON", () => {
    const input = JSON.parse('{"__proto__":[90,30,30],"constructor":[],"toString":[8]}');
    const normalized = normalizeHomepagePingNodeHistoryDays(input);

    expect(Object.getPrototypeOf(normalized)).toBe(Object.prototype);
    expect(Object.hasOwn(normalized, "__proto__")).toBe(true);
    expect(resolvePingHistoryDays(normalized, "__proto__")).toEqual([30, 90]);
    expect(resolvePingHistoryDays(normalized, "constructor")).toEqual([]);
    expect(resolvePingHistoryDays(normalized, "toString")).toEqual([8]);
    expect(normalizeHomepagePingNodeHistoryDays(JSON.parse(JSON.stringify(normalized)))).toEqual(
      normalized,
    );

    const inherited = Object.create({ "inherited-node": [90] });
    inherited["own-node"] = [14];
    expect(normalizeHomepagePingNodeHistoryDays(inherited)).toEqual({ "own-node": [14] });
    expect(resolvePingHistoryDays({}, "__proto__")).toEqual([30]);
    expect(resolvePingHistoryDays({}, "constructor")).toEqual([30]);
  });

  it("isolates normalized arrays from the input and from other servers", () => {
    const shared = [30, 90];
    const normalized = normalizeHomepagePingNodeHistoryDays({ a: shared, b: shared });
    normalized.a.push(365);
    expect(shared).toEqual([30, 90]);
    expect(normalized.b).toEqual([30, 90]);
  });
});

describe("per-server history ranges", () => {
  it("uses 30 days for a missing entry and 7 days for an explicit empty entry", () => {
    expect(DEFAULT_PING_HISTORY_DAYS).toEqual([30]);
    expect(resolvePingHistoryDays({}, "node")).toEqual([30]);
    expect(defaultPingHistoryHours(resolvePingHistoryDays({}, "node"))).toBe(30 * 24);
    expect(buildPingHistoryRanges()).toEqual([...fixedRanges, { label: "30 天", value: 720 }]);

    const nodeHistoryDays = normalizeHomepagePingNodeHistoryDays({ node: [] });
    expect(resolvePingHistoryDays(nodeHistoryDays, "node")).toEqual([]);
    expect(buildPingHistoryRanges(resolvePingHistoryDays(nodeHistoryDays, "node"))).toEqual(fixedRanges);
    expect(defaultPingHistoryHours(resolvePingHistoryDays(nodeHistoryDays, "node"))).toBe(7 * 24);
    expect(resolvePingHistoryDays(nodeHistoryDays, "another-node")).toEqual([30]);
  });

  it("preserves all fixed ranges, adds sorted custom ranges in hours, and defaults to the longest", () => {
    const days = [365, 8, 90, 30, 8];
    expect(buildPingHistoryRanges(days)).toEqual([
      ...fixedRanges,
      { label: "8 天", value: 192 },
      { label: "30 天", value: 720 },
      { label: "90 天", value: 2160 },
      { label: "365 天", value: 8760 },
    ]);
    expect(defaultPingHistoryHours(days)).toBe(365 * 24);
    expect(defaultPingHistoryHours()).toBe(30 * 24);
    expect(defaultPingHistoryHours([7, 366])).toBe(7 * 24);
  });

  it("returns independent resolved arrays and range objects", () => {
    const nodeHistoryDays = { a: [30, 90] };
    const resolved = resolvePingHistoryDays(nodeHistoryDays, "a");
    resolved.push(365);
    expect(nodeHistoryDays.a).toEqual([30, 90]);

    const missing = resolvePingHistoryDays(nodeHistoryDays, "missing");
    missing.push(365);
    expect(resolvePingHistoryDays({}, "another-missing")).toEqual([30]);
    expect(DEFAULT_PING_HISTORY_DAYS).toEqual([30]);

    const ranges = buildPingHistoryRanges([]);
    ranges[0].label = "changed";
    ranges[0].value = 999;
    ranges.pop();
    expect(buildPingHistoryRanges([])).toEqual(fixedRanges);
  });

  it("restores the missing-entry default by deletion while leaving another server unchanged", () => {
    const nodeHistoryDays = normalizeHomepagePingNodeHistoryDays({ a: [], b: [14, 90] });
    delete nodeHistoryDays.a;
    expect(resolvePingHistoryDays(nodeHistoryDays, "a")).toEqual([30]);
    expect(resolvePingHistoryDays(nodeHistoryDays, "b")).toEqual([14, 90]);
  });
});

describe("normalizeNodeHistoryHours", () => {
  it("keeps inclusive 1 and 8760 hour boundaries, sorting and deduplicating", () => {
    expect(MAX_NODE_HISTORY_HOURS).toBe(8760);
    expect(normalizeNodeHistoryHours([8760, 1, 24, 1, 8760])).toEqual([1, 24, 8760]);
  });

  it("rejects decimals, out-of-range numbers, strings, and non-number values", () => {
    expect(
      normalizeNodeHistoryHours([
        0, -1, 8761, 1.5, 24.1, "1", "8760", null, undefined, true, {}, [24], NaN, Infinity,
      ]),
    ).toEqual([]);
  });

  it.each([undefined, null, false, 24, "24", {}, new Set([24])])(
    "ignores a non-array value: %s",
    (input) => expect(normalizeNodeHistoryHours(input)).toEqual([]),
  );
});

describe("normalizeHomepageNodeHistoryHours", () => {
  it("trims keys, ignores invalid entries, keeps explicit empty arrays and special keys", () => {
    const normalized = normalizeHomepageNodeHistoryHours(JSON.parse(
      '{" node-z ":[8760,24,24],"node-empty":[],"node-invalid":"24"," ":[1],"__proto__":[1],"constructor":[24]}',
    ));
    expect(Object.keys(normalized)).toEqual(["__proto__", "constructor", "node-empty", "node-z"]);
    expect(Object.hasOwn(normalized, "__proto__")).toBe(true);
    expect(normalized["__proto__"]).toEqual([1]);
    expect(normalized["node-empty"]).toEqual([]);
    expect(normalized["node-z"]).toEqual([24, 8760]);
    expect(Object.hasOwn(normalized, "node-invalid")).toBe(false);
    expect(normalizeHomepageNodeHistoryHours(JSON.parse(JSON.stringify(normalized)))).toEqual(normalized);
  });

  it("isolates per-node arrays and ignores inherited map entries", () => {
    const shared = [24, 48];
    const input = Object.assign(Object.create({ inherited: [72] }), { a: shared, b: shared });
    const normalized = normalizeHomepageNodeHistoryHours(input);
    normalized.a.push(72);
    expect(shared).toEqual([24, 48]);
    expect(normalized.b).toEqual([24, 48]);
    expect(Object.hasOwn(normalized, "inherited")).toBe(false);
  });
});

describe("per-server hourly history ranges", () => {
  it("prefers own hour overrides, then converts legacy days, and keeps explicit empty entries", () => {
    const hours: HomepageNodeHistoryHours = { preferred: [24, 168], empty: [] };
    const legacy = normalizeHomepagePingNodeHistoryDays({ preferred: [30], fallback: [8, 30], empty: [14] });
    expect(resolveNodeHistoryHours(hours, legacy, "preferred")).toEqual([24, 168]);
    expect(resolveNodeHistoryHours(hours, legacy, "fallback")).toEqual([192, 720]);
    expect(resolveNodeHistoryHours(hours, legacy, "empty")).toEqual([]);
    expect(resolveNodeHistoryHours({}, legacy, "missing")).toEqual([720]);
    expect(DEFAULT_NODE_HISTORY_HOURS).toEqual([720]);
  });

  it("validates hours and converts actual integer day input to hours", () => {
    expect(parseNodeHistoryHoursInput("1", "hours")).toBe(1);
    expect(parseNodeHistoryHoursInput("8760", "hours")).toBe(8760);
    expect(parseNodeHistoryHoursInput("1", "days")).toBe(24);
    expect(parseNodeHistoryHoursInput("365", "days")).toBe(8760);
    for (const value of ["0", "8761", "1.5", "-1", "1e2", "abc"]) {
      expect(parseNodeHistoryHoursInput(value, "hours")).toBeNull();
    }
    expect(parseNodeHistoryHoursInput("0", "days")).toBeNull();
    expect(parseNodeHistoryHoursInput("366", "days")).toBeNull();
  });

  it("formats exact hours and builds deduplicated, sorted, cloned options", () => {
    expect(formatNodeHistoryHours(24)).toBe("1 天");
    expect(formatNodeHistoryHours(25)).toBe("25 小时");
    expect(buildNodeHistoryRanges()).toEqual([...fixedRanges, { label: "30 天", value: 720 }]);
    expect(buildNodeHistoryRanges([8760, 1, 25, 168, 24, 8760])).toEqual([
      { label: "1 小时", value: 1 },
      { label: "4 小时", value: 4 },
      { label: "1 天", value: 24 },
      { label: "7 天", value: 168 },
      { label: "25 小时", value: 25 },
      { label: "365 天", value: 8760 },
    ].sort((left, right) => left.value - right.value));
    expect(buildNodeHistoryRanges([])).toEqual(fixedRanges);
    const result = buildNodeHistoryRanges([]);
    result[0].label = "changed";
    result.pop();
    expect(buildNodeHistoryRanges([])).toEqual(fixedRanges);
  });

  it("resets both maps for one node without disturbing other nodes", () => {
    const hours = normalizeHomepageNodeHistoryHours({ a: [24], b: [8760] });
    const days = normalizeHomepagePingNodeHistoryDays({ a: [30], b: [90] });
    const reset = resetNodeHistoryOverrides(hours, days, "a");
    expect(Object.hasOwn(reset.nodeHistoryHours, "a")).toBe(false);
    expect(Object.hasOwn(reset.legacyDays, "a")).toBe(false);
    expect(resolveNodeHistoryHours(reset.nodeHistoryHours, reset.legacyDays, "a")).toEqual([720]);
    expect(reset.nodeHistoryHours.b).toEqual([8760]);
    expect(reset.legacyDays.b).toEqual([90]);
    expect(hours.a).toEqual([24]);
    expect(days.a).toEqual([30]);
  });
});
