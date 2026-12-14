import { z } from "zod";

import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntryModuleContribution, EntrypointSource } from "#src/pipeline/kinds/definition.js";

// What the five language-feature kinds (diagnostics, inlays, completion,
// hover, references) have in common: a provider is one file that says which
// files it covers and exports a `run` the host's questions are answered by.

/** What a provider's `run` may return: the value, or a promise of it. */
export type MaybePromise<Value> = Value | Promise<Value>;

/** The subpath of this package the generated entry imports the language features from. */
const LANGUAGE_MODULE = `${PACKAGE_NAME}/language`;

export const filePatternSchema = z
  .string()
  .regex(
    /^!?[^/\\][^\\]*$/u,
    'a file pattern writes "/" between folders and starts with no "/": *.md, src/**/*.ts, !**/node_modules/**'
  )
  .refine(
    pattern => pattern.split("{").length === pattern.split("}").length,
    "a file pattern closes every brace it opens, as in *.{ts,js}"
  );

/**
 * Globs on the file (`*.svelte`, `*.{ts,js}`, `README.*`); the host asks only about files one of them matches. A
 * pattern with no `/` matches the file's name; one with a `/` matches the end of its path from a folder on, where `*`
 * stays within a folder and `**` is any number of folders, as in `src/` `**` `/*.ts`. A pattern that starts with
 * `!` leaves out the files it matches: `["*.{svelte,ts,js}", "!*.d.ts", "!*.svelte.ts"]`.
 */
export const filePatternsSchema = z
  .array(filePatternSchema)
  .min(1, 'filePatterns names the files the provider covers, for example ["*.md"]')
  .refine(
    patterns => patterns.some(pattern => !pattern.startsWith("!")),
    'filePatterns needs a pattern that is not an exclusion: add one such as "*.ts" besides "!*.d.ts"'
  );

/**
 * The schema of a provider's `run`: the build can only check that it is a
 * function, its parameter and what it returns are checked by TypeScript.
 *
 * @returns A schema whose type is `Run`.
 */
export function runSchema<Run extends (...inputs: never[]) => unknown>() {
  return z.custom<Run>(
    value => typeof value === "function",
    "run is the function that answers for a document: run(document) { return [] }"
  );
}

/** What every language kind keeps of a provider: its name (the file's), where it is and the files it covers. */
export interface PlannedProvider {
  readonly name: string;
  readonly file: string;
  readonly filePatterns: readonly string[];
  /** Set when the provider is a member of another kind's export (a `<name>.values.ts`). */
  readonly via?: EntrypointSource;
}

/**
 * The lines a language kind adds to the generated entry: the providers, and
 * the one feature that answers the host's questions with them by name.
 *
 * @param options - The providers, the export they are read from and the feature of `intellij-svelte/language` they go to.
 * @returns Nothing when the plugin has no provider of the kind, so the feature is not bundled.
 */
export function providerEntryModule({
  planned,
  exportName,
  feature
}: {
  planned: readonly PlannedProvider[];
  exportName: string;
  feature: string;
}) {
  if (planned.length === 0) {
    return {};
  }

  function local(index: number) {
    return `${exportName}${index}`;
  }

  // A fed provider is the member of the feeding file's export: `import { values as hover0 }`, then `hover0.hover`
  function reference({ provider: { via }, index }: { provider: PlannedProvider; index: number }) {
    return via === undefined ? local(index) : `${local(index)}.${via.member}`;
  }

  const contribution: EntryModuleContribution = {
    isProvidedByDevelopment: true,
    imports: [
      ...planned.map(
        (provider, i) =>
          `import { ${exportOf({
            planned: provider,
            fallback: provider.via?.exportName ?? exportName
          })} as ${local(i)} } from ${moduleSpecifier(provider.file)};`
      ),
      `import { ${feature} } from "${LANGUAGE_MODULE}";`
    ],
    features: [
      `${feature}({ ${planned
        .map(
          (provider, i) =>
            `${JSON.stringify(provider.name)}: ${reference({
              provider,
              index: i
            })}`
        )
        .join(", ")} })`
    ]
  };
  return contribution;
}

/**
 * The one property a language kind writes for the host: its providers as
 * JSON, each with its name, its file patterns and what else the host must
 * know before it asks.
 *
 * @param options - The key, the providers and what each adds to its entry.
 * @returns Nothing when the plugin has no provider of the kind.
 */
export function providerProperties<Planned extends PlannedProvider>({
  key,
  planned,
  describe = () => ({})
}: {
  key: string;
  planned: readonly Planned[];
  describe?(provider: Planned): Readonly<Record<string, unknown>>;
}) {
  if (planned.length === 0) {
    return {};
  }

  return {
    [key]: JSON.stringify(
      planned.map(provider => ({
        provider: provider.name,
        filePatterns: provider.filePatterns,
        ...describe(provider)
      }))
    )
  };
}
