import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PHOTO_FRAME_PREFS,
  getIntervalLabel,
  getLayoutLabel,
  loadPhotoFramePrefs,
  nextPhotoIndex,
  savePhotoFramePrefs
} from './photoFrame';

describe('photoFrame utils', () => {
  it('wraps photo indices cleanly in both forward and backward directions', () => {
    expect(nextPhotoIndex(0, 5, 1)).toBe(1);
    expect(nextPhotoIndex(4, 5, 1)).toBe(0);
    expect(nextPhotoIndex(0, 5, -1)).toBe(4);
    expect(nextPhotoIndex(2, 5, -1)).toBe(1);
    expect(nextPhotoIndex(0, 0, 1)).toBe(0);
  });

  it('persists and normalizes photo frame preferences', () => {
    const custom = {
      ...DEFAULT_PHOTO_FRAME_PREFS,
      layout: 'aod' as const,
      fit: 'cover' as const,
      intervalSec: 60 as const,
      brightness: 'dim' as const,
      idleAutoEnterMin: 3 as const
    };
    savePhotoFramePrefs(custom);
    expect(loadPhotoFramePrefs()).toEqual(custom);
    expect(getLayoutLabel('gallery')).toBe('画廊双屏');
    expect(getLayoutLabel('aod')).toBe('极暗 OLED');
    expect(getIntervalLabel(60)).toBe('1分钟');
  });
});
