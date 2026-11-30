import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { bundlerResolve } from "#src/pipeline/bundle/aliases.js";
import { copyAssets } from "#src/pipeline/bundle/assets.js";

import { assetPathIn } from "./assets.ts";

test("assetPath is the absolute path of a file in the folder, with forward slashes", () => {
  const directory = path.resolve("some", "assets");
  assert.equal(
    assetPathIn({
      directory,
      name: "page/index.html"
    }),
    `${directory.replaceAll("\\", "/")}/page/index.html`
  );
});

test("assetPath refuses a name that leaves the folder", () => {
  assert.throws(
    () =>
      assetPathIn({
        directory: path.resolve("assets"),
        name: "../secret.txt"
      }),
    /outside the assets folder/u
  );
});

test("copyAssets puts the folder beside the bundle, and does nothing without one", () => {
  const root = mkdtempSync(path.join(tmpdir(), "assets-"));
  const outDir = path.join(root, "out");
  const options = {
    root,
    outDir
  };
  assert.equal(copyAssets(options), false);
  mkdirSync(path.join(root, "assets", "page"), { recursive: true });
  writeFileSync(path.join(root, "assets", "page", "index.html"), "<p>hi</p>");
  assert.equal(copyAssets(options), true);
  const copied = assetPathIn({
    directory: path.join(outDir, "assets"),
    name: "page/index.html"
  });
  assert.equal(copied.endsWith("out/assets/page/index.html"), true);
});

test("bundlerResolve makes a relative alias absolute and honours tsconfig paths", () => {
  const root = path.resolve("project");
  const { alias, tsconfigPaths } = bundlerResolve({
    root,
    alias: {
      "@": "src",
      lib: path.resolve("elsewhere")
    }
  });
  assert.equal(alias["@"], path.join(root, "src"));
  assert.equal(alias["lib"], path.resolve("elsewhere"));
  assert.equal(tsconfigPaths, true);
});
