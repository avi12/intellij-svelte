// Which resource files a contribution of a development run reads, so that editing one applies like editing the
// contribution: its stamp changes, and the host registers it again, reading the file from disk.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";

const RESOURCES_PREFIX = `${HostPlace.RESOURCES}/`;
const DESCRIPTORS_PREFIX = "META-INF/";
const BUNDLE_SUFFIX = ".properties";
/** What follows a bundle's name in the file of one of its languages: `_fr`, `_pt_BR`. */
const BUNDLE_LOCALE = /^(?:_[A-Za-z0-9]+)*$/u;

function digestOf(content: Buffer) {
  return createHash("sha1").update(content).digest("hex");
}

/** The files a planned file puts into the host project, each with where it lands. */
function filesOf(file: PlannedFile) {
  if ("text" in file) {
    return [
      {
        to: file.to,
        content: Buffer.from(file.text)
      }
    ];
  }

  if (!statSync(file.from).isDirectory()) {
    return [
      {
        to: file.to,
        content: readFileSync(file.from)
      }
    ];
  }

  return readdirSync(file.from, {
    recursive: true,
    withFileTypes: true
  })
    .filter(entry => entry.isFile())
    .map(entry => {
      const source = path.join(entry.parentPath, entry.name);
      const inside = path.relative(file.from, source).replaceAll(path.sep, "/");
      return {
        to: `${file.to}/${inside}`,
        content: readFileSync(source)
      };
    });
}

/**
 * The plugin's resources among the planned files, but for its descriptors.
 *
 * @param files - What the build copies and writes into the host project.
 * @returns A digest of each file's content, by its path inside the resources.
 * @example
 *   const resources = resourceDigests(declared.files);
 *   resources.has("liveTemplates/Toy.xml");
 */
export function resourceDigests(files: readonly PlannedFile[]) {
  const digests = files
    .flatMap(filesOf)
    .filter(({ to }) => to.startsWith(RESOURCES_PREFIX))
    .map(({ to, content }) => [to.slice(RESOURCES_PREFIX.length), digestOf(content)] as const)
    .filter(([resource]) => !resource.startsWith(DESCRIPTORS_PREFIX));
  return new Map(digests);
}

/** Whether an attribute's value names the resource: its path, its file name, or the bundle it is a language of. */
function isNaming({ value, resource }: { value: string; resource: string }) {
  const named = value.replace(/^\//u, "");
  if (named === "") {
    return false;
  }

  const stem = resource.slice(0, resource.length - path.posix.extname(resource).length);
  const isPath = resource === named || stem === named;
  // `bundledKeymap` names a file of `keymaps/` by its name alone
  const isFileName = path.posix.extname(named) !== "" && resource.endsWith(`/${named}`);
  const bundle = named.replaceAll(".", "/");
  const isBundle =
    resource.endsWith(BUNDLE_SUFFIX) && stem.startsWith(bundle) && BUNDLE_LOCALE.test(stem.slice(bundle.length));
  return isPath || isFileName || isBundle;
}

/**
 * The resources a contribution reads, by what its attributes name.
 *
 * @param options - The values of the element's attributes, and the resources there are.
 * @returns The paths of the resources named, sorted.
 * @example
 *   resourcesNamed({ values: ["messages.Toy"], resources: ["messages/Toy_fr.properties"] });
 */
export function resourcesNamed({ values, resources }: { values: readonly string[]; resources: Iterable<string> }) {
  return [...resources]
    .filter(resource =>
      values.some(value =>
        isNaming({
          value,
          resource
        })
      )
    )
    .toSorted((left, right) => left.localeCompare(right));
}
