import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { WatchTopic } from "#src/protocol/areas/web/data/bookmarks.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";
import { fromFileUrl, nameOf, toFileUrl } from "#src/web-apis/bookmarks/file-urls.js";
import { createHostWatch } from "#src/web-apis/bookmarks/host-watch.js";
import { createChromeEvent } from "#src/web-apis/events.js";

const DEFAULT_MAX_RESULTS = 100;

const searchSchema = z.object({
  text: z.string(),
  maxResults: z.int().nonnegative().default(DEFAULT_MAX_RESULTS)
});

/** A file the editor remembers; IntelliJ keeps no visit times or counts. */
export interface HistoryItem {
  /** The same as `url`. */
  id: string;
  url: string;
  /** The file's name. */
  title: string;
}

function toItem(file: string) {
  const url = toFileUrl({ file });
  const item: HistoryItem = {
    id: url,
    url,
    title: nameOf(file)
  };
  return item;
}

const visited = createChromeEvent<[result: HistoryItem]>({ start: createHostWatch({ topic: WatchTopic.VISITS }) });

/** Dispatches `onVisited` for a file the host says was shown. */
export function routeFileVisited({ path }: { path: string }) {
  visited.dispatch(toItem(path));
}

/** The recent files whose path holds `text`. */
async function search(query: z.input<typeof searchSchema>) {
  const { text, maxResults } = searchSchema.parse(query);
  const needle = text.toLowerCase();
  const files = await ideLink().sendMessage(BookmarksMessageType.READ_HISTORY);
  return files
    .filter(file => file.toLowerCase().includes(needle))
    .slice(0, maxResults)
    .map(toItem);
}

/**
 * `chrome.history` over the editor's recent files, the latest first.
 *
 * @example
 *   const recent = await history.search({ text: ".svelte", maxResults: 5 });
 *   history.onVisited.addListener(item => console.error(item.title));
 *   await history.deleteUrl({ url: recent[0]!.url });
 */
export const history = {
  search,
  async deleteUrl({ url }: { url: string }) {
    await ideLink().sendMessage(BookmarksMessageType.DELETE_HISTORY, { path: fromFileUrl(url).file });
  },
  async deleteAll() {
    await ideLink().sendMessage(BookmarksMessageType.DELETE_HISTORY, { path: null });
  },
  onVisited: visited.event
};
