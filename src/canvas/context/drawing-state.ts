// The settings of a 2D context. The host holds the same ones; these answer the getters and send each change.

import { CanvasPath } from "#src/canvas/geometry/canvas-path.js";
import { IDENTITY, type Matrix } from "#src/canvas/geometry/matrix.js";
import { parseColor } from "#src/canvas/paint/color.js";
import { parseFont } from "#src/canvas/paint/font.js";
import type { CanvasGradient } from "#src/canvas/paint/gradient.js";
import { CanvasPattern } from "#src/canvas/paint/pattern.js";

import type { CommandBatch } from "./batch.ts";
import {
  CanvasLineCap,
  CanvasLineJoin,
  CanvasTextAlign,
  CanvasTextBaseline,
  CompositeOperation,
  ImageSmoothingQuality
} from "./enums.ts";
import { CanvasOp } from "./opcodes.ts";

/** The two things a context paints with, with the command each kind of value takes. */
const PAINTS = {
  fillStyle: {
    color: CanvasOp.FILL_COLOR,
    gradient: CanvasOp.FILL_GRADIENT,
    pattern: CanvasOp.FILL_PATTERN
  },
  strokeStyle: {
    color: CanvasOp.STROKE_COLOR,
    gradient: CanvasOp.STROKE_GRADIENT,
    pattern: CanvasOp.STROKE_PATTERN
  }
} as const;

/** What the settings hold. */
interface Settings {
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  filter: string;
  matrix: Matrix;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  miterLimit: number;
  lineDash: readonly number[];
  lineDashOffset: number;
  globalAlpha: number;
  globalCompositeOperation: CompositeOperation;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: ImageSmoothingQuality;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
}

const DEFAULTS: Readonly<Settings> = {
  shadowColor: "#00000000",
  shadowBlur: 0,
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  filter: "none",
  matrix: IDENTITY,
  fillStyle: "#000000",
  strokeStyle: "#000000",
  lineWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  miterLimit: 10,
  lineDash: [],
  lineDashOffset: 0,
  globalAlpha: 1,
  globalCompositeOperation: "source-over",
  imageSmoothingEnabled: true,
  imageSmoothingQuality: "low",
  font: "10px sans-serif",
  textAlign: "start",
  textBaseline: "alphabetic"
};

/** The settings of a context, saved and restored together. */
export abstract class DrawingState extends CanvasPath {
  protected current: Settings = { ...DEFAULTS };
  private readonly saved: Settings[] = [];
  /** The gradient or pattern each paint last sent, as its encoding. */
  private readonly sentGradients = new Map<keyof typeof PAINTS, string>();

  protected readonly batch: CommandBatch;

  constructor(batch: CommandBatch) {
    super();
    this.batch = batch;
  }

  protected get matrix() {
    return this.current.matrix;
  }

  protected set matrix(value) {
    this.current.matrix = value;
  }

  /** The settings a stroke is shaped by. */
  protected get strokeSettings() {
    return this.current;
  }

  save() {
    this.saved.push({ ...this.current });
    this.batch.push(CanvasOp.SAVE);
  }

  restore() {
    const previous = this.saved.pop();
    if (previous) {
      this.current = previous;
      this.sentGradients.clear();
      this.batch.push(CanvasOp.RESTORE);
    }
  }

  /** Clears the picture and puts every setting back. */
  reset() {
    this.current = { ...DEFAULTS };
    this.saved.length = 0;
    this.sentGradients.clear();
    this.batch.push(CanvasOp.RESET);
  }

  get fillStyle() {
    return this.current.fillStyle;
  }

  set fillStyle(value) {
    this.setPaint("fillStyle", value);
  }

  get strokeStyle() {
    return this.current.strokeStyle;
  }

  set strokeStyle(value) {
    this.setPaint("strokeStyle", value);
  }

  /** Sends a gradient or pattern that changed since it was sent: it may be filled in after it was assigned. */
  protected syncPaint(slot: keyof typeof PAINTS) {
    const value = this.current[slot];
    if (typeof value !== "string") {
      const encoded = value.encode();
      const key = encoded.join(",");
      if (this.sentGradients.get(slot) !== key) {
        this.sentGradients.set(slot, key);
        const command = value instanceof CanvasPattern ? PAINTS[slot].pattern : PAINTS[slot].gradient;
        this.batch.push(command, ...encoded);
      }
    }
  }

  private setPaint(slot: keyof typeof PAINTS, value: Settings["fillStyle"]) {
    if (typeof value !== "string") {
      this.current[slot] = value;
      this.sentGradients.delete(slot);
      return;
    }

    const color = parseColor(value);
    if (color !== null) {
      this.current[slot] = value;
      this.batch.push(PAINTS[slot].color, color);
    }
  }

  get lineWidth() {
    return this.current.lineWidth;
  }

  set lineWidth(value) {
    const isValid = value > 0 && Number.isFinite(value);
    if (isValid) {
      this.current.lineWidth = value;
      this.batch.push(CanvasOp.LINE_WIDTH, value);
    }
  }

  get miterLimit() {
    return this.current.miterLimit;
  }

  set miterLimit(value) {
    const isValid = value > 0 && Number.isFinite(value);
    if (isValid) {
      this.current.miterLimit = value;
      this.batch.push(CanvasOp.MITER_LIMIT, value);
    }
  }

  get globalAlpha() {
    return this.current.globalAlpha;
  }

  set globalAlpha(value) {
    const isValid = value >= 0 && value <= 1;
    if (isValid) {
      this.current.globalAlpha = value;
      this.batch.push(CanvasOp.GLOBAL_ALPHA, value);
    }
  }

  get lineCap() {
    return this.current.lineCap;
  }

  set lineCap(value) {
    this.current.lineCap = value;
    this.batch.push(CanvasOp.LINE_CAP, CanvasLineCap.indexOf(value));
  }

  get lineJoin() {
    return this.current.lineJoin;
  }

  set lineJoin(value) {
    this.current.lineJoin = value;
    this.batch.push(CanvasOp.LINE_JOIN, CanvasLineJoin.indexOf(value));
  }

  get globalCompositeOperation() {
    return this.current.globalCompositeOperation;
  }

  set globalCompositeOperation(value) {
    this.current.globalCompositeOperation = value;
    this.batch.push(CanvasOp.COMPOSITE, CompositeOperation.indexOf(value));
  }

  get imageSmoothingEnabled() {
    return this.current.imageSmoothingEnabled;
  }

  set imageSmoothingEnabled(value) {
    this.current.imageSmoothingEnabled = value;
    this.batch.push(CanvasOp.IMAGE_SMOOTHING, Number(value));
  }

  get imageSmoothingQuality() {
    return this.current.imageSmoothingQuality;
  }

  set imageSmoothingQuality(value) {
    this.current.imageSmoothingQuality = value;
    this.batch.push(CanvasOp.SMOOTHING_QUALITY, ImageSmoothingQuality.indexOf(value));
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

  /** The font as the host takes it; the one assigned was read, so it reads again. */
  protected get parsedFont() {
    return parseFont(this.current.font);
  }

  get font() {
    return this.current.font;
  }

  set font(value) {
    const font = parseFont(value);
    if (font) {
      this.current.font = value;
      this.batch.push(CanvasOp.FONT, Number(font.isBold), Number(font.isItalic), font.size, font.families);
    }
  }

  get lineDashOffset() {
    return this.current.lineDashOffset;
  }

  set lineDashOffset(value) {
    this.current.lineDashOffset = value;
    this.sendDash();
  }

  setLineDash(segments: readonly number[]) {
    const isValid = segments.every(length => length >= 0 && Number.isFinite(length));
    if (isValid) {
      this.current.lineDash = segments.length % 2 === 0 ? [...segments] : [...segments, ...segments];
      this.sendDash();
    }
  }

  getLineDash() {
    return [...this.current.lineDash];
  }

  private sendDash() {
    const { lineDash, lineDashOffset } = this.current;
    this.batch.push(CanvasOp.LINE_DASH, lineDashOffset, lineDash.length, ...lineDash);
  }
}
