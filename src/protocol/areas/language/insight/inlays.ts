import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, imageSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Inlays: the host sends `inlays` for a file one of the plugin's providers covers. */
export const InlaysMessageType = {
  INLAYS: "inlays"
} as const;

/** Where a text hint is drawn: inside the line, after its last character, or on a line of its own above it. */
export const InlayPlacement = {
  INLINE: "inline",
  LINE_END: "lineEnd",
  ABOVE: "above"
} as const;

/** One of `InlayPlacement`'s values. */
export type InlayPlacement = (typeof InlayPlacement)[keyof typeof InlayPlacement];

const DEFAULT_SIZE = 16;
const sizeSchema = z.number().positive().max(512).default(DEFAULT_SIZE);

const sharedShape = {
  offset: nonNegativeSchema,
  tooltip: z.string().min(1).optional(),
  /** The file a click on the inlay opens; `line` counts from zero. */
  onClickOpen: z
    .object({
      path: z.string().min(1),
      line: nonNegativeSchema.default(0)
    })
    .optional()
};

/** A picture shown inside a line, before the character at `offset`; sizes are in logical pixels. */
const pictureInlaySchema = z.strictObject({
  ...sharedShape,
  image: imageSchema,
  width: sizeSchema,
  height: sizeSchema,
  text: z.never().optional()
});

/** A grey text hint, like a parameter name (`name:`) or an inferred type (`: string`). */
const textInlaySchema = z.strictObject({
  ...sharedShape,
  text: z.string().min(1),
  placement: z.enum(InlayPlacement).default(InlayPlacement.INLINE),
  image: z.never().optional(),
  width: z.never().optional(),
  height: z.never().optional()
});

const inlaySchema = z.union([pictureInlaySchema, textInlaySchema]);

/** Every picture and hint a provider puts in a document. */
export const inlaysSchema = z.array(inlaySchema);

/** A picture or a hint, as a provider writes it: `offset` and either `image` or `text` are required. */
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
