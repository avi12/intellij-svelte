import { onDocumentChanged, readDocument } from "#src/ide/editor/documents/documents.js";
import type { EditorDocument } from "#src/pipeline/kinds/views/editor.js";

/**
 * Keeps showing a file's document as it changes. One read is in flight at a time: the changes that arrive during it
 * are answered by one more read, so fast typing never queues reads behind each other.
 *
 * @param options - The file, and what shows each version of its document.
 * @returns Once the first version is shown: `moveTo`, for a file that was renamed, and `stop`.
 * @example
 * const follower = await followDocument({ path, show: document => console.log(document.version) });
 * follower.stop();
 */
export async function followDocument({ path, show }: { path: string; show(document: EditorDocument): void }) {
  let current = path;
  let shown: EditorDocument | null = null;
  let isStale = false;
  let isStopped = false;
  let reading: Promise<void> | null = null;

  async function readWhileStale() {
    while (isStale && !isStopped) {
      isStale = false;
      const from = current;
      const found = await readDocument(from);
      const isOutdated = isStopped || from !== current;
      if (isOutdated) {
        continue;
      }

      // A file with no text (a binary one) has a document all the same, so the component has its path
      shown = {
        path: from,
        text: found?.text ?? "",
        version: found?.version ?? 0,
        languageId: found?.languageId ?? ""
      };
      show(shown);
    }

    // Cleared with no `await` after the last check of `isStale`, so a change cannot fall between the two
    reading = null;
  }

  function refresh() {
    isStale = true;
    reading ??= readWhileStale();
    return reading;
  }

  const stopListening = onDocumentChanged(change => {
    const isNews = change.path === current && change.version !== shown?.version;
    if (isNews) {
      refresh().catch(console.error);
    }
  });
  await refresh();
  return {
    moveTo(next: string) {
      if (next === current) {
        return;
      }

      current = next;
      refresh().catch(console.error);
    },
    stop() {
      isStopped = true;
      stopListening();
    }
  };
}
