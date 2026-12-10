import { execFileSync } from "node:child_process";

import { ensureServerBinary } from "#src/dev/native/processes/binary.js";

/**
 * A module as the dev server serves it, its classes ones an edit can reach: for tests that stand in for the server.
 *
 * @returns The code, unchanged when it declares no class or does not parse.
 * @example
 *   const source = reachableClasses({ code, id: "C:/todo/watcher.ts" });
 */
export function reachableClasses({ code, id }: { code: string; id: string }) {
  return execFileSync(ensureServerBinary(), ["classes", id], {
    input: code,
    encoding: "utf8"
  });
}
