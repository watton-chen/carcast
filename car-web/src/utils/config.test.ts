import { describe, expect, it } from 'vitest';
import { DEFAULT_PORTAL_CONFIG, getVisibleWidgets, normalizeConfig } from './config';

describe('portal config normalization', () => {
  it('returns default config on null/undefined', () => {
    const cfg = normalizeConfig(null);
    expect(cfg.portalMode).toBe('dashboard');
    expect(cfg.widgets.length).toBe(DEFAULT_PORTAL_CONFIG.widgets.length);
  });

  it('filters disabled widgets and sorts by order', () => {
    const cfg = normalizeConfig({
      portalMode: 'dashboard',
      widgets: [
        { id: 'b', type: 'link', title: 'B', enabled: true, order: 5 },
        { id: 'c', type: 'link', title: 'C', enabled: false, order: 1 },
        { id: 'a', type: 'cast', title: 'A', enabled: true, order: 2 }
      ]
    });
    const visible = getVisibleWidgets(cfg);
    expect(visible.map((w) => w.id)).toEqual(['a', 'b']);
  });
});
