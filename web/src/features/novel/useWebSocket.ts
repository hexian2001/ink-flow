import { useEffect, useRef, useState, useCallback } from 'react';
export interface WsMessage { type: string; data: Record<string, unknown>; timestamp?: number; }
interface UseWsOptions { onMessage?: (msg: WsMessage) => void; }

/**
 * 实时事件 WS hook
 * - 自动重连（仅在真正建立过连接后才重连，避免 CONNECTING 状态被无意义重启）
 * - onerror 不再调用 close()，避免 CONNECTING 中触发 1006 关闭
 * - cleanup 仅在已 OPEN 的连接上调用 close()
 */
export function useWebSocket(opts?: UseWsOptions) {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<WsMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const wasOpenRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onMessageRef = useRef(opts?.onMessage);
  onMessageRef.current = opts?.onMessage;

  const connect = useCallback(() => {
    // 清理旧定时器
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    // 如果已有连接，跳过
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }
    let ws: WebSocket;
    try {
      ws = new WebSocket('ws://127.0.0.1:4101/api/v1/ws');
    } catch {
      // 创建失败，3 秒后重试
      reconnectTimerRef.current = setTimeout(connect, 3000);
      return;
    }
    wsRef.current = ws;
    wasOpenRef.current = false;
    ws.onopen = () => {
      wasOpenRef.current = true;
      setConnected(true);
    };
    ws.onclose = () => {
      setConnected(false);
      wsRef.current = null;
      // 只有真正建立过连接才自动重连（避免启动期 CONNECTING 抖动）
      if (wasOpenRef.current) {
        reconnectTimerRef.current = setTimeout(connect, 3000);
      }
    };
    ws.onerror = () => {
      // 不再 close()，浏览器在 onerror 后会自然触发 onclose
      // 这里仅做标记，让 onclose 决定是否重连
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as WsMessage;
        setMessages((p) => [...p.slice(-99), msg]);
        onMessageRef.current?.(msg);
      } catch {
        /* ignore */
      }
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      // 只有真正 OPEN 的连接才 close，避免 StrictMode 双调用导致 CONNECTING 状态被提前关闭
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try { ws.close(1000, 'unmount'); } catch { /* ignore */ }
      }
      wsRef.current = null;
      wasOpenRef.current = false;
    };
  }, [connect]);

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(data));
  }, []);

  return { connected, messages, send };
}
