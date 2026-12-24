import { type BuiltIn, Support } from "./built-ins/built-in.ts";
import { NOT_A_PLUGINS } from "./built-ins/not-a-plugin.ts";
import { BUILT_INS } from "./built-ins/table.ts";
import { Decision, decisions } from "./decide.ts";
import { readFeatures } from "./features/features.ts";
import type { SyntaxFeature } from "./syntax/feature.ts";
import { SYNTAX } from "./syntax/table.ts";

export const PAGE_FILE = "docs/javascript-support.md";
const COLUMN = "|";
/** The dashes under a heading are three at least. */
const NARROWEST = 3;

function cell(text: string) {
  return text.replaceAll(COLUMN, `\\${COLUMN}`);
}

/** A table whose columns are as wide as their widest cell, as the formatter writes one. */
function table({ heads, rows }: { heads: readonly string[]; rows: readonly (readonly string[])[] }) {
  const cells = [heads, ...rows].map(row => row.map(cell));
  const widths = heads.map((_, column) => Math.max(NARROWEST, ...cells.map(row => (row[column] ?? "").length)));
  function line(row: readonly string[]) {
    return `| ${row.map((text, column) => text.padEnd(widths[column] ?? 0)).join(" | ")} |`;
  }

  const [head = [], ...body] = cells;
  return [line(head), line(widths.map(width => "-".repeat(width))), ...body.map(line)].join("\n");
}

/** What to know of a syntax feature: its note, and where something refuses it. */
function remarks({ note, typeGap }: SyntaxFeature) {
  return [note, typeGap].filter(remark => remark !== undefined).join(". ");
}

function syntaxTables() {
  return Object.entries(SYNTAX).map(([group, features]) =>
    [
      `### ${group}`,
      "",
      table({
        heads: ["Syntax", "To know"],
        rows: features.map(feature => [feature.title, remarks(feature)])
      })
    ].join("\n")
  );
}

function builtInTable(support: BuiltIn["support"]) {
  const rows = BUILT_INS.filter(builtIn => builtIn.support === support);
  const hasNotes = rows.some(({ note }) => note !== undefined);
  return table({
    heads: hasNotes ? ["Built-in", "Instead"] : ["Built-in"],
    rows: rows.map(({ title, note = "" }) => (hasNotes ? [title, note] : [title]))
  });
}

/** The page of the documentation that says what of JavaScript a plugin's code can use. */
export function supportPage() {
  const { date, sources, node, proposals, webFeatures } = readFeatures();
  const { version } = node;
  const older = decisions()
    .webFeatures.filter(({ decision }) => decision === Decision.NODE)
    .map(({ name }) => webFeatures.find(({ id }) => id === name)?.name ?? name)
    // Two underscores would be read as bold text
    .map(name => (name.includes("__") ? `\`${name}\`` : name));
  const sections = [
    `# JavaScript support

A plugin's code is written in all of finished JavaScript: ${proposals.length} finished proposals of
[TC39](${sources.proposals}) (read ${date}) and the JavaScript of \`web-features\` ${sources.webFeatures}. What follows
works in \`.ts\`, \`.js\`, \`.svelte\`, \`.svelte.ts\` and \`.svelte.js\` files, in \`dev\` and after a hot swap, in a built plugin,
where a build reads the entrypoints and the config, in tests and in the type check, unless the table says otherwise.
\`dev\` and \`build\` need Node ${version} or newer; so does what follows.

This page is generated: \`bun run gen:javascript-support\`. The sources it is made of are run on every one of those paths by
\`scripts/javascript-support/*.test.ts\`.`,
    ["## Syntax", ...syntaxTables()].join("\n\n"),
    [
      "## Built-ins",
      `### Brought along

Node ${version} lacks these. \`dev\` has them, and a built plugin brings along the ones its code names, a few hundred bytes to
a few kilobytes. A Node that has one keeps its own.`,
      builtInTable(Support.POLYFILL),
      "### Not on every Node",
      builtInTable(Support.GAP),
      `### In Node

Node ${version} and every newer one has these.`,
      builtInTable(Support.NODE),
      `And the older ones: ${older.join(", ")}.`
    ].join("\n\n"),
    [
      "## Not finished",
      `Decorators and the \`accessor\` keyword (stage 2.7), \`import defer\`, \`import source\` and \`import … with { type: "bytes" }\`
are not finished, so nothing here promises them: they can still change.`
    ].join("\n\n"),
    [
      "## Not for a plugin",
      table({
        heads: ["Feature", "Why"],
        rows: Object.entries(NOT_A_PLUGINS)
      })
    ].join("\n\n"),
    [
      "## Web pages",
      `A page of a web view runs in the IDE's browser, and is built by the Vite project it is in: what it can use is what that
browser and that build have. The dev server of pages answers \`with { type: "text" }\` as \`dev\` does, \`"json"\` with the
default export alone, and \`"css"\` with a \`CSSStyleSheet\` that an edit of the file changes in place.`
    ].join("\n\n")
  ];
  return `${sections.join("\n\n")}\n`;
}
