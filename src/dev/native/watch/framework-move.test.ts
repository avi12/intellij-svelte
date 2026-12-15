import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { watchFrameworkMove } from "#src/dev/native/watch/framework-move.js";
import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";

const ATTEMPTS = 100;
const WAIT_MS = 20;
const OWN = "file:///npm/intellij-svelte/dist/dev/native/boot.js";
const LINKED = "file:///checkout/intellij-svelte/dist/dev/native/boot.js";

/** A development entry that starts the framework at `runtimeModule`. */
function entry(runtimeModule: string) {
  return `import { startDevelopmentServer } from ${JSON.stringify(runtimeModule)};\n`;
}

async function waitFor(condition: () => boolean) {
  for (let attempt = 0; attempt < ATTEMPTS && !condition(); attempt++) {
    await delay(WAIT_MS);
  }
}

describe("the framework a development run moves to", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "framework-move-"));
  after(() =>
    rmSync(folder, {
      recursive: true,
      force: true
    })
  );

  it("reports an entry rewritten for another copy, and not one rewritten for the same", async () => {
    writeFileSync(path.join(folder, BUNDLE_FILE), entry(OWN));
    let moves = 0;
    const watcher = watchFrameworkMove({
      folder,
      runtimeModule: OWN,
      onMove: () => moves++
    });
    try {
      writeFileSync(path.join(folder, BUNDLE_FILE), entry(OWN));
      await delay(WAIT_MS * 5);
      assert.equal(moves, 0);

      writeFileSync(path.join(folder, BUNDLE_FILE), entry(LINKED));
      await waitFor(() => moves > 0);
      assert.ok(moves > 0);
    } finally {
      watcher.close();
    }
  });
});
