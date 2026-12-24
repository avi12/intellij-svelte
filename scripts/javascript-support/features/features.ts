import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { z } from "zod";

/** The committed list of what the language has, which `gen-features.ts` writes. */
export const FEATURES_FILE = path.join(import.meta.dirname, "features.json");
const PREFIX = "javascript.";

export const featuresSchema = z.object({
  /** The day the list was read. */
  date: z.string(),
  sources: z.object({
    proposals: z.string(),
    webFeatures: z.string()
  }),
  /** The finished proposals, by tc39's names, with the edition of the standard each is in once that is known. */
  proposals: z.array(
    z.object({
      name: z.string(),
      edition: z.number().nullable()
    })
  ),
  /** The features of `web-features` that are JavaScript. */
  webFeatures: z.array(
    z.object({
      id: z.string(),
      name: z.string()
    })
  ),
  /** The oldest Node the framework supports, and the keys of MDN's data it has nothing for. */
  node: z.object({
    version: z.string(),
    missing: z.array(z.string())
  })
});

/** The committed list. */
export function readFeatures() {
  return featuresSchema.parse(JSON.parse(readFileSync(FEATURES_FILE, "utf8")));
}

const COMPAT_KEYS = "compat_features";
const packageSchema = z.object({ version: z.string() });
const dataSchema = z.object({
  features: z.record(
    z.string(),
    z.looseObject({
      name: z.string().optional(),
      [COMPAT_KEYS]: z.array(z.string()).optional()
    })
  )
});

/** The JavaScript of the installed `web-features`, with the keys of MDN's data each feature is. */
export function installedWebFeatures() {
  const data = createRequire(import.meta.url).resolve("web-features/data.json");
  // Beside the data: the package exports no other way to its version
  const { version } = packageSchema.parse(
    JSON.parse(readFileSync(path.join(path.dirname(data), "package.json"), "utf8"))
  );
  const { features } = dataSchema.parse(JSON.parse(readFileSync(data, "utf8")));
  return {
    version,
    features: Object.entries(features).flatMap(([id, { name = id, [COMPAT_KEYS]: all = [] }]) => {
      const keys = all.filter(key => key.startsWith(PREFIX));
      return keys.length > 0
        ? [
            {
              id,
              name,
              keys
            }
          ]
        : [];
    })
  };
}
