import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

import { createCompiler } from "#src/dev/native/compiler/compiler.js";
import { NativeMessageType } from "#src/dev/native/protocol.js";
import { svelteHooks } from "#src/vite/loader.js";

const SVELTE = path.join(import.meta.dirname, "../../../node_modules/svelte");
// Runes mode refuses `export let`, and the plain `let` it updates is warned about
const WARNED =
  "<script>let count = 0; let other = $state(0);</script><label onclick={() => count++}>{count}{other}</label>";
const CONFIG = `import { appendFileSync } from "node:fs";
export default {
  preprocess: { markup: ({ content }) => ({ code: content.replace("MARK", "preprocessed") }) },
  compilerOptions: {
    runes: ({ filename }) => (filename.endsWith("Legacy.svelte") ? true : undefined),
    warningFilter({ code }) {
      appendFileSync(new URL("./warned.txt", import.meta.url), code);
      return true;
    }
  }
};`;

describe("a project's Svelte config, beyond plain values", () => {
  let root = "";

  async function write({ file, content }: { file: string; content: string }) {
    await writeFile(path.join(root, file), content);
  }

  before(async () => {
    root = await mkdtemp(path.join(tmpdir(), "svelte-options-"));
    await write({
      file: "package.json",
      content: `{ "type": "module" }`
    });
    await write({
      file: "svelte.config.js",
      content: CONFIG
    });
    await symlink(path.dirname(SVELTE), path.join(root, "node_modules"), "junction");
  });
  after(async () => {
    await rm(path.join(root, "node_modules"));
    await rm(root, {
      recursive: true,
      force: true
    });
  });

  it("calls the functions among its compiler options in the dev compiler", async () => {
    const compile = await createCompiler(root);

    async function compiled({ name, source }: { name: string; source: string }) {
      return compile({
        type: NativeMessageType.COMPILE,
        requestId: 1,
        id: path.join(root, name).replaceAll("\\", "/"),
        source
      });
    }

    const legacy = await compiled({
      name: "Legacy.svelte",
      source: "<script>export let name;</script>{name}"
    });
    assert.ok(legacy.type === NativeMessageType.COMPILE_FAILED, "runes() is not applied");
    const warned = await compiled({
      name: "App.svelte",
      source: WARNED
    });
    assert.ok(warned.type === NativeMessageType.COMPILED);
    assert.ok(existsSync(path.join(root, "warned.txt")), "warningFilter() is not called");
    const queried = await compiled({
      name: "App.svelte?component",
      source: "<label text='MARK' />"
    });
    assert.ok(queried.type === NativeMessageType.COMPILED, "a query is not part of the file name");
    assert.match(queried.code, /preprocessed/u);
  });

  it("preprocesses what the module hooks load", async () => {
    const file = path.join(root, "Loaded.svelte");
    await write({
      file: "Loaded.svelte",
      content: "<label text='MARK' />"
    });
    const context = {
      conditions: [],
      format: null,
      importAttributes: {}
    };
    const loaded = svelteHooks().load?.(pathToFileURL(file).href, context, () => {
      throw new Error("a component is not Node's to load");
    });
    assert.match(String(loaded?.source), /preprocessed/u);
  });
});
