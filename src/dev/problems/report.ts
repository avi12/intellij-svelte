import { DEV_MANIFEST_ENV } from "#src/pipeline/host/host-contract.js";

/** What starts a line of the app's error stream that `intellij-svelte dev` takes into the problem feed (host-hot's `app_problems.rs`). */
export const PROBLEM_MARKER = "@intellij-svelte/problem ";

const reported = new Set<string>();

/**
 * Tells the problem feed, in a `dev` run only, about a plugin file that works but is not what its name says (a `.png`
 * that holds a JPEG). It goes out once per `key`, as a line on the error stream that `dev` reads from the app's
 * console, so coding agents see it with `intellij-svelte problems`; in a built plugin it does nothing at all.
 *
 * @param problem - `key` (what makes two reports the same, such as the file and its extension), a one line `title` and
 *   the `detail` that names the file and the fix.
 * @returns Whether the report was sent: false in production and for a key reported before.
 * @example
 *   reportAdvice({ key: file, title: "Picture with the wrong extension", detail: `${file} is a WebM; rename it to .webm` });
 */
export function reportAdvice({ key, title, detail }: { key: string; title: string; detail: string }) {
  const isDevelopment = process.env[DEV_MANIFEST_ENV] !== undefined;
  const isSkipped = !isDevelopment || reported.has(key);
  if (isSkipped) {
    return false;
  }

  reported.add(key);
  const news = JSON.stringify({
    state: "raised",
    cause: "advice",
    title,
    detail
  });
  process.stderr.write(`${PROBLEM_MARKER}${news}\n`);
  return true;
}
