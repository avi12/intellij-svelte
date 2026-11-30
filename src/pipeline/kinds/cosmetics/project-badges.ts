import { z } from "zod";

import { hostClass } from "#src/pipeline/host/host-contract.js";

import { colorSchema, fileRulesKind } from "./file-rules.ts";

/** A badge after the name of a file in the project view: its text (alone, in the default colour) and colour. */
const projectBadgeSchema = z.union([
  z.string().min(1),
  z
    .object({
      /** The text after the name, such as `test` or `generated`. */
      text: z.string().min(1),
      /** The colour of the text, `#rrggbb` or `#rrggbbaa`; the grey of the location text when left out. */
      color: colorSchema.optional()
    })
    .strict()
]);

/** What a project badges entrypoint exports: file-name patterns, each mapped to a text or `{ text, color }`. */
export type ProjectBadgesOptions = Readonly<Record<string, z.input<typeof projectBadgeSchema>>>;

/** The host's decorator of the project view's nodes, which looks the name of the file up in the table. */
const PROJECT_VIEW_DECORATOR_CLASS = hostClass("cosmetics.HostProjectViewDecorator");

/** The key of `intellij-svelte.properties` the host reads the project badges from. */
export const PROJECT_BADGES_PROPERTY = "projectBadges";

/** `<name>.badges.ts`: a short text after the name of the files and folders in the project view that match a pattern. */
export const projectBadgesKind = fileRulesKind({
  kind: "projectBadges",
  suffix: "badges",
  exportName: "badges",
  property: PROJECT_BADGES_PROPERTY,
  providers: {
    projectViewNodeDecorator: PROJECT_VIEW_DECORATOR_CLASS
  },
  ruleSchema: projectBadgeSchema,
  planRule: ({ rule }) => ({ row: typeof rule === "string" ? { text: rule } : rule })
});
