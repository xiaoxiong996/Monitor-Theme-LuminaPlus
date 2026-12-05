import { describe, expect, it } from "vitest";
import type { PingRecord } from "@/types/models";
import {
  downsampleAligned,
  downsampleWeightedAligned,
  insertMetricGapSentinels,
  type TimedMetricPoint,
} from "../chartData";
import { alignPingChartRecords, alignPingChartTimelines } from "../pingChartData";

function sample(time: number, value: number, extra: Partial<PingRecord> = {}) {
  return {
    time,
    record: {
      task_id: 1,
      client: "node-a",
      time: new Date(time * 1000).toISOString(),
      value,
      ...extra,
    },
  };
}

describe("alignPingChartRecords", () => {
  it("retains losses when a successful sample shares the same time anchor", () => {
    const records = [0, 0.5, 2, 2.5, 4, 4.5].map((time, index) =>
      sample(time, index % 2 === 0 ? -1 : 20),
    );
    const result = alignPingChartRecords(records, new Set(["1"]), 0.8);

    expect(result.lossPoints.map((point) => point["1"])).toEqual([50, 50, 50]);
    expect([...result.lossWeightMap.values()].map((point) => point["1"])).toEqual([2, 2, 2]);
  });

  it("preserves aggregate sample weights through alignment and downsampling", () => {
    const result = alignPingChartRecords(
      [
        sample(0, -1, { count: 1, loss: 100 }),
        sample(0.5, 20, { count: 59, loss: 0 }),
        sample(2, -1, { count: 3, loss: 100 }),
      ],
      new Set(["1"]),
      0.8,
    );
    const points = insertMetricGapSentinels(result.lossPoints, { defaultInterval: 1 });
    const reduced = downsampleWeightedAligned(
      points.map((point) => point.time),
      [points.map((point) => point["1"])],
      [points.map((point) => result.lossWeightMap.get(point.time)?.["1"])],
      1,
    );

    expect(result.lossPoints[0]["1"]).toBeCloseTo(100 / 60, 8);
    expect(result.lossWeightMap.get(0)?.["1"]).toBe(60);
    expect(reduced.perTask[0][0]).toBeCloseTo((4 / 63) * 100, 8);
  });

  it("keeps task weights independent and excludes records from unlisted tasks", () => {
    const result = alignPingChartRecords(
      [
        sample(0, -1, { task_id: 99 }),
        sample(0.2, -1, { count: 2 }),
        sample(0.3, 0, { task_id: 2, count: 59 }),
        sample(0.4, 20, { count: 2 }),
      ],
      new Set(["1", "2"]),
      0.8,
    );

    expect(result.lossPoints).toEqual([{ time: 0.2, "1": 50, "2": 0 }]);
    expect(result.lossWeightMap.get(0.2)).toEqual({ time: 0.2, "1": 4, "2": 59 });
    expect(result.latencyPoints[0]["2"]).toBe(0);
  });
});

describe("alignPingChartTimelines", () => {
  it("shares the sorted union of independent metric sentinel times", () => {
    const latency: TimedMetricPoint[] = [
      { time: 120, "1": 12 },
      { time: 60, "1": null },
      { time: 0, "1": 10 },
    ];
    const loss: TimedMetricPoint[] = [
      { time: 0, "1": 0 },
      { time: 90, "1": null },
      { time: 120, "1": 0 },
    ];
    const paired = alignPingChartTimelines(latency, loss);

    expect(paired.times).toEqual([0, 60, 90, 120]);
    expect(paired.latencyPoints.map((point) => point.time)).toEqual(paired.times);
    expect(paired.lossPoints.map((point) => point.time)).toEqual(paired.times);
    expect(paired.latencyPoints[2]).toEqual({ time: 90 });
    expect(paired.lossPoints[1]).toEqual({ time: 60 });
  });

  it("preserves real null breaks and off-phase undefined independently", () => {
    const paired = alignPingChartTimelines(
      [{ time: 0, "1": null, "2": undefined }, { time: 60, "2": 20 }],
      [{ time: 0, "1": 100, "2": undefined }, { time: 30, "2": null }],
    );

    expect(paired.latencyPoints.map((point) => point["1"])).toEqual([
      null, undefined, undefined,
    ]);
    expect(paired.lossPoints.map((point) => point["2"])).toEqual([
      undefined, null, undefined,
    ]);
    expect(paired.latencyPoints[2]["2"]).toBe(20);
    expect(paired.lossPoints[0]["1"]).toBe(100);
  });

  it("keeps measured 100% loss when latency inserts additional null sentinels", () => {
    const aligned = alignPingChartRecords(
      [sample(0, 10), sample(60, -1), sample(420, 20)],
      new Set(["1"]),
      0.8,
    );
    const gapOptions = { intervals: new Map([["1", 60]]), defaultInterval: 60 };
    const latency = insertMetricGapSentinels(aligned.latencyPoints, gapOptions);
    const loss = insertMetricGapSentinels(aligned.lossPoints, gapOptions);
    const paired = alignPingChartTimelines(latency, loss);
    const lossTimeIndex = paired.times.indexOf(60);
    const sentinelIndex = paired.times.indexOf(120);

    expect(sentinelIndex).toBeGreaterThanOrEqual(0);
    expect(paired.latencyPoints[lossTimeIndex]["1"]).toBeNull();
    expect(paired.lossPoints[lossTimeIndex]["1"]).toBe(100);
    expect(paired.latencyPoints[sentinelIndex]["1"]).toBeNull();
    expect(paired.lossPoints[sentinelIndex]["1"]).toBeUndefined();
    expect(aligned.lossWeightMap.get(120)).toBeUndefined();
  });

  it("keeps both downsampling paths on identical X coordinates above 160 points", () => {
    // Missing reports plus measured losses produce different sentinel timelines.
    const records = Array.from({ length: 220 }, (_, index) =>
      sample(index * 60, index === 40 || index === 47 ? -1 : 20),
    ).filter((_, index) => index < 41 || index > 46);
    const aligned = alignPingChartRecords(records, new Set(["1"]), 0.8);
    const gapOptions = { intervals: new Map([["1", 60]]), defaultInterval: 60 };
    const latency = insertMetricGapSentinels(aligned.latencyPoints, gapOptions);
    const loss = insertMetricGapSentinels(aligned.lossPoints, gapOptions);
    expect(latency.map((point) => point.time)).not.toEqual(loss.map((point) => point.time));

    const paired = alignPingChartTimelines(latency, loss);
    expect(paired.times.length).toBeGreaterThan(160);
    const reducedLoss = downsampleWeightedAligned(
      paired.times,
      [paired.lossPoints.map((point) => point["1"])],
      [paired.times.map((time) => aligned.lossWeightMap.get(time)?.["1"])],
      160,
    );
    for (const preservePeaks of [false, true]) {
      const reducedLatency = downsampleAligned(
        paired.times,
        [paired.latencyPoints.map((point) => point["1"])],
        160,
        preservePeaks,
      );
      expect(reducedLatency.times).toHaveLength(160);
      expect(reducedLatency.times).toEqual(reducedLoss.times);
      expect(reducedLatency.perTask[0]).toHaveLength(reducedLoss.perTask[0].length);
    }
  });

  it("does not change 1+59 sample weights when adding latency-only time slots", () => {
    const aligned = alignPingChartRecords(
      [sample(0, -1, { count: 1, loss: 100 }), sample(60, 20, { count: 59, loss: 0 })],
      new Set(["1"]),
      0.8,
    );
    const paired = alignPingChartTimelines(
      [...aligned.latencyPoints, { time: 30, "1": null }],
      aligned.lossPoints,
    );
    const reduced = downsampleWeightedAligned(
      paired.times,
      [paired.lossPoints.map((point) => point["1"])],
      [paired.times.map((time) => aligned.lossWeightMap.get(time)?.["1"])],
      1,
    );

    expect(paired.lossPoints[1]["1"]).toBeUndefined();
    expect(aligned.lossWeightMap.get(30)).toBeUndefined();
    expect(reduced.perTask[0][0]).toBeCloseTo(100 / 60, 8);
  });
});
