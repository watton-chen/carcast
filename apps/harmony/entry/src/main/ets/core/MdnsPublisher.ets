import { mdns, socket } from '@kit.NetworkKit';
import { wifiManager } from '@kit.ConnectivityKit';
import { common } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x2300;
const TAG = 'JYCastMdns';
const MDNS_GROUP = '224.0.0.251';
const MDNS_PORT = 5353;
const DEFAULT_TTL = 15;

/**
 * HarmonyOS NEXT Dual-Layer mDNS Publisher
 * 1) Publishes standard `_http._tcp` service via `@kit.NetworkKit` `mdns.addLocalService`.
 * 2) Runs lightweight RFC 6762 responder for `jycast.local` A records with 15s short TTL +
 *    TTL=0 Goodbye cache flush whenever Wi-Fi/hotspot IPv4 changes.
 */
export class MdnsPublisher {
  private context: common.UIAbilityContext | null = null;
  private localService: mdns.LocalServiceInfo | null = null;
  private multicast: socket.MulticastSocket | null = null;
  private lastIpv4: string = '';
  private port: number = 8889;

  getLocalIpv4(): string {
    try {
      const info = wifiManager.getIpInfo();
      const ip = info.ipAddress;
      if (ip && ip !== 0) {
        return `${ip & 0xff}.${(ip >> 8) & 0xff}.${(ip >> 16) & 0xff}.${(ip >> 24) & 0xff}`;
      }
    } catch {
      // Fallback when Wi-Fi API unavailable (e.g., personal hotspot)
    }
    return '';
  }

  async start(context: common.UIAbilityContext, port: number = 8889): Promise<void> {
    this.context = context;
    this.port = port;
    this.lastIpv4 = this.getLocalIpv4();

    // 1. Register system mDNS service
    try {
      this.localService = {
        serviceType: '_http._tcp',
        serviceName: 'JYCast',
        port: port,
        host: {
          address: this.lastIpv4 || '127.0.0.1',
          family: 1,
          port: port
        },
        serviceAttribute: [
          { key: 'path', value: [0x2f] },
          { key: 'platform', value: [0x68, 0x61, 0x72, 0x6d, 0x6f, 0x6e, 0x79] }
        ]
      };
      await mdns.addLocalService(context, this.localService);
      hilog.info(DOMAIN, TAG, 'Registered system mDNS service JYCast._http._tcp:%{public}d', port);
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'addLocalService warning: %{public}s', JSON.stringify(err));
    }

    // 2. Bind multicast socket for direct jycast.local A record replies & Goodbye bursts
    try {
      const ms = socket.constructMulticastSocketInstance();
      await ms.bind({ address: '0.0.0.0', port: MDNS_PORT, family: 1 });
      await ms.addMembership({ address: MDNS_GROUP, port: MDNS_PORT, family: 1 });
      ms.on('message', (msg) => {
        this.onQueryPacket(new Uint8Array(msg.message));
      });
      this.multicast = ms;
      this.announceBurst();
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'Multicast responder fallback (system mDNS still active): %{public}s', JSON.stringify(err));
    }
  }

  onNetworkChanged(): void {
    const nextIp = this.getLocalIpv4();
    if (this.lastIpv4 && this.lastIpv4 !== nextIp) {
      this.sendRecord(this.lastIpv4, 0); // RFC 6762 Goodbye cache flush
    }
    this.lastIpv4 = nextIp;
    this.announceBurst();
  }

  announceBurst(): void {
    const ip = this.getLocalIpv4();
    if (!ip) return;
    this.lastIpv4 = ip;
    this.sendRecord(ip, DEFAULT_TTL);
    setTimeout(() => this.sendRecord(ip, DEFAULT_TTL), 300);
    setTimeout(() => this.sendRecord(ip, DEFAULT_TTL), 900);
  }

  async stop(): Promise<void> {
    if (this.lastIpv4) {
      this.sendRecord(this.lastIpv4, 0);
    }
    if (this.multicast) {
      try {
        await this.multicast.dropMembership({ address: MDNS_GROUP, port: MDNS_PORT, family: 1 });
        await this.multicast.close();
      } catch {
        // Ignore
      }
      this.multicast = null;
    }
    if (this.context && this.localService) {
      try {
        await mdns.removeLocalService(this.context, this.localService);
      } catch {
        // Ignore
      }
      this.localService = null;
    }
  }

  private onQueryPacket(packet: Uint8Array): void {
    if (packet.length < 18) return;
    const flags = (packet[2] << 8) | packet[3];
    if ((flags & 0x8000) !== 0) return; // Ignore responses
    // Fast case-insensitive substring check for "jycast" + "local"
    let text = '';
    for (let i = 12; i < Math.min(packet.length, 96); i++) {
      const c = packet[i];
      text += (c >= 32 && c < 127) ? String.fromCharCode(c).toLowerCase() : '.';
    }
    if (text.includes('jycast') && text.includes('local')) {
      const ip = this.getLocalIpv4() || this.lastIpv4;
      if (ip) this.sendRecord(ip, DEFAULT_TTL);
    }
  }

  private sendRecord(ipv4: string, ttl: number): void {
    if (!this.multicast) return;
    const parts = ipv4.split('.').map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return;

    const name = new Uint8Array([
      6, 0x6a, 0x79, 0x63, 0x61, 0x73, 0x74, // jycast
      5, 0x6c, 0x6f, 0x63, 0x61, 0x6c,       // local
      0
    ]);
    const buf = new Uint8Array(12 + name.length + 14);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, 0, false);      // ID = 0
    dv.setUint16(2, 0x8400, false); // Authoritative response
    dv.setUint16(6, 1, false);      // ANCOUNT = 1
    buf.set(name, 12);
    const off = 12 + name.length;
    dv.setUint16(off, 1, false);         // TYPE A
    dv.setUint16(off + 2, 0x8001, false);// CLASS IN + cache-flush
    dv.setUint32(off + 4, ttl, false);   // TTL (15s normal, 0 Goodbye)
    dv.setUint16(off + 8, 4, false);     // RDLENGTH = 4
    buf[off + 10] = parts[0];
    buf[off + 11] = parts[1];
    buf[off + 12] = parts[2];
    buf[off + 13] = parts[3];

    this.multicast.send({
      address: { address: MDNS_GROUP, port: MDNS_PORT, family: 1 },
      data: buf.buffer
    }).catch(() => {});
  }
}
