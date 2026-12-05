import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { setAppBadge } from "./badge.ts";

test("the badge is set, and a replaced module's badge is taken away", async () => {
  const ide = await createFakeIde();
  const scope = createReleaseScope();
  await scope.run(() => setAppBadge(3));
  scope.release();
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.deepEqual(ide.appBadges, ["3", null]);
  await ide.stop();
});
