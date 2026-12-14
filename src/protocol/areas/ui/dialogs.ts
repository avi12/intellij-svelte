import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Modal dialogs: the app sends `showMessage`, `showInput` and `showQuickPick`. */
export const DialogsMessageType = {
  SHOW_MESSAGE: "showMessage",
  SHOW_INPUT: "showInput",
  SHOW_QUICK_PICK: "showQuickPick"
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

/** One row of a quick pick: the label the filter matches, and grey text beside and under it. */
const quickPickItemSchema = z.object({
  label: z.string().min(1),
  description: z.string().optional(),
  detail: z.string().optional(),
  /** Selected when the pick opens; only a pick of many has more than one. */
  isPicked: z.boolean().default(false)
});

/** A list to choose from, filtered as the user types; the answer is the indices chosen, or null when closed. */
const showQuickPickSchema = z.object({
  title: z.string().optional(),
  /** The grey hint under the list. */
  placeholder: z.string().optional(),
  items: z.array(quickPickItemSchema).min(1, "a quick pick needs at least one item"),
  canPickMany: z.boolean().default(false),
  /** The filter also matches the description, and the detail. */
  canMatchDescription: z.boolean().default(false),
  canMatchDetail: z.boolean().default(false)
});

/** The payload of a message dialog as a caller writes it, before the defaults are filled in. */
type ShowMessage = z.input<typeof showMessageSchema>;
/** The payload of a text prompt: its title, its message and the text it starts with. */
type ShowInput = z.infer<typeof showInputSchema>;

/** What each message of this area carries and what answering it returns. */
export interface DialogsProtocolMap {
  [DialogsMessageType.SHOW_MESSAGE]: ProtocolWithReturn<ShowMessage, number>;
  [DialogsMessageType.SHOW_INPUT]: ProtocolWithReturn<ShowInput, string | null>;
  [DialogsMessageType.SHOW_QUICK_PICK]: ProtocolWithReturn<z.input<typeof showQuickPickSchema>, number[] | null>;
}

export const DIALOGS_SCHEMAS = {
  [DialogsMessageType.SHOW_MESSAGE]: {
    data: showMessageSchema,
    returns: z.int()
  },
  [DialogsMessageType.SHOW_INPUT]: {
    data: showInputSchema,
    returns: optionalTextSchema
  },
  [DialogsMessageType.SHOW_QUICK_PICK]: {
    data: showQuickPickSchema,
    returns: z.array(z.int().nonnegative()).nullable()
  }
} as const satisfies Record<keyof DialogsProtocolMap, MessageSchemas>;
