// What this folder gives plugins: chrome.bookmarks, chrome.history, chrome.sessions and chrome.topSites.

export { bookmarks } from "./bookmarks.ts";
export type { BookmarkCreateArg, BookmarkUpdateArg } from "./bookmarks.ts";
export * from "./enums.ts";
export { history } from "./browsing/history.ts";
export type { HistoryItem } from "./browsing/history.ts";
export { sessions } from "./browsing/sessions.ts";
export type { Session } from "./browsing/sessions.ts";
export { topSites } from "./browsing/top-sites.ts";
export type { MostVisitedURL } from "./browsing/top-sites.ts";
export type { BookmarkSearchQuery, BookmarkTreeNode } from "./tree.ts";
