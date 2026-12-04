import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * The web's `navigator.clipboard`, text only: `readText()` and `writeText(text)` over the IDE's clipboard.
 *
 * @example
 *   await clipboard.writeText("copied");
 */
export const clipboard = {
  async readText() {
    const text = await ideLink().sendMessage(MessageType.READ_CLIPBOARD);
    return text ?? "";
  },
  async writeText(text: string) {
    await ideLink().sendMessage(MessageType.WRITE_CLIPBOARD, { text });
  }
} as const;
