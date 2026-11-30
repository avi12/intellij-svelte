import path from "node:path";
import { fileURLToPath } from "node:url";

import { ASSETS_DIRECTORY, ASSETS_ENV } from "#src/pipeline/host/host-contract.js";

/** The error for a name that leaves the assets folder. */
class AssetPathError extends Error {
  override readonly name: string = "AssetPathError";
}

function assetsDirectory() {
  return process.env[ASSETS_ENV] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ASSETS_DIRECTORY);
}

/**
 * The absolute path of a file inside an assets folder; refuses a name that leaves it.
 *
 * @param options - The assets folder and the name of the file in it.
 * @returns The absolute path, with forward slashes.
 */
export function assetPathIn({ directory, name }: { directory: string; name: string }) {
  const resolved = path.resolve(directory, name);
  const isInside = !path.relative(directory, resolved).startsWith("..");
  if (!isInside) {
    throw new AssetPathError(`"${name}" is outside the assets folder; name a file inside assets/`);
  }

  return resolved.replaceAll("\\", "/");
}

/**
 * The absolute path of a file of the project's `assets/` folder, as it is where the plugin runs: the folder itself
 * under `dev`, the copy beside the bundle in the built plugin. Pass it to `<WebView src>` or read it with `node:fs`.
 *
 * @example
 * <WebView src={assetPath("page/index.html")} />
 * @param name - A path inside `assets/`, with forward slashes.
 * @returns The absolute path, with forward slashes.
 */
export function assetPath(name: string) {
  return assetPathIn({
    directory: assetsDirectory(),
    name
  });
}
