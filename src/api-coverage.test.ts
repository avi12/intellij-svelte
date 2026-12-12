import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

import { describe, Kind } from "#scripts/api-doc/describe.ts";
import { documentedNames } from "#scripts/api-doc/documented.ts";
import { guideFiles } from "#scripts/api-doc/guides.ts";
import { readPublicApi } from "#scripts/api-doc/model.ts";
import { sectionsOf, specifierOf } from "#scripts/api-doc/render.ts";
import { BRIDGE_TYPES_ENTRY } from "#scripts/api-doc/sections.ts";

// API.md is what a coding agent reads: it covers every export of every subpath, as the TypeScript compiler
// enumerates them from the built package (so `bun run build` comes first).

const api = readPublicApi();
const document = readFileSync("API.md", "utf8");
const chapters = new Map(
  document.split(/^## /mu).map(chapter => [chapter.slice(0, chapter.indexOf("\n")).trim(), chapter])
);

function chapterOf({ specifier, isInternal }: { specifier: string; isInternal: boolean }) {
  return chapters.get(`${isInternal ? "Internal" : "Reference"} \`${specifier}\``) ?? "";
}

test("API.md has an entry for every export, under its import path", () => {
  const missing = sectionsOf(api).flatMap(section => {
    const chapter = chapterOf(section);
    return section.exports
      .filter(({ name }) => !chapter.includes(`\n### \`${name}\`\n`))
      .map(({ name }) => `${section.specifier}: ${name}`);
  });
  assert.deepEqual(missing, []);
});

test("API.md lists every generated class of the IDE", () => {
  const specifier = specifierOf({
    packageName: api.packageName,
    entry: BRIDGE_TYPES_ENTRY
  });
  const chapter = chapterOf({
    specifier,
    isInternal: false
  });
  const missing = api.exports
    .filter(({ entry, name }) => entry === BRIDGE_TYPES_ENTRY && !chapter.includes(`| \`${name}\` `))
    .map(({ name }) => name);
  assert.deepEqual(missing, []);
});

test("every export says what it does, and every function and component of a plugin has an example", () => {
  const missing = sectionsOf(api).flatMap(section =>
    section.exports.flatMap(entry => {
      const { kind, summary, example } = describe({
        api,
        entry
      });
      const isExampleNeeded = !section.isInternal && (kind === Kind.FUNCTION || kind === Kind.COMPONENT);
      const gaps = [summary ? "" : "a description", isExampleNeeded && !example ? "an @example" : ""].filter(Boolean);
      return gaps.map(gap => `${section.specifier}: ${entry.name} needs ${gap} in its doc comment`);
    })
  );
  assert.deepEqual(missing, []);
});

test("the generated parts of API.md are what the built package gives", () => {
  const { status, stderr } = spawnSync("node", ["scripts/api-doc/generate.ts", "--check"], { encoding: "utf8" });
  assert.equal(status, 0, stderr);
});

test("every name the documents take from a subpath is one it exports", () => {
  const exported = new Set(
    api.exports.map(({ entry, name }) => {
      const specifier = specifierOf({
        packageName: api.packageName,
        entry
      });
      return `${specifier}: ${name}`;
    })
  );
  const missing = ["API.md", "README.md", ...guideFiles()].flatMap(file =>
    documentedNames(readFileSync(file, "utf8"))
      .map(({ specifier, name }) => `${specifier}: ${name}`)
      .filter(documented => !exported.has(documented))
      .map(documented => `${file}: ${documented}`)
  );
  assert.deepEqual(missing, []);
});

test("an import, a mention and a table row are each read as a documented name", () => {
  const markdown = [
    'import { type A, b as c } from "intellij-svelte/ide";',
    "`d` from `intellij-svelte/pages`",
    "From `intellij-svelte/web-apis`:",
    "",
    "| Call |",
    "| ---- |",
    "| `e.f()` |",
    ""
  ].join("\n");
  assert.deepEqual(
    documentedNames(markdown).map(({ name }) => name),
    ["A", "b", "d", "e"]
  );
});
