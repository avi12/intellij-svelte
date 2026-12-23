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

test("a dead app is said, however well the last swap went", () => {
  const status = {
    ...only(
      readStatuses({
        root: plugin(new Date().toISOString()),
        isAll: false
      })
    ),
    apps: [
      {
        project: "shop",
        state: "running",
        protocol: "50"
      },
      {
        project: "edge",
        state: "failed",
        reason: "The app speaks 50, the host 49\nrest"
      }
    ]
  } satisfies DevStatus;
  assert.match(
    formatStatus(status),
    /last swap 1 ok redefined=3 added=0, app running in shop, app DOWN in edge: The app speaks 50, the host 49, waiting/u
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

test("the last applied edit is read and shown", () => {
  const root = plugin(new Date().toISOString());
  const file = path.join(root, ".intellij-svelte", "dev", "status.json");
  const status = {
    plugin: root,
    pid: 1,
    time: new Date().toISOString(),
    activity: "watching",
    hostProtocol: null,
    isAgentAlive: false,
    lastSwap: null,
    pending: null,
    lastApplied: {
      time: "2026-12-12T10:00:00.000Z",
      kind: "update",
      summary: "src/a.ts: update (3 modules, 12 ms)"
    }
  };
  writeFileSync(file, JSON.stringify(status));
  const read = only(
    readStatuses({
      root,
      isAll: false
    })
  );
  assert.equal(read.lastApplied?.kind, "update");
  assert.ok(formatStatus(read).includes("last applied src/a.ts: update (3 modules, 12 ms)"));
});

test("the recent applied edits are listed oldest first, one compact line each", () => {
  const root = plugin(new Date().toISOString());
  const file = path.join(root, ".intellij-svelte", "dev", "status.json");
  const first = {
    time: "2026-12-12T10:00:00.000Z",
    kind: "update",
    summary: "src/a.ts: update (3 modules, 12 ms)"
  };
  const second = {
    time: "2026-12-12T10:00:05.250Z",
    kind: "swap",
    summary: "host: 2 classes swapped"
  };
  const status = {
    plugin: root,
    pid: 1,
    time: new Date().toISOString(),
    activity: "watching",
    hostProtocol: "44",
    isAgentAlive: true,
    lastSwap: null,
    pending: null,
    lastApplied: second,
    recent: [first, second]
  };
  writeFileSync(file, JSON.stringify(status));
  const lines = formatStatus(
    only(
      readStatuses({
        root,
        isAll: false
      })
    )
  ).split("\n");
  assert.equal(lines.length, 4);
  assert.ok(!lines[0]?.includes("last applied"));
  assert.deepEqual(lines.slice(1), [
    "recently applied:",
    "  10:00:00.000 update src/a.ts: update (3 modules, 12 ms)",
    "  10:00:05.250 swap host: 2 classes swapped"
  ]);
});
