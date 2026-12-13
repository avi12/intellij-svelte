import { join, resolve, sep } from "node:path";

import { fileStamp, MISSING_STAMP } from "#src/ide/media/file-reads.js";
import type { ProviderKind } from "#src/protocol/areas/language/document/providers.js";

import { nearestExistingDirectory, watchDirectory } from "./directories.ts";
import type { DirectoryHandle, WatchDirectoryOptions } from "./directories.ts";

/** How long a file must be quiet before the providers hear of it: a burst of writes is one refresh. */
const QUIET_MILLISECONDS = 150;
/** How many quiet periods a file that keeps changing is waited out before it is taken as it is. */
const MAX_SETTLE_ROUNDS = 20;
/** The most files one provider answer is watched for. */
const MAX_FILES_PER_ANSWER = 256;
/** The most answers watched at once: a provider asked once per tree node or file icon keeps its latest ones. */
const MAX_ANSWERS = 1024;

/** What a provider's answer was made of: the kind and provider that gave it, and the document it was for, if any. */
export interface AnswerKey {
  readonly kind: ProviderKind;
  readonly provider: string;
  /** The path of the document the answer is for; its editor closing ends the watch. Left out for a project-wide one. */
  readonly scope?: string | undefined;
  /**
   * What the answer is about when the provider is asked once per item with no editor (a tree node, a file's icon): one
   * answer per subject is watched, up to a bound, the oldest dropped first.
   */
  readonly subject?: string | undefined;
}

/** Which providers the host is asked to ask again: one provider of one kind. */
export interface RefreshTarget {
  readonly kind: ProviderKind;
  readonly provider: string;
}

/** What `createMediaWatch` is given, so a test can fake the disk's events and the clock. */
export interface MediaWatchOptions {
  /** Asks the host to ask the provider of the kind again. */
  notify(target: RefreshTarget): void;
  /** Hears an editor of a document closing; returns what stops it. */
  onEditorClosed(listener: (editor: { path: string }) => void): () => void;
  /** Hears the directory's entries change; `watchDirectory` of `./directories.ts` when left out. */
  watchDirectory?: (options: WatchDirectoryOptions) => DirectoryHandle | undefined;
  /** How long the files are quiet before they are told. */
  quietMilliseconds?: number;
}

interface Answer extends AnswerKey {
  files: Map<string, string>;
  kept: { value: unknown } | undefined;
}

/** The key a path is known by: the same file is the same key whatever its spelling, and case on Windows. */
function pathKey(path: string) {
  const absolute = resolve(path);
  return process.platform === "win32" ? absolute.toLowerCase() : absolute;
}

function answerId({ kind, provider, scope, subject }: AnswerKey) {
  return JSON.stringify([kind, provider, scope === undefined ? null : pathKey(scope), subject ?? null]);
}

/**
 * Watches the files the providers' answers were made of. An answer is recorded with the files it read (and the state
 * each was in); a change of one of them, once quiet, makes the host ask that answer's kind again, once however many
 * writes there were. One watcher serves every file of a directory, and none runs for a file no answer reads: an
 * answer that is recorded anew replaces its files, and a closed editor drops its answers.
 *
 * @param options - How to tell the host, hear closed editors, and (in tests) watch.
 * @returns `record`, `retain`, `close`.
 * @example
 *   const watch = createMediaWatch({ notify, onEditorClosed });
 *   watch.record({ key: { kind: "inlays", provider: "logos", scope: file }, files, answer });
 */
export function createMediaWatch({
  notify,
  onEditorClosed,
  watchDirectory: watchOne = watchDirectory,
  quietMilliseconds = QUIET_MILLISECONDS
}: MediaWatchOptions) {
  const answers = new Map<string, Answer>();
  const answersOfFile = new Map<string, Set<string>>();
  // How each watched file was spelled, as the directory to watch is taken from it
  const spellings = new Map<string, string>();
  const directories = new Map<string, DirectoryHandle>();
  // Changed files, each with the state seen at the last look
  const pending = new Map<string, string | undefined>();
  let stopClosed: (() => void) | undefined;
  let timer: NodeJS.Timeout | undefined;
  let rounds = 0;
  let isDirty = false;

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(settle, quietMilliseconds);
    timer.unref();
  }

  function forget({ id, answer }: { id: string; answer: Answer }) {
    for (const file of answer.files.keys()) {
      const owners = answersOfFile.get(file);
      owners?.delete(id);

      if (owners?.size === 0) {
        answersOfFile.delete(file);
        spellings.delete(file);
        isDirty = true;
      }
    }
    answers.delete(id);
  }

  function remember({ id, answer }: { id: string; answer: Answer }) {
    for (const file of answer.files.keys()) {
      let owners = answersOfFile.get(file);
      if (owners === undefined) {
        owners = new Set();
        answersOfFile.set(file, owners);
        isDirty = true;
      }

      owners.add(id);
    }
    answers.set(id, answer);
  }

  function changed({ directory, name }: { directory: string; name: string | undefined }) {
    const changedKey = pathKey(name === undefined ? directory : join(directory, name));
    for (const file of answersOfFile.keys()) {
      const isChanged = file === changedKey || file.startsWith(changedKey + sep);
      const isNew = !pending.has(file);
      if (isChanged && isNew) {
        pending.set(file, undefined);
      }
    }

    if (pending.size > 0) {
      schedule();
    }
  }

  function reconcile() {
    isDirty = false;
    const wanted = new Set<string>();
    for (const [file, spelling] of spellings) {
      if (answersOfFile.has(file)) {
        wanted.add(nearestExistingDirectory(spelling));
      }
    }
    for (const [directory, handle] of directories) {
      if (!wanted.has(directory)) {
        handle.close();
        directories.delete(directory);
      }
    }
    for (const directory of wanted) {
      if (directories.has(directory)) {
        continue;
      }

      const handle = watchOne({
        directory,
        onChange: name =>
          changed({
            directory,
            name
          }),
        onError() {
          directories.get(directory)?.close();
          directories.delete(directory);
          isDirty = true;
          changed({
            directory,
            name: undefined
          });
        }
      });
      if (handle !== undefined) {
        directories.set(directory, handle);
      }
    }
  }

  function targetsOf(owners: ReadonlySet<string>) {
    const targets = new Map<string, RefreshTarget>();
    for (const id of owners) {
      const answer = answers.get(id);
      if (answer !== undefined) {
        targets.set(JSON.stringify([answer.kind, answer.provider]), {
          kind: answer.kind,
          provider: answer.provider
        });
      }
    }
    return targets;
  }

  // The files of a burst are told once they have stopped changing: the state two looks in a row agree on.
  function settle() {
    const isLast = rounds >= MAX_SETTLE_ROUNDS;
    const targets = new Map<string, RefreshTarget>();
    for (const [file, seen] of pending) {
      const now = fileStamp(file);
      const owners = answersOfFile.get(file) ?? new Set<string>();
      const isRecorded = [...owners].some(id => answers.get(id)?.files.get(file) === now);
      if (isRecorded) {
        pending.delete(file);
      } else if (now === seen || isLast) {
        pending.delete(file);
        for (const [id, target] of targetsOf(owners)) {
          targets.set(id, target);
        }
      } else {
        pending.set(file, now);
      }
    }
    rounds = pending.size === 0 ? 0 : rounds + 1;

    if (pending.size > 0) {
      schedule();
    }

    for (const target of targets.values()) {
      notify(target);
    }

    const isReconcileNeeded = isDirty || targets.size > 0;
    if (isReconcileNeeded) {
      reconcile();
    }
  }

  function dropEditor({ path }: { path: string }) {
    const scope = pathKey(path);
    for (const [id, answer] of answers) {
      if (answer.scope !== undefined && pathKey(answer.scope) === scope) {
        forget({
          id,
          answer
        });
      }
    }
    sync();
  }

  function sync() {
    const isScoped = [...answers.values()].some(answer => answer.scope !== undefined);
    if (isScoped && stopClosed === undefined) {
      stopClosed = onEditorClosed(dropEditor);
    } else if (!isScoped && stopClosed !== undefined) {
      stopClosed();
      stopClosed = undefined;
    }

    if (isDirty) {
      reconcile();
    }
  }

  // The oldest answers go first: an answer recorded anew is the newest
  function trim() {
    for (const [id, answer] of answers) {
      if (answers.size <= MAX_ANSWERS) {
        return;
      }

      forget({
        id,
        answer
      });
    }
  }

  function put({ key, files, kept }: { key: AnswerKey; files: ReadonlyMap<string, string>; kept: Answer["kept"] }) {
    const id = answerId(key);
    const old = answers.get(id);
    if (old !== undefined) {
      forget({
        id,
        answer: old
      });
    }

    if (files.size > 0) {
      const watched = [...files].slice(0, MAX_FILES_PER_ANSWER);
      for (const [file] of watched) {
        spellings.set(pathKey(file), resolve(file));
      }
      remember({
        id,
        answer: {
          ...key,
          files: new Map(watched.map(([file, stamp]) => [pathKey(file), stamp])),
          kept
        }
      });
    }

    trim();
    sync();
  }

  return {
    /**
     * Records what `answer` was made of, replacing what the same provider and document recorded before; with no
     * files the answer is not watched.
     */
    record({ key, files, answer }: { key: AnswerKey; files: ReadonlyMap<string, string>; answer: unknown }) {
      put({
        key,
        files,
        kept: {
          value: answer
        }
      });
    },
    /**
     * A provider failed while it read files: they may be half written. Watches them for the change that mends them,
     * and returns what the provider answered last (wrapped) while they are all there; nothing when one is missing,
     * as the provider's own answer for a missing file is the one to show.
     */
    retain({ key, files }: { key: AnswerKey; files: ReadonlyMap<string, string> }) {
      const kept = answers.get(answerId(key))?.kept;
      const isEveryFilePresent = [...files.values()].every(stamp => stamp !== MISSING_STAMP);
      const isKept = files.size > 0 && isEveryFilePresent && kept !== undefined;
      put({
        key,
        files,
        kept: isKept ? kept : undefined
      });
      return isKept ? kept : undefined;
    },
    /** How many answers and directories are watched now. */
    size() {
      return {
        answers: answers.size,
        files: answersOfFile.size,
        directories: directories.size
      };
    },
    /** Ends every watch. */
    close() {
      clearTimeout(timer);
      stopClosed?.();
      stopClosed = undefined;
      for (const handle of directories.values()) {
        handle.close();
      }
      directories.clear();
      answers.clear();
      answersOfFile.clear();
      spellings.clear();
      pending.clear();
    }
  };
}
