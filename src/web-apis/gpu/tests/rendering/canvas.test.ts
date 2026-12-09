import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createFakeIde } from "#src/testing/fake-ide.js";
import Scene from "#src/web-apis/gpu/tests/fixtures/Scene.svelte";
import { made, scene } from "#src/web-apis/gpu/tests/fixtures/scene.svelte.js";
import { openGpu } from "#src/web-apis/gpu/tests/setup.js";

const SURFACE = "Scene";
const SETTLE_MS = 400;
const POLL_MS = 20;
const DEADLINE_MS = 15_000;

// A GPU shared with other tests takes its time, so a frame is waited for, not slept for
async function until(isDone: () => boolean) {
  const deadline = Date.now() + DEADLINE_MS;
  while (!isDone()) {
    assert.ok(Date.now() < deadline, "no frame came");
    await delay(POLL_MS);
  }
}

test("a canvas shows each changed frame as BGRA, and stopping destroys its device and loop", async context => {
  const probe = await openGpu();
  if (!probe) {
    context.skip("no GPU");
    return;
  }

  probe.destroy();
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Scene
    }
  });
  await ide.openSurface(SURFACE);
  await until(() => ide.canvasFrames.length > 0);
  await delay(SETTLE_MS);
  assert.equal(ide.canvasFrames.length, 1, "an animated picture that does not change is written once");
  const [first] = ide.canvasFrames;
  assert.ok(first);
  assert.deepEqual([first.width, first.height, first.isOpaque], [8, 4, true]);
  assert.deepEqual([...first.pixels.subarray(0, 4)], [0, 0, 255, 255]);

  scene.red = 0;
  await until(() => ide.canvasFrames.length > 1);
  assert.deepEqual([...(ide.canvasFrames.at(-1)?.pixels.subarray(-4) ?? [])], [0, 0, 0, 255]);

  const [device] = made;
  assert.ok(device);
  await ide.stop();
  assert.equal((await device.lost).reason, "destroyed");
  const shown = ide.canvasFrames.length;
  scene.red = 1;
  await delay(SETTLE_MS);
  assert.equal(ide.canvasFrames.length, shown);
});
