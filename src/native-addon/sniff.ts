import { isAddonInstalled, runtimeAddon } from "./current.ts";
import type { SniffedMedia } from "./exports.ts";

/** How many bytes of a file's start decide what it is. */
export const SNIFF_BYTES = 4096;

/**
 * What a picture or video is, from its first bytes and never its file name: the one sniffer of the Rust addon.
 *
 * @param head - The first {@link SNIFF_BYTES} bytes of the file (more are ignored).
 * @returns The MIME type (`image/png`, `video/webm`), `null` when the bytes are no supported media, `undefined` when
 *   no addon is loaded (or it is older than the sniffer), so the caller falls back to the extension.
 * @example
 *   const mime = sniffMime(readFileSync("logo.png").subarray(0, SNIFF_BYTES)); // "image/svg+xml" for an SVG named .png
 */
export function sniffMime(head: Uint8Array) {
  if (!isAddonInstalled()) {
    return undefined;
  }

  return runtimeAddon().sniffMedia?.(head);
}

/**
 * Like {@link sniffMime}, and says which extension the content should have when the file's own differs.
 *
 * @param file - The first {@link SNIFF_BYTES} bytes of the file, and its extension (with or without the dot).
 * @returns The MIME type and, when the name disagrees, `expectedExtension` (`webm`); `null` when the bytes are no
 *   supported media; `undefined` when no addon is loaded (or it is older than the sniffer).
 * @example
 *   const sniffed = sniffFile({ head: bytes.subarray(0, SNIFF_BYTES), extension: ".png" });
 *   // { mime: "image/jpeg", expectedExtension: "jpg" } for a JPEG named .png
 */
export function sniffFile({ head, extension }: { head: Uint8Array; extension: string }) {
  if (!isAddonInstalled()) {
    return undefined;
  }

  const addon = runtimeAddon();
  if (addon.sniffMediaFile !== undefined) {
    const sniffed: SniffedMedia | null = addon.sniffMediaFile(head, extension.replace(/^\./u, ""));
    return sniffed;
  }

  const mime = addon.sniffMedia?.(head);
  return mime === undefined || mime === null ? mime : { mime };
}

/**
 * How large a picture says it is, from its header and never decoded: PNG, JPEG, GIF, BMP, WebP, ICO and CUR (the
 * largest picture), and SVG (its `width` and `height`, or its `viewBox`).
 *
 * @param bytes - The file, or its start (a JPEG's size can follow kilobytes of metadata, so pass all of a small file).
 * @returns The size in pixels; `null` for a video, a kind with no size in its header or an SVG with no absolute size;
 *   `undefined` when the addon is older than the sizer. It loads the addon when no one has yet.
 * @throws {Error} When the plugin ships no addon for this platform, naming the file looked for.
 * @example
 *   const size = imageSize(readFileSync("logo.webp")); // { width: 64, height: 64 }
 */
export function imageSize(bytes: Uint8Array) {
  return runtimeAddon().imageSize?.(bytes);
}
