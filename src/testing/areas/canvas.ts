import { MessageType } from "#src/protocol/names/message-type.js";

import type { FakeAreaContext } from "./context.ts";

const BYTES_PER_PIXEL = 4;

/** The fake IDE for canvases: it records the batches and answers the read-backs; nothing is painted. */
export function canvasFake({ host }: FakeAreaContext) {
  const canvasBatches: (number | string)[][] = [];
  const textMeasurements: string[] = [];
  host.onMessage(MessageType.DRAW_CANVAS, ({ data }) => {
    canvasBatches.push(data.commands);
  });
  host.onMessage(MessageType.MEASURE_CANVAS_TEXT, ({ data }) => {
    textMeasurements.push(data.text);
    return {
      width: data.text.length,
      actualBoundingBoxAscent: 1,
      actualBoundingBoxDescent: 0,
      fontBoundingBoxAscent: 1,
      fontBoundingBoxDescent: 0
    };
  });
  host.onMessage(MessageType.READ_CANVAS_PIXELS, ({ data }) => ({
    data: Buffer.alloc(data.width * data.height * BYTES_PER_PIXEL, 1).toString("base64")
  }));

  return {
    /** Every batch of drawing commands, in order. */
    canvasBatches,
    /** The texts the plugin asked to measure. */
    textMeasurements
  };
}
