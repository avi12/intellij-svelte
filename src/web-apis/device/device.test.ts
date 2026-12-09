import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { addEventListener } from "#src/web-apis/runtime/environment/page-hide.js";

import { parseMacBattery, parseWindowsBattery } from "./battery-readings.ts";
import { BatteryManager } from "./battery.ts";
import { isWatchingNetwork } from "./connectivity.ts";
import { ConnectivityEventType } from "./enums.ts";
import { deviceMemory } from "./memory.ts";
import { wakeCommand, wakeLock } from "./wake-lock.ts";

test("deviceMemory is a power of two up to 8", () => {
  assert.ok(Number.isInteger(Math.log2(deviceMemory)) && deviceMemory <= 8);
});

test("battery output of Windows and macOS is read", () => {
  const windows = parseWindowsBattery('{"status":1,"percent":50,"minutes":2}');
  assert.deepEqual([windows.charging, windows.level, windows.dischargingTime], [false, 0.5, 120]);
  const mac = parseMacBattery(" -InternalBattery-0\t80%; discharging; 1:30 remaining");
  assert.deepEqual([mac.charging, mac.level, mac.dischargingTime], [false, 0.8, 5400]);
  assert.equal(parseWindowsBattery("").level, 1);
});

test("a replaced module's battery and network listeners stop polling", async () => {
  const scope = createReleaseScope();
  const manager = new BatteryManager(async () => ({
    charging: false,
    level: 0.5,
    chargingTime: 0,
    dischargingTime: 1
  }));
  let changes = 0;
  scope.run(() => manager.addEventListener("levelchange", () => changes++));
  scope.run(() => addEventListener(ConnectivityEventType.OFFLINE, () => undefined));
  await manager.refresh();
  assert.equal(changes, 1);
  assert.ok(manager.isPolling && isWatchingNetwork());
  scope.release();
  assert.ok(!manager.isPolling && !isWatchingNetwork());
});

test("a replaced module's wake lock is released", async () => {
  assert.equal(
    wakeCommand({
      platform: "darwin",
      parent: 7
    }).args.at(-1),
    "7"
  );
  const scope = createReleaseScope();
  const request = scope.run(() => wakeLock.request());
  const sentinel = await request;
  scope.release();
  assert.ok(sentinel.released);
});
