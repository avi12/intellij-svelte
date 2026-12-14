import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { readIconSource } from "#src/ide/ui/icon-source.js";
import { actionIconSchema } from "#src/protocol/areas/ui/actions.js";
import type { TerminalInfo } from "#src/protocol/areas/ui/terminal.js";
import { TerminalMessageType } from "#src/protocol/areas/ui/terminal.js";
import { createChromeEvent } from "#src/web-apis/events.js";
import type { ChromeEvent } from "#src/web-apis/events.js";

import { commandLineOf, commandSchema } from "./command-line.ts";

/** What `createTerminal` takes: only `name` is required. */
const createTerminalOptionsSchema = z
  .object({
    /** The tab's title, and what `terminals.find` looks it up by. */
    name: z.string().min(1, 'a terminal needs a name: createTerminal({ name: "Claude" })'),
    /** The folder the shell starts in: the project's when left out. */
    cwd: z.string().min(1).optional(),
    /** Variables added to the shell's environment. */
    env: z.record(z.string(), z.string()).optional(),
    /**
     * The tab's icon: an icon of the IDE (`"AllIcons.Debugger.Console"`), an `.svg`/`.png` file of `public/`, or a
     * picture (`{ glyph }`, `{ text }`, `{ svg }`, `{ png }`, `{ dataUri }`).
     */
    icon: actionIconSchema.optional(),
    /** `false` opens the tab and leaves the keyboard where it is. */
    isFocused: z.boolean().default(true)
  })
  .and(commandSchema);

/**
 * The options of `createTerminal`: `name`, and optionally the `command` (with `args`) the shell runs as it starts,
 * `cwd`, `env`, `icon` and `isFocused`.
 */
export type CreateTerminalOptions = z.input<typeof createTerminalOptionsSchema>;

/** How `sendText` types its text. */
export interface SendTextOptions {
  /** Presses Enter after the text, so the shell runs it (`true` when left out). */
  readonly shouldExecute?: boolean;
  /**
   * Sends the text as one bracketed paste, so a prompt such as `claude` takes several lines as one input instead of
   * running each (`false` when left out).
   */
  readonly isBracketedPaste?: boolean;
}

/** How a terminal's process ended: its exit code, or `null` when the IDE cannot tell it. */
export interface TerminalExit {
  readonly exitCode: number | null;
}

/** A tab of the IDE's Terminal tool window: one the plugin opened, or one the user did. */
export interface Terminal {
  /** The id the IDE gives the tab while it lives; a new run of the plugin finds the tab under the same id. */
  readonly id: string;
  /** The tab's title when it was found. */
  readonly name: string;
  /** Types text into the terminal, as the user would. */
  sendText(text: string, options?: SendTextOptions): Promise<void>;
  /** Brings the tab forward; `isFocused: false` leaves the keyboard where it is. */
  show(options?: { readonly isFocused?: boolean }): Promise<void>;
  /** Closes the tab, which ends its process. */
  dispose(): Promise<void>;
  /** The terminal's process ended (the tab may stay open, showing its output). */
  readonly onExit: ChromeEvent<[exit: TerminalExit]>;
  /** The tab was closed, by the user or by `dispose`. */
  readonly onClose: ChromeEvent<[]>;
}

/**
 * The handle of a terminal tab the host listed.
 *
 * @example
 *   const terminal = terminalOf({ terminalId: "1", name: "Claude", isRunning: true });
 *
 * @param info - The tab as the host knows it.
 * @returns Its handle.
 */
export function terminalOf({ terminalId, name }: TerminalInfo) {
  // Each event hears the host only while it has listeners
  const exited = createChromeEvent<[exit: TerminalExit]>({
    start: () =>
      ideLink().onMessage(TerminalMessageType.TERMINAL_EXITED, ({ data }) => {
        if (data.terminalId === terminalId) {
          exited.dispatch({ exitCode: data.exitCode });
        }
      })
  });
  const closed = createChromeEvent<[]>({
    start: () =>
      ideLink().onMessage(TerminalMessageType.TERMINAL_CLOSED, ({ data }) => {
        if (data.terminalId === terminalId) {
          closed.dispatch();
        }
      })
  });
  return {
    id: terminalId,
    name,
    sendText(text, { shouldExecute = true, isBracketedPaste = false } = {}) {
      return ideLink().sendMessage(TerminalMessageType.SEND_TERMINAL_TEXT, {
        terminalId,
        text,
        shouldExecute,
        isBracketedPaste
      });
    },
    show({ isFocused = true } = {}) {
      return ideLink().sendMessage(TerminalMessageType.SHOW_TERMINAL, {
        terminalId,
        isFocused
      });
    },
    dispose() {
      return ideLink().sendMessage(TerminalMessageType.CLOSE_TERMINAL, { terminalId });
    },
    onExit: exited.event,
    onClose: closed.event
  } satisfies Terminal;
}

/**
 * Opens a tab in the IDE's Terminal tool window running the user's shell, and types `command` into it as it starts:
 * aliases, `.cmd` launchers and the user's profile work as in a tab they opened. The tab stays open across edits of
 * the plugin and when it stops: find it again with `terminals.find(name)`, or use `terminals.getOrCreate`.
 *
 * @example
 *   const claude = await createTerminal({ name: "Claude", command: "claude" });
 *   await claude.sendText("@src/app.ts#L4-9 ", { shouldExecute: false });
 *
 * @see https://plugins.jetbrains.com/docs/intellij/embedded-terminal.html
 * @param options - `name`, and optionally `command`, `args`, `cwd`, `env`, `icon`, `isFocused`.
 * @returns The terminal's handle.
 */
export async function createTerminal(options: CreateTerminalOptions) {
  const parsed = createTerminalOptionsSchema.safeParse(options);
  if (!parsed.success) {
    throw new Error(`createTerminal: ${z.prettifyError(parsed.error)}`);
  }

  const { name, cwd, env, icon, isFocused } = parsed.data;
  const info = await ideLink().sendMessage(TerminalMessageType.CREATE_TERMINAL, {
    name,
    commandLine: commandLineOf(parsed.data),
    cwd,
    env,
    icon: typeof icon === "string" ? readIconSource(icon) : icon,
    isFocused
  });
  return terminalOf(info);
}
