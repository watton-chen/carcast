import { socket } from '@kit.NetworkKit';
import { bundleManager, common, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x2300;
const TAG = 'JYCastCarLink';

export interface CarLinkStatusPayload {
  available: boolean;
  active: boolean;
  protocol: string;
  brand: string;
  hint: string;
  loopbackReady: boolean;
}

/**
 * HarmonyOS NEXT CarLink / HiCar Bridge
 * Probes Huawei HiCar / ICCOA CarLink local loopback channels (127.0.0.1:7240 / 5277)
 * and supports Want wake-up into system HiCar/CarLink settings while reporting accurate
 * capability status to the car browser cockpit.
 */
export class CarLinkBridge {
  private active: boolean = false;
  private lastLoopbackReady: boolean = false;
  private detectedProtocol: string = 'none';

  async probeStatus(): Promise<CarLinkStatusPayload> {
    const hicarInstalled = this.canOpenScheme('hicar://');
    const iccoaReady = await this.probeTcpPort(7240, 220);
    const aaReady = iccoaReady ? false : await this.probeTcpPort(5277, 220);

    this.lastLoopbackReady = iccoaReady || aaReady;
    if (iccoaReady) {
      this.detectedProtocol = 'iccoa_carlink';
    } else if (aaReady) {
      this.detectedProtocol = 'dhu_loopback';
    } else if (hicarInstalled) {
      this.detectedProtocol = 'hicar_system';
    } else {
      this.detectedProtocol = 'none';
    }

    const available = this.lastLoopbackReady || hicarInstalled;
    const hint = this.lastLoopbackReady
      ? '已检测到本机车联通道，可立即连接'
      : hicarInstalled
        ? '已检测到华为 HiCar；纯血鸿蒙系统限制后台直抓 HiCar 视频流，建议使用 60fps 全屏投屏获得完整体验'
        : '当前设备未开启本地车联服务，建议使用 60fps 全屏投屏';

    return {
      available,
      active: this.active,
      protocol: this.detectedProtocol,
      brand: hicarInstalled ? '华为 HiCar / 鸿蒙车联' : 'HarmonyOS NEXT',
      hint,
      loopbackReady: this.lastLoopbackReady
    };
  }

  async wakeSystemCarLink(context: common.UIAbilityContext): Promise<boolean> {
    const wants: Want[] = [
      { bundleName: 'com.huawei.hicar', abilityName: 'EntryAbility' },
      { action: 'ohos.want.action.viewData', uri: 'hicar://connect' }
    ];
    for (let i = 0; i < wants.length; i++) {
      try {
        await context.startAbility(wants[i]);
        this.active = true;
        hilog.info(DOMAIN, TAG, 'Woke HarmonyOS CarLink via candidate %{public}d', i);
        return true;
      } catch {
        // Try next candidate
      }
    }
    return false;
  }

  stop(): void {
    this.active = false;
  }

  private canOpenScheme(uri: string): boolean {
    try {
      return bundleManager.canOpenLink(uri);
    } catch {
      return false;
    }
  }

  private async probeTcpPort(port: number, timeoutMs: number): Promise<boolean> {
    const client = socket.constructTCPSocketInstance();
    try {
      await client.connect({
        address: { address: '127.0.0.1', port, family: 1 },
        timeout: timeoutMs
      });
      await client.close();
      return true;
    } catch {
      try {
        await client.close();
      } catch {
        // Ignore
      }
      return false;
    }
  }
}
