import { ideLink } from "#src/ide/connection.js";
import { MessageIcon } from "#src/protocol/areas/ui/dialogs.js";
import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";

const OK_LABEL = "OK";
const CANCEL_LABEL = "Cancel";
const OK_BUTTON = 0;

// The web's alert, confirm and prompt block the page; a plugin cannot block
// the IDE from another process, so each returns a promise to await instead.

/**
 * The web's `alert`, as a modal IDE message; resolves when it is closed.
 *
 * @example
 *   await alert("Saved");
 */
export async function alert(message: string) {
  await ideLink().sendMessage(DialogsMessageType.SHOW_MESSAGE, {
    title: "",
    message,
    buttons: [OK_LABEL],
    icon: MessageIcon.INFORMATION
  });
}

/**
 * The web's `confirm`; resolves `true` when the user pressed OK.
 *
 * @example
 *   if (await confirm("Delete all?")) clear();
 */
export async function confirm(message: string) {
  const button = await ideLink().sendMessage(DialogsMessageType.SHOW_MESSAGE, {
    title: "",
    message,
    buttons: [OK_LABEL, CANCEL_LABEL],
    icon: MessageIcon.QUESTION
  });
  return button === OK_BUTTON;
}

// Positional, as the web's prompt is.
/**
 * The web's `prompt`; resolves with the text, or `null` when cancelled.
 *
 * @example
 *   const name = await prompt("Name", "todo");
 */
export function prompt(message: string, initialValue = "") {
  return ideLink().sendMessage(DialogsMessageType.SHOW_INPUT, {
    title: "",
    message,
    initialValue
  });
}
