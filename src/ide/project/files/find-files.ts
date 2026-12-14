import { open, readdir, stat } from "node:fs/promises";
import path from "node:path";

import { MEDIA_EXTENSIONS } from "#src/ide/media/generated/media-extensions.js";
import { sniffPicture } from "#src/ide/media/picture.js";
import { SNIFF_BYTES } from "#src/native-addon/sniff.js";

import { FILE_LIMIT, SKIPPED_FOLDERS } from "./skipped-folders.ts";

/** What a file holds, decided by its content: the sniffer reads its first bytes, its extension only picks candidates. */
export const FileKind = {
  /** A still picture: PNG, JPEG, GIF, WebP, AVIF, SVG, ICO... */
  PICTURE: "picture",
  /** A video: MP4, WebM, Matroska, AVI, Ogg... */
  VIDEO: "video"
} as const;

/** One of {@link FileKind}. */
export type FileKind = (typeof FileKind)[keyof typeof FileKind];

const MIME_PREFIXES: Readonly<Record<FileKind, string>> = {
  [FileKind.PICTURE]: "image/",
  [FileKind.VIDEO]: "video/"
};

/** The options of {@link findProjectFiles}. */
export interface FindFilesOptions {
  /** The folders to walk, and files to test as they are (a selection of files and folders). */
  roots: string | readonly string[];
  /** File extensions to keep, with or without the dot, any case (`["svelte"]`). */
  extensions?: readonly string[];
  /** Keep only the files whose content is this kind; a file renamed to another format's extension still counts. */
  kind?: FileKind;
  /** The most files returned; {@link FILE_LIMIT} when left out, `Infinity` for every file. */
  limit?: number;
  /** Folder names skipped besides {@link SKIPPED_FOLDERS}. */
  skip?: readonly string[];
}

function extensionOf(file: string) {
  return path.extname(file).slice(1).toLowerCase();
}

async function headOf(file: string) {
  const handle = await open(file, "r");
  try {
    const buffer = new Uint8Array(SNIFF_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, SNIFF_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

// A file is of a kind when the sniffer says so; with no sniffer loaded, when its extension names that kind
async function isOfKind({ file, kind }: { file: string; kind: FileKind }) {
  const bytes = await headOf(file).catch(() => undefined);
  if (bytes === undefined) {
    return false;
  }

  const mime = sniffPicture({
    file,
    bytes
  });
  if (mime === undefined) {
    return MEDIA_EXTENSIONS[kind].some(extension => extension === extensionOf(file));
  }

  return mime !== null && mime.startsWith(MIME_PREFIXES[kind]);
}

function candidatesOf({ extensions, kind }: { extensions: readonly string[] | undefined; kind: FileKind | undefined }) {
  const wanted = extensions?.map(extension => extension.replace(/^\./u, "").toLowerCase());
  // A kind's candidates are every format the sniffer knows, so a JPEG named .png still counts as a picture
  const media = kind === undefined ? undefined : [...MEDIA_EXTENSIONS.picture, ...MEDIA_EXTENSIONS.video];
  const allowed = [wanted, media].filter(list => list !== undefined);
  return (file: string) => allowed.every(list => list.includes(extensionOf(file)));
}

async function entriesOf(folder: string) {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  return entries.map(entry => ({
    file: path.join(folder, entry.name),
    name: entry.name,
    isFolder: entry.isDirectory(),
    isFile: entry.isFile()
  }));
}

async function splitRoots(roots: readonly string[]) {
  const kinds = await Promise.all(
    roots.map(async root => ({
      root: path.resolve(root),
      isFolder: (await stat(root).catch(() => undefined))?.isDirectory()
    }))
  );
  return {
    folders: kinds.filter(({ isFolder }) => isFolder === true).map(({ root }) => root),
    files: kinds.filter(({ isFolder }) => isFolder === false).map(({ root }) => root)
  };
}

/**
 * Finds files of a project by extension, by what their content is, or both: folders are walked level by level,
 * skipping {@link SKIPPED_FOLDERS} (and `skip`), and the walk stops at `limit`. Pictures and videos are decided by
 * their bytes (the media sniffer), not their names. Symbolic links to folders are not followed.
 *
 * @example
 *   const pictures = await findProjectFiles({ roots: projectRoot, kind: FileKind.PICTURE });
 *   const components = await findProjectFiles({ roots: selectedPaths, extensions: ["svelte"], limit: Infinity });
 *   const logos = await findProjectFiles({ roots: "C:/p/src", extensions: ["svg"], kind: FileKind.PICTURE, limit: 20 });
 * @param options - The `roots`, the `extensions` and `kind` to keep, the `limit` and extra folders to `skip`.
 * @returns Absolute paths, each once, sorted.
 */
export async function findProjectFiles({ roots, extensions, kind, limit = FILE_LIMIT, skip = [] }: FindFilesOptions) {
  const isCandidate = candidatesOf({
    extensions,
    kind
  });
  async function isWanted(file: string) {
    return (
      isCandidate(file) &&
      (kind === undefined ||
        isOfKind({
          file,
          kind
        }))
    );
  }

  const skipped = new Set([...SKIPPED_FOLDERS, ...skip]);
  const { folders: start, files: given } = await splitRoots(typeof roots === "string" ? [roots] : roots);
  const found = new Set<string>();
  async function keep(files: readonly string[]) {
    const kept = await Promise.all(files.map(async file => ((await isWanted(file)) ? file : undefined)));
    for (const file of kept) {
      const isRoom = file !== undefined && found.size < limit;
      if (isRoom) {
        found.add(file);
      }
    }
  }

  await keep(given);
  let folders = start;
  while (folders.length > 0 && found.size < limit) {
    const entries = (await Promise.all(folders.map(entriesOf))).flat();
    await keep(entries.filter(entry => entry.isFile).map(entry => entry.file));
    folders = entries.filter(entry => entry.isFolder && !skipped.has(entry.name)).map(entry => entry.file);
  }

  return [...found].toSorted();
}
