import { dirname } from "node:path";

import { cssValueSite } from "#src/css/previews/context.js";
import { definedCursors } from "#src/css/previews/cursor/custom-cursors.js";
import { loadCursorFile } from "#src/css/previews/cursor/files/load.js";
import type { CursorFile } from "#src/css/previews/cursor/files/load.js";
import { encodePng } from "#src/css/previews/cursor/files/png.js";
import { cursorFilePath, cursorUrls } from "#src/css/previews/cursor/files/url.js";
import { escapeMarkup } from "#src/lib/escape.js";

const KIBIBYTE = 1024;
const MARK_ARM = 3;
const MARK_COLOR = [255, 45, 149, 255] as const;
const WORD = /[\w-]+/gu;

function sizeText(bytes: number) {
  return bytes < KIBIBYTE ? `${bytes} B` : `${(bytes / KIBIBYTE).toFixed(1)} KB`;
}

/** The raster with the pointer's pixel marked by a cross, as a PNG in base64. */
function markedPng({
  file,
  hotspot
}: {
  file: CursorFile;
  hotspot: {
    x: number;
    y: number;
  };
}) {
  const { raster } = file;
  if (raster === undefined) {
    return undefined;
  }

  const rgba = Buffer.from(raster.rgba);
  for (let offset = -MARK_ARM; offset <= MARK_ARM; offset++) {
    for (const [x, y] of [
      [hotspot.x + offset, hotspot.y],
      [hotspot.x, hotspot.y + offset]
    ] as const) {
      const isInside = x >= 0 && y >= 0 && x < raster.width && y < raster.height;
      if (isInside && offset !== 0) {
        rgba.set(MARK_COLOR, (y * raster.width + x) * MARK_COLOR.length);
      }
    }
  }
  return encodePng({
    ...raster,
    rgba
  }).toString("base64");
}

function imageHtml({
  file,
  hotspot
}: {
  file: CursorFile;
  hotspot:
    | {
        x: number;
        y: number;
      }
    | undefined;
}) {
  const marked =
    hotspot === undefined
      ? undefined
      : markedPng({
          file,
          hotspot
        });
  if (marked !== undefined) {
    return `<img src="data:image/png;base64,${marked}">`;
  }

  const { image } = file;
  return "png" in image
    ? `<img src="data:image/png;base64,${image.png}">`
    : `<img src="data:image/svg+xml;base64,${Buffer.from(image.svg).toString("base64")}">`;
}

function factsOf({
  file,
  hotspot,
  fallback
}: {
  file: CursorFile;
  hotspot:
    | {
        x: number;
        y: number;
      }
    | undefined;
  fallback: string | undefined;
}) {
  return [
    file.size === undefined ? undefined : `${file.size.width} × ${file.size.height}`,
    hotspot === undefined ? undefined : `hotspot ${hotspot.x}, ${hotspot.y}`,
    sizeText(file.bytes),
    fallback === undefined ? undefined : `fallback ${escapeMarkup(fallback)}`
  ]
    .filter(fact => fact !== undefined)
    .join(" · ");
}

async function urlHover({ text, path, offset }: { text: string; path: string; offset: number }) {
  const found = cursorUrls({
    text,
    path
  }).find(url => url.start <= offset && offset <= url.end);
  const target =
    found === undefined
      ? undefined
      : cursorFilePath({
          url: found.path,
          from: path
        });
  const file = target === undefined ? undefined : await loadCursorFile(target);
  if (found === undefined || target === undefined) {
    return null;
  }

  if (file === undefined) {
    return {
      start: found.start,
      end: found.end,
      html: `<b>${escapeMarkup(found.path)}</b><br>no cursor picture to read there (${escapeMarkup(dirname(target))})`
    };
  }

  const hotspot = found.hotspot ?? file.hotspot;
  return {
    start: found.start,
    end: found.end,
    html: `${imageHtml({
      file,
      hotspot
    })}<br><b>${escapeMarkup(found.path)}</b><br>${factsOf({
      file,
      hotspot,
      fallback: found.fallback
    })}`
  };
}

function customHover({ text, path, offset }: { text: string; path: string; offset: number }) {
  const site = cssValueSite({
    text,
    path,
    offset
  });
  if (site?.property !== "cursor") {
    return null;
  }

  const lineStart = text.lastIndexOf("\n", offset - 1) + 1;
  const lineEnd = text.indexOf("\n", offset);
  const line = text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd);
  for (const word of line.matchAll(WORD)) {
    const start = lineStart + word.index;
    const cursor = definedCursors().get(word[0]);
    const isUnder = cursor !== undefined && offset >= start && offset <= start + word[0].length;
    if (!isUnder) {
      continue;
    }

    const image =
      "png" in cursor.image
        ? `<img src="data:image/png;base64,${cursor.image.png}">`
        : `<img src="data:image/svg+xml;base64,${Buffer.from(cursor.image.svg).toString("base64")}">`;
    const facts = [
      cursor.hotspot === undefined ? undefined : `hotspot ${cursor.hotspot.x}, ${cursor.hotspot.y}`,
      cursor.description === undefined ? undefined : escapeMarkup(cursor.description)
    ]
      .filter(fact => fact !== undefined)
      .join(" · ");
    return {
      start,
      end: start + word[0].length,
      html: `${image}<br><b>${escapeMarkup(word[0])}</b>${facts === "" ? "" : `<br>${facts}`}`
    };
  }
  return null;
}

/**
 * The hover of a cursor in a stylesheet, a `<style>` block or a `style=`: on a `url()` the picture at its real size with
 * the pointer's pixel marked, the file's size and the fallback keyword; on a name registered with `defineCursors` its
 * picture. Null anywhere else.
 *
 * @example
 *   export const hover = defineHover({
 *     filePatterns: ["*.svelte", "*.css"],
 *     run: ({ text, path, offset }) => cursorHover({ text, path, offset })
 *   });
 * @param options.text - The whole file.
 * @param options.path - The file's absolute path; a `url()` is read relative to it.
 * @param options.offset - The pointer's offset.
 * @returns `{ start, end, html }` or null.
 */
export async function cursorHover(options: { text: string; path: string; offset: number }) {
  return (await urlHover(options)) ?? customHover(options);
}
