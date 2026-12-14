import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { findPadeSession } from "./pade.ts";

const WINDOWS_ENDPOINT = String.raw`\\.\pipe\pade-ide-bridge-0123456789abcdef0123456789abcdef`;
const IS_WINDOWS = process.platform === "win32";

/** A machine where PADE offers `projectRoot`, its discovery file written by this very (live) process. */
function machineOffering(projectRoot: string) {
  const root = mkdtempSync(path.join(tmpdir(), "pade-adapter-"));
  const environment = {
    variables: {
      LOCALAPPDATA: root
    },
    home: root,
    isWindows: IS_WINDOWS
  };
  const directory = IS_WINDOWS ? path.join(root, "pade", "ide-bridge") : path.join(root, ".pade", "ide-bridge");
  mkdirSync(directory, { recursive: true });
  const file = {
    protocolVersion: 1,
    projectRoot,
    endpoint: IS_WINDOWS ? WINDOWS_ENDPOINT : path.join(root, "bridge.sock"),
    token: "token",
    processId: process.pid,
    session: {
      id: "session-1",
      agent: "codex"
    },
    updatedAt: Date.now()
  };
  writeFileSync(path.join(directory, "project.json"), JSON.stringify(file));
  return environment;
}

function startFakeHost(basePath: string | null) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(EditorMessageType.READ_PROJECT_INFO, () => ({
    name: "app",
    basePath
  }));
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  return () => {
    connectIde(null);
    host.close();
  };
}

test("the open project's folder is the one looked up", async () => {
  const projectRoot = path.join(tmpdir(), "app");
  const environment = machineOffering(projectRoot);
  const stop = startFakeHost(projectRoot);

  const session = await findPadeSession({ environment });
  stop();

  assert.equal(session?.agent, "codex");
});

test("a project without a folder has no session", async () => {
  const environment = machineOffering(path.join(tmpdir(), "app"));
  const stop = startFakeHost(null);

  const session = await findPadeSession({ environment });
  stop();

  assert.equal(session, undefined);
});
