import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

import { Binary, ensureServerBinary } from "#src/dev/native/binary.js";

export { noticeRestartInputs } from "#src/dev/reload/restart-inputs.js";
export type { RestartInput } from "#src/dev/reload/restart-inputs.js";

/** What the dev server of web view pages serves. */
export interface PagesOptions {
  /** The project: dependencies resolve from it, and its files are watched. */
  root: string;
  /** The folder the root of the server's URLs is. */
  pages: string;
  port: number;
  /** Import specifiers or prefixes and the files or folders they stand for; the first that matches wins. */
  alias?: Readonly<Record<string, string>>;
  /** Folders outside the root that hold sources of the pages. */
  watch?: readonly string[];
  /** A folder of files served as they are. */
  publicFolder?: string;
  /** URL path suffixes answered by one file each. */
  routes?: Readonly<Record<string, string>>;
}

function serverArguments({ root, pages, port, alias = {}, watch = [], publicFolder, routes = {} }: PagesOptions) {
  function pairs({ flag, record }: { flag: string; record: Readonly<Record<string, string>> }) {
    return Object.entries(record).flatMap(([name, value]) => [flag, `${name}=${value}`]);
  }

  // The compiler needs Node itself, also when Bun runs this
  const isBun = "bun" in process.versions;
  const node = isBun ? "node" : process.execPath;
  return [
    ["--root", root],
    ["--pages", pages],
    ["--port", String(port)],
    ["--node", node],
    pairs({
      flag: "--alias",
      record: alias
    }),
    watch.flatMap(folder => ["--watch", folder]),
    publicFolder === undefined ? [] : ["--public", publicFolder],
    pairs({
      flag: "--route",
      record: routes
    })
  ].flat();
}

/**
 * Serves web view pages with hot swapping, on `web-hot` (built with `cargo` when missing). An open page is never
 * reloaded.
 *
 * @param options - What to serve, and where.
 * @returns The server's origin, how to close it, and a promise of its exit code.
 * @throws {Error} When the server cannot be built or does not start; its output says why.
 * @example
 *   const server = await servePages({ root: ".", pages: "webview", port: 5199 });
 */
export async function servePages(options: PagesOptions) {
  const binary = ensureServerBinary({ name: Binary.PAGES });
  const child = spawn(binary, serverArguments(options), { stdio: ["pipe", "pipe", "inherit"] });
  const exited = new Promise<number | null>(resolve => child.once("exit", resolve));
  const lines = createInterface({ input: child.stdout });
  const origin = await new Promise<string>((resolve, reject) => {
    lines.once("line", resolve);
    child.once("error", reject);
    void exited.then(code => reject(new Error(`web-hot did not start (exit ${code}); see its output above`)));
  });
  return {
    origin,
    exited,
    async close() {
      // The end of its input is what ends the server.
      child.stdin.end();
      await exited;
    }
  };
}
