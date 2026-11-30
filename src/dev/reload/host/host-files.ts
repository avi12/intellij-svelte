// The host project and the sandbox, as files: what a regeneration changed, and the jars the IDE runs.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { DEV_CONTRIBUTIONS_FILE, PLUGIN_XML_FILE } from "#src/pipeline/host/host-contract.js";
import { LSP_FOLDER } from "#src/shims/lsp.js";
import { TEXTMATE_FOLDER } from "#src/shims/textmate.js";

const LOADED_STAMP = "intellij-svelte-loaded";
const SNAPSHOT_ROOT_FILES = ["build.gradle.kts", "settings.gradle.kts", "gradle.properties"];
const DESCRIPTOR = path.join("src", "main", "resources", PLUGIN_XML_FILE);
const contributionsSchema = z.object({
  contributions: z.array(z.object({ resources: z.array(z.string()).optional() }))
});

/** Every file under a folder, at any depth. */
function filesUnder(directory: string) {
  return readdirSync(directory, {
    recursive: true,
    withFileTypes: true
  })
    .filter(entry => entry.isFile())
    .map(entry => path.join(entry.parentPath, entry.name));
}

/** What the host project is made of: its sources and resources, and the files that configure its build. */
export function snapshotHost(hostDirectory: string) {
  const files = [
    ...filesUnder(path.join(hostDirectory, "src")),
    // What languages ship beside the jars, which the host reads from the host project in a development run
    ...[TEXTMATE_FOLDER, LSP_FOLDER].flatMap(folder =>
      existsSync(path.join(hostDirectory, folder)) ? filesUnder(path.join(hostDirectory, folder)) : []
    ),
    ...SNAPSHOT_ROOT_FILES.map(file => path.join(hostDirectory, file))
  ];
  const snapshot = new Map<string, string>();
  for (const file of files) {
    try {
      snapshot.set(
        path.relative(hostDirectory, file).replaceAll(path.sep, "/"),
        createHash("sha1").update(readFileSync(file)).digest("hex")
      );
    } catch {
      // A file a regeneration removed is a change, and is simply absent from the snapshot.
    }
  }

  return snapshot;
}

/**
 * The running IDE maps the plugin's jars into memory, and Windows then refuses to overwrite them. A mapped file can
 * still be renamed, so the old jars move out of the plugin's folder and Gradle writes the new ones in their place.
 */
export function moveJarsAside({ hostDirectory, pluginName }: { hostDirectory: string; pluginName: string }) {
  const sandbox = path.join(hostDirectory, ".intellijPlatform", "sandbox", pluginName);
  if (!existsSync(sandbox)) {
    return;
  }

  for (const version of readdirSync(sandbox)) {
    const library = path.join(sandbox, version, "plugins_runIde", pluginName, "lib");
    const trash = path.join(sandbox, version, "reload-trash");
    if (!existsSync(library)) {
      continue;
    }

    mkdirSync(trash, { recursive: true });
    for (const old of readdirSync(trash)) {
      // The jars of earlier reloads are free once the IDE let go of them; one still mapped stays for the next time.
      rmSync(path.join(trash, old), {
        force: true,
        maxRetries: 0
      });
    }

    for (const jar of readdirSync(library).filter(file => file.endsWith(".jar"))) {
      renameSync(path.join(library, jar), path.join(trash, `${Date.now()}-${jar}`));
    }
  }
}

const SPLIT_JAR = /-(?:base|instrumented)\.jar$|^hotswap-agent\.jar$/u;

/** The plugin's jar `composedJar` wrote, beside the build's intermediate ones and the agent's. */
export function composedJar(hostDirectory: string) {
  const libraries = path.join(hostDirectory, "build", "libs");
  const [jar] = readdirSync(libraries).filter(file => file.endsWith(".jar") && !SPLIT_JAR.test(file));
  return jar === undefined ? undefined : path.join(libraries, jar);
}

/** When the host last reported that it loaded, from the stamp it writes into the sandbox's system folder. */
export function loadStampMs(hostDirectory: string) {
  const sandbox = path.join(hostDirectory, ".intellijPlatform", "sandbox");
  if (!existsSync(sandbox)) {
    return undefined;
  }

  const times = filesUnder(sandbox)
    .filter(file => path.basename(file) === LOADED_STAMP)
    .map(file => statSync(file).mtimeMs);
  return Math.max(0, ...times);
}

/** The jars of the plugin in the sandbox's plugins folder. */
export function sandboxPluginJars(hostDirectory: string) {
  return filesUnder(path.join(hostDirectory, ".intellijPlatform", "sandbox")).filter(
    file => file.endsWith(".jar") && file.includes(`${path.sep}plugins_runIde${path.sep}`)
  );
}

/** Bumps the plugin jars' modification time: the IDE reloads on a jar changed in place, and a rebuilt one may not look so. */
export function touchJars(hostDirectory: string) {
  const now = new Date();
  for (const file of sandboxPluginJars(hostDirectory)) {
    utimesSync(file, now, now);
  }
}

/** The text of the host project's plugin.xml, or nothing when it has none yet. */
export function readDescriptor(hostDirectory: string) {
  try {
    return readFileSync(path.join(hostDirectory, DESCRIPTOR), "utf8");
  } catch {
    return "";
  }
}

/**
 * The resource files a development run's contributions read, which the running host applies by registering them again.
 *
 * @param hostDirectory - The host project.
 * @returns Their paths inside the host project; none when the run registers no contributions live.
 * @example
 *   const resources = readLiveResources(hostDirectory);
 */
export function readLiveResources(hostDirectory: string) {
  const file = path.join(hostDirectory, HostPlace.RESOURCES, DEV_CONTRIBUTIONS_FILE);
  if (!existsSync(file)) {
    return [];
  }

  const { contributions } = contributionsSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  return contributions.flatMap(({ resources = [] }) => resources.map(resource => `${HostPlace.RESOURCES}/${resource}`));
}
