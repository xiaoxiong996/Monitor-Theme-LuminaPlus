import { describe, expect, it } from "vitest";
import { resolvePingPlotTimeRange } from "../pingChartData";

describe("Ping plot time range during smoothing updates", () => {
  const requested: [number, number] = [1_760_000_000, 1_762_592_000];

  it("restores the requested range when a combined options/data update clears both bounds", () => {
    expect(resolvePingPlotTimeRange(requested, null, null)).toEqual(requested);
  });

  it("recovers from a partially initialized time scale", () => {
    expect(resolvePingPlotTimeRange(requested, undefined, requested[1])).toEqual(requested);
    expect(resolvePingPlotTimeRange(requested, requested[0], null)).toEqual(requested);
  });

  it("preserves a valid drag-zoom range rather than fixing the axis to the full window", () => {
    const zoomed: [number, number] = [requested[0] + 3_600, requested[0] + 7_200];
    expect(resolvePingPlotTimeRange(requested, ...zoomed)).toEqual(zoomed);
  });

  it("keeps zero as a valid scale boundary", () => {
    expect(resolvePingPlotTimeRange(requested, 0, 3_600)).toEqual([0, 3_600]);
  });
});
