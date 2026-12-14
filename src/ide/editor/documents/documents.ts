import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { ApplyEdits, ClosedEditor, DocumentChange, ScrollTarget } from "#src/protocol/areas/editor/documents.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import type { IdeLink } from "#src/protocol/link.js";

type ChangeListener = (change: DocumentChange) => void;
type ClosedListener = (editor: ClosedEditor) => void;

/** The host's reports over one link: who hears them, and how they are switched off. */
interface Watch {
  readonly changed: Set<ChangeListener>;
  readonly closed: Set<ClosedListener>;
  stop(): void;
}

const watches = new WeakMap<IdeLink, Watch>();

function startWatching(link: IdeLink) {
  const changed = new Set<ChangeListener>();
  const closed = new Set<ClosedListener>();
  const removeChanged = link.onMessage(DocumentsMessageType.DOCUMENT_CHANGED, ({ data }) => {
    for (const listener of changed) {
      listener(data);
    }
  });
  const removeClosed = link.onMessage(DocumentsMessageType.EDITOR_CLOSED, ({ data }) => {
    for (const listener of closed) {
      listener(data);
    }
  });
  const letGo = holdUntilStop(stop);

  function stop() {
    letGo();
    removeChanged();
    removeClosed();
    watches.delete(link);
    link.notify(DocumentsMessageType.WATCH_DOCUMENTS, { isWatching: false });
  }

  const watch: Watch = {
    changed,
    closed,
    stop
  };
  watches.set(link, watch);
  link.notify(DocumentsMessageType.WATCH_DOCUMENTS, { isWatching: true });
  return watch;
}

function listen<Listener>({ pick, listener }: { pick(watch: Watch): Set<Listener>; listener: Listener }) {
  const link = ideLink();
  const watch = watches.get(link) ?? startWatching(link);
  const listeners = pick(watch);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    const isUnheard = watch.changed.size === 0 && watch.closed.size === 0;
    const isWatching = watches.get(link) === watch;
    if (isUnheard && isWatching) {
      watch.stop();
    }
  };
}

/**
 * A file's text as the IDE holds it, unsaved changes included, whether or not an editor shows it.
 *
 * @param path - The absolute path of the file.
 * @returns `{ text, version, languageId }`, or `null` for a file that is missing or has no text.
 * @example
 * const document = await readDocument("C:/project/src/main.ts");
 * console.log(document?.text.length, document?.languageId);
 */
export function readDocument(path: string) {
  return ideLink().sendMessage(DocumentsMessageType.READ_DOCUMENT, { path });
}

/**
 * Replaces ranges of a file's text as one undoable command, in an editor or not.
 * Offsets count UTF-16 code units in the text before any edit; ranges must not overlap.
 *
 * @param edits - The file and its edits; optionally `commandName`, which the Undo menu shows, and the
 *   `version` the offsets were counted in: the call rejects when the document has moved on from it.
 * @returns The version the document has with the edits in.
 * @example
 * const path = "C:/project/src/main.ts";
 * await applyEdits({ path, edits: [{ start: 0, end: 0, text: "// checked " }] });
 */
export function applyEdits(edits: ApplyEdits) {
  return ideLink().sendMessage(DocumentsMessageType.APPLY_EDITS, edits);
}

/**
 * Brings a line of a file (and a column of it, both from zero) into view, opening the file when no editor shows it.
 *
 * @param target - The absolute path of the file, the line, and optionally the column.
 * @example
 * await scrollTo({ path: "C:/project/src/main.ts", line: 41 });
 */
export function scrollTo(target: ScrollTarget) {
  return ideLink().sendMessage(DocumentsMessageType.SCROLL_TO, target);
}

/**
 * Hears every change to a document's text, typed or made by a command.
 *
 * @param listener - Gets the path of the file and the version its text has now.
 * @returns What stops the listening.
 * @example
 * const stop = onDocumentChanged(({ path, version }) => console.log(path, version));
 * stop();
 */
export function onDocumentChanged(listener: ChangeListener) {
  return listen({
    pick: watch => watch.changed,
    listener
  });
}

/**
 * Hears an editor of a file closing.
 *
 * @param listener - Gets the path of the file.
 * @returns What stops the listening.
 * @example
 * const stop = onEditorClosed(({ path }) => console.log(`closed ${path}`));
 * stop();
 */
export function onEditorClosed(listener: ClosedListener) {
  return listen({
    pick: watch => watch.closed,
    listener
  });
}
