import assert from "node:assert/strict";
import { test } from "node:test";

import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";

import { bluetooth } from "./bluetooth.ts";
import { BluetoothUUID } from "./uuid.ts";

const HEART_RATE_SERVICE = "0000180d-0000-1000-8000-00805f9b34fb";
const MEASUREMENT = "00002a37-0000-1000-8000-00805f9b34fb";

function hasName(name: string) {
  return (error: unknown) => error instanceof DOMException && error.name === name;
}

test("short UUIDs and names become the full UUID", () => {
  assert.equal(BluetoothUUID.canonicalUUID(0x18_0d), HEART_RATE_SERVICE);
  assert.equal(BluetoothUUID.getService("heart_rate"), HEART_RATE_SERVICE);
  assert.equal(BluetoothUUID.getCharacteristic("heart_rate_measurement"), MEASUREMENT);
  assert.throws(() => BluetoothUUID.getService("nonsense"), TypeError);
});

test("a device is chosen by filter, connected, read, written and watched, and released with its part", async () => {
  const { devices, ide } = await setUpDevices();
  await assert.rejects(bluetooth.requestDevice({ filters: [] }), TypeError);

  const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
  assert.deepEqual([device.id, device.name], ["aabbccddeeff", "Heart Strap"]);
  assert.equal(device.gatt.connected, false);
  await assert.rejects(device.gatt.getPrimaryService("heart_rate"), hasName("NetworkError"));

  const server = await device.gatt.connect();
  assert.equal(server.connected, true);
  await assert.rejects(server.getPrimaryService("battery_service"), hasName("SecurityError"));
  const service = await server.getPrimaryService("heart_rate");
  const characteristic = await service.getCharacteristic("heart_rate_measurement");
  assert.equal(characteristic.properties.read, true);
  assert.equal(characteristic.properties.notify, true);
  assert.equal(characteristic.properties.write, false);
  assert.equal((await characteristic.readValue()).getUint8(1), 72);

  await characteristic.writeValueWithResponse(new Uint8Array([1, 2]));
  assert.deepEqual(devices.written, [[1, 2]]);

  const heard: number[] = [];
  characteristic.addEventListener("characteristicvaluechanged", () => {
    heard.push(characteristic.value?.getUint8(0) ?? -1);
  });
  await characteristic.startNotifications();
  devices.listeners.get(MEASUREMENT)?.({ data: new Uint8Array([9]) });
  assert.deepEqual(heard, [9]);
  await characteristic.stopNotifications();

  let disconnected = 0;
  device.addEventListener("gattserverdisconnected", () => disconnected++);
  server.disconnect();
  assert.equal(server.connected, false);
  assert.equal(disconnected, 1);
  assert.ok(devices.log.includes("close aabbccddeeff"));
  await ide.stop();
});

test("a device that matches no filter is not offered", async () => {
  const { ide } = await setUpDevices();
  await assert.rejects(bluetooth.requestDevice({ filters: [{ namePrefix: "Zzz" }] }), hasName("NotFoundError"));
  await ide.stop();
});
