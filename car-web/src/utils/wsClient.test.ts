import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CarCastWsClient, WS_HEARTBEAT_INTERVAL_MS, WS_WATCHDOG_TIMEOUT_MS } from './wsClient';

class FakeWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readonly url: string;
  binaryType = 'blob';
  readyState = FakeWebSocket.CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.();
  }

  simulateOpen(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }

  simulateMessage(data: unknown): void {
    this.onmessage?.({ data });
  }
}

describe('CarCastWsClient re-entrancy & heartbeat watchdog', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.stubGlobal('window', {
      location: { protocol: 'http:', host: '10.119.57.177:8889', href: 'http://10.119.57.177:8889/cast' },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis)
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('prevents duplicate socket creation when connect() is called repeatedly', () => {
    const client = new CarCastWsClient();
    client.connect();
    client.connect();
    expect(FakeWebSocket.instances.length).toBe(1);

    FakeWebSocket.instances[0].simulateOpen();
    client.connect();
    expect(FakeWebSocket.instances.length).toBe(1);
    expect(client.isConnected()).toBe(true);
    client.disconnect();
  });

  it('sends periodic ping frames and force-reconnects on silent half-open watchdog timeout', () => {
    const client = new CarCastWsClient();
    const received: Record<string, unknown>[] = [];
    client.onJson((m) => received.push(m));
    client.connect();

    const first = FakeWebSocket.instances[0];
    first.simulateOpen();

    vi.advanceTimersByTime(WS_HEARTBEAT_INTERVAL_MS);
    expect(first.sent).toContain('{"type":"ping"}');

    // Server replies pong -> resets watchdog without spamming business JSON listeners
    first.simulateMessage('{"type":"pong"}');
    expect(received.length).toBe(0);

    // Advance past watchdog timeout with zero incoming messages -> closes stale socket and reconnects
    vi.advanceTimersByTime(WS_WATCHDOG_TIMEOUT_MS + WS_HEARTBEAT_INTERVAL_MS);
    expect(first.readyState).toBe(FakeWebSocket.CLOSED);

    vi.advanceTimersByTime(1600);
    expect(FakeWebSocket.instances.length).toBe(2);
    client.disconnect();
  });

  it('immediately reconnects when window fires online event while waiting on backoff timer', () => {
    const listeners = new Map<string, () => void>();
    vi.stubGlobal('window', {
      location: { protocol: 'http:', host: '10.119.57.177:8889', href: 'http://10.119.57.177:8889/cast' },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      addEventListener: (ev: string, fn: () => void) => listeners.set(ev, fn),
      removeEventListener: (ev: string) => listeners.delete(ev)
    });

    const client = new CarCastWsClient();
    client.connect();
    const first = FakeWebSocket.instances[0];
    first.simulateOpen();
    first.close();
    expect(FakeWebSocket.instances.length).toBe(1);

    // Network comes back online before the 1500ms reconnect timer fires
    listeners.get('online')?.();
    expect(FakeWebSocket.instances.length).toBe(2);

    client.disconnect();
    expect(listeners.has('online')).toBe(false);
  });

  it('uses fast exponential reconnect backoff (300ms -> 600ms) and supports reconnectNow()', () => {
    const client = new CarCastWsClient();
    client.connect();
    const first = FakeWebSocket.instances[0];
    first.simulateOpen();
    first.close();

    // First reconnect fires quickly at 300ms
    vi.advanceTimersByTime(290);
    expect(FakeWebSocket.instances.length).toBe(1);
    vi.advanceTimersByTime(20);
    expect(FakeWebSocket.instances.length).toBe(2);

    // Second failure backs off to 600ms
    FakeWebSocket.instances[1].close();
    vi.advanceTimersByTime(550);
    expect(FakeWebSocket.instances.length).toBe(2);
    vi.advanceTimersByTime(60);
    expect(FakeWebSocket.instances.length).toBe(3);

    // Manual reconnectNow() bypasses timer immediately
    FakeWebSocket.instances[2].close();
    client.reconnectNow();
    expect(FakeWebSocket.instances.length).toBe(4);
    client.disconnect();
  });
});
