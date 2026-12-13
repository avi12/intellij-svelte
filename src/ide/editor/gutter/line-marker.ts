import type { z } from "zod";

import { swatchColorsSchema } from "#src/protocol/areas/editor/markers/gutter.js";
import { DEFAULT_MARKER_ICON, markerTargetSchema } from "#src/protocol/areas/editor/markers/line-markers.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";

import { gutterIconSchema, gutterIconSourceSchema, hasOneClick, ONE_CLICK_MESSAGE } from "./gutter-icon.ts";

/** The error of a line marker given both an icon and swatch colors. */
export const ONE_ICON_MESSAGE =
  "a line marker draws one icon: give it icon (a picture) or colors (a swatch the IDE paints), not both";

/**
 * A line marker as a `<name>.markers.ts` provider writes it: a gutter icon beside the line that holds `offset`, and
 * what a click does: `target` (opens one place, or lists several), `onClick` (runs app code) or `popup` (HTML).
 */
export const lineMarkerInputSchema = gutterIconSchema
  .extend({
    /** Any place in the line the icon stands beside. */
    offset: nonNegativeSchema,
    icon: gutterIconSourceSchema.optional(),
    /**
     * A swatch instead of `icon`, painted as the IDE paints a CSS color: `#rrggbb` or `#rrggbbaa`, one to fill the
     * square or several side by side, the first on the left.
     *
     * @example
     * ({ offset, colors: ["#0067c0"] }); // one color
     * ({ offset, colors: ["#ffffff", "#1c1c1c"], tooltip: "light / dark" }); // split
     * ({ offset, colors: ["#0067c0", "#4cc2ff"], onClick: ({ line }) => pick(line) }); // a click as any marker's
     */
    colors: swatchColorsSchema.optional(),
    target: markerTargetSchema.optional()
  })
  .refine(hasOneClick, ONE_CLICK_MESSAGE)
  .refine(({ icon, colors }) => icon === undefined || colors === undefined, ONE_ICON_MESSAGE);

/** An icon in the gutter beside a line, with what a click, a right click and the pointer over it do. */
export type LineMarker = z.input<typeof lineMarkerInputSchema>;

/**
 * The icon a parsed line marker sends the host: its swatch, its picture, or the default marker icon.
 *
 * @example
 * markerIcon({ colors: ["#0067c0"] }); // { colors: ["#0067c0"] }
 * markerIcon({ icon: "AllIcons.General.Web" }); // "AllIcons.General.Web"
 * markerIcon({}); // "AllIcons.Gutter.ImplementedMethod"
 * @param marker - The marker's `icon` and `colors`, at most one of them.
 * @returns The icon as the wire carries it.
 */
export function markerIcon({ icon, colors }: Pick<z.output<typeof lineMarkerInputSchema>, "icon" | "colors">) {
  if (colors !== undefined) {
    return { colors };
  }

  return icon ?? DEFAULT_MARKER_ICON;
}
