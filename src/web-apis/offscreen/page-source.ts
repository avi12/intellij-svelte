// Where a hidden or floating page is read from, and how an edit of it reaches the page under `dev`.

import { watch } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { publicPath } from "#src/ide/public-files.js";
import { PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";

/** An editor writes a file in several steps: one reload follows the last of them. */
const QUIET_MS = 100;
const REMOTE = /^https?:/iu;
const FILE_URL = /^file:/iu;

/**
 * What the host loads for a `url`: an `http(s)` address as it is, else the absolute path of the page, where a
 * relative name is a file of `public/`, as an extension's is a file of the extension.
 *
 * @param url - An address, a `file:` URL, an absolute path or a name inside `public/`.
 * @returns The `address` for the host and the local `file`, `null` for a remote page.
 * @example
 *   pageSource("offscreen.html");
 */
export function pageSource(url: string) {
  if (REMOTE.test(url)) {
    return {
      address: url,
      file: null
    };
  }

  const named = FILE_URL.test(url) ? fileURLToPath(url) : url;
  const file = path.isAbsolute(named) ? named : publicPath(named);
  return {
    address: file,
    file
  };
}

/**
 * Under `dev`, calls `reload` after an edit of the page or of a file beside or below it, so the edit applies to the
 * open page. Does nothing in a built plugin.
 *
 * @param options - The page.
 * @param options.file - The page's file, `null` for a remote one.
 * @param options.reload - What loads the page again.
 * @returns What stops watching.
 * @example
 *   const stop = reloadOnEdit({ file: "/plugin/public/offscreen.html", reload });
 */
export function reloadOnEdit({ file, reload }: { file: string | null; reload: () => void }) {
  const isWatched = file !== null && process.env[PUBLIC_ENV] !== undefined;
  if (!isWatched) {
    return () => {};
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const watcher = watch(path.dirname(file), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(reload, QUIET_MS);
  });
  watcher.unref();
  return () => {
    clearTimeout(timer);
    watcher.close();
  };
}
