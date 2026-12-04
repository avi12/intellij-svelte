// What this folder gives plugins: chrome.sidePanel, chrome.omnibox, chrome.search and chrome.identity.
export * from "./enums.ts";
export { identity } from "./identity.ts";
export { omnibox } from "./omnibox.ts";
export type { SuggestResult } from "./omnibox.ts";
export { search } from "./search.ts";
export { sidePanel } from "./side-panel.ts";
export type { SidePanelTarget } from "./side-panel.ts";
