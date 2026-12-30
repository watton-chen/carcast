import type { LaunchableApp, VirtualDesktopState } from '../types';
import { appendPinQuery, authFetch } from '../utils/auth';
import { jyIcon } from '../utils/icons';

export interface SplitScenarioPreset {
  id: 'commute' | 'copilot' | 'cinema';
  title: string;
  subtitle: string;
  leftApp?: LaunchableApp;
  rightApp?: LaunchableApp;
  ratio: '60_40' | '50_50' | '70_30' | 'single';
  blackoutAfter?: boolean;
}

export function resolveScenarioPresets(apps: LaunchableApp[]): SplitScenarioPreset[] {
  const byPkg = new Map(apps.map((a) => [a.packageName, a]));
  const pick = (pkgs: string[], fallbackCat?: LaunchableApp['category']): LaunchableApp | undefined => {
    for (const p of pkgs) {
      const hit = byPkg.get(p);
      if (hit) return hit;
    }
    if (fallbackCat) {
      return apps.find((a) => a.category === fallbackCat && a.carEdition) ?? apps.find((a) => a.category === fallbackCat);
    }
    return undefined;
  };

  const navApp = pick(
    ['com.autonavi.amapauto', 'com.autonavi.minimap', 'com.baidu.naviauto', 'com.baidu.BaiduMap.auto', 'com.baidu.BaiduMap'],
    'nav'
  );
  const musicApp = pick(
    ['com.luna.music.car', 'com.luna.music', 'com.tencent.qqmusiccar', 'com.tencent.qqmusic', 'com.netease.cloudmusic.car', 'com.netease.cloudmusic'],
    'music'
  );
  const copilotApp = pick(
    ['tv.danmaku.bilibilihd', 'tv.danmaku.bili', 'com.xingin.xhs', 'com.ss.android.ugc.aweme.car', 'com.ss.android.ugc.aweme', 'com.qiyi.video.pad', 'com.tencent.qqlivepad'],
    'video'
  );

  const presets: SplitScenarioPreset[] = [];
  if (navApp && musicApp && navApp.packageName !== musicApp.packageName) {
    presets.push({
      id: 'commute',
      title: '通勤双窗',
      subtitle: `${navApp.label} + ${musicApp.label}`,
      leftApp: navApp,
      rightApp: musicApp,
      ratio: '60_40'
    });
  }
  if (navApp && copilotApp && navApp.packageName !== copilotApp.packageName) {
    presets.push({
      id: 'copilot',
      title: '主驾 + 副驾',
      subtitle: `${navApp.label} + ${copilotApp.label}`,
      leftApp: navApp,
      rightApp: copilotApp,
      ratio: '60_40'
    });
  }
  if (copilotApp) {
    presets.push({
      id: 'cinema',
      title: '观影 + 黑屏省电',
      subtitle: `${copilotApp.label} 全屏并防烧屏`,
      leftApp: copilotApp,
      ratio: 'single',
      blackoutAfter: true
    });
  }
  return presets;
}

export interface VirtualDeckCallbacks {
  onShowToast: (msg: string) => void;
  onCloseDrawer: () => void;
  onStateUpdated: (state: VirtualDesktopState) => void;
}

export class VirtualDesktopDeck {
  private readonly hostEl: HTMLElement;
  private readonly cb: VirtualDeckCallbacks;
  private state: VirtualDesktopState | null = null;
  private apps: LaunchableApp[] = [];

  constructor(hostEl: HTMLElement, cb: VirtualDeckCallbacks) {
    this.hostEl = hostEl;
    this.cb = cb;
  }

  getState(): VirtualDesktopState | null {
    return this.state;
  }

  setApps(apps: LaunchableApp[]): void {
    this.apps = apps;
    this.render();
  }

  async refresh(): Promise<VirtualDesktopState | null> {
    try {
      const res = await authFetch('/api/virtual/state');
      if (!res.ok) return null;
      const data = (await res.json()) as VirtualDesktopState;
      this.state = data;
      this.cb.onStateUpdated(data);
      this.render();
      return data;
    } catch {
      return null;
    }
  }

  async startSplit(leftPkg: string, rightPkg: string, ratio: '60_40' | '50_50' | '70_30' = '60_40'): Promise<void> {
    this.cb.onCloseDrawer();
    this.cb.onShowToast('正在排版双窗分屏...');
    try {
      const res = await authFetch('/api/virtual/split', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leftPkg, rightPkg, ratio })
      });
      const data = (await res.json()) as { ok?: boolean };
      this.cb.onShowToast(data.ok ? '已开启超宽双窗分屏' : '分屏启动受限，已自动回退单窗');
      void this.refresh();
    } catch {
      this.cb.onShowToast('双窗分屏请求失败');
    }
  }

  async handoff(
    direction: 'to_car' | 'to_phone',
    opts: { taskId?: number; packageName?: string; slot?: 'full' | 'left' | 'right'; label?: string }
  ): Promise<void> {
    if (direction === 'to_car') {
      this.cb.onCloseDrawer();
    }
    try {
      const res = await authFetch('/api/virtual/handoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction,
          taskId: opts.taskId ?? -1,
          packageName: opts.packageName ?? '',
          slot: opts.slot ?? 'full',
          ratio: this.state?.layout && this.state.layout !== 'single' ? this.state.layout : '60_40'
        })
      });
      const data = (await res.json()) as { ok?: boolean };
      if (direction === 'to_phone') {
        this.cb.onShowToast(data.ok ? `已将「${opts.label || '应用'}」无损拉回手机` : '拉回手机失败');
      } else {
        const slotTip = opts.slot === 'left' ? '左窗' : opts.slot === 'right' ? '右窗' : '全屏';
        this.cb.onShowToast(data.ok ? `已无损流转「${opts.label || '应用'}」至副屏${slotTip}` : '流转失败');
      }
      void this.refresh();
    } catch {
      this.cb.onShowToast('应用流转请求失败');
    }
  }

  async applyLayoutAction(
    action: 'ratio' | 'swap' | 'fullscreen_left' | 'fullscreen_right' | 'exit_split',
    ratio?: '60_40' | '50_50' | '70_30'
  ): Promise<void> {
    try {
      const res = await authFetch('/api/virtual/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ratio })
      });
      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        const tip =
          action === 'swap'
            ? '已互换左右窗口'
            : action === 'ratio'
              ? `分屏比例已切为 ${ratio?.replace('_', ':')}`
              : '已恢复单窗全屏';
        this.cb.onShowToast(tip);
        void this.refresh();
      }
    } catch {
      this.cb.onShowToast('调整分屏布局失败');
    }
  }

  async closeTask(taskId: number, packageName: string, label: string): Promise<void> {
    try {
      const res = await authFetch('/api/virtual/task-close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, packageName })
      });
      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        this.cb.onShowToast(`已关闭 ${label}`);
        void this.refresh();
      }
    } catch {
      this.cb.onShowToast('关闭任务失败');
    }
  }

  private resolveLabel(pkg: string): string {
    if (!pkg) return '';
    return this.apps.find((a) => a.packageName === pkg)?.label
      ?? this.state?.virtualTasks.find((t) => t.packageName === pkg)?.label
      ?? pkg.split('.').pop()
      ?? pkg;
  }

  private buildIconBadge(pkg: string, label: string, color: string, sizeClass: 'vd-mini-ico-wrap' | 'vd-chip-ico-wrap'): HTMLElement {
    const wrap = document.createElement('span');
    wrap.className = sizeClass;
    wrap.style.background = color || '#6B21D9';
    const fallback = Array.from(label || pkg)[0] || 'A';
    const img = document.createElement('img');
    img.className = sizeClass === 'vd-mini-ico-wrap' ? 'vd-mini-ico' : 'vd-chip-ico';
    img.alt = '';
    img.src = appendPinQuery(`/api/apps/icon?pkg=${encodeURIComponent(pkg)}`);
    img.addEventListener('error', () => {
      img.remove();
      wrap.textContent = fallback;
    });
    wrap.appendChild(img);
    return wrap;
  }

  private render(): void {
    const st = this.state;
    const presets = resolveScenarioPresets(this.apps);
    const hasPhoneTop = Boolean(st?.phoneForegroundTask);
    const hasVirtualTasks = Boolean(st && st.virtualTasks.length > 0);
    const isSplit = Boolean(st && st.layout !== 'single' && st.leftPkg && st.rightPkg);

    if (!hasPhoneTop && !hasVirtualTasks && !isSplit && presets.length === 0) {
      this.hostEl.style.display = 'none';
      this.hostEl.innerHTML = '';
      return;
    }

    this.hostEl.style.display = 'flex';
    this.hostEl.innerHTML = '';

    // 1. 顶部动态上下文融合条（将「手机正在用」与「分屏控制」收敛为轻量单层条，减少套盒感）
    if (st?.phoneForegroundTask || (isSplit && st)) {
      const ctxBar = document.createElement('div');
      ctxBar.className = 'vd-context-bar';

      if (st?.phoneForegroundTask) {
        const pt = st.phoneForegroundTask;
        const row = document.createElement('div');
        row.className = 'vd-handoff-row';
        row.innerHTML = `
          <div class="vd-handoff-meta">
            <div class="vd-handoff-copy">
              <span class="vd-handoff-tag">手机正在用</span>
              <strong class="vd-handoff-name"></strong>
            </div>
          </div>
          <div class="vd-handoff-actions">
            <button class="vd-pill primary" data-act="full">全屏上车</button>
            <button class="vd-pill" data-act="right">右窗分屏</button>
          </div>
        `;
        const metaEl = row.querySelector('.vd-handoff-meta');
        metaEl?.prepend(this.buildIconBadge(pt.packageName, pt.label, pt.color, 'vd-mini-ico-wrap'));
        const nameEl = row.querySelector('.vd-handoff-name');
        if (nameEl) nameEl.textContent = pt.label;
        row.querySelector('[data-act="full"]')?.addEventListener('click', () => {
          void this.handoff('to_car', { taskId: pt.taskId, packageName: pt.packageName, slot: 'full', label: pt.label });
        });
        row.querySelector('[data-act="right"]')?.addEventListener('click', () => {
          void this.handoff('to_car', { taskId: pt.taskId, packageName: pt.packageName, slot: 'right', label: pt.label });
        });
        ctxBar.appendChild(row);
      }

      if (isSplit && st) {
        const leftName = this.resolveLabel(st.leftPkg);
        const rightName = this.resolveLabel(st.rightPkg);
        const splitBar = document.createElement('div');
        splitBar.className = 'vd-split-bar';
        splitBar.innerHTML = `
          <div class="vd-split-info">
            <span class="vd-live-dot"></span>
            <span class="vd-split-pair"></span>
          </div>
          <div class="vd-split-controls">
            <button class="vd-ratio-chip${st.layout === '60_40' ? ' active' : ''}" data-ratio="60_40">6:4</button>
            <button class="vd-ratio-chip${st.layout === '50_50' ? ' active' : ''}" data-ratio="50_50">5:5</button>
            <button class="vd-ratio-chip${st.layout === '70_30' ? ' active' : ''}" data-ratio="70_30">7:3</button>
            <button class="vd-pill" data-layout="swap">互换</button>
            <button class="vd-pill" data-layout="exit_split">单窗</button>
          </div>
        `;
        const pairEl = splitBar.querySelector('.vd-split-pair');
        if (pairEl) pairEl.textContent = `${leftName} ｜ ${rightName}`;
        splitBar.querySelectorAll<HTMLButtonElement>('[data-ratio]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const r = btn.dataset.ratio as '60_40' | '50_50' | '70_30';
            void this.applyLayoutAction('ratio', r);
          });
        });
        splitBar.querySelector('[data-layout="swap"]')?.addEventListener('click', () => {
          void this.applyLayoutAction('swap');
        });
        splitBar.querySelector('[data-layout="exit_split"]')?.addEventListener('click', () => {
          void this.applyLayoutAction('exit_split');
        });
        ctxBar.appendChild(splitBar);
      }

      this.hostEl.appendChild(ctxBar);
    }

    // 2. 副屏运行中任务条（紧凑轻量无重框）
    if (st && st.virtualTasks.length > 0) {
      const strip = document.createElement('div');
      strip.className = 'vd-running-strip';
      const lbl = document.createElement('span');
      lbl.className = 'vd-strip-label';
      lbl.textContent = '运行中';
      strip.appendChild(lbl);

      for (const task of st.virtualTasks.slice(0, 5)) {
        const chip = document.createElement('div');
        chip.className = 'vd-task-chip';
        const titleBtn = document.createElement('button');
        titleBtn.className = 'vd-task-focus';
        const span = document.createElement('span');
        span.textContent = task.label;
        titleBtn.append(this.buildIconBadge(task.packageName, task.label, task.color, 'vd-chip-ico-wrap'), span);
        titleBtn.addEventListener('click', () => {
          void this.handoff('to_car', { taskId: task.taskId, packageName: task.packageName, slot: 'full', label: task.label });
        });

        const backBtn = document.createElement('button');
        backBtn.className = 'vd-task-back';
        backBtn.title = '无损拉回手机主屏';
        backBtn.textContent = '回手机';
        backBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          void this.handoff('to_phone', { taskId: task.taskId, packageName: task.packageName, label: task.label });
        });

        const closeBtn = document.createElement('button');
        closeBtn.className = 'vd-task-close';
        closeBtn.title = '关闭任务';
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          void this.closeTask(task.taskId, task.packageName, task.label);
        });

        chip.append(titleBtn, backBtn, closeBtn);
        strip.appendChild(chip);
      }
      this.hostEl.appendChild(strip);
    }

    // 3. 一键场景快捷带（精简横排单行胶囊，释放垂直空间让应用网格首屏立即可见）
    if (presets.length > 0) {
      const pRow = document.createElement('div');
      pRow.className = 'vd-presets-row';
      for (const p of presets) {
        const card = document.createElement('button');
        card.className = 'vd-preset-pill';
        card.type = 'button';
        card.title = p.subtitle;
        const iconName = p.id === 'commute' ? 'compass' : p.id === 'copilot' ? 'car' : 'film';
        card.innerHTML = `
          <span class="vd-preset-ico">${jyIcon(iconName, 15)}</span>
          <span class="vd-preset-txt">
            <strong></strong>
          </span>
        `;
        const strong = card.querySelector('strong');
        if (strong) strong.textContent = p.title;
        card.addEventListener('click', async () => {
          if (p.ratio !== 'single' && p.leftApp && p.rightApp) {
            await this.startSplit(p.leftApp.packageName, p.rightApp.packageName, p.ratio);
          } else if (p.leftApp) {
            await this.handoff('to_car', { packageName: p.leftApp.packageName, slot: 'full', label: p.leftApp.label });
            if (p.blackoutAfter) {
              void authFetch('/api/shizuku/screen', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ on: false })
              }).catch(() => {});
            }
          }
        });
        pRow.appendChild(card);
      }
      this.hostEl.appendChild(pRow);
    }
  }
}
