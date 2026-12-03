import { z } from "zod";

/** A class the addon exports: constructed with `new`. */
type AddonClass<Instance> = new () => Instance;

/** An `Echo` of the addon: repeats what it is given, counting the calls. */
export interface Echo {
  /** Returns `text` prefixed with how many calls this one makes. */
  say: (text: string) => string;
}

/** What a loaded addon must export; the check runs on every load, so a stale or foreign library fails by name. */
const addonExportsSchema = z.looseObject({
  addonVersion: z.custom<() => string>(value => typeof value === "function", "addonVersion is not a function"),
  Echo: z.custom<AddonClass<Echo>>(value => typeof value === "function", "Echo is not a class")
});

/** The exports of the runtime addon. */
export type AddonExports = z.infer<typeof addonExportsSchema>;

/**
 * Checks what a library exported against {@link addonExportsSchema}.
 *
 * @returns The exports, typed.
 * @throws {Error} When an export is missing, naming the file and the export.
 * @example
 *   const addon = parseAddonExports({ exports: module.exports, file });
 */
export function parseAddonExports({ exports, file }: { exports: unknown; file: string }) {
  const parsed = addonExportsSchema.safeParse(exports);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(issue => issue.message).join("; ");
    throw new Error(`${file} is not the runtime addon (${issues}): rebuild it with \`cargo build --release\``);
  }

  return parsed.data;
}
