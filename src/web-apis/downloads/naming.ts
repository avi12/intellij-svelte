import { open, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

const FALLBACK_NAME = "download";
// What no file system the IDE runs on accepts in a name
const FORBIDDEN = /[<>:"/\\|?*\p{Cc}]/gu;
const ENCODED_NAME = /filename\*\s*=\s*utf-8''([^;]+)/iu;
const PLAIN_NAME = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/iu;

/** The folder downloads go to. */
export function downloadsFolder() {
  return path.join(homedir(), "Downloads");
}

function decode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** A file name from what the server said, then from the address, safe to create. */
export function suggestFilename({ url, contentDisposition }: { url: string; contentDisposition: string | null }) {
  const encoded = ENCODED_NAME.exec(contentDisposition ?? "")?.[1];
  const plain = PLAIN_NAME.exec(contentDisposition ?? "");
  const named = encoded === undefined ? (plain?.[1] ?? plain?.[2]) : decode(encoded);
  const fromUrl = decode(new URL(url).pathname.split("/").at(-1) ?? "");
  const name = (named?.trim() || fromUrl).replaceAll(FORBIDDEN, "_").replace(/^\.+|[. ]+$/gu, "");
  return name || FALLBACK_NAME;
}

/** The absolute path a `filename` option means; one that leaves the Downloads folder throws, as in Chrome. */
export function resolveFilename(filename: string) {
  const parts = filename.split(/[/\\]/u);
  const hasOnlyNames = parts.every(part => part !== "" && part !== "." && part !== "..");
  const isInside = hasOnlyNames && !path.isAbsolute(filename);
  if (!isInside) {
    throw new TypeError(
      `download: "filename" must be a relative path inside the Downloads folder without ".." ` +
        `(got ${JSON.stringify(filename)}); use saveAs to let the user pick another place`
    );
  }

  return path.join(downloadsFolder(), ...parts);
}

/** Creates an empty file at the first free numbered name, so two downloads never take the same one. */
async function reserve(target: string) {
  const { dir, name, ext } = path.parse(target);
  for (let iCopy = 0; ; iCopy++) {
    const candidate = iCopy === 0 ? target : path.join(dir, `${name} (${iCopy})${ext}`);
    try {
      const handle = await open(candidate, "wx");
      await handle.close();
      return candidate;
    } catch (error) {
      const isTaken = error instanceof Error && "code" in error && error.code === "EEXIST";
      if (!isTaken) {
        throw error;
      }
    }
  }
}

/** Moves a finished partial file to its place; `isUniquified` numbers the name instead of replacing a file. */
export async function placeFile({
  partial,
  target,
  isUniquified
}: {
  partial: string;
  target: string;
  isUniquified: boolean;
}) {
  const destination = isUniquified ? await reserve(target) : target;
  try {
    await rename(partial, destination);
  } catch (error) {
    if (isUniquified) {
      await rm(destination, { force: true });
    }

    throw error;
  }

  return destination;
}
