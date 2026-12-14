import { z } from "zod";

import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { Entrypoint, EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { writtenExport } from "#src/pipeline/kinds/export-form.js";
import { planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { settingsSurface } from "#src/pipeline/kinds/views/settings.js";
import { pascalCase } from "#src/shims/kotlin.js";

import { modelClass, modelHostFiles, modelProperties, registration } from "./data-kind.ts";
import type { PlannedModelEntry } from "./data-kind.ts";

/** The key of `intellij-svelte.properties` that says what every facet is. */
export const FACETS_PROPERTY = "facets";

const facetSchema = z.strictObject({
  name: z.string().min(1),
  detect: z
    .string()
    .regex(/^[^/\\*?]+$/u, 'detect is one file name, like "deno.json": no folders and no wildcards')
    .optional(),
  icon: z.string().min(1).optional(),
  settings: z.string().min(1).optional()
});

/** What a facet says of itself. */
export interface FacetOptions {
  /** The name the IDE shows the facet under: `"Deno"`. */
  name: string;
  /** A file name that marks a module of this kind: the IDE then offers to add the facet to it. */
  detect?: string;
  /** An icon of the IDE (`"AllIcons.Nodes.Module"`) or an `.svg`/`.png` file of the project. */
  icon?: string;
  /** The name of a `<name>.settings.svelte` entrypoint to show as the facet's tab. */
  settings?: string;
}

type PlannedFacet = PlannedModelEntry & {
  readonly entry: string;
  readonly title: string;
  readonly detect: string | undefined;
  readonly surface: string | undefined;
};

const TYPE_CLASS = hostClass("facets.HostFacetType");
const DETECTOR_CLASS = hostClass("facets.HostFrameworkDetector");

function detectorName(className: string) {
  return `${className}Detector`;
}

/** Fails when a facet names a settings page the plugin does not have. */
export async function checkFacetSettings({
  entrypoints,
  exportsOf
}: {
  entrypoints: readonly Entrypoint[];
  exportsOf: (file: string) => Promise<Record<string, unknown>>;
}) {
  const pages = entrypoints.filter(({ kind }) => kind === "settings").map(({ name }) => name);
  for (const { kind, file } of entrypoints) {
    if (kind !== "facet") {
      continue;
    }

    const exported = await exportsOf(file);
    const written = writtenExport({
      file,
      names: new Set(Object.keys(exported)),
      oldExport: "facet"
    });
    const settings = facetSchema.safeParse(exported[written]).data?.settings;
    const isMissing = settings !== undefined && !pages.includes(settings);
    if (isMissing) {
      throw new Error(`${file}: settings is "${settings}", but there is no ${settings}.settings.svelte entrypoint`);
    }
  }
}

/**
 * `<name>.facet.ts`: a facet a module can have (`facetType`), and, with `detect`, the IDE's "framework detected" offer
 * to add it (`framework.detector`).
 */
export const facetKind = {
  kind: "facet",
  pattern: /^(?<name>[\w-]+)\.facet$/u,
  indexFile: "index.ts",
  exportName: "facet",
  optionsSchema: facetSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { name: title, detect, icon, settings } = await readOptions();
    return {
      name,
      entry: name,
      title,
      detect,
      surface: settings === undefined ? undefined : settingsSurface(settings),
      file,
      id: `${config.manifest.id}.${name}`,
      className: `${pascalCase(name)}FacetType`,
      ...planIcon({
        icon,
        name,
        file
      })
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ className, detect }) => [
      ...registration({
        point: "facetType",
        className
      }),
      ...(detect === undefined
        ? []
        : registration({
            point: "framework.detector",
            className: detectorName(className)
          }))
    ])
  }),
  entryModule: () => ({}),
  hostProperties: planned =>
    modelProperties({
      key: FACETS_PROPERTY,
      entries: planned.map(({ entry, title, icon, surface }) => ({
        provider: entry,
        title,
        icon,
        surface
      }))
    }),
  hostFiles: planned =>
    modelHostFiles({
      planned,
      classesOf: ({ className, id, entry, detect }) => [
        modelClass({
          className,
          base: TYPE_CLASS,
          values: [id, entry]
        }),
        // The file name is part of the class: the IDE reads it once, so an edit has to make a new class
        ...(detect === undefined
          ? []
          : [
              modelClass({
                className: detectorName(className),
                base: DETECTOR_CLASS,
                values: [id, detect]
              })
            ])
      ]
    })
} satisfies EntrypointKindDefinition<typeof facetSchema, PlannedFacet>;
