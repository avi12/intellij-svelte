import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { filePatternsSchema, providerProperties } from "#src/pipeline/kinds/language/language-kind.js";
import type { PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";

const MAX_COLUMNS = 16;
const columnsSchema = z.number().int().min(1).max(MAX_COLUMNS);
const MAX_MARGIN = 1000;

/** What a code style entrypoint says: the files, and how they are indented. */
const codeStyleOptionsSchema = z
  .strictObject({
    filePatterns: filePatternsSchema,
    /** The columns of one indent step and of a tab character. */
    tabWidth: columnsSchema.optional(),
    /** Indent with tab characters instead of spaces. */
    useTabs: z.boolean().optional(),
    /** The columns a continued line is indented by. */
    continuationWidth: columnsSchema.optional(),
    /** The column of the editor's right margin, which Reformat Code wraps at; a formatter's `printWidth`. */
    rightMargin: z.number().int().min(1).max(MAX_MARGIN).optional()
  })
  .refine(
    ({ tabWidth, useTabs, continuationWidth, rightMargin }) =>
      [tabWidth, useTabs, continuationWidth, rightMargin].some(value => value !== undefined),
    "a code style sets at least one of tabWidth, useTabs, continuationWidth and rightMargin"
  );

/** The options of a code style entrypoint as it writes them. */
export type CodeStyleOptions = z.input<typeof codeStyleOptionsSchema>;

/** The host's indent options provider, which answers for the files a code style covers. */
export const INDENT_OPTIONS_CLASS = hostClass("formatting.HostIndentOptionsProvider");

/** The host's code style modifier, which sets the right margin of the files a code style covers. */
export const RIGHT_MARGIN_CLASS = hostClass("formatting.HostRightMarginModifier");

/** The key of `intellij-svelte.properties` the host reads the code styles from. */
export const CODE_STYLE_PROPERTY = "codeStyle";
const EXPORT_NAME = "codeStyle";

interface PlannedCodeStyle extends PlannedProvider {
  readonly indent: Omit<z.output<typeof codeStyleOptionsSchema>, "filePatterns">;
}

/** `<name>.code-style.ts`: the indentation of the files it covers; data only, nothing of it runs. */
export const codeStyleKind = {
  kind: "codeStyle",
  pattern: /^(?<name>[\w-]+)\.code-style$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: codeStyleOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, ...indent } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      indent
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : [
            element({
              name: "fileIndentOptionsProvider",
              attributes: {
                implementation: INDENT_OPTIONS_CLASS,
                // Before the IDE's guess from a file's content, which otherwise always answers first
                order: "first"
              }
            }),
            // Registered with every code style, so adding a margin later changes only what the host reads. Last, so
            // that .editorconfig answers first
            element({
              name: "codeStyleSettingsModifier",
              attributes: {
                implementation: RIGHT_MARGIN_CLASS,
                order: "last"
              }
            })
          ].flat()
  }),
  entryModule: () => ({}),
  hostProperties: planned =>
    providerProperties({
      key: CODE_STYLE_PROPERTY,
      planned,
      describe: ({ indent }) => indent
    })
} satisfies EntrypointKindDefinition<typeof codeStyleOptionsSchema, PlannedCodeStyle>;
