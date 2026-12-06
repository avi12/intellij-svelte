// The web's CanvasRenderingContext2D. Drawing is recorded and sent once a tick; the two read-backs ask the host,
// which has the fonts and the pixels, so they return promises.

import { z } from "zod";

import { PathDrawing } from "#src/canvas/geometry/paths.js";
import { type ImageBitmap, ImageData } from "#src/canvas/image/image.js";
import type { parseFont } from "#src/canvas/paint/font.js";
import { CanvasGradient, GradientKind } from "#src/canvas/paint/gradient.js";

import type { CommandBatch } from "./batch.ts";
import { CanvasFillRule } from "./enums.ts";
import { CanvasOp } from "./opcodes.ts";

const metricsSchema = z.object({
  width: z.number(),
  actualBoundingBoxAscent: z.number(),
  actualBoundingBoxDescent: z.number(),
  fontBoundingBoxAscent: z.number(),
  fontBoundingBoxDescent: z.number()
});
const pixelsSchema = z.object({ data: z.string() });

/** What a context asks the host for: both go after the commands that wait. */
export interface CanvasReader {
  measure(request: { font: NonNullable<ReturnType<typeof parseFont>>; text: string }): Promise<unknown>;
  pixels(request: { x: number; y: number; width: number; height: number }): Promise<unknown>;
}

/**
 * The web's `CanvasRenderingContext2D`, painted by the IDE. `measureText` and `getImageData` return promises.
 *
 * @example
 *   context.fillStyle = "#00e5ff";
 *   context.fillRect(0, 0, 100, 20);
 *   const { width } = await context.measureText("done");
 */
export class CanvasRenderingContext2D extends PathDrawing {
  private readonly sentImages = new Set<number>();
  private readonly metrics = new Map<string, z.infer<typeof metricsSchema>>();

  private readonly reader: CanvasReader;

  constructor(batch: CommandBatch, reader: CanvasReader) {
    super(batch);
    this.reader = reader;
  }

  fill(rule: CanvasFillRule = "nonzero") {
    this.syncPaint("fillStyle");
    this.batch.push(CanvasOp.FILL, CanvasFillRule.indexOf(rule));
  }

  stroke() {
    this.syncPaint("strokeStyle");
    this.batch.push(CanvasOp.STROKE);
  }

  clip(rule: CanvasFillRule = "nonzero") {
    this.batch.push(CanvasOp.CLIP, CanvasFillRule.indexOf(rule));
  }

  fillRect(x: number, y: number, width: number, height: number) {
    this.syncPaint("fillStyle");
    this.batch.push(CanvasOp.FILL_RECT, x, y, width, height);
  }

  strokeRect(x: number, y: number, width: number, height: number) {
    this.syncPaint("strokeStyle");
    this.batch.push(CanvasOp.STROKE_RECT, x, y, width, height);
  }

  clearRect(x: number, y: number, width: number, height: number) {
    this.batch.push(CanvasOp.CLEAR_RECT, x, y, width, height);
  }

  fillText(text: string, x: number, y: number, maxWidth?: number) {
    this.syncPaint("fillStyle");
    this.batch.push(CanvasOp.FILL_TEXT, text, x, y, maxWidth ?? -1);
  }

  strokeText(text: string, x: number, y: number, maxWidth?: number) {
    this.syncPaint("strokeStyle");
    this.batch.push(CanvasOp.STROKE_TEXT, text, x, y, maxWidth ?? -1);
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    return new CanvasGradient({
      kind: GradientKind.LINEAR,
      points: [x0, y0, x1, y1]
    });
  }

  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    return new CanvasGradient({
      kind: GradientKind.RADIAL,
      points: [x0, y0, r0, x1, y1, r1]
    });
  }

  /** The web's three forms: at a place, at a place and size, or a part of the source into a rectangle. */
  drawImage(image: ImageBitmap, ...place: number[]) {
    if (image.base64 === "") {
      throw new DOMException("drawImage: the image was closed", "InvalidStateError");
    }

    if (!this.sentImages.has(image.id)) {
      this.sentImages.add(image.id);
      this.batch.push(CanvasOp.DEFINE_IMAGE, image.id, image.base64);
    }

    const whole = [0, 0, image.width, image.height];
    const [x = 0, y = 0, width = image.width, height = image.height] = place;
    const isCropped = place.length === 8;
    this.batch.push(CanvasOp.DRAW_IMAGE, image.id, ...(isCropped ? place : [...whole, x, y, width, height]));
  }

  createImageData(width: number, height: number) {
    return new ImageData(width, height);
  }

  putImageData(image: ImageData, x: number, y: number) {
    const data = Buffer.from(image.data.buffer, image.data.byteOffset, image.data.byteLength);
    this.batch.push(CanvasOp.PUT_IMAGE_DATA, x, y, image.width, image.height, data.toString("base64"));
  }

  /** Asks the host, which has the fonts; the same font and text are answered from memory. */
  async measureText(text: string) {
    const key = `${this.font}\n${text}`;
    const known = this.metrics.get(key);
    if (known) {
      return known;
    }

    const font = this.parsedFont;
    if (!font) {
      throw new TypeError(`measureText: '${this.font}' is not a font`);
    }

    this.batch.flush();
    const metrics = metricsSchema.parse(
      await this.reader.measure({
        font,
        text
      })
    );
    this.metrics.set(key, metrics);
    return metrics;
  }

  /** Asks the host for the pixels, after everything drawn so far. */
  async getImageData(x: number, y: number, width: number, height: number) {
    this.batch.flush();
    const { data } = pixelsSchema.parse(
      await this.reader.pixels({
        x,
        y,
        width,
        height
      })
    );
    return new ImageData(width, height, new Uint8ClampedArray(Buffer.from(data, "base64")));
  }

  /** Forgets which pictures the host has, for a canvas that lost them. */
  forgetImages() {
    this.sentImages.clear();
  }

  /** Lets go of a picture the host holds for this canvas. */
  dropImage(image: ImageBitmap) {
    if (this.sentImages.delete(image.id)) {
      this.batch.push(CanvasOp.DROP_IMAGE, image.id);
    }
  }
}
