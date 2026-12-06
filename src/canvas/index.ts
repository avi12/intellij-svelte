// What the canvas gives plugins beside the `Canvas` component.
export { cancelAnimationFrame, requestAnimationFrame } from "./link/animation-frame.ts";
export { CanvasRenderingContext2D } from "./context/context-2d.ts";
export * from "./context/enums.ts";
export { CanvasGradient } from "./paint/gradient.ts";
export { createImageBitmap, ImageBitmap, ImageData } from "./image/image.ts";
export type { Matrix } from "./geometry/paths.ts";
