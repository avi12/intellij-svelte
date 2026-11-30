import { existsSync } from "node:fs";
import path from "node:path";

import type { Resources } from "./declarative.ts";
import { HostPlace } from "./files.ts";
import type { PlannedFile } from "./files.ts";

const RESERVED = "META-INF/plugin.xml";

function normalise(to: string) {
  return path.posix.normalize(to.replaceAll("\\", "/")).replace(/^\/+/u, "");
}

/**
 * Plans the copy of `resources` into the plugin's resources (themes, colour
 * schemes, keymaps, live and file templates, bundles, icons).
 *
 * @param options - The checked `resources` of the config and the project folder their `from` is relative to.
 * @returns The copies; throws naming the entry whose file is missing, or whose target leaves the resources,
 *   repeats another or is the descriptor the build writes.
 */
export function planResources({ resources, root }: { resources: Resources; root: string }) {
  const seen = new Set<string>();
  const planned: PlannedFile[] = resources.map((resource, index) => {
    const { from, to = from } = typeof resource === "string" ? { from: resource } : resource;
    const key = `resources[${index}]`;
    const source = path.resolve(root, from);
    if (!existsSync(source)) {
      throw new Error(`${key}.from: ${source} does not exist; a resource is a file or folder relative to ${root}`);
    }

    const target = normalise(to);
    const isOutside = path.isAbsolute(to.replace(/^[/\\]+/u, "")) || target.startsWith("..") || target === ".";
    if (isOutside) {
      throw new Error(
        `${key}: "${to}" is outside the plugin's resources; give \`to\` a relative path like themes/my.theme.json`
      );
    }

    if (target === RESERVED) {
      throw new Error(`${key}: ${RESERVED} is written by the build; say it through \`manifest\` and \`declarative\``);
    }

    if (seen.has(target)) {
      throw new Error(`${key}: another resource already goes to "${target}"; give one of them a different \`to\``);
    }

    seen.add(target);
    return {
      from: source,
      to: `${HostPlace.RESOURCES}/${target}`
    };
  });
  return planned;
}
