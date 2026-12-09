import { openAsBlob } from "node:fs";
import { mkdir, opendir, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";

import { FileSystemHandleKind } from "./enums.ts";
import { mimeTypeOf } from "./reading/mime.ts";
import { FileSystemWritableFileStream } from "./writable.ts";

function hasCode(error: unknown, code: string) {
  return error instanceof Error && "code" in error && error.code === code;
}

/** The file's status, or `null` when there is nothing at the path. */
export async function statOrNull(path: string) {
  try {
    return await stat(path);
  } catch (error) {
    if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR")) {
      return null;
    }

    throw error;
  }
}

/**
 * The web's `FileSystemHandle`. `path` is the IDE's addition (the absolute path, which `openFile` takes). There is
 * no permission model: a plugin reads and writes as the user.
 *
 * @example
 *   const [handle] = await showOpenFilePicker();
 *   console.error(handle.kind, handle.name, handle.path);
 */
export abstract class FileSystemHandle {
  abstract readonly kind: FileSystemHandleKind;
  readonly name: string;
  readonly path: string;

  constructor(path: string) {
    this.path = resolve(path);
    this.name = basename(this.path);
  }

  isSameEntry(other: FileSystemHandle) {
    // `relative` compares as the system does: without case on Windows.
    return Promise.resolve(other.kind === this.kind && relative(this.path, other.path) === "");
  }

  async remove({ recursive = false }: { recursive?: boolean } = {}) {
    const isEmptyFolderOnly = this.kind === FileSystemHandleKind.DIRECTORY && !recursive;
    if (isEmptyFolderOnly) {
      await rmdir(this.path);
    } else {
      await rm(this.path, { recursive });
    }
  }
}

/**
 * The web's `FileSystemFileHandle`: `getFile()` reads, `createWritable()` writes.
 *
 * @example
 *   const [handle] = await showOpenFilePicker();
 *   const text = await (await handle.getFile()).text();
 */
export class FileSystemFileHandle extends FileSystemHandle {
  readonly kind = FileSystemHandleKind.FILE;

  /** The file as it is now; its bytes are read only when asked for. */
  async getFile() {
    const { mtimeMs } = await stat(this.path);
    const type = mimeTypeOf(this.name);
    const blob = await openAsBlob(this.path, { type });
    return new File([blob], this.name, {
      type,
      lastModified: Math.floor(mtimeMs)
    });
  }

  createWritable({ keepExistingData = false }: { keepExistingData?: boolean } = {}) {
    return FileSystemWritableFileStream.create({
      target: this.path,
      keepExistingData
    });
  }
}

/**
 * The web's `FileSystemDirectoryHandle`.
 *
 * @example
 *   const folder = await showDirectoryPicker();
 *   for await (const [name, handle] of folder) console.error(handle.kind, name);
 */
export class FileSystemDirectoryHandle extends FileSystemHandle {
  readonly kind = FileSystemHandleKind.DIRECTORY;

  private childPath(name: string) {
    const isPlainName = name !== "" && name !== "." && name !== ".." && !name.includes("/") && !name.includes(sep);
    if (!isPlainName) {
      throw new TypeError(`"${name}" is not the name of an entry; pass one name, not a path`);
    }

    return join(this.path, name);
  }

  private async child({ name, kind, create }: { name: string; kind: FileSystemHandleKind; create: boolean }) {
    const path = this.childPath(name);
    const status = await statOrNull(path);
    const isDirectory = kind === FileSystemHandleKind.DIRECTORY;
    if (status === null) {
      if (!create) {
        throw new DOMException(`${path} does not exist; pass { create: true } to make it`, "NotFoundError");
      }

      await (isDirectory ? mkdir(path) : writeFile(path, "", { flag: "a" }));
    } else if (status.isDirectory() !== isDirectory) {
      throw new DOMException(`${path} is not a ${kind}`, "TypeMismatchError");
    }

    return path;
  }

  async getFileHandle(name: string, { create = false }: { create?: boolean } = {}) {
    return new FileSystemFileHandle(
      await this.child({
        name,
        kind: FileSystemHandleKind.FILE,
        create
      })
    );
  }

  async getDirectoryHandle(name: string, { create = false }: { create?: boolean } = {}) {
    return new FileSystemDirectoryHandle(
      await this.child({
        name,
        kind: FileSystemHandleKind.DIRECTORY,
        create
      })
    );
  }

  async removeEntry(name: string, options: { recursive?: boolean } = {}) {
    const path = this.childPath(name);
    const status = await statOrNull(path);
    if (status === null) {
      throw new DOMException(`${path} does not exist`, "NotFoundError");
    }

    const handle = status.isDirectory() ? new FileSystemDirectoryHandle(path) : new FileSystemFileHandle(path);
    try {
      await handle.remove(options);
    } catch (error) {
      if (hasCode(error, "ENOTEMPTY")) {
        throw new DOMException(`${path} is not empty; pass { recursive: true }`, "InvalidModificationError");
      }

      throw error;
    }
  }

  /** The names from this folder down to `descendant`, or `null` when it is not inside. */
  resolve(descendant: FileSystemHandle) {
    const path = relative(this.path, descendant.path);
    if (path === "") {
      return Promise.resolve<string[] | null>([]);
    }

    const isOutside = path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path);
    return Promise.resolve(isOutside ? null : path.split(sep));
  }

  async *entries() {
    for await (const entry of await opendir(this.path)) {
      const path = join(this.path, entry.name);
      const handle = entry.isDirectory() ? new FileSystemDirectoryHandle(path) : new FileSystemFileHandle(path);
      yield [entry.name, handle] as const;
    }
  }

  async *keys() {
    for await (const [name] of this.entries()) {
      yield name;
    }
  }

  async *values() {
    for await (const [, handle] of this.entries()) {
      yield handle;
    }
  }

  [Symbol.asyncIterator]() {
    return this.entries();
  }
}

/**
 * The handle of a file or folder whose path is known, like the project's, without asking the user: the IDE's
 * `LocalFileSystem.findFileByPath`. `null` when there is nothing there.
 *
 * @example
 *   const { basePath } = await readProjectInfo();
 *   const project = basePath === null ? null : await findFileByPath(basePath);
 */
export async function findFileByPath(path: string) {
  const status = await statOrNull(path);
  if (status === null) {
    return null;
  }

  return status.isDirectory() ? new FileSystemDirectoryHandle(path) : new FileSystemFileHandle(path);
}
