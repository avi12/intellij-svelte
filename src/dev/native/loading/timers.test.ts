import assert from "node:assert/strict";
import { test } from "node:test";
import { promisify } from "node:util";

import { trackTimers } from "./timers.ts";

const NEVER = 60_000;

test("a timer belongs to the script that started it, and promisify still works", async () => {
  const owned = new Set<NodeJS.Timeout>();
  const restore = trackTimers(url => (url === import.meta.url ? owned : undefined));
  const interval = setInterval(() => {}, NEVER);
  const timeout = setTimeout(() => {}, NEVER);
  await promisify(setTimeout)(0);
  restore();
  clearInterval(interval);
  clearTimeout(timeout);
  assert.deepEqual([...owned], [interval, timeout]);
});
