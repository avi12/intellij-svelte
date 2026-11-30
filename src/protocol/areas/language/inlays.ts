import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

import { documentRequestSchema, imageSchema } from "./language-document.ts";

/** Inlays: the host sends `inlays` for a file one of the plugin's providers covers. */
export const InlaysMessageType = {
  INLAYS: "inlays"
} as const;

const DEFAULT_SIZE = 16;
const sizeSchema = z.number().positive().max(512).default(DEFAULT_SIZE);

/** A picture shown inside a line, before the character at `offset`; sizes are in logical pixels. */
const inlaySchema = z.object({
  offset: nonNegativeSchema,
  image: imageSchema,
  width: sizeSchema,
  height: sizeSchema,
  tooltip: z.string().min(1).optional(),
  /** The file a click on the picture opens; `line` counts from zero. */
  onClickOpen: z
    .object({
      path: z.string().min(1),
      line: nonNegativeSchema.default(0)
    })
    .optional()
});

/** Every picture a provider puts in a document. */
export const inlaysSchema = z.array(inlaySchema);

/** A picture shown inside a line, as a provider writes it: only `offset` and `image` are required. */
export type Inlay = z.input<typeof inlaySchema>;

/** What each message of this area carries and what answering it returns. */
export interface InlaysProtocolMap {
  [InlaysMessageType.INLAYS]: ProtocolWithReturn<z.infer<typeof documentRequestSchema>, z.infer<typeof inlaysSchema>>;
}

export const INLAYS_SCHEMAS = {
  [InlaysMessageType.INLAYS]: {
    data: documentRequestSchema,
    returns: inlaysSchema
  }
} as const satisfies Record<keyof InlaysProtocolMap, MessageSchemas>;
