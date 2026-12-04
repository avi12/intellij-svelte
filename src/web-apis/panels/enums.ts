// The closed sets of chrome.sidePanel, chrome.omnibox, chrome.search and chrome.identity, which `intellij-svelte/enums` hands plugins.

/** Which of the IDE's searches `search.query` opens. */
export const SearchView = {
  /** Search Everywhere, on its All tab. */
  SEARCH_EVERYWHERE: "searchEverywhere",
  /** The Find in Files dialog. */
  FIND_IN_FILES: "findInFiles"
} as const;

/** One of `SearchView`'s values. */
export type SearchView = (typeof SearchView)[keyof typeof SearchView];
