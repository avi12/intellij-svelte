import { z } from "zod";

import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { markersKind } from "#src/pipeline/kinds/editor/line-markers.js";
import { completionKind } from "#src/pipeline/kinds/language/completion/completion.js";
import { filePatternsSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";

import { diagnosticsKind } from "./diagnostics.ts";
import { hoverKind } from "./hover.ts";
import { inlaysKind } from "./inlays.ts";

/** The export a `<name>.css-properties.ts` file writes, `defineCssProperties` returns. */
export const CSS_PROPERTIES_EXPORT = "cssProperties";

/** The kinds a custom properties file is, each with the member of its export that is that kind's options. */
export const CSS_PROPERTIES_FEEDS: Readonly<Record<string, string>> = Object.fromEntries(
  [completionKind, diagnosticsKind, markersKind, hoverKind, inlaysKind].map(({ kind, exportName }) => [
    kind,
    exportName
  ])
);

const cssPropertiesOptionsSchema = z.looseObject({ filePatterns: filePatternsSchema });

/**
 * `<name>.css-properties.ts`: the custom properties a plugin defines, with the type and value of each. The file is
 * the completion, diagnostics, gutter, hover and inlay provider of every `var()` of them at once
 * (`CSS_PROPERTIES_FEEDS`), so this kind adds nothing of its own: the fed kinds plan it.
 */
export const cssPropertiesKind = {
  kind: "css-properties",
  pattern: /^(?<name>[\w-]+)\.css-properties$/u,
  indexFile: "index.ts",
  exportName: CSS_PROPERTIES_EXPORT,
  optionsSchema: cssPropertiesOptionsSchema,
  feeds: CSS_PROPERTIES_FEEDS,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  entryModule: () => ({})
} satisfies EntrypointKindDefinition<typeof cssPropertiesOptionsSchema, PlannedProvider>;
