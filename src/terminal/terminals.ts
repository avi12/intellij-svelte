import { ideLink } from "#src/ide/connection.js";
import { TerminalMessageType } from "#src/protocol/areas/ui/terminal.js";

import { createTerminal, terminalOf } from "./terminal.ts";
import type { CreateTerminalOptions } from "./terminal.ts";

/** Every tab of the Terminal tool window, in the order it shows them. */
async function getAll() {
  const listed = await ideLink().sendMessage(TerminalMessageType.LIST_TERMINALS);
  return listed.map(terminalOf);
}

/** The first tab with this title, or `undefined`. */
async function find(name: string) {
  return (await getAll()).find(terminal => terminal.name === name);
}

/**
 * The tabs of the IDE's Terminal tool window, the user's own included: what `vscode.window.terminals` lists.
 */
export const terminals = {
  /**
   * Every terminal tab, in the order the tool window shows them.
   *
   * @example
   * const names = (await terminals.getAll()).map(({ name }) => name);
   */
  getAll,
  /**
   * The first tab with this title, or `undefined`.
   *
   * @example
   * const claude = await terminals.find("Claude");
   * await claude?.show();
   */
  find,
  /**
   * The tab named `options.name` when one is open (its process may have ended), else a new one: what a plugin calls
   * each time, so an edit or a restart of the plugin reuses the tab the user works in.
   *
   * @example
   * const claude = await terminals.getOrCreate({ name: "Claude", command: "claude" });
   * await claude.show();
   */
  async getOrCreate(options: CreateTerminalOptions) {
    return (await find(options.name)) ?? createTerminal(options);
  }
};
