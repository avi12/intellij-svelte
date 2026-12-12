import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * The active text editor: file, text, selection and caret, or `null` when no editor is open.
 *
 * @example
 *   const editor = await readEditor();
 *   console.log(editor?.path, editor?.selectedText);
 */
export function readEditor() {
  return ideLink().sendMessage(MessageType.READ_EDITOR);
}
