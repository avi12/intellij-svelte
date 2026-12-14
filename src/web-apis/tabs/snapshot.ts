import { ideLink } from "#src/ide/connection.js";
import type { HostWindow, TabsSnapshot } from "#src/protocol/areas/web/windows/tabs.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";

import { WindowType } from "./enums.ts";
import type { Tab, Window, WindowQueryOptions } from "./types.ts";

/** Every window and tab as the IDE has them now. */
export function readSnapshot() {
  return ideLink().sendMessage(TabsMessageType.READ_TABS);
}

/** A window's tabs, each naming its window. */
function tabsOf({ id, tabs }: Pick<HostWindow, "id" | "tabs">) {
  return tabs.map(tab => {
    const placed: Tab = {
      ...tab,
      windowId: id
    };
    return placed;
  });
}

/** The tabs of every window. */
export function allTabs({ windows }: TabsSnapshot) {
  return windows.flatMap(tabsOf);
}

/** A window as plugins see it. */
export function toWindow({ window, populate: isPopulated = false }: { window: HostWindow } & WindowQueryOptions) {
  const { tabs, ...properties } = window;
  const shown: Window = {
    ...properties,
    type: WindowType.NORMAL,
    ...(isPopulated && {
      tabs: tabsOf({
        id: window.id,
        tabs
      })
    })
  };
  return shown;
}
