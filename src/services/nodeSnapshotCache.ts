import type { NodeMetrics } from "@/types/models";

const STORAGE_KEY = "lumina-node-snapshots-v1";
const NUMBER_KEYS: Array<Exclude<keyof NodeMetrics, "online">> = [
  "cpuPct", "ramUsed", "ramTotal", "ramPct", "swapUsed", "swapTotal",
  "diskUsed", "diskTotal", "diskPct", "netUp", "netDown", "trafficUp",
  "trafficDown", "uptime", "load1", "load5", "load15", "process",
  "connectionsTcp", "connectionsUdp", "updatedAt",
];

function isSnapshot(value: unknown): value is NodeMetrics {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return NUMBER_KEYS.every((key) => typeof record[key] === "number" && Number.isFinite(record[key])) &&
    (record.updatedAt as number) > 0;
}

/** 保存实际收到的最后一帧；浏览器禁用存储时仍可使用内存快照。 */
export function readNodeSnapshots(): Map<string, NodeMetrics> {
  const snapshots = new Map<string, NodeMetrics>();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return snapshots;
    for (const [uuid, value] of Object.entries(stored)) {
      if (isSnapshot(value)) snapshots.set(uuid, { ...value, online: false });
    }
  } catch { /* 存储不可用或旧快照损坏时，从实际上报重新建立。 */ }
  return snapshots;
}

export function writeNodeSnapshots(metrics: Record<string, NodeMetrics>): void {
  try {
    const entries = Object.entries(metrics).filter(([, value]) => isSnapshot(value));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch { /* 不让存储配额或浏览器设置影响监控轮询。 */ }
}
