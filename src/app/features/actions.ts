import type { PluginFeatureContext } from "#src/app/feature.js";
import type { ActionHandler } from "#src/pipeline/kinds/actions/action.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { dispatchCommand } from "#src/web-apis/commands/events.js";
import { provideActionIds } from "#src/web-apis/commands/own-commands.js";

/**
 * Runs the handler of an action when the user invokes it, giving it where the user was.
 *
 * @param actions - The handler of each action, by the id it has in plugin.xml.
 * @returns The feature `runPlugin` attaches.
 */
export function actionsFeature(actions: Readonly<Record<string, ActionHandler>>) {
  return ({ link, connected, actions: added }: PluginFeatureContext) => {
    link.onMessage(MessageType.ACTION_PERFORMED, async ({ data: { actionId, context } }) => {
      await connected;
      // Read at each run: a development run replaces an edited handler in `actions`
      const action = actions[actionId] ?? added.get(actionId);
      if (!action) {
        throw new Error(`no handler is registered for action "${actionId}"`);
      }

      dispatchCommand({
        id: actionId,
        context
      });
      await action(context);
    });
    return provideActionIds(() => Object.keys(actions));
  };
}
