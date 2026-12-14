import path from "node:path";

import { z } from "zod";

import { isChromeShortcut } from "./shortcut.ts";
import { kindMigration, renamedSuffix, ValueTransform } from "./table.ts";
import { warnRename } from "./warn.ts";

const optionsSchema = z.record(z.string(), z.unknown());
const INDEX_FILE = /^index\.[a-z]+$/u;

/**
 * The suffix of an entrypoint's file as it is now, whether the file has the old one or the new:
 * `greet.action.ts` and `greet.command/index.ts` are both `command`.
 *
 * @example
 * entrypointSuffix("/p/entrypoints/todo.toolwindow.svelte"); // "panel"
 * @param file - The entrypoint's file.
 * @returns The suffix, or nothing for a singleton such as `background.ts`.
 */
function entrypointSuffix(file: string) {
  const base = path.basename(file);
  const named = INDEX_FILE.test(base) ? path.basename(path.dirname(file)) : base.slice(0, -path.extname(base).length);
  const dot = named.indexOf(".");
  if (dot === -1) {
    return undefined;
  }

  const suffix = named.slice(dot + 1);
  return renamedSuffix(suffix) ?? suffix;
}

// A shortcut is one, a list, or a list per keymap
function shortcutsOf(value: unknown) {
  const lists =
    typeof value === "string" || Array.isArray(value)
      ? [value]
      : Object.values(optionsSchema.safeParse(value).data ?? {});
  return lists.flat().filter(item => typeof item === "string");
}

function transformed({ value, transform, isRenamed }: { value: unknown; transform: string; isRenamed: boolean }) {
  const isWrapped = transform === ValueTransform.ARRAY && isRenamed && !Array.isArray(value);
  return isWrapped ? [value] : value;
}

/**
 * An entrypoint's options with the option keys an older plugin wrote under their new names (`text` is `title`),
 * each rename said once; options with none of them are returned as they are.
 *
 * @example
 * migrateOptions({ file, options: { text: "Copy", run } }); // { title: "Copy", run }, warning "rename text to title"
 * @param options - The entrypoint's file, whose suffix picks the row of the table, and its options.
 * @returns The options under the names the kind's schema reads.
 */
export function migrateOptions({ file, options }: { file: string; options: unknown }) {
  const suffix = entrypointSuffix(file);
  const row = suffix === undefined ? undefined : kindMigration(suffix);
  const record = optionsSchema.safeParse(options).data;
  if (row === undefined || record === undefined) {
    return options;
  }

  const migrated: Record<string, unknown> = { ...record };
  const renamed = new Set<string>();
  for (const [from, to] of Object.entries(row.keys)) {
    if (Object.hasOwn(migrated, from)) {
      warnRename({
        file,
        from,
        to
      });
      migrated[to] = migrated[from];
      delete migrated[from];
      renamed.add(to);
    }
  }

  for (const { key, transform } of row.valueTransforms) {
    if (!Object.hasOwn(migrated, key)) {
      continue;
    }

    migrated[key] = transformed({
      value: migrated[key],
      transform,
      isRenamed: renamed.has(key)
    });
    const isOldShortcut =
      transform === ValueTransform.SHORTCUT &&
      !shortcutsOf(migrated[key]).every(shortcut => isChromeShortcut(shortcut));
    if (isOldShortcut) {
      warnRename({
        file,
        from: "the shortcut",
        to: 'Chrome\'s form, such as "Ctrl+Alt+C"'
      });
    }
  }

  return migrated;
}
