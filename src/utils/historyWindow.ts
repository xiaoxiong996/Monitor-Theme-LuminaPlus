import { MAX_NODE_HISTORY_HOURS } from "@/utils/pingHistoryRanges";

export interface HistoryWindow {
  startMs: number;
  endMs: number;
}

export type CalendarWindowResult =
  | { ok: true; window: HistoryWindow }
  | { ok: false; error: string };

const HOUR_MS = 3_600_000;
const pad = (value: number) => String(value).padStart(2, "0");

/** 日期与整点均使用浏览器本地时区，避免 UTC 转换导致选中的日期前移。 */
export function localHistoryDate(value: Date | number = Date.now()): string {
  const date = typeof value === "number" ? new Date(value) : value;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function calendarHistoryDateBounds(nowMs = Date.now()) {
  return {
    min: localHistoryDate(nowMs - MAX_NODE_HISTORY_HOURS * HOUR_MS),
    max: localHistoryDate(nowMs),
  };
}

/** endHour=24 表示所选日期的次日 00:00；今天尚未发生的部分截止到当前时间。 */
export function resolveCalendarHistoryWindow(
  dateValue: string,
  startHour: number,
  endHour: number,
  nowMs = Date.now(),
): CalendarWindowResult {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  if (!match) return { ok: false, error: "请选择有效日期。" };
  const [, rawYear, rawMonth, rawDay] = match;
  const year = Number(rawYear), month = Number(rawMonth) - 1, day = Number(rawDay);
  const midnight = new Date(year, month, day);
  if (midnight.getFullYear() !== year || midnight.getMonth() !== month || midnight.getDate() !== day) {
    return { ok: false, error: "请选择有效日期。" };
  }
  if (!Number.isInteger(startHour) || startHour < 0 || startHour > 23 ||
      !Number.isInteger(endHour) || endHour < 1 || endHour > 24 || endHour <= startHour) {
    return { ok: false, error: "结束小时必须晚于开始小时；可选择 00:00–24:00。" };
  }
  const start = new Date(year, month, day, startHour);
  const end = new Date(year, month, day, endHour);
  // 夏令时跳过的整点不能悄悄改成另一个小时。
  if (start.getHours() !== startHour || (endHour < 24 && end.getHours() !== endHour)) {
    return { ok: false, error: "所选整点在本地时区不存在，请调整小时。" };
  }
  const startMs = start.getTime();
  const endMs = Math.min(end.getTime(), nowMs);
  if (!Number.isFinite(nowMs) || startMs >= nowMs || endMs <= startMs) {
    return { ok: false, error: "不能查看尚未发生的时间。" };
  }
  if (startMs < nowMs - MAX_NODE_HISTORY_HOURS * HOUR_MS) {
    return { ok: false, error: "最多选择最近 365 天内的时间；实际可用记录以服务端为准。" };
  }
  return { ok: true, window: { startMs, endMs } };
}

export function formatHistoryWindow(window: HistoryWindow): string {
  const format = (ms: number) => {
    const value = new Date(ms);
    return `${localHistoryDate(value)} ${pad(value.getHours())}:${pad(value.getMinutes())}`;
  };
  return `${format(window.startMs)} – ${format(window.endMs)}`;
}

/** 明示服务端的真实汇总粒度，不把前端整点筛选称作逐小时原始数据。 */
export function historyWindowSamplingLabel(intervalSeconds: number | undefined): string {
  if (typeof intervalSeconds !== "number" || !Number.isFinite(intervalSeconds) || intervalSeconds <= 0) {
    return "服务端未提供采样间隔；实际精度以返回记录为准";
  }
  const duration = intervalSeconds >= 3600
    ? `${Number((intervalSeconds / 3600).toFixed(2))} 小时`
    : intervalSeconds >= 60
      ? `${Number((intervalSeconds / 60).toFixed(2))} 分钟`
      : `${Number(intervalSeconds.toFixed(2))} 秒`;
  return intervalSeconds >= 3600
    ? `服务端每 ${duration} 汇总，无法还原更细的原始记录`
    : `服务端采样间隔 ${duration}`;
}
