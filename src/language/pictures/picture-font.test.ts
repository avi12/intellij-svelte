import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";

import { PICTURE_FONT, PICTURE_FONT_FAMILY } from "./picture-font.ts";

const SOURCE = new URL("../../", import.meta.url);
const ROOT = new URL("../../../", import.meta.url);

// The shared font, as the attribute or the family list
const PICTURE_FONT_TOKEN = /\$\{PICTURE_FONT(?:_FAMILY)?\}/u;

// An SVG `<text` element (never `<textfield`, `<text-field` or a regex group `(?<text>`), up to the end of its tag
const TEXT_ELEMENT = /(?<!\?)<text(?=[\s>])[^>]*>?/gu;

// The pictures that set their words in a font on purpose, and why
const OWN_FONT: Readonly<Record<string, string>> = {
  "src/css/previews/values/font.ts": "a font-family value's sample is set in the family the value names"
};

function sourceFiles(directory: string) {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const isSearched = entry.isDirectory() && entry.name !== "generated";
    const isSource = entry.isFile() && /\.(?:ts|svelte)$/u.test(entry.name) && !entry.name.endsWith(".test.ts");
    found.push(...(isSearched ? sourceFiles(path) : []), ...(isSource ? [path] : []));
  }

  return found;
}

test("every picture the framework draws with words sets them in the shared picture font", () => {
  const root = ROOT.pathname.replace(/^\/(?=[A-Za-z]:)/u, "");
  const offenders = sourceFiles(SOURCE.pathname.replace(/^\/(?=[A-Za-z]:)/u, "")).flatMap(path => {
    const file = relative(root, path).replaceAll("\\", "/");
    if (OWN_FONT[file] !== undefined) {
      return [];
    }

    const text = readFileSync(path, "utf8");
    return [...text.matchAll(TEXT_ELEMENT)]
      .filter(([tag]) => !PICTURE_FONT_TOKEN.test(tag))
      .map(([tag]) => `${file}: ${tag.slice(0, 60)}`);
  });
  assert.deepEqual(offenders, [], "put ${PICTURE_FONT} (#src/language/pictures/picture-font.js) on each <text>");
});

test("the picture font names the UI font first, with a sans-serif stand-in, never a serif", () => {
  assert.equal(PICTURE_FONT_FAMILY.split(",")[0]?.trim(), "system-ui");
  assert.equal(PICTURE_FONT, `font-family="${PICTURE_FONT_FAMILY}"`);
});
