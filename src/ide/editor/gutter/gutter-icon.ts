import { z } from "zod";

import { readIconSource } from "#src/ide/ui/icon-source.js";
import { errorText } from "#src/lib/errors.js";
import { gutterMarkSchema } from "#src/protocol/areas/editor/markers/gutter.js";
import type { GutterClickMessage } from "#src/protocol/areas/editor/markers/gutter.js";
import { imageSchema } from "#src/protocol/areas/language/document/language-document.js";

import { popupHtmlSchema } from "./popup-html.ts";

/** A click in the gutter, as an `onClick` gets it: the file, and the line (from zero) and offset clicked. */
export type GutterClick = Omit<GutterClickMessage, "clickId">;

/** What a click in the gutter runs. */
export type GutterClickFunction = (click: GutterClick) => unknown;

/** The `onClick` of a gutter icon, a menu entry or a line of a gutter text column. */
export const gutterClickFunctionSchema = z.custom<GutterClickFunction>(
  value => typeof value === "function",
  "onClick is the function a click runs: onClick({ path, line, offset }) {}"
);

/**
 * An icon as an author writes it: a field of the IDE's icons (`AllIcons.General.Warning`), the path of an `.svg` or
 * `.png` file of `public/`, or a picture (`{ svg }`, `{ png }`, `{ dataUri }`, `{ glyph }`, `{ text }`).
 */
export const gutterIconSourceSchema = z.union([z.string().min(1), imageSchema]).transform((icon, context) => {
  if (typeof icon !== "string") {
    return icon;
  }

  try {
    return readIconSource(icon);
  } catch (error) {
    context.addIssue({
      code: "custom",
      message: errorText(error)
    });
    return z.NEVER;
  }
});

/** An entry of a gutter icon's right-click menu: its title, an optional icon, and what choosing it runs. */
export const gutterMenuEntrySchema = z.object({
  title: z.string().min(1),
  icon: gutterIconSourceSchema.optional(),
  onClick: gutterClickFunctionSchema
});

/**
 * A gutter icon as an author writes it, wherever it is drawn: `icon`, `tooltip`, `label` (what a screen reader
 * says), `alignment`, and what a click does, `onClick` (runs app code) or `popup` (HTML under the pointer), plus a
 * right-click `menu`.
 */
export const gutterIconSchema = gutterMarkSchema
  .omit({
    icon: true,
    clickId: true,
    menu: true,
    popup: true
  })
  .extend({
    icon: gutterIconSourceSchema,
    /** HTML shown under the pointer on a click; an `<img>` may name `AllIcons.…`, a `data:` picture or a `public/` file. */
    popup: popupHtmlSchema.optional(),
    onClick: gutterClickFunctionSchema.optional(),
    menu: z.array(gutterMenuEntrySchema).default([])
  });

/** A gutter icon as an author writes it. */
export type GutterIcon = z.input<typeof gutterIconSchema>;

/** An entry of a gutter icon's right-click menu. */
export type GutterMenuEntry = z.input<typeof gutterMenuEntrySchema>;

/** The error of an icon given more than one thing to do on a click. */
export const ONE_CLICK_MESSAGE =
  "a gutter icon does one thing on a click: give it onClick, popup or target, not several (a menu takes the rest)";

/**
 * Whether a gutter icon has at most one thing to do on a click; a schema refines with it.
 *
 * @example
 * schema.refine(hasOneClick, ONE_CLICK_MESSAGE);
 * hasOneClick({ onClick: () => {} }); // true
 * hasOneClick({ onClick: () => {}, popup: "<b>Hi</b>" }); // false
 * @param icon - The icon's `onClick`, `popup` and `target`.
 * @returns Whether no more than one is given.
 */
export function hasOneClick({ onClick, popup, target }: { onClick?: unknown; popup?: unknown; target?: unknown }) {
  return [onClick, popup, target].filter(part => part !== undefined).length <= 1;
}

/**
 * A right-click menu as the host gets it: each entry's function is kept by `keep`.
 *
 * @example
 * const keep = trackGutterClicks("gutter-text:blame:/a.md");
 * toWireMenu({ menu: [{ title: "Copy", onClick: copy }], keep });
 * // [{ title: "Copy", clickId: "1" }]
 * @param options - The parsed entries, and what keeps a function and names it.
 * @returns The entries as the wire carries them.
 */
export function toWireMenu({
  menu,
  keep
}: {
  menu: z.output<typeof gutterMenuEntrySchema>[];
  keep: (onClick: GutterClickFunction) => string;
}) {
  return menu.map(({ onClick, ...entry }) => ({
    ...entry,
    clickId: keep(onClick)
  }));
}

/**
 * The gutter icon as the host gets it: each function is kept by `keep`, which names it with the `clickId` the host
 * sends back.
 *
 * @example
 * const keep = trackGutterClicks("markers:/a.md");
 * const mark = toGutterMark({ icon: gutterIconSchema.parse({ icon: "AllIcons.General.Add", onClick }), keep });
 * await link.sendMessage(MessageType.ADD_HIGHLIGHTERS, { path, ranges, style: { gutter: mark } });
 * @param options - The parsed icon, and what keeps a function and names it.
 * @returns The icon as the wire carries it.
 */
export function toGutterMark({
  icon: { onClick, menu, ...icon },
  keep
}: {
  icon: Omit<z.output<typeof gutterIconSchema>, "icon"> & { icon: z.output<typeof gutterMarkSchema>["icon"] };
  keep: (onClick: GutterClickFunction) => string;
}) {
  return {
    ...icon,
    ...(onClick === undefined ? {} : { clickId: keep(onClick) }),
    menu: toWireMenu({
      menu,
      keep
    })
  };
}
