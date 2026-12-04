import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { bundlerResolve, pluginAliases } from "#src/pipeline/bundle/aliases.js";
import { copyProjectFiles } from "#src/pipeline/bundle/project-files.js";

import { publicPathIn } from "./public-files.ts";

test("a public file is the absolute path of a file in the folder, with forward slashes", () => {
  const directory = path.resolve("some", "public");
  assert.equal(
    publicPathIn({
      directory,
      name: "page/index.html"
    }),
    `${directory.replaceAll("\\", "/")}/page/index.html`
  );
});

test("a public path refuses a name that leaves the folder", () => {
  assert.throws(
    () =>
      publicPathIn({
        directory: path.resolve("public"),
        name: "../secret.txt"
      }),
    /outside the public folder/u
  );
});

test("the public and assets folders go beside the bundle, whichever there are", () => {
  const root = mkdtempSync(path.join(tmpdir(), "project-files-"));
  const outDir = path.join(root, "out");
  const options = {
    root,
    outDir
  };
  assert.deepEqual(copyProjectFiles(options), []);
  mkdirSync(path.join(root, "public", "page"), { recursive: true });
  writeFileSync(path.join(root, "public", "page", "index.html"), "<p>hi</p>");
  assert.deepEqual(copyProjectFiles(options), ["public"]);
  assert.equal(existsSync(path.join(outDir, "public", "page", "index.html")), true);
});

test("@/ is the project folder unless the config maps it or turns it off", () => {
  assert.deepEqual(pluginAliases({ rootAlias: true }), { "@": "." });
  assert.deepEqual(pluginAliases({ rootAlias: false }), {});
  assert.deepEqual(
    pluginAliases({
      rootAlias: true,
      vite: {
        resolve: {
          alias: {
            "@": "src"
          }
        }
      }
    }),
    { "@": "src" }
  );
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
