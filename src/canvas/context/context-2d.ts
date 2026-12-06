// The web's CanvasRenderingContext2D. Drawing is recorded and sent once a tick; the two read-backs ask the host,
// which has the fonts and the pixels, so they return promises.

import { z } from "zod";

import { CanvasTextAlign, CanvasTextBaseline } from "#src/canvas/context/enums.js";
import { type CanvasCopier, ImageDrawing } from "#src/canvas/image/image-drawing.js";
import { ImageData } from "#src/canvas/image/image.js";
import type { parseFont } from "#src/canvas/paint/font.js";
import { CanvasGradient, GradientKind } from "#src/canvas/paint/gradient.js";
import type { CanvasTextStyle } from "#src/protocol/areas/ui/canvas.js";

import type { CommandBatch } from "./batch.ts";
import { CanvasOp } from "./opcodes.ts";

const metricsSchema = z.object({
  width: z.number(),
  actualBoundingBoxAscent: z.number(),
  actualBoundingBoxDescent: z.number(),
  fontBoundingBoxAscent: z.number(),
  fontBoundingBoxDescent: z.number(),
  actualBoundingBoxLeft: z.number(),
  actualBoundingBoxRight: z.number(),
  emHeightAscent: z.number(),
  emHeightDescent: z.number(),
  hangingBaseline: z.number(),
  alphabeticBaseline: z.number(),
  ideographicBaseline: z.number()
});
const pixelsSchema = z.object({ data: z.string() });

/** What a context asks the host for: both go after the commands that wait. */
export interface CanvasReader extends CanvasCopier {
  measure(request: {
    font: NonNullable<ReturnType<typeof parseFont>>;
    style: CanvasTextStyle;
    text: string;
  }): Promise<unknown>;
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
export class CanvasRenderingContext2D extends ImageDrawing {
  private readonly metrics = new Map<string, z.infer<typeof metricsSchema>>();

  private readonly reader: CanvasReader;

  constructor(batch: CommandBatch, reader: CanvasReader) {
    super(batch, reader);
    this.reader = reader;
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

  createConicGradient(startAngle: number, x: number, y: number) {
    return new CanvasGradient({
      kind: GradientKind.CONIC,
      points: [startAngle, x, y]
    });
  }

  getContextAttributes() {
    return {
      alpha: true,
      colorSpace: "srgb",
      desynchronized: false,
      willReadFrequently: false
    } as const;
  }

  /** The picture is never lost without `oncontextrestored` painting it again. */
  isContextLost() {
    return false;
  }

  /** Asks the host, which has the fonts; the same font and text are answered from memory. */
  async measureText(text: string) {
    const style = {
      ...this.textStyle,
      align: CanvasTextAlign.indexOf(this.textAlign),
      baseline: CanvasTextBaseline.indexOf(this.textBaseline)
    };
    const key = `${this.font}\n${Object.values(style).join(",")}\n${text}`;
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
        style,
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
}
