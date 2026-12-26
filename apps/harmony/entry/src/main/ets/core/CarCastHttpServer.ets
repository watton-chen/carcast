import { socket } from '@kit.NetworkKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { util } from '@kit.ArkTS';
import { common } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { MdnsPublisher } from './MdnsPublisher';
import { AvSessionBridge } from './AvSessionBridge';
import { VirtualDisplayBridge } from './VirtualDisplayBridge';
import { CarLinkBridge } from './CarLinkBridge';
import { Fmp4Muxer } from './Fmp4Muxer';

const DOMAIN = 0x2300;
const TAG = 'JYCastServer';
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

interface PortalConfig {
  theme: string;
  wallpaper: string;
  dockPosition: string;
  audioRoute: string;
}

/**
 * HarmonyOS NEXT Embedded HTTP/1.1 + WebSocket Cockpit Server (Port 8889)
 * Serves bundled car-web static assets from rawfile/car-web and streams JYF4 fMP4 frames over /ws.
 */
export class CarCastHttpServer {
  private server: socket.TCPSocketServer | null = null;
  private wsClients: Set<socket.TCPSocketConnection> = new Set();
  private context: common.UIAbilityContext | null = null;
  private mdns: MdnsPublisher;
  private avSession: AvSessionBridge;
  private virtualDisplay: VirtualDisplayBridge;
  private carLink: CarLinkBridge;
  private muxer: Fmp4Muxer;
  private port: number = 8889;
  private casting: boolean = false;
  private config: PortalConfig = {
    theme: 'dark',
    wallpaper: 'default',
    dockPosition: 'bottom',
    audioRoute: 'phone'
  };
  private onClientCountChanged: ((count: number) => void) | null = null;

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

  setCasting(active: boolean): void {
    this.casting = active;
    this.broadcastText(JSON.stringify({
      type: 'cast_state',
      casting: active,
      mode: active ? 'fmp4' : 'idle',
      platform: 'harmonyos'
    }));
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
      const method = reqLine[0] || 'GET';
      const rawUrl = reqLine[1] || '/';
      const pathOnly = rawUrl.split('?')[0];

      if (pathOnly === '/ws' && headerText.toLowerCase().includes('upgrade: websocket')) {
        upgraded = true;
        void this.upgradeWebSocket(conn, headerText);
        return;
      }

      const bodySep = headerText.indexOf('\r\n\r\n');
      const body = bodySep >= 0 ? headerText.substring(bodySep + 4) : '';
      void this.handleHttpRequest(conn, method, pathOnly, body);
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

    // Send initial host info + cached fMP4 init segment if currently casting
    const info = await this.buildInfoPayload();
    const hello = new util.TextEncoder().encodeInto(JSON.stringify({ type: 'host_info', info }));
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
      conn.close().catch(() => {});
      return;
    }
    if (opcode === 0x09) {
      // Reply Pong
      conn.send({ data: this.encodeWsFrame(0x0a, new Uint8Array(0)).buffer }).catch(() => {});
      return;
    }
    if (opcode !== 0x01) return;

    const text = this.decodeWsText(raw);
    if (!text) return;
    try {
      const msg = JSON.parse(text) as Record<string, Object>;
      if (msg['type'] === 'media_control' && typeof msg['action'] === 'string') {
        const act = msg['action'] as 'play' | 'pause' | 'toggle' | 'next' | 'prev';
        void this.avSession.sendCommand(act);
      }
    } catch {
      // Ignore malformed client messages
    }
  }

  private async handleHttpRequest(
    conn: socket.TCPSocketConnection,
    method: string,
    path: string,
    body: string
  ): Promise<void> {
    if (method === 'OPTIONS') {
      await this.sendHttp(conn, 204, 'text/plain', new Uint8Array(0));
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
          const patch = JSON.parse(body) as Partial<PortalConfig>;
          if (patch.theme) this.config.theme = patch.theme;
          if (patch.wallpaper) this.config.wallpaper = patch.wallpaper;
          if (patch.dockPosition) this.config.dockPosition = patch.dockPosition;
          if (patch.audioRoute) this.config.audioRoute = patch.audioRoute;
          this.broadcastText(JSON.stringify({ type: 'config_updated', config: this.config }));
        } catch {
          // Ignore parse error
        }
      }
      await this.sendJson(conn, 200, this.config);
      return;
    }

    if (path === '/api/wallpapers') {
      await this.sendJson(conn, 200, []);
      return;
    }

    if (path === '/api/carlink/status') {
      const status = await this.carLink.probeStatus();
      await this.sendJson(conn, 200, status);
      return;
    }

    if (path === '/api/carlink/start' && this.context) {
      const ok = await this.carLink.wakeSystemCarLink(this.context);
      await this.sendJson(conn, 200, { ok });
      return;
    }

    if (path === '/api/carlink/stop') {
      this.carLink.stop();
      await this.sendJson(conn, 200, { ok: true });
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
    await this.sendJson(conn, 404, { error: 'Not Found' });
  }

  private async buildInfoPayload(): Promise<Record<string, Object>> {
    const ip = this.mdns.getLocalIpv4();
    const vd = await this.virtualDisplay.inspectCapability();
    const cl = await this.carLink.probeStatus();
    return {
      app: 'JY Cast',
      version: '2.3.0',
      platform: 'harmonyos',
      hostOs: 'HarmonyOS NEXT',
      deviceName: 'HarmonyOS Device',
      ip: ip || '127.0.0.1',
      port: this.port,
      mdnsHost: 'jycast.local',
      casting: this.casting,
      streamMode: 'fmp4',
      audioCapable: true,
      touchCapable: false,
      virtualDisplayMode: vd.mode,
      virtualDisplaySummary: vd.summary,
      carLinkAvailable: cl.available,
      carLinkProtocol: cl.protocol,
      nowPlaying: this.avSession.getSnapshot()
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

  private async sendJson(conn: socket.TCPSocketConnection, status: number, data: Object): Promise<void> {
    const body = new util.TextEncoder().encodeInto(JSON.stringify(data));
    await this.sendHttp(conn, status, 'application/json; charset=utf-8', body);
  }

  private async sendHttp(
    conn: socket.TCPSocketConnection,
    status: number,
    contentType: string,
    body: Uint8Array
  ): Promise<void> {
    const reason = status === 200 ? 'OK' : status === 204 ? 'No Content' : 'Not Found';
    const head =
      `HTTP/1.1 ${status} ${reason}\r\n` +
      `Content-Type: ${contentType}\r\n` +
      `Content-Length: ${body.length}\r\n` +
      'Access-Control-Allow-Origin: *\r\n' +
      'Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\n' +
      'Access-Control-Allow-Headers: Content-Type, Authorization\r\n' +
      'Cache-Control: no-cache\r\n' +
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
