import assert from "node:assert/strict";
import { test } from "node:test";

import { actionIdsFeature, actionNamesFeature, commandIdOf, provideActionIds } from "./own-commands.ts";
import type * as OwnCommandsModule from "./own-commands.ts";

test("a copy of the module from before a dev swap still names the actions of the plugin that runs", async () => {
  const stale: typeof OwnCommandsModule = await import(`./own-commands.ts?copy=${Date.now()}`);
  const stopNames = actionNamesFeature("dev.example")();
  const stopIds = actionIdsFeature({ next: "Example.NextStep" })();
  const forget = provideActionIds(() => ["Example.NextStep", "dev.example.sync"]);

  assert.equal(stale.commandIdOf("next"), "Example.NextStep");
  assert.equal(stale.commandIdOf("sync"), "dev.example.sync");
  assert.deepEqual(stale.ownCommandIds(), ["Example.NextStep", "dev.example.sync"]);
  forget();
  stopIds();
  stopNames();
  assert.throws(() => commandIdOf("next"), /no command "next"/u);
});
