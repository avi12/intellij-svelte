import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { watchGpuAddonOnUse } from "#src/dev/native/watch/optional-addons.js";
import { createReleaseScope } from "#src/ide/session.js";
import { bundlePlugin } from "#src/pipeline/bundle/bundle.js";
import { isGpuAddonNeeded } from "#src/pipeline/checks/requirements.js";
import { gpuAddon, trackGpu } from "#src/web-apis/gpu/addon/load.js";

const ROOT = path.resolve(fileURLToPath(new URL("../../../../..", import.meta.url)));
const folder = mkdtempSync(path.join(tmpdir(), "gpu-addon-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

// Stands in for `process.dlopen`: a fixture's text is what its adapter request answers
function openFixture(file: string) {
  const answer = readFileSync(file, "utf8");
  return { requestAdapter: async () => answer };
}

test("a dev run builds the addon on first use and a rebuild closes what was open before it takes over", async () => {
  const artifact = path.join(folder, "gpu.node");
  writeFileSync(artifact, "A");
  let builds = 0;
  const watch = watchGpuAddonOnUse({
    build() {
      builds += 1;
      return artifact;
    },
    watchOptions: {
      cacheDir: path.join(folder, "cache"),
      open: openFixture
    }
  });
  assert.equal(builds, 0, "a plugin that uses no GPU builds nothing");
  assert.equal(await gpuAddon().requestAdapter("{}"), "A");

  let closes = 0;
  trackGpu(() => {
    closes += 1;
  });
  writeFileSync(artifact, "B");
  assert.equal(watch.check(), true);
  assert.equal(closes, 1);
  assert.equal(await gpuAddon().requestAdapter("{}"), "B");
  watch.close();
});

test("a replaced part of the plugin closes what it held, once", () => {
  const scope = createReleaseScope();
  let closes = 0;
  const dispose = scope.run(() =>
    trackGpu(() => {
      closes += 1;
    })
  );
  scope.release();
  dispose();
  assert.equal(closes, 1);
});

async function isShipped(subpath: string, name: string) {
  const module = fileURLToPath(new URL(subpath, import.meta.url));
  const moduleIds = await bundlePlugin({
    root: ROOT,
    entrySource: `import { ${name} } from ${JSON.stringify(module)};\nconsole.log(${name});`,
    outDir: path.join(ROOT, "node_modules", ".cache", "gpu-test"),
    isMinified: false,
    isWritten: false
  });
  return isGpuAddonNeeded(moduleIds);
}

test("only a plugin that imports WebGPU ships the addon", async () => {
  assert.equal(await isShipped("../../index.ts", "gpu"), true);
  assert.equal(await isShipped("../../../../canvas/index.ts", "createImageBitmap"), false);
});
