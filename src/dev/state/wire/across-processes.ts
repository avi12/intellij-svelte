import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { UI_KEPT_ENV } from "#src/pipeline/host/host-contract.js";

import { createMirror, restoreMirror, serializeMirror } from "./mirror.ts";

// When the app's process ends under `dev`, the host leaves its widgets on screen and starts another: what they are
// goes from one process to the next through a file named after the one that wrote it.

function fileOf(processId: string | number) {
  return path.join(tmpdir(), `intellij-svelte-ui-${processId}.json`);
}

/**
 * What the host holds as this process starts: what the one before it left, when the host says it kept that on screen.
 * It is written down again should this process end with an error.
 *
 * @example
 *   openDevelopmentSession({ transport, reload, mirror: mirrorAcrossProcesses() });
 */
export function mirrorAcrossProcesses() {
  const mirror = createMirror();
  const previous = process.env[UI_KEPT_ENV];
  if (previous !== undefined) {
    try {
      restoreMirror({
        mirror,
        text: readFileSync(fileOf(previous), "utf8")
      });
      rmSync(fileOf(previous));
    } catch (error) {
      console.error("What the IDE shows could not be taken over from the run before:", error);
    }
  }

  process.on("exit", code => {
    // A clean end is the IDE closing the plugin: nothing comes after it
    if (code !== 0) {
      writeFileSync(fileOf(process.pid), serializeMirror(mirror));
    }
  });
  return mirror;
}
