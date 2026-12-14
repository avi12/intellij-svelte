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
import type { Reference } from "#src/protocol/areas/language/insight/references.js";

type ReferencesRun = (document: LanguageDocument) => MaybePromise<readonly Reference[]>;

/** What a references entrypoint says about itself: the files it finds links in, and the links of one. */
const referencesOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** The links count as uses of the CSS classes and ids they lead to, which are then not reported as unused. */
  isCssUsage: z.boolean().default(false),
  run: runSchema<ReferencesRun>()
});

/** The options of a references provider as an entrypoint writes them. */
export type ReferencesOptions = z.input<typeof referencesOptionsSchema>;

/** The host's classes: Ctrl+click, references on the elements that take contributed ones, and find usages. */
export const GOTO_DECLARATION_CLASS = hostClass("references.HostGotoDeclarationHandler");
export const REFERENCE_CONTRIBUTOR_CLASS = hostClass("references.HostReferenceContributor");
export const REFERENCES_SEARCH_CLASS = hostClass("references.HostReferencesSearch");

/** The host's classes for the other roles of a link, and for the usage types Find Usages groups declarations by. */
const NAVIGATION_CLASSES = [
  {
    name: "typeDeclarationProvider",
    implementation: hostClass("references.HostTypeDeclarationProvider")
  },
  {
    name: "definitionsScopedSearch",
    implementation: hostClass("references.HostImplementationsSearch")
  },
  {
    name: "usageTypeProvider",
    implementation: hostClass("references.HostUsageTypeProvider")
  }
];
/** Go to Super is asked of one handler per language: this one comes first for every language and hands on the rest. */
export const GOTO_SUPER_CLASS = hostClass("references.HostGotoSuperHandler");

/** The class a provider with `isCssUsage` adds, compiled only then, against the IDE's CSS plugin. */
export const CSS_USAGES_PROVIDER_CLASS = hostClass("css.HostCssUsagesProvider");
const CSS_PLUGIN = "com.intellij.css";

interface PlannedReferences extends PlannedProvider {
  readonly isCssUsage: boolean;
}

function cssPlugins(planned: readonly PlannedReferences[]) {
  return planned.some(({ isCssUsage }) => isCssUsage) ? [CSS_PLUGIN] : [];
}

/** The key of `intellij-svelte.properties` the host reads the references providers from. */
export const REFERENCES_PROPERTY = "references";
const EXPORT_NAME = "references";
const ANY_LANGUAGE = "";

/**
 * `<name>.references.ts`: stretches of text that name a file or a place in one, for navigation and find usages. A
 * link's `role` picks the navigation: Go to Declaration (the default), Implementation, Type Declaration or Super.
 */
export const referencesKind = {
  kind: "references",
  pattern: /^(?<name>[\w-]+)\.references$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: referencesOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, isCssUsage } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      isCssUsage
    };
  },
  pluginXml: planned => ({
    dependencies: cssPlugins(planned),
    extensions:
      planned.length === 0
        ? []
        : [
            ...element({
              name: "gotoDeclarationHandler",
              attributes: {
                implementation: GOTO_DECLARATION_CLASS
              }
            }),
            ...element({
              name: "psi.referenceContributor",
              attributes: {
                language: ANY_LANGUAGE,
                implementation: REFERENCE_CONTRIBUTOR_CLASS
              }
            }),
            ...element({
              name: "referencesSearch",
              attributes: {
                implementation: REFERENCES_SEARCH_CLASS
              }
            }),
            ...NAVIGATION_CLASSES.flatMap(({ name, implementation }) =>
              element({
                name,
                attributes: {
                  implementation
                }
              })
            ),
            ...element({
              name: "codeInsight.gotoSuper",
              attributes: {
                language: ANY_LANGUAGE,
                order: "first",
                implementationClass: GOTO_SUPER_CLASS
              }
            }),
            ...cssPlugins(planned).flatMap(() =>
              element({
                name: "css.classOrIdUsagesProvider",
                attributes: {
                  implementation: CSS_USAGES_PROVIDER_CLASS
                }
              })
            )
          ]
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "referencesFeature"
    }),
  bundledPlugins: cssPlugins,
  hostProperties: planned =>
    providerProperties({
      key: REFERENCES_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof referencesOptionsSchema, PlannedReferences>;
