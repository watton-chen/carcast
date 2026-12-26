import { avSession } from '@kit.AVSessionKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x2300;
const TAG = 'JYCastAVSession';

export interface NowPlayingSnapshot {
  title: string;
  artist: string;
  album: string;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  source: string;
}

/**
 * HarmonyOS NEXT AVSession Media Bridge
 * Syncs phone music playback state & controls (play/pause/next/prev) with the car cockpit vinyl card.
 */
export class AvSessionBridge {
  private controller: avSession.AVSessionController | null = null;
  private snapshot: NowPlayingSnapshot = {
    title: '',
    artist: '',
    album: '',
    playing: false,
    positionMs: 0,
    durationMs: 0,
    source: 'HarmonyOS'
  };
  private listener: ((snap: NowPlayingSnapshot) => void) | null = null;

  onUpdate(cb: (snap: NowPlayingSnapshot) => void): void {
    this.listener = cb;
  }

  getSnapshot(): NowPlayingSnapshot {
    return this.snapshot;
  }

  async attach(): Promise<void> {
    try {
      const descriptors = await avSession.getAllSessionDescriptors();
      const target = descriptors.find((d) => d.isActive) || descriptors[0];
      if (!target) return;
      this.controller = await avSession.createController(target.sessionId);
      const meta = await this.controller.getAVMetadata();
      const pb = await this.controller.getAVPlaybackState();
      this.applyMeta(meta);
      this.applyPlayback(pb);

      this.controller.on('metadataChange', 'all', (m) => this.applyMeta(m));
      this.controller.on('playbackStateChange', 'all', (p) => this.applyPlayback(p));
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'AVSession attach skipped (requires active media session): %{public}s', JSON.stringify(err));
    }
  }

  async sendCommand(cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev'): Promise<void> {
    if (!this.controller) await this.attach();
    if (!this.controller) return;
    try {
      if (cmd === 'play') {
        await this.controller.sendControlCommand({ command: 'play' });
      } else if (cmd === 'pause') {
        await this.controller.sendControlCommand({ command: 'pause' });
      } else if (cmd === 'toggle') {
        await this.controller.sendControlCommand({ command: this.snapshot.playing ? 'pause' : 'play' });
      } else if (cmd === 'next') {
        await this.controller.sendControlCommand({ command: 'playNext' });
      } else if (cmd === 'prev') {
        await this.controller.sendControlCommand({ command: 'playPrevious' });
      }
    } catch {
      // Ignore unsupported media commands
    }
  }

  destroy(): void {
    if (this.controller) {
      this.controller.destroy().catch(() => {});
      this.controller = null;
    }
  }

  private applyMeta(meta: avSession.AVMetadata): void {
    this.snapshot = {
      title: meta.title || this.snapshot.title,
      artist: meta.artist || this.snapshot.artist,
      album: meta.album || this.snapshot.album,
      playing: this.snapshot.playing,
      positionMs: this.snapshot.positionMs,
      durationMs: meta.duration || this.snapshot.durationMs,
      source: 'HarmonyOS'
    };
    this.listener?.(this.snapshot);
  }

  private applyPlayback(pb: avSession.AVPlaybackState): void {
    this.snapshot = {
      title: this.snapshot.title,
      artist: this.snapshot.artist,
      album: this.snapshot.album,
      playing: pb.state === avSession.PlaybackState.PLAYBACK_STATE_PLAY,
      positionMs: pb.position?.elapsedTime || this.snapshot.positionMs,
      durationMs: this.snapshot.durationMs,
      source: 'HarmonyOS'
    };
    this.listener?.(this.snapshot);
  }
}
