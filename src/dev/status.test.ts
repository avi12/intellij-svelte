import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { type DevStatus, formatStatus, readStatuses } from "#src/dev/status.js";

function plugin(time: string) {
  const root = mkdtempSync(path.join(tmpdir(), "status-"));
  mkdirSync(path.join(root, ".intellij-svelte", "dev"), { recursive: true });
  const status = {
    plugin: root,
    pid: 1,
    time,
    activity: "watching",
    hostProtocol: "44",
    isAgentAlive: true,
    lastSwap: "1 ok redefined=3 added=0",
    pending: "classes held: p.A\nrest"
  };
  writeFileSync(path.join(root, ".intellij-svelte", "dev", "status.json"), JSON.stringify(status));
  return root;
}

function only(statuses: DevStatus[]) {
  const [status] = statuses;
  if (status === undefined) {
    throw new Error("no status was read");
  }

  return status;
}

test("a fresh status says alive and what waits", () => {
  const status = only(
    readStatuses({
      root: plugin(new Date().toISOString()),
      isAll: false
    })
  );
  assert.equal(status?.isAlive, true);
  assert.ok(
    formatStatus(status).includes(
      "alive, watching, host 44, agent ok, last swap 1 ok redefined=3 added=0, waiting: classes held: p.A"
    )
  );
});

test("an old status says the run stopped", () => {
  const status = only(
    readStatuses({
      root: plugin("2020-01-01T00:00:00.000Z"),
      isAll: false
    })
  );
  assert.equal(status?.isAlive, false);
  assert.ok(formatStatus(status).includes("STOPPED"));
});

test("no status is nothing", () => {
  assert.deepEqual(
    readStatuses({
      root: mkdtempSync(path.join(tmpdir(), "status-")),
      isAll: false
    }),
    []
  );
});
