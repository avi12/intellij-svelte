import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { z } from "zod";

// Every CSS feature a current browser has, from the `web-features` package: the list the support table is held against.

const CSS_PREFIX = "css.";
const ENGINES = ["chrome", "firefox", "safari"] as const;

const supportSchema = z.partialRecord(z.string(), z.string());
const COMPAT_KEYS = "compat_features";
const SUPPORT_BY_KEY = "by_compat_key";
const featureSchema = z.object({
  name: z.string(),
  [COMPAT_KEYS]: z.array(z.string()).optional(),
  status: z
    .object({
      support: supportSchema.optional(),
      [SUPPORT_BY_KEY]: z.record(z.string(), z.object({ support: supportSchema.optional() })).optional()
    })
    .optional()
});
const dataSchema = z.object({
  features: z.record(z.string(), z.looseObject({}))
});

/** One thing CSS can do, by its key in MDN's compatibility data, and the web feature it belongs to. */
export interface CssFeature {
  readonly key: string;
  readonly group: string;
}

/**
 * The CSS features at least one current browser has.
 *
 * @example
 *   const keys = cssFeatures().map(({ key }) => key);
 */
export function cssFeatures() {
  const file = createRequire(import.meta.url).resolve("web-features/data.json");
  const { features } = dataSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  return Object.values(features).flatMap(value => {
    // A feature that moved or was split names no keys of its own
    const parsed = featureSchema.safeParse(value);
    if (!parsed.success) {
      return [];
    }

    const { name, [COMPAT_KEYS]: keys = [], status } = parsed.data;
    return keys
      .filter(key => {
        const support = status?.[SUPPORT_BY_KEY]?.[key]?.support ?? status?.support ?? {};
        return key.startsWith(CSS_PREFIX) && ENGINES.some(engine => support[engine] !== undefined);
      })
      .map(key => ({
        key,
        group: name
      }));
  });
}
