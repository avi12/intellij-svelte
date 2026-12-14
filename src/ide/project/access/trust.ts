import { ideLink } from "#src/ide/connection.js";
import { TrustMessageType } from "#src/protocol/areas/platform/trust.js";
import type { IdeLink } from "#src/protocol/link.js";

const waits = new WeakMap<IdeLink, Promise<void>>();

async function untilTrusted(link: IdeLink) {
  // Listening before asking: a project trusted in between is not missed
  const granted = new Promise<void>(resolve => {
    link.onMessage(TrustMessageType.PROJECT_TRUSTED, () => resolve());
  });
  const isTrusted = await link.sendMessage(TrustMessageType.IS_PROJECT_TRUSTED);
  if (isTrusted) {
    return;
  }

  await granted;
}

/**
 * Whether the user trusts the open project. An untrusted one is open in the IDE's safe mode: running its scripts,
 * binaries or config files would run a stranger's code.
 *
 * @example
 * if (!(await isProjectTrusted())) return "Trust the project to run its tasks";
 *
 * @returns Whether it is trusted now.
 * @see https://plugins.jetbrains.com/docs/intellij/trusted-projects.html
 */
export function isProjectTrusted() {
  return ideLink().sendMessage(TrustMessageType.IS_PROJECT_TRUSTED);
}

/**
 * Resolves once the open project is trusted, at once when it already is. Await it before running the project's code.
 * To start nothing at all until then, say `activeWhen: { isTrusted: true }` in the config.
 *
 * @example
 * await whenProjectTrusted();
 * spawn("bun", ["run", "build"], { cwd: projectPath });
 *
 * @returns A promise of the trust; it stays pending while the user keeps the project untrusted.
 * @see https://plugins.jetbrains.com/docs/intellij/trusted-projects.html
 */
export function whenProjectTrusted() {
  const link = ideLink();
  const waiting = waits.get(link) ?? untilTrusted(link);
  waits.set(link, waiting);
  return waiting;
}
