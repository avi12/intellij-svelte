import { readFileSync } from "node:fs";

import { CanvasMessageType } from "#src/protocol/areas/ui/canvas.js";

import type { FakeAreaContext } from "./context.ts";

const BYTES_PER_PIXEL = 4;

/** The fake IDE for canvases: it records the batches and answers the read-backs; nothing is painted. */
export function canvasFake({ host }: FakeAreaContext) {
  const canvasBatches: (number | string)[][] = [];
  const textMeasurements: string[] = [];
  const canvasCopies: {
    id: number;
    source: number;
    image: number;
  }[] = [];
  const canvasFrames: {
    id: number;
    width: number;
    height: number;
    isOpaque: boolean;
    pixels: Uint8Array;
  }[] = [];
  host.onMessage(CanvasMessageType.PRESENT_CANVAS_FRAME, ({ data }) => {
    const { id, path, width, height, half, isOpaque } = data;
    const length = width * height * BYTES_PER_PIXEL;
    // Read before answering, as the host does: the next frame may overwrite this half afterwards
    canvasFrames.push({
      id,
      width,
      height,
      isOpaque,
      pixels: new Uint8Array(readFileSync(path).subarray(half * length, (half + 1) * length))
    });
  });
  host.onMessage(CanvasMessageType.DRAW_CANVAS, ({ data }) => {
    canvasBatches.push(data.commands);
  });
  host.onMessage(CanvasMessageType.COPY_CANVAS, ({ data }) => {
    canvasCopies.push(data);
  });
  host.onMessage(CanvasMessageType.MEASURE_CANVAS_TEXT, ({ data }) => {
    textMeasurements.push(data.text);
    return {
      width: data.text.length,
      actualBoundingBoxAscent: 1,
      actualBoundingBoxDescent: 0,
      fontBoundingBoxAscent: 1,
      fontBoundingBoxDescent: 0,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: 0,
      emHeightAscent: 0,
      emHeightDescent: 0,
      hangingBaseline: 0,
      alphabeticBaseline: 0,
      ideographicBaseline: 0
    };
  });
  host.onMessage(CanvasMessageType.READ_CANVAS_PIXELS, ({ data }) => ({
    data: Buffer.alloc(data.width * data.height * BYTES_PER_PIXEL, 1).toString("base64")
  }));

  return {
    /** Every batch of drawing commands, in order. */
    canvasBatches,
    /** Every canvas drawn or made a pattern of on another. */
    canvasCopies,
    /** The texts the plugin asked to measure. */
    textMeasurements,
    /** Every WebGPU frame shown, with its BGRA pixels. */
    canvasFrames
  };
}
