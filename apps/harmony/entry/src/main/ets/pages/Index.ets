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

@Entry
@Component
struct Index {
  @State serverReady: boolean = false;
  @State casting: boolean = false;
  @State skipNotifications: boolean = true;
  @State lanIp: string = '';
  @State clientCount: number = 0;
  @State virtualDisplayInfo: string = '投屏时自动过滤系统通知弹窗';
  @State carLinkHint: string = '正在检测本机车联能力...';
  @State carLinkAvailable: boolean = false;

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
    promptAction.showToast({ message: ok ? '已开始 60fps 投屏' : '未获得系统录屏授权' });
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

  build() {
    Column({ space: 18 }) {
      // Header
      Row() {
        Column({ space: 4 }) {
          Text('JY Cast')
            .fontSize(28)
            .fontWeight(FontWeight.Bold)
            .fontColor('#F5F7FF')
          Text(this.serverReady ? (this.clientCount > 0 ? `已连接 ${this.clientCount} 台车机` : '等待车机打开地址') : '正在启动服务...')
            .fontSize(14)
            .fontColor(this.clientCount > 0 ? '#19D3A2' : '#9AA4C4')
        }
        .alignItems(HorizontalAlign.Start)

        Blank()

        Button('刷新网络')
          .height(36)
          .fontSize(13)
          .backgroundColor('#1E2235')
          .fontColor('#E4E9FF')
          .borderRadius(18)
          .onClick(() => this.refreshNetwork())
      }
      .width('100%')

      // Smart Connect Address Card
      Column({ space: 12 }) {
        Text('车机浏览器打开')
          .fontSize(13)
          .fontColor('#9AA4C4')

        Row() {
          Text('http://jycast.local:8889')
            .fontSize(18)
            .fontWeight(FontWeight.Medium)
            .fontColor('#FFFFFF')
          Blank()
          Button('复制')
            .height(32)
            .fontSize(13)
            .backgroundColor('#7D4CF6')
            .fontColor('#FFFFFF')
            .borderRadius(16)
            .onClick(() => this.copyAddress('http://jycast.local:8889'))
        }
        .width('100%')

        if (this.lanIp.length > 0) {
          Row() {
            Text(`直连地址：http://${this.lanIp}:8889`)
              .fontSize(13)
              .fontColor('#B8C2E0')
            Blank()
            Text('复制')
              .fontSize(13)
              .fontColor('#8E63FA')
              .onClick(() => this.copyAddress(`http://${this.lanIp}:8889`))
          }
          .width('100%')
        }
      }
      .width('100%')
      .padding(20)
      .borderRadius(24)
      .backgroundColor('#141724')
      .border({ width: 1, color: '#262C42' })

      // Primary 60fps Cast Action
      Button(this.casting ? '停止投屏' : '开始 60fps 投屏')
        .width('100%')
        .height(54)
        .fontSize(16)
        .fontWeight(FontWeight.Medium)
        .fontColor('#FFFFFF')
        .borderRadius(27)
        .backgroundColor(this.casting ? '#D94B64' : '#7D4CF6')
        .onClick(() => this.toggleCast())

      // Privacy & Virtual Display Card
      Column({ space: 10 }) {
        Row() {
          Text('通知隐私过滤')
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor('#F5F7FF')
          Blank()
          Toggle({ type: ToggleType.Switch, isOn: this.skipNotifications })
            .selectedColor('#7D4CF6')
            .onChange((isOn: boolean) => {
              this.skipNotifications = isOn;
              this.vdBridge.setSkipNotifications(isOn);
            })
        }
        .width('100%')

        Text(this.virtualDisplayInfo)
          .fontSize(13)
          .fontColor('#9AA4C4')
      }
      .width('100%')
      .padding(18)
      .borderRadius(22)
      .backgroundColor('#141724')
      .border({ width: 1, color: '#23283B' })

      // HiCar / CarLink Card
      Column({ space: 10 }) {
        Row() {
          Text('鸿蒙手车互联')
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor('#F5F7FF')
          Blank()
          if (this.carLinkAvailable) {
            Button('唤起车联')
              .height(32)
              .fontSize(13)
              .backgroundColor('#23283B')
              .fontColor('#E4E9FF')
              .borderRadius(16)
              .onClick(() => {
                const ctx = getContext(this) as common.UIAbilityContext;
                void this.carLink.wakeSystemCarLink(ctx);
              })
          }
        }
        .width('100%')

        Text(this.carLinkHint)
          .fontSize(13)
          .fontColor('#9AA4C4')
      }
      .width('100%')
      .padding(18)
      .borderRadius(22)
      .backgroundColor('#141724')
      .border({ width: 1, color: '#23283B' })

      Blank()
    }
    .width('100%')
    .height('100%')
    .padding({ left: 20, right: 20, top: 24, bottom: 24 })
    .backgroundColor('#090B13')
  }
}
