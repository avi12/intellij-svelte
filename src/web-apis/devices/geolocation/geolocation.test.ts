import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { createReleaseScope } from "#src/ide/session.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";
import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";

import { geolocation } from "./geolocation.ts";
import type { GeolocationPosition } from "./geolocation.ts";

const WATCH_WAIT_MS = 5000;

async function settle() {
  for (let turn = 0; turn < 10; turn += 1) {
    await nextTick();
  }
}

test("a watched position follows a swapped addon and ends with its part", async context => {
  context.mock.timers.enable({ apis: ["setInterval"] });
  const { ide } = await setUpDevices();
  const latitudes: number[] = [];
  function hear({ coords }: GeolocationPosition) {
    latitudes.push(coords.latitude);
  }

  const scope = createReleaseScope();
  scope.run(() => geolocation.watchPosition(hear));
  await settle();
  assert.deepEqual(latitudes, [32]);

  const next = createFakeDevices();
  next.addon.locate = async () => ({
    latitude: 51,
    longitude: 0,
    accuracy: 5
  });
  installDevicesAddon(next.addon);
  context.mock.timers.tick(WATCH_WAIT_MS);
  await settle();
  assert.deepEqual(latitudes, [32, 51]);

  scope.release();
  installDevicesAddon(createFakeDevices().addon);
  context.mock.timers.tick(WATCH_WAIT_MS);
  await settle();
  assert.deepEqual(latitudes, [32, 51]);
  await ide.stop();
});
