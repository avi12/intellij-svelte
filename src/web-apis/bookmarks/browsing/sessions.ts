import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { WatchTopic } from "#src/protocol/areas/web/data/bookmarks.js";
import type { ClosedFile } from "#src/protocol/areas/web/data/bookmarks.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";
import { nameOf, toFileUrl } from "#src/web-apis/bookmarks/file-urls.js";
import { createHostWatch } from "#src/web-apis/bookmarks/host-watch.js";
import { createChromeEvent } from "#src/web-apis/events.js";

const MAX_SESSION_RESULTS = 25;
const MILLISECONDS_PER_SECOND = 1000;

const filterSchema = z.object({ maxResults: z.int().min(0).max(MAX_SESSION_RESULTS).default(MAX_SESSION_RESULTS) });

/** A file closed since the plugin's IDE project opened, as `chrome.sessions.Session`. */
export interface Session {
  /** When it was closed, in seconds since the epoch. */
  lastModified: number;
  tab: {
    sessionId: string;
    url: string;
    title: string;
  };
}

function toSession({ id, path, closedAt }: ClosedFile) {
  const session: Session = {
    lastModified: Math.floor(closedAt / MILLISECONDS_PER_SECOND),
    tab: {
      sessionId: id,
      url: toFileUrl({ file: path }),
      title: nameOf(path)
    }
  };
  return session;
}

const changed = createChromeEvent<[]>({ start: createHostWatch({ topic: WatchTopic.CLOSED_FILES }) });

/** Dispatches `onChanged` after the host says the closed files changed. */
export function routeClosedFilesChanged() {
  changed.dispatch();
}

/**
 * `chrome.sessions` over closed editor files.
 *
 * @example
 *   const [latest] = await sessions.getRecentlyClosed({ maxResults: 1 });
 *   await sessions.restore(latest?.tab.sessionId);
 *   sessions.onChanged.addListener(() => console.error("closed files changed"));
 */
export const sessions = {
  MAX_SESSION_RESULTS,
  async getRecentlyClosed(filter: z.input<typeof filterSchema> = {}) {
    const { maxResults } = filterSchema.parse(filter);
    const closed = await ideLink().sendMessage(BookmarksMessageType.READ_CLOSED_FILES);
    return closed.slice(0, maxResults).map(toSession);
  },
  /** Reopens the file of `sessionId`, or the latest closed one. */
  async restore(sessionId?: string) {
    const restored = await ideLink().sendMessage(BookmarksMessageType.RESTORE_CLOSED_FILE, { id: sessionId ?? null });
    if (!restored) {
      throw new Error(sessionId ? `Invalid session id: ${sessionId}` : "There is no recently closed file to restore");
    }

    return toSession(restored);
  },
  onChanged: changed.event
};
