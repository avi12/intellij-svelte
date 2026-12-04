/**
 * The text of `generated/icon-names.ts`: the icon names of an IDE build as a list and as a union type.
 *
 * @param options - The build number the names come from, and the names.
 * @returns The file's text.
 */
export function renderIconNames({ build, names }: { build: string; names: readonly string[] }) {
  const lines = names.map(name => `  ${JSON.stringify(name)}`).join(",\n");
  return [
    `// Generated from the icon catalogue of ${build}. Do not edit: run \`bun run gen:icons\`.`,
    `// ${names.length} icons the IDE names in code.`,
    `/** Every icon the IDE names in code. */\nexport const ICON_NAMES = [\n${lines}\n] as const;`,
    "",
    "/** An icon of the IDE, named as code names it: `AllIcons.Actions.Copy`. */",
    "export type IconName = (typeof ICON_NAMES)[number];",
    ""
  ].join("\n");
}
