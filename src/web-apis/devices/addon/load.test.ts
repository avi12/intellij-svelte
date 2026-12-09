import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { watchDevicesAddonOnUse } from "#src/dev/native/watch/optional-addons.js";
import { bundlePlugin } from "#src/pipeline/bundle/bundle.js";
import { isDevicesAddonNeeded } from "#src/pipeline/checks/requirements.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";

import { devicesAddon, trackDevice } from "./load.ts";

const ROOT = path.resolve(fileURLToPath(new URL("../../../..", import.meta.url)));
const folder = mkdtempSync(path.join(tmpdir(), "devices-addon-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

// Stands in for `process.dlopen`: a fixture's text names the one port its addon lists
function openFixture(file: string) {
  return {
    ...createFakeDevices().addon,
    listSerialPorts: () => [{ path: readFileSync(file, "utf8") }]
  };
}

test("a dev run builds the addon on its first use and swaps a rebuild in, closing what was open", () => {
  const artifact = path.join(folder, "devices.node");
  writeFileSync(artifact, "A");
  let builds = 0;
  const watch = watchDevicesAddonOnUse({
    build() {
      builds += 1;
      return artifact;
    },
    watchOptions: {
      cacheDir: path.join(folder, "cache"),
      open: openFixture
    }
  });
  assert.equal(builds, 0, "a plugin that touches no device builds nothing");
  assert.deepEqual(devicesAddon().listSerialPorts(), [{ path: "A" }]);

  let isClosed = false;
  trackDevice(() => {
    isClosed = true;
  });
  writeFileSync(artifact, "B");
  assert.equal(watch.check(), true);
  assert.equal(isClosed, true);
  assert.deepEqual(devicesAddon().listSerialPorts(), [{ path: "B" }]);
  assert.equal(builds, 1);
  watch.close();
});

async function isShipped(subpath: string, name: string) {
  const module = fileURLToPath(new URL(subpath, import.meta.url));
  const moduleIds = await bundlePlugin({
    root: ROOT,
    entrySource: `import { ${name} } from ${JSON.stringify(module)};\nconsole.log(${name});`,
    outDir: path.join(ROOT, "node_modules", ".cache", "devices-test"),
    isMinified: false,
    isWritten: false
  });
  return isDevicesAddonNeeded(moduleIds);
}

test("only a plugin that imports the devices ships their addon", async () => {
  assert.equal(await isShipped("../index.ts", "serial"), true);
  assert.equal(await isShipped("../../index.ts", "installWebApis"), false);
});
