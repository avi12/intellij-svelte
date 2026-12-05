import { randomUUID } from "node:crypto";
import { copyFile, open, rename, rm } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";

import { holdUntilStop } from "#src/ide/session.js";

import { WriteCommandType } from "./enums.ts";

type WriteData = string | Blob | ArrayBuffer | ArrayBufferView;

/** What `write` takes: data written at the cursor, or one of the web's `WriteParams`. */
export type FileSystemWriteChunk =
  | WriteData
  | {
      readonly type: typeof WriteCommandType.WRITE;
      readonly data: WriteData;
      readonly position?: number;
    }
  | {
      readonly type: typeof WriteCommandType.SEEK;
      readonly position: number;
    }
  | {
      readonly type: typeof WriteCommandType.TRUNCATE;
      readonly size: number;
    };

function isData(chunk: FileSystemWriteChunk): chunk is WriteData {
  return (
    typeof chunk === "string" || chunk instanceof Blob || chunk instanceof ArrayBuffer || ArrayBuffer.isView(chunk)
  );
}

function bytesOf(data: string | ArrayBuffer | ArrayBufferView) {
  if (typeof data === "string") {
    return Buffer.from(data);
  }

  return ArrayBuffer.isView(data)
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    : new Uint8Array(data);
}

/** The swap file a writable fills, and its cursor; the target changes only when it is closed. */
class SwapFile {
  private position = 0;
  private isDiscarded = false;

  private readonly file: FileHandle;
  private readonly path: string;

  constructor({ file, path }: { file: FileHandle; path: string }) {
    this.file = file;
    this.path = path;
  }

  private async put(data: WriteData) {
    const chunks = data instanceof Blob ? data.stream() : [bytesOf(data)];
    for await (const bytes of chunks) {
      let written = 0;
      while (written < bytes.byteLength) {
        const { bytesWritten } = await this.file.write(bytes, written, bytes.byteLength - written, this.position);
        written += bytesWritten;
        this.position += bytesWritten;
      }
    }
  }

  async apply(chunk: FileSystemWriteChunk) {
    if (isData(chunk)) {
      await this.put(chunk);
    } else if (chunk.type === WriteCommandType.SEEK) {
      this.position = chunk.position;
    } else if (chunk.type === WriteCommandType.TRUNCATE) {
      await this.file.truncate(chunk.size);
      this.position = Math.min(this.position, chunk.size);
    } else {
      this.position = chunk.position ?? this.position;
      await this.put(chunk.data);
    }
  }

  async commit(target: string) {
    // A discard still under way would otherwise race the rename, and the dropped write would land
    if (this.isDiscarded) {
      throw new DOMException("the write was dropped before it was closed", "InvalidStateError");
    }

    await this.file.close();
    await rename(this.path, target);
  }

  async discard() {
    this.isDiscarded = true;
    await this.file.close();
    await rm(this.path, { force: true });
  }
}

/**
 * The web's `FileSystemWritableFileStream`: writes go to a swap file that replaces the file on `close()`.
 * `createWritable()` makes one.
 *
 * @example
 *   const writable = await handle.createWritable();
 *   await writable.write("hello");
 *   await writable.close();
 */
export class FileSystemWritableFileStream extends WritableStream<FileSystemWriteChunk> {
  /** Opens the swap file beside `target`. */
  static async create({ target, keepExistingData }: { target: string; keepExistingData: boolean }) {
    const path = `${target}.${randomUUID()}.crswap`;
    if (keepExistingData) {
      await copyFile(target, path);
    }

    const swap = new SwapFile({
      file: await open(path, keepExistingData ? "r+" : "w"),
      path
    });
    // A plugin that stops with a writable open leaves the file as it was and no swap file behind.
    const letGo = holdUntilStop(() => {
      swap.discard().catch(() => {});
    });
    return new FileSystemWritableFileStream({
      async write(chunk) {
        try {
          await swap.apply(chunk);
        } catch (error) {
          letGo();
          await swap.discard();
          throw error;
        }
      },
      async close() {
        letGo();
        await swap.commit(target);
      },
      async abort() {
        letGo();
        await swap.discard();
      }
    });
  }

  write(data: FileSystemWriteChunk) {
    const writer = this.getWriter();
    const written = writer.write(data);
    writer.releaseLock();
    return written;
  }

  seek(position: number) {
    return this.write({
      type: WriteCommandType.SEEK,
      position
    });
  }

  truncate(size: number) {
    return this.write({
      type: WriteCommandType.TRUNCATE,
      size
    });
  }
}
