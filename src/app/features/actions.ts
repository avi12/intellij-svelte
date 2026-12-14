import type { PluginFeatureContext } from "#src/app/feature.js";
import type { ActionHandler } from "#src/pipeline/kinds/actions/action.js";
import type { ActionUpdater } from "#src/pipeline/kinds/actions/action.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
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
    link.onMessage(ActionsMessageType.ACTION_PERFORMED, async ({ data: { actionId, context } }) => {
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

const updaters = new Map<string, ActionUpdater>();
let publishUpdaters: (() => void) | undefined;

/**
 * Takes the `update` of one action, or forgets it, and tells the host which actions to ask.
 *
 * @param options - The action's id and its `update`, or nothing when it has none.
 */
export function setActionUpdater({ id, update }: { id: string; update: ActionUpdater | undefined }) {
  const isListedBefore = updaters.has(id);
  if (update) {
    updaters.set(id, update);
  } else {
    updaters.delete(id);
  }

  const isListed = updaters.has(id);
  if (isListedBefore !== isListed) {
    publishUpdaters?.();
  }
}

/**
 * Answers the host with how an action looks where it is about to be drawn.
 *
 * @param updates - The `update` of each action, by its id; one without is `undefined`.
 * @returns The feature `runPlugin` attaches.
 */
export function actionUpdatesFeature(updates: Readonly<Record<string, ActionUpdater | undefined>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    updaters.clear();
    for (const [id, update] of Object.entries(updates)) {
      if (update) {
        updaters.set(id, update);
      }
    }

    publishUpdaters = () => {
      void connected.then(() =>
        link.sendMessage(ActionsMessageType.SET_ACTION_UPDATERS, { actionIds: [...updaters.keys()] })
      );
    };
    publishUpdaters();
    const stop = link.onMessage(ActionsMessageType.UPDATE_ACTION, async ({ data: { actionId, context } }) => {
      await connected;
      return (await updaters.get(actionId)?.(context)) ?? {};
    });
    return () => {
      publishUpdaters = undefined;
      stop();
    };
  };
}
