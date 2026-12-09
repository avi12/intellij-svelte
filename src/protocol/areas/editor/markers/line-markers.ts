import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import { linkTargetSchema } from "#src/protocol/areas/language/insight/references.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Line markers: the host sends `lineMarkers` for a file one of the plugin's providers covers. */
export const LineMarkersMessageType = {
  LINE_MARKERS: "lineMarkers"
} as const;

const DEFAULT_ICON = "AllIcons.Gutter.ImplementedMethod";

const lineMarkerSchema = z.object({
  /** Any place in the line the icon stands beside. */
  offset: nonNegativeSchema,
  icon: iconSchema.default(DEFAULT_ICON),
  tooltip: z.string().min(1).optional(),
  /** Where a click leads: one place, or several to choose from. Without one the icon only informs. */
  target: z
    .union([linkTargetSchema, z.array(linkTargetSchema)])
    .transform(target => (Array.isArray(target) ? target : [target]))
    .optional()
});

/** Every icon a provider puts in the gutter of a document. */
export const lineMarkersSchema = z.array(lineMarkerSchema);

/** An icon in the gutter beside a line, with where a click on it leads. */
export type LineMarker = z.input<typeof lineMarkerSchema>;

/** What each message of this area carries and what answering it returns. */
export interface LineMarkersProtocolMap {
  [LineMarkersMessageType.LINE_MARKERS]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof lineMarkersSchema>
  >;
}

export const LINE_MARKERS_SCHEMAS = {
  [LineMarkersMessageType.LINE_MARKERS]: {
    data: documentRequestSchema,
    returns: lineMarkersSchema
  }
} as const satisfies Record<keyof LineMarkersProtocolMap, MessageSchemas>;
