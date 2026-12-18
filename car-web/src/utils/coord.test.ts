import { describe, expect, it } from 'vitest';
import { mapClientToNormalizedVideo } from './coord';

describe('mapClientToNormalizedVideo', () => {
  it('accurately removes left/right pillarbox when portrait phone is shown on wide car screen', () => {
    // 车机带鱼屏窗口 2000x1000，手机竖屏视频 1000x2000 (比例 0.5)
    // contain 渲染尺寸应为 500x1000，水平居中，offsetX = 750..1250
    const rect = { left: 0, top: 0, width: 2000, height: 1000 };

    const leftBlackBar = mapClientToNormalizedVideo(500, 500, rect, 1000, 2000, 'contain');
    expect(leftBlackBar.inside).toBe(false);

    const center = mapClientToNormalizedVideo(1000, 500, rect, 1000, 2000, 'contain');
    expect(center.inside).toBe(true);
    expect(center.x).toBeCloseTo(0.5, 4);
    expect(center.y).toBeCloseTo(0.5, 4);

    const topLeftOfVideo = mapClientToNormalizedVideo(750, 0, rect, 1000, 2000, 'contain');
    expect(topLeftOfVideo.inside).toBe(true);
    expect(topLeftOfVideo.x).toBeCloseTo(0, 4);
    expect(topLeftOfVideo.y).toBeCloseTo(0, 4);
  });

  it('accurately removes top/bottom letterbox for ultrawide video in taller container', () => {
    // 容器 1000x1000，视频 2000x1000 -> 渲染 1000x500，offsetY = 250..750
    const rect = { left: 100, top: 50, width: 1000, height: 1000 };
    const mid = mapClientToNormalizedVideo(600, 550, rect, 2000, 1000, 'contain');
    expect(mid.inside).toBe(true);
    expect(mid.x).toBeCloseTo(0.5, 4);
    expect(mid.y).toBeCloseTo(0.5, 4);

    const above = mapClientToNormalizedVideo(600, 200, rect, 2000, 1000, 'contain');
    expect(above.inside).toBe(false);
  });

  it('handles zero-size safely', () => {
    const res = mapClientToNormalizedVideo(10, 10, { left: 0, top: 0, width: 0, height: 0 }, 1920, 1080);
    expect(res.inside).toBe(false);
  });
});
