// requestAnimationFrame for a process without a screen: a timer at the usual refresh rate.

import { holdUntilStop } from "#src/ide/session.js";

const FRAME_MS = 16;
const frames = new Map<number, () => void>();
let lastFrame = 0;

/**
 * The web's `cancelAnimationFrame`.
 *
 * @example
 *   cancelAnimationFrame(frame);
 */
export function cancelAnimationFrame(frame: number) {
  frames.get(frame)?.();
  frames.delete(frame);
}

/**
 * The web's `requestAnimationFrame`, about 60 times a second. A frame asked for by a part of the plugin that is
 * replaced or stopped never runs, so its loop ends there.
 *
 * @example
 *   function frame(time: number) {
 *     draw(time);
 *     requestAnimationFrame(frame);
 *   }
 *   requestAnimationFrame(frame);
 */
export function requestAnimationFrame(callback: (time: number) => void) {
  const frame = ++lastFrame;
  const timer = setTimeout(() => {
    cancelAnimationFrame(frame);
    callback(performance.now());
  }, FRAME_MS);
  const letGo = holdUntilStop(() => cancelAnimationFrame(frame));
  frames.set(frame, () => {
    clearTimeout(timer);
    letGo();
  });
  return frame;
}
