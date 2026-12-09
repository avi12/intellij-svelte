import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

/** What a group folder holds: the folders a new file may go into, and whether source files sit loose beside them. */
function inspect(folder: string) {
  if (!existsSync(folder)) {
    return {
      subfolders: [],
      hasLooseFiles: true
    };
  }

  const entries = readdirSync(folder, { withFileTypes: true });
  return {
    subfolders: entries
      .filter(entry => entry.isDirectory() && entry.name !== "fixtures")
      .map(entry => entry.name)
      .toSorted(),
    hasLooseFiles: entries.some(entry => entry.isFile() && entry.name.endsWith(".ts"))
  };
}

/**
 * The folder, relative to `base`, a new file of `group` goes into: its `subfolder` when the group has it, else the
 * group itself. A group whose files all moved into subfolders has no root to grow, so there `subfolder` is required.
 *
 * @example
 * placeIn({ root, base: "src/ide", group: "editor", subfolder: "embeds" }); // "editor/embeds"
 */
export function placeIn({
  root,
  base,
  group,
  subfolder
}: {
  root: string;
  base: string;
  group: string;
  subfolder?: string | undefined;
}) {
  const { subfolders, hasLooseFiles } = inspect(path.join(root, base, group));
  if (subfolder !== undefined && subfolders.includes(subfolder)) {
    return `${group}/${subfolder}`;
  }

  const isRootClosed = subfolders.length > 0 && !hasLooseFiles;
  if (isRootClosed) {
    throw new Error(
      `${base}/${group} keeps its files in subfolders: pass --group <${subfolders.join(" | ")}>` +
        (subfolder === undefined ? "" : ` ("${subfolder}" is not one of them)`)
    );
  }

  return group;
}

/** A `--group` that no place of the area has is a typo: name the ones it could have been. */
export function assertKnownSubfolder({
  root,
  places,
  subfolder
}: {
  root: string;
  places: {
    base: string;
    group: string;
  }[];
  subfolder?: string | undefined;
}) {
  if (subfolder === undefined) {
    return;
  }

  const known = places.flatMap(({ base, group }) => inspect(path.join(root, base, group)).subfolders);
  if (!known.includes(subfolder)) {
    throw new Error(
      `--group "${subfolder}" is no subfolder of ${places.map(({ base, group }) => `${base}/${group}`).join(" or ")}: ${known.join(", ") || "none exist"}`
    );
  }
}
