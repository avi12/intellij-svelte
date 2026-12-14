import assert from "node:assert/strict";
import { test } from "node:test";

import { testFilesFeature } from "#src/app/features/execution/tests/test-files.js";
import { PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { RunAnythingMessageType } from "#src/protocol/areas/execution/run-anything.js";
import { ServicesMessageType } from "#src/protocol/areas/execution/services.js";
import { TestFilesMessageType } from "#src/protocol/areas/execution/test-files.js";

import { runAnythingFeature } from "./run-anything.ts";
import { servicesFeature } from "./services.ts";

test("a file's tests come from findTests and a test's subjects from findSubject; a missing one answers none", async () => {
  const { host, stop } = await startFakeHost([
    testFilesFeature({
      [PROVIDER]: {
        findTests: path => [path.replace(/\.ts$/u, ".test.ts")],
        createTest: ({ path }) => ({
          path: path.replace(/\.ts$/u, ".test.ts"),
          text: "test"
        })
      }
    })
  ]);
  const asked = {
    provider: PROVIDER,
    path: "/p/math.ts"
  };
  assert.deepEqual(
    await host.sendMessage(TestFilesMessageType.RELATED_TEST_FILES, {
      ...asked,
      isTest: false
    }),
    ["/p/math.test.ts"]
  );
  assert.deepEqual(
    await host.sendMessage(TestFilesMessageType.RELATED_TEST_FILES, {
      ...asked,
      isTest: true
    }),
    []
  );
  assert.deepEqual(await host.sendMessage(TestFilesMessageType.CREATE_TEST, asked), {
    path: "/p/math.test.ts",
    text: "test"
  });
  stop();
});

test("Run Anything suggests for the text after the prefix and runs the picked command", async () => {
  const ran: string[] = [];
  const { host, stop } = await startFakeHost([
    runAnythingFeature({
      [PROVIDER]: {
        suggest: text =>
          ["staging", "production"].filter(target => target.startsWith(text)).map(command => ({ command })),
        run(command) {
          ran.push(command);
        }
      }
    })
  ]);
  assert.deepEqual(
    await host.sendMessage(RunAnythingMessageType.RUN_ANYTHING_SUGGEST, {
      provider: PROVIDER,
      text: "st"
    }),
    [{ command: "staging" }]
  );
  await host.sendMessage(RunAnythingMessageType.RUN_ANYTHING_RUN, {
    provider: PROVIDER,
    command: "staging"
  });
  assert.deepEqual(ran, ["staging"]);
  stop();
});

test("a services group answers its items, and opening one runs onOpen with the item found again by id", async () => {
  const opened: string[] = [];
  const { host, stop } = await startFakeHost([
    servicesFeature({
      [PROVIDER]: {
        items: () => [
          {
            id: "web",
            label: "Web",
            children: [
              {
                id: "hmr",
                label: "HMR"
              }
            ]
          }
        ],
        onOpen(item) {
          opened.push(item.label);
        }
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(ServicesMessageType.SERVICE_ITEMS, { provider: PROVIDER }), [
    {
      id: "web",
      label: "Web",
      children: [
        {
          id: "hmr",
          label: "HMR"
        }
      ]
    }
  ]);
  await host.sendMessage(ServicesMessageType.SERVICE_OPEN, {
    provider: PROVIDER,
    id: "hmr"
  });
  await host.sendMessage(ServicesMessageType.SERVICE_OPEN, {
    provider: PROVIDER,
    id: "gone"
  });
  assert.deepEqual(opened, ["HMR"]);
  stop();
});
