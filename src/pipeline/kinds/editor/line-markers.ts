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
import type { LineMarker } from "#src/protocol/areas/editor/markers/line-markers.js";
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";

type MarkersRun = (document: LanguageDocument) => MaybePromise<readonly LineMarker[] | null | undefined>;

/** What a line markers entrypoint says about itself: the files it marks, and the icons of one. */
const markersOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<MarkersRun>()
});

/** The options of a line markers provider as an entrypoint writes them. */
export type MarkersOptions = z.input<typeof markersOptionsSchema>;

/** The host's line marker provider, which asks every provider that covers the file. */
export const LINE_MARKER_PROVIDER_CLASS = hostClass("markers.HostLineMarkerProvider");

/** The key of `intellij-svelte.properties` the host reads the line marker providers from. */
export const MARKERS_PROPERTY = "markers";
const EXPORT_NAME = "markers";
const ANY_LANGUAGE = "";

/** `<name>.markers.ts`: icons in the gutter beside lines, each with where a click leads. */
export const markersKind = {
  kind: "markers",
  pattern: /^(?<name>[\w-]+)\.markers$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: markersOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "codeInsight.lineMarkerProvider",
            attributes: {
              language: ANY_LANGUAGE,
              implementationClass: LINE_MARKER_PROVIDER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "markersFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: MARKERS_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof markersOptionsSchema, PlannedProvider>;
