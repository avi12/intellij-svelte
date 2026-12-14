import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import { DEV_STATUS_ENV, devStatusFile } from "#src/dev/status.js";
import type { Frame } from "#src/messaging/frame.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

const POLL_MS = 20;

function writeStatus({ file, running }: { file: string; running: number }) {
  writeFileSync(
    file,
    JSON.stringify({
      plugin: "p",
      pid: 1,
      time: new Date().toISOString(),
      activity: "building",
      hostProtocol: String(PROTOCOL_VERSION),
      runningProtocol: String(running),
      isAgentAlive: true,
      lastSwap: null,
      pending: null
    })
  );
}

test("a framework of a new protocol keeps the old app running until the IDE runs the new host", async context => {
  context.mock.method(console, "error", () => {});
  const root = mkdtempSync(path.join(tmpdir(), "protocol-hold-"));
  const file = devStatusFile(root);
  mkdirSync(path.dirname(file), { recursive: true });
  writeStatus({
    file,
    running: PROTOCOL_VERSION
  });
  process.env[DEV_STATUS_ENV] = file;
  context.after(() => {
    delete process.env[DEV_STATUS_ENV];
  });
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  let hellos = 0;
  host.onMessage(SessionMessageType.HELLO, () => {
    hellos += 1;
    return { version: PROTOCOL_VERSION };
  });
  const session = openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });
  await runPluginInDevelopment({});
  const { running } = session;
  assert.ok(running);
  let isOldStopped = false;
  // As after a framework rebuild that bumped the protocol: another `runPlugin` started the one that runs, and the
  // IDE still runs the host of the version before
  const old = {
    ...running,
    run: async () => () => {},
    stop() {
      isOldStopped = true;
      running.stop();
    }
  };
  session.running = old;
  writeStatus({
    file,
    running: PROTOCOL_VERSION - 1
  });

  await runPluginInDevelopment({});

  assert.equal(session.running, old);
  assert.equal(isOldStopped, false);
  assert.equal(hellos, 1);

  writeStatus({
    file,
    running: PROTOCOL_VERSION
  });
  while (hellos < 2) {
    await delay(POLL_MS);
  }
  await session.queue;
  assert.equal(isOldStopped, true);
  assert.notEqual(session.running, old);
  session.running?.stop();
});
