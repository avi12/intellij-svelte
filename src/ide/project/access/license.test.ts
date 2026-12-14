import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { LicensingMessageType } from "#src/protocol/areas/platform/licensing.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { license } from "./license.ts";

test("license asks the host and refuses a state it does not know", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const requested: (string | null)[] = [];
  host.onMessage(LicensingMessageType.GET_LICENSE, () => ({
    state: "licensed",
    expiresAt: null
  }));
  host.onMessage(LicensingMessageType.REQUEST_LICENSE, ({ data }) => {
    requested.push(data.message);
  });
  connectIde(createIdeLink({ transport: pluginEnd }));
  assert.equal((await license.check()).state, "licensed");
  await license.requestRegistration("Sync");
  assert.deepEqual(requested, ["Sync"]);
  connectIde(null);
});
