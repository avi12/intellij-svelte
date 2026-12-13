import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { noteFileRead } from "#src/ide/media/file-reads.js";
import { publicPath } from "#src/ide/public-files.js";
import { SNIFF_BYTES, sniffMime } from "#src/native-addon/sniff.js";

const SVG_MIME = "image/svg+xml";
const SVG_EXTENSION = ".svg";
const PNG_EXTENSION = ".png";

function notAnImage(icon: string) {
  return (
    `The icon "${icon}" is neither an icon of the IDE nor an image. ` +
    `Use a field of AllIcons ("AllIcons.General.Information") or an .svg or .png file of public/.`
  );
}

const warnedIcons = new Set<string>();

// The content decided; the author is told once which extension it should have
function warnAboutExtension({ icon, isSvg, extension }: { icon: string; isSvg: boolean; extension: string }) {
  const expected = isSvg ? SVG_EXTENSION : PNG_EXTENSION;
  const isExpected = extension === expected;
  const isWarned = warnedIcons.has(icon);
  if (isExpected || isWarned) {
    return;
  }

  warnedIcons.add(icon);
  console.warn(
    `The icon "${icon}" is named ${extension} but its content is ${expected}; it is drawn from the content. Rename it to ${expected}.`
  );
}

/** The prefix of the name of an icon the IDE ships: `AllIcons.Actions.Execute`. */
export const IDE_ICON_PREFIX = "AllIcons.";

/**
 * What the host needs to draw an icon: the name of an icon of the IDE goes as it is, an `.svg` or
 * `.png` file is read here (a relative path is a file of the project's `public/` folder). The file's content decides
 * what it is, not its extension: a `.png` that holds an SVG is drawn as one, and a file that is no image is refused.
 *
 * @param icon - `"AllIcons.General.Information"`, or the path of an `.svg` or `.png` file.
 * @returns The icon as the protocol carries it.
 * @example
 * readIconSource("AllIcons.General.Warning");
 * readIconSource("icons/badge.svg");
 */
export function readIconSource(icon: string) {
  if (icon.startsWith(IDE_ICON_PREFIX)) {
    return icon;
  }

  const isUrl = icon.startsWith("file:");
  const local = isUrl ? fileURLToPath(icon) : icon;
  const file = path.isAbsolute(local) ? local : publicPath(local);
  const extension = path.extname(file).toLowerCase();
  const isImageFile = extension === SVG_EXTENSION || extension === PNG_EXTENSION;
  if (!isImageFile) {
    throw new Error(notAnImage(icon));
  }

  noteFileRead(file);
  const bytes = readFileSync(file);
  const mime = sniffMime(bytes.subarray(0, SNIFF_BYTES));
  if (mime === null) {
    throw new Error(
      `The icon "${icon}" is not a supported picture (its content is no image); use a real .svg or .png file.`
    );
  }

  const isSvg = mime === undefined ? extension === SVG_EXTENSION : mime === SVG_MIME;
  warnAboutExtension({
    icon,
    isSvg,
    extension
  });
  return isSvg ? { svg: bytes.toString("utf8") } : { png: bytes.toString("base64") };
}
