import { sanitizeSvg } from "./sanitize-svg.ts";

// Tells an image's format from its first bytes, never from its name or the server's word for it, and makes SVG safe.

const PNG = [0x89, 0x50, 0x4e, 0x47];
const GIF = [0x47, 0x49, 0x46, 0x38];
const JPEG = [0xff, 0xd8, 0xff];
const RIFF = [0x52, 0x49, 0x46, 0x46];
const WEBP_AT = 8;
const WEBP = [0x57, 0x45, 0x42, 0x50];
const SNIFF_LENGTH = 512;

function startsWith({
  bytes,
  signature,
  from = 0
}: {
  bytes: Uint8Array;
  signature: readonly number[];
  from?: number;
}) {
  return signature.every((byte, index) => bytes[from + index] === byte);
}

/**
 * What the host is handed for an image's bytes: SVG source made safe, the bytes of a PNG, GIF or JPEG in base64, or
 * nothing for any other format (WebP among them, which the host cannot decode).
 *
 * @param bytes - The image as read.
 * @returns `{ svg }`, `{ data }` or `null`.
 */
export function decodeImage(bytes: Uint8Array) {
  if (
    [PNG, GIF, JPEG].some(signature =>
      startsWith({
        bytes,
        signature
      })
    )
  ) {
    return { data: Buffer.from(bytes).toString("base64") };
  }

  const isWebp =
    startsWith({
      bytes,
      signature: RIFF
    }) &&
    startsWith({
      bytes,
      signature: WEBP,
      from: WEBP_AT
    });
  if (isWebp) {
    return null;
  }

  const head = Buffer.from(bytes.subarray(0, SNIFF_LENGTH)).toString("utf8");
  if (!head.includes("<svg")) {
    return null;
  }

  const svg = sanitizeSvg(Buffer.from(bytes).toString("utf8"));
  return svg === null ? null : { svg };
}
