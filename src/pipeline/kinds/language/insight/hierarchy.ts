import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";
import type { HierarchyItem } from "#src/protocol/areas/language/insight/hierarchy.js";

type Items = MaybePromise<readonly HierarchyItem[] | null | undefined>;
type Prepare = (position: DocumentPosition) => MaybePromise<HierarchyItem | null | undefined>;
type Expand = (item: HierarchyItem) => Items;

function functionSchema<Run extends (input: never) => unknown>(name: string) {
  return z.custom<Run>(value => typeof value === "function", `${name} is a function`);
}

/** What a hierarchy entrypoint says: the files, their languages and which hierarchies it has. */
const hierarchyOptionsSchema = z
  .strictObject({
    filePatterns: filePatternsSchema,
    /** The IDE's ids of the files' languages (`TEXT`, `Markdown`, a `grammar` language's id). */
    languages: z.array(z.string().min(1)).min(1, 'languages names the IDE language ids of the files, e.g. ["TEXT"]'),
    /** The item at the caret, which is the root of the hierarchy. */
    prepare: functionSchema<Prepare>("prepare"),
    /** Type Hierarchy (Ctrl+H). */
    type: z
      .strictObject({
        supertypes: functionSchema<Expand>("type.supertypes"),
        subtypes: functionSchema<Expand>("type.subtypes")
      })
      .optional(),
    /** Call Hierarchy (Ctrl+Alt+H). */
    call: z
      .strictObject({
        incoming: functionSchema<Expand>("call.incoming"),
        outgoing: functionSchema<Expand>("call.outgoing")
      })
      .optional()
  })
  .refine(({ type, call }) => type !== undefined || call !== undefined, "a hierarchy has `type`, `call` or both");

/** The options of a hierarchy entrypoint as it writes them. */
export type HierarchyOptions = z.input<typeof hierarchyOptionsSchema>;

/** The key of `intellij-svelte.properties` the host reads the hierarchies from. */
export const HIERARCHY_PROPERTY = "hierarchy";
const EXPORT_NAME = "hierarchy";

const HierarchyKind = {
  TYPE: "type",
  CALL: "call"
} as const;

const PROVIDERS = {
  [HierarchyKind.TYPE]: {
    point: "typeHierarchyProvider",
    implementationClass: hostClass("hierarchy.HostTypeHierarchyProvider")
  },
  [HierarchyKind.CALL]: {
    point: "callHierarchyProvider",
    implementationClass: hostClass("hierarchy.HostCallHierarchyProvider")
  }
} as const;

interface PlannedHierarchy extends PlannedProvider {
  readonly languages: readonly string[];
  readonly kinds: readonly (typeof HierarchyKind)[keyof typeof HierarchyKind][];
}

/** `<name>.hierarchy.ts`: the IDE's Type Hierarchy and Call Hierarchy for the files it covers. */
export const hierarchyKind = {
  kind: "hierarchy",
  pattern: /^(?<name>[\w-]+)\.hierarchy$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: hierarchyOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const options = await readOptions();
    return {
      name,
      file,
      filePatterns: options.filePatterns,
      languages: options.languages,
      kinds: Object.values(HierarchyKind).filter(kind => options[kind] !== undefined)
    };
  },
  pluginXml: planned => ({
    extensions: Object.values(HierarchyKind).flatMap(kind => {
      const having = planned.filter(({ kinds }) => kinds.includes(kind));
      const { point, implementationClass } = PROVIDERS[kind];
      return [...new Set(having.flatMap(({ languages }) => languages))].flatMap(language =>
        element({
          name: point,
          attributes: {
            language,
            implementationClass,
            order: "first"
          }
        })
      );
    })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "hierarchyFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: HIERARCHY_PROPERTY,
      planned,
      describe: ({ languages, kinds }) => ({
        languages,
        kinds
      })
    })
} satisfies EntrypointKindDefinition<typeof hierarchyOptionsSchema, PlannedHierarchy>;
