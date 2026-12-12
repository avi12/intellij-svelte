import { z } from "zod";

import { gutterTextLineSchema } from "#src/protocol/areas/editor/markers/gutter-text.js";

import { gutterClickFunctionSchema, gutterMenuEntrySchema, toWireMenu } from "./gutter-icon.ts";
import type { GutterClickFunction } from "./gutter-icon.ts";

/**
 * One line of a gutter text column as a `<name>.gutter-text.ts` provider writes it: `line` (from zero), `text`,
 * `tooltip`, `color`, `background`, `isBold`, `isItalic`, `onClick` and a right-click `menu`.
 */
export const gutterTextLineInputSchema = gutterTextLineSchema
  .omit({
    clickId: true,
    menu: true
  })
  .extend({
    onClick: gutterClickFunctionSchema.optional(),
    menu: z.array(gutterMenuEntrySchema).default([])
  });

/** One line of a gutter text column, as a provider writes it. */
export type GutterTextLine = z.input<typeof gutterTextLineInputSchema>;

/**
 * A line of a gutter text column as the host gets it: its functions are kept by `keep`.
 *
 * @example
 * const keep = trackGutterClicks("gutter-text:blame:/a.md");
 * toWireGutterTextLine({ line: gutterTextLineInputSchema.parse({ line: 0, text: "Avi", onClick }), keep });
 * // { line: 0, text: "Avi", isBold: false, isItalic: false, clickId: "1", menu: [] }
 * @param options - The parsed line, and what keeps a function and names it.
 * @returns The line as the wire carries it.
 */
export function toWireGutterTextLine({
  line: { onClick, menu, ...line },
  keep
}: {
  line: z.output<typeof gutterTextLineInputSchema>;
  keep: (onClick: GutterClickFunction) => string;
}) {
  return {
    ...line,
    ...(onClick === undefined ? {} : { clickId: keep(onClick) }),
    menu: toWireMenu({
      menu,
      keep
    })
  };
}
