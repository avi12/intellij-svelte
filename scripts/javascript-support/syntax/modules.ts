import type { SyntaxFeature } from "./feature.ts";

/** The files the module features read, which every project that holds them has. */
export const MODULE_FILES = {
  "parts/data.json": JSON.stringify({
    title: "json",
    list: [1, 2]
  }),
  "parts/note.txt": 'a `note` with ${nothing} and "quotes"\n',
  "parts/query.sql": "select 1;\n",
  "parts/look.css": ".row { gap: 4px; }\n",
  "parts/markup.html": "<p>text</p>\n",
  "parts/values.ts": `export const one = 1;
export let live = 1;
export function raise() {
  live += 1;
}
export { one as "a name" };
export default "default";
`,
  "parts/more.ts": `export * from "./values.ts";
export * as all from "./values.ts";
export { default, one as uno } from "./values.ts";
`,
  "parts/slow.ts": `await new Promise(resolve => setTimeout(resolve, 5));
export const slow = "slow";
`,
  "parts/first.ts": `import { second } from "./second.ts";
export function first() {
  return "first";
}
export const both = () => first() + second();
`,
  "parts/second.ts": `import { first } from "./first.ts";
export const second = () => " after " + first();
`,
  // No semicolon ends a line, and what is under it starts as something a line may go on with
  "parts/unended.js": `import { one, raise } from "./values.ts"
const list = [one]
raise()
import * as all from "./values.ts"
;(raise)()
export { list }
[one].forEach(each => list.push(each + 1))
const count = list.length
String(count).split("").forEach(each => list.push(each))
export const size = all.one + count
raise()
`
} as const;

/** What reaches past the module: imports, exports, attributes and `import.meta`. */
export const MODULE_SYNTAX: readonly SyntaxFeature[] = [
  {
    title: "`import` and `export`: named, default, namespace, live, renamed by a string, circular",
    webFeatures: ["js-modules"],
    top: `import text, { one, live, raise, "a name" as odd } from "./parts/values.ts";
import * as names from "./parts/more.ts";
import { both } from "./parts/first.ts";`,
    body: `const before = live;
raise();
return [text, one, live - before, odd, names.uno, names.all.one, names.default, Object.keys(names).includes("live"), both()];`,
    expected: ["default", 1, 1, 1, 1, 1, "default", true, "first after first"]
  },
  {
    title: "`import()`, with a computed path and with options",
    proposals: ["import()"],
    body: `const name = "slow";
const [slow, again, data, installed] = await Promise.all([
  import("./parts/slow.ts"),
  import(\`./parts/\${name}.ts\`),
  import("./parts/data.json", { with: { type: "json" } }),
  import("svelte/package.json", { with: { type: "json" } })
]);
return [slow.slow, again.slow, data.default.title, installed.default.name];`,
    expected: ["slow", "slow", "json", "svelte"]
  },
  {
    title: "Import attributes",
    proposals: ["Import Attributes"],
    top: `import attributed from "./parts/data.json" with { type: "json" };
import { sep } from "node:path" with {};`,
    body: "return [attributed.title, typeof sep];",
    expected: ["json", "string"]
  },
  {
    title: '`import … with { type: "json" }`',
    proposals: ["JSON Modules"],
    webFeatures: ["json-modules"],
    top: `import data from "./parts/data.json" with { type: "json" };
export { default as again } from "./parts/data.json" with { type: "json" };`,
    componentTop: 'import data from "./parts/data.json" with { type: "json" };',
    body: "return data;",
    expected: {
      title: "json",
      list: [1, 2]
    }
  },
  {
    title: '`import … with { type: "text" }`',
    proposals: ["Import Text"],
    webFeatures: ["text-modules"],
    top: `import note from "./parts/note.txt" with { type: "text" };
import query from "./parts/query.sql" with { type: "text" };`,
    body: `const { default: page } = await import("./parts/markup.html", { with: { type: "text" } });
return [note, query, page];`,
    expected: [MODULE_FILES["parts/note.txt"], MODULE_FILES["parts/query.sql"], "<p>text</p>\n"],
    note: 'the path of an `import()` has to be written out in a built plugin; for a computed one use `import.meta.glob` with `query: "?raw"`'
  },
  {
    title: "The text of a file that is code, JSON or a stylesheet",
    proposals: ["Import Text"],
    webFeatures: ["text-modules"],
    top: `import source from "./parts/values.ts" with { type: "text" };
import settings from "./parts/data.json" with { type: "text" };
import look from "./parts/look.css" with { type: "text" };
import { one } from "./parts/values.ts";`,
    body: 'return [source.includes("export let live"), settings.startsWith("{"), look, one];',
    expected: [true, true, MODULE_FILES["parts/look.css"], 1],
    typeGap:
      "TypeScript takes it for the module, whatever the attribute says: import it with `?raw`, which means the same"
  },
  {
    title: "`import.meta`: `url`, `filename`, `dirname`, `resolve`",
    proposals: ["import.meta"],
    body: `const here = new URL(import.meta.url);
const resolved: unknown = typeof import.meta.resolve === "function" && import.meta.resolve("node:fs");
return [here.protocol, typeof import.meta.filename, typeof import.meta.dirname, resolved];`,
    expected: ["file:", "string", "string", "node:fs"],
    note: "in a built plugin they name the bundle, which is one file: find a file of the plugin through `assets/`"
  },
  {
    title: "Top-level `await`",
    proposals: ["Top-level await"],
    webFeatures: ["top-level-await"],
    top: `import { slow } from "./parts/slow.ts";
const waited = await Promise.resolve("waited");
const loaded = (await import("./parts/values.ts")).one;`,
    componentTop: `import { slow } from "./parts/slow.ts";
import { one as loaded } from "./parts/values.ts";
const waited = "waited";`,
    body: "return [slow, waited, loaded];",
    expected: ["slow", "waited", 1],
    note: "in a module; a component's script cannot wait, which is Svelte's rule: use `{#await}`. Under `dev`, as in Vite, modules imported side by side that wait do so one after the other"
  },
  {
    title: "Automatic semicolon insertion around imports, exports and imported calls",
    top: 'import { list, size } from "./parts/unended.js";',
    body: "return [list, size];",
    expected: [[1, 2, "2"], 3]
  },
  {
    title: "Hashbang comments",
    proposals: ["Hashbang Grammar"],
    webFeatures: ["hashbang-comments"],
    first: "#!/usr/bin/env node\n",
    body: 'return "ran";',
    expected: "ran"
  }
];
