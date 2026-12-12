import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { gutterMarkSchema } from "#src/protocol/areas/editor/markers/gutter.js";
import { documentRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { linkTargetSchema } from "#src/protocol/areas/language/insight/references.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Line markers: the host sends `lineMarkers` for a file one of the plugin's providers covers. */
export const LineMarkersMessageType = {
  LINE_MARKERS: "lineMarkers"
} as const;

/** The icon of a line marker that names none. */
export const DEFAULT_MARKER_ICON = "AllIcons.Gutter.ImplementedMethod";

/** Where a click on a line marker leads: one place, or several to choose from. */
export const markerTargetSchema = z
  .union([linkTargetSchema, z.array(linkTargetSchema)])
  .transform(target => (Array.isArray(target) ? target : [target]));

/** A line marker as the host gets it: a gutter icon, the place its line is found by, and where a click leads. */
const lineMarkerSchema = gutterMarkSchema.extend({
  /** Any place in the line the icon stands beside. */
  offset: nonNegativeSchema,
  target: markerTargetSchema.optional()
});

/** Every icon a provider puts in the gutter of a document, as the host gets them. */
const lineMarkersSchema = z.array(lineMarkerSchema);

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
