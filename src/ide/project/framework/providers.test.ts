import assert from "node:assert/strict";
import { test } from "node:test";

import { MessageType } from "#src/protocol/names/message-type.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { refreshProviders } from "./providers.ts";

test("refreshProviders names one kind, or none for all of them", async () => {
  const ide = await createFakeIde();
  const asked: unknown[] = [];
  ide.answer(MessageType.REFRESH_PROVIDERS, ({ data }) => {
    asked.push(data);
  });
  await refreshProviders("inlays");
  await refreshProviders();
  assert.deepEqual(asked, [{ kind: "inlays" }, {}]);
  await ide.stop();
});

test("refreshProviders does nothing when the IDE is not connected", async () => {
  await refreshProviders("inlays");
});
