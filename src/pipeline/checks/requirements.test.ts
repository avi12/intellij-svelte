import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { bundlePlugin } from "#src/pipeline/bundle/bundle.js";
import { JCEF_MODULE } from "#src/pipeline/host/host-contract.js";

import { requiredPlugins } from "./requirements.ts";

const COMPONENTS = fileURLToPath(new URL("../../components/index.ts", import.meta.url));
const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));

async function needsOf(used: string) {
  const moduleIds = await bundlePlugin({
    root: ROOT,
    entrySource: `import { ${used} } from ${JSON.stringify(COMPONENTS)};\nconsole.log(${used});`,
    outDir: path.join(ROOT, "node_modules", ".cache", "requirements-test"),
    isMinified: false,
    isWritten: false
  });
  return requiredPlugins(moduleIds);
}

test("the browser is needed by a plugin whose bundle holds a WebView, and by no other", async () => {
  assert.deepEqual(await needsOf("WebView"), [JCEF_MODULE]);
  assert.deepEqual(await needsOf("Button"), []);
});

test("a module is matched by where it lives, on any separator", () => {
  assert.deepEqual(requiredPlugins(String.raw`C:\pkg\dist\components\display\WebView.svelte`.split("\n")), [
    JCEF_MODULE
  ]);
  assert.deepEqual(requiredPlugins(["/pkg/src/components/display/Label.svelte"]), []);
});
