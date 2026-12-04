// What this folder gives plugins: chrome.bookmarks, chrome.history, chrome.sessions and chrome.topSites.

export { bookmarks } from "./bookmarks.ts";
export type { BookmarkCreateArg, BookmarkUpdateArg } from "./bookmarks.ts";
export * from "./enums.ts";
export { history } from "./history.ts";
export type { HistoryItem } from "./history.ts";
export { sessions } from "./sessions.ts";
export type { Session } from "./sessions.ts";
export { topSites } from "./top-sites.ts";
export type { MostVisitedURL } from "./top-sites.ts";
export type { BookmarkSearchQuery, BookmarkTreeNode } from "./tree.ts";
