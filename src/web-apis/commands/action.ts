import { ideLink } from "#src/ide/connection.js";
import { publicPath } from "#src/ide/public-files.js";
import { IDE_ICON_PREFIX } from "#src/ide/ui/icon-source.js";
import type { LanguageImage } from "#src/protocol/areas/language/document/language-document.js";
import type { ActionState } from "#src/protocol/areas/ui/actions.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";

import { actionClicked } from "./events.ts";
import { commandIdOf } from "./own-commands.ts";

// Each change is read by the IDE every time it draws the action; a part never changed keeps what it had
// Async, so a name that no action has rejects like any other failure instead of throwing into the caller
async function setState({ name, ...state }: Omit<ActionState, "actionId"> & { name: string }) {
  return ideLink().sendMessage(ActionsMessageType.SET_ACTION_STATE, {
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
 * `chrome.command`: how the plugin's actions look. Where Chrome has one button, the IDE has an action per
 * `<name>.command.ts`, so each call takes the entrypoint's `name`.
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
   * Changes an action's icon: an icon of the IDE or an `.svg`/`.png` file (relative to `public/`) as `path`, or a
   * picture the host draws as `image` (`{ glyph }`, `{ text }`, `{ svg }`, `{ png }`, `{ dataUri }`).
   *
   * @example
   * await action.setIcon({ name: "sync", path: "AllIcons.Actions.Refresh" });
   * await action.setIcon({ name: "sync", image: { text: "3", fontFamily: "Inter" } });
   */
  setIcon(
    options:
      | {
          name: string;
          path: string;
        }
      | {
          name: string;
          image: LanguageImage;
        }
  ) {
    return setState({
      name: options.name,
      icon: "path" in options ? iconNameOf(options.path) : options.image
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
