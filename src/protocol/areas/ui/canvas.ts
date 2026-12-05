import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** A canvas: the app sends a batch of drawing commands, and asks for text sizes and pixels. */
export const CanvasMessageType = {
  DRAW_CANVAS: "drawCanvas",
  MEASURE_CANVAS_TEXT: "measureCanvasText",
  READ_CANVAS_PIXELS: "readCanvasPixels"
} as const;

const drawSchema = z.object({
  id: nonNegativeSchema,
  commands: z.array(z.union([z.number(), z.string()]))
});
const fontSchema = z.object({
  isBold: z.boolean(),
  isItalic: z.boolean(),
  size: z.number(),
  families: z.string()
});
const measureSchema = z.object({
  id: nonNegativeSchema,
  font: fontSchema,
  text: z.string()
});
const metricsSchema = z.object({
  width: z.number(),
  actualBoundingBoxAscent: z.number(),
  actualBoundingBoxDescent: z.number(),
  fontBoundingBoxAscent: z.number(),
  fontBoundingBoxDescent: z.number()
});
const regionSchema = z.object({
  id: nonNegativeSchema,
  x: z.int(),
  y: z.int(),
  width: z.int().positive(),
  height: z.int().positive()
});
const pixelsSchema = z.object({ data: z.string() });

/** What a canvas reports of the pointer, in CSS pixels from its top left corner. */
export const canvasPointerEventSchema = z.object({
  offsetX: z.number(),
  offsetY: z.number(),
  button: z.int(),
  buttons: nonNegativeSchema,
  altKey: z.boolean(),
  ctrlKey: z.boolean(),
  metaKey: z.boolean(),
  shiftKey: z.boolean()
});

/** What a canvas reports of the wheel: the pointer and how far it turned. */
export const canvasWheelEventSchema = canvasPointerEventSchema.extend({
  deltaX: z.number(),
  deltaY: z.number()
});

/** The payload of a canvas's pointer events. */
export type CanvasPointerEvent = z.infer<typeof canvasPointerEventSchema>;
/** The payload of a canvas's `onwheel`. */
export type CanvasWheelEvent = z.infer<typeof canvasWheelEventSchema>;

/** What each message of this area carries and what answering it returns. */
export interface CanvasProtocolMap {
  [CanvasMessageType.DRAW_CANVAS]: ProtocolWithReturn<z.infer<typeof drawSchema>, void>;
  [CanvasMessageType.MEASURE_CANVAS_TEXT]: ProtocolWithReturn<
    z.infer<typeof measureSchema>,
    z.infer<typeof metricsSchema>
  >;
  [CanvasMessageType.READ_CANVAS_PIXELS]: ProtocolWithReturn<
    z.infer<typeof regionSchema>,
    z.infer<typeof pixelsSchema>
  >;
}

export const CANVAS_SCHEMAS = {
  [CanvasMessageType.DRAW_CANVAS]: {
    data: drawSchema,
    returns: nothingSchema
  },
  [CanvasMessageType.MEASURE_CANVAS_TEXT]: {
    data: measureSchema,
    returns: metricsSchema
  },
  [CanvasMessageType.READ_CANVAS_PIXELS]: {
    data: regionSchema,
    returns: pixelsSchema
  }
} as const satisfies Record<keyof CanvasProtocolMap, MessageSchemas>;
