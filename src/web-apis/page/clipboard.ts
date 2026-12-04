import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import type { ClipboardItem } from "./clipboard-item.ts";
import { contentOf, itemsOf } from "./clipboard-item.ts";

/**
 * The web's `navigator.clipboard` over the IDE's clipboard: `readText`, `writeText`, and `read` and `write` with
 * `ClipboardItem`s of `text/plain`, `text/html` and `image/png`.
 *
 * @example
 *   await clipboard.writeText("copied");
 *   const [item] = await clipboard.read();
 *   const html = item?.types.includes("text/html") ? await (await item.getType("text/html")).text() : "";
 */
export const clipboard = {
  async readText() {
    const text = await ideLink().sendMessage(MessageType.READ_CLIPBOARD);
    return text ?? "";
  },
  async writeText(text: string) {
    await ideLink().sendMessage(MessageType.WRITE_CLIPBOARD, { text });
  },
  async read() {
    return itemsOf(await ideLink().sendMessage(MessageType.READ_CLIPBOARD_ITEMS));
  },
  async write(items: readonly ClipboardItem[]) {
    await ideLink().sendMessage(MessageType.WRITE_CLIPBOARD, await contentOf(items));
  }
} as const;
