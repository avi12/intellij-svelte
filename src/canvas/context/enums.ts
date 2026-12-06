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

/** `direction`. */
export const CanvasDirection = ["inherit", "ltr", "rtl"] as const;

/** `fontKerning`. */
export const CanvasFontKerning = ["auto", "normal", "none"] as const;

/** `fontStretch`, from the narrowest. */
export const CanvasFontStretch = [
  "ultra-condensed",
  "extra-condensed",
  "condensed",
  "semi-condensed",
  "normal",
  "semi-expanded",
  "expanded",
  "extra-expanded",
  "ultra-expanded"
] as const;

/** `fontVariantCaps`, in the order the host numbers them. */
export const CanvasFontVariantCaps = [
  "normal",
  "small-caps",
  "all-small-caps",
  "petite-caps",
  "all-petite-caps",
  "unicase",
  "titling-caps"
] as const;

/** `textRendering`. */
export const CanvasTextRendering = ["auto", "optimizeSpeed", "optimizeLegibility", "geometricPrecision"] as const;

/** A value of `direction`. */
export type CanvasDirection = (typeof CanvasDirection)[number];
/** A value of `fontKerning`. */
export type CanvasFontKerning = (typeof CanvasFontKerning)[number];
/** A value of `fontStretch`. */
export type CanvasFontStretch = (typeof CanvasFontStretch)[number];
/** A value of `fontVariantCaps`. */
export type CanvasFontVariantCaps = (typeof CanvasFontVariantCaps)[number];
/** A value of `textRendering`. */
export type CanvasTextRendering = (typeof CanvasTextRendering)[number];
