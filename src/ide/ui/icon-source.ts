import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { publicPath } from "#src/ide/public-files.js";

/** The prefix of the name of an icon the IDE ships: `AllIcons.Actions.Execute`. */
export const IDE_ICON_PREFIX = "AllIcons.";

/**
 * What the host needs to draw an icon: the name of an icon of the IDE goes as it is, an `.svg` or
 * `.png` file is read here (a relative path is a file of the project's `public/` folder).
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
  if (extension === ".svg") {
    return { svg: readFileSync(file, "utf8") };
  }

  if (extension === ".png") {
    return { png: readFileSync(file).toString("base64") };
  }

  throw new Error(
    `The icon "${icon}" is neither an icon of the IDE nor an image. ` +
      `Use a field of AllIcons ("AllIcons.General.Information") or an .svg or .png file of public/.`
  );
}
