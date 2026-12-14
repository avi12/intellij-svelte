import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";
import { applyTextEdits } from "#src/testing/text-edits.js";

const DOCUMENT_LANGUAGE = "text";

/** The files the fake IDE holds, which answer `readDocument` and `applyEdits` when a test gives any. */
export function documentsFake({
  host,
  settle,
  documents
}: FakeAreaContext & { readonly documents?: Readonly<Record<string, string>> | undefined }) {
  const files = new Map<
    string,
    {
      text: string;
      version: number;
    }
  >(
    Object.entries(documents ?? {}).map(([path, text]) => [
      path,
      {
        text,
        version: 1
      }
    ])
  );
  if (documents !== undefined) {
    host.onMessage(DocumentsMessageType.READ_DOCUMENT, ({ data: { path } }) => {
      const file = files.get(path);
      return file === undefined
        ? null
        : {
            ...file,
            languageId: DOCUMENT_LANGUAGE
          };
    });
    host.onMessage(DocumentsMessageType.APPLY_EDITS, ({ data: { path, edits, version } }) => {
      const file = files.get(path);
      if (file === undefined) {
        throw new Error(`the fake IDE has no document ${path}`);
      }

      if (version !== undefined && version !== file.version) {
        throw new Error(`the document ${path} is at version ${file.version}, not ${version}`);
      }

      file.text = applyTextEdits({
        text: file.text,
        edits
      });
      file.version += 1;
      return { version: file.version };
    });
  }

  return {
    /** The files the IDE holds: `files.get(path)?.text` is what a plugin's edits left. */
    files,
    /** Sets a file's text as if the user typed, and tells the plugin when it listens. */
    async changeDocument(path: string, text: string) {
      const file = files.get(path) ?? {
        text,
        version: 0
      };
      file.text = text;
      file.version += 1;
      files.set(path, file);
      await host.sendMessage(DocumentsMessageType.DOCUMENT_CHANGED, {
        path,
        version: file.version
      });
      await settle();
    },
    async closeEditor(path: string) {
      await host.sendMessage(DocumentsMessageType.EDITOR_CLOSED, { path });
      await settle();
    }
  };
}
