import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { DeviceErrorName } from "#src/web-apis/devices/core/errors.js";
import { HOTPLUG_INTERVAL_MS } from "#src/web-apis/devices/core/hotplug.js";
import { USBDirection, USBRecipient, USBRequestType } from "#src/web-apis/devices/enums.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";
import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";

import { usb } from "./usb.ts";

test("a chosen USB device transfers both ways", async () => {
  const { devices, ide } = await setUpDevices();
  const device = await usb.requestDevice({ filters: [{ classCode: 255 }] });
  await assert.rejects(device.transferIn(1, 2), { name: DeviceErrorName.INVALID_STATE });
  await device.open();
  await device.claimInterface(0);
  await device.clearHalt(USBDirection.IN, 1);
  assert.equal((await device.transferIn(1, 2)).data.getUint8(1), 5);
  assert.equal((await device.transferOut(1, new Uint8Array([3]))).bytesWritten, 1);
  const setup = {
    requestType: USBRequestType.VENDOR,
    recipient: USBRecipient.DEVICE,
    request: 1,
    value: 0,
    index: 0
  };
  assert.equal((await device.controlTransferIn(setup, 1)).data.getUint8(0), 9);
  await device.forget();
  assert.equal(devices.log.at(-1), "close 1:2");
  assert.deepEqual(await usb.getDevices(), []);
  await ide.stop();
});

test("a replaced part and a swapped addon release the USB device and its listeners", async context => {
  context.mock.timers.enable({ apis: ["setInterval"] });
  const { devices, ide } = await setUpDevices();
  const device = await usb.requestDevice({ filters: [] });
  let events = 0;
  const scope = createReleaseScope();
  await scope.run(async () => {
    usb.ondisconnect = () => {
      events += 1;
    };
    await device.open();
  });
  scope.release();
  assert.equal(devices.log.at(-1), "close 1:2");
  devices.usbDevices.length = 0;
  context.mock.timers.tick(HOTPLUG_INTERVAL_MS);
  assert.equal(events, 0);

  await device.open();
  installDevicesAddon(createFakeDevices().addon);
  assert.equal(device.opened, false);
  await device.forget();
  usb.ondisconnect = null;
  await ide.stop();
});
