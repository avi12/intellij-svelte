import { isAddonInstalled, runtimeAddon } from "./current.ts";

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
