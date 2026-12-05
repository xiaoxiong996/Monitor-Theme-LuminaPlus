import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import "uplot/dist/uPlot.min.css";
import { InstanceDetails } from "@/components/instance/InstanceDetails";
import { PingChart } from "@/components/instance/PingChart";
import { LoadChart } from "@/components/instance/LoadChart";
import { HistoryWindowPicker } from "@/components/instance/HistoryWindowPicker";
import type { HistoryWindow } from "@/utils/historyWindow";
import { Spinner } from "@/components/ui/Spinner";
import {
  buildLoadTimeRangeOptions,
  buildPingTimeRangeOptions,
} from "@/components/instance/chartShared";
import { useNodeMeta, useNodeStoreStatus } from "@/hooks/useNode";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { resolveNodeHistoryHours } from "@/utils/pingHistoryRanges";

type TimeRangeOption = ReturnType<typeof buildLoadTimeRangeOptions>[number];

function RangeSelector({
  ranges,
  value,
  onChange,
}: {
  ranges: TimeRangeOption[];
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="instance-segmented is-scrollable">
      {ranges.map((range) => (
        <button
          key={range.value}
          type="button"
          data-active={value === range.value ? "true" : "false"}
          aria-pressed={value === range.value}
          onClick={() => onChange(range.value)}
        >
          {range.label}
        </button>
      ))}
    </div>
  );
}

export function Instance() {
  const { uuid } = useParams<{ uuid: string }>();
  const themeSettings = useThemeSettings();
  const meta = useNodeMeta(uuid ?? "");
  const storeStatus = useNodeStoreStatus(Boolean(uuid));
  const [chartType, setChartType] = useState<"load" | "ping">("load");
  const [historySelection, setHistorySelection] = useState<{
    uuid: string;
    rangeKey: string;
    hours: number;
  } | null>(null);
  const [calendarSelection, setCalendarSelection] = useState<{ uuid: string; window: HistoryWindow } | null>(null);
  const historyWindow = calendarSelection?.uuid === uuid ? calendarSelection?.window : undefined;
  const chartControlsRef = useRef<HTMLDivElement | null>(null);

  const customHistoryHours = useMemo(
    () => resolveNodeHistoryHours(
      themeSettings.homepageNodeHistoryHours,
      themeSettings.homepagePingNodeHistoryDays,
      uuid ?? "",
    ),
    [themeSettings.homepageNodeHistoryHours, themeSettings.homepagePingNodeHistoryDays, uuid],
  );
  const loadRanges = useMemo(
    () => buildLoadTimeRangeOptions(undefined, customHistoryHours),
    [customHistoryHours],
  );
  const pingRanges = useMemo(
    () => buildPingTimeRangeOptions(undefined, customHistoryHours),
    [customHistoryHours],
  );
  const historyRangeKey = pingRanges.map((range) => range.value).join(",");
  // 小时范围与手选在两种图表间共享；换节点或异步配置变化时直接使用该节点最长档。
  const matchingSelection =
    historySelection !== null &&
    historySelection.uuid === uuid &&
    historySelection.rangeKey === historyRangeKey &&
    (historySelection.hours === 0 || pingRanges.some((range) => range.value === historySelection.hours))
      ? historySelection
      : null;
  const windowHours = historyWindow
    ? Math.max(1, Math.ceil((historyWindow.endMs - historyWindow.startMs) / 3_600_000))
    : null;
  const pingHours = windowHours ?? (matchingSelection && matchingSelection.hours > 0
    ? matchingSelection.hours
    : pingRanges[pingRanges.length - 1].value);
  const loadHours = windowHours ?? matchingSelection?.hours ?? pingHours;
  const showPingChart = themeSettings.isReady && themeSettings.showPingChart;

  const alignCharts = useCallback(() => {
    const frame = window.requestAnimationFrame(() => {
      const element = chartControlsRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.top >= 0 && rect.top < window.innerHeight) return;
      element.scrollIntoView({ behavior: "auto", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    setCalendarSelection((selection) => selection?.uuid === uuid ? selection : null);
  }, [uuid]);

  useEffect(() => {
    // 离开节点或范围配置变化后清除手选，返回该节点时也从最长档开始。
    setHistorySelection((selection) =>
      selection && (selection.uuid !== uuid || selection.rangeKey !== historyRangeKey)
        ? null
        : selection,
    );
  }, [historyRangeKey, uuid]);

  useEffect(() => {
    if (!showPingChart && chartType === "ping") {
      setChartType("load");
    }
  }, [chartType, showPingChart]);

  if (!uuid) return null;

  if (!meta) {
    const message = storeStatus.hydrated
      ? "找不到这个实例，它可能已被删除或链接无效。"
      : storeStatus.nodeInfoError
        ? "节点列表加载失败，系统正在自动重试。"
        : null;
    return (
      <div className="flex flex-col gap-5 py-2">
        <Link to="/" className="instance-page-back">
          <ChevronLeft size={14} />
          返回
        </Link>
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
          {message ? (
            <>
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                {storeStatus.hydrated ? "实例不存在" : "暂时无法加载实例"}
              </div>
              <p className="text-[13px] text-[var(--text-secondary)]">{message}</p>
            </>
          ) : (
            <Spinner size={24} label="正在加载实例" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 py-2">
      <Link
        to="/"
        className="instance-page-back"
      >
        <ChevronLeft size={14} />
        返回
      </Link>
      <InstanceDetails uuid={uuid} onNodeReady={alignCharts} />
      <div ref={chartControlsRef} className="instance-chart-controls">
        <div className="instance-segmented">
          <button
            type="button"
            data-active={chartType === "load" ? "true" : "false"}
            aria-pressed={chartType === "load"}
            onClick={() => {
              startTransition(() => setChartType("load"));
            }}
          >
            负载
          </button>
          {showPingChart && (
            <button
              type="button"
              data-active={chartType === "ping" ? "true" : "false"}
              aria-pressed={chartType === "ping"}
              onClick={() => {
                startTransition(() => {
                  setChartType("ping");
                  // 实时仅用于负载；切到 Ping 时两图回到当前服务器最长历史档。
                  setHistorySelection((selection) => selection?.hours === 0 ? null : selection);
                });
              }}
            >
              Ping
            </button>
          )}
        </div>
        {chartType === "load" && (
          <RangeSelector
            ranges={loadRanges}
            value={historyWindow ? -1 : loadHours}
            onChange={(value) => startTransition(() => {
              setCalendarSelection(null);
              setHistorySelection({ uuid, rangeKey: historyRangeKey, hours: value });
            })}
          />
        )}
        {chartType === "ping" && showPingChart && (
          <RangeSelector
            ranges={pingRanges}
            value={historyWindow ? -1 : pingHours}
            onChange={(value) => startTransition(() => {
              setCalendarSelection(null);
              setHistorySelection({ uuid, rangeKey: historyRangeKey, hours: value });
            })}
          />
        )}
      </div>
      <HistoryWindowPicker
        key={uuid}
        value={historyWindow}
        disabled={!themeSettings.isReady}
        onApply={(window) => startTransition(() => {
          setHistorySelection(null);
          setCalendarSelection({ uuid, window });
        })}
        onClear={() => startTransition(() => setCalendarSelection(null))}
      />
      <div className="instance-chart-stage">
        <div
          className="instance-chart-view"
          hidden={chartType !== "load"}
          aria-hidden={chartType !== "load"}
        >
          <LoadChart uuid={uuid} hours={loadHours} window={historyWindow} active={themeSettings.isReady && chartType === "load"} />
        </div>
        <div
          className="instance-chart-view"
          hidden={chartType !== "ping"}
          aria-hidden={chartType !== "ping"}
        >
          {showPingChart ? (
            <PingChart
              uuid={uuid}
              hours={pingHours}
              window={historyWindow}
              active={chartType === "ping"}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
