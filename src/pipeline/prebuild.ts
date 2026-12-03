import { spawnSync } from "node:child_process";

/** What running the plugin's own generation step failed with: it names the command and its exit code. */
export class PrebuildError extends Error {
  override readonly name: string = "PrebuildError";

  constructor({ command, status }: { command: string; status: number | null }) {
    super(
      `prebuild "${command}" failed (exit ${status ?? "none"}); fix it, or remove "prebuild" from intellij-svelte.config.ts`
    );
  }
}

/**
 * Runs the config's `prebuild` command in the project folder before the host is generated, so the plugin's own
 * generated files (web pages, a shared bundle) exist when discovery and the bundle read them.
 *
 * @param options - The command (nothing when the config names none) and the project folder.
 * @example
 *   runPrebuild({ command: "bun run build:web", root });
 */
export function runPrebuild({ command, root }: { command: string | undefined; root: string }) {
  if (command === undefined) {
    return;
  }

  const result = spawnSync(command, {
    cwd: root,
    shell: true,
    stdio: "inherit"
  });
  if (result.status !== 0) {
    throw new PrebuildError({
      command,
      status: result.status
    });
  }
}
