import { describe, expect, it } from 'vitest';
import { cycleWebTheme, normalizeWebTheme } from './theme';

describe('theme normalization and 3-way cycling', () => {
  it('normalizes known and unknown theme values safely', () => {
    expect(normalizeWebTheme('dark')).toBe('dark');
    expect(normalizeWebTheme('light')).toBe('light');
    expect(normalizeWebTheme('amoled')).toBe('amoled');
    expect(normalizeWebTheme('unknown')).toBe('dark');
    expect(normalizeWebTheme(null)).toBe('dark');
  });

  it('cycles cleanly across dark -> amoled -> light -> dark', () => {
    expect(cycleWebTheme('dark')).toBe('amoled');
    expect(cycleWebTheme('amoled')).toBe('light');
    expect(cycleWebTheme('light')).toBe('dark');
  });
});
