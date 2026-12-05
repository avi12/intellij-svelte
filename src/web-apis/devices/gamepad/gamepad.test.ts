import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { HOTPLUG_INTERVAL_MS } from "#src/web-apis/devices/core/hotplug.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";
import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";

import { GamepadEvent, gamepadEvents, getGamepads } from "./gamepad.ts";

test("gamepads sit at their index, announce themselves, and follow a swapped addon", async context => {
  context.mock.timers.enable({ apis: ["setInterval"] });
  const { devices, ide } = await setUpDevices();
  const [empty, pad] = getGamepads();
  assert.equal(empty, null);
  assert.equal(pad?.buttons[0]?.pressed, true);

  const heard: boolean[] = [];
  const scope = createReleaseScope();
  scope.run(() =>
    gamepadEvents.addEventListener("gamepaddisconnected", event => {
      if (event instanceof GamepadEvent) {
        heard.push(event.gamepad.connected);
      }
    })
  );
  devices.gamepads.length = 0;
  context.mock.timers.tick(HOTPLUG_INTERVAL_MS);
  assert.deepEqual(heard, [false]);
  scope.release();

  const next = createFakeDevices();
  next.gamepads.length = 0;
  installDevicesAddon(next.addon);
  assert.deepEqual(getGamepads(), []);
  await ide.stop();
});
