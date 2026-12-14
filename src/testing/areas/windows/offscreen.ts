import { OffscreenMessageType } from "#src/protocol/areas/web/windows/offscreen.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

/** The fake IDE for chrome.offscreen: it records what was loaded and posted; no browser is ever opened. */
export function offscreenFake({ host, settle }: FakeAreaContext) {
  const loadedDocuments: {
    url: string;
    allow: string[];
  }[] = [];
  const postedToDocument: unknown[] = [];
  const closedDocuments: true[] = [];
  host.onMessage(OffscreenMessageType.OPEN_OFFSCREEN_DOCUMENT, ({ data }) => {
    loadedDocuments.push(data);
    return { failure: null };
  });
  host.onMessage(OffscreenMessageType.CLOSE_OFFSCREEN_DOCUMENT, () => {
    closedDocuments.push(true);
  });
  host.onMessage(OffscreenMessageType.POST_OFFSCREEN_MESSAGE, ({ data }) => {
    postedToDocument.push(data.message);
  });

  return {
    /** Every load of the offscreen document, in order; an edit of the page under `dev` adds one. */
    loadedDocuments,
    /** What the plugin posted to the document. */
    postedToDocument,
    /** One entry for each time the document was closed. */
    closedDocuments,
    /** The document posts this: `{ id, request }` to ask, `{ id, response }` to answer. */
    async sendFromDocument(message: Record<string, string | number>) {
      await host.sendMessage(OffscreenMessageType.OFFSCREEN_MESSAGE, { message });
      await settle();
    }
  };
}
