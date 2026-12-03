import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { parseCatalog } from "#src/i18n/catalog.js";
import type { Catalogs } from "#src/i18n/catalog.js";

const CATALOG_FILE = "messages.json";

/**
 * Reads `<dir>/<locale>/messages.json` for every locale folder, as a Chrome extension keeps them.
 *
 * @param options - The project folder, the catalogs' folder (`_locales`) relative to it and the default locale.
 * @returns The catalogs by locale folder name; throws naming the file that does not parse, or the missing default.
 */
export function readCatalogs({ root, dir, defaultLocale }: { root: string; dir: string; defaultLocale: string }) {
  const base = path.resolve(root, dir);
  const defaultFile = path.join(base, defaultLocale, CATALOG_FILE);
  if (!existsSync(defaultFile)) {
    throw new Error(
      `i18n.defaultLocale is "${defaultLocale}" but ${defaultFile} does not exist; write the default catalog there`
    );
  }

  const entries = readdirSync(base)
    .filter(name => statSync(path.join(base, name)).isDirectory() && existsSync(path.join(base, name, CATALOG_FILE)))
    .map(name => {
      const file = path.join(base, name, CATALOG_FILE);
      return [
        name,
        parseCatalog({
          text: readFileSync(file, "utf8"),
          file
        })
      ] as const;
    });
  const catalogs: Catalogs = Object.fromEntries(entries);
  return catalogs;
}
