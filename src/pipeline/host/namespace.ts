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
// (`jvm/classes/fields/names.rs`), it holds no service, and each plugin's class loader has its own copy. A name already
// in a plugin's package stays, so a file a regeneration left in place is not moved twice.
const [first, ...rest] = HOST_PACKAGE.split(".");
const SHARED_NAME = new RegExp(
  `${first}(?<separator>[./])${rest.join("\\k<separator>")}(?!\\w)(?![./]dev[./]hot(?!\\w))(?![./]p_[a-z0-9]*_[0-9a-f]{${HASH_LENGTH}})`,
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
 * A host file's text with every class name in the plugin's own package; unchanged for a file that names none.
 *
 * @param options - The file's name, its text and the plugin's id.
 * @returns The text a written host project holds.
 * @example
 *   const written = namespacedText({ file: "HostService.kt", text, pluginId: "com.example.todo" });
 */
export function namespacedText({ file, text, pluginId }: { file: string; text: string; pluginId: string }) {
  if (!NAMING_FILES.has(path.extname(file))) {
    return text;
  }

  const segment = packageSegment(pluginId);
  return text.replaceAll(SHARED_NAME, (name: string, separator: string) => `${name}${separator}${segment}`);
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
    const moved = namespacedText({
      file,
      text,
      pluginId
    });
    if (moved !== text) {
      writeFileSync(file, moved);
    }
  }
}
