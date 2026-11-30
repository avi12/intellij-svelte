import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

/** Where replaced jars go: beside the plugins folder, so the IDE does not take them for part of a plugin. */
const TRASH_FOLDER = "intellij-svelte-reload-trash";
/** The folder beside the plugins folder through which the IDE's hot-swap agent is handed new classes. */
const SWAP_FOLDER = "intellij-svelte-hotswap";
const ALIVE_WITHIN_MS = 5000;
const ANSWER_TIMEOUT_MS = 15_000;
const ANSWER_POLL_MS = 250;

function jarsIn(folder: string) {
  return existsSync(folder) ? readdirSync(folder).filter(file => file.endsWith(".jar")) : [];
}

/** The plugin as the newest sandbox holds it. */
function sandboxPlugin({ hostDirectory, pluginName }: { hostDirectory: string; pluginName: string }) {
  const sandbox = path.join(hostDirectory, ".intellijPlatform", "sandbox", pluginName);
  const versions = existsSync(sandbox) ? readdirSync(sandbox).toSorted() : [];
  return versions
    .map(version => path.join(sandbox, version, "plugins_runIde", pluginName))
    .findLast(folder => jarsIn(path.join(folder, "lib")).length > 0);
}

/**
 * Puts the plugin, as the sandbox holds it, into the plugins folder of an IDE that may be running. Its mapped jars
 * cannot be overwritten on Windows but can be renamed, so they move out before the new ones are written; an IDE
 * started with `-Didea.auto.reload.plugins=true` then reloads the plugin.
 *
 * @param options - The host project, the plugin's folder name and the IDE's plugins folder.
 * @returns The folder written.
 */
export function attachPlugin({
  hostDirectory,
  pluginName,
  pluginsFolder
}: {
  hostDirectory: string;
  pluginName: string;
  pluginsFolder: string;
}) {
  const source = sandboxPlugin({
    hostDirectory,
    pluginName
  });
  if (source === undefined) {
    throw new Error(`No prepared plugin "${pluginName}" in the sandbox of ${hostDirectory}`);
  }

  const target = path.join(pluginsFolder, pluginName);
  const library = path.join(target, "lib");
  const trash = path.join(pluginsFolder, "..", TRASH_FOLDER);
  mkdirSync(library, { recursive: true });
  mkdirSync(trash, { recursive: true });
  for (const old of readdirSync(trash)) {
    try {
      rmSync(path.join(trash, old), { force: true });
    } catch {
      // The IDE still maps it; a later reload removes it.
    }
  }

  cpSync(path.join(source, "app"), path.join(target, "app"), { recursive: true });
  for (const jar of jarsIn(library)) {
    renameSync(path.join(library, jar), path.join(trash, `${Date.now()}-${jar}`));
  }

  for (const jar of jarsIn(path.join(source, "lib"))) {
    copyFileSync(path.join(source, "lib", jar), path.join(library, jar));
  }

  return target;
}

const AGENT_LOAD_MS = 1500;

/** The jar of the plugin as the newest sandbox holds it: what a sandbox IDE loaded. */
export function sandboxJar({ hostDirectory, pluginName }: { hostDirectory: string; pluginName: string }) {
  const folder = sandboxPlugin({
    hostDirectory,
    pluginName
  });
  const [jar] = folder === undefined ? [] : jarsIn(path.join(folder, "lib"));
  return folder === undefined || jar === undefined ? undefined : path.join(folder, "lib", jar);
}

/**
 * Hands rebuilt classes to a running hot-swap agent (`host/src/hotswap`), which replaces them in the loaded plugin.
 *
 * @param options - The agent's exchange folder, the jar the IDE loaded the plugin from, and the rebuilt jar.
 * @returns What the agent did, or nothing when no agent runs or it could not swap.
 */
export async function swapClasses({
  exchange,
  installed,
  built
}: {
  exchange: string;
  installed: string;
  built: string;
}) {
  const alive = path.join(exchange, "alive");
  const isWatching = existsSync(alive) && Date.now() - statSync(alive).mtimeMs < ALIVE_WITHIN_MS;
  if (!isWatching) {
    return undefined;
  }

  const installedFile = path.join(exchange, "installed.txt");
  const next = path.join(exchange, "next.jar");
  const target = path.resolve(installed);
  const isNewTarget = !existsSync(installedFile) || readFileSync(installedFile, "utf8").trim() !== target;
  if (isNewTarget) {
    // The agent reads the loaded classes from this jar once; a jar handed over before it did would count as seen
    rmSync(next, { force: true });
    writeFileSync(installedFile, target);
    await delay(AGENT_LOAD_MS);
  }

  const answer = path.join(exchange, "result.txt");
  rmSync(answer, { force: true });
  copyFileSync(built, next);
  for (let waited = 0; waited < ANSWER_TIMEOUT_MS; waited += ANSWER_POLL_MS) {
    await delay(ANSWER_POLL_MS);
    const text = existsSync(answer) ? readFileSync(answer, "utf8") : "";
    const [, outcome, ...detail] = text.split(" ");
    if (outcome !== undefined) {
      const said = detail.join(" ");
      if (outcome === "ok") {
        return said;
      }

      console.error(`The running IDE could not swap the classes: ${said}`);
      return undefined;
    }
  }

  return undefined;
}

/**
 * Hands the rebuilt classes to the hot-swap agent of the running IDE, which replaces them in the
 * loaded plugin: nothing unloads, so settings pages, tool windows and their state stay.
 *
 * @param options - The host project, the plugin's folder name and the IDE's plugins folder.
 * @returns What the agent did, or nothing when no agent runs or it could not swap, so the plugin has to be reloaded.
 */
export async function swapPlugin({
  hostDirectory,
  pluginName,
  pluginsFolder
}: {
  hostDirectory: string;
  pluginName: string;
  pluginsFolder: string;
}) {
  const built = sandboxJar({
    hostDirectory,
    pluginName
  });
  const [installed] = jarsIn(path.join(pluginsFolder, pluginName, "lib"));
  if (built === undefined || installed === undefined) {
    return undefined;
  }

  return swapClasses({
    exchange: path.join(pluginsFolder, "..", SWAP_FOLDER),
    installed: path.join(pluginsFolder, pluginName, "lib", installed),
    built
  });
}
