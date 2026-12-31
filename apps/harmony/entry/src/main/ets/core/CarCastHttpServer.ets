import { socket } from '@kit.NetworkKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { preferences } from '@kit.ArkData';
import { util } from '@kit.ArkTS';
import { common } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { MdnsPublisher } from './MdnsPublisher';
import { AvSessionBridge } from './AvSessionBridge';
import { VirtualDisplayBridge } from './VirtualDisplayBridge';
import { CarLinkBridge } from './CarLinkBridge';
import { Fmp4Muxer } from './Fmp4Muxer';
import { TelemetrySensorBridge } from './TelemetrySensorBridge';

const DOMAIN = 0x2300;
const TAG = 'JYCastServer';
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const PREFS_NAME = 'jycast_harmony_prefs';

export interface PortalWidgetDto {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  color: string;
  enabled: boolean;
  order: number;
}

export interface PortalConfigDto {
  portalMode: string;
  theme: string;
  showClock: boolean;
  showStatusBar: boolean;
  wallpaper: string;
  interactiveOverlay: string;
  wallpaperDim: number;
  wallpaperVersion: number;
  wallpaperBurnInGuard: boolean;
  activeWallpaperId: string;
  widgets: PortalWidgetDto[];
}

export interface HarmonyStoredPrefs {
  theme: string;
  showClock: boolean;
  audioRoute: string;
  skipNotifications: boolean;
  pinEnabled: boolean;
  accessPin: string;
  qualityPreset: string; // '1080p60' | '720p60' | '720p30'
}

interface ErrorPayload {
  error: string;
}

interface OkPayload {
  ok: boolean;
}

interface VerifyErrorPayload {
  ok: boolean;
  error: string;
  remainingAttempts: number;
}

interface AuthStatusPayload {
  pinRequired: boolean;
  authenticated: boolean;
  lockedSeconds: number;
  version: string;
  platform: string;
}

interface AudioRouteRespPayload {
  ok: boolean;
  audioRoute: string;
  audioEnabled: boolean;
}

interface WsAudioStateMsg {
  type: string;
  route: string;
  capturing: boolean;
}

interface WsConfigUpdatedMsg {
  type: string;
  config: PortalConfigDto;
  album: string[];
}

interface WsStatusMsg {
  type: string;
  info: HostInfoPayload;
}

interface WsPongMsg {
  type: string;
  ts: number;
}

interface HostInfoPayload {
  platform: string;
  deviceName: string;
  version: string;
  port: number;
  ips: string[];
  fixedUrl: string;
  mdnsHost: string;
  hotspotActive: boolean;
  casting: boolean;
  videoMode: string;
  audioEnabled: boolean;
  audioRoute: string;
  audioMode: string;
  controlEnabled: boolean;
  sourceName: string;
  customSiteConfigured: boolean;
  wallpaperConfigured: boolean;
  wallpaperCount: number;
  interactiveHtmlConfigured: boolean;
  interactiveHtmlName: string;
  interactiveHtmlVersion: number;
  customCarModelConfigured: boolean;
  customCarModelName: string;
  customCarModelVersion: number;
  connectedClients: number;
  pinRequired: boolean;
  appsAvailable: boolean;
  advancedEnabled: boolean;
  shizukuReady: boolean;
  supportsCarLink: boolean;
  carLinkActive: boolean;
  carLinkSourceName: string;
  virtualDisplayMode: string;
  virtualDisplaySummary: string;
}

/**
 * HarmonyOS NEXT Embedded HTTP/1.1 + WebSocket Cockpit Server (Port 8889)
 * 100% 协议对齐 Android / iOS 端：
 * - 完整 HostInfo / PortalConfig / WS status 握手帧与 fMP4 视频流推送；
 * - 6 位访问安全码校验（Header / Cookie / Query）；
 * - 车辆态势传感器 /api/telemetry、/api/now-playing、/api/media-control、/api/audio/route；
 * - 本地持久化配置（@kit.ArkData preferences）。
 */
export class CarCastHttpServer {
  private server: socket.TCPSocketServer | null = null;
  private wsClients: Set<socket.TCPSocketConnection> = new Set();
  private context: common.UIAbilityContext | null = null;
  private prefStore: preferences.Preferences | null = null;
  private mdns: MdnsPublisher;
  private avSession: AvSessionBridge;
  private virtualDisplay: VirtualDisplayBridge;
  private carLink: CarLinkBridge;
  private muxer: Fmp4Muxer;
  private telemetry: TelemetrySensorBridge = new TelemetrySensorBridge();
  private port: number = 8889;
  private casting: boolean = false;
  private audioRoute: string = 'phone';
  private pinEnabled: boolean = false;
  private accessPin: string = '682491';
  private config: PortalConfigDto = {
    portalMode: 'dashboard',
    theme: 'dark',
    showClock: true,
    showStatusBar: true,
    wallpaper: 'none',
    interactiveOverlay: 'none',
    wallpaperDim: 45,
    wallpaperVersion: 0,
    wallpaperBurnInGuard: true,
    activeWallpaperId: '',
    widgets: [
      { id: 'cast', type: 'cast', title: '实时投屏', subtitle: '60fps 硬件低延迟镜像', color: '#0284c7', enabled: true, order: 0 },
      { id: 'media', type: 'media', title: '本地影音库', subtitle: '60fps 硬件直解播放', color: '#16a34a', enabled: true, order: 1 }
    ]
  };
  private onClientCountChanged: ((count: number) => void) | null = null;
  private onConfigSyncCallback: ((theme: string, showClock: boolean, audioRoute: string) => void) | null = null;

  constructor(
    mdns: MdnsPublisher,
    avSession: AvSessionBridge,
    virtualDisplay: VirtualDisplayBridge,
    carLink: CarLinkBridge,
    muxer: Fmp4Muxer
  ) {
    this.mdns = mdns;
    this.avSession = avSession;
    this.virtualDisplay = virtualDisplay;
    this.carLink = carLink;
    this.muxer = muxer;
  }

  setClientCountListener(cb: (count: number) => void): void {
    this.onClientCountChanged = cb;
  }

  setConfigSyncListener(cb: (theme: string, showClock: boolean, audioRoute: string) => void): void {
    this.onConfigSyncCallback = cb;
  }

  async loadStoredPrefs(context: common.UIAbilityContext): Promise<HarmonyStoredPrefs> {
    this.context = context;
    const defaults: HarmonyStoredPrefs = {
      theme: 'dark',
      showClock: true,
      audioRoute: 'phone',
      skipNotifications: true,
      pinEnabled: false,
      accessPin: this.generatePin(),
      qualityPreset: '720p60'
    };
    try {
      const store = await preferences.getPreferences(context, PREFS_NAME);
      this.prefStore = store;
      const savedPin = (await store.get('accessPin', '')) as string;
      const pin = savedPin.length === 6 ? savedPin : defaults.accessPin;
      const loaded: HarmonyStoredPrefs = {
        theme: (await store.get('theme', defaults.theme)) as string,
        showClock: (await store.get('showClock', defaults.showClock)) as boolean,
        audioRoute: (await store.get('audioRoute', defaults.audioRoute)) as string,
        skipNotifications: (await store.get('skipNotifications', defaults.skipNotifications)) as boolean,
        pinEnabled: (await store.get('pinEnabled', defaults.pinEnabled)) as boolean,
        accessPin: pin,
        qualityPreset: (await store.get('qualityPreset', defaults.qualityPreset)) as string
      };
      this.config.theme = loaded.theme;
      this.config.showClock = loaded.showClock;
      this.audioRoute = loaded.audioRoute;
      this.pinEnabled = loaded.pinEnabled;
      this.accessPin = loaded.accessPin;
      if (savedPin.length !== 6) {
        await store.put('accessPin', pin);
        await store.flush();
      }
      return loaded;
    } catch {
      return defaults;
    }
  }

  async saveStoredPrefs(p: HarmonyStoredPrefs): Promise<void> {
    this.config.theme = p.theme;
    this.config.showClock = p.showClock;
    this.audioRoute = p.audioRoute;
    this.pinEnabled = p.pinEnabled;
    this.accessPin = p.accessPin;
    try {
      if (this.prefStore) {
        await this.prefStore.put('theme', p.theme);
        await this.prefStore.put('showClock', p.showClock);
        await this.prefStore.put('audioRoute', p.audioRoute);
        await this.prefStore.put('skipNotifications', p.skipNotifications);
        await this.prefStore.put('pinEnabled', p.pinEnabled);
        await this.prefStore.put('accessPin', p.accessPin);
        await this.prefStore.put('qualityPreset', p.qualityPreset);
        await this.prefStore.flush();
      }
    } catch {
      // Ignore storage error
    }
    this.broadcastConfigReload();
    void this.broadcastStatus();
  }

  generatePin(): string {
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += Math.floor(Math.random() * 10).toString();
    }
    return out;
  }

  setCasting(active: boolean): void {
    this.casting = active;
    void this.broadcastStatus();
  }

  setAudioRoute(route: string): void {
    this.audioRoute = route === 'car' ? 'car' : 'phone';
    const capturing = this.audioRoute === 'car' && this.casting;
    const msg: WsAudioStateMsg = {
      type: 'audio_state',
      route: this.audioRoute,
      capturing
    };
    this.broadcastText(JSON.stringify(msg));
    void this.broadcastStatus();
  }

  broadcastConfigReload(): void {
    const msg: WsConfigUpdatedMsg = {
      type: 'config_updated',
      config: this.config,
      album: []
    };
    this.broadcastText(JSON.stringify(msg));
  }

  async broadcastStatus(): Promise<void> {
    if (this.wsClients.size === 0) return;
    const info = await this.buildInfoPayload();
    const msg: WsStatusMsg = { type: 'status', info };
    this.broadcastText(JSON.stringify(msg));
  }

  async start(context: common.UIAbilityContext, port: number = 8889): Promise<boolean> {
    this.context = context;
    this.port = port;
    if (this.server) return true;

    try {
      const srv = socket.constructTCPSocketServerInstance();
      await srv.listen({ address: '0.0.0.0', port, family: 1 });
      srv.on('connect', (conn: socket.TCPSocketConnection) => {
        this.handleConnection(conn);
      });
      this.server = srv;
      hilog.info(DOMAIN, TAG, 'Cockpit HTTP/WS server listening on 0.0.0.0:%{public}d', port);
      return true;
    } catch (err) {
      hilog.error(DOMAIN, TAG, 'Failed to bind TCP port %{public}d: %{public}s', port, JSON.stringify(err));
      return false;
    }
  }

  async stop(): Promise<void> {
    this.telemetry.stop();
    this.wsClients.forEach((c) => {
      c.close().catch(() => {});
    });
    this.wsClients.clear();
    this.onClientCountChanged?.(0);
    if (this.server) {
      try {
        await this.server.close();
      } catch {
        // Ignore
      }
      this.server = null;
    }
  }

  broadcastBinary(payload: Uint8Array): void {
    if (this.wsClients.size === 0) return;
    const frame = this.encodeWsFrame(0x02, payload);
    this.wsClients.forEach((client) => {
      client.send({ data: frame.buffer }).catch(() => {
        this.wsClients.delete(client);
        this.onClientCountChanged?.(this.wsClients.size);
      });
    });
  }

  broadcastText(text: string): void {
    if (this.wsClients.size === 0) return;
    const bytes = new util.TextEncoder().encodeInto(text);
    const frame = this.encodeWsFrame(0x01, bytes);
    this.wsClients.forEach((client) => {
      client.send({ data: frame.buffer }).catch(() => {
        this.wsClients.delete(client);
        this.onClientCountChanged?.(this.wsClients.size);
      });
    });
  }

  private handleConnection(conn: socket.TCPSocketConnection): void {
    let upgraded = false;
    conn.on('message', (msg) => {
      const raw = new Uint8Array(msg.message);
      if (upgraded) {
        this.handleWsMessage(conn, raw);
        return;
      }
      const headerText = new util.TextDecoder('utf-8').decodeToString(raw);
      const firstLineEnd = headerText.indexOf('\r\n');
      if (firstLineEnd < 0) return;
      const reqLine = headerText.substring(0, firstLineEnd).split(' ');
      const method = (reqLine[0] || 'GET').toUpperCase();
      const rawUrl = reqLine[1] || '/';
      const qIdx = rawUrl.indexOf('?');
      const pathOnly = qIdx >= 0 ? rawUrl.substring(0, qIdx) : rawUrl;
      const queryStr = qIdx >= 0 ? rawUrl.substring(qIdx + 1) : '';
      const headers = this.parseHeaders(headerText);

      if (pathOnly === '/ws' && (headers['upgrade'] || '').toLowerCase() === 'websocket') {
        if (!this.isAuthorized(queryStr, headers)) {
          const errBody: ErrorPayload = { error: 'PIN required' };
          void this.sendJson(conn, 401, errBody);
          return;
        }
        upgraded = true;
        void this.upgradeWebSocket(conn, headerText);
        return;
      }

      const bodySep = headerText.indexOf('\r\n\r\n');
      const body = bodySep >= 0 ? headerText.substring(bodySep + 4) : '';
      void this.handleHttpRequest(conn, method, pathOnly, queryStr, headers, body);
    });

    conn.on('close', () => {
      if (this.wsClients.delete(conn)) {
        this.onClientCountChanged?.(this.wsClients.size);
      }
    });
    conn.on('error', () => {
      if (this.wsClients.delete(conn)) {
        this.onClientCountChanged?.(this.wsClients.size);
      }
    });
  }

  private parseHeaders(headerText: string): Record<string, string> {
    const out: Record<string, string> = {};
    const headEnd = headerText.indexOf('\r\n\r\n');
    const lines = (headEnd >= 0 ? headerText.substring(0, headEnd) : headerText).split('\r\n');
    for (let i = 1; i < lines.length; i++) {
      const idx = lines[i].indexOf(':');
      if (idx > 0) {
        const k = lines[i].substring(0, idx).trim().toLowerCase();
        const v = lines[i].substring(idx + 1).trim();
        out[k] = v;
      }
    }
    return out;
  }

  private extractPin(queryStr: string, headers: Record<string, string>): string {
    if (headers['x-carcast-pin'] && headers['x-carcast-pin'].length > 0) {
      return headers['x-carcast-pin'];
    }
    if (queryStr.length > 0) {
      const parts = queryStr.split('&');
      for (let i = 0; i < parts.length; i++) {
        const kv = parts[i].split('=');
        if (kv.length === 2 && kv[0] === 'pin') {
          return decodeURIComponent(kv[1]);
        }
      }
    }
    const cookie = headers['cookie'] || '';
    if (cookie.length > 0) {
      const parts = cookie.split(';');
      for (let i = 0; i < parts.length; i++) {
        const kv = parts[i].trim();
        if (kv.startsWith('carcast_pin=')) {
          return kv.substring('carcast_pin='.length);
        }
      }
    }
    return '';
  }

  private constantTimeEquals(a: string, b: string): boolean {
    if (a.length !== b.length || a.length === 0) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  private isAuthorized(queryStr: string, headers: Record<string, string>): boolean {
    if (!this.pinEnabled || this.accessPin.length === 0) return true;
    return this.constantTimeEquals(this.extractPin(queryStr, headers), this.accessPin);
  }

  private async upgradeWebSocket(conn: socket.TCPSocketConnection, headerText: string): Promise<void> {
    const match = /sec-websocket-key:\s*([^\r\n]+)/i.exec(headerText);
    if (!match) {
      await conn.close();
      return;
    }
    const acceptKey = await this.computeWsAccept(match[1].trim());
    const resp =
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`;
    await conn.send({ data: resp });
    this.wsClients.add(conn);
    this.onClientCountChanged?.(this.wsClients.size);

    // 与 car-web 协议 1:1 对齐：首帧推送 type="status"
    const info = await this.buildInfoPayload();
    const helloMsg: WsStatusMsg = { type: 'status', info };
    const hello = new util.TextEncoder().encodeInto(JSON.stringify(helloMsg));
    conn.send({ data: this.encodeWsFrame(0x01, hello).buffer }).catch(() => {});

    const initPkt = this.muxer.getInitPacket();
    if (this.casting && initPkt) {
      conn.send({ data: this.encodeWsFrame(0x02, initPkt).buffer }).catch(() => {});
    }
  }

  private handleWsMessage(conn: socket.TCPSocketConnection, raw: Uint8Array): void {
    if (raw.length < 2) return;
    const opcode = raw[0] & 0x0f;
    if (opcode === 0x08) {
      this.wsClients.delete(conn);
      this.onClientCountChanged?.(this.wsClients.size);
      conn.close().catch(() => {});
      return;
    }
    if (opcode === 0x09) {
      conn.send({ data: this.encodeWsFrame(0x0a, new Uint8Array(0)).buffer }).catch(() => {});
      return;
    }
    if (opcode !== 0x01) return;

    const text = this.decodeWsText(raw);
    if (!text) return;
    try {
      const msg = JSON.parse(text) as Record<string, Object>;
      const msgType = msg['type'] as string;
      if (msgType === 'ping') {
        const ts: number = typeof msg['ts'] === 'number' ? (msg['ts'] as number) : Date.now();
        const pongMsg: WsPongMsg = { type: 'pong', ts };
        const pong = new util.TextEncoder().encodeInto(JSON.stringify(pongMsg));
        conn.send({ data: this.encodeWsFrame(0x01, pong).buffer }).catch(() => {});
      } else if (msgType === 'rtc_join') {
        const initNotice = new util.TextEncoder().encodeInto('{"type":"fmp4_init","codec":"video/mp4; codecs=\\"avc1.640028\\""}');
        conn.send({ data: this.encodeWsFrame(0x01, initNotice).buffer }).catch(() => {});
        const initPkt = this.muxer.getInitPacket();
        if (initPkt) {
          conn.send({ data: this.encodeWsFrame(0x02, initPkt).buffer }).catch(() => {});
        }
      } else if (msgType === 'audio_route' || msgType === 'rtc_audio') {
        const rawRoute = typeof msg['route'] === 'string'
          ? (msg['route'] as string)
          : (msg['enabled'] === true ? 'car' : 'phone');
        this.setAudioRoute(rawRoute);
        this.onConfigSyncCallback?.(this.config.theme, this.config.showClock, this.audioRoute);
      } else if (msgType === 'media_control' && typeof msg['action'] === 'string') {
        const act = msg['action'] as 'play' | 'pause' | 'toggle' | 'next' | 'prev';
        void this.avSession.sendCommand(act);
      } else if (msgType === 'control' && typeof msg['payload'] === 'object') {
        const payload = msg['payload'] as Record<string, Object>;
        if (payload['t'] === 'key' && typeof payload['code'] === 'string') {
          this.dispatchMediaKeyCode(payload['code'] as string);
        }
      }
    } catch {
      // Ignore malformed client messages
    }
  }

  private dispatchMediaKeyCode(code: string): boolean {
    if (code === 'MEDIA_PLAY_PAUSE') {
      void this.avSession.sendCommand('toggle');
      return true;
    }
    if (code === 'MEDIA_NEXT') {
      void this.avSession.sendCommand('next');
      return true;
    }
    if (code === 'MEDIA_PREVIOUS') {
      void this.avSession.sendCommand('prev');
      return true;
    }
    return false;
  }

  private async handleHttpRequest(
    conn: socket.TCPSocketConnection,
    method: string,
    path: string,
    queryStr: string,
    headers: Record<string, string>,
    body: string
  ): Promise<void> {
    if (method === 'OPTIONS') {
      await this.sendHttp(conn, 204, 'text/plain', new Uint8Array(0));
      return;
    }

    // 公开认证端点
    if (path === '/api/auth/status') {
      const authed = this.isAuthorized(queryStr, headers);
      const authStatus: AuthStatusPayload = {
        pinRequired: this.pinEnabled,
        authenticated: authed,
        lockedSeconds: 0,
        version: '2.7.5',
        platform: 'harmonyos'
      };
      await this.sendJson(conn, 200, authStatus);
      return;
    }

    if (method === 'POST' && path === '/api/auth/verify') {
      if (!this.pinEnabled) {
        const okResp: OkPayload = { ok: true };
        await this.sendJson(conn, 200, okResp);
        return;
      }
      let provided = this.extractPin(queryStr, headers);
      try {
        const parsed = JSON.parse(body) as Record<string, Object>;
        if (typeof parsed['pin'] === 'string') {
          provided = parsed['pin'] as string;
        }
      } catch { /* ignore */ }
      if (this.constantTimeEquals(provided, this.accessPin)) {
        const okResp: OkPayload = { ok: true };
        await this.sendJson(conn, 200, okResp, `Set-Cookie: carcast_pin=${this.accessPin}; Path=/; SameSite=Strict\r\n`);
      } else {
        const failResp: VerifyErrorPayload = { ok: false, error: '安全码错误', remainingAttempts: 5 };
        await this.sendJson(conn, 401, failResp);
      }
      return;
    }

    // 其余 API 统一校验 PIN
    if (path.startsWith('/api/') && !this.isAuthorized(queryStr, headers)) {
      const errResp: ErrorPayload = { error: 'PIN required' };
      await this.sendJson(conn, 401, errResp);
      return;
    }

    if (path === '/api/info') {
      const info = await this.buildInfoPayload();
      await this.sendJson(conn, 200, info);
      return;
    }

    if (path === '/api/config') {
      if (method === 'PUT' || method === 'POST') {
        try {
          const patch = JSON.parse(body) as Partial<PortalConfigDto>;
          if (typeof patch.theme === 'string') this.config.theme = patch.theme;
          if (typeof patch.showClock === 'boolean') this.config.showClock = patch.showClock;
          if (typeof patch.showStatusBar === 'boolean') this.config.showStatusBar = patch.showStatusBar;
          if (typeof patch.wallpaper === 'string') this.config.wallpaper = patch.wallpaper;
          if (typeof patch.interactiveOverlay === 'string') this.config.interactiveOverlay = patch.interactiveOverlay;
          if (typeof patch.wallpaperDim === 'number') this.config.wallpaperDim = patch.wallpaperDim;
          if (typeof patch.wallpaperBurnInGuard === 'boolean') this.config.wallpaperBurnInGuard = patch.wallpaperBurnInGuard;
          this.broadcastConfigReload();
          this.onConfigSyncCallback?.(this.config.theme, this.config.showClock, this.audioRoute);
        } catch {
          // Ignore parse error
        }
      }
      await this.sendJson(conn, 200, this.config);
      return;
    }

    if (path === '/api/wallpapers' || path === '/api/media/roots' || path === '/api/plugins') {
      await this.sendJson(conn, 200, []);
      return;
    }

    if (path === '/api/now-playing') {
      await this.sendJson(conn, 200, this.avSession.getSnapshot());
      return;
    }

    if (method === 'POST' && path === '/api/media-control') {
      let ok = false;
      try {
        const parsed = JSON.parse(body) as Record<string, Object>;
        if (typeof parsed['code'] === 'string') {
          ok = this.dispatchMediaKeyCode(parsed['code'] as string);
        }
      } catch { /* ignore */ }
      const resp: OkPayload = { ok };
      await this.sendJson(conn, 200, resp);
      return;
    }

    if (method === 'POST' && path === '/api/audio/route') {
      try {
        const parsed = JSON.parse(body) as Record<string, Object>;
        const nextRoute = typeof parsed['route'] === 'string'
          ? (parsed['route'] as string)
          : (parsed['enabled'] === true ? 'car' : 'phone');
        this.setAudioRoute(nextRoute);
        this.onConfigSyncCallback?.(this.config.theme, this.config.showClock, this.audioRoute);
      } catch { /* ignore */ }
      const resp: AudioRouteRespPayload = {
        ok: true,
        audioRoute: this.audioRoute,
        audioEnabled: this.audioRoute === 'car' && this.casting
      };
      await this.sendJson(conn, 200, resp);
      return;
    }

    if (method === 'POST' && path === '/api/cast/release') {
      const resp: OkPayload = { ok: true };
      await this.sendJson(conn, 200, resp);
      return;
    }

    if (path === '/api/telemetry') {
      await this.sendJson(conn, 200, this.telemetry.getSnapshot());
      return;
    }

    if (method === 'POST' && path === '/api/telemetry/calibrate') {
      let mountMode: string | undefined = undefined;
      let qnh: number | undefined = undefined;
      let knownAlt: number | undefined = undefined;
      try {
        const parsed = JSON.parse(body) as Record<string, Object>;
        if (typeof parsed['mountMode'] === 'string') mountMode = parsed['mountMode'] as string;
        if (typeof parsed['seaLevelPressureHpa'] === 'number') qnh = parsed['seaLevelPressureHpa'] as number;
        if (typeof parsed['knownAltitudeMeters'] === 'number') knownAlt = parsed['knownAltitudeMeters'] as number;
      } catch { /* ignore */ }
      await this.sendJson(conn, 200, this.telemetry.calibrateLevel(mountMode, qnh, knownAlt));
      return;
    }

    if (method === 'POST' && path === '/api/telemetry/options') {
      let reset = false;
      try {
        const parsed = JSON.parse(body) as Record<string, Object>;
        reset = parsed['resetPeaks'] === true;
      } catch { /* ignore */ }
      await this.sendJson(conn, 200, reset ? this.telemetry.resetPeaks() : this.telemetry.getSnapshot());
      return;
    }

    if (path === '/api/carlink/status' || path === '/api/carlink/state') {
      const status = await this.carLink.probeStatus();
      await this.sendJson(conn, 200, status);
      return;
    }

    if (path === '/api/carlink/start' && this.context) {
      const ok = await this.carLink.wakeSystemCarLink(this.context);
      const resp: OkPayload = { ok };
      await this.sendJson(conn, 200, resp);
      return;
    }

    if (path === '/api/carlink/stop') {
      this.carLink.stop();
      const resp: OkPayload = { ok: true };
      await this.sendJson(conn, 200, resp);
      return;
    }

    // Serve static car-web asset from rawfile/car-web/* (SPA fallback -> index.html)
    const assetPath = this.resolveRawfilePath(path);
    const bytes = await this.readRawfile(assetPath);
    if (bytes) {
      await this.sendHttp(conn, 200, this.guessMime(assetPath), bytes);
      return;
    }
    const spaFallback = await this.readRawfile('car-web/index.html');
    if (spaFallback) {
      await this.sendHttp(conn, 200, 'text/html; charset=utf-8', spaFallback);
      return;
    }
    const notFound: ErrorPayload = { error: 'Not Found' };
    await this.sendJson(conn, 404, notFound);
  }

  private async buildInfoPayload(): Promise<HostInfoPayload> {
    const ip = this.mdns.getLocalIpv4() || '127.0.0.1';
    const vd = await this.virtualDisplay.inspectCapability();
    const cl = await this.carLink.probeStatus();
    return {
      platform: 'harmonyos',
      deviceName: 'HarmonyOS NEXT',
      version: '2.7.5',
      port: this.port,
      ips: [ip],
      fixedUrl: `http://jycast.local:${this.port}`,
      mdnsHost: 'jycast.local',
      hotspotActive: false,
      casting: this.casting,
      videoMode: 'ws_fmp4',
      audioEnabled: this.audioRoute === 'car' && this.casting,
      audioRoute: this.audioRoute,
      audioMode: 'ws_pcm',
      controlEnabled: false,
      sourceName: this.casting ? '鸿蒙 60fps 投屏' : 'HarmonyOS NEXT',
      customSiteConfigured: false,
      wallpaperConfigured: false,
      wallpaperCount: 0,
      interactiveHtmlConfigured: false,
      interactiveHtmlName: '',
      interactiveHtmlVersion: 0,
      customCarModelConfigured: false,
      customCarModelName: '',
      customCarModelVersion: 0,
      connectedClients: this.wsClients.size,
      pinRequired: this.pinEnabled,
      appsAvailable: false,
      advancedEnabled: false,
      shizukuReady: false,
      supportsCarLink: cl.available,
      carLinkActive: cl.active,
      carLinkSourceName: cl.brand,
      virtualDisplayMode: vd.mode,
      virtualDisplaySummary: vd.summary
    };
  }

  private resolveRawfilePath(reqPath: string): string {
    const clean = reqPath.replace(/^\/+/, '').replace(/\.\./g, '');
    if (!clean || clean === 'portal' || clean === 'cast' || clean === 'carlink' || clean === 'media') {
      return 'car-web/index.html';
    }
    return `car-web/${clean}`;
  }

  private async readRawfile(relPath: string): Promise<Uint8Array | null> {
    if (!this.context) return null;
    try {
      return await this.context.resourceManager.getRawFileContent(relPath);
    } catch {
      return null;
    }
  }

  private async sendJson(
    conn: socket.TCPSocketConnection,
    status: number,
    data: Object,
    extraHeaders: string = ''
  ): Promise<void> {
    const body = new util.TextEncoder().encodeInto(JSON.stringify(data));
    await this.sendHttp(conn, status, 'application/json; charset=utf-8', body, extraHeaders);
  }

  private async sendHttp(
    conn: socket.TCPSocketConnection,
    status: number,
    contentType: string,
    body: Uint8Array,
    extraHeaders: string = ''
  ): Promise<void> {
    const reason = status === 200 ? 'OK' : status === 204 ? 'No Content' : status === 401 ? 'Unauthorized' : 'Not Found';
    const head =
      `HTTP/1.1 ${status} ${reason}\r\n` +
      `Content-Type: ${contentType}\r\n` +
      `Content-Length: ${body.length}\r\n` +
      'Access-Control-Allow-Origin: *\r\n' +
      'Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\n' +
      'Access-Control-Allow-Headers: Content-Type, Authorization, X-CarCast-Pin\r\n' +
      'Cache-Control: no-cache\r\n' +
      extraHeaders +
      'Connection: close\r\n\r\n';
    const headBytes = new util.TextEncoder().encodeInto(head);
    const out = new Uint8Array(headBytes.length + body.length);
    out.set(headBytes, 0);
    out.set(body, headBytes.length);
    try {
      await conn.send({ data: out.buffer });
      await conn.close();
    } catch {
      // Ignore closed peer
    }
  }

  private async computeWsAccept(clientKey: string): Promise<string> {
    const md = cryptoFramework.createMd('SHA1');
    const input = new util.TextEncoder().encodeInto(clientKey + WS_GUID);
    await md.update({ data: input });
    const digest = await md.digest();
    return new util.Base64Helper().encodeToStringSync(digest.data);
  }

  private encodeWsFrame(opcode: number, payload: Uint8Array): Uint8Array {
    const len = payload.length;
    let headerLen = 2;
    if (len >= 65536) headerLen = 10;
    else if (len >= 126) headerLen = 4;

    const frame = new Uint8Array(headerLen + len);
    frame[0] = 0x80 | (opcode & 0x0f);
    if (len < 126) {
      frame[1] = len;
    } else if (len < 65536) {
      frame[1] = 126;
      frame[2] = (len >> 8) & 0xff;
      frame[3] = len & 0xff;
    } else {
      frame[1] = 127;
      const dv = new DataView(frame.buffer);
      dv.setUint32(2, 0, false);
      dv.setUint32(6, len >>> 0, false);
    }
    frame.set(payload, headerLen);
    return frame;
  }

  private decodeWsText(frame: Uint8Array): string {
    if (frame.length < 2) return '';
    const masked = (frame[1] & 0x80) !== 0;
    let len = frame[1] & 0x7f;
    let offset = 2;
    if (len === 126 && frame.length >= 4) {
      len = (frame[2] << 8) | frame[3];
      offset = 4;
    } else if (len === 127 && frame.length >= 10) {
      len = new DataView(frame.buffer, frame.byteOffset + 6, 4).getUint32(0, false);
      offset = 10;
    }
    if (masked && frame.length >= offset + 4 + len) {
      const mask = frame.subarray(offset, offset + 4);
      const data = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        data[i] = frame[offset + 4 + i] ^ mask[i & 3];
      }
      return new util.TextDecoder('utf-8').decodeToString(data);
    }
    return new util.TextDecoder('utf-8').decodeToString(frame.subarray(offset, offset + len));
  }

  private guessMime(path: string): string {
    if (path.endsWith('.html')) return 'text/html; charset=utf-8';
    if (path.endsWith('.js') || path.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
    if (path.endsWith('.css')) return 'text/css; charset=utf-8';
    if (path.endsWith('.svg')) return 'image/svg+xml';
    if (path.endsWith('.webp')) return 'image/webp';
    if (path.endsWith('.png')) return 'image/png';
    if (path.endsWith('.otf')) return 'font/otf';
    if (path.endsWith('.json')) return 'application/json; charset=utf-8';
    return 'application/octet-stream';
  }
}
