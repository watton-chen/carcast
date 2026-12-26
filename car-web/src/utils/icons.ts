/**
 * JY Cast 统一细线矢量图标库（与手机端 JiyueLineIcon 1:1 视觉一致）
 * - 统一 24×24 画布、stroke-width="1.92"、round 线帽/拐角
 * - 配合轻透色块圆角底托（tint squircle），彻底告别系统 Emoji 割裂感
 */

export type JiyueIconName =
  | 'portal'
  | 'media'
  | 'cast'
  | 'fullscreen'
  | 'exitFullscreen'
  | 'sun'
  | 'moon'
  | 'amoled'
  | 'wallpaper'
  | 'compass'
  | 'home'
  | 'building'
  | 'tune'
  | 'music'
  | 'musicDouble'
  | 'musicWave'
  | 'soda'
  | 'film'
  | 'disc'
  | 'headphones'
  | 'radio'
  | 'code'
  | 'globe'
  | 'car'
  | 'phone'
  | 'volDown'
  | 'volUp'
  | 'volMute'
  | 'prev'
  | 'next'
  | 'play'
  | 'pause'
  | 'playPause'
  | 'solidPrev'
  | 'solidNext'
  | 'solidPlay'
  | 'solidPause'
  | 'rewind'
  | 'forward'
  | 'repeatAll'
  | 'repeatOne'
  | 'stop'
  | 'folder'
  | 'touch'
  | 'keyboard'
  | 'shield'
  | 'refresh'
  | 'clock'
  | 'camera'
  | 'lock'
  | 'sparkle'
  | 'star'
  | 'starFilled'
  | 'chevronLeft'
  | 'chevronUp'
  | 'arrowUpRight'
  | 'plus'
  | 'puzzle'
  | 'trash';

const ICON_PATHS: Record<JiyueIconName, string> = {
  // 1:1 matches JiyueGlyph.PORTAL
  portal:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  // 1:1 matches JiyueGlyph.MEDIA
  media:
    '<rect x="3" y="4.5" width="18" height="15" rx="3"/><polygon points="10 9 15.5 12 10 15 10 9"/>',
  // 1:1 matches JiyueGlyph.MIRROR_CAST
  cast:
    '<path d="M3 9V6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5H13"/><path d="M3 13a7 7 0 0 1 7 7"/><path d="M3 17a3 3 0 0 1 3 3"/><circle cx="3.2" cy="19.8" r="0.6" fill="currentColor"/>',
  fullscreen:
    '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  exitFullscreen:
    '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>',
  // 1:1 matches JiyueGlyph.SUN
  sun:
    '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',
  // 1:1 matches JiyueGlyph.MOON
  moon:
    '<path d="M15.2 4.2a7.6 7.6 0 1 0 4.6 11.4 6.2 6.2 0 0 1-4.6-11.4z"/>',
  // Pure-black LTPO OLED eclipse emblem
  amoled:
    '<circle cx="12" cy="12" r="8.2"/><path d="M12 3.8a8.2 8.2 0 0 0 0 16.4V3.8z" fill="currentColor" stroke="none" opacity="0.88"/>',
  wallpaper:
    '<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.8" cy="9.5" r="1.5"/><path d="M4.2 17.6l4.6-4.4a1.4 1.4 0 0 1 2 0l2.1 2.1 2.3-2.3a1.4 1.4 0 0 1 2 0l2.6 2.6"/>',
  compass:
    '<circle cx="12" cy="12" r="8.8"/><polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2"/>',
  home:
    '<path d="M3.5 10.8L12 4l8.5 6.8"/><path d="M5.5 9.6V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.6"/><path d="M9.8 20.5v-5.2a2.2 2.2 0 0 1 4.4 0v5.2"/>',
  building:
    '<rect x="4.5" y="3.5" width="11" height="17" rx="1.8"/><path d="M15.5 9.5H18a1.5 1.5 0 0 1 1.5 1.5v9.5h-4"/><path d="M8 7.5h1.2M11.2 7.5h1.2M8 11h1.2M11.2 11h1.2M8 14.5h1.2M11.2 14.5h1.2"/>',
  // 1:1 matches JiyueGlyph.TUNE
  tune:
    '<path d="M3.8 7.8h16.4"/><circle cx="8.8" cy="7.8" r="2.1" fill="currentColor"/><path d="M3.8 16.2h16.4"/><circle cx="15.2" cy="16.2" r="2.1" fill="currentColor"/>',
  music:
    '<path d="M9 17.5V6.5l10-2v11"/><circle cx="6.8" cy="17.5" r="2.3"/><circle cx="16.8" cy="15.5" r="2.3"/>',
  musicDouble:
    '<path d="M8.5 17.8V6.2l10.5-2.2v11.6"/><path d="M8.5 9.8l10.5-2.2"/><circle cx="6.2" cy="17.8" r="2.3"/><circle cx="16.7" cy="15.6" r="2.3"/>',
  musicWave:
    '<path d="M4 12v0M7.5 8.5v7M11 5.5v13M14.5 7.5v9M18 10v4M21 12v0"/>',
  soda:
    '<path d="M7 8.5h10l-1.2 10.2a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8L7 8.5z"/><path d="M6 8.5h12"/><path d="M13 8.5l1.6-4.5h2.6"/><circle cx="10.8" cy="13.2" r="0.8" fill="currentColor"/><circle cx="13.5" cy="15.6" r="0.8" fill="currentColor"/>',
  film:
    '<rect x="3" y="4.5" width="18" height="15" rx="2.6"/><path d="M7.5 4.5v15M16.5 4.5v15M3 9.5h4.5M16.5 9.5H21M3 14.5h4.5M16.5 14.5H21"/>',
  disc:
    '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="2.8"/><path d="M12 6.8a5.2 5.2 0 0 1 5.2 5.2"/>',
  headphones:
    '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3.5" y="13" width="3.6" height="6.2" rx="1.6"/><rect x="16.9" y="13" width="3.6" height="6.2" rx="1.6"/>',
  radio:
    '<circle cx="12" cy="12" r="2.2"/><path d="M8.4 8.4a5.1 5.1 0 0 0 0 7.2M15.6 8.4a5.1 5.1 0 0 1 0 7.2"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  code:
    '<polyline points="8.5 8 4 12 8.5 16"/><polyline points="15.5 8 20 12 15.5 16"/><line x1="13.5" y1="6.5" x2="10.5" y2="17.5"/>',
  globe:
    '<circle cx="12" cy="12" r="8.8"/><path d="M3.5 12h17"/><path d="M12 3.2c2.5 2.4 3.8 5.4 3.8 8.8s-1.3 6.4-3.8 8.8c-2.5-2.4-3.8-5.4-3.8-8.8s1.3-6.4 3.8-8.8z"/>',
  car:
    '<path d="M5 13.5l1.6-4.6A2.2 2.2 0 0 1 8.7 7.5h6.6a2.2 2.2 0 0 1 2.1 1.4L19 13.5"/><rect x="3.5" y="13.2" width="17" height="4.8" rx="2"/><circle cx="7.2" cy="15.6" r="0.9" fill="currentColor"/><circle cx="16.8" cy="15.6" r="0.9" fill="currentColor"/><path d="M6 18v1.8M18 18v1.8"/>',
  phone:
    '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><line x1="10.5" y1="17.5" x2="13.5" y2="17.5"/>',
  // 1:1 matches JiyueGlyph.SPEAKER
  volDown:
    '<polygon points="4 9.5 8.2 9.5 13 5.2 13 18.8 8.2 14.5 4 14.5 4 9.5"/><path d="M16.2 9.4a3.6 3.6 0 0 1 0 5.2"/>',
  volUp:
    '<polygon points="3.5 9.5 7.7 9.5 12.5 5.2 12.5 18.8 7.7 14.5 3.5 14.5 3.5 9.5"/><path d="M15.6 9.4a3.6 3.6 0 0 1 0 5.2"/><path d="M18.2 6.8a7 7 0 0 1 0 10.4"/>',
  volMute:
    '<polygon points="3.5 9.5 7.7 9.5 12.5 5.2 12.5 18.8 7.7 14.5 3.5 14.5 3.5 9.5"/><line x1="16" y1="9.5" x2="20.5" y2="14.5"/><line x1="20.5" y1="9.5" x2="16" y2="14.5"/>',
  prev:
    '<line x1="6" y1="6.5" x2="6" y2="17.5"/><polygon points="18 6.8 10 12 18 17.2 18 6.8"/>',
  next:
    '<line x1="18" y1="6.5" x2="18" y2="17.5"/><polygon points="6 6.8 14 12 6 17.2 6 6.8"/>',
  play:
    '<polygon points="7.5 5.5 18.5 12 7.5 18.5 7.5 5.5"/>',
  pause:
    '<rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2"/>',
  playPause:
    '<polygon points="4.5 6.8 12.2 12 4.5 17.2 4.5 6.8"/><line x1="15.5" y1="6.8" x2="15.5" y2="17.2"/><line x1="19.5" y1="6.8" x2="19.5" y2="17.2"/>',
  solidPrev:
    '<rect x="5" y="5.5" width="2.6" height="13" rx="1.2" fill="currentColor" stroke="none"/><path d="M18.6 6.4a1.1 1.1 0 0 0-1.66-.95l-8.4 5.6a1.1 1.1 0 0 0 0 1.9l8.4 5.6a1.1 1.1 0 0 0 1.66-.95V6.4z" fill="currentColor" stroke="none"/>',
  solidNext:
    '<rect x="16.4" y="5.5" width="2.6" height="13" rx="1.2" fill="currentColor" stroke="none"/><path d="M5.4 6.4a1.1 1.1 0 0 1 1.66-.95l8.4 5.6a1.1 1.1 0 0 1 0 1.9l-8.4 5.6a1.1 1.1 0 0 1-1.66-.95V6.4z" fill="currentColor" stroke="none"/>',
  solidPlay:
    '<path d="M8 5.6a1.2 1.2 0 0 1 1.82-1.03l10.2 6.4a1.2 1.2 0 0 1 0 2.06l-10.2 6.4A1.2 1.2 0 0 1 8 18.4V5.6z" fill="currentColor" stroke="none"/>',
  solidPause:
    '<rect x="6.5" y="5.2" width="4" height="13.6" rx="1.6" fill="currentColor" stroke="none"/><rect x="13.5" y="5.2" width="4" height="13.6" rx="1.6" fill="currentColor" stroke="none"/>',
  rewind:
    '<polygon points="11.5 7.2 4.5 12 11.5 16.8 11.5 7.2"/><polygon points="19.5 7.2 12.5 12 19.5 16.8 19.5 7.2"/>',
  forward:
    '<polygon points="4.5 7.2 11.5 12 4.5 16.8 4.5 7.2"/><polygon points="12.5 7.2 19.5 12 12.5 16.8 12.5 7.2"/>',
  repeatAll:
    '<polyline points="16.5 4.2 19.5 7.2 16.5 10.2"/><path d="M4.5 12V9.8A2.6 2.6 0 0 1 7.1 7.2h12.4"/><polyline points="7.5 19.8 4.5 16.8 7.5 13.8"/><path d="M19.5 12v2.2a2.6 2.6 0 0 1-2.6 2.6H4.5"/>',
  repeatOne:
    '<polyline points="16.5 4.2 19.5 7.2 16.5 10.2"/><path d="M4.5 12V9.8A2.6 2.6 0 0 1 7.1 7.2h12.4"/><polyline points="7.5 19.8 4.5 16.8 7.5 13.8"/><path d="M19.5 12v2.2a2.6 2.6 0 0 1-2.6 2.6H4.5"/><path d="M12 10.2v3.8"/>',
  stop:
    '<rect x="6" y="6" width="12" height="12" rx="2.4"/>',
  // 1:1 matches JiyueGlyph.FOLDER
  folder:
    '<path d="M3.5 7.2V18a1.8 1.8 0 0 0 1.8 1.8h13.4a1.8 1.8 0 0 0 1.8-1.8V9.2a1.8 1.8 0 0 0-1.8-1.8h-6.8l-1.9-2H5.3a1.8 1.8 0 0 0-1.8 1.8z"/>',
  // 1:1 matches JiyueGlyph.TOUCH
  touch:
    '<circle cx="12" cy="10" r="5.5"/><circle cx="12" cy="10" r="1.8" fill="currentColor"/><line x1="12" y1="15.5" x2="12" y2="20.5"/>',
  keyboard:
    '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M7 9.5h1M11.5 9.5h1M16 9.5h1M7 13h1M11.5 13h1M16 13h1M8.5 16h7"/>',
  // 1:1 matches JiyueGlyph.SHIELD
  shield:
    '<path d="M12 3.2L19.5 6v6c0 4.4-3.2 7.4-7.5 8.8-4.3-1.4-7.5-4.4-7.5-8.8V6L12 3.2z"/><polyline points="8.8 12.2 11.1 14.5 15.5 10"/>',
  // 1:1 matches JiyueGlyph.REFRESH
  refresh:
    '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><polyline points="17.5 3.8 19.6 7.5 15.5 7.5"/>',
  clock:
    '<circle cx="12" cy="12" r="8.8"/><polyline points="12 7.2 12 12 15.5 14"/>',
  camera:
    '<path d="M4 8.5A2.2 2.2 0 0 1 6.2 6.3h2l1.3-1.8h5l1.3 1.8h2A2.2 2.2 0 0 1 20 8.5v8.8a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 17.3V8.5z"/><circle cx="12" cy="12.8" r="3.2"/>',
  lock:
    '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>',
  sparkle:
    '<path d="M12 3.2l1.8 5.2 5.2 1.8-5.2 1.8L12 17.2l-1.8-5.2-5.2-1.8 5.2-1.8L12 3.2z"/>',
  star:
    '<polygon points="12 3.8 14.5 8.9 20.1 9.7 16 13.7 17 19.3 12 16.6 7 19.3 8 13.7 3.9 9.7 9.5 8.9 12 3.8"/>',
  starFilled:
    '<polygon points="12 3.8 14.5 8.9 20.1 9.7 16 13.7 17 19.3 12 16.6 7 19.3 8 13.7 3.9 9.7 9.5 8.9 12 3.8" fill="currentColor"/>',
  chevronLeft:
    '<polyline points="15 18 9 12 15 6"/>',
  chevronUp:
    '<polyline points="18 15 12 9 6 15"/>',
  arrowUpRight:
    '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
  plus:
    '<path d="M12 5v14M5 12h14"/>',
  puzzle:
    '<path d="M14.5 4.5a2 2 0 1 1 0 4H17a2 2 0 0 1 2 2v2.5a2 2 0 1 0 0 4V19a2 2 0 0 1-2 2h-2.5a2 2 0 1 1-4 0H7a2 2 0 0 1-2-2v-2.5a2 2 0 1 1 0-4V10.5a2 2 0 0 1 2-2h2.5a2 2 0 1 0 5 0z"/>',
  trash:
    '<polyline points="3.5 6 5.5 6 20.5 6"/><path d="M18.5 6l-1 13.2a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8L5.5 6"/><path d="M9 6V4.2a1.2 1.2 0 0 1 1.2-1.2h3.6a1.2 1.2 0 0 1 1.2 1.2V6"/>'
};

export type IconGradientTone = 'violet' | 'mint' | 'cyan' | 'amber' | 'rose';

const ICON_TONE: Partial<Record<JiyueIconName, IconGradientTone>> = {
  portal: 'violet',
  car: 'violet',
  cast: 'violet',
  fullscreen: 'violet',
  exitFullscreen: 'violet',
  home: 'violet',
  sparkle: 'violet',
  shield: 'violet',
  lock: 'violet',
  puzzle: 'violet',
  plus: 'violet',
  media: 'mint',
  film: 'mint',
  building: 'mint',
  compass: 'mint',
  refresh: 'mint',
  volUp: 'mint',
  volDown: 'mint',
  touch: 'mint',
  disc: 'cyan',
  music: 'cyan',
  musicDouble: 'cyan',
  musicWave: 'cyan',
  soda: 'cyan',
  headphones: 'cyan',
  radio: 'cyan',
  globe: 'cyan',
  phone: 'cyan',
  tune: 'cyan',
  folder: 'cyan',
  code: 'cyan',
  keyboard: 'cyan',
  sun: 'amber',
  moon: 'amber',
  amoled: 'amber',
  wallpaper: 'amber',
  clock: 'amber',
  camera: 'amber',
  star: 'amber',
  starFilled: 'amber',
  stop: 'rose',
  trash: 'rose',
  volMute: 'rose'
};

export function jyIcon(name: JiyueIconName, size = 18, extraClass = ''): string {
  const tone = ICON_TONE[name] || 'violet';
  const cls = extraClass ? `jy-svg jy-tone-${tone} ${extraClass}` : `jy-svg jy-tone-${tone}`;
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.92" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

/**
 * Inject shared SVG <linearGradient> definitions once into document.body so every
 * icon across Dock, Cards, Cast, CarLink, Media & PhotoFrame renders crisp Jiyue luminous gradients.
 */
export function ensureIconGradientDefs(): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.getElementById('jyIconGradientDefs')) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.id = 'jyIconGradientDefs';
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
  svg.innerHTML = `
    <defs>
      <linearGradient id="jy-grad-violet" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#c4b5fd"/>
        <stop offset="52%" stop-color="#8e63fa"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
      <linearGradient id="jy-grad-mint" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#34d399"/>
        <stop offset="55%" stop-color="#19d3a2"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
      <linearGradient id="jy-grad-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#67e8f9"/>
        <stop offset="52%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#818cf8"/>
      </linearGradient>
      <linearGradient id="jy-grad-amber" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fcd34d"/>
        <stop offset="55%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#fb7185"/>
      </linearGradient>
      <linearGradient id="jy-grad-rose" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fda4af"/>
        <stop offset="52%" stop-color="#fb7185"/>
        <stop offset="100%" stop-color="#c084fc"/>
      </linearGradient>
      <linearGradient id="jy-grad-violet-light" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#7c3aed"/>
        <stop offset="58%" stop-color="#6d28d9"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="jy-grad-mint-light" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#059669"/>
        <stop offset="58%" stop-color="#0ea885"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="jy-grad-cyan-light" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0284c7"/>
        <stop offset="58%" stop-color="#2563eb"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
      <linearGradient id="jy-grad-amber-light" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#d97706"/>
        <stop offset="58%" stop-color="#ea580c"/>
        <stop offset="100%" stop-color="#e11d48"/>
      </linearGradient>
      <linearGradient id="jy-grad-rose-light" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#e11d48"/>
        <stop offset="58%" stop-color="#db2777"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
  `;
  document.body.prepend(svg);
}

/**
 * Convert #RRGGBB hex to rgba(r, g, b, alpha) for universal Android 12L WebView compatibility.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return `rgba(107, 33, 217, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(107, 33, 217, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Lighten a hex accent color slightly for dark-mode line icon legibility (matching mobile JiyueTheme).
 */
export function softenAccentForDark(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return '#a78bfa';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#a78bfa';
  const mix = (c: number) => Math.round(c + (255 - c) * 0.28);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/**
 * Build inline style string for mobile-unified soft tinted squircle icon container.
 */
export function buildIconSquircleStyle(hexColor: string): string {
  return `--icon-bg-dark:${hexToRgba(hexColor, 0.2)};--icon-bd-dark:${hexToRgba(hexColor, 0.34)};--icon-fg-dark:${softenAccentForDark(hexColor)};--icon-bg-light:${hexToRgba(hexColor, 0.13)};--icon-bd-light:${hexToRgba(hexColor, 0.24)};--icon-fg-light:${hexColor};`;
}
