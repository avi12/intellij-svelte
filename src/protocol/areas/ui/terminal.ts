import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { actionIconSchema } from "#src/protocol/areas/ui/actions.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The IDE's terminal: the app sends all but `terminalExited` and `terminalClosed`, which the host sends. */
export const TerminalMessageType = {
  CREATE_TERMINAL: "createTerminal",
  LIST_TERMINALS: "listTerminals",
  SHOW_TERMINAL: "showTerminal",
  SEND_TERMINAL_TEXT: "sendTerminalText",
  CLOSE_TERMINAL: "closeTerminal",
  TERMINAL_EXITED: "terminalExited",
  TERMINAL_CLOSED: "terminalClosed"
} as const;

/** The id the host gives a terminal tab, for as long as the IDE runs. */
const terminalIdSchema = z.string().min(1);

/** A new tab of the Terminal tool window, as the host opens it. */
const createTerminalSchema = z.object({
  /** The tab's title, and what `terminals.find` looks it up by. */
  name: z.string().min(1, 'a terminal needs a name: createTerminal({ name: "Claude" })'),
  /** What the tab's shell runs as it starts, as if typed (`claude --resume`); none leaves the shell at its prompt. */
  commandLine: z.string().min(1).optional(),
  /** The folder the shell starts in: the project's when left out. */
  cwd: z.string().min(1).optional(),
  /** Variables added to the shell's environment. */
  env: z.record(z.string(), z.string()).optional(),
  /** The tab's icon: an icon of the IDE, an image file, or a picture, as an action's `icon` takes it. */
  icon: actionIconSchema.optional(),
  /** `false` opens the tab and leaves the keyboard where it is. */
  isFocused: z.boolean().default(true)
});

/** A terminal tab as the host knows it. */
const terminalInfoSchema = z.object({
  terminalId: terminalIdSchema,
  name: z.string(),
  /** Whether its process still runs. */
  isRunning: z.boolean()
});

/** Text for a terminal's process, as if typed or pasted. */
const sendTerminalTextSchema = z.object({
  terminalId: terminalIdSchema,
  text: z.string(),
  /** Presses Enter after the text, so the shell runs it. */
  shouldExecute: z.boolean().default(true),
  /** Wraps the text in bracketed paste, so a prompt (a shell, `claude`) takes several lines as one paste. */
  isBracketedPaste: z.boolean().default(false)
});

/** A terminal tab to bring forward. */
const showTerminalSchema = z.object({
  terminalId: terminalIdSchema,
  isFocused: z.boolean().default(true)
});

/** A terminal tab, by id. */
const terminalRefSchema = z.object({ terminalId: terminalIdSchema });

/** A terminal's process ended; `exitCode` is null when the IDE cannot tell it. */
const terminalExitedSchema = z.object({
  terminalId: terminalIdSchema,
  exitCode: z.number().int().nullable()
});

/** The payload opening a terminal tab. */
type CreateTerminal = z.input<typeof createTerminalSchema>;
/** A terminal tab as the host lists it. */
export type TerminalInfo = z.infer<typeof terminalInfoSchema>;
/** The payload carrying text for a terminal. */
type SendTerminalText = z.input<typeof sendTerminalTextSchema>;
/** The payload naming a terminal to show. */
type ShowTerminal = z.input<typeof showTerminalSchema>;
/** The payload naming one terminal. */
type TerminalRef = z.infer<typeof terminalRefSchema>;
/** The report that a terminal's process ended. */
export type TerminalExited = z.infer<typeof terminalExitedSchema>;

/** What each message of this area carries and what answering it returns. */
export interface TerminalProtocolMap {
  [TerminalMessageType.CREATE_TERMINAL]: ProtocolWithReturn<CreateTerminal, TerminalInfo>;
  [TerminalMessageType.LIST_TERMINALS]: ProtocolWithReturn<void, TerminalInfo[]>;
  [TerminalMessageType.SHOW_TERMINAL]: ProtocolWithReturn<ShowTerminal, void>;
  [TerminalMessageType.SEND_TERMINAL_TEXT]: ProtocolWithReturn<SendTerminalText, void>;
  [TerminalMessageType.CLOSE_TERMINAL]: ProtocolWithReturn<TerminalRef, void>;
  [TerminalMessageType.TERMINAL_EXITED]: ProtocolWithReturn<TerminalExited, void>;
  [TerminalMessageType.TERMINAL_CLOSED]: ProtocolWithReturn<TerminalRef, void>;
}

export const TERMINAL_SCHEMAS = {
  [TerminalMessageType.CREATE_TERMINAL]: {
    data: createTerminalSchema,
    returns: terminalInfoSchema
  },
  [TerminalMessageType.LIST_TERMINALS]: {
    data: nothingSchema,
    returns: z.array(terminalInfoSchema)
  },
  [TerminalMessageType.SHOW_TERMINAL]: {
    data: showTerminalSchema,
    returns: nothingSchema
  },
  [TerminalMessageType.SEND_TERMINAL_TEXT]: {
    data: sendTerminalTextSchema,
    returns: nothingSchema
  },
  [TerminalMessageType.CLOSE_TERMINAL]: {
    data: terminalRefSchema,
    returns: nothingSchema
  },
  [TerminalMessageType.TERMINAL_EXITED]: {
    data: terminalExitedSchema,
    returns: nothingSchema
  },
  [TerminalMessageType.TERMINAL_CLOSED]: {
    data: terminalRefSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof TerminalProtocolMap, MessageSchemas>;
