import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

import { VERSION_QUERY } from "#src/dev/native/engine/graph-state.js";

import { trackDependencies } from "./dependency-versions.ts";

const root = mkdtempSync(path.join(tmpdir(), "dependency-versions-"));
const seen: ReadonlySet<string>[] = [];
const versions = trackDependencies({
  root,
  onChange: ({ importers }) => seen.push(importers)
});
const hooks = registerHooks(versions.hooks);

after(() => {
  hooks.deregister();
  versions.close();
  rmSync(root, {
    recursive: true,
    force: true
  });
});

function write({ file, text }: { file: string; text: string }) {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, text);
}

function install({ folder, name, version, code }: { folder: string; name: string; version: string; code: string }) {
  const manifest = {
    name,
    version,
    type: "module",
    exports: "./index.js"
  };
  write({
    file: `${folder}/package.json`,
    text: JSON.stringify(manifest)
  });
  write({
    file: `${folder}/index.js`,
    text: code
  });
}

let runCount = 0;

/** A project module's next version, which imports `name`. */
async function run({ name }: { name: string }) {
  const file = `${name}-user.mjs`;
  write({
    file,
    text: `export { value } from "${name}";`
  });
  runCount += 1;
  const url = `${pathToFileURL(path.join(root, file)).href}${VERSION_QUERY}${runCount}`;
  const module: { value?: unknown } = await import(url);
  return {
    url,
    value: module.value
  };
}

describe("a package installed again", () => {
  it("is a new module, and so is each package that imports it", async () => {
    const leaf = {
      folder: "node_modules/leaf",
      name: "leaf"
    };
    install({
      ...leaf,
      version: "1.0.0",
      code: "export const value = 1;"
    });
    install({
      folder: "node_modules/wrapper",
      name: "wrapper",
      version: "1.0.0",
      code: 'export { value } from "leaf";'
    });
    const before = await run({ name: "wrapper" });
    assert.equal(before.value, 1);

    install({
      ...leaf,
      version: "2.0.0",
      code: "export const value = 2;"
    });
    versions.rescan();

    assert.deepEqual([...(seen.at(-1) ?? [])], [before.url]);
    const upgraded = await run({ name: "wrapper" });
    assert.equal(upgraded.value, 2);
  });

  it("is noticed when a link is pointed at another installation", async () => {
    for (const version of ["1", "2"]) {
      install({
        folder: `node_modules/.store/linked@${version}/node_modules/linked`,
        name: "linked",
        version: `${version}.0.0`,
        code: `export const value = ${version};`
      });
    }

    install({
      folder: "node_modules/.store/host@1/node_modules/host",
      name: "host",
      version: "1.0.0",
      code: 'export { value } from "linked";'
    });
    const link = path.join(root, "node_modules/.store/host@1/node_modules/linked");

    function pointAt(version: string) {
      rmSync(link, {
        recursive: true,
        force: true
      });
      symlinkSync(path.join(root, `node_modules/.store/linked@${version}/node_modules/linked`), link, "junction");
    }

    pointAt("1");
    symlinkSync(
      path.join(root, "node_modules/.store/host@1/node_modules/host"),
      path.join(root, "node_modules/host"),
      "junction"
    );
    assert.equal((await run({ name: "host" })).value, 1);

    pointAt("2");
    versions.rescan();

    assert.equal((await run({ name: "host" })).value, 2);
  });
});
