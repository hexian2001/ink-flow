import { useState, useEffect, useCallback, useRef } from "react";
import type { ConsistencyCheckResult } from "./types";
const API_BASE = "http://127.0.0.1:4101";
interface UseConsistencyOptions { novelId?: string; polling?: boolean; pollingInterval?: number; }
interface UseConsistencyReturn { data: ConsistencyCheckResult | null; loading: boolean; error: string | null; refresh: () => void; isMock: boolean; }
export function useConsistencyCheck(options: UseConsistencyOptions = {}): UseConsistencyReturn {
  const { novelId = "nov_demo_jiuzhou", polling = true, pollingInterval = 10000 } = options;
  const [data, setData] = useState<ConsistencyCheckResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMock, setIsMock] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fetchData = useCallback(async () => {
    try {
      const resp = await fetch(`${API_BASE}/api/v1/consistency/check/${novelId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}), signal: AbortSignal.timeout(5000) });
      if (resp.ok) {
        const json = await resp.json();
        const d = json.data ?? json;
        // API 成功但数据不完整时标记 isMock
        const hasCoreFields = d && typeof d.healthScore === 'number';
        if (!hasCoreFields) {
          setIsMock(true);
          setData(d as ConsistencyCheckResult);
        } else {
          setData({ ...d, novelId, checkedAt: new Date().toISOString() });
          setIsMock(false);
        }
        setError(null);
        return;
      }
      throw new Error(`API ${resp.status}`);
    } catch (e) {
      // 不降级到 mock，设置 error 并保持 data 不变
      setError(e instanceof Error ? e.message : '请求失败');
      setIsMock(false);
    } finally { setLoading(false); }
  }, [novelId]);
  useEffect(() => {
    setLoading(true); fetchData();
    if (polling) timerRef.current = setInterval(fetchData, pollingInterval);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [fetchData, polling, pollingInterval]);
  const refresh = useCallback(() => { setLoading(true); fetchData(); }, [fetchData]);
  return { data, loading, error, refresh, isMock };
}
