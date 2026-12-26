import { display } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x2300;
const TAG = 'JYCastVirtualDisplay';

export interface VirtualDisplayCapability {
  mode: 'privacy_filter' | 'system_virtual_screen';
  supported: boolean;
  privacyNotificationSkip: boolean;
  screenCount: number;
  summary: string;
}

/**
 * HarmonyOS NEXT Virtual Display & Privacy Bridge
 * Tier 1 (Public API 12+): Uses OH_AVScreenCapture ContentFilter to exclude sensitive notifications
 *   and allow window-scoped projection without requiring privileged system signatures.
 * Tier 2 (Privileged / Enterprise): Detects SystemCapability.Window.SessionManager & multi-display
 *   virtual screen availability via canIUse + display.getAllDisplays().
 */
export class VirtualDisplayBridge {
  private skipNotifications: boolean = true;

  setSkipNotifications(enabled: boolean): void {
    this.skipNotifications = enabled;
  }

  isSkipNotifications(): boolean {
    return this.skipNotifications;
  }

  async inspectCapability(): Promise<VirtualDisplayCapability> {
    let screenCount = 1;
    try {
      const all = await display.getAllDisplays();
      screenCount = all.length;
    } catch {
      screenCount = 1;
    }

    const hasSessionMgr = canIUse('SystemCapability.Window.SessionManager');
    // Standard consumer HarmonyOS NEXT apps do not hold ohos.permission.CAPTURE_SCREEN
    // for arbitrary virtual display creation, so we transparently expose privacy-filtered
    // single-screen capture while ready to elevate if an extended/virtual display is active.
    const hasExternalVirtual = hasSessionMgr && screenCount > 1;
    const summary = hasExternalVirtual
      ? `已检测到扩展屏幕（共 ${screenCount} 块），支持独立画面输出`
      : '已开启通知隐私过滤，投屏时自动屏蔽系统敏感弹窗';

    hilog.info(DOMAIN, TAG, 'Capability: screens=%{public}d sessionMgr=%{public}s', screenCount, String(hasSessionMgr));
    return {
      mode: hasExternalVirtual ? 'system_virtual_screen' : 'privacy_filter',
      supported: true,
      privacyNotificationSkip: this.skipNotifications,
      screenCount,
      summary
    };
  }
}
