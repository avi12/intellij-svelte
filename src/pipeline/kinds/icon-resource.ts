import path from "node:path";

import { IDE_ICON_PREFIX } from "#src/ide/ui/icon-source.js";
import { HostPlace } from "#src/manifest/files.js";

import type { HostFile } from "./definition.ts";

const ICON_EXTENSIONS: ReadonlySet<string> = new Set([".svg", ".png"]);
const ICONS_FOLDER = "icons";
const DARK_SUFFIX = "_dark";

/**
 * Where an icon of a plugin's entrypoint ends up: the IDE's own icon stays a name; an image file becomes a
 * resource the descriptor and the host find by `/icons/<name>.<extension>`.
 *
 * @param options - The icon as written (an `AllIcons.` name or an `.svg`/`.png` path relative to the project), the
 *   resource name to give a file, and the entrypoint file for the error.
 * @returns `icon`: the name or resource path; `iconFile`: the image to copy, when it is a file.
 */
export function planIcon({ icon, name, file }: { icon: string | undefined; name: string; file: string }) {
  const isIdeIcon = icon === undefined || icon.startsWith(IDE_ICON_PREFIX);
  if (isIdeIcon) {
    return {
      icon,
      iconFile: undefined
    };
  }

  const extension = path.extname(icon).toLowerCase();
  if (!ICON_EXTENSIONS.has(extension)) {
    throw new Error(
      `${file}: the icon "${icon}" is neither an icon of the IDE nor an image. ` +
        `Use a field of AllIcons ("AllIcons.Actions.Execute") or an .svg or .png file, relative to the project folder.`
    );
  }

  return {
    icon: `/${ICONS_FOLDER}/${name}${extension}`,
    iconFile: icon
  };
}

/**
 * The files of the host project an icon needs: the image, and its `name_dark` partner when the project has one
 * (the IDE picks it by itself in a dark theme).
 *
 * @param options - What `planIcon` returned, and the entrypoint file for the error.
 * @returns The files by path, none for an icon of the IDE.
 */
export function iconHostFiles({
  icon,
  iconFile,
  file
}: {
  icon: string | undefined;
  iconFile?: string | undefined;
  file: string;
}) {
  const files: Record<string, HostFile> = {};
  if (icon === undefined || iconFile === undefined) {
    return files;
  }

  files[`${HostPlace.RESOURCES}${icon}`] = {
    copyFrom: iconFile,
    namedBy: file
  };
  const extension = path.extname(icon);
  const darkFile = `${iconFile.slice(0, -path.extname(iconFile).length)}${DARK_SUFFIX}${path.extname(iconFile)}`;
  files[`${HostPlace.RESOURCES}${icon.slice(0, -extension.length)}${DARK_SUFFIX}${extension}`] = {
    copyFrom: darkFile,
    namedBy: file,
    isOptional: true
  };
  return files;
}
