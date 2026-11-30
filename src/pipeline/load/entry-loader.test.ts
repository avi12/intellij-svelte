import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { createEntryLoader } from "./entry-loader.ts";

test("an entrypoint imports through a config alias and a tsconfig path, as the bundle resolves them", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "entry-loader-"));
  try {
    mkdirSync(path.join(root, "shared"));
    mkdirSync(path.join(root, "lib"));
    writeFileSync(path.join(root, "shared", "name.ts"), 'export const NAME: string = "aliased";\n');
    writeFileSync(path.join(root, "lib", "title.ts"), 'export const TITLE: string = "pathed";\n');
    writeFileSync(
      path.join(root, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          baseUrl: ".",
          paths: {
            "~/*": ["./lib/*"]
          }
        }
      })
    );
    writeFileSync(
      path.join(root, "entry.ts"),
      'import { NAME } from "@shared/name.ts";\nimport { TITLE } from "~/title.ts";\nexport const text: string = `${NAME} ${TITLE}`;\n'
    );
    const loader = await createEntryLoader({
      root,
      alias: {
        "@shared": "shared"
      }
    });
    try {
      const loaded = await loader.load(path.join(root, "entry.ts"));
      assert.equal(loaded["text"], "aliased pathed");
    } finally {
      await loader.close();
    }
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});

test("an entrypoint may import a dependency that is CommonJS", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "entry-loader-"));
  try {
    const dependency = path.join(root, "node_modules", "legacy");
    mkdirSync(dependency, { recursive: true });
    writeFileSync(path.join(dependency, "package.json"), JSON.stringify({ name: "legacy" }));
    writeFileSync(
      path.join(dependency, "index.js"),
      'module.exports = function legacy() {}; module.exports.greeting = "required";\n'
    );
    writeFileSync(
      path.join(root, "entry.ts"),
      'import legacy, { greeting } from "legacy";\nexport const text: string = `${legacy.greeting} ${greeting}`;\n'
    );
    const loader = await createEntryLoader({ root });
    try {
      const loaded = await loader.load(path.join(root, "entry.ts"));
      assert.equal(loaded["text"], "required required");
    } finally {
      await loader.close();
    }
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});
