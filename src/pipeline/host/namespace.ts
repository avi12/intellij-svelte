// Each plugin's host gets a package of its own: the platform keys a service by its class name, across plugins, so two
// hosts with the same names would hand one plugin the other's services (`ClassCastException`). Every file is written
// under the shared package and moved here in one pass, so nothing that writes the host has to know the plugin's own.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { HOST_PACKAGE, USER_CODE_FOLDER } from "./host-contract.ts";

const SOURCES = "src";
const NAMING_FILES: ReadonlySet<string> = new Set([".kt", ".java", ".xml", ".json", ".properties"]);
const READABLE_LENGTH = 24;
const HASH_LENGTH = 8;

// Dotted in code and slashed in resource paths. `dev.hot` stays shared: the dev server's class rewriter names it
// (`jvm/classes/fields/names.rs`), it holds no service, and each plugin's class loader has its own copy.
const [first, ...rest] = HOST_PACKAGE.split(".");
const SHARED_NAME = new RegExp(
  `${first}(?<separator>[./])${rest.join("\\k<separator>")}(?!\\w)(?![./]dev[./]hot(?!\\w))`,
  "gu"
);

/** The last part of the plugin's package: readable from its id, unique by its hash. */
function packageSegment(pluginId: string) {
  const words =
    pluginId
      .split(".")
      .at(-1)
      ?.replaceAll(/[^A-Za-z0-9]/gu, "") ?? "";
  const hash = createHash("sha256").update(pluginId).digest("hex").slice(0, HASH_LENGTH);
  return `p_${words.slice(0, READABLE_LENGTH).toLowerCase()}_${hash}`;
}

/**
 * Moves every class name of a written host project into the plugin's own package. The files stay where they are:
 * Kotlin does not tie a folder to a package, and the dev server and the build name sources by their path.
 *
 * @param options - The host folder and the plugin's id.
 * @example
 *   namespaceHost({ hostDirectory: ".intellij-svelte/host", pluginId: "com.example.todo" });
 */
export function namespaceHost({ hostDirectory, pluginId }: { hostDirectory: string; pluginId: string }) {
  const sources = path.join(hostDirectory, SOURCES);
  const userCode = path.join(hostDirectory, USER_CODE_FOLDER);
  const segment = packageSegment(pluginId);
  const entries = readdirSync(sources, {
    recursive: true,
    withFileTypes: true
  });
  for (const entry of entries) {
    const file = path.join(entry.parentPath, entry.name);
    const isHostFile = entry.isFile() && NAMING_FILES.has(path.extname(entry.name)) && !file.startsWith(userCode);
    if (!isHostFile) {
      continue;
    }

    const text = readFileSync(file, "utf8");
    const moved = text.replaceAll(SHARED_NAME, (name: string, separator: string) => `${name}${separator}${segment}`);
    if (moved !== text) {
      writeFileSync(file, moved);
    }
  }
}
