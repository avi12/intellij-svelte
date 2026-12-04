import assert from "node:assert/strict";
import { test } from "node:test";

import { createChromeEvent } from "./events.ts";

test("an event feeds its listeners and runs its source only while it has some", () => {
  const log: string[] = [];
  const source = createChromeEvent<[id: number]>({
    start() {
      log.push("start");
      return () => log.push("stop");
    }
  });
  function listener(id: number) {
    log.push(`got ${id}`);
  }

  source.event.addListener(listener);
  source.event.addListener(listener);
  source.dispatch(1);
  assert.equal(source.event.hasListener(listener), true);
  source.event.removeListener(listener);
  source.dispatch(2);

  assert.equal(source.event.hasListeners(), false);
  assert.deepEqual(log, ["start", "got 1", "stop"]);
});
