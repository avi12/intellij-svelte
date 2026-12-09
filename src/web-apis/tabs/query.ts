import type { TabsSnapshot } from "#src/protocol/areas/web/windows/tabs.js";

import { WINDOW_ID_CURRENT } from "./arguments.ts";
import { allTabs } from "./snapshot.ts";
import type { Tab, TabQueryInfo } from "./types.ts";

const ALL_URLS = "<all_urls>";

function toMatcher(pattern: string) {
  if (pattern === ALL_URLS) {
    return () => true;
  }

  const source = pattern
    .split("*")
    .map(part => part.replaceAll(/[$()+.?[\\\]^{|}]/g, String.raw`\$&`))
    .join(".*");
  const expression = new RegExp(`^${source}$`);
  return (value: string) => expression.test(value);
}

/** The tabs of a snapshot that match everything the query names. */
export function queryTabs({ snapshot, queryInfo }: { snapshot: TabsSnapshot; queryInfo: TabQueryInfo }) {
  const { currentWindow, lastFocusedWindow, windowId, url, title, active, pinned, index } = queryInfo;
  const { currentWindowId, lastFocusedWindowId } = snapshot;
  const urlMatchers = url === undefined ? null : [url].flat().map(toMatcher);
  const matchesTitle = title === undefined ? null : toMatcher(title);
  const wantedWindowId = windowId === WINDOW_ID_CURRENT ? currentWindowId : windowId;

  function isMatch(tab: Tab) {
    const checks = [
      active === undefined || tab.active === active,
      pinned === undefined || tab.pinned === pinned,
      index === undefined || tab.index === index,
      wantedWindowId === undefined || tab.windowId === wantedWindowId,
      currentWindow === undefined || (tab.windowId === currentWindowId) === currentWindow,
      lastFocusedWindow === undefined || (tab.windowId === lastFocusedWindowId) === lastFocusedWindow,
      !urlMatchers || urlMatchers.some(matches => matches(tab.url)),
      !matchesTitle || matchesTitle(tab.title)
    ];
    return checks.every(Boolean);
  }

  return allTabs(snapshot).filter(isMatch);
}
