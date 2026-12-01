// The public face of PADE's IDE bridge: find the agent session PADE opened this project from, and send it text.
import { homedir } from "node:os";

import { readProjectInfo } from "#src/ide/project/workspace.js";

import { sendToPade } from "./bridge-client.ts";
import { findBridgeFile, isProcessAlive } from "./bridge-files.ts";
import type { PadeEnvironment } from "./bridge-files.ts";
import type { PadeSendResult } from "./result.ts";

const WINDOWS = "win32";

/** An agent session in PADE that takes text from this IDE. */
export interface PadeSession {
  /** PADE's agent id: `claude`, `codex`, `gemini`... */
  readonly agent: string;
  /** Types `text` into the session's composer and submits it, as if the user had typed it. */
  send(text: string): Promise<PadeSendResult>;
}

/** What `findPadeSession` looks for, and where; everything is found by default. */
export interface PadeSessionOptions {
  /** The project folder to look for; the open project's by default. */
  readonly projectRoot?: string;
  /** Where to read the discovery files from; this machine's by default. For tests. */
  readonly environment?: PadeEnvironment;
}

function machineEnvironment() {
  return {
    variables: process.env,
    home: homedir(),
    isWindows: process.platform === WINDOWS
  } satisfies PadeEnvironment;
}

async function openProjectRoot() {
  const { basePath } = await readProjectInfo();
  return basePath ?? undefined;
}

/**
 * The PADE agent session offering this project, when PADE (the agent workspace) opened it in this IDE and still runs.
 * A message sent there lands in the agent's terminal as if typed, so a plugin can hand the user's request to the agent.
 * Look it up again before each send: PADE follows the user to another session, and stops offering a closed one.
 *
 * @example
 * const session = await findPadeSession();
 * const result = await session?.send("Explain the selected function");
 *
 * @param options - The project folder and where PADE's files are, both found by default.
 * @returns The session, or `undefined` when PADE offers none for the project.
 */
export async function findPadeSession({ projectRoot, environment = machineEnvironment() }: PadeSessionOptions = {}) {
  const root = projectRoot ?? (await openProjectRoot());
  if (root === undefined) {
    return undefined;
  }

  const file = await findBridgeFile({
    projectRoot: root,
    environment,
    isAlive: isProcessAlive
  });
  if (file === undefined) {
    return undefined;
  }

  return {
    agent: file.session.agent,
    send: text =>
      sendToPade({
        file,
        text,
        isWindows: environment.isWindows
      })
  } satisfies PadeSession;
}
