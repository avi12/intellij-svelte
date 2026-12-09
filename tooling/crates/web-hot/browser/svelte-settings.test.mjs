import assert from "node:assert/strict";
import nodeFs, { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { createSvelteSettings } from "./svelte-settings.mjs";

/** A project whose transform counts the files it was asked about, in the thread that holds it. */
function project({ context, body = "" }) {
  const root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "settings-")));
  context.after(() =>
    rmSync(root, {
      recursive: true,
      force: true
    })
  );
  mkdirSync(path.join(root, "node_modules"));
  writeFileSync(path.join(root, "package.json"), "{}");
  writeFileSync(path.join(root, "helper.mjs"), "export const helper = true;");
  const transform = path.join(root, "transform.mjs");
  writeFileSync(
    transform,
    `import { rmSync, writeFileSync } from "node:fs";
import "./helper.mjs";
let calls = 0;
export default async () => {
  calls += 1;
  ${body}
  return { code: String(calls) };
};`
  );
  const settings = createSvelteSettings({
    root,
    transform
  });
  function ask() {
    return settings.process({
      id: path.join(root, "a.txt"),
      source: "",
      task: "transform"
    });
  }

  return {
    root,
    ask
  };
}

test("a file already reported is not resolved again", async context => {
  const { root, ask } = project({ context });
  const helper = path.join(root, "helper.mjs").replaceAll("\\", "/");
  assert.ok((await ask()).inputs.includes(helper));

  const resolve = realpathSync.native;
  let resolved = 0;
  nodeFs.realpathSync.native = file => {
    resolved += 1;
    return resolve(file);
  };
  context.after(() => {
    nodeFs.realpathSync.native = resolve;
  });
  const second = await ask();
  assert.ok(second.inputs.includes(helper));
  assert.equal(resolved, 0);
});

test("a temporary module that was imported and removed leaves the thread current", async context => {
  const { ask } = project({
    context,
    body: `const temporary = new URL("./config.timestamp-" + calls + ".mjs", import.meta.url);
  writeFileSync(temporary, "export default 1;");
  await import(temporary);
  rmSync(temporary);`
  });
  assert.equal((await ask()).code, "1");
  const second = await ask();
  assert.equal(second.code, "2");
  assert.ok(!second.inputs.some(file => file.includes("timestamp")));
});

test("an edit of a module the transform imports starts the thread again", async context => {
  const { root, ask } = project({ context });
  assert.equal((await ask()).code, "1");
  writeFileSync(path.join(root, "helper.mjs"), "export const helper = false;");
  assert.equal((await ask()).code, "1");
});
