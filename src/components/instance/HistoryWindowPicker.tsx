import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  calendarHistoryDateBounds,
  formatHistoryWindow,
  localHistoryDate,
  resolveCalendarHistoryWindow,
  type HistoryWindow,
} from "@/utils/historyWindow";

const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
const inputClass = "history-window-input min-w-0 px-3 py-2 text-[13px]";

export function HistoryWindowPicker({ value, onApply, onClear, disabled = false }: {
  value?: HistoryWindow;
  onApply: (window: HistoryWindow) => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  const [date, setDate] = useState(() => localHistoryDate());
  const [startHour, setStartHour] = useState(0);
  const [endHour, setEndHour] = useState(24);
  const [error, setError] = useState("");
  const id = useId();
  const bounds = calendarHistoryDateBounds();

  return (
    <details className="history-window-picker">
      <summary className="history-window-summary" aria-controls={`${id}-form`}>
        <span className="history-window-summary-copy">
          <span className="text-[13px] font-semibold">按日期和小时查看</span>
          <span role="status" className="history-window-selection">
            {value ? `当前时段：${formatHistoryWindow(value)}` : "选择日期与小时区间"}
          </span>
        </span>
        <span className="history-window-summary-action">
          <span className="history-window-expand">展开</span>
          <span className="history-window-collapse">收起</span>
          <ChevronDown size={16} className="history-window-chevron" aria-hidden="true" />
        </span>
      </summary>
      <form
        id={`${id}-form`}
        className="history-window-body"
        aria-label="按日期和小时查看历史"
        onSubmit={(event) => {
          event.preventDefault();
          if (disabled) return;
          const result = resolveCalendarHistoryWindow(date, startHour, endHour);
          if (!result.ok) { setError(result.error); return; }
          setError("");
          onApply(result.window);
        }}
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-col gap-1 text-[12px] text-[var(--text-secondary)]">
            日期
            <input
              type="date" value={date} min={bounds.min} max={bounds.max} required
              aria-label="历史日期" disabled={disabled} className={inputClass}
              aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
              onChange={(event) => { setDate(event.target.value); setError(""); }}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-[var(--text-secondary)]">
            开始小时
            <select value={startHour} aria-label="开始小时" disabled={disabled} className={inputClass}
              onChange={(event) => { setStartHour(Number(event.target.value)); setError(""); }}>
              {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-[var(--text-secondary)]">
            结束小时
            <select value={endHour} aria-label="结束小时" disabled={disabled} className={inputClass}
              onChange={(event) => { setEndHour(Number(event.target.value)); setError(""); }}>
              {Array.from({ length: 24 }, (_, index) => index + 1).map((hour) => (
                <option key={hour} value={hour}>{hourLabel(hour)}{hour === 24 ? "（次日 00:00）" : ""}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={disabled} className="instance-toggle-button">查看所选时段</button>
          {value && <button type="button" onClick={() => { setError(""); onClear(); }} disabled={disabled}
            className="instance-toggle-button">返回快捷范围</button>}
        </div>
        {error && <p id={`${id}-error`} role="alert" className="text-[12px] text-[var(--status-error)]">{error}</p>}
        <p id={`${id}-help`} className="text-[11px] leading-relaxed text-[var(--text-tertiary)]">
          延迟、丢包与负载共用所选时段。按浏览器本地时区选择当天的整点区间；00:00–24:00 为全天，今天截止到点击查看时。
          最多回看 365 天，实际记录及采样精度以服务端为准；较早的数据可能按多小时汇总，无法还原逐小时细节。
        </p>
      </form>
    </details>
  );
}
