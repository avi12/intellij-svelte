import { ideLink } from "#src/ide/connection.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";

/**
 * The active text editor: file, text, selection and caret, or `null` when no editor is open.
 *
 * @example
 *   const editor = await readEditor();
 *   console.log(editor?.path, editor?.selectedText);
 */
export function readEditor() {
  return ideLink().sendMessage(EditorMessageType.READ_EDITOR);
}
