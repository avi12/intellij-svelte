import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { inlineAssets, saveFonts, stylesheetAssets } from "./assets.ts";

const root = mkdtempSync(path.join(tmpdir(), "intellij-svelte-assets-"));
writeFileSync(path.join(root, "dot.png"), "png");
const file = path.join(root, "app.css");

test("url() names a file beside the stylesheet, and a missing one says where it was looked for", () => {
  const css =
    '/* url(gone.png) */ a { background-image: url(dot.png), url("data:image/png;base64,AA=="), url(no.png) }';
  const { assets, missing } = stylesheetAssets({
    file,
    css,
    root
  });
  assert.deepEqual(Object.keys(assets), ["dot.png"]);
  assert.equal(missing.length, 1);
  assert.match(missing[0] ?? "", /url\(no\.png\) names no file/u);
  const inlined = inlineAssets({
    css,
    assets
  });
  assert.match(inlined, /^\/\* url\(gone\.png\) \*\/ a \{ background-image: url\("data:image\/png;base64,cG5n"\), /u);
});

test("a font written as a data URI is saved to a file the stylesheet then names", () => {
  const css = saveFonts({
    css: '@font-face { font-family: x; src: url("data:font/ttf;base64,Zm9udA==") }',
    directory: root
  });
  const saved = /url\("([^"]+\.ttf)"\)/u.exec(css)?.[1] ?? "";
  assert.equal(readFileSync(saved, "utf8"), "font");
});
