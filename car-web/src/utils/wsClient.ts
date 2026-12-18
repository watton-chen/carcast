import { appendPinQuery } from './auth';

export type WsJsonListener = (msg: Record<string, unknown>) => void;
export type WsBinaryListener = (buf: ArrayBuffer) => void;
export type WsStateListener = (connected: boolean) => void;

export class CarCastWsClient {
  private ws: WebSocket | null = null;
  private jsonListeners = new Set<WsJsonListener>();
  private binaryListeners = new Set<WsBinaryListener>();
  private stateListeners = new Set<WsStateListener>();
  private reconnectTimer: number | null = null;
  private closedByUser = false;
  private connected = false;

  connect(): void {
    this.closedByUser = false;
    this.openSocket();
  }

  disconnect(): void {
    this.closedByUser = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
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
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = appendPinQuery(`${proto}//${window.location.host}/ws`);

    try {
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        this.setConnected(true);
      };

      ws.onmessage = (ev) => {
        if (typeof ev.data === 'string') {
          try {
            const parsed = JSON.parse(ev.data) as Record<string, unknown>;
            this.jsonListeners.forEach((fn) => fn(parsed));
          } catch {
            // ignore malformed JSON
          }
        } else if (ev.data instanceof ArrayBuffer) {
          this.binaryListeners.forEach((fn) => fn(ev.data));
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.setConnected(false);
        this.scheduleReconnect();
      };

      ws.onerror = () => {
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

  private scheduleReconnect(): void {
    if (this.closedByUser || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, 1500);
  }
}
