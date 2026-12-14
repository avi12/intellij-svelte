import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { TrustMessageType } from "#src/protocol/areas/platform/trust.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { whenProjectTrusted } from "./trust.ts";

function startHost(isTrusted: boolean) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(TrustMessageType.IS_PROJECT_TRUSTED, () => isTrusted);
  connectIde(createIdeLink({ transport: pluginEnd }));
  return host;
}

test("a trusted project is not waited for", async () => {
  startHost(true);
  await whenProjectTrusted();
  connectIde(null);
});

test("an untrusted project is waited for until the user trusts it", async () => {
  const host = startHost(false);
  let isGranted = false;
  const waiting = whenProjectTrusted().then(() => {
    isGranted = true;
  });
  await nextTurn();
  assert.equal(isGranted, false);
  await host.sendMessage(TrustMessageType.PROJECT_TRUSTED);
  await waiting;
  assert.equal(isGranted, true);
  connectIde(null);
});
