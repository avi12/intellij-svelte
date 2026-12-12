import { z } from "zod";

import { readIconSource } from "#src/ide/ui/icon-source.js";
import { errorText } from "#src/lib/errors.js";
import type { gutterPopupSchema } from "#src/protocol/areas/editor/markers/gutter.js";
import { imageSchema } from "#src/protocol/areas/language/document/language-document.js";

/** An `<img>` whose source the host draws itself: an icon of the IDE, a `data:` picture or a local file. */
const IMAGE_TAG = /<img\b[^>]*?\bsrc\s*=\s*(?<quote>["'])(?<source>(?!https?:)[^"']+)\k<quote>[^>]*>/giu;
const DATA_URI = "data:";

function iconOf(source: string) {
  return source.startsWith(DATA_URI) ? imageSchema.parse({ dataUri: source }) : readIconSource(source);
}

/**
 * The popup of a gutter icon as the wire carries it: each `<img>` whose `src` is `AllIcons.…`, a `data:` picture or
 * an `.svg` or `.png` file of `public/` becomes `<icon src="N">`, and its picture the N-th of `images`; a web
 * address is left for the HTML to load.
 *
 * @example
 * toGutterPopup('<b>Done</b> <img src="AllIcons.General.InspectionsOK">');
 * // { html: '<b>Done</b> <icon src="0">', images: ["AllIcons.General.InspectionsOK"] }
 * toGutterPopup("<i>no pictures</i>"); // { html: "<i>no pictures</i>", images: [] }
 * @param html - The popup as an author writes it.
 * @returns The HTML and its pictures.
 */
export function toGutterPopup(html: string) {
  const images: z.output<typeof gutterPopupSchema>["images"] = [];
  let rewritten = "";
  let copied = 0;
  for (const match of html.matchAll(IMAGE_TAG)) {
    rewritten += `${html.slice(copied, match.index)}<icon src="${images.length}">`;
    images.push(iconOf(match.groups?.["source"] ?? ""));
    copied = match.index + match[0].length;
  }

  return {
    html: rewritten + html.slice(copied),
    images
  };
}

/** A popup as an author writes it: HTML, whose pictures are read into what the host draws. */
export const popupHtmlSchema = z
  .string()
  .min(1)
  .transform((html, context) => {
    try {
      return toGutterPopup(html);
    } catch (error) {
      context.addIssue({
        code: "custom",
        message: `a popup's <img> must name AllIcons.…, a data: picture or a public/ .svg or .png file: ${errorText(error)}`
      });
      return z.NEVER;
    }
  });
