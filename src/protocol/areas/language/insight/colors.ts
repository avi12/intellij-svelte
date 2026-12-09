import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import type { HexColor } from "#src/theme/types.js";

/** Colors: `documentColors` asks where a document names colors, `colorPresentation` how to write a picked one. */
export const ColorsMessageType = {
  DOCUMENT_COLORS: "documentColors",
  COLOR_PRESENTATION: "colorPresentation"
} as const;

const HEX_COLOR = /^#(?:[\da-f]{6}|[\da-f]{8})$/iu;

const colorSchema = z.custom<HexColor>(
  value => typeof value === "string" && HEX_COLOR.test(value),
  "a color is written #rrggbb or #rrggbbaa"
);

/** A stretch of the document that stands for a color, and the color. */
const colorInformationSchema = textRangeSchema.extend({ color: colorSchema });

/** Every color a provider found in a document. */
export const documentColorsSchema = z.array(colorInformationSchema);

/** A stretch of the document that stands for a color, and the color as `#rrggbb` or `#rrggbbaa`. */
export type ColorInformation = z.infer<typeof colorInformationSchema>;

const colorPresentationRequestSchema = documentRequestSchema.extend({
  start: nonNegativeSchema,
  end: nonNegativeSchema,
  color: colorSchema
});

/** The answer to `colorPresentation`. */
export const colorPresentationSchema = z.string().nullable();

/** What each message of this area carries and what answering it returns. */
export interface ColorsProtocolMap {
  [ColorsMessageType.DOCUMENT_COLORS]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof documentColorsSchema>
  >;
  /** The text to put in place of `start..end` for the picked color; null leaves the document as it is. */
  [ColorsMessageType.COLOR_PRESENTATION]: ProtocolWithReturn<
    z.infer<typeof colorPresentationRequestSchema>,
    z.infer<typeof colorPresentationSchema>
  >;
}

export const COLORS_SCHEMAS = {
  [ColorsMessageType.DOCUMENT_COLORS]: {
    data: documentRequestSchema,
    returns: documentColorsSchema
  },
  [ColorsMessageType.COLOR_PRESENTATION]: {
    data: colorPresentationRequestSchema,
    returns: colorPresentationSchema
  }
} as const satisfies Record<keyof ColorsProtocolMap, MessageSchemas>;
