import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties,
  runSchema
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";
import type { DocumentSymbol } from "#src/protocol/areas/navigation/document-symbols.js";

type StructureRun = (document: LanguageDocument) => MaybePromise<readonly DocumentSymbol[]>;

/** The IDE's ids of plain text and of files a TextMate grammar highlights: what a plugin's own file types are. */
const DEFAULT_LANGUAGES = ["TEXT", "textmate"];

/** What a structure entrypoint says about itself: its files and the outline of one. */
const structureOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /**
   * The IDE's ids of the languages of those files (`Markdown`, `JSON`), which the Structure tool window finds an
   * outline by, and its breadcrumbs appear by. Left out, plain text and TextMate files.
   */
  languages: z
    .array(z.string().min(1))
    .min(1, 'languages names the IDE\'s ids of the languages of the files, for example ["Markdown"]')
    .default(DEFAULT_LANGUAGES),
  run: runSchema<StructureRun>()
});

/** The options of a structure provider as an entrypoint writes them. */
export type StructureOptions = z.input<typeof structureOptionsSchema>;

/** The host's classes: the Structure tool window's model, and the breadcrumbs under the editor. */
export const STRUCTURE_FACTORY_CLASS = hostClass("structure.HostStructureViewFactory");
export const BREADCRUMBS_CLASS = hostClass("structure.HostBreadcrumbsCollector");
/** The IDE shows breadcrumbs only for a language some provider names; this one only names them. */
export const BREADCRUMB_LANGUAGES_CLASS = hostClass("structure.HostBreadcrumbLanguages");

/** The key of `intellij-svelte.properties` the host reads the structure providers from. */
export const STRUCTURE_PROPERTY = "structure";
const EXPORT_NAME = "structure";
/** Asked before the language's own outline and breadcrumbs; the host hands files it does not cover back to them. */
const BEFORE_OTHERS = "first";
const AFTER_OTHERS = "last";

interface PlannedStructure extends PlannedProvider {
  readonly languages: readonly string[];
}

function extensionsOf(planned: readonly PlannedStructure[]) {
  const languages = [...new Set(planned.flatMap(provider => provider.languages))];
  return [
    ...languages.flatMap(language =>
      element({
        name: "lang.psiStructureViewFactory",
        attributes: {
          language,
          implementationClass: STRUCTURE_FACTORY_CLASS,
          order: BEFORE_OTHERS
        }
      })
    ),
    ...element({
      name: "fileBreadcrumbsCollector",
      attributes: {
        implementation: BREADCRUMBS_CLASS,
        order: BEFORE_OTHERS
      }
    }),
    ...element({
      name: "breadcrumbsInfoProvider",
      attributes: {
        implementation: BREADCRUMB_LANGUAGES_CLASS,
        order: AFTER_OTHERS
      }
    })
  ];
}

/** `<name>.structure.ts`: the outline of a document, for the Structure tool window and the breadcrumbs. */
export const structureKind = {
  kind: "structure",
  pattern: /^(?<name>[\w-]+)\.structure$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: structureOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, languages } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      languages
    };
  },
  pluginXml: planned => ({
    extensions: planned.length === 0 ? [] : extensionsOf(planned)
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "structureFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: STRUCTURE_PROPERTY,
      planned,
      describe: ({ languages }) => ({ languages })
    })
} satisfies EntrypointKindDefinition<typeof structureOptionsSchema, PlannedStructure>;
