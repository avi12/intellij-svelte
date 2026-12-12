import { ideLink } from "#src/ide/connection.js";
import { publicPath } from "#src/ide/public-files.js";
import { IDE_ICON_PREFIX } from "#src/ide/ui/icon-source.js";
import type { ActionState } from "#src/protocol/areas/ui/actions.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { actionClicked } from "./events.ts";
import { commandIdOf } from "./own-commands.ts";

// Each change is read by the IDE every time it draws the action; a part never changed keeps what it had
// Async, so a name that no action has rejects like any other failure instead of throwing into the caller
async function setState({ name, ...state }: Omit<ActionState, "actionId"> & { name: string }) {
  return ideLink().sendMessage(MessageType.SET_ACTION_STATE, {
    actionId: commandIdOf(name),
    ...state
  });
}

// A relative path is a file of public/; the host reads the file itself, so the IDE picks its `_dark` sibling
function iconNameOf(path: string) {
  const isAsIs = path.startsWith(IDE_ICON_PREFIX) || path.startsWith("file:") || /^(?:[A-Za-z]:)?[/\\]/u.test(path);
  return isAsIs ? path : publicPath(path);
}

/**
 * `chrome.action`: how the plugin's actions look. Where Chrome has one button, the IDE has an action per
 * `<name>.action.ts`, so each call takes the entrypoint's `name`.
 */
export const action = {
  /**
   * Renames an action.
   *
   * @example
   * await action.setTitle({ name: "sync", title: "Syncing" });
   */
  setTitle({ name, title }: { name: string; title: string }) {
    return setState({
      name,
      text: title
    });
  },
  /**
   * Changes an action's icon: an icon of the IDE, or an `.svg` or `.png` file (relative to `public/`).
   *
   * @example
   * await action.setIcon({ name: "sync", path: "AllIcons.Actions.Refresh" });
   */
  setIcon({ name, path }: { name: string; path: string }) {
    return setState({
      name,
      icon: iconNameOf(path)
    });
  },
  /**
   * Lets the action run again.
   *
   * @example
   * await action.enable("sync");
   */
  enable(name: string) {
    return setState({
      name,
      isEnabled: true
    });
  },
  /**
   * Greys the action out.
   *
   * @example
   * await action.disable("sync");
   */
  disable(name: string) {
    return setState({
      name,
      isEnabled: false
    });
  },
  /**
   * Shows or hides the action (the IDE has this; Chrome does not).
   *
   * @example
   * await action.setVisible({ name: "sync", isVisible: false });
   */
  setVisible({ name, isVisible }: { name: string; isVisible: boolean }) {
    return setState({
      name,
      isVisible
    });
  },
  /**
   * Checks or unchecks a toggle action (`isToggle`; the IDE has this; Chrome does not).
   *
   * @example
   * await action.setSelected({ name: "show-done", isSelected: true });
   */
  setSelected({ name, isSelected }: { name: string; isSelected: boolean }) {
    return setState({
      name,
      isSelected
    });
  },
  /**
   * The user clicked one of the plugin's actions; `info.name` says which, the rest where.
   *
   * @example
   * action.onClicked.addListener(({ name, path }) => console.error(name, path));
   */
  onClicked: actionClicked.event
};
