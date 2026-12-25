import assert from "node:assert/strict";
import { test } from "node:test";

import { bundledSyntax } from "./bundled-syntax.ts";

async function bundled(code: string) {
  const read = await bundledSyntax({
    code,
    filename: "C:/todo/notes.ts",
    tsconfig: {}
  });
  return read?.code;
}

test("an import of a text names the text, whichever way it is written", async () => {
  const source = `import note from "./a.txt" with { type: "text" };
export { default as query } from './b.sql' with { 'type': 'text', };
export const page = () => import("./c.html", { with: { type: "text" } });
import data from "./d.json" with { type: "json" };
export const other = (name: string) => import(name, { with: { type: "text" } });
console.log(note, data, { type: "text" });`;
  assert.equal(
    await bundled(source),
    `import note from "./a.txt?text";
export { default as query } from "./b.sql?text";
export const page = () => import("./c.html?text");
import data from "./d.json" with { type: "json" };
export const other = (name: string) => import(name, { with: { type: "text" } });
console.log(note, data, { type: "text" });`
  );
});

test("what a module holds is disposed with the module, and its exports stay live", async () => {
  const code = await bundled("export let count: number = 0;\nusing file = open();\ncount += 1;\nexport { file };");
  assert.match(code ?? "", /try \{[\s\S]+\} finally \{/u);
  assert.match(code ?? "", /export \{ count \}/u);
  assert.doesNotMatch(code ?? "", /^\s*using /mu);
});

test("a module the bundler reads right is left as it is, and so is one that does not parse", async () => {
  for (const code of [
    "export const count = 1;",
    "export function read() {\n  using file = open();\n  return file.text;\n}",
    'export const attribute = { type: "text" };',
    'import note from "./a.txt" with { type: "text"'
  ]) {
    assert.equal(await bundled(code), undefined, code);
  }
});
