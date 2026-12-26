export type EncodedFrameCallback = (data: ArrayBuffer, ptsUs: number, flags: number) => void;

export const startCapture: (
  width: number,
  height: number,
  fps: number,
  skipNotifications: boolean,
  onEncodedFrame: EncodedFrameCallback
) => boolean;

export const stopCapture: () => void;
export const requestKeyFrame: () => boolean;
export const isRunning: () => boolean;
