import path from "node:path";

import { reportAdvice } from "#src/dev/problems/report.js";
import { SNIFF_BYTES, sniffFile } from "#src/native-addon/sniff.js";

/**
 * What a picture file is, from its content and never its name (the Rust sniffer's decision, the same one every preview
 * uses). A file whose extension names another format is used as what it is, and `dev` tells the problem feed once:
 * which file, which extension, what it holds, and the name it should have.
 *
 * @param picture - The `file`'s path and its `bytes` (the start is enough).
 * @returns The MIME type (`image/png`, `image/svg+xml`); `null` when the bytes are no supported media; `undefined`
 *   when no addon is loaded, so the caller falls back to the extension.
 * @example
 *   const mime = sniffPicture({ file: "C:/p/public/logo.png", bytes: readFileSync("C:/p/public/logo.png") });
 *   // "image/jpeg" for a JPEG named logo.png, and the feed says: rename it to .jpg
 */
export function sniffPicture({ file, bytes }: { file: string; bytes: Uint8Array }) {
  const extension = path.extname(file);
  const sniffed = sniffFile({
    head: bytes.subarray(0, SNIFF_BYTES),
    extension
  });
  if (sniffed === undefined || sniffed === null) {
    return sniffed;
  }

  const { mime, expectedExtension } = sniffed;
  if (expectedExtension !== undefined && expectedExtension !== null) {
    reportAdvice({
      key: `${file}|${extension.toLowerCase()}`,
      title: `${path.basename(file)} is named ${extension} but holds ${mime}`,
      detail: `${file} is named ${extension} but its content is ${mime}; it is used as ${mime}. Rename it to .${expectedExtension}.`
    });
  }

  return mime;
}
