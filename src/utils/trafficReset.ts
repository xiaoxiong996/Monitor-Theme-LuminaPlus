export interface TrafficResetDisplay {
  label: string;
  title: string;
}

/** monitor 的公开节点字段是每月重置日（1–31），不是时间戳或续费到期日。 */
export function normalizeTrafficResetDay(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 31
    ? value
    : null;
}

/** 保留原浏览器本地日历日倒计时，计划日改为后端独立字段。 */
export function getTrafficResetDisplay(resetDay: unknown, now: number): TrafficResetDisplay | null {
  const day = normalizeTrafficResetDay(resetDay);
  if (day == null || !Number.isFinite(now)) return null;
  const today = new Date(now);
  if (!Number.isFinite(today.getTime())) return null;
  const year = today.getFullYear();
  const month = today.getMonth();
  const monthlyDate = (monthIndex: number) =>
    new Date(year, monthIndex, Math.min(day, new Date(year, monthIndex + 1, 0).getDate()));
  let next = monthlyDate(month);
  // 沿用原显示规则：重置日当天始终显示“今日重置”，次日进入下月周期。
  if (next.getDate() < today.getDate()) next = monthlyDate(month + 1);
  // 按日历日而非经过的24小时计数，避免夏令时产生23/25小时的一天。
  const ordinal = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const days = (ordinal(next) - ordinal(today)) / 86_400_000;
  const dateLabel = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  return {
    label: days === 0 ? "今日重置" : `${days}天后重置`,
    title: `流量重置日：${dateLabel} · 每月${day}日重置（不足该日取月末）；按浏览器本地日期估算，实际重置以服务端账单时区及时间为准。`,
  };
}
