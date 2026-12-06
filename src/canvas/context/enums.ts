/** `lineCap`, in the order the host numbers them. */
export const CanvasLineCap = ["butt", "round", "square"] as const;

/** `lineJoin`. */
export const CanvasLineJoin = ["miter", "round", "bevel"] as const;

/** `textAlign`. */
export const CanvasTextAlign = ["start", "end", "left", "right", "center"] as const;

/** `textBaseline`. */
export const CanvasTextBaseline = ["alphabetic", "top", "hanging", "middle", "ideographic", "bottom"] as const;

/** The values of `globalCompositeOperation` Java2D can do. */
export const CompositeOperation = [
  "source-over",
  "source-in",
  "source-out",
  "source-atop",
  "destination-over",
  "destination-in",
  "destination-out",
  "destination-atop",
  "copy",
  "xor"
] as const;

/** `fill` and `clip`'s rule. */
export const CanvasFillRule = ["nonzero", "evenodd"] as const;

/** A value of `lineCap`. */
export type CanvasLineCap = (typeof CanvasLineCap)[number];
/** A value of `lineJoin`. */
export type CanvasLineJoin = (typeof CanvasLineJoin)[number];
/** A value of `textAlign`. */
export type CanvasTextAlign = (typeof CanvasTextAlign)[number];
/** A value of `textBaseline`. */
export type CanvasTextBaseline = (typeof CanvasTextBaseline)[number];
/** A value of `globalCompositeOperation`. */
export type CompositeOperation = (typeof CompositeOperation)[number];
/** A fill rule. */
export type CanvasFillRule = (typeof CanvasFillRule)[number];

/** `createPattern`'s repetition. */
export const CanvasPatternRepetition = ["repeat", "repeat-x", "repeat-y", "no-repeat"] as const;

/** `imageSmoothingQuality`. */
export const ImageSmoothingQuality = ["low", "medium", "high"] as const;

/** A repetition of a pattern. */
export type CanvasPatternRepetition = (typeof CanvasPatternRepetition)[number];
/** A value of `imageSmoothingQuality`. */
export type ImageSmoothingQuality = (typeof ImageSmoothingQuality)[number];
