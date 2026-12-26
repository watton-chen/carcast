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
import { CarCastHttpServer } from '../core/CarCastHttpServer';

/**
 * JY Cast v2.4.0 for HarmonyOS NEXT — 统一 3 Tab 悬浮导航 + 黄金三段式连接首页 + 座舱实时预览 + 帮助与新手引导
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
  @State lanIp: string = '';
  @State clientCount: number = 0;
  @State virtualDisplayInfo: string = '投屏时自动屏蔽系统通知弹窗';
  @State carLinkHint: string = '正在检测本机车联能力...';
  @State carLinkAvailable: boolean = false;
  @State showHelpDrawer: boolean = false;
  @State showOnboarding: boolean = false;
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
    this.httpServer.setClientCountListener((count: number) => {
      this.clientCount = count;
    });
    this.avSession.onUpdate((snap) => {
      this.httpServer.broadcastText(JSON.stringify({ type: 'now_playing', ...snap }));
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

  private toggleCast(): void {
    if (this.casting) {
      this.stopCast();
      return;
    }
    this.muxer.configure(1280, 720, 60);
    const ok = captureNative.startCapture(1280, 720, 60, this.skipNotifications, (buf: ArrayBuffer) => {
      const packets = this.muxer.pushAnnexB(new Uint8Array(buf));
      for (let i = 0; i < packets.length; i++) {
        this.httpServer.broadcastBinary(packets[i]);
      }
    });
    this.casting = ok;
    this.httpServer.setCasting(ok);
    promptAction.showToast({ message: ok ? '已开启 60fps 全屏投屏' : '未获得系统录屏授权' });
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
    promptAction.showToast({ message: '已刷新局域网地址并广播给车机' });
  }

  private applyTheme(nextTheme: string): void {
    this.themeKey = nextTheme;
    this.httpServer.broadcastText(JSON.stringify({
      type: 'config_updated',
      config: { theme: nextTheme, showClock: this.showClock }
    }));
  }

  private isLight(): boolean {
    return this.themeKey === 'light';
  }

  private bgColor(): string {
    if (this.themeKey === 'light') return '#F4F5F9';
    if (this.themeKey === 'amoled') return '#000000';
    return '#07080D';
  }

  private cardBg(): string {
    if (this.themeKey === 'light') return '#FFFFFF';
    if (this.themeKey === 'amoled') return '#0C0E14';
    return '#141620';
  }

  private subtleBg(): string {
    return this.isLight() ? '#EFF1F6' : '#1C1F2E';
  }

  private textPrimary(): string {
    return this.isLight() ? '#111318' : '#F5F6FA';
  }

  private textSecondary(): string {
    return this.isLight() ? '#686F80' : '#9AA4C4';
  }

  private borderColor(): string {
    return this.isLight() ? '#E4E7EF' : '#25293C';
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
              .fill(this.casting ? '#8E63FA' : this.serverReady ? '#19D3A2' : '#64748B')
          }
          Blank()
          Button(this.isLight() ? '深色' : '浅色')
            .height(36)
            .fontSize(12.5)
            .backgroundColor(this.cardBg())
            .fontColor(this.textPrimary())
            .border({ width: 1, color: this.borderColor() })
            .borderRadius(18)
            .onClick(() => this.applyTheme(this.isLight() ? 'dark' : 'light'))
            .margin({ right: 8 })
          Button('刷新')
            .height(36)
            .fontSize(12.5)
            .backgroundColor(this.cardBg())
            .fontColor(this.textPrimary())
            .border({ width: 1, color: this.borderColor() })
            .borderRadius(18)
            .onClick(() => this.refreshNetwork())
        }
        .width('100%')

        // ① 智能连接中枢卡
        Column({ space: 14 }) {
          Row() {
            Column({ space: 4 }) {
              Text(this.casting ? `投屏中 · 已连 ${this.clientCount} 台` : this.clientCount > 0 ? `已连 ${this.clientCount} 台车机` : '等待车机连接 · 点网址复制')
                .fontSize(12)
                .fontColor(this.textSecondary())
              Text('http://jycast.local:8889')
                .fontSize(16.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.textPrimary())
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
            .onClick(() => this.copyAddress('http://jycast.local:8889'))

            Button(this.serverReady ? '在线' : '启动')
              .width(54)
              .height(44)
              .fontSize(12.5)
              .fontWeight(FontWeight.Bold)
              .fontColor('#FFFFFF')
              .backgroundColor(this.serverReady ? '#7D4CF6' : '#334155')
              .borderRadius(22)
              .onClick(() => this.refreshNetwork())
          }
          .width('100%')

          Divider().color(this.borderColor()).strokeWidth(0.7)

          Row({ space: 8 }) {
            Row() {
              Text(this.lanIp.length > 0 ? `直连 ${this.lanIp}` : '等待局域网 IP')
                .fontSize(12)
                .fontColor(this.textPrimary())
                .layoutWeight(1)
              Text('复制')
                .fontSize(11.5)
                .fontWeight(FontWeight.Medium)
                .fontColor('#8E63FA')
            }
            .layoutWeight(1)
            .padding({ left: 12, right: 12, top: 9, bottom: 9 })
            .borderRadius(14)
            .backgroundColor(this.subtleBg())
            .onClick(() => {
              if (this.lanIp.length > 0) this.copyAddress(`http://${this.lanIp}:8889`);
            })

            Row() {
              Text(this.skipNotifications ? '隐私过滤已开' : '隐私过滤已关')
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor('#19D3A2')
            }
            .padding({ left: 12, right: 12, top: 9, bottom: 9 })
            .borderRadius(14)
            .backgroundColor('#1F19D3A2')
            .onClick(() => {
              this.skipNotifications = !this.skipNotifications;
              this.vdBridge.setSkipNotifications(this.skipNotifications);
              promptAction.showToast({ message: this.skipNotifications ? '已开启通知隐私过滤' : '已关闭通知隐私过滤' });
            })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(26)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.casting ? '#8E63FA' : this.borderColor() })

        // ② 核心连车大磁贴（60fps 全屏投屏 + 鸿蒙手车互联）
        Row({ space: 12 }) {
          Column({ space: 6 }) {
            Text(this.casting ? '投屏中' : '60fps')
              .fontSize(11.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.casting ? '#FFFFFF' : '#8E63FA')
            Blank()
            Text(this.casting ? '停止投屏' : '全屏投屏')
              .fontSize(16.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.casting ? '#FFFFFF' : this.textPrimary())
            Text(this.casting ? '点此停止推流' : '同步当前画面')
              .fontSize(12)
              .fontColor(this.casting ? '#E9D5FF' : this.textSecondary())
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)
          .height(124)
          .padding(16)
          .borderRadius(24)
          .backgroundColor(this.casting ? '#7D4CF6' : this.cardBg())
          .border({ width: 1, color: this.casting ? '#8E63FA' : this.borderColor() })
          .onClick(() => this.toggleCast())

          Column({ space: 6 }) {
            Text(this.carLinkAvailable ? '已识别' : '车联')
              .fontSize(11.5)
              .fontWeight(FontWeight.Bold)
              .fontColor('#19D3A2')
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
          .height(124)
          .padding(16)
          .borderRadius(24)
          .backgroundColor(this.cardBg())
          .border({ width: 1, color: this.borderColor() })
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

        // ③ 单手高频遥控条（声音 / 隐私 / 相框 / 帮助）
        Row({ space: 6 }) {
          this.QuickChip('声音', this.carAudioRoute ? '车机出声' : '手机蓝牙', this.carAudioRoute, () => {
            this.carAudioRoute = !this.carAudioRoute;
            this.httpServer.broadcastText(JSON.stringify({
              type: 'audio_route',
              route: this.carAudioRoute ? 'car' : 'phone'
            }));
          })
          this.QuickChip('隐私', this.skipNotifications ? '已过滤' : '未过滤', this.skipNotifications, () => {
            this.skipNotifications = !this.skipNotifications;
            this.vdBridge.setSkipNotifications(this.skipNotifications);
          })
          this.QuickChip('相框', '一键切', false, () => {
            this.httpServer.broadcastText(JSON.stringify({ type: 'photo_frame_cmd', action: 'enter' }));
            promptAction.showToast({ message: '已指令车机进入息屏相框' });
          })
          this.QuickChip('帮助', '排查指南', false, () => {
            this.showHelpDrawer = true;
          })
        }
        .width('100%')
        .padding(8)
        .borderRadius(22)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.borderColor() })
      }
      .padding({ left: 16, right: 16, top: 14, bottom: 20 })
    }
    .layoutWeight(1)
  }

  @Builder
  QuickChip(title: string, sub: string, active: boolean, onTap: () => void) {
    Column({ space: 4 }) {
      Text(title)
        .fontSize(13)
        .fontWeight(FontWeight.Medium)
        .fontColor(active ? '#8E63FA' : this.textPrimary())
      Text(sub)
        .fontSize(10.5)
        .fontColor(active ? '#8E63FA' : this.textSecondary())
    }
    .layoutWeight(1)
    .padding({ top: 11, bottom: 11 })
    .borderRadius(16)
    .backgroundColor(active ? '#247D4CF6' : Color.Transparent)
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
        Column({ space: 10 }) {
          Row() {
            Text('极越座舱 · 实时同步')
              .fontSize(10.5)
              .fontColor(this.isLight() ? '#111318' : '#F5F6FA')
            Blank()
            Text(this.themeKey === 'light' ? '冰透凝霜' : this.themeKey === 'amoled' ? '纯黑省电' : this.themeKey === 'frost' ? '雾影琉璃' : '曜夜光场')
              .fontSize(10)
              .fontColor('#8E63FA')
          }
          .width('100%')

          Row({ space: 10 }) {
            Column({ space: 6 }) {
              if (this.showClock) {
                Text('09:41')
                  .fontSize(24)
                  .fontWeight(FontWeight.Lighter)
                  .fontColor(this.isLight() ? '#111318' : '#FFFFFF')
              }
              Text('正在播放 · 黑胶')
                .fontSize(10.5)
                .fontColor(this.textSecondary())
                .padding(8)
                .borderRadius(10)
                .backgroundColor(this.subtleBg())
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)

            Column({ space: 8 }) {
              Text('60fps 全屏投屏')
                .fontSize(11)
                .fontWeight(FontWeight.Medium)
                .fontColor('#FFFFFF')
                .padding(10)
                .width('100%')
                .borderRadius(12)
                .backgroundColor('#7D4CF6')
              Text('本地影院 · 扩展插件')
                .fontSize(10.5)
                .fontColor(this.textSecondary())
                .padding(8)
                .width('100%')
                .borderRadius(10)
                .backgroundColor(this.subtleBg())
            }
            .layoutWeight(1.2)
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.borderColor() })

        // 四套主题一行切换
        Column({ space: 12 }) {
          Text('外观主题')
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.textPrimary())
            .width('100%')

          Row({ space: 8 }) {
            this.ThemePill('frost', '雾影琉璃')
            this.ThemePill('light', '冰透凝霜')
            this.ThemePill('dark', '曜夜光场')
            this.ThemePill('amoled', '纯黑省电')
          }
          .width('100%')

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
              .selectedColor('#7D4CF6')
              .onChange((v: boolean) => {
                this.showClock = v;
                this.applyTheme(this.themeKey);
              })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.borderColor() })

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
              .backgroundColor('#7D4CF6')
              .fontColor('#FFFFFF')
              .borderRadius(21)
              .onClick(() => this.httpServer.broadcastText(JSON.stringify({ type: 'photo_frame_cmd', action: 'enter' })))
            Button('下一张')
              .height(42)
              .fontSize(13)
              .backgroundColor(this.subtleBg())
              .fontColor(this.textPrimary())
              .borderRadius(21)
              .onClick(() => this.httpServer.broadcastText(JSON.stringify({ type: 'photo_frame_cmd', action: 'next' })))
            Button('退出')
              .height(42)
              .fontSize(13)
              .backgroundColor(this.subtleBg())
              .fontColor(this.textPrimary())
              .borderRadius(21)
              .onClick(() => this.httpServer.broadcastText(JSON.stringify({ type: 'photo_frame_cmd', action: 'exit' })))
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.borderColor() })
      }
      .padding({ left: 16, right: 16, top: 14, bottom: 20 })
    }
    .layoutWeight(1)
  }

  @Builder
  ThemePill(key: string, label: string) {
    Text(label)
      .fontSize(11.5)
      .fontWeight(FontWeight.Medium)
      .fontColor(this.themeKey === key ? '#FFFFFF' : this.textSecondary())
      .textAlign(TextAlign.Center)
      .layoutWeight(1)
      .padding({ top: 10, bottom: 10 })
      .borderRadius(14)
      .backgroundColor(this.themeKey === key ? '#7D4CF6' : this.subtleBg())
      .onClick(() => this.applyTheme(key))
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
              .selectedColor('#7D4CF6')
              .onChange((isOn: boolean) => {
                this.skipNotifications = isOn;
                this.vdBridge.setSkipNotifications(isOn);
              })
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(24)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.borderColor() })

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
            Text('查看 >').fontSize(12.5).fontColor('#8E63FA')
          }
          .width('100%')
          .padding(16)
          .onClick(() => { this.showHelpDrawer = true; })

          Divider().color(this.borderColor()).strokeWidth(0.7)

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
            Text('打开 >').fontSize(12.5).fontColor('#8E63FA')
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
        .border({ width: 1, color: this.borderColor() })

        Text('JY Cast v2.4.0 · HarmonyOS NEXT · 纯本地直连')
          .fontSize(12)
          .fontColor(this.textSecondary())
          .padding({ left: 6 })
      }
      .padding({ left: 16, right: 16, top: 14, bottom: 20 })
    }
    .layoutWeight(1)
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
          .fontColor('#8E63FA')
          .onClick(() => { this.showHelpDrawer = false; })
      }
      .width('100%')

      Column({ space: 8 }) {
        Text('1. 车机浏览器打不开网址？')
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.textPrimary())
        Text('请确认手机与车机连在同一热点/Wi-Fi，首次输入带 http://。域名打不开时直接点首页「复制直连 IP」。')
          .fontSize(12.5)
          .fontColor(this.textSecondary())
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding(14)
      .borderRadius(16)
      .backgroundColor(this.subtleBg())

      Column({ space: 8 }) {
        Text('2. 声音回音或无声？')
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.textPrimary())
        Text('已连车载蓝牙时点首页「声音」切回手机蓝牙；未连蓝牙时切为车机出声即可。')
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
        .backgroundColor('#7D4CF6')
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
          .fontColor('#8E63FA')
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
          .fontColor('#8E63FA')
          .onClick(() => this.copyAddress('http://jycast.local:8889'))
        Text('首次输入请带 http://，收藏后以后上车一点即连')
          .fontSize(13)
          .fontColor(this.textSecondary())
      } else {
        Text('一切就绪')
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.textPrimary())
        Text('在首页一键开启 60fps 全屏投屏或切进座舱自定义主题')
          .fontSize(14)
          .fontColor(this.textSecondary())
      }

      Blank()

      Button(this.onboardStep < 2 ? '继续' : '开始使用')
        .width('100%')
        .height(50)
        .fontSize(16)
        .fontWeight(FontWeight.Medium)
        .fontColor('#FFFFFF')
        .backgroundColor('#7D4CF6')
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
              .backgroundColor(this.activeTab === idx ? '#7D4CF6' : Color.Transparent)
              .onClick(() => { this.activeTab = idx; })
          })
        }
        .width('100%')
        .padding(6)
        .borderRadius(28)
        .backgroundColor(this.cardBg())
        .border({ width: 1, color: this.borderColor() })
        .margin({ left: 16, right: 16, bottom: 14, top: 6 })
      }
      .width('100%')
      .height('100%')
      .backgroundColor(this.bgColor())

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

      if (this.showOnboarding) {
        this.OnboardingOverlayBuilder()
      }
    }
    .width('100%')
    .height('100%')
  }
}
