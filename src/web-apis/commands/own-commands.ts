// The one place that maps the name of an action entrypoint to the id the IDE knows it by.

import { actionIdOf } from "#src/protocol/areas/ui/actions.js";

let runningPluginId: string | null = null;
let customIds: Readonly<Record<string, string>> = {};
let readActionIds: (() => readonly string[]) | undefined;

function actionIds() {
  return readActionIds?.() ?? [];
}

/** What naming one of the plugin's own commands throws when it has no such action entrypoint. */
export class UnknownCommandError extends Error {
  override readonly name: string = "UnknownCommandError";

  constructor(name: string) {
    super(`the plugin has no command "${name}": add entrypoints/${name}.action.ts, or fix the name`);
  }
}

/**
 * Tells which plugin is running; the entry the build generates lists it when the plugin has actions.
 *
 * @param pluginId - The id of the plugin, from its manifest.
 * @returns The feature `runPlugin` attaches.
 */
export function actionNamesFeature(pluginId: string) {
  return () => {
    runningPluginId = pluginId;
    return () => {
      runningPluginId = null;
    };
  };
}

/**
 * Tells the ids of the actions that name one of their own (`defineAction({ id })`), by entrypoint name.
 *
 * @param ids - The id each such action has in the IDE.
 * @returns The feature `runPlugin` attaches.
 */
export function actionIdsFeature(ids: Readonly<Record<string, string>>) {
  return () => {
    customIds = ids;
    return () => {
      customIds = {};
    };
  };
}

/**
 * Keeps where the ids of the plugin's actions are read from; the feature that runs them calls it.
 *
 * @example
 *   const forget = provideActionIds(() => Object.keys(actions));
 *
 * @param read - The ids as they are now: a development run adds and removes actions.
 * @returns What forgets them.
 */
export function provideActionIds(read: () => readonly string[]) {
  readActionIds = read;
  return () => {
    readActionIds = undefined;
  };
}

/** The name a plugin calls the action by: its entrypoint's name. */
export function commandNameOf(id: string) {
  const custom = Object.entries(customIds).find(([, customId]) => customId === id)?.[0];
  const prefix = `${runningPluginId}.`;
  return custom ?? (id.startsWith(prefix) ? id.slice(prefix.length) : id);
}

/** The ids of the plugin's actions. */
export function ownCommandIds() {
  return [...actionIds()];
}

/** The id of one of the plugin's actions from its name, or `undefined` when it has none of that name. */
export function findCommandId(name: string) {
  return actionIds().find(id => commandNameOf(id) === name);
}

/** The id of one of the plugin's actions from its name; throws `UnknownCommandError` for any other. */
export function commandIdOf(name: string) {
  const custom = customIds[name];
  if (custom !== undefined) {
    return custom;
  }

  if (runningPluginId === null) {
    throw new UnknownCommandError(name);
  }

  return actionIdOf({
    pluginId: runningPluginId,
    name
  });
}
