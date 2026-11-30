import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Modal dialogs: the app sends `showMessage` and `showInput`. */
export const DialogsMessageType = {
  SHOW_MESSAGE: "showMessage",
  SHOW_INPUT: "showInput"
} as const;

/**
 * The icon of a message dialog.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/dialog-wrapper.html
 */
export const MessageIcon = {
  /** The information icon. */
  INFORMATION: "information",
  /** The warning icon. */
  WARNING: "warning",
  /** The error icon. */
  ERROR: "error",
  /** The question icon. */
  QUESTION: "question"
} as const;

/** One of `MessageIcon`'s values. */
export type MessageIcon = (typeof MessageIcon)[keyof typeof MessageIcon];

/** A modal message with buttons; the answer is the index of the button pressed, or -1 when closed. */
const showMessageSchema = z.object({
  title: z.string(),
  message: z.string(),
  buttons: z.array(z.string()).min(1),
  icon: z.enum(MessageIcon).default(MessageIcon.INFORMATION)
});

/** A modal question with a text field; the answer is the text, or null when cancelled. */
const showInputSchema = z.object({
  title: z.string(),
  message: z.string(),
  initialValue: z.string()
});

/** The payload of a message dialog as a caller writes it, before the defaults are filled in. */
type ShowMessage = z.input<typeof showMessageSchema>;
/** The payload of a text prompt: its title, its message and the text it starts with. */
type ShowInput = z.infer<typeof showInputSchema>;

/** What each message of this area carries and what answering it returns. */
export interface DialogsProtocolMap {
  [DialogsMessageType.SHOW_MESSAGE]: ProtocolWithReturn<ShowMessage, number>;
  [DialogsMessageType.SHOW_INPUT]: ProtocolWithReturn<ShowInput, string | null>;
}

export const DIALOGS_SCHEMAS = {
  [DialogsMessageType.SHOW_MESSAGE]: {
    data: showMessageSchema,
    returns: z.int()
  },
  [DialogsMessageType.SHOW_INPUT]: {
    data: showInputSchema,
    returns: optionalTextSchema
  }
} as const satisfies Record<keyof DialogsProtocolMap, MessageSchemas>;
