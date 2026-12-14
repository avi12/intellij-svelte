import assert from "node:assert/strict";
import { test } from "node:test";

import { PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { VcsMessageType } from "#src/protocol/areas/project/vcs.js";

import { vcsFeature } from "./vcs.ts";

const ROOT = process.platform === "win32" ? "C:/repository" : "/repository";

test("changes come back with absolute paths, a commit gets them with their root, a failure is the problem", async () => {
  const committed: unknown[] = [];
  const { host, stop } = await startFakeHost([
    vcsFeature({
      [PROVIDER]: {
        name: "Notes",
        rootMarker: ".notes",
        changes: () => [
          {
            path: "a.txt",
            status: "moved",
            previousPath: "b.txt"
          }
        ],
        contentBefore: path => (path.endsWith("a.txt") ? "before" : undefined),
        commit(changes, message) {
          committed.push(changes, message);
        },
        history() {
          throw new Error("no log");
        }
      }
    })
  ]);
  const place = {
    provider: PROVIDER,
    root: ROOT
  };
  const { changes } = await host.sendMessage(VcsMessageType.VCS_CHANGES, place);
  assert.deepEqual(changes, [
    {
      path: `${ROOT}/a.txt`,
      status: "moved",
      previousPath: `${ROOT}/b.txt`
    }
  ]);

  assert.deepEqual(
    await host.sendMessage(VcsMessageType.VCS_CONTENT_BEFORE, {
      ...place,
      path: `${ROOT}/a.txt`
    }),
    {
      content: "before",
      problem: null
    }
  );

  const sent = changes.map(change => ({
    ...change,
    root: ROOT
  }));
  await host.sendMessage(VcsMessageType.VCS_COMMIT, {
    provider: PROVIDER,
    message: "m",
    changes: sent
  });
  assert.deepEqual(committed, [sent, "m"]);

  assert.deepEqual(await host.sendMessage(VcsMessageType.VCS_UPDATE, place), {
    files: [],
    problem: null
  });

  const history = await host.sendMessage(VcsMessageType.VCS_HISTORY, {
    ...place,
    path: `${ROOT}/a.txt`
  });
  assert.deepEqual(history.revisions, []);
  assert.match(history.problem ?? "", /no log/u);

  const gone = await host.sendMessage(VcsMessageType.VCS_CHANGES, {
    ...place,
    provider: "removed"
  });
  assert.match(gone.problem ?? "", /removed/u);
  stop();
});
