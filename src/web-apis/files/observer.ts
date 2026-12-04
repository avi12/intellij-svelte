import { watch } from "node:fs";
import type { FSWatcher } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

import { holdUntilStop } from "#src/ide/session.js";

import { FileSystemChangeType, FileSystemHandleKind } from "./enums.ts";
import { FileSystemDirectoryHandle, FileSystemFileHandle, statOrNull } from "./handles.ts";
import type { FileSystemHandle } from "./handles.ts";

/** How long changes are gathered before the callback hears them as one list. */
const BATCH_MILLISECONDS = 100;
const RENAME = "rename";

/** The web's `FileSystemChangeRecord`. */
export interface FileSystemChangeRecord {
  /** The handle that was observed. */
  readonly root: FileSystemHandle;
  /** What changed; `null` once it is gone, as there is no telling what it was. */
  readonly changedHandle: FileSystemFileHandle | FileSystemDirectoryHandle | null;
  /** The names from `root` down to what changed; empty for `root` itself. */
  readonly relativePathComponents: readonly string[];
  readonly type: FileSystemChangeType;
}

type Callback = (records: FileSystemChangeRecord[], observer: FileSystemObserver) => void;

/** One `observe()`: its watcher and the changes gathered since the last report. */
interface Observation {
  readonly handle: FileSystemHandle;
  stop(): void;
}

async function recordOf({ root, path, isRename }: { root: FileSystemHandle; path: string; isRename: boolean }) {
  const status = await statOrNull(path);
  const relativePath = relative(root.path, path);
  const base = {
    root,
    relativePathComponents: relativePath === "" ? [] : relativePath.split(sep)
  };
  if (status === null) {
    return {
      ...base,
      changedHandle: null,
      type: FileSystemChangeType.DISAPPEARED
    };
  }

  // A folder is reported as changed whenever something in it is; that something has a record of its own.
  const isFolderChange = status.isDirectory() && !isRename;
  if (isFolderChange) {
    return null;
  }

  return {
    ...base,
    changedHandle: status.isDirectory() ? new FileSystemDirectoryHandle(path) : new FileSystemFileHandle(path),
    type: isRename ? FileSystemChangeType.APPEARED : FileSystemChangeType.MODIFIED
  };
}

/**
 * The web's `FileSystemObserver`: hears files being created, changed or deleted, by the IDE or anything else.
 * Every observation ends with `disconnect()` or when the plugin stops.
 *
 * @example
 *   const observer = new FileSystemObserver(records => console.error(records.length, "changes"));
 *   await observer.observe(await showDirectoryPicker(), { recursive: true });
 */
export class FileSystemObserver {
  private readonly observations = new Set<Observation>();

  private readonly callback: Callback;

  constructor(callback: Callback) {
    this.callback = callback;
  }

  async observe(handle: FileSystemHandle, { recursive = false }: { recursive?: boolean } = {}) {
    if ((await statOrNull(handle.path)) === null) {
      throw new DOMException(`${handle.path} does not exist`, "NotFoundError");
    }

    await this.unobserve(handle);
    // A file is watched through its folder, so replacing it (as editors save) does not end the watching.
    const isFile = handle.kind === FileSystemHandleKind.FILE;
    const folder = isFile ? dirname(handle.path) : handle.path;
    const watcher: FSWatcher = watch(folder, { recursive: !isFile && recursive });
    const changed = new Map<string, boolean>();
    let timer: NodeJS.Timeout | undefined;
    let isStopped = false;
    const letGo = holdUntilStop(stop);
    const observation: Observation = {
      handle,
      stop
    };

    function stop() {
      isStopped = true;
      letGo();
      clearTimeout(timer);
      watcher.close();
    }

    const report = async () => {
      timer = undefined;
      const batch = [...changed];
      changed.clear();
      const records = await Promise.all(
        batch.map(([path, isRename]) =>
          recordOf({
            root: handle,
            path,
            isRename
          })
        )
      );
      const heard = records.filter(record => record !== null);
      const isHeard = !isStopped && heard.length > 0;
      if (isHeard) {
        this.callback(heard, this);
      }
    };

    watcher.on("change", (eventType, filename) => {
      if (filename === null) {
        return;
      }

      const name = String(filename);
      const isOtherFile = isFile && relative(join(folder, name), join(folder, basename(handle.path))) !== "";
      if (isOtherFile) {
        return;
      }

      const path = join(folder, name);
      changed.set(path, (changed.get(path) ?? false) || eventType === RENAME);
      timer ??= setTimeout(report, BATCH_MILLISECONDS);
    });
    watcher.on("error", () => {
      stop();
      this.observations.delete(observation);
      this.callback(
        [
          {
            root: handle,
            changedHandle: null,
            relativePathComponents: [],
            type: FileSystemChangeType.ERRORED
          }
        ],
        this
      );
    });
    this.observations.add(observation);
  }

  async unobserve(handle: FileSystemHandle) {
    for (const observation of this.observations) {
      if (await observation.handle.isSameEntry(handle)) {
        observation.stop();
        this.observations.delete(observation);
      }
    }
  }

  disconnect() {
    for (const observation of this.observations) {
      observation.stop();
    }

    this.observations.clear();
  }
}
