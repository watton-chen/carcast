import { jyIcon } from './icons';
import { buildRecoveryCandidates, normalizeOrigin, probeOrigin } from './smartConnect';
import { setModalOpenState } from './toast';

export interface ReconnectCapsuleOptions {
  onReconnectNow: () => void;
  onSelectOrigin: (origin: string) => void;
}

/**
 * 车机端非阻塞「自动重连轻胶囊」与一键切址抽屉：
 * - 断连 2.5s 后才克制浮现于顶部中央，不遮挡座舱/投屏主体，支持明暗双主题；
 * - 持续展示已自动探测的地址数量；一旦后台竞速寻回手机，自动无缝跳转并淡出；
 * - 轻点「切换地址」可直接在车机大屏点选任意记忆 IP 或手工输入新 IP，无需切去浏览器地址栏。
 */
export class ReconnectCapsule {
  private readonly opts: ReconnectCapsuleOptions;
  private rootEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private sheetEl: HTMLElement | null = null;
  private listEl: HTMLElement | null = null;
  private inputEl: HTMLInputElement | null = null;
  private sheetHintEl: HTMLElement | null = null;
  private visible = false;
  private sheetOpen = false;
  private lastCandidateCount = 0;

  constructor(opts: ReconnectCapsuleOptions) {
    this.opts = opts;
  }

  show(candidateCount: number): void {
    this.lastCandidateCount = candidateCount;
    this.ensureMounted();
    if (!this.visible && this.rootEl) {
      this.visible = true;
      this.rootEl.classList.add('open');
    }
    this.updateStatus(`正在重连手机…（已巡检 ${Math.max(1, candidateCount)} 个地址）`);
    if (this.sheetOpen) {
      this.renderCandidates();
    }
  }

  updateStatus(text: string): void {
    if (this.statusEl) {
      this.statusEl.textContent = text;
    }
  }

  hide(): void {
    this.visible = false;
    this.closeSheet();
    if (this.rootEl) {
      this.rootEl.classList.remove('open');
    }
  }

  openSheet(): void {
    this.ensureMounted();
    if (!this.sheetEl || this.sheetOpen) return;
    this.sheetOpen = true;
    setModalOpenState(true);
    this.renderCandidates();
    this.sheetEl.classList.add('open');
  }

  closeSheet(): void {
    if (this.sheetOpen) {
      setModalOpenState(false);
    }
    this.sheetOpen = false;
    if (this.sheetEl) {
      this.sheetEl.classList.remove('open');
    }
  }

  isSheetOpen(): boolean {
    return this.sheetOpen;
  }

  private ensureMounted(): void {
    if (this.rootEl) return;

    const capsule = document.createElement('div');
    capsule.id = 'jyReconnectCapsule';
    capsule.className = 'jy-reconn-capsule';
    capsule.setAttribute('role', 'status');
    capsule.setAttribute('aria-live', 'polite');
    capsule.innerHTML = `
      <span class="jy-reconn-dot" aria-hidden="true"></span>
      <span class="jy-reconn-text" id="jyReconnStatus">正在重连手机…</span>
      <button class="jy-reconn-btn" id="jyReconnNowBtn" type="button">立即重连</button>
      <button class="jy-reconn-btn primary" id="jyReconnSwitchBtn" type="button">切换地址</button>
    `;
    document.body.appendChild(capsule);

    const sheet = document.createElement('div');
    sheet.id = 'jyReconnectSheet';
    sheet.className = 'jy-reconn-sheet-backdrop';
    sheet.innerHTML = `
      <div class="jy-reconn-sheet" role="dialog" aria-label="切换手机连接地址">
        <div class="jy-reconn-sheet-head">
          <div>
            <div class="jy-reconn-sheet-title jy-inline-label">${jyIcon('globe', 18)}<span>切换手机连接地址</span></div>
            <div class="jy-reconn-sheet-sub" id="jyReconnSheetHint">已自动记住手机多网卡与热点地址，轻点即可直连</div>
          </div>
          <button class="jy-reconn-close" id="jyReconnCloseBtn" type="button" aria-label="关闭">✕</button>
        </div>
        <div class="jy-reconn-candidates" id="jyReconnList"></div>
        <div class="jy-reconn-manual">
          <input class="jy-reconn-input" id="jyReconnInput" type="text" placeholder="或输入手机显示的新 IP，如 10.79.1.25:8889" />
          <button class="jy-reconn-go" id="jyReconnGoBtn" type="button">直连</button>
        </div>
      </div>
    `;
    document.body.appendChild(sheet);

    this.rootEl = capsule;
    this.statusEl = capsule.querySelector('#jyReconnStatus');
    this.sheetEl = sheet;
    this.listEl = sheet.querySelector('#jyReconnList');
    this.inputEl = sheet.querySelector('#jyReconnInput');
    this.sheetHintEl = sheet.querySelector('#jyReconnSheetHint');

    capsule.querySelector('#jyReconnNowBtn')?.addEventListener('click', () => {
      this.updateStatus('正在快速重连手机…');
      this.opts.onReconnectNow();
    });
    capsule.querySelector('#jyReconnSwitchBtn')?.addEventListener('click', () => {
      this.openSheet();
    });
    sheet.querySelector('#jyReconnCloseBtn')?.addEventListener('click', () => this.closeSheet());
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) this.closeSheet();
    });

    const submitManual = () => {
      const raw = (this.inputEl?.value || '').trim();
      if (!raw) return;
      const port = window.location.port || '8889';
      const normalized = /^https?:\/\//i.test(raw)
        ? normalizeOrigin(raw)
        : normalizeOrigin(`http://${raw.includes(':') ? raw : `${raw}:${port}`}`);
      if (!normalized) {
        if (this.sheetHintEl) this.sheetHintEl.textContent = '地址格式无效，请输入如 10.79.1.25:8889';
        return;
      }
      this.closeSheet();
      this.opts.onSelectOrigin(normalized);
    };

    sheet.querySelector('#jyReconnGoBtn')?.addEventListener('click', submitManual);
    this.inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitManual();
    });
  }

  private renderCandidates(): void {
    if (!this.listEl) return;
    const port = window.location.port || '8889';
    const list = buildRecoveryCandidates(window.location.origin, port, true).slice(0, 6);
    this.listEl.innerHTML = '';
    for (const origin of list) {
      const hostLabel = origin.replace(/^https?:\/\//, '');
      const tag = hostLabel.startsWith('jycast.local')
        ? '固定域名'
        : hostLabel.startsWith('172.20.10.1') || hostLabel.startsWith('192.168.43.1') || hostLabel.startsWith('192.168.49.1')
          ? '热点网关'
          : origin === window.location.origin
            ? '当前地址'
            : '历史局域网';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'jy-reconn-item';
      btn.innerHTML = `
        <span class="jy-reconn-item-host">${hostLabel}</span>
        <span class="jy-reconn-item-tag">${tag}</span>
      `;
      btn.addEventListener('click', async () => {
        btn.classList.add('probing');
        if (this.sheetHintEl) this.sheetHintEl.textContent = `正在检测 ${hostLabel}…`;
        const hit = await probeOrigin(origin, 1200);
        btn.classList.remove('probing');
        if (hit) {
          this.closeSheet();
          this.opts.onSelectOrigin(hit);
        } else {
          if (this.sheetHintEl) this.sheetHintEl.textContent = `${hostLabel} 暂未响应，可直接尝试其他地址或确认手机已开启服务`;
        }
      });
      this.listEl.appendChild(btn);
    }
    if (this.lastCandidateCount === 0) {
      this.lastCandidateCount = list.length;
    }
  }
}
