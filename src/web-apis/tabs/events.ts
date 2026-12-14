// Turns the host's snapshots of windows and tabs into chrome's events.

import { ideLink } from "#src/ide/connection.js";
import type { TabsSnapshot } from "#src/protocol/areas/web/windows/tabs.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";
import { createChromeEvent } from "#src/web-apis/events.js";

import { WINDOW_ID_NONE } from "./arguments.ts";
import { allTabs, toWindow } from "./snapshot.ts";
import type { Tab, TabChangeInfo, Window } from "./types.ts";

let previous: TabsSnapshot | undefined;
let listeningEvents = 0;

/** Asks the host to report while any of the events has a listener. */
function watch() {
  const link = ideLink();
  if (listeningEvents++ === 0) {
    previous = undefined;
    link.notify(TabsMessageType.WATCH_TABS, { isWatching: true });
  }

  return () => {
    if (--listeningEvents === 0) {
      previous = undefined;
      link.notify(TabsMessageType.WATCH_TABS, { isWatching: false });
    }
  };
}

const source = { start: watch };
export const tabCreated = createChromeEvent<[tab: Tab]>(source);
export const tabActivated = createChromeEvent<
  [
    activeInfo: {
      tabId: number;
      windowId: number;
    }
  ]
>(source);
export const tabUpdated = createChromeEvent<[tabId: number, changeInfo: TabChangeInfo, tab: Tab]>(source);
export const tabRemoved = createChromeEvent<
  [
    tabId: number,
    removeInfo: {
      windowId: number;
      isWindowClosing: boolean;
    }
  ]
>(source);
export const windowCreated = createChromeEvent<[window: Window]>(source);
export const windowRemoved = createChromeEvent<[windowId: number]>(source);
export const focusChanged = createChromeEvent<[windowId: number]>(source);

function changesOf({ before, after }: { before: Tab; after: Tab }) {
  const changeInfo: TabChangeInfo = {
    ...(before.pinned !== after.pinned && {
      pinned: after.pinned
    }),
    ...(before.title !== after.title && {
      title: after.title
    }),
    ...(before.url !== after.url && {
      url: after.url
    })
  };
  return Object.keys(changeInfo).length > 0 ? changeInfo : null;
}

function dispatchTab({ tab, old }: { tab: Tab; old: Tab | undefined }) {
  if (!old) {
    tabCreated.dispatch(tab);
  }

  const changeInfo =
    old &&
    changesOf({
      before: old,
      after: tab
    });
  if (changeInfo) {
    tabUpdated.dispatch(tab.id, changeInfo, tab);
  }

  if (tab.active && !old?.active) {
    tabActivated.dispatch({
      tabId: tab.id,
      windowId: tab.windowId
    });
  }
}

function dispatchTabs({ before, after }: { before: TabsSnapshot; after: TabsSnapshot }) {
  const openWindows = new Set(after.windows.map(({ id }) => id));
  const oldTabs = new Map(allTabs(before).map(tab => [tab.id, tab]));
  const newTabs = allTabs(after);
  const kept = new Set(newTabs.map(({ id }) => id));
  for (const { id, windowId } of oldTabs.values()) {
    if (!kept.has(id)) {
      tabRemoved.dispatch(id, {
        windowId,
        isWindowClosing: !openWindows.has(windowId)
      });
    }
  }

  for (const tab of newTabs) {
    dispatchTab({
      tab,
      old: oldTabs.get(tab.id)
    });
  }
}

function focusedId({ windows }: TabsSnapshot) {
  return windows.find(({ focused }) => focused)?.id ?? WINDOW_ID_NONE;
}

function dispatchChanges({ before, after }: { before: TabsSnapshot; after: TabsSnapshot }) {
  const oldIds = new Set(before.windows.map(({ id }) => id));
  const newIds = new Set(after.windows.map(({ id }) => id));
  for (const window of after.windows) {
    if (!oldIds.has(window.id)) {
      windowCreated.dispatch(toWindow({ window }));
    }
  }

  dispatchTabs({
    before,
    after
  });
  for (const id of oldIds) {
    if (!newIds.has(id)) {
      windowRemoved.dispatch(id);
    }
  }

  const focused = focusedId(after);
  if (focused !== focusedId(before)) {
    focusChanged.dispatch(focused);
  }
}

/** Compares a snapshot with the one before it; the first after watching starts is only what to compare with. */
export function routeTabsSnapshot(after: TabsSnapshot) {
  if (listeningEvents === 0) {
    return;
  }

  const before = previous;
  previous = after;

  if (before) {
    dispatchChanges({
      before,
      after
    });
  }
}
