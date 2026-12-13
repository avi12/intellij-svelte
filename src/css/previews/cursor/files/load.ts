import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";

import { decodeAnimatedCursor, decodeIcon } from "#src/css/previews/cursor/files/ico.js";
import { decodePng, encodePng, isPng } from "#src/css/previews/cursor/files/png.js";
import type { Raster } from "#src/css/previews/cursor/files/png.js";
import { noteFileRead } from "#src/ide/media/file-reads.js";

/** What a cursor file shows: a picture (`png` base64, or `svg` source) and its facts. */
export interface CursorFile {
  image: { png: string } | { svg: string };
  /** In pixels; undefined for an SVG without a size. */
  size:
    | {
        width: number;
        height: number;
      }
    | undefined;
  /** The file's own hotspot (a `.cur`); the one in the CSS wins. */
  hotspot:
    | {
        x: number;
        y: number;
      }
    | undefined;
  bytes: number;
  /** The raster, to mark the hotspot on; undefined for an SVG. */
  raster: Raster | undefined;
}

/** The extensions a cursor file may have. */
export const CURSOR_EXTENSIONS = [".cur", ".ani", ".png", ".svg", ".ico"] as const;

const SVG_SIZE = /<svg\b[^>]*?\bwidth\s*=\s*["']([\d.]+)(?:px)?["'][^>]*?\bheight\s*=\s*["']([\d.]+)(?:px)?["']/iu;
const cache = new Map<
  string,
  {
    mtimeMs: number;
    file: CursorFile | undefined;
  }
>();

function fileOf({ bytes, extension, length }: { bytes: Buffer; extension: string; length: number }) {
  if (extension === ".svg") {
    const svg = bytes.toString("utf8");
    const [, width, height] = SVG_SIZE.exec(svg) ?? [];
    return {
      image: {
        svg
      },
      size:
        width === undefined || height === undefined
          ? undefined
          : {
              width: Number(width),
              height: Number(height)
            },
      hotspot: undefined,
      bytes: length,
      raster: undefined
    };
  }

  const icon = extension === ".ani" ? decodeAnimatedCursor(bytes) : decodeIcon(bytes);
  const picture = icon ?? (isPng(bytes) ? decodePng(bytes) : undefined);
  if (picture === undefined) {
    return undefined;
  }

  return {
    image: {
      png: encodePng(picture).toString("base64")
    },
    size: {
      width: picture.width,
      height: picture.height
    },
    hotspot: icon?.hotspot,
    bytes: length,
    raster: picture
  };
}

/**
 * Reads a cursor file (`.cur`, `.ani` first frame, `.ico`, `.png`, `.svg`) as a picture, once per change of the file:
 * the answer is kept until its modified time changes. Undefined when the file is missing or is not one of those.
 *
 * @example
 *   const file = await loadCursorFile("C:/project/assets/hand.cur");
 *   const hotspot = file?.hotspot;
 * @param path - The absolute path of the file.
 * @returns The picture and what is known of it, or undefined.
 */
export async function loadCursorFile(path: string) {
  noteFileRead(path);
  try {
    const { mtimeMs } = await stat(path);
    const known = cache.get(path);
    if (known?.mtimeMs === mtimeMs) {
      return known.file;
    }

    const bytes = await readFile(path);
    const file = fileOf({
      bytes,
      extension: extname(path).toLowerCase(),
      length: bytes.length
    });
    cache.set(path, {
      mtimeMs,
      file
    });
    return file;
  } catch {
    return undefined;
  }
}
