import { backgroundTaskManager } from '@kit.BackgroundTasksKit';
import { wantAgent, WantAgent } from '@kit.AbilityKit';
import { common } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x2300;
const TAG = 'JYCastBgKeep';

/**
 * HarmonyOS NEXT Continuous Task Keeper
 * Requests AUDIO_RECORDING + DATA_TRANSFER continuous background modes so HarmonyOS
 * keeps the local cockpit HTTP/WS server and 60fps H.264 stream alive after screen lock or app switch.
 */
export class BackgroundKeeper {
  private active: boolean = false;

  async start(context: common.UIAbilityContext): Promise<boolean> {
    if (this.active) return true;
    try {
      const wantAgentInfo: wantAgent.WantAgentInfo = {
        wants: [
          {
            bundleName: context.abilityInfo.bundleName,
            abilityName: context.abilityInfo.name
          }
        ],
        actionType: wantAgent.OperationType.START_ABILITY,
        requestCode: 2300,
        wantAgentFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
      };
      const agent: WantAgent = await wantAgent.getWantAgent(wantAgentInfo);
      await backgroundTaskManager.startBackgroundRunning(
        context,
        [
          backgroundTaskManager.BackgroundMode.DATA_TRANSFER,
          backgroundTaskManager.BackgroundMode.AUDIO_RECORDING
        ],
        agent
      );
      this.active = true;
      hilog.info(DOMAIN, TAG, 'HarmonyOS continuous background task active');
      return true;
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'Background task start warning: %{public}s', JSON.stringify(err));
      return false;
    }
  }

  async stop(context: common.UIAbilityContext): Promise<void> {
    if (!this.active) return;
    this.active = false;
    try {
      await backgroundTaskManager.stopBackgroundRunning(context);
      hilog.info(DOMAIN, TAG, 'HarmonyOS continuous background task stopped');
    } catch {
      // Ignore cleanup error
    }
  }

  isActive(): boolean {
    return this.active;
  }
}
