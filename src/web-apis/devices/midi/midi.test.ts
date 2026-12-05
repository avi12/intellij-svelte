import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { DeviceErrorName } from "#src/web-apis/devices/core/errors.js";
import { MIDIPortConnectionState } from "#src/web-apis/devices/enums.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";
import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";

import { requestMIDIAccess } from "./access.ts";
import { MIDIMessageEvent } from "./ports.ts";

test("MIDI ports hear and send, and are released with their part or a swap", async () => {
  const { devices, ide } = await setUpDevices();
  const access = await requestMIDIAccess();
  const input = access.inputs.get("in");
  const output = access.outputs.get("out");
  assert.ok(input && output);

  const heard: number[][] = [];
  const scope = createReleaseScope();
  scope.run(() => {
    input.onmidimessage = event => {
      if (event instanceof MIDIMessageEvent) {
        heard.push([...event.data]);
      }
    };
    output.send([0x90, 60, 127]);
  });
  devices.listeners.get("in")?.({ data: new Uint8Array([0xf0, 1]) });
  devices.listeners.get("in")?.({ data: new Uint8Array([0x80, 60, 0]) });
  assert.deepEqual(heard, [[0x80, 60, 0]], "system exclusive stays hidden without consent");
  assert.throws(() => output.send([0xf0]), { name: DeviceErrorName.NOT_ALLOWED });
  assert.deepEqual(devices.written, [[0x90, 60, 127]]);

  scope.release();
  assert.equal(input.connection, MIDIPortConnectionState.CLOSED);
  assert.equal(output.connection, MIDIPortConnectionState.CLOSED);

  await output.open();
  installDevicesAddon(createFakeDevices().addon);
  assert.equal(output.connection, MIDIPortConnectionState.CLOSED);
  await ide.stop();
});
