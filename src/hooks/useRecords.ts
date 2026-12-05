import { useQuery } from "@tanstack/react-query";
import { getLoadRecords, getPingRecords } from "@/services/api";
import type { HistoryWindow } from "@/utils/historyWindow";

const RECORD_QUERY_OPTIONS = {
  staleTime: 300_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export function useLoadRecords(uuid: string, hours = 6, enabled = true, window?: HistoryWindow) {
  return useQuery({
    queryKey: ["records", "load", uuid, hours, window?.startMs, window?.endMs],
    queryFn: ({ signal }) => getLoadRecords(uuid, hours, { signal, window }),
    ...RECORD_QUERY_OPTIONS,
    enabled: Boolean(uuid) && enabled,
  });
}

// stats 已并入 getPingRecords 的同一次请求(response.stats),不再单独发起查询。
export function usePingRecords(uuid: string, hours = 6, enabled = true, window?: HistoryWindow) {
  return useQuery({
    queryKey: ["records", "ping", uuid, hours, window?.startMs, window?.endMs],
    queryFn: ({ signal }) => getPingRecords(uuid, hours, { signal, window }),
    ...RECORD_QUERY_OPTIONS,
    enabled: Boolean(uuid) && enabled,
  });
}
