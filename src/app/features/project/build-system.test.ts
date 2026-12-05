import assert from "node:assert/strict";
import { test } from "node:test";

import { PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { buildSystemFeature } from "./build-system.ts";

const PROJECT_PATH = "C:/project";

type Resolve = Parameters<typeof buildSystemFeature>[0][string]["resolve"];

async function resolved({ resolve, provider = PROVIDER }: { resolve: Resolve; provider?: string }) {
  const { host, stop } = await startFakeHost([
    buildSystemFeature({
      [PROVIDER]: {
        resolve
      }
    })
  ]);
  const answer = await host.sendMessage(MessageType.RESOLVE_BUILD_PROJECT, {
    provider,
    projectPath: PROJECT_PATH
  });
  stop();
  return answer;
}

test("a project comes back with its defaults filled in", async () => {
  const answer = await resolved({
    resolve: () => ({
      name: "notes",
      modules: [{ name: "notes" }]
    })
  });

  assert.deepEqual(answer, {
    project: {
      name: "notes",
      modules: [
        {
          name: "notes",
          path: ".",
          dependencies: []
        }
      ],
      libraries: [],
      tasks: []
    }
  });
});

test("a dependency on something the project does not list, a failure and a removed system say why", async () => {
  const unlisted = await resolved({
    resolve: () => ({
      name: "notes",
      modules: [
        {
          name: "notes",
          dependencies: [{ library: "missing" }]
        }
      ]
    })
  });
  const failed = await resolved({
    resolve() {
      throw new Error("notes.json is not JSON");
    }
  });
  const removed = await resolved({
    resolve: () => ({
      name: "notes",
      modules: []
    }),
    provider: "removed"
  });

  assert.match("error" in unlisted ? unlisted.error : "", /depends on the library "missing"/u);
  assert.deepEqual(failed, { error: "notes.json is not JSON" });
  assert.match("error" in removed ? removed.error : "", /"removed" is not part/u);
});
