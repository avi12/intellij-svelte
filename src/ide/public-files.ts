import path from "node:path";
import { fileURLToPath } from "node:url";

import { PUBLIC_DIRECTORY, PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";

/** The error for a name that leaves the public folder. */
class PublicPathError extends Error {
  override readonly name: string = "PublicPathError";
}

function publicDirectory() {
  return process.env[PUBLIC_ENV] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), PUBLIC_DIRECTORY);
}

/**
 * The absolute path of a file inside a public folder; refuses a name that leaves it.
 *
 * @param options - The public folder and the name of the file in it.
 * @returns The absolute path, with forward slashes.
 * @example
 *   publicPathIn({ directory: "/plugin/public", name: "page/index.html" });
 */
export function publicPathIn({ directory, name }: { directory: string; name: string }) {
  const resolved = path.resolve(directory, name);
  const isInside = !path.relative(directory, resolved).startsWith("..");
  if (!isInside) {
    throw new PublicPathError(`"${name}" is outside the public folder; name a file inside public/`);
  }

  return resolved.replaceAll("\\", "/");
}

/**
 * The absolute path of a file of the project's `public/` folder, as it is where the plugin runs: the folder itself
 * under `dev`, the copy beside the bundle in the built plugin. Pass it to `<WebView src>` or read it with `node:fs`.
 *
 * @example
 * <WebView src={publicPath("page/index.html")} />
 * @param name - A path inside `public/`, with forward slashes.
 * @returns The absolute path, with forward slashes.
 */
export function publicPath(name: string) {
  return publicPathIn({
    directory: publicDirectory(),
    name
  });
}
