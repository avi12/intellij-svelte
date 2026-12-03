import { ideLink } from "#src/ide/connection.js";
import type { ActionState } from "#src/protocol/areas/ui/actions.js";
import { actionIdOf } from "#src/protocol/areas/ui/actions.js";
import { MessageType } from "#src/protocol/names/message-type.js";

let runningPluginId: string | null = null;
let customIds: Readonly<Record<string, string>> = {};

/** What `actionId` throws when the plugin has no action entrypoint, so nothing told it the plugin's id. */
export class NoActionsError extends Error {
  override readonly name: string = "NoActionsError";

  constructor() {
    super("this plugin has no <name>.action.ts entrypoint, so it has no action to name");
  }
}

/**
 * Tells `actionId` which plugin is running; the entry the build generates lists it when the plugin has actions.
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
 * Tells `actionId` the ids of the actions that name one of their own (`defineAction({ id })`), by entrypoint name.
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
 * The id of one of the plugin's own actions, from the name of its entrypoint file, so the plugin's id is never
 * written twice.
 *
 * @example
 * // entrypoints/show-done.action.ts
 * await setActionState({ actionId: actionId("show-done"), isSelected: true });
 *
 * @param name - The entrypoint's name: `show-done` for `show-done.action.ts`.
 * @returns The id the action has in the IDE (`com.example.todo.show-done`).
 */
export function actionId<Name extends string>(name: Name) {
  if (runningPluginId === null) {
    throw new NoActionsError();
  }

  return (
    customIds[name] ??
    actionIdOf({
      pluginId: runningPluginId,
      name
    })
  );
}

/**
 * Changes how one of the plugin's actions is presented from now on: greyed out, hidden, checked, or renamed.
 * The IDE reads this each time it draws the action; a part left out keeps what it had.
 *
 * @example
 * await setActionState({ actionId: actionId("sync"), isEnabled: false, text: "Syncing…" });
 *
 * @param state - The action's id and the parts to change; rejects for an id the IDE does not know.
 */
export function setActionState(state: ActionState) {
  return ideLink().sendMessage(MessageType.SET_ACTION_STATE, state);
}

/**
 * Runs any action of the IDE, as if the user had picked it, in whatever has the focus.
 *
 * @example
 * await runAction("EditorCopy");
 * await runAction("ReformatCode");
 *
 * @param id - The action's id in the IDE (Settings | Keymap shows them); rejects when there is no such action
 *   or it is not available where the focus is.
 */
export function runAction(id: string) {
  return ideLink().sendMessage(MessageType.RUN_ACTION, { actionId: id });
}
