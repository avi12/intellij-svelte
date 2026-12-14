import { z } from "zod";

import type { ResolvedConfig } from "#src/entrypoints/options.js";
import type { ExtensionPointDeclaration } from "#src/manifest/declarative.js";
import { migrateOptions } from "#src/migrations/options.js";

import { writtenExport } from "./export-form.ts";
import { exportedNames } from "./exported-names.ts";

/** A file the build found in the entrypoints folder, by what its name says it is. */
export interface Entrypoint {
  /** The `kind` of the `EntrypointKindDefinition` whose pattern matched. */
  readonly kind: string;
  readonly name: string;
  readonly file: string;
  /** Set when another kind's file feeds this kind: the export to read and the member of it that is this kind's options. */
  readonly via?: EntrypointSource;
}

/** Where a fed entrypoint's options are: `exports[exportName][member]` of the feeding file. */
export interface EntrypointSource {
  readonly exportName: string;
  readonly member: string;
}

/** Registrations outside the platform's namespace: of a point another bundled plugin declares, or one named after it. */
export interface PointExtension {
  /** The bundled plugin that declares the point, which they register behind; none for the platform's own. */
  readonly plugin?: string | undefined;
  /** The `defaultExtensionNs` of the block. */
  readonly namespace: string;
  /** Children of that block. */
  readonly xml: readonly string[];
}

/** The lines a kind adds to `plugin.xml`, already rendered (see `element` in `xml.ts`). */
export interface PluginXmlContribution {
  /** Children of `<extensions defaultExtensionNs="com.intellij">`. */
  readonly extensions?: readonly string[];

  readonly pointExtensions?: readonly PointExtension[];

  /** Extension points of the plugin's own, declared beside `declarative.extensionPoints`. */
  readonly extensionPoints?: readonly ExtensionPointDeclaration[];

  /** Children of `<actions>`; the element is written only when some kind adds to it. */
  readonly actions?: readonly string[];

  /** Ids of IDE plugins or modules the descriptor must depend on, each declared once. */
  readonly dependencies?: readonly string[];

  /**
   * Content modules of the IDE whose classes the plugin's extend (`<dependencies><module name>`), such as
   * `intellij.platform.searchEverywhere`: they have class loaders of their own, which no `<depends>` reaches.
   */
  readonly modules?: readonly string[];
}

/**
 * A file a kind adds to the host project: its text, or a file of the plugin's project to copy (relative to the
 * project folder; `namedBy` is the entrypoint that asked for it, for the error when it is missing).
 */
export type HostFile =
  | {
      readonly content: string;
    }
  | {
      readonly copyFrom: string;
      readonly namedBy: string;

      /** A file that may be missing: it is skipped then, instead of failing the build (a `_dark` icon). */
      readonly isOptional?: boolean;
    };

/** The lines a kind adds to the generated entry module. */
export interface EntryModuleContribution {
  /** Under `dev`, the imports and features are left out of the entry: `providers.js` swaps these in. */
  readonly isProvidedByDevelopment?: boolean;

  /** Whole `import` statements: the entrypoint files, and the features they need. */
  readonly imports?: readonly string[];

  /** Members of the object `runPlugin` is called with, as source (`actions: { ... }`). */
  readonly definition?: readonly string[];

  /** Expressions of `PluginFeature`s, as source; they become the `features` member. */
  readonly features?: readonly string[];

  /** Under `dev`, the statements that put an edited entrypoint into the running plugin, leaving the others alone. */
  readonly hotUpdates?: readonly string[];
}

/**
 * One kind of entrypoint, whole: how its files are named, what they export,
 * and everything the build makes of them. `Planned` is what the kind keeps of
 * one entrypoint; the four contributions are made from all of them together,
 * and are asked for even when there are none.
 */
export interface EntrypointKindDefinition<Schema extends z.ZodType, Planned> {
  /** The name of the kind: what `Entrypoint.kind` and `KindPlan.kind` carry. */
  readonly kind: string;

  /** Matches the file name without its extension (and so the folder name too); the group `name` is the entrypoint's name. */
  readonly pattern: RegExp;

  /** The file a folder of this kind holds; its extension is the extension a single file has. */
  readonly indexFile: string;

  /**
   * The export a file wrote its options as before `export default` (`.ts`) and `export const entrypoint` (`.svelte`),
   * read for one minor version; the export a file has is what the build reads and the generated entry imports.
   */
  readonly exportName: string;

  /** What that export must be; `readOptions` loads the file and parses the export with it. */
  readonly optionsSchema: Schema;

  /**
   * The kinds one file of this kind also is, each with the member of the export that is that kind's options: a
   * `<name>.values.ts` is a hover, a completion and a markers provider at once. Those kinds plan it as their own.
   */
  readonly feeds?: Readonly<Record<string, string>>;

  /** Turns one entrypoint into what the contributions need; a kind the build needs no options of does not read them. */
  plan(context: {
    entrypoint: Entrypoint;
    config: ResolvedConfig;
    readOptions(): Promise<z.output<Schema>>;
  }): Planned | Promise<Planned>;
  pluginXml?(planned: readonly Planned[]): PluginXmlContribution;
  entryModule(planned: readonly Planned[]): EntryModuleContribution;

  /** Keys and values for `intellij-svelte.properties`, which the host reads (file patterns, say). */
  hostProperties?(planned: readonly Planned[]): Readonly<Record<string, string>>;

  /** Files for the host project, by their path inside it with forward slashes (an icon, a generated class). */
  hostFiles?(planned: readonly Planned[]): Readonly<Record<string, HostFile>>;

  /** Ids of bundled plugins the host's classes for this kind compile against. */
  bundledPlugins?(planned: readonly Planned[]): readonly string[];

  /** The surface a development run should open, when this kind has one to show. */
  devOpenHint?(planned: readonly Planned[]): string | undefined;
}

/** Everything one kind adds to a build. */
export interface KindPlan {
  readonly kind: string;
  readonly pluginXml: PluginXmlContribution;
  readonly entryModule: EntryModuleContribution;
  readonly hostProperties: Readonly<Record<string, string>>;
  readonly hostFiles: Readonly<Record<string, HostFile>>;
  readonly bundledPlugins: readonly string[];
  readonly devOpenHint: string | undefined;
}

/** A kind as the pipeline uses it: `KINDS` holds these, whatever each kind plans. */
export interface EntrypointKind<Planned = never> {
  readonly kind: string;
  readonly pattern: RegExp;
  readonly indexFile: string;
  readonly exportName: string;
  readonly feeds: Readonly<Record<string, string>>;

  /** Plans every entrypoint of this kind and gathers what they add to the build. */
  plan(context: {
    entrypoints: readonly Entrypoint[];
    config: ResolvedConfig;
    exportsOf(file: string): Promise<Readonly<Record<string, unknown>>>;
  }): Promise<KindPlan>;

  /** What already-planned entrypoints add to the build. */
  contribute(planned: readonly Planned[]): KindPlan;
}

/**
 * The provider name a fed kind gives a file of a feeding kind: `stretch.values.ts` is the hover provider
 * `stretch-values`, so it never takes the name of a `stretch.hover.ts`.
 *
 * @example
 * fedProviderName({ name: "stretch", kind: "values" }); // "stretch-values"
 * @param entrypoint - The feeding file's entrypoint name and kind.
 * @returns The provider name.
 */
export function fedProviderName({ name, kind }: { name: string; kind: string }) {
  return `${name}-${kind}`;
}

/** How an entrypoint's file is written in the generated entry: a quoted specifier with forward slashes. */
export function moduleSpecifier(file: string) {
  return JSON.stringify(file.replaceAll("\\", "/"));
}

const plannedExportSchema = z.object({ exportName: z.string() });

/**
 * The export the generated entry imports a planned entrypoint's options from: the one its file has (`default`,
 * `entrypoint`, or the old name of the kind), which `bindKind` keeps on every entrypoint it plans.
 *
 * @example
 * `import { ${exportOf({ planned, fallback: EXPORT_NAME })} as action0 } from ${moduleSpecifier(planned.file)};`
 * @param options - The planned entrypoint, and the kind's old export for one planned by hand.
 * @returns The export's name.
 */
export function exportOf({ planned, fallback }: { planned: unknown; fallback: string }) {
  return plannedExportSchema.safeParse(planned).data?.exportName ?? fallback;
}

const exportedObjectSchema = z.record(z.string(), z.unknown());

// The member of an export that is a fed kind's options; anything but an object has none
function memberOf({ value, member }: { value: unknown; member: string }) {
  return exportedObjectSchema.safeParse(value).data?.[member];
}

/**
 * Makes a kind's definition usable by the pipeline without its types: the
 * options are read and checked here, so `plan` gets what its schema parses.
 *
 * @param definition - The kind.
 * @returns The kind, as `KINDS` lists it.
 */
export function bindKind<Schema extends z.ZodType, Planned>(definition: EntrypointKindDefinition<Schema, Planned>) {
  const { kind, pattern, indexFile, exportName, optionsSchema, feeds = {} } = definition;

  function contribute(planned: readonly Planned[]) {
    const plan: KindPlan = {
      kind,
      pluginXml: definition.pluginXml?.(planned) ?? {},
      entryModule: definition.entryModule(planned),
      hostProperties: definition.hostProperties?.(planned) ?? {},
      hostFiles: definition.hostFiles?.(planned) ?? {},
      bundledPlugins: definition.bundledPlugins?.(planned) ?? [],
      devOpenHint: definition.devOpenHint?.(planned)
    };
    return plan;
  }

  const bound: EntrypointKind<Planned> = {
    kind,
    pattern,
    indexFile,
    exportName,
    feeds,
    contribute,
    async plan({ entrypoints, config, exportsOf }) {
      const planned = await Promise.all(
        entrypoints.map(async entrypoint => {
          const { via, file } = entrypoint;
          const written = writtenExport({
            file,
            names: exportedNames(file),
            oldExport: via?.exportName ?? exportName
          });
          const one = await definition.plan({
            entrypoint,
            config,
            async readOptions() {
              // The module as it runs has the last word: a file the source scan could not read still has its options
              const exports = await exportsOf(file);
              const exported =
                exports[
                  writtenExport({
                    file,
                    names: new Set(Object.keys(exports)),
                    oldExport: via?.exportName ?? exportName
                  })
                ];
              const options = migrateOptions({
                file,
                options:
                  via === undefined
                    ? exported
                    : memberOf({
                        value: exported,
                        member: via.member
                      })
              });
              const parsed = optionsSchema.safeParse(options);
              if (!parsed.success) {
                throw new Error(`${entrypoint.file}: ${z.prettifyError(parsed.error)}`);
              }

              return parsed.data;
            }
          });
          // Each keeps the export its file has, and a fed provider where its options are in it, for the generated entry
          return Object.assign(
            {},
            one,
            via === undefined
              ? { exportName: written }
              : {
                  exportName: written,
                  via: {
                    ...via,
                    exportName: written
                  }
                }
          );
        })
      );
      return contribute(planned);
    }
  };
  return bound;
}
