import assert from "node:assert/strict";
import { test } from "node:test";

import { PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { LogColumnMessageType } from "#src/protocol/areas/project/log-column.js";

import { logColumnFeature } from "./log-column.ts";

const COMMIT = {
  hash: "abc",
  root: "C:/project",
  author: "A",
  email: "a@example.com",
  subject: "ABC-1 fix",
  time: 0
};

test("a column's cells come back in the commits' order, an unknown column's as none", async () => {
  const { host, stop } = await startFakeHost([
    logColumnFeature({
      [PROVIDER]: {
        values: commits => commits.map(({ subject }) => subject.split(" ")[0])
      }
    })
  ]);
  assert.deepEqual(
    await host.sendMessage(LogColumnMessageType.LOG_COLUMN_VALUES, {
      provider: PROVIDER,
      commits: [COMMIT]
    }),
    ["ABC-1"]
  );
  assert.deepEqual(
    await host.sendMessage(LogColumnMessageType.LOG_COLUMN_VALUES, {
      provider: "removed",
      commits: [COMMIT]
    }),
    []
  );
  stop();
});
