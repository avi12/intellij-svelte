import { ideLink } from "#src/ide/connection.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
import { CommandsMessageType } from "#src/protocol/areas/web/windows/commands.js";

import { commandRan } from "./events.ts";
import { commandNameOf, findCommandId, ownCommandIds } from "./own-commands.ts";

/** One of the plugin's actions, as `chrome.commands.Command` describes it. */
export interface Command {
  /** The entrypoint's name: `show-done` for `show-done.command.ts`. */
  name: string;

  /** The id the action has in the IDE. */
  id: string;

  /** The text the IDE shows for it. */
  description: string;

  /** The first keyboard shortcut of the active keymap, empty when it has none. */
  shortcut: string;
}

/** `chrome.commands`: the plugin's actions, and running any action of the IDE. */
export const commands = {
  /**
   * The plugin's own commands, with the shortcut the active keymap gives each.
   *
   * @example
   * for (const { name, shortcut } of await commands.getAll()) {
   *   console.error(name, shortcut);
   * }
   */
  async getAll() {
    const found = await ideLink().sendMessage(CommandsMessageType.GET_COMMANDS, { ids: ownCommandIds() });
    return found.map(
      command =>
        ({
          ...command,
          name: commandNameOf(command.id)
        }) satisfies Command
    );
  },
  /**
   * Runs a command, as if the user had picked it, in whatever has the focus: one of the plugin's own by name, or
   * any action of the IDE by id (Settings | Keymap shows them). Rejects when there is no such action or it is not
   * available where the focus is.
   *
   * @example
   * await commands.execute("ReformatCode");
   * await commands.execute("show-done");
   */
  execute(command: string) {
    return ideLink().sendMessage(ActionsMessageType.RUN_ACTION, { actionId: findCommandId(command) ?? command });
  },
  /**
   * Opens Settings | Keymap, where the user changes shortcuts.
   *
   * @example
   * await commands.openShortcutSettings();
   */
  openShortcutSettings() {
    return ideLink().sendMessage(CommandsMessageType.OPEN_SHORTCUT_SETTINGS, {});
  },
  /**
   * The user ran one of the plugin's actions, from a menu, a toolbar or a shortcut.
   *
   * @example
   * commands.onCommand.addListener((name, context) => console.error(name, context.path));
   */
  onCommand: commandRan.event
};
