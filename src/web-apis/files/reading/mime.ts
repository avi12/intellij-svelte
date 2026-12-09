import { extname } from "node:path";

// A browser names a file's type by its extension; these are the ones a plugin's files usually have.
const TYPES = new Map(
  Object.entries({
    ".css": "text/css",
    ".csv": "text/csv",
    ".gif": "image/gif",
    ".htm": "text/html",
    ".html": "text/html",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".js": "text/javascript",
    ".json": "application/json",
    ".md": "text/markdown",
    ".mjs": "text/javascript",
    ".mp3": "audio/mpeg",
    ".mp4": "video/mp4",
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain",
    ".wasm": "application/wasm",
    ".wav": "audio/wav",
    ".webp": "image/webp",
    ".xml": "application/xml",
    ".zip": "application/zip"
  })
);

/** The MIME type of a file by its name, `""` when unknown, as `File.type` is. */
export function mimeTypeOf(name: string) {
  return TYPES.get(extname(name).toLowerCase()) ?? "";
}
