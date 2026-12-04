import type { ClipboardContent } from "#src/protocol/areas/platform/clipboard.js";

import { ClipboardMimeType } from "./enums.ts";

type ClipboardData = string | Blob;

const SUPPORTED: readonly string[] = Object.values(ClipboardMimeType);

/**
 * The web's `ClipboardItem`: one thing on the clipboard in one or more formats.
 *
 * @example
 *   await clipboard.write([new ClipboardItem({ "text/plain": "a", "text/html": "<b>a</b>" })]);
 */
export class ClipboardItem {
  readonly types: readonly string[];
  private readonly data: ReadonlyMap<string, ClipboardData | PromiseLike<ClipboardData>>;

  constructor(items: Readonly<Record<string, ClipboardData | PromiseLike<ClipboardData>>>) {
    this.data = new Map(Object.entries(items));
    this.types = [...this.data.keys()];

    if (this.types.length === 0) {
      throw new TypeError("A ClipboardItem needs at least one format");
    }
  }

  static supports(type: string) {
    return SUPPORTED.includes(type);
  }

  async getType(type: string) {
    const value = await this.data.get(type);
    if (value === undefined) {
      throw new DOMException(`The item has no ${type}`, "NotFoundError");
    }

    return typeof value === "string" ? new Blob([value], { type }) : value;
  }
}

/** What the host holds, as the one item the web's `read()` answers; nothing for an empty clipboard. */
export function itemsOf({ text, html, png }: ClipboardContent) {
  const items: Record<string, Blob> = {};
  if (text !== undefined) {
    items[ClipboardMimeType.TEXT] = new Blob([text], { type: ClipboardMimeType.TEXT });
  }

  if (html !== undefined) {
    items[ClipboardMimeType.HTML] = new Blob([html], { type: ClipboardMimeType.HTML });
  }

  if (png !== undefined) {
    items[ClipboardMimeType.PNG] = new Blob([Buffer.from(png, "base64")], { type: ClipboardMimeType.PNG });
  }

  return Object.keys(items).length === 0 ? [] : [new ClipboardItem(items)];
}

/** What `write` sends the host: like a browser, one item, and only the formats it can hold. */
export async function contentOf(items: readonly ClipboardItem[]) {
  const [item] = items;
  const isOneItem = item !== undefined && items.length === 1;
  if (!isOneItem) {
    throw new DOMException("The clipboard takes exactly one ClipboardItem", "NotAllowedError");
  }

  const content: ClipboardContent = {};
  for (const type of item.types) {
    const isSupported = ClipboardItem.supports(type);
    if (!isSupported) {
      throw new DOMException(`The clipboard cannot hold ${type}; use ${SUPPORTED.join(", ")}`, "NotAllowedError");
    }

    const blob = await item.getType(type);
    const isImage = type === ClipboardMimeType.PNG;
    const isHtml = type === ClipboardMimeType.HTML;
    if (isImage) {
      content.png = Buffer.from(await blob.arrayBuffer()).toString("base64");
    } else if (isHtml) {
      content.html = await blob.text();
    } else {
      content.text = await blob.text();
    }
  }

  return content;
}
