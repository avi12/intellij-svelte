import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { z } from "zod";

/** How a value-transform row rewrites an option's value */
export const TRANSFORM = {
  /** A single value becomes a one-element array literal; an array literal stays */
  ARRAY: "array",
  /** IntelliJ keystroke strings (`"control alt C"`) become Chrome's form (`"Ctrl+Alt+C"`) */
  SHORTCUT: "shortcut",
  /** A document selector (`"svelte"`, `{ language }`, `{ pattern }` or an array of those) splits into two keys */
  SELECTOR: "selector"
} as const;

/**
 * A kind row's `oldSuffix` when the old form carried no kind in its name (`greet.ts`, `greet/index.ts`): the kind is
 * read from the define the module calls (`oldDefine` or `newDefine`), and the file takes `newSuffix`
 */
export const UNSUFFIXED = "";

const RENAMES = z.record(z.string(), z.string()).default({});

/** One entrypoint kind: its file suffix, its define function and its option keys, before and after */
const KIND = z.object({
  kind: z.string(),
  /** The suffix before; `""` (`UNSUFFIXED`) when the old form had none and the kind is read from the define */
  oldSuffix: z.string().optional(),
  newSuffix: z.string().optional(),
  oldDefine: z.string().optional(),
  newDefine: z.string().optional(),
  /** Top-level option keys of the define call's first argument, old to new */
  keys: RENAMES,
  /** Run after `keys`, on the new key's value */
  valueTransforms: z
    .array(
      z.object({
        key: z.string(),
        transform: z.enum([TRANSFORM.ARRAY, TRANSFORM.SHORTCUT, TRANSFORM.SELECTOR]),
        /** `selector` only: the new key that takes the language ids */
        languages: z.string().optional(),
        /** `selector` only: the new key that takes the file patterns */
        patterns: z.string().optional()
      })
    )
    .default([])
});

/**
 * The schema of a framework's `migrations.json`, the single source the codemod and the framework's own deprecation
 * warnings both read. A framework adds support by publishing this file as `<package>/migrations.json` (a
 * `package.json` export) and a row in `FRAMEWORKS`. intellij-svelte's `src/migrations/migrations.json` is the
 * reference
 */
export const MIGRATIONS = z.object({
  /** The package name, also the prefix of every module specifier the define functions come from */
  framework: z.string(),
  /** The modules whose named imports are renamed by `kinds[].oldDefine` and `identifiers` */
  modules: z.array(z.string()),
  /**
   * Whole module specifiers that moved, old to new (the hook for `<fw>/entrypoint` -> `<fw>/entrypoints`). An
   * import that has to be split between two modules is not expressible here and is reported by hand
   */
  moduleRenames: RENAMES,
  /** How an entrypoint exports its define call: `default` in a `.ts` file, a named const in a `.svelte` module script */
  exportForm: z.object({
    ts: z.literal("default"),
    svelte: z.string()
  }),
  /** The app's config file and the const it exported before `export default` */
  config: z.object({
    file: z.string(),
    oldExport: z.string(),
    /** The define function the config calls */
    define: z.string().default("defineConfig"),
    /** Top-level config keys that moved to a nested path of the define's first object literal */
    keyMoves: z
      .array(
        z.object({
          from: z.string(),
          /** A dotted path: `dev.server.port` */
          to: z.string()
        })
      )
      .default([])
  }),
  kinds: z.array(KIND),
  /** Enums and types imported from `modules`, old name to new */
  identifiers: RENAMES,
  /** CLI verbs in package.json scripts; `scripts` applies only in the run that migrated the config */
  cli: z.object({
    bin: z.string(),
    commands: RENAMES,
    scripts: RENAMES
  }),
  /** Chrome form token (key) to IntelliJ token (value); the first key of a value wins when read backwards */
  shortcut: z.object({
    separator: z.string(),
    modifiers: RENAMES,
    keys: RENAMES
  })
});

export type Migrations = z.infer<typeof MIGRATIONS>;

export type Kind = Migrations["kinds"][number];

export type ValueTransformRow = Kind["valueTransforms"][number];

/**
 * Loads a framework's table: `--table` when given, else `<package>/migrations.json` resolved from the app
 * @example
 * const table = loadTable({ appDirectory: "examples/hello", packageName: "intellij-svelte" });
 * console.log(table.kinds.length);
 */
export function loadTable({
  appDirectory,
  packageName,
  tablePath
}: {
  appDirectory: string;
  packageName: string;
  tablePath?: string | undefined;
}) {
  const file =
    tablePath ??
    resolveTable({
      appDirectory,
      packageName
    });
  if (!file || !existsSync(file)) {
    throw new Error(
      `${packageName} publishes no migrations.json: add ${packageName}/migrations.json (a "./migrations.json" export in its package.json) following intellij-svelte's schema (src/migrations/migrations.json, validated by tooling/svelte-fw-migrate/src/table/schema.ts), or pass --table <file>`
    );
  }

  const parsed = MIGRATIONS.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) {
    throw new Error(`${file} does not match the migrations schema: ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
}

/** Resolves `<package>/migrations.json` the way the app itself would import it */
function resolveTable({ appDirectory, packageName }: { appDirectory: string; packageName: string }) {
  try {
    return createRequire(path.resolve(appDirectory, "package.json")).resolve(`${packageName}/migrations.json`);
  } catch {
    return undefined;
  }
}
