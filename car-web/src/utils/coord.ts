export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NormalizedCoord {
  x: number;
  y: number;
  inside: boolean;
}

/**
 * 将浏览器客户端坐标 (clientX, clientY) 映射到 <video> 实际内容画面内的 [0, 1] 归一化坐标。
 * 精准扣除 object-fit: contain 产生的左右/上下黑边，或 object-fit: cover 产生的裁剪偏移。
 */
export function mapClientToNormalizedVideo(
  clientX: number,
  clientY: number,
  rect: RectLike,
  videoWidth: number,
  videoHeight: number,
  objectFit: 'contain' | 'cover' = 'contain'
): NormalizedCoord {
  if (rect.width <= 0 || rect.height <= 0 || videoWidth <= 0 || videoHeight <= 0) {
    return { x: 0, y: 0, inside: false };
  }

  const containerRatio = rect.width / rect.height;
  const videoRatio = videoWidth / videoHeight;

  let renderW: number;
  let renderH: number;

  if (objectFit === 'contain') {
    if (videoRatio > containerRatio) {
      // 视频更宽：上下有黑边
      renderW = rect.width;
      renderH = rect.width / videoRatio;
    } else {
      // 视频更窄（如手机竖屏投到带鱼屏）：左右有黑边
      renderH = rect.height;
      renderW = rect.height * videoRatio;
    }
  } else {
    if (videoRatio > containerRatio) {
      renderH = rect.height;
      renderW = rect.height * videoRatio;
    } else {
      renderW = rect.width;
      renderH = rect.width / videoRatio;
    }
  }

  const offsetX = rect.left + (rect.width - renderW) / 2;
  const offsetY = rect.top + (rect.height - renderH) / 2;

  const rawX = (clientX - offsetX) / renderW;
  const rawY = (clientY - offsetY) / renderH;
  const inside = rawX >= 0 && rawX <= 1 && rawY >= 0 && rawY <= 1;

  return {
    x: Math.min(1, Math.max(0, rawX)),
    y: Math.min(1, Math.max(0, rawY)),
    inside
  };
}
