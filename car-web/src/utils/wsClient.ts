import { appendPinQuery } from './auth';

export type WsJsonListener = (msg: Record<string, unknown>) => void;
export type WsBinaryListener = (buf: ArrayBuffer) => void;
export type WsStateListener = (connected: boolean) => void;

export const WS_HEARTBEAT_INTERVAL_MS = 4000;
export const WS_WATCHDOG_TIMEOUT_MS = 9000;
export const WS_RECONNECT_BACKOFF_MS = [300, 600, 1200, 2000] as const;

export class CarCastWsClient {
  private ws: WebSocket | null = null;
  private jsonListeners = new Set<WsJsonListener>();
  private binaryListeners = new Set<WsBinaryListener>();
  private stateListeners = new Set<WsStateListener>();
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private lastRxAtMs = 0;
  private reconnectAttempt = 0;
  private closedByUser = false;
  private connected = false;
  private lifecycleBound = false;

  private readonly onOnlineBound = () => this.nudgeReconnect();
  private readonly onVisibilityBound = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.nudgeReconnect();
    }
  };

  connect(): void {
    this.closedByUser = false;
    this.bindLifecycle();
    this.openSocket();
  }

  /**
   * 立即重置退避并强制重连（供顶栏轻胶囊「立即重连」按钮或切网回调调用）。
   */
  reconnectNow(): void {
    if (this.closedByUser) return;
    this.reconnectAttempt = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const active = this.ws;
    if (active && (active.readyState === WebSocket.OPEN || active.readyState === WebSocket.CONNECTING)) {
      this.stopHeartbeat();
      this.ws = null;
      try {
        active.close();
      } catch {
        // ignore
      }
      this.setConnected(false);
    }
    this.openSocket();
  }

  disconnect(): void {
    this.closedByUser = true;
    this.unbindLifecycle();
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const active = this.ws;
    this.ws = null;
    if (active) {
      try {
        active.close();
      } catch {
        // ignore
      }
    }
    this.setConnected(false);
  }

  isConnected(): boolean {
    return this.connected;
  }

  sendJson(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  onJson(fn: WsJsonListener): () => void {
    this.jsonListeners.add(fn);
    return () => this.jsonListeners.delete(fn);
  }

  onBinary(fn: WsBinaryListener): () => void {
    this.binaryListeners.add(fn);
    return () => this.binaryListeners.delete(fn);
  }

  onState(fn: WsStateListener): () => void {
    this.stateListeners.add(fn);
    fn(this.connected);
    return () => this.stateListeners.delete(fn);
  }

  private setConnected(val: boolean): void {
    if (this.connected === val) return;
    this.connected = val;
    this.stateListeners.forEach((fn) => fn(val));
  }

  private openSocket(): void {
    if (this.closedByUser) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = appendPinQuery(`${proto}//${window.location.host}/ws`);

    try {
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.reconnectAttempt = 0;
        this.lastRxAtMs = Date.now();
        this.startHeartbeat(ws);
        this.setConnected(true);
      };

      ws.onmessage = (ev) => {
        if (this.ws !== ws) return;
        this.lastRxAtMs = Date.now();
        if (typeof ev.data === 'string') {
          try {
            const parsed = JSON.parse(ev.data) as Record<string, unknown>;
            if (parsed.type === 'pong') return;
            this.jsonListeners.forEach((fn) => fn(parsed));
          } catch {
            // ignore malformed JSON
          }
        } else if (ev.data instanceof ArrayBuffer) {
          this.binaryListeners.forEach((fn) => fn(ev.data));
        }
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.stopHeartbeat();
        this.ws = null;
        this.setConnected(false);
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        if (this.ws !== ws) return;
        try {
          ws.close();
        } catch {
          // ignore
        }
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private startHeartbeat(ws: WebSocket): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws !== ws || ws.readyState !== WebSocket.OPEN) return;
      if (Date.now() - this.lastRxAtMs > WS_WATCHDOG_TIMEOUT_MS) {
        // 半开假在线连接（热点切换 / 息屏漫游）：主动断开触发极速重连
        try {
          ws.close();
        } catch {
          // ignore
        }
        return;
      }
      try {
        ws.send('{"type":"ping"}');
      } catch {
        // ignore
      }
    }, WS_HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private bindLifecycle(): void {
    if (this.lifecycleBound) return;
    this.lifecycleBound = true;
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', this.onOnlineBound);
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', this.onVisibilityBound);
    }
  }

  private unbindLifecycle(): void {
    if (!this.lifecycleBound) return;
    this.lifecycleBound = false;
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', this.onOnlineBound);
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.onVisibilityBound);
    }
  }

  /**
   * Called on network 'online' or tab foreground wakeup to eliminate waiting on the
   * watchdog when the phone/car Wi-Fi briefly bounced in background.
   */
  private nudgeReconnect(): void {
    if (this.closedByUser) return;
    this.reconnectAttempt = 0;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.openSocket();
      return;
    }
    if (this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send('{"type":"ping"}');
      } catch {
        // ignore
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || this.reconnectTimer !== null) return;
    const idx = Math.min(this.reconnectAttempt, WS_RECONNECT_BACKOFF_MS.length - 1);
    const delayMs = WS_RECONNECT_BACKOFF_MS[idx];
    this.reconnectAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delayMs);
  }
}
