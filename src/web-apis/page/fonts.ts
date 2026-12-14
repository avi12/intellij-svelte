import { ideLink } from "#src/ide/connection.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";

const REGULAR = "Regular";

/** The web's `FontData`, without `blob()`: the IDE's Java runtime gives no font files. */
export interface FontData {
  readonly family: string;
  readonly fullName: string;
  readonly postscriptName: string;
  readonly style: string;
}

/** The web's `QueryOptions`. */
export interface FontQueryOptions {
  /** Answer only the fonts with these PostScript names. */
  readonly postscriptNames?: readonly string[];
}

/**
 * The web's `queryLocalFonts`: the fonts installed on the machine, as the IDE's Java runtime lists them.
 *
 * @example
 *   const fonts = await queryLocalFonts();
 *   const hasFiraCode = fonts.some(({ family }) => family === "Fira Code");
 */
export async function queryLocalFonts({ postscriptNames }: FontQueryOptions = {}) {
  const fonts = await ideLink().sendMessage(WorkspaceMessageType.LIST_FONTS);
  const wanted = postscriptNames && new Set(postscriptNames);
  return fonts
    .filter(({ postscriptName }) => wanted?.has(postscriptName) ?? true)
    .map<FontData>(font => ({
      ...font,
      style: font.fullName.replace(font.family, "").trim() || REGULAR
    }));
}
