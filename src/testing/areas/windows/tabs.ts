import path from "node:path";
import { pathToFileURL } from "node:url";

import type { HostTab, HostWindow, TabsSnapshot, UpdateWindow } from "#src/protocol/areas/web/windows/tabs.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";
import { WindowState } from "#src/web-apis/tabs/enums.js";

const CURRENT_WINDOW_ID = 1;
const FRAME = {
  left: 0,
  top: 0,
  width: 1280,
  height: 800
};

function fakeWindow({ id, basePath }: { id: number; basePath: string }) {
  const window: HostWindow = {
    ...FRAME,
    id,
    focused: false,
    state: WindowState.NORMAL,
    name: path.basename(basePath),
    basePath,
    tabs: []
  };
  return window;
}

/** What the fake IDE answers, and the moves a test can make, for chrome.tabs and chrome.windows. */
export function tabsFake({ host, settle }: FakeAreaContext) {
  const reloaded: number[] = [];
  const open = new Map([
    [
      CURRENT_WINDOW_ID,
      {
        ...fakeWindow({
          id: CURRENT_WINDOW_ID,
          basePath: "/project"
        }),
        focused: true
      }
    ]
  ]);
  let nextTabId = 1;
  let nextWindowId = CURRENT_WINDOW_ID + 1;
  let isWatching = false;

  function snapshot() {
    const windows = [...open.values()];
    const read: TabsSnapshot = {
      windows,
      currentWindowId: CURRENT_WINDOW_ID,
      lastFocusedWindowId: windows.find(({ focused }) => focused)?.id ?? CURRENT_WINDOW_ID
    };
    return structuredClone(read);
  }

  async function publish() {
    if (isWatching) {
      await host.sendMessage(TabsMessageType.TABS_CHANGED, snapshot());
    }
  }

  function requireWindow(windowId: number) {
    const window = open.get(windowId);
    if (!window) {
      throw new Error(`No window with id: ${windowId}.`);
    }

    return window;
  }

  function windowOfTab(tabId: number) {
    const window = [...open.values()].find(({ tabs }) => tabs.some(({ id }) => id === tabId));
    if (!window) {
      throw new Error(`No tab with id: ${tabId}.`);
    }

    return window;
  }

  function select({ window, tabId }: { window: HostWindow; tabId: number }) {
    window.tabs = window.tabs.map(tab => ({
      ...tab,
      active: tab.id === tabId
    }));
  }

  function openTab({
    file,
    windowId = CURRENT_WINDOW_ID,
    active: isActive = true,
    pinned: isPinned = false
  }: {
    file: string;
    windowId?: number | undefined;
    active?: boolean;
    pinned?: boolean;
  }) {
    const window = requireWindow(windowId);
    const existing = window.tabs.find(tab => tab.path === file);
    const tab: HostTab = existing ?? {
      id: nextTabId++,
      index: window.tabs.length,
      active: false,
      pinned: isPinned,
      title: path.basename(file),
      url: pathToFileURL(file).href,
      path: file,
      fileType: "PLAIN_TEXT"
    };
    if (!existing) {
      window.tabs.push(tab);
    }

    if (isActive) {
      select({
        window,
        tabId: tab.id
      });
    }

    return tab.id;
  }

  function closeTabs(tabIds: number[]) {
    for (const window of open.values()) {
      window.tabs = window.tabs
        .filter(({ id }) => !tabIds.includes(id))
        .map((tab, index) => ({
          ...tab,
          index
        }));
    }
  }

  async function updateWindow({ windowId, focused, ...change }: UpdateWindow) {
    const window = requireWindow(windowId);
    Object.assign(window, change);

    if (focused) {
      for (const window of open.values()) {
        window.focused = window.id === windowId;
      }
    }

    await publish();
  }

  host.onMessage(TabsMessageType.READ_TABS, snapshot);
  host.onMessage(TabsMessageType.WATCH_TABS, ({ data }) => {
    isWatching = data.isWatching;
    setImmediate(publish);
  });
  host.onMessage(TabsMessageType.OPEN_TAB, async ({ data: { path: file, ...options } }) => {
    const tabId = openTab({
      file,
      ...options
    });
    await publish();
    return tabId;
  });
  host.onMessage(TabsMessageType.UPDATE_TAB, async ({ data: { tabId, active, pinned } }) => {
    const window = windowOfTab(tabId);
    if (active) {
      select({
        window,
        tabId
      });
    }

    window.tabs = window.tabs.map(tab => ({
      ...tab,
      pinned: tab.id === tabId ? (pinned ?? tab.pinned) : tab.pinned
    }));
    await publish();
  });
  host.onMessage(TabsMessageType.CLOSE_TABS, async ({ data }) => {
    closeTabs(data.tabIds);
    await publish();
  });
  host.onMessage(TabsMessageType.RELOAD_TAB, ({ data }) => {
    reloaded.push(data.tabId);
  });
  host.onMessage(TabsMessageType.OPEN_WINDOW, async ({ data }) => {
    const id = nextWindowId++;
    open.set(
      id,
      fakeWindow({
        id,
        basePath: data.path
      })
    );
    await publish();
    return id;
  });
  host.onMessage(TabsMessageType.UPDATE_WINDOW, ({ data }) => updateWindow(data));
  host.onMessage(TabsMessageType.CLOSE_WINDOW, async ({ data }) => {
    open.delete(data.windowId);
    await publish();
  });

  return {
    /** The IDE's side of tabs and windows: the user's moves, and what was reread from disk. */
    tabs: {
      reloaded,
      /** Plays the user opening a file; returns the tab's id. */
      async open(file: string) {
        const tabId = openTab({ file });
        await publish();
        await settle();
        return tabId;
      },
      /** Plays the user closing a tab. */
      async close(tabId: number) {
        closeTabs([tabId]);
        await publish();
        await settle();
      }
    }
  };
}
