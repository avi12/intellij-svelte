import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * A canvas: the app sends a batch of drawing commands, asks for text sizes and pixels, and says where a frame its GPU
 * drew lies.
 */
export const CanvasMessageType = {
  DRAW_CANVAS: "drawCanvas",
  MEASURE_CANVAS_TEXT: "measureCanvasText",
  READ_CANVAS_PIXELS: "readCanvasPixels",
  PRESENT_CANVAS_FRAME: "presentCanvasFrame",
  COPY_CANVAS: "copyCanvas"
} as const;

const drawSchema = z.object({
  id: nonNegativeSchema,
  commands: z.array(z.union([z.number(), z.string()]))
});
// A canvas as it is now, kept by another one as a picture its commands name
const copySchema = z.object({
  id: nonNegativeSchema,
  source: nonNegativeSchema,
  image: z.int()
});
const fontSchema = z.object({
  isBold: z.boolean(),
  isItalic: z.boolean(),
  size: z.number(),
  families: z.string()
});
const textStyleSchema = z.object({
  isRightToLeft: z.boolean(),
  letterSpacing: z.number(),
  wordSpacing: z.number(),
  isKerned: z.boolean(),
  stretch: z.number(),
  caps: z.int(),
  align: z.int(),
  baseline: z.int()
});
const measureSchema = z.object({
  id: nonNegativeSchema,
  font: fontSchema,
  style: textStyleSchema,
  text: z.string()
});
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
const regionSchema = z.object({
  id: nonNegativeSchema,
  x: z.int(),
  y: z.int(),
  width: z.int().positive(),
  height: z.int().positive()
});
const pixelsSchema = z.object({ data: z.string() });
// BGRA rows in one of the two halves of a file, so only this travels the wire for a frame
const frameSchema = z.object({
  id: nonNegativeSchema,
  path: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
  half: z.union([z.literal(0), z.literal(1)]),
  isOpaque: z.boolean()
});

/** The text settings a measurement is made under. */
export type CanvasTextStyle = z.infer<typeof textStyleSchema>;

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
  [CanvasMessageType.COPY_CANVAS]: ProtocolWithReturn<z.infer<typeof copySchema>, void>;
  [CanvasMessageType.MEASURE_CANVAS_TEXT]: ProtocolWithReturn<
    z.infer<typeof measureSchema>,
    z.infer<typeof metricsSchema>
  >;
  [CanvasMessageType.READ_CANVAS_PIXELS]: ProtocolWithReturn<
    z.infer<typeof regionSchema>,
    z.infer<typeof pixelsSchema>
  >;
  [CanvasMessageType.PRESENT_CANVAS_FRAME]: ProtocolWithReturn<z.infer<typeof frameSchema>, void>;
}

export const CANVAS_SCHEMAS = {
  [CanvasMessageType.DRAW_CANVAS]: {
    data: drawSchema,
    returns: nothingSchema
  },
  [CanvasMessageType.COPY_CANVAS]: {
    data: copySchema,
    returns: nothingSchema
  },
  [CanvasMessageType.MEASURE_CANVAS_TEXT]: {
    data: measureSchema,
    returns: metricsSchema
  },
  [CanvasMessageType.READ_CANVAS_PIXELS]: {
    data: regionSchema,
    returns: pixelsSchema
  },
  [CanvasMessageType.PRESENT_CANVAS_FRAME]: {
    data: frameSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof CanvasProtocolMap, MessageSchemas>;
