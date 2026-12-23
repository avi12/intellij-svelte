import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { collectFileReads, isProviderRunning, noteFileRead } from "./file-reads.ts";
import type * as FileReadsModule from "./file-reads.ts";

test("a provider is known to run through its awaits, and only there", async () => {
  assert.equal(isProviderRunning(), false);
  const { result } = collectFileReads(async () => {
    await nextTick();
    return isProviderRunning();
  });
  assert.equal(isProviderRunning(), false);
  assert.equal(await result, true);
});

test("another copy of the module, as a development run loads one, sees the same provider run", async () => {
  const copy: typeof FileReadsModule = await import(`./file-reads.ts?copy=${Date.now()}`);
  const { result, files } = collectFileReads(() => {
    copy.noteFileRead("/project/logo.png");
    return copy.isProviderRunning();
  });
  assert.equal(result, true);
  assert.deepEqual([...files.keys()], ["/project/logo.png"]);
  noteFileRead("/project/late.png");
  assert.equal(files.size, 1);
});
