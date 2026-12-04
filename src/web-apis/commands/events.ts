// What happens to the plugin's own actions, for `commands.onCommand` and `action.onClicked`.

import type { ActionContext } from "#src/protocol/areas/ui/actions.js";
import { createChromeEvent } from "#src/web-apis/events.js";

import { commandNameOf } from "./own-commands.ts";

/** Where the user was when one of the plugin's actions ran, and its name. */
export type ActionClickInfo = ActionContext & { name: string };

export const commandRan = createChromeEvent<[name: string, context: ActionContext]>();
export const actionClicked = createChromeEvent<[info: ActionClickInfo]>();

/** Tells the listeners the user ran one of the plugin's actions. */
export function dispatchCommand({ id, context }: { id: string; context: ActionContext }) {
  const name = commandNameOf(id);
  commandRan.dispatch(name, context);
  actionClicked.dispatch({
    ...context,
    name
  });
}
