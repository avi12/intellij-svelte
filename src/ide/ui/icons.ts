import type { IconName } from "#src/icons/generated/icon-names.js";
import { warnIfUnknownIcon } from "#src/icons/unknown-icon.js";
import { ideLink } from "#src/ide/connection.js";
import type { LanguageImage } from "#src/protocol/areas/language/document/language-document.js";
import { imageRequestSchema } from "#src/protocol/areas/ui/icons.js";
import { IconsMessageType } from "#src/protocol/areas/ui/icons.js";

/** What `readImage` fits a picture into, in logical pixels: a box, its proportions kept and never enlarged. */
export interface ImageBox {
  width?: number;
  height?: number;
}

/**
 * Any icon of the IDE, drawn by the host in the IDE's current theme (a dark variant in a dark theme), as `{ png }` to
 * put in an inlay, a completion item or a web view. `null` when the name is not an icon or the file cannot be read.
 *
 * @example
 * const image = await readIcon({ name: "AllIcons.Actions.Copy", size: 16 });
 * if (image) return [{ offset, image }]; // an inlay
 * await readIcon({ path: runtime.getURL("icons/run.svg") }); // an image file of the plugin
 *
 * @param options - The icon's `name`, or the absolute `path` of an `.svg`, `.png` or `.gif` file; and the `size` of
 *   the square picture in logical pixels, 16 when left out.
 * @returns `{ png: <base64> }`, or `null`.
 */
export function readIcon(options: ({ name: IconName } | { path: string }) & { size?: number }) {
  if ("name" in options) {
    void warnIfUnknownIcon(options.name);
  }

  return ideLink().sendMessage(IconsMessageType.READ_ICON, options);
}

/**
 * Fits a picture the host can decode into a box, for a place that takes only `{ svg }` or `{ png }`: it returns the
 * picture as the host draws it and the size it has there. An SVG stays SVG, sized; a raster picture (PNG, JPEG, GIF,
 * BMP, whatever the JVM decodes) is redrawn as PNG; with a `background` colour every picture is redrawn as PNG on it.
 * `null` when the host cannot read it.
 *
 * @example
 * const source = { dataUri: "data:image/bmp;base64,..." }; // or { data }, { svg }, { glyph: { fontFamily, codePoint } }
 * const picture = await readImage({ source, height: 16, background: "#1e1f22" });
 * if (picture) return [{ offset, image: picture.image, width: picture.width, height: picture.height }];
 *
 * @param options - The `source`, `{ svg }` text, `{ data }` the bytes in base64, `{ dataUri }`, or a `{ glyph }` /
 *   `{ text, fontFamily }` (rasterised, to put a glyph into a hover's HTML); the `width` and `height` of the box to fit
 *   into, 16 each when left out; and a `background` colour (`#rrggbb[aa]`) drawn behind the picture.
 * @returns The picture and its logical size, or `null`.
 */
export function readImage(
  options: ImageBox & {
    source:
      | { svg: string }
      | { data: string }
      | { dataUri: string }
      | Extract<LanguageImage, { glyph: unknown } | { text: string }>;
    background?: string;
  }
) {
  // Parsed here, as the host reads what it is sent: a data URI or WebP bytes become bytes it decodes
  return ideLink().sendMessage(IconsMessageType.READ_IMAGE, imageRequestSchema.parse(options));
}
