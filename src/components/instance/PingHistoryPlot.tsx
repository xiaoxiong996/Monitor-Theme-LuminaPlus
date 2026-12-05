import { useMemo, useRef, useState } from "react";
import UplotReact from "uplot-react";
import type uPlot from "uplot";
import { resolvePingPlotTimeRange } from "./pingChartData";
import { ChartTooltip } from "./ChartParts";
import {
  buildChartTooltipHooks,
  createTimeAxisFormatter,
  getAxisColors,
  type ChartTooltipState,
} from "./chartShared";

export interface PingChartSeries {
  id: number;
  label: string;
  color: string;
  show: boolean;
}

export function PingHistoryPlot({
  data,
  metric,
  series,
  syncKey,
  hours,
  isDark,
  connectNulls,
  xRange,
  width,
  height,
}: {
  data: uPlot.AlignedData;
  metric: "latency" | "loss";
  series: PingChartSeries[];
  syncKey: string;
  hours: number;
  isDark: boolean;
  connectNulls: boolean;
  xRange: [number, number] | null;
  width: number;
  height: number;
}) {
  const dataRef = useRef(data);
  // uplot-react can update data without replacing its hooks.
  dataRef.current = data;
  const [tooltip, setTooltip] = useState<ChartTooltipState>({
    show: false,
    left: 0,
    top: 0,
    rows: [],
    time: "",
  });

  const yRange = useMemo<[number, number]>(() => {
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    series.forEach((line, index) => {
      if (!line.show) return;
      for (const value of data[index + 1] ?? []) {
        if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      }
    });
    if (metric === "loss") {
      return [0, max <= 5 ? 5 : max <= 10 ? 10 : max <= 25 ? 25 : max <= 50 ? 50 : 100];
    }
    if (min === Number.POSITIVE_INFINITY) return [0, 100];
    const pad = min === max ? Math.max(5, min * 0.1) : Math.max(5, (max - min) * 0.12);
    return [Math.max(0, min - pad), max + pad];
  }, [data, metric, series]);

  const options = useMemo<uPlot.Options>(() => {
    const { grid, text } = getAxisColors(isDark);
    const tooltipHooks = buildChartTooltipHooks({
      dataRef,
      rangeHours: hours,
      estimatedWidth: 196,
      setTooltip,
      buildRows: (idx) =>
        series.flatMap((line, index) => {
          if (!line.show) return [];
          const value = dataRef.current[index + 1]?.[idx];
          return [{
            label: line.label,
            color: line.color,
            value: typeof value === "number" && Number.isFinite(value)
              ? `${value.toFixed(1)}${metric === "loss" ? "%" : " ms"}`
              : "—",
          }];
        }),
    });
    return {
      width,
      height,
      padding: [10, 14, 12, 2],
      cursor: {
        y: false,
        drag: { x: true, y: false },
        // Both charts have the same time slots, including missing data. Never
        // move a hover marker to a neighboring sample when a slot is empty.
        dataIdx: (_self, _seriesIdx, idx) => idx,
        sync: { key: syncKey, scales: ["x", null], setSeries: false },
      },
      legend: { show: false },
      scales: {
        x: xRange
          ? {
              time: true,
              auto: false,
              min: xRange[0],
              max: xRange[1],
              // A combined options/data update can reset x before initialization commits.
              range: (_self, min, max) => resolvePingPlotTimeRange(xRange, min, max),
            }
          : { time: true },
        y: { auto: false, range: yRange },
      },
      axes: [
        {
          stroke: text,
          grid: { stroke: grid, width: 1 },
          ticks: { stroke: grid },
          size: 36,
          values: createTimeAxisFormatter(hours),
        },
        {
          stroke: text,
          grid: { stroke: grid, width: 1 },
          ticks: { stroke: grid },
          // Equal axis widths keep the two plotting areas aligned horizontally.
          size: 54,
          values: (_self, splits) => splits.map((value) => metric === "loss"
            ? `${Number(value.toFixed(1))}%`
            : value === 0 ? "" : `${Math.round(value)} ms`),
        },
      ],
      series: [
        { label: "time" },
        ...series.map((line) => ({
          label: line.label,
          stroke: line.color,
          show: line.show,
          width: 1.7,
          spanGaps: connectNulls,
          points: { show: false },
        })),
      ],
      hooks: {
        init: [
          (u) => {
            u.root.setAttribute("role", "img");
            u.root.setAttribute("aria-label", `Ping ${metric === "loss" ? "丢包率" : "延迟"}历史图表，共 ${series.length} 条线路`);
          },
          tooltipHooks.onInit,
        ],
        destroy: [tooltipHooks.onDestroy],
        setCursor: [tooltipHooks.onSetCursor],
      },
    };
  }, [connectNulls, height, hours, isDark, metric, series, syncKey, width, xRange, yRange]);

  return (
    <div className="instance-uplot-wrap">
      <UplotReact options={options} data={data} />
      <ChartTooltip tooltip={tooltip} />
    </div>
  );
}
