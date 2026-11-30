import assert from "node:assert/strict";
import { test } from "node:test";

import { reloadKeepingPrevious } from "./safe-reload.ts";

function noWait() {
  return Promise.resolve();
}

test("a failed import keeps the previous plugin running and says so once", async () => {
  let isPreviousRunning = true;
  const lines: string[] = [];
  const isLoaded = await reloadKeepingPrevious({
    // The plugin is only stopped once its replacement has imported.
    async load() {
      await Promise.reject(new Error("Failed to load run-plugin.js\nDoes the file exist?"));
      isPreviousRunning = false;
    },
    wait: noWait,
    log: line => lines.push(line)
  });
  assert.equal(isLoaded, false);
  assert.equal(isPreviousRunning, true);
  assert.deepEqual(lines, [
    "Reload failed: Failed to load run-plugin.js; keeping the previous version, will retry on the next change"
  ]);
});

test("an import that works after the files settle replaces the plugin without a line", async () => {
  let attempts = 0;
  let clears = 0;
  const lines: string[] = [];
  const isLoaded = await reloadKeepingPrevious({
    async load() {
      attempts += 1;
      await (attempts < 3 ? Promise.reject(new Error("half written")) : Promise.resolve());
    },
    beforeRetry: () => (clears += 1),
    wait: noWait,
    log: line => lines.push(line)
  });
  assert.equal(isLoaded, true);
  assert.equal(attempts, 3);
  assert.equal(clears, 2);
  assert.deepEqual(lines, []);
});
