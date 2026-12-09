// PADE's IDE bridge for the open project: the shared client (`pade-ide-bridge`) with the project folder filled in.
import { findPadeSession as findSessionOfFolder } from "pade-ide-bridge";
import type { PadeEnvironment } from "pade-ide-bridge";

import { readProjectInfo } from "#src/ide/project/workspace/workspace.js";

/** What `findPadeSession` looks for, and where; everything is found by default. */
export interface PadeSessionOptions {
  /** The project folder to look for; the open project's by default. */
  readonly projectRoot?: string;
  /** Where to read PADE's discovery files from; this machine's by default. For tests. */
  readonly environment?: PadeEnvironment;
}

async function openProjectRoot() {
  const { basePath } = await readProjectInfo();
  return basePath ?? undefined;
}

/**
 * The PADE agent session offering this project, when PADE (the agent workspace) opened it in this IDE and still runs.
 * A message sent there lands in the agent's terminal as if typed. Look it up again before each send: PADE follows the
 * user to another session, and stops offering a closed one.
 *
 * @example
 * const session = await findPadeSession();
 * const result = await session?.send("Explain the selected function");
 *
 * @param options - The project folder and where PADE's files are, both found by default.
 * @returns The session, or `undefined` when PADE offers none for the project.
 */
export async function findPadeSession({ projectRoot, environment }: PadeSessionOptions = {}) {
  const root = projectRoot ?? (await openProjectRoot());
  if (root === undefined) {
    return undefined;
  }

  return findSessionOfFolder({
    projectRoot: root,
    ...(environment === undefined ? {} : { environment })
  });
}
