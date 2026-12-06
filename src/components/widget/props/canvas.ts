/// <reference types="@webgpu/types" preserve="true" />
// `Canvas.getContext("webgpu")` names `GPUCanvasContext`, which TypeScript's libraries lack in a plugin that never imports `web-apis/gpu`
import type { CanvasRenderingContext2D } from "#src/canvas/context/context-2d.js";
import type { CanvasPointerEvent, CanvasWheelEvent } from "#src/protocol/areas/ui/canvas.js";

import type { WidgetProps } from "./base.ts";

/** What `draw` is given: the context, and the time of the frame in milliseconds. */
export interface CanvasFrame {
  /** What to draw on, cleared for this frame. */
  readonly context: CanvasRenderingContext2D;
  /** The time of the frame in milliseconds, as `requestAnimationFrame` gives it. */
  readonly time: number;
}

/** The props of `Canvas`: a picture the plugin draws. */
export interface CanvasProps extends WidgetProps {
  /** What a screen reader calls the picture. */
  label: string;
  /** In CSS pixels, as the web's `canvas.width`; the IDE draws as sharp as the screen is. 300 when left out. */
  width?: number;
  /** 150 when left out. */
  height?: number;
  /**
   * Paints the whole picture. It runs again when the state it reads changes, on a new size and after an edit under
   * `dev`, each time on a cleared context.
   */
  draw?: (frame: CanvasFrame) => void;
  /** Whether `draw` runs every animation frame. */
  isAnimating?: boolean;
  /** A button went down on the canvas. */
  onpointerdown?(event: CanvasPointerEvent): void;
  /** A button came up. */
  onpointerup?(event: CanvasPointerEvent): void;
  /** The pointer moved, with or without a button held. */
  onpointermove?(event: CanvasPointerEvent): void;
  /** The pointer came over the canvas. */
  onpointerenter?(event: CanvasPointerEvent): void;
  /** The pointer left it. */
  onpointerleave?(event: CanvasPointerEvent): void;
  /** The wheel turned over it; a notch is 100 CSS pixels. */
  onwheel?(event: CanvasWheelEvent): void;
  /** The picture was lost (the window moved to a screen of another density): paint it again. */
  oncontextrestored?(): void;
}
