import { z } from "zod";

import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { markersKind } from "#src/pipeline/kinds/editor/line-markers.js";
import { completionKind } from "#src/pipeline/kinds/language/completion/completion.js";
import { filePatternsSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";

import { hoverKind } from "./hover.ts";

/** The export a `<name>.values.ts` file writes, `defineValuePictures` returns. */
export const VALUES_EXPORT = "values";

/** The kinds a values file is, each with the member of its export that is that kind's options. */
export const VALUES_FEEDS: Readonly<Record<string, string>> = {
  [hoverKind.kind]: hoverKind.exportName,
  [completionKind.kind]: completionKind.exportName,
  [markersKind.kind]: markersKind.exportName
};

const valuesOptionsSchema = z.looseObject({ filePatterns: filePatternsSchema });

/**
 * `<name>.values.ts`: a picture and a page per value of an attribute. The file is the hover, completion and gutter
 * provider of those values at once (`VALUES_FEEDS`), so this kind adds nothing of its own: the fed kinds plan it.
 */
export const valuesKind = {
  kind: "values",
  pattern: /^(?<name>[\w-]+)\.values$/u,
  indexFile: "index.ts",
  exportName: VALUES_EXPORT,
  optionsSchema: valuesOptionsSchema,
  feeds: VALUES_FEEDS,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  entryModule: () => ({})
} satisfies EntrypointKindDefinition<typeof valuesOptionsSchema, PlannedProvider>;
