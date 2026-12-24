// What of a font file Java does not draw, said when the stylesheet that names it compiles.

import { readFileSync } from "node:fs";
import path from "node:path";

import { tablesOf } from "./sfnt.ts";
import { unpackFont } from "./unpack.ts";

const FONT_FILE = /\.(?:ttf|otf|woff2?)$/iu;
const FLAT_COLORS_COUNT_AT = 2;

// Tables of letters Java cannot draw on every system, by what they are
const PICTURES_OF_LETTERS: Readonly<Record<string, string>> = {
  sbix: "pictures of pixels (sbix)",
  CBDT: "pictures of pixels (CBDT)",
  "SVG ": "SVG drawings"
};
const ADVICE = "Ship one whose colors are flat layers (COLR version 0), or a font of one color";

function drawnOnlyPlain(font: Buffer) {
  const tables = tablesOf(font);
  const colors = tables.get("COLR");
  const hasFlatColors = colors !== undefined && colors.readUInt16BE(FLAT_COLORS_COUNT_AT) > 0;
  if (hasFlatColors) {
    return undefined;
  }

  const pictures = [...tables.keys()].map(tag => PICTURES_OF_LETTERS[tag]).find(kind => kind !== undefined);
  if (pictures !== undefined) {
    return `its letters are ${pictures}, which Java does not draw on every system. ${ADVICE}.`;
  }

  if (colors !== undefined) {
    return `its colors are layers with gradients (COLR version 1), which Java leaves out: the letters show in the color of the text. ${ADVICE}.`;
  }

  const isFixed = tables.has("fvar") && !tables.has("gvar");
  return isFixed
    ? "it is a variable font with OpenType outlines (CFF2), whose axes do not move here: only its usual shape shows. Ship the TrueType build of it."
    : undefined;
}

/**
 * Why a font of a stylesheet does not show as it does on the web.
 *
 * @param file - A file a `url()` names.
 * @returns The reason, none for a font that shows whole and for a file that is no font.
 * @example
 *   const reason = fontProblem("src/fonts/emoji.woff2");
 */
export function fontProblem(file: string) {
  if (!FONT_FILE.test(file)) {
    return undefined;
  }

  try {
    const reason = drawnOnlyPlain(unpackFont(readFileSync(file)));
    return reason && `${path.basename(file)}: ${reason}`;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return `${path.basename(file)} cannot be read as a font (${reason}), so the next family shows in its place.`;
  }
}
