import type { PluginFeatureContext } from "#src/app/feature.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";
import { resetBookmarkEvents, routeBookmarksChanged } from "#src/web-apis/bookmarks/bookmark-events.js";
import { routeFileVisited } from "#src/web-apis/bookmarks/browsing/history.js";
import { routeClosedFilesChanged } from "#src/web-apis/bookmarks/browsing/sessions.js";

/** What chrome.bookmarks, chrome.history and chrome.sessions listens to and starts with the plugin. */
export function bookmarksFeature({ link }: PluginFeatureContext) {
  link.onMessage(BookmarksMessageType.BOOKMARKS_CHANGED, () => routeBookmarksChanged());
  link.onMessage(BookmarksMessageType.FILE_VISITED, ({ data }) => routeFileVisited(data));
  link.onMessage(BookmarksMessageType.CLOSED_FILES_CHANGED, () => routeClosedFilesChanged());
  return resetBookmarkEvents;
}
