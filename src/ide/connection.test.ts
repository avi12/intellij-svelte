import assert from "node:assert/strict";
import { test } from "node:test";

import type { Frame } from "#src/messaging/frame.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { connectIde } from "./connection.ts";

test("a second copy of the module, as a dev swap loads, reaches the link runPlugin connected", async () => {
  const [, pluginEnd] = MemoryEnd.pair<Frame>();
  const link = createIdeLink({
    transport: pluginEnd,
    onClosed() {}
  });
  connectIde(link);
  const copy = await import(`./connection.ts?copy=${Date.now()}`);

  assert.equal(copy.ideLink(), link);
  connectIde(null);
  link.close();
});
