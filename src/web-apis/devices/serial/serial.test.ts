import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { DeviceErrorName } from "#src/web-apis/devices/core/errors.js";
import { HOTPLUG_INTERVAL_MS } from "#src/web-apis/devices/core/hotplug.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";

import { serial } from "./serial.ts";

const PORT = {
  path: "COM7",
  usbVendorId: 0x2341,
  usbProductId: 1
};

test("a chosen port reads, writes and closes", async () => {
  const fake = createFakeDevices();
  fake.serialPorts.push(PORT);
  installDevicesAddon(fake.addon);
  const ide = await createFakeIde();
  ide.answer(DialogsMessageType.SHOW_MESSAGE, () => 0);

  await assert.rejects(serial.requestPort({ filters: [{ usbVendorId: 1 }] }), {
    name: DeviceErrorName.NOT_FOUND
  });
  const port = await serial.requestPort({ filters: [{ usbVendorId: PORT.usbVendorId }] });
  assert.deepEqual(await serial.getPorts(), [port]);
  await port.open({ baudRate: 9600 });
  await assert.rejects(port.open({ baudRate: 9600 }), { name: DeviceErrorName.INVALID_STATE });

  const reader = port.readable?.getReader();
  fake.listeners.get(PORT.path)?.({ data: new Uint8Array([1]) });
  assert.deepEqual((await reader?.read())?.value, new Uint8Array([1]));
  const writer = port.writable?.getWriter();
  await writer?.write(new Uint8Array([2]));
  assert.deepEqual(fake.written, [[2]]);
  assert.equal((await port.getSignals()).clearToSend, true);

  await port.close();
  assert.equal(port.readable, null);
  assert.equal(fake.log.at(-1), "close COM7");
  await port.forget();
  assert.deepEqual(await serial.getPorts(), []);
  await ide.stop();
});

test("a replaced part of the plugin releases its port and listeners, and a swapped addon closes ports", async context => {
  context.mock.timers.enable({ apis: ["setInterval"] });
  const fake = createFakeDevices();
  fake.serialPorts.push(PORT);
  installDevicesAddon(fake.addon);
  const ide = await createFakeIde();
  ide.answer(DialogsMessageType.SHOW_MESSAGE, () => 0);
  const port = await serial.requestPort();
  const heard: string[] = [];

  const scope = createReleaseScope();
  await scope.run(async () => {
    serial.addEventListener("disconnect", event => heard.push(event.type));
    await port.open({ baudRate: 9600 });
  });
  fake.serialPorts.length = 0;
  context.mock.timers.tick(HOTPLUG_INTERVAL_MS);
  assert.deepEqual(heard, ["disconnect"]);
  scope.release();
  assert.equal(fake.log.at(-1), "close COM7");
  fake.serialPorts.push(PORT);
  context.mock.timers.tick(HOTPLUG_INTERVAL_MS);
  fake.serialPorts.length = 0;
  context.mock.timers.tick(HOTPLUG_INTERVAL_MS);
  assert.deepEqual(heard, ["disconnect"], "the replaced listener hears nothing more");

  await port.open({ baudRate: 19_200 });
  const next = createFakeDevices();
  installDevicesAddon(next.addon);
  assert.equal(fake.log.at(-1), "close COM7", "the old build closes what it opened");
  await port.open({ baudRate: 115_200 });
  assert.deepEqual(next.log, ["open COM7 115200"]);
  await port.forget();
  await ide.stop();
});
