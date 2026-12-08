import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { z } from "zod";

import { reloadable } from "./reload-modules.ts";

test("an edit of what a module imports from its folder loads both again", async () => {
  const folder = realpathSync.native(mkdtempSync(path.join(tmpdir(), "reload-")));
  writeFileSync(path.join(folder, "package.json"), '{ "type": "module" }');
  writeFileSync(path.join(folder, "word.js"), 'export const word = "first";\n');
  writeFileSync(path.join(folder, "main.js"), 'export { word } from "#src/dev/native/word.js";\n');
  const reloaded = Promise.withResolvers<string>();
  const modules = await reloadable({
    file: path.join(folder, "main.js"),
    make: async module => z.object({ word: z.string() }).parse(module).word,
    isWatched: true,
    say: reloaded.resolve
  });
  assert.equal(modules.current(), "first");

  writeFileSync(path.join(folder, "word.js"), 'export const word = "second";\n');
  assert.equal(await reloaded.promise, "[hot] main.js reloaded");
  assert.equal(modules.current(), "second");
  modules.close();
});
