export type HomepagePingNodeHistoryDays = Record<string, number[]>;
export type HomepageNodeHistoryHours = Record<string, number[]>;

export const MAX_PING_HISTORY_DAYS = 365;
export const DEFAULT_PING_HISTORY_DAYS: number[] = [30];
export const MAX_NODE_HISTORY_HOURS = 8760;
export const DEFAULT_NODE_HISTORY_HOURS: number[] = [720];

const FIXED_PING_HISTORY_RANGES = [
  { label: "1 小时", value: 1 },
  { label: "4 小时", value: 4 },
  { label: "1 天", value: 24 },
  { label: "7 天", value: 168 },
] as const;

/** 只保留 8–365 天的正整数自定义范围，去重并升序排列。 */
export function normalizePingHistoryDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value.filter(
        (day): day is number =>
          typeof day === "number" &&
          Number.isInteger(day) &&
          day >= 8 &&
          day <= MAX_PING_HISTORY_DAYS,
      ),
    ),
  ).sort((left, right) => left - right);
}

/** 无效 map/entry 会被忽略；空数组是显式设置，因此要保留。 */
export function normalizeHomepagePingNodeHistoryDays(
  value: unknown,
): HomepagePingNodeHistoryDays {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const normalized: HomepagePingNodeHistoryDays = {};
  const entries = Object.entries(value).sort(([left], [right]) =>
    left.trim().localeCompare(right.trim()),
  );
  for (const [rawUuid, rawDays] of entries) {
    const uuid = rawUuid.trim();
    if (!uuid || !Array.isArray(rawDays)) continue;
    // defineProperty 把 __proto__ 也当作普通服务器标识，而不是原型 setter。
    Object.defineProperty(normalized, uuid, {
      value: normalizePingHistoryDays(rawDays),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return normalized;
}

/** 没有该服务器配置时沿用原来的 30 天默认值；显式空数组保持为空。 */
export function resolvePingHistoryDays(
  nodeHistoryDays: HomepagePingNodeHistoryDays,
  uuid: string,
): number[] {
  return Object.prototype.hasOwnProperty.call(nodeHistoryDays, uuid)
    ? [...nodeHistoryDays[uuid]]
    : [...DEFAULT_PING_HISTORY_DAYS];
}

/** 返回固定区间和自定义天数选项，value 使用小时。 */
export function buildPingHistoryRanges(
  customDays: readonly number[] = DEFAULT_PING_HISTORY_DAYS,
): { label: string; value: number }[] {
  return [
    ...FIXED_PING_HISTORY_RANGES.map((range) => ({ ...range })),
    ...normalizePingHistoryDays(customDays).map((days) => ({
      label: `${days} 天`,
      value: days * 24,
    })),
  ];
}

/** 未配置自定义天数时，图表默认仍为 7 天。 */
export function defaultPingHistoryHours(
  customDays: readonly number[] = DEFAULT_PING_HISTORY_DAYS,
): number {
  const days = normalizePingHistoryDays(customDays);
  return (days.length > 0 ? days[days.length - 1] : 7) * 24;
}

/** 只保留 1–8760 小时的整数范围，去重并升序排列。 */
export function normalizeNodeHistoryHours(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value.filter(
        (hours): hours is number =>
          typeof hours === "number" &&
          Number.isInteger(hours) &&
          hours >= 1 &&
          hours <= MAX_NODE_HISTORY_HOURS,
      ),
    ),
  ).sort((left, right) => left - right);
}

/** 归一化节点范围 map；trim 后的任意非空 UUID（包括特殊对象键）均安全保存。 */
export function normalizeHomepageNodeHistoryHours(
  value: unknown,
): HomepageNodeHistoryHours {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const normalized: HomepageNodeHistoryHours = {};
  const entries = Object.entries(value).sort(([left], [right]) =>
    left.trim().localeCompare(right.trim()),
  );
  for (const [rawUuid, rawHours] of entries) {
    const uuid = rawUuid.trim();
    if (!uuid || !Array.isArray(rawHours)) continue;
    Object.defineProperty(normalized, uuid, {
      value: normalizeNodeHistoryHours(rawHours),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return normalized;
}

/** 新小时字段优先于旧天数字段；两者均缺失时使用 30 天默认值。 */
export function resolveNodeHistoryHours(
  nodeHours: HomepageNodeHistoryHours,
  legacyDays: HomepagePingNodeHistoryDays,
  uuid: string,
): number[] {
  if (Object.prototype.hasOwnProperty.call(nodeHours, uuid)) {
    return [...nodeHours[uuid]];
  }
  if (Object.prototype.hasOwnProperty.call(legacyDays, uuid)) {
    return normalizePingHistoryDays(legacyDays[uuid]).map((days) => days * 24);
  }
  return [...DEFAULT_NODE_HISTORY_HOURS];
}

/** 供小时/天输入共用的纯校验和换算：天数转换为精确的整数小时。 */
export function parseNodeHistoryHoursInput(
  value: string,
  unit: "hours" | "days",
): number | null {
  const input = value.trim();
  if (!/^\d+$/.test(input)) return null;
  const amount = Number(input);
  const maximum = unit === "days" ? MAX_PING_HISTORY_DAYS : MAX_NODE_HISTORY_HOURS;
  if (!Number.isInteger(amount) || amount < 1 || amount > maximum) return null;
  return unit === "days" ? amount * 24 : amount;
}

/** 用适合用户阅读的单位格式化整数小时。 */
export function formatNodeHistoryHours(hours: number): string {
  return hours % 24 === 0 ? `${hours / 24} 天` : `${hours} 小时`;
}

export function resetNodeHistoryOverrides(
  nodeHours: HomepageNodeHistoryHours,
  legacyDays: HomepagePingNodeHistoryDays,
  uuid: string,
): {
  nodeHistoryHours: HomepageNodeHistoryHours;
  legacyDays: HomepagePingNodeHistoryDays;
} {
  const nextHours = { ...nodeHours };
  const nextDays = { ...legacyDays };
  delete nextHours[uuid];
  delete nextDays[uuid];
  return { nodeHistoryHours: nextHours, legacyDays: nextDays };
}

/** 固定四档与有效自定义小时范围合并，按小时去重升序并返回新对象。 */
export function buildNodeHistoryRanges(
  customHours: readonly number[] = DEFAULT_NODE_HISTORY_HOURS,
): { label: string; value: number }[] {
  const byHours = new Map<number, string>();
  for (const range of FIXED_PING_HISTORY_RANGES) {
    byHours.set(range.value, range.label);
  }
  for (const hours of normalizeNodeHistoryHours(customHours)) {
    if (!byHours.has(hours)) byHours.set(hours, formatNodeHistoryHours(hours));
  }
  return Array.from(byHours, ([value, label]) => ({ label, value })).sort(
    (left, right) => left.value - right.value,
  );
}
