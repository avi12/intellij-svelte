import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { HostProtocolStep, hostProtocolStep, waitForHostProtocol } from "#src/dev/server/host-protocol.js";
import { DEV_STATUS_ENV, type DevStatus, devStatusFile } from "#src/dev/status.js";

const APP = 47;
const OLD = "46";

function status(fields: Partial<DevStatus>) {
  return {
    plugin: "p",
    pid: 1,
    time: new Date().toISOString(),
    activity: "building",
    hostProtocol: String(APP),
    runningProtocol: OLD,
    isAgentAlive: true,
    lastSwap: null,
    pending: null,
    isAlive: true,
    ...fields
  } satisfies DevStatus;
}

test("an app starts on a host of its version, or when nothing says which the host speaks", () => {
  for (const found of [
    status({ runningProtocol: String(APP) }),
    status({ runningProtocol: null }),
    status({ runningProtocol: undefined }),
    status({ isAlive: false }),
    undefined
  ]) {
    assert.equal(
      hostProtocolStep({
        status: found,
        protocol: APP
      }).step,
      HostProtocolStep.START
    );
  }
});

test("an app waits while the host of its version builds and swaps in", () => {
  const found = hostProtocolStep({
    status: status({}),
    protocol: APP
  });
  assert.equal(found.step, HostProtocolStep.WAIT);
  assert.doesNotMatch(found.reason ?? "", /restart/u);
});

test("a host that does not compile blocks the app with the real cause, never a restart", () => {
  const found = hostProtocolStep({
    status: status({ pending: "the host does not compile: e: FileRuleTable.kt:12:5 Unresolved reference" }),
    protocol: APP
  });
  assert.equal(found.step, HostProtocolStep.BLOCKED);
  assert.match(found.reason ?? "", /does not compile: e: FileRuleTable\.kt:12:5/u);
  assert.doesNotMatch(found.reason ?? "", /restart/u);
});

test("the wait ends when the status says the IDE runs the new host", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "host-protocol-"));
  const file = devStatusFile(root);
  mkdirSync(path.dirname(file), { recursive: true });
  function write(fields: Partial<DevStatus>) {
    writeFileSync(file, JSON.stringify(status(fields)));
  }

  write({});
  process.env[DEV_STATUS_ENV] = file;
  const said: string[] = [];
  try {
    const waiting = waitForHostProtocol({
      protocol: APP,
      signal: AbortSignal.timeout(10_000),
      onWaiting: reason => said.push(reason)
    });
    write({ pending: "the host does not compile: e: A.kt:1:1 x" });
    await new Promise(resolve => setTimeout(resolve, 200));
    write({ runningProtocol: String(APP) });
    assert.equal(await waiting, true);
    assert.equal(said.length > 0, true);
  } finally {
    delete process.env[DEV_STATUS_ENV];
  }
});

test("an aborted wait says so", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "host-protocol-"));
  const file = devStatusFile(root);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(status({})));
  process.env[DEV_STATUS_ENV] = file;
  try {
    const controller = new AbortController();
    const waiting = waitForHostProtocol({
      protocol: APP,
      signal: controller.signal,
      onWaiting() {}
    });
    controller.abort();
    assert.equal(await waiting, false);
  } finally {
    delete process.env[DEV_STATUS_ENV];
  }
});

test("an app the host refused starts again once a newer status says the host speaks its version", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "host-protocol-"));
  const file = devStatusFile(root);
  mkdirSync(path.dirname(file), { recursive: true });
  const refusedAt = new Date().toISOString();
  // The stale status that let the app start: it already said the host speaks the app's version
  writeFileSync(
    file,
    JSON.stringify(
      status({
        runningProtocol: String(APP),
        time: refusedAt
      })
    )
  );
  process.env[DEV_STATUS_ENV] = file;
  try {
    const waiting = waitForHostProtocol({
      protocol: APP,
      after: refusedAt,
      signal: AbortSignal.timeout(10_000),
      onWaiting() {}
    });
    let isReady = false;
    void waiting.then(() => {
      isReady = true;
    });
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(isReady, false);
    const later = new Date(Date.parse(refusedAt) + 1000).toISOString();
    writeFileSync(
      file,
      JSON.stringify(
        status({
          runningProtocol: String(APP),
          time: later
        })
      )
    );
    assert.equal(await waiting, true);
  } finally {
    delete process.env[DEV_STATUS_ENV];
  }
});
