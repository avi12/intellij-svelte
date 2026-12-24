import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { compileSvelte, type SvelteCompiler } from "#src/vite/compile.js";
import { readUsing } from "#src/vite/javascript/using.js";

// Compiles `using` with the Svelte of a folder, wherever a component may hold it. Argument: the `svelte` folder.

const [folder = ""] = process.argv.slice(2);
const { href } = pathToFileURL(path.join(folder, "src", "compiler", "index.js"));
const compilerSchema = z.custom<SvelteCompiler>(value => typeof value === "object" && value !== null);

readUsing(href);
const compiler = compilerSchema.parse(await import(href));
const FUNCTION = `() => {
  using held = open();
  for (using each of [open()]) each.name;
  return async () => {
    await using later = open();
  };
}`;
const sources = {
  "Plain.svelte": `<script module>using shared = open();</script><script>const run = ${FUNCTION};</script><p title={(${FUNCTION})()}>{run}</p>`,
  "Typed.svelte": `<script module lang="ts">using shared: Disposable = open();</script><script lang="ts">const run = ${FUNCTION};</script><p title={(${FUNCTION})()}>{run}</p>`,
  "rune.svelte.js": `export const run = ${FUNCTION};`,
  "rune.svelte.ts": `export const run = ${FUNCTION}; for (using each: Disposable = open(); ; ) break;`
};
for (const [filename, source] of Object.entries(sources)) {
  const code = compileSvelte({
    filename,
    source,
    compiler
  });
  const isKept = code.includes("using held =") && code.includes("await using later =");
  if (!isKept) {
    throw new Error(`${filename} lost its \`using\`:\n${code}`);
  }
}
