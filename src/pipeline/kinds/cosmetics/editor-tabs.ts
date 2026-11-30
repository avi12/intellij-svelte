import { z } from "zod";

import { hostClass } from "#src/pipeline/host/host-contract.js";

import { colorSchema, fileRulesKind } from "./file-rules.ts";

/** How the editor tab of a file looks: a colour (alone, a shorthand for the background) and a tooltip. */
const editorTabSchema = z.union([
  colorSchema,
  z
    .object({
      /** The colour behind the tab, `#rrggbb` or `#rrggbbaa`; it is also the colour of the file in the project view. */
      color: colorSchema.optional(),
      /** The text of the tooltip of the tab, instead of the path of the file. */
      tooltip: z.string().min(1).optional()
    })
    .strict()
    .refine(({ color, tooltip }) => color !== undefined || tooltip !== undefined, {
      error: 'give a color, a tooltip or both: { color: "#2e7d32", tooltip: "A test" }'
    })
]);

/** What an editor tabs entrypoint exports: file-name patterns, each mapped to a colour or `{ color, tooltip }`. */
export type EditorTabsOptions = Readonly<Record<string, z.input<typeof editorTabSchema>>>;

/** The host's provider of tab colours, which looks the name of the file up in the table. */
export const EDITOR_TAB_COLOR_PROVIDER_CLASS = hostClass("cosmetics.HostEditorTabColorProvider");
/** The host's provider of tab tooltips. */
const EDITOR_TAB_TITLE_PROVIDER_CLASS = hostClass("cosmetics.HostEditorTabTitleProvider");

/** The key of `intellij-svelte.properties` the host reads the editor tabs from. */
export const EDITOR_TABS_PROPERTY = "editorTabs";

/** `<name>.tabs.ts`: the colour and tooltip of the editor tabs of the files whose name matches a pattern. */
export const editorTabsKind = fileRulesKind({
  kind: "editorTabs",
  suffix: "tabs",
  exportName: "tabs",
  property: EDITOR_TABS_PROPERTY,
  providers: {
    editorTabColorProvider: EDITOR_TAB_COLOR_PROVIDER_CLASS,
    editorTabTitleProvider: EDITOR_TAB_TITLE_PROVIDER_CLASS
  },
  ruleSchema: editorTabSchema,
  planRule: ({ rule }) => ({ row: typeof rule === "string" ? { color: rule } : rule })
});
