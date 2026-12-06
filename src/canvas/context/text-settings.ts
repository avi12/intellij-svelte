// The text settings of a 2D context.

import { PathDrawing } from "#src/canvas/geometry/paths.js";
import { parseFont } from "#src/canvas/paint/font.js";

import {
  CanvasDirection,
  CanvasFontKerning,
  CanvasFontStretch,
  CanvasFontVariantCaps,
  CanvasTextAlign,
  CanvasTextBaseline,
  CanvasTextRendering
} from "./enums.ts";
import { CanvasOp } from "./opcodes.ts";

const SPACING = /^(?<value>[+-]?(?:\d*\.)?\d+)(?<unit>px|pt|em)$/u;
const PIXELS_PER_POINT = 4 / 3;
/** The width of each `fontStretch`, in its order, as a share of the normal one. */
const STRETCHES = [0.5, 0.625, 0.75, 0.875, 1, 1.125, 1.25, 1.5, 2] as const;

/** A CSS length for `letterSpacing` and `wordSpacing` in pixels; `null` for text that is none. */
function spacingOf({ text, size }: { text: string; size: number }) {
  const { value, unit } = SPACING.exec(text.trim())?.groups ?? {};
  if (value === undefined) {
    return null;
  }

  const scales: Readonly<Record<string, number>> = {
    px: 1,
    pt: PIXELS_PER_POINT,
    em: size
  };
  return Number(value) * (scales[unit ?? "px"] ?? 1);
}

/** The font and how text is placed. */
export class TextDrawing extends PathDrawing {
  get font() {
    return this.current.font;
  }

  set font(value) {
    const font = parseFont(value);
    if (font) {
      this.current.font = value;
      this.batch.push(CanvasOp.FONT, Number(font.isBold), Number(font.isItalic), font.size, font.families);
      // A spacing in `em` follows the font
      this.sendTextStyle();
    }
  }

  /** The font as the host takes it; the one assigned was read, so it reads again. */
  protected get parsedFont() {
    return parseFont(this.current.font);
  }

  get textAlign() {
    return this.current.textAlign;
  }

  set textAlign(value) {
    this.current.textAlign = value;
    this.batch.push(CanvasOp.TEXT_ALIGN, CanvasTextAlign.indexOf(value));
  }

  get textBaseline() {
    return this.current.textBaseline;
  }

  set textBaseline(value) {
    this.current.textBaseline = value;
    this.batch.push(CanvasOp.TEXT_BASELINE, CanvasTextBaseline.indexOf(value));
  }

  get direction() {
    return this.current.direction;
  }

  set direction(value) {
    if (CanvasDirection.includes(value)) {
      this.current.direction = value;
      this.sendTextStyle();
    }
  }

  get letterSpacing() {
    return this.current.letterSpacing;
  }

  set letterSpacing(value) {
    this.setSpacing({
      name: "letterSpacing",
      value
    });
  }

  get wordSpacing() {
    return this.current.wordSpacing;
  }

  set wordSpacing(value) {
    this.setSpacing({
      name: "wordSpacing",
      value
    });
  }

  get fontKerning() {
    return this.current.fontKerning;
  }

  set fontKerning(value) {
    if (CanvasFontKerning.includes(value)) {
      this.current.fontKerning = value;
      this.sendTextStyle();
    }
  }

  get fontStretch() {
    return this.current.fontStretch;
  }

  set fontStretch(value) {
    if (CanvasFontStretch.includes(value)) {
      this.current.fontStretch = value;
      this.sendTextStyle();
    }
  }

  get fontVariantCaps() {
    return this.current.fontVariantCaps;
  }

  set fontVariantCaps(value) {
    if (CanvasFontVariantCaps.includes(value)) {
      this.current.fontVariantCaps = value;
      this.sendTextStyle();
    }
  }

  get textRendering() {
    return this.current.textRendering;
  }

  set textRendering(value) {
    if (CanvasTextRendering.includes(value)) {
      this.current.textRendering = value;
      this.sendTextStyle();
    }
  }

  /** The text settings as the host takes them. */
  protected get textStyle() {
    const { direction, letterSpacing, wordSpacing, fontKerning, fontStretch, fontVariantCaps, textRendering } =
      this.current;
    const size = this.parsedFont?.size ?? 0;
    return {
      isRightToLeft: direction === "rtl",
      letterSpacing:
        spacingOf({
          text: letterSpacing,
          size
        }) ?? 0,
      wordSpacing:
        spacingOf({
          text: wordSpacing,
          size
        }) ?? 0,
      isKerned: fontKerning !== "none" && textRendering !== "optimizeSpeed",
      stretch: STRETCHES[CanvasFontStretch.indexOf(fontStretch)] ?? 1,
      caps: CanvasFontVariantCaps.indexOf(fontVariantCaps)
    };
  }

  private setSpacing({ name, value }: { name: "letterSpacing" | "wordSpacing"; value: string }) {
    const pixels = spacingOf({
      text: value,
      size: 1
    });
    if (pixels !== null) {
      this.current[name] = value;
      this.sendTextStyle();
    }
  }

  private sendTextStyle() {
    const { isRightToLeft, letterSpacing, wordSpacing, isKerned, stretch, caps } = this.textStyle;
    this.batch.push(
      CanvasOp.TEXT_STYLE,
      Number(isRightToLeft),
      letterSpacing,
      wordSpacing,
      Number(isKerned),
      stretch,
      caps
    );
  }
}
