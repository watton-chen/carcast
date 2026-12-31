import { common } from '@kit.AbilityKit';
import { pasteboard } from '@kit.BasicServicesKit';
import { promptAction } from '@kit.ArkUI';
import captureNative from 'libjycast_capture.so';
import { MdnsPublisher } from '../core/MdnsPublisher';
import { BackgroundKeeper } from '../core/BackgroundKeeper';
import { AvSessionBridge } from '../core/AvSessionBridge';
import { VirtualDisplayBridge, VirtualDisplayCapability } from '../core/VirtualDisplayBridge';
import { CarLinkBridge, CarLinkStatusPayload } from '../core/CarLinkBridge';
import { Fmp4Muxer } from '../core/Fmp4Muxer';
import { CarCastHttpServer, HarmonyStoredPrefs } from '../core/CarCastHttpServer';

interface WsNowPlayingMsg {
  type: string;
  title: string;
  artist: string;
  album: string;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  source: string;
}

interface WsPhotoFrameCmd {
  type: string;
  action: string;
}

/**
 * JY Cast v2.7.5 for HarmonyOS NEXT — 全特性对齐 Android / iOS 旗舰体验
 * - 5 套原生外观主题（含「奇境像素」马格里特天幕 + 零重复超拟物 3D 磁贴图标）
 * - 连接中枢 + 一键全屏「大字看板」+ 60fps 三档画质切换 + 6 位访问安全码
 * - 鸿蒙 SensorServiceKit 车辆态势遥测 + 本地配置持久化
 */
@Entry
@Component
struct Index {
  @State activeTab: number = 0; // 0 = 连接, 1 = 座舱, 2 = 设置
  @State serverReady: boolean = false;
  @State casting: boolean = false;
  @State skipNotifications: boolean = true;
  @State carAudioRoute: boolean = false;
  @State showClock: boolean = true;
  @State themeKey: string = 'dark';
  @State qualityPreset: string = '720p60'; // '1080p60' | '720p60' | '720p30'
  @State pinEnabled: boolean = false;
  @State accessPin: string = '682491';
  @State lanIp: string = '';
  @State clientCount: number = 0;
  @State virtualDisplayInfo: string = '投屏时自动屏蔽系统通知弹窗';
  @State carLinkHint: string = '正在检测本机车联能力...';
  @State carLinkAvailable: boolean = false;
  @State showHelpDrawer: boolean = false;
  @State showOnboarding: boolean = false;
  @State showBillboard: boolean = false;
  @State onboardStep: number = 0;

  private mdns = new MdnsPublisher();
  private bgKeeper = new BackgroundKeeper();
  private avSession = new AvSessionBridge();
  private vdBridge = new VirtualDisplayBridge();
  private carLink = new CarLinkBridge();
  private muxer = new Fmp4Muxer();
  private httpServer = new CarCastHttpServer(
    this.mdns,
    this.avSession,
    this.vdBridge,
    this.carLink,
    this.muxer
  );

  aboutToAppear(): void {
    void this.bootEngine();
  }

  aboutToDisappear(): void {
    this.stopCast();
    const ctx = getContext(this) as common.UIAbilityContext;
    void this.httpServer.stop();
    void this.mdns.stop();
    void this.bgKeeper.stop(ctx);
    this.avSession.destroy();
  }

  private async bootEngine(): Promise<void> {
    const ctx = getContext(this) as common.UIAbilityContext;
    const saved: HarmonyStoredPrefs = await this.httpServer.loadStoredPrefs(ctx);
    this.themeKey = saved.theme;
    this.showClock = saved.showClock;
    this.carAudioRoute = saved.audioRoute === 'car';
    this.skipNotifications = saved.skipNotifications;
    this.pinEnabled = saved.pinEnabled;
    this.accessPin = saved.accessPin;
    this.qualityPreset = saved.qualityPreset;
    this.vdBridge.setSkipNotifications(saved.skipNotifications);

    this.httpServer.setClientCountListener((count: number) => {
      this.clientCount = count;
    });
    this.httpServer.setConfigSyncListener((theme: string, showClock: boolean, audioRoute: string) => {
      this.themeKey = theme;
      this.showClock = showClock;
      this.carAudioRoute = audioRoute === 'car';
    });
    this.avSession.onUpdate((snap) => {
      const msg: WsNowPlayingMsg = {
        type: 'now_playing',
        title: snap.title,
        artist: snap.artist,
        album: snap.album,
        playing: snap.playing,
        positionMs: snap.positionMs,
        durationMs: snap.durationMs,
        source: snap.source
      };
      this.httpServer.broadcastText(JSON.stringify(msg));
    });

    await this.bgKeeper.start(ctx);
    this.serverReady = await this.httpServer.start(ctx, 8889);
    await this.mdns.start(ctx, 8889);
    await this.avSession.attach();

    this.lanIp = this.mdns.getLocalIpv4();
    const vd: VirtualDisplayCapability = await this.vdBridge.inspectCapability();
    this.virtualDisplayInfo = vd.summary;

    const cl: CarLinkStatusPayload = await this.carLink.probeStatus();
    this.carLinkAvailable = cl.available;
    this.carLinkHint = cl.hint;
  }

  private persistPrefs(): void {
    const prefs: HarmonyStoredPrefs = {
      theme: this.themeKey,
      showClock: this.showClock,
      audioRoute: this.carAudioRoute ? 'car' : 'phone',
      skipNotifications: this.skipNotifications,
      pinEnabled: this.pinEnabled,
      accessPin: this.accessPin,
      qualityPreset: this.qualityPreset
    };
    void this.httpServer.saveStoredPrefs(prefs);
  }

  private qualityLabel(): string {
    if (this.qualityPreset === '1080p60') return '1080P·60';
    if (this.qualityPreset === '720p30') return '720P·30';
    return '720P·60';
  }

  private cycleQualityPreset(): void {
    if (this.qualityPreset === '720p60') {
      this.qualityPreset = '1080p60';
    } else if (this.qualityPreset === '1080p60') {
      this.qualityPreset = '720p30';
    } else {
      this.qualityPreset = '720p60';
    }
    this.persistPrefs();
    promptAction.showToast({
      message: this.casting
        ? `已切换 ${this.qualityLabel()}，重新投屏后生效`
        : `投屏画质已设为 ${this.qualityLabel()}`
    });
  }

  private toggleCast(): void {
    if (this.casting) {
      this.stopCast();
      return;
    }
    let width = 1280;
    let height = 720;
    let fps = 60;
    if (this.qualityPreset === '1080p60') {
      width = 1920;
      height = 1080;
      fps = 60;
    } else if (this.qualityPreset === '720p30') {
      width = 1280;
      height = 720;
      fps = 30;
    }
    this.muxer.configure(width, height, fps);
    const ok = captureNative.startCapture(width, height, fps, this.skipNotifications, (buf: ArrayBuffer) => {
      const packets = this.muxer.pushAnnexB(new Uint8Array(buf));
      for (let i = 0; i < packets.length; i++) {
        this.httpServer.broadcastBinary(packets[i]);
      }
    });
    this.casting = ok;
    this.httpServer.setCasting(ok);
    promptAction.showToast({ message: ok ? `已开启 ${this.qualityLabel()} 全屏投屏` : '未获得系统录屏授权' });
  }

  private stopCast(): void {
    if (!this.casting) return;
    captureNative.stopCapture();
    this.casting = false;
    this.httpServer.setCasting(false);
  }

  private copyAddress(url: string): void {
    const data = pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, url);
    pasteboard.getSystemPasteboard().setData(data).then(() => {
      promptAction.showToast({ message: `已复制 ${url}` });
    }).catch(() => {});
  }

  private refreshNetwork(): void {
    this.mdns.onNetworkChanged();
    this.lanIp = this.mdns.getLocalIpv4();
    void this.httpServer.broadcastStatus();
    promptAction.showToast({ message: '已刷新局域网地址并广播给车机' });
  }

  private applyTheme(nextTheme: string): void {
    this.themeKey = nextTheme;
    this.persistPrefs();
  }

  private cycleQuickTheme(): void {
    const order: string[] = ['dark', 'light', 'pixel3d', 'frost', 'amoled'];
    const idx = order.indexOf(this.themeKey);
    const next = order[(idx + 1) % order.length];
    this.applyTheme(next);
    promptAction.showToast({ message: `已切换「${this.themeLabel(next)}」主题` });
  }

  private themeLabel(key: string): string {
    if (key === 'light') return '冰透凝霜';
    if (key === 'amoled') return '纯黑省电';
    if (key === 'frost') return '雾影琉璃';
    if (key === 'pixel3d') return '奇境像素';
    return '曜夜光场';
  }

  private isPixel3d(): boolean {
    return this.themeKey === 'pixel3d';
  }

  private isLight(): boolean {
    return this.themeKey === 'light' || this.themeKey === 'pixel3d';
  }

  private bgColor(): string {
    if (this.themeKey === 'pixel3d') return '#CFE2F7';
    if (this.themeKey === 'light') return '#F4F5F9';
    if (this.themeKey === 'amoled') return '#000000';
    return '#07080D';
  }

  private cardBg(): string {
    if (this.themeKey === 'pixel3d') return '#ECF4FE';
    if (this.themeKey === 'light') return '#FFFFFF';
    if (this.themeKey === 'amoled') return '#0C0E14';
    return '#141620';
  }

  private subtleBg(): string {
    if (this.themeKey === 'pixel3d') return '#DFECFC';
    return this.isLight() ? '#EFF1F6' : '#1C1F2E';
  }

  private textPrimary(): string {
    if (this.themeKey === 'pixel3d') return '#0F1A2E';
    return this.isLight() ? '#111318' : '#F5F6FA';
  }

  private textSecondary(): string {
    if (this.themeKey === 'pixel3d') return '#455A7D';
    return this.isLight() ? '#686F80' : '#9AA4C4';
  }

  private strokeColor(): string {
    if (this.themeKey === 'pixel3d') return '#C4D7F2';
    return this.isLight() ? '#E4E7EF' : '#25293C';
  }

  private accentColor(): string {
    return this.isPixel3d() ? '#2563EB' : '#7D4CF6';
  }

  @Builder
  ConnectTabBuilder() {
    Scroll() {
      Column({ space: 14 }) {
        // 极简顶栏
        Row() {
          Row({ space: 8 }) {
            Text('JY Cast')
              .fontSize(26)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.textPrimary())
            Circle({ width: 8, height: 8 })
              .fill(this.casting ? this.accentColor() : this.serverReady ? '#19D3A2' : '#64748B')
          }
          Blank()
          Button(this.themeLabel(this.themeKey))
            .height(34)
            .fontSize(12)
            .backgroundColor(this.cardBg())
            .fontColor(this.textPrimary())
            .border({ width: 1, color: this.strokeColor() })
            .borderRadius(17)
            .onClick(() => this.cycleQuickTheme())
            .margin({ right: 8 })
          Button('刷新')
            .height(34)
            .fontSize(12)
            .backgroundColor(this.cardBg())
            .fontColor(this.textPrimary())
            .border({ width: 1, color: this.strokeColor() })
            .borderRadius(17)
            .onClick(() => this.refreshNetwork())
        }
        .width('100%')

        // ① 智能连接中枢卡
        Column({ space: 14 }) {
          Row({ space: 10 }) {
            if (this.isPixel3d()) {
              Image($rawfile('car-web/assets/pixel3d/icon-3d-carlink.webp'))
                .width(44)
                .height(44)
                .borderRadius(12)
                .objectFit(ImageFit.Cover)
            }
            Column({ space: 4 }) {
              Text(this.casting ? `投屏中 · 已连 ${this.clientCount} 台` : this.clientCount > 0 ? `已连 ${this.clientCount} 台车机` : '等待车机连接 · 点网址复制')
                .fontSize(12)
                .fontColor(this.textSecondary())
              Text('http://jycast.local:8889')
                .fontSize(15.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.textPrimary())
                .maxLines(1)
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
            .onClick(() => this.copyAddress('http://jycast.local:8889'))

            Button('大字')
              .height(34)
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.accentColor())
              .backgroundColor(this.subtleBg())
              .border({ width: 1, color: this.strokeColor() })
              .borderRadius(17)
              .onClick(() => { this.showBillboard = true; })
          }
          .width('100%')

          Divider().color(this.strokeColor()).strokeWidth(0.7)

          Row({ space: 8 }) {
            Row() {
              Text(this.lanIp.length > 0 ? `直连 ${this.lanIp}` : '等待局域网 IP')
                .fontSize(12)
                .fontColor(this.textPrimary())
                .layoutWeight(1)
              Text('复制')
                .fontSize(11.5)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.accentColor())
            }
            .layoutWeight(1)
            .padding({ left: 12, right: 12, top: 9, bottom: 9 })
            .borderRadius(14)
            .backgroundColor(this.subtleBg())
            .onClick(() => {
              if (this.lanIp.length > 0) this.copyAddress(`http://${this.lanIp}:8889`);
            })

            Row() {
              Text(this.pinEnabled ? `安全码 ${this.accessPin}` : '无密码直连')
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.pinEnabled ? '#D97706' : '#19D3A2')
            }
            .padding({ left: 12, right: 12, top: 9, bottom: 9 })
            .borderRadius(14)
            .backgroundColor(this.pinEnabled ? '#24F59E0B' : '#1F19D3A2')
            .onClick(() => {
              if (this.pinEnabled) {
                this.copyAddress(this.accessPin);
              } else {
                this.activeTab = 2;
              }
            })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(26)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.casting ? this.accentColor() : this.strokeColor() })

        // ② 核心连车大磁贴（60fps 全屏投屏 + 鸿蒙手车互联）
        Row({ space: 12 }) {
          Column({ space: 6 }) {
            Row() {
              if (this.isPixel3d()) {
                Image($rawfile('car-web/assets/pixel3d/icon-3d-cast.webp'))
                  .width(34)
                  .height(34)
                  .borderRadius(9)
                  .objectFit(ImageFit.Cover)
              } else {
                Text(this.casting ? '投屏中' : this.qualityLabel())
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.casting ? '#FFFFFF' : this.accentColor())
              }
              Blank()
              if (this.isPixel3d()) {
                Text(this.casting ? '推流中' : this.qualityLabel())
                  .fontSize(10.5)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.casting ? '#DBEAFE' : this.accentColor())
              }
            }
            .width('100%')
            Blank()
            Text(this.casting ? '停止投屏' : '全屏投屏')
              .fontSize(16.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.casting ? '#FFFFFF' : this.textPrimary())
            Text(this.casting ? '点此停止推流' : '同步当前画面')
              .fontSize(12)
              .fontColor(this.casting ? '#E0E7FF' : this.textSecondary())
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)
          .height(132)
          .padding(16)
          .borderRadius(24)
          .backgroundColor(this.casting ? this.accentColor() : this.cardBg())
          .border({ width: 1, color: this.casting ? this.accentColor() : this.strokeColor() })
          .onClick(() => this.toggleCast())

          Column({ space: 6 }) {
            Row() {
              if (this.isPixel3d()) {
                Image($rawfile('car-web/assets/pixel3d/icon-3d-split.webp'))
                  .width(34)
                  .height(34)
                  .borderRadius(9)
                  .objectFit(ImageFit.Cover)
              } else {
                Text(this.carLinkAvailable ? '已识别' : '车联')
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor('#19D3A2')
              }
              Blank()
              if (this.isPixel3d()) {
                Text(this.carLinkAvailable ? '可用' : 'HiCar')
                  .fontSize(10.5)
                  .fontWeight(FontWeight.Medium)
                  .fontColor('#0D9488')
              }
            }
            .width('100%')
            Blank()
            Text('鸿蒙车联')
              .fontSize(16.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.textPrimary())
            Text(this.carLinkAvailable ? '点此唤起 HiCar' : '查看支持说明')
              .fontSize(12)
              .fontColor(this.textSecondary())
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)
          .height(132)
          .padding(16)
          .borderRadius(24)
          .backgroundColor(this.cardBg())
          .border({ width: 1, color: this.strokeColor() })
          .onClick(() => {
            if (this.carLinkAvailable) {
              const ctx = getContext(this) as common.UIAbilityContext;
              void this.carLink.wakeSystemCarLink(ctx);
            } else {
              promptAction.showToast({ message: this.carLinkHint });
            }
          })
        }
        .width('100%')

        // ③ 单手高频遥控条（4 枚零重复超拟物 3D 图标：声音 / 画质 / 隐私 / 相框）
        Row({ space: 6 }) {
          this.QuickChip('声音', this.carAudioRoute ? '车机出声' : '手机蓝牙', this.carAudioRoute, 'icon-3d-speaker.webp', () => {
            this.carAudioRoute = !this.carAudioRoute;
            this.httpServer.setAudioRoute(this.carAudioRoute ? 'car' : 'phone');
            this.persistPrefs();
          })
          this.QuickChip('画质', this.qualityLabel(), this.qualityPreset === '1080p60', 'icon-3d-quality.webp', () => {
            this.cycleQualityPreset();
          })
          this.QuickChip('隐私', this.skipNotifications ? '已过滤' : '未过滤', this.skipNotifications, 'icon-3d-screenoff.webp', () => {
            this.skipNotifications = !this.skipNotifications;
            this.vdBridge.setSkipNotifications(this.skipNotifications);
            this.persistPrefs();
            promptAction.showToast({ message: this.skipNotifications ? '已开启投屏隐私过滤' : '已关闭投屏隐私过滤' });
          })
          this.QuickChip('相框', '一键切', false, 'icon-3d-frame.webp', () => {
            const cmd: WsPhotoFrameCmd = { type: 'photo_frame_cmd', action: 'enter' };
            this.httpServer.broadcastText(JSON.stringify(cmd));
            promptAction.showToast({ message: '已指令车机进入息屏相框' });
          })
        }
        .width('100%')
        .padding(8)
        .borderRadius(22)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })
      }
      .padding({ left: 16, right: 16, top: 14, bottom: 20 })
    }
    .layoutWeight(1)
  }

  @Builder
  QuickChip(title: string, sub: string, active: boolean, iconFile: string, onTap: () => void) {
    Column({ space: 4 }) {
      if (this.isPixel3d()) {
        Image($rawfile(`car-web/assets/pixel3d/${iconFile}`))
          .width(30)
          .height(30)
          .borderRadius(8)
          .objectFit(ImageFit.Cover)
      }
      Text(title)
        .fontSize(12.5)
        .fontWeight(FontWeight.Medium)
        .fontColor(active ? this.accentColor() : this.textPrimary())
      Text(sub)
        .fontSize(10)
        .fontColor(active ? this.accentColor() : this.textSecondary())
        .maxLines(1)
    }
    .layoutWeight(1)
    .padding({ top: 10, bottom: 10, left: 2, right: 2 })
    .borderRadius(16)
    .backgroundColor(active ? (this.isPixel3d() ? '#222563EB' : '#247D4CF6') : Color.Transparent)
    .onClick(onTap)
  }

  @Builder
  CockpitTabBuilder() {
    Scroll() {
      Column({ space: 14 }) {
        Text('座舱')
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
          .width('100%')

        // 迷你极越车机实时预览窗
        Stack() {
          if (this.isPixel3d()) {
            Image($rawfile('car-web/assets/pixel3d/bg-day-magritte.webp'))
              .width('100%')
              .height(148)
              .borderRadius(24)
              .objectFit(ImageFit.Cover)
          }
          Column({ space: 10 }) {
            Row() {
              Text('极越座舱 · 实时同步')
                .fontSize(10.5)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.isPixel3d() ? '#0F1A2E' : this.isLight() ? '#111318' : '#F5F6FA')
              Blank()
              Text(this.themeLabel(this.themeKey))
                .fontSize(10.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.accentColor())
            }
            .width('100%')

            Row({ space: 10 }) {
              Column({ space: 6 }) {
                if (this.showClock) {
                  Text('09:41')
                    .fontSize(24)
                    .fontWeight(this.isPixel3d() ? FontWeight.Bold : FontWeight.Lighter)
                    .fontColor(this.isLight() ? '#0F1A2E' : '#FFFFFF')
                }
                Text('正在播放 · 黑胶')
                  .fontSize(10.5)
                  .fontColor(this.textSecondary())
                  .padding(8)
                  .borderRadius(10)
                  .backgroundColor(this.isPixel3d() ? '#DDFFFFFF' : this.subtleBg())
              }
              .alignItems(HorizontalAlign.Start)
              .layoutWeight(1)

              Column({ space: 8 }) {
                Text(`${this.qualityLabel()} 投屏`)
                  .fontSize(11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor('#FFFFFF')
                  .padding(10)
                  .width('100%')
                  .borderRadius(12)
                  .backgroundColor(this.accentColor())
                Text('态势仪 · 扩展插件')
                  .fontSize(10.5)
                  .fontColor(this.textSecondary())
                  .padding(8)
                  .width('100%')
                  .borderRadius(10)
                  .backgroundColor(this.isPixel3d() ? '#DDFFFFFF' : this.subtleBg())
              }
              .layoutWeight(1.2)
            }
            .width('100%')
          }
          .width('100%')
          .padding(16)
          .borderRadius(24)
          .backgroundColor(this.isPixel3d() ? '#66FFFFFF' : this.cardBg())
          .border({ width: 1, color: this.strokeColor() })
        }
        .width('100%')

        // 五套主题切换（含「奇境像素」超拟物 3D 主题）
        Column({ space: 10 }) {
          Text('外观主题')
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.textPrimary())
            .width('100%')

          Row({ space: 8 }) {
            this.ThemePill('frost', '雾影琉璃')
            this.ThemePill('light', '冰透凝霜')
            this.ThemePill('dark', '曜夜光场')
          }
          .width('100%')

          Row({ space: 8 }) {
            this.ThemePill('amoled', '纯黑省电')
            this.ThemePill('pixel3d', '奇境像素 3D')
          }
          .width('100%')

          Divider().color(this.strokeColor()).strokeWidth(0.7).margin({ top: 4, bottom: 2 })

          Row() {
            Column({ space: 2 }) {
              Text('首页大号时钟')
                .fontSize(14.5)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.textPrimary())
              Text('控制车机主屏左侧时钟显示')
                .fontSize(11.5)
                .fontColor(this.textSecondary())
            }
            .alignItems(HorizontalAlign.Start)
            Blank()
            Toggle({ type: ToggleType.Switch, isOn: this.showClock })
              .selectedColor(this.accentColor())
              .onChange((v: boolean) => {
                this.showClock = v;
                this.persistPrefs();
              })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })

        // 息屏相框遥控
        Column({ space: 12 }) {
          Text('息屏相框遥控')
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.textPrimary())
            .width('100%')
          Row({ space: 8 }) {
            Button('开启相框')
              .layoutWeight(1)
              .height(42)
              .fontSize(13)
              .backgroundColor(this.accentColor())
              .fontColor('#FFFFFF')
              .borderRadius(21)
              .onClick(() => {
                const cmd: WsPhotoFrameCmd = { type: 'photo_frame_cmd', action: 'enter' };
                this.httpServer.broadcastText(JSON.stringify(cmd));
              })
            Button('下一张')
              .height(42)
              .fontSize(13)
              .backgroundColor(this.subtleBg())
              .fontColor(this.textPrimary())
              .borderRadius(21)
              .onClick(() => {
                const cmd: WsPhotoFrameCmd = { type: 'photo_frame_cmd', action: 'next' };
                this.httpServer.broadcastText(JSON.stringify(cmd));
              })
            Button('退出')
              .height(42)
              .fontSize(13)
              .backgroundColor(this.subtleBg())
              .fontColor(this.textPrimary())
              .borderRadius(21)
              .onClick(() => {
                const cmd: WsPhotoFrameCmd = { type: 'photo_frame_cmd', action: 'exit' };
                this.httpServer.broadcastText(JSON.stringify(cmd));
              })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })
      }
      .padding({ left: 16, right: 16, top: 14, bottom: 20 })
    }
    .layoutWeight(1)
  }

  @Builder
  ThemePill(key: string, label: string) {
    Text(label)
      .fontSize(12)
      .fontWeight(FontWeight.Medium)
      .fontColor(this.themeKey === key ? '#FFFFFF' : this.textSecondary())
      .textAlign(TextAlign.Center)
      .layoutWeight(1)
      .padding({ top: 10, bottom: 10 })
      .borderRadius(14)
      .backgroundColor(this.themeKey === key ? this.accentColor() : this.subtleBg())
      .onClick(() => this.applyTheme(key))
  }

  @Builder
  QualityPill(key: string, label: string) {
    Text(label)
      .fontSize(12)
      .fontWeight(FontWeight.Medium)
      .fontColor(this.qualityPreset === key ? '#FFFFFF' : this.textSecondary())
      .textAlign(TextAlign.Center)
      .layoutWeight(1)
      .padding({ top: 9, bottom: 9 })
      .borderRadius(14)
      .backgroundColor(this.qualityPreset === key ? this.accentColor() : this.subtleBg())
      .onClick(() => {
        this.qualityPreset = key;
        this.persistPrefs();
        promptAction.showToast({ message: `投屏画质已设为 ${label}` });
      })
  }

  @Builder
  SettingsTabBuilder() {
    Scroll() {
      Column({ space: 14 }) {
        Text('设置')
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
          .width('100%')

        // 投屏画质预设
        Column({ space: 10 }) {
          Text('投屏画质与帧率')
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.textPrimary())
            .width('100%')
          Row({ space: 8 }) {
            this.QualityPill('1080p60', '1080P · 60fps')
            this.QualityPill('720p60', '720P · 60fps')
            this.QualityPill('720p30', '720P · 30fps')
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })

        // 6 位访问安全码
        Column({ space: 12 }) {
          Row() {
            Column({ space: 2 }) {
              Text('6 位访问安全码')
                .fontSize(15)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.textPrimary())
              Text('开启后车机首次打开需校验安全码，防止同网误连')
                .fontSize(12)
                .fontColor(this.textSecondary())
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
            Toggle({ type: ToggleType.Switch, isOn: this.pinEnabled })
              .selectedColor(this.accentColor())
              .onChange((isOn: boolean) => {
                this.pinEnabled = isOn;
                this.persistPrefs();
              })
          }
          .width('100%')

          if (this.pinEnabled) {
            Row({ space: 10 }) {
              Text(this.accessPin)
                .fontSize(22)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.accentColor())
                .letterSpacing(4)
                .layoutWeight(1)
              Button('复制')
                .height(34)
                .fontSize(12)
                .fontColor(this.textPrimary())
                .backgroundColor(this.subtleBg())
                .borderRadius(17)
                .onClick(() => this.copyAddress(this.accessPin))
              Button('换一个')
                .height(34)
                .fontSize(12)
                .fontColor('#FFFFFF')
                .backgroundColor(this.accentColor())
                .borderRadius(17)
                .onClick(() => {
                  this.accessPin = this.httpServer.generatePin();
                  this.persistPrefs();
                  promptAction.showToast({ message: `已刷新安全码 ${this.accessPin}` });
                })
            }
            .width('100%')
            .padding({ left: 14, right: 10, top: 10, bottom: 10 })
            .borderRadius(16)
            .backgroundColor(this.subtleBg())
          }
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })

        // 通知隐私过滤
        Column({ space: 14 }) {
          Row() {
            Column({ space: 2 }) {
              Text('投屏通知隐私过滤')
                .fontSize(15)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.textPrimary())
              Text(this.virtualDisplayInfo)
                .fontSize(12)
                .fontColor(this.textSecondary())
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
            Toggle({ type: ToggleType.Switch, isOn: this.skipNotifications })
              .selectedColor(this.accentColor())
              .onChange((isOn: boolean) => {
                this.skipNotifications = isOn;
                this.vdBridge.setSkipNotifications(isOn);
                this.persistPrefs();
              })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })

        Column({ space: 0 }) {
          Row() {
            Column({ space: 2 }) {
              Text('帮助中心')
                .fontSize(15)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.textPrimary())
              Text('连车步骤与常见故障排查')
                .fontSize(12)
                .fontColor(this.textSecondary())
            }
            .alignItems(HorizontalAlign.Start)
            Blank()
            Text('查看 >').fontSize(12.5).fontColor(this.accentColor())
          }
          .width('100%')
          .padding(16)
          .onClick(() => { this.showHelpDrawer = true; })

          Divider().color(this.strokeColor()).strokeWidth(0.7)

          Row() {
            Column({ space: 2 }) {
              Text('重温新手引导')
                .fontSize(15)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.textPrimary())
              Text('快速了解连车与投屏流程')
                .fontSize(12)
                .fontColor(this.textSecondary())
            }
            .alignItems(HorizontalAlign.Start)
            Blank()
            Text('打开 >').fontSize(12.5).fontColor(this.accentColor())
          }
          .width('100%')
          .padding(16)
          .onClick(() => {
            this.onboardStep = 0;
            this.showOnboarding = true;
          })
        }
        .width('100%')
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })

        Text('JY Cast v2.7.5 · HarmonyOS NEXT · 纯本地直连')
          .fontSize(12)
          .fontColor(this.textSecondary())
          .padding({ left: 6 })
      }
      .padding({ left: 16, right: 16, top: 14, bottom: 20 })
    }
    .layoutWeight(1)
  }

  @Builder
  BillboardOverlayBuilder() {
    Column({ space: 20 }) {
      Row() {
        Text('车机大字看板')
          .fontSize(16)
          .fontWeight(FontWeight.Medium)
          .fontColor('#94A3B8')
        Blank()
        Button('关闭')
          .height(36)
          .fontSize(13)
          .fontColor('#FFFFFF')
          .backgroundColor('#1E293B')
          .borderRadius(18)
          .onClick(() => { this.showBillboard = false; })
      }
      .width('100%')

      Blank()

      Column({ space: 12 }) {
        Text('在车机浏览器地址栏输入')
          .fontSize(14)
          .fontColor('#94A3B8')
        Text('http://jycast.local:8889')
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor('#FFFFFF')
          .textAlign(TextAlign.Center)
        if (this.lanIp.length > 0) {
          Text(`备用直连 IP：http://${this.lanIp}:8889`)
            .fontSize(16)
            .fontWeight(FontWeight.Medium)
            .fontColor('#38BDF8')
            .textAlign(TextAlign.Center)
        }
        if (this.pinEnabled) {
          Column({ space: 4 }) {
            Text('6 位访问安全码')
              .fontSize(13)
              .fontColor('#94A3B8')
            Text(this.accessPin)
              .fontSize(34)
              .fontWeight(FontWeight.Bold)
              .fontColor('#FBBF24')
              .letterSpacing(8)
          }
          .padding({ top: 16 })
        }
      }
      .width('100%')
      .alignItems(HorizontalAlign.Center)

      Blank()

      Button('复制主网址')
        .width('100%')
        .height(50)
        .fontSize(15)
        .fontWeight(FontWeight.Medium)
        .fontColor('#FFFFFF')
        .backgroundColor(this.accentColor())
        .borderRadius(25)
        .onClick(() => this.copyAddress('http://jycast.local:8889'))
    }
    .width('100%')
    .height('100%')
    .padding(24)
    .backgroundColor('#050811')
  }

  @Builder
  HelpModalBuilder() {
    Column({ space: 14 }) {
      Row() {
        Text('帮助中心')
          .fontSize(19)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
        Blank()
        Text('关闭')
          .fontSize(14)
          .fontColor(this.accentColor())
          .onClick(() => { this.showHelpDrawer = false; })
      }
      .width('100%')

      Column({ space: 8 }) {
        Text('1. 车机浏览器打不开网址？')
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.textPrimary())
        Text('请确认手机与车机连在同一热点/Wi-Fi，首次输入带 http://。域名打不开时直接点首页「复制直连 IP」或「大字」。')
          .fontSize(12.5)
          .fontColor(this.textSecondary())
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding(14)
      .borderRadius(16)
      .backgroundColor(this.subtleBg())

      Column({ space: 8 }) {
        Text('2. 声音回音或态势仪无数据？')
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.textPrimary())
        Text('已连车载蓝牙时点首页「声音」切回手机蓝牙；打开车机「态势仪」插件后手机会自动启用加速度计/陀螺仪/气压计，空闲 8 秒自动休眠省电。')
          .fontSize(12.5)
          .fontColor(this.textSecondary())
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding(14)
      .borderRadius(16)
      .backgroundColor(this.subtleBg())

      Button('复制直连地址')
        .width('100%')
        .height(44)
        .fontSize(14)
        .fontColor('#FFFFFF')
        .backgroundColor(this.accentColor())
        .borderRadius(22)
        .onClick(() => {
          this.copyAddress(this.lanIp.length > 0 ? `http://${this.lanIp}:8889` : 'http://jycast.local:8889');
          this.showHelpDrawer = false;
        })
    }
    .width('100%')
    .padding(20)
    .borderRadius({ topLeft: 28, topRight: 28 })
    .backgroundColor(this.cardBg())
  }

  @Builder
  OnboardingOverlayBuilder() {
    Column({ space: 18 }) {
      Row() {
        Text(`新手引导 ${this.onboardStep + 1} / 3`)
          .fontSize(13)
          .fontColor(this.textSecondary())
        Blank()
        Text('关闭')
          .fontSize(13.5)
          .fontColor(this.accentColor())
          .onClick(() => { this.showOnboarding = false; })
      }
      .width('100%')

      Blank()

      if (this.onboardStep === 0) {
        Text('JY Cast')
          .fontSize(32)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
        Text('手机与车机，从此融为一体')
          .fontSize(15)
          .fontColor(this.textSecondary())
      } else if (this.onboardStep === 1) {
        Text('收藏一次固定网址')
          .fontSize(24)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
        Text('http://jycast.local:8889')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.accentColor())
          .onClick(() => this.copyAddress('http://jycast.local:8889'))
        Text('首次输入请带 http://，收藏后以后上车一点即连')
          .fontSize(13)
          .fontColor(this.textSecondary())
      } else {
        Text('一切就绪')
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
        Text('支持 60fps 投屏、5 套主题（含奇境像素 3D）与车辆态势仪遥测')
          .fontSize(14)
          .fontColor(this.textSecondary())
          .textAlign(TextAlign.Center)
      }

      Blank()

      Button(this.onboardStep < 2 ? '继续' : '开始使用')
        .width('100%')
        .height(50)
        .fontSize(16)
        .fontWeight(FontWeight.Medium)
        .fontColor('#FFFFFF')
        .backgroundColor(this.accentColor())
        .borderRadius(25)
        .onClick(() => {
          if (this.onboardStep < 2) {
            this.onboardStep += 1;
          } else {
            this.showOnboarding = false;
          }
        })
    }
    .width('100%')
    .height('100%')
    .padding(24)
    .backgroundColor(this.bgColor())
  }

  build() {
    Stack({ alignContent: Alignment.Bottom }) {
      if (this.isPixel3d()) {
        Image($rawfile('car-web/assets/pixel3d/bg-day-magritte.webp'))
          .width('100%')
          .height('100%')
          .objectFit(ImageFit.Cover)
      }

      Column() {
        if (this.activeTab === 0) {
          this.ConnectTabBuilder()
        } else if (this.activeTab === 1) {
          this.CockpitTabBuilder()
        } else {
          this.SettingsTabBuilder()
        }

        // 统一底部悬浮胶囊导航栏（连接 / 座舱 / 设置）
        Row({ space: 6 }) {
          ForEach(['连接', '座舱', '设置'], (label: string, idx: number) => {
            Text(label)
              .fontSize(13.5)
              .fontWeight(this.activeTab === idx ? FontWeight.Bold : FontWeight.Medium)
              .fontColor(this.activeTab === idx ? '#FFFFFF' : this.textSecondary())
              .textAlign(TextAlign.Center)
              .layoutWeight(1)
              .height(42)
              .borderRadius(21)
              .backgroundColor(this.activeTab === idx ? this.accentColor() : Color.Transparent)
              .onClick(() => { this.activeTab = idx; })
          })
        }
        .width('100%')
        .padding(6)
        .borderRadius(28)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.strokeColor() })
        .margin({ left: 16, right: 16, bottom: 14, top: 6 })
      }
      .width('100%')
      .height('100%')
      .backgroundColor(this.isPixel3d() ? '#33E6F1FD' : this.bgColor())

      if (this.showHelpDrawer) {
        Stack({ alignContent: Alignment.Bottom }) {
          Column()
            .width('100%')
            .height('100%')
            .backgroundColor('#88000000')
            .onClick(() => { this.showHelpDrawer = false; })
          this.HelpModalBuilder()
        }
        .width('100%')
        .height('100%')
      }

      if (this.showBillboard) {
        this.BillboardOverlayBuilder()
      }

      if (this.showOnboarding) {
        this.OnboardingOverlayBuilder()
      }
    }
    .width('100%')
    .height('100%')
  }
}
