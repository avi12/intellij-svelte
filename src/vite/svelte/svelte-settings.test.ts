import assert from "node:assert/strict";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { build } from "vite";

import { createCompiler } from "#src/dev/native/compiler/compiler.js";
import { NativeMessageType } from "#src/dev/native/protocol.js";
import { intellijSvelte } from "#src/vite/plugin.js";

const SVELTE = path.join(import.meta.dirname, "../../../node_modules/svelte");
const CONFIG = `import mark from "./mark.js";
export default { preprocess: { markup: ({ content }) => ({ code: content.replace("MARK", mark) }) } };`;

describe("a project's Svelte config", () => {
  let root = "";

  async function write({ file, content }: { file: string; content: string }) {
    await writeFile(path.join(root, file), content);
  }

  before(async () => {
    root = await mkdtemp(path.join(tmpdir(), "svelte-settings-"));
    await write({
      file: "package.json",
      content: `{ "type": "module" }`
    });
    await write({
      file: "App.svelte",
      content: "<label text='MARK' />"
    });
    await write({
      file: "main.js",
      content: `export { default } from "./App.svelte";`
    });
    // A junction, which Windows lets anyone make
    await symlink(path.dirname(SVELTE), path.join(root, "node_modules"), "junction");
  });
  after(async () => {
    await rm(path.join(root, "node_modules"));
    await rm(root, {
      recursive: true,
      force: true
    });
  });

  async function compiler() {
    const compile = await createCompiler(root);
    return async () =>
      compile({
        type: NativeMessageType.COMPILE,
        requestId: 1,
        id: path.join(root, "App.svelte").replaceAll("\\", "/"),
        source: "<label text='MARK' />"
      });
  }

  it("is applied by the dev compiler as it and what it imports change", async () => {
    const compile = await compiler();
    const without = await compile();
    assert.ok(without.type === NativeMessageType.COMPILED);
    assert.match(without.code, /MARK/u);
    assert.ok(without.inputs.some(input => input.endsWith("/svelte.config.js")));

    await write({
      file: "mark.js",
      content: `export default "first";`
    });
    await write({
      file: "svelte.config.js",
      content: CONFIG
    });
    const added = await compile();
    assert.ok(added.type === NativeMessageType.COMPILED);
    assert.match(added.code, /first/u);
    assert.ok(added.inputs.some(input => input.endsWith("/mark.js")));

    await write({
      file: "mark.js",
      content: `export default "second";`
    });
    const edited = await compile();
    assert.ok(edited.type === NativeMessageType.COMPILED);
    assert.match(edited.code, /second/u);
  });

  it("is applied by the production build", async () => {
    await write({
      file: "mark.js",
      content: `export default "shipped";`
    });
    await write({
      file: "svelte.config.js",
      content: CONFIG
    });
    const built = await build({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [intellijSvelte()],
      build: {
        ssr: true,
        write: false,
        rollupOptions: {
          input: path.join(root, "main.js"),
          external: [/^svelte/u]
        }
      }
    });
    assert.match(JSON.stringify(built), /shipped/u);
  });
});
