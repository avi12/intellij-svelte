import type { z } from "zod";

import { DEFAULT_MARKER_ICON, markerTargetSchema } from "#src/protocol/areas/editor/markers/line-markers.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";

import { gutterIconSchema, gutterIconSourceSchema, hasOneClick, ONE_CLICK_MESSAGE } from "./gutter-icon.ts";

/**
 * A line marker as a `<name>.markers.ts` provider writes it: a gutter icon beside the line that holds `offset`, and
 * what a click does: `target` (opens one place, or lists several), `onClick` (runs app code) or `popup` (HTML).
 */
export const lineMarkerInputSchema = gutterIconSchema
  .extend({
    /** Any place in the line the icon stands beside. */
    offset: nonNegativeSchema,
    icon: gutterIconSourceSchema.default(DEFAULT_MARKER_ICON),
    target: markerTargetSchema.optional()
  })
  .refine(hasOneClick, ONE_CLICK_MESSAGE);

/** An icon in the gutter beside a line, with what a click, a right click and the pointer over it do. */
export type LineMarker = z.input<typeof lineMarkerInputSchema>;
