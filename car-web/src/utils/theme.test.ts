import { describe, expect, it } from 'vitest';
import { cycleWebTheme, getWebThemeLabel, normalizeWebTheme } from './theme';

describe('theme normalization and 4-way cycling', () => {
  it('normalizes known and unknown theme values safely including frost', () => {
    expect(normalizeWebTheme('frost')).toBe('frost');
    expect(normalizeWebTheme('dark')).toBe('dark');
    expect(normalizeWebTheme('light')).toBe('light');
    expect(normalizeWebTheme('amoled')).toBe('amoled');
    expect(normalizeWebTheme('unknown')).toBe('dark');
    expect(normalizeWebTheme(null)).toBe('dark');
    expect(getWebThemeLabel('frost')).toBe('雾影琉璃');
    expect(getWebThemeLabel('light')).toBe('冰透凝霜');
  });

  it('cycles cleanly across frost -> light -> dark -> amoled -> frost', () => {
    expect(cycleWebTheme('frost')).toBe('light');
    expect(cycleWebTheme('light')).toBe('dark');
    expect(cycleWebTheme('dark')).toBe('amoled');
    expect(cycleWebTheme('amoled')).toBe('frost');
  });
});
