// One script at a time, its state in a store that the tool window and the status bar both follow
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";

import { readProjectInfo } from "intellij-svelte/ide";
import { addEventListener } from "intellij-svelte/web-apis";
import { get, writable } from "svelte/store";

import { tailOf } from "./scripts.ts";
import { settings } from "./settings.ts";

const OUTPUT_LINES = 200;

export const RunStatus = {
  IDLE: "idle",
  RUNNING: "running",
  PASSED: "passed",
  FAILED: "failed"
} as const;

export const run = writable<{
  name: string;
  status: (typeof RunStatus)[keyof typeof RunStatus];
  output: string;
}>({
  name: "",
  status: RunStatus.IDLE,
  output: ""
});

let child: ChildProcess | undefined;

export function stopScript() {
  const pid = child?.pid;
  if (pid === undefined) {
    return;
  }

  // On Windows the shell's children outlive it, so its whole tree is ended
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(pid), "/t", "/f"]);
    return;
  }

  child?.kill();
}

function append(chunk: Buffer) {
  run.update(state => ({
    ...state,
    output: tailOf({
      text: state.output + chunk.toString(),
      lines: OUTPUT_LINES
    })
  }));
}

/** Runs a script of the project's package.json with the chosen package manager. */
export async function startScript(name: string) {
  const { basePath } = await readProjectInfo();
  const isBusy = get(run).status === RunStatus.RUNNING;
  if (isBusy || basePath === null) {
    return;
  }

  settings.set({ lastScript: name });
  run.set({
    name,
    status: RunStatus.RUNNING,
    output: ""
  });
  // The name was checked by scriptsOf, so the shell line holds nothing else
  child = spawn(`${settings.get().packageManager} run ${name}`, {
    cwd: basePath,
    shell: true
  });
  child.stdout?.on("data", append);
  child.stderr?.on("data", append);
  child.on("close", code => {
    child = undefined;
    run.update(state => ({
      ...state,
      status: code === 0 ? RunStatus.PASSED : RunStatus.FAILED
    }));
  });
}

// The IDE does not own this process: end it when the plugin stops, so `dev` leaves nothing behind
addEventListener("pagehide", stopScript);
