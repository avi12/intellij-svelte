import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

const HOOKS = pathToFileURL(path.join(import.meta.dirname, "dependency-hooks.ts")).href;
const REGISTRATION = path.join(import.meta.dirname, "../../../../scripts/test/register.ts");
const FILES = {
  "package.json": '{ "name": "bundled", "type": "module", "main": "index.js" }',
  "index.js": [
    'import { one } from "#src/dev/native/one";',
    'import two from "#src/dev/native/folder";',
    'import data from "#src/dev/native/data.json";',
    "console.log(String(one + two + data.three));"
  ].join("\n"),
  "one.js": "export const one = 1;",
  "folder/index.js": "export default 2;",
  "data.json": '{ "three": 3 }'
};

const project = mkdtempSync(path.join(tmpdir(), "svelte-hot-dependency-"));
after(() =>
  rmSync(project, {
    recursive: true,
    force: true
  })
);

describe("a dependency written for a bundler", () => {
  it("loads its extensionless, folder and bare JSON imports", () => {
    for (const [file, content] of Object.entries(FILES)) {
      const target = path.join(project, "node_modules/bundled", file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, content);
    }

    const entry = path.join(project, "main.mjs");
    writeFileSync(
      entry,
      [
        'import { registerHooks } from "node:module";',
        `const { dependencyHooks } = await import(${JSON.stringify(HOOKS)});`,
        "registerHooks(dependencyHooks());",
        'await import("bundled");'
      ].join("\n")
    );
    const output = execFileSync(process.execPath, ["--import", pathToFileURL(REGISTRATION).href, entry], {
      encoding: "utf8"
    });
    assert.equal(output.trim(), "6");
  });
});
