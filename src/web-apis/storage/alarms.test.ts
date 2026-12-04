import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { alarms } from "./alarms.ts";
import type { Alarm } from "./alarms.ts";

const KEY = "intellij-svelte.alarms";

test("an alarm is set, listed, stored, goes off once and is gone", async () => {
  const ide = await createFakeIde();
  const { properties } = ide.keepStorage();
  const rang: string[] = [];
  alarms.onAlarm.addListener(({ name }) => rang.push(name));
  await alarms.create("later", { delayInMinutes: 10 });
  await alarms.create("now", { when: Date.now() });
  assert.deepEqual(
    (await alarms.getAll()).map(({ name }) => name),
    ["later", "now"]
  );
  await delay(20);
  assert.deepEqual(rang, ["now"]);
  assert.equal(await alarms.get("now"), undefined);
  assert.match(properties.get(KEY) ?? "", /"later"/u);
  assert.equal(await alarms.clear("later"), true);
  assert.equal(await alarms.clear("later"), false);
  assert.equal(await alarms.clearAll(), false);
  await ide.settle();
  assert.equal(properties.get(KEY), "[]");
  await ide.stop();
});

test("a periodic alarm that was due while closed goes off once and moves past now", async () => {
  const ide = await createFakeIde();
  const { properties } = ide.keepStorage();
  const scheduledTime = Date.now() - 600_000;
  properties.set(
    KEY,
    JSON.stringify([
      {
        name: "poll",
        scheduledTime,
        periodInMinutes: 3
      }
    ])
  );
  const rang: Alarm[] = [];
  alarms.onAlarm.addListener(alarm => rang.push(alarm));
  await delay(20);
  assert.deepEqual(
    rang.map(alarm => alarm.scheduledTime),
    [scheduledTime]
  );
  assert.equal((await alarms.get("poll"))?.scheduledTime, scheduledTime + 720_000);
  await ide.stop();
});

test("an alarm that says no time, or two, is refused", async () => {
  await assert.rejects(alarms.create("never", {}));
  await assert.rejects(
    alarms.create({
      when: 1,
      delayInMinutes: 1
    })
  );
});
