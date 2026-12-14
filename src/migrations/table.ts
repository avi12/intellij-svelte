// The renames of intellij-svelte's surface, read from `migrations.json`: the one table the framework's deprecation
// warnings and the `svelte-fw-migrate` codemod both follow, published as `intellij-svelte/migrations.json`.

import published from "intellij-svelte/migrations.json" with { type: "json" };
import { z } from "zod";

/** How a renamed option's value changes on the way: `array` wraps one value in a list, `shortcut` writes Chrome's form, `selector` splits a document selector in two keys. */
export const ValueTransform = {
  ARRAY: "array",
  SHORTCUT: "shortcut",
  SELECTOR: "selector"
} as const;

const renamesSchema = z.record(z.string(), z.string());

const kindSchema = z.object({
  /** The kind's file suffix as it is now. */
  kind: z.string(),
  /** The suffix before; `""` when the old form had none and the kind is read from the define it calls (the codemod's `UNSUFFIXED`). */
  oldSuffix: z.string().optional(),
  newSuffix: z.string().optional(),
  oldDefine: z.string().optional(),
  newDefine: z.string().optional(),
  /** Option keys of the define's object, old to new. */
  keys: renamesSchema.default({}),
  valueTransforms: z
    .array(
      z.object({
        key: z.string(),
        transform: z.enum(ValueTransform)
      })
    )
    .default([])
});

const migrationsSchema = z.object({
  framework: z.string(),
  modules: z.array(z.string()),
  exportForm: z.object({
    ts: z.string(),
    svelte: z.string()
  }),
  config: z.object({
    file: z.string(),
    oldExport: z.string()
  }),
  kinds: z.array(kindSchema),
  identifiers: renamesSchema,
  cli: z.object({
    bin: z.string(),
    commands: renamesSchema,
    scripts: renamesSchema
  }),
  shortcut: z.object({
    separator: z.string(),
    modifiers: renamesSchema,
    keys: renamesSchema
  })
});

/** The table, checked. */
export const MIGRATIONS = migrationsSchema.parse(published);

/**
 * The row of a kind, by the suffix its files have now.
 *
 * @param suffix - The suffix, such as `command`.
 * @returns The row, or nothing for a kind that was never renamed.
 */
export function kindMigration(suffix: string) {
  return MIGRATIONS.kinds.find(row => row.kind === suffix);
}

/**
 * The suffix an old one is now: `action` is `command`.
 *
 * @example
 * renamedSuffix("toolwindow"); // "panel"
 * @param suffix - A suffix as an older plugin writes it.
 * @returns The new suffix, or nothing when the suffix was never renamed.
 */
export function renamedSuffix(suffix: string) {
  return MIGRATIONS.kinds.find(row => row.oldSuffix === suffix)?.newSuffix;
}

/**
 * The suffixes a kind's files had before it was renamed.
 *
 * @example
 * oldSuffixesOf("inlay-hints"); // ["inlays"]
 * @param suffix - The suffix it has now.
 * @returns The old ones; none for a kind that was never renamed.
 */
export function oldSuffixesOf(suffix: string) {
  return MIGRATIONS.kinds.flatMap(row => {
    const isRenamedTo = row.newSuffix === suffix && row.oldSuffix !== undefined && row.oldSuffix !== "";
    return isRenamedTo ? [row.oldSuffix] : [];
  });
}
