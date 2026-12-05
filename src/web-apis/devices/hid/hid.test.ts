import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";
import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";

import { HIDInputReportEvent } from "./device.ts";
import { hid } from "./hid.ts";

test("a chosen HID reports and takes reports, and is released with its part or a swap", async () => {
  const { devices, ide } = await setUpDevices();
  const [device] = await hid.requestDevice({ filters: [{ usagePage: 0xff00 }] });
  assert.ok(device);
  const reports: number[] = [];
  const scope = createReleaseScope();
  await scope.run(async () => {
    device.addEventListener("inputreport", event => {
      if (event instanceof HIDInputReportEvent) {
        reports.push(event.reportId, event.data.getUint8(0));
      }
    });
    await device.open();
  });
  const hear = devices.listeners.get("hid-1");
  hear?.({ data: new Uint8Array([2, 8]) });
  await device.sendReport(0, new Uint8Array([1]));
  assert.equal((await device.receiveFeatureReport(3)).getUint8(1), 7);
  assert.deepEqual(reports, [2, 8]);

  scope.release();
  assert.equal(devices.log.at(-1), "close hid-1");
  hear?.({ data: new Uint8Array([2, 9]) });
  assert.deepEqual(reports, [2, 8], "the replaced listener hears nothing more");

  await device.open();
  installDevicesAddon(createFakeDevices().addon);
  assert.equal(device.opened, false);
  await device.forget();
  await ide.stop();
});
