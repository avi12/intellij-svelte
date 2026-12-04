package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.tabs and chrome.windows: mirrors `src/protocol/areas/web/tabs.ts`. */
internal object TabsMessage {
  const val READ_TABS = "readTabs"
  const val WATCH_TABS = "watchTabs"
  const val TABS_CHANGED = "tabsChanged"
  const val OPEN_TAB = "openTab"
  const val UPDATE_TAB = "updateTab"
  const val CLOSE_TABS = "closeTabs"
  const val RELOAD_TAB = "reloadTab"
  const val OPEN_WINDOW = "openWindow"
  const val UPDATE_WINDOW = "updateWindow"
  const val CLOSE_WINDOW = "closeWindow"
}

/** The member names of those messages that `Field` does not already have. */
internal object TabsField {
  const val WINDOWS = "windows"
  const val CURRENT_WINDOW_ID = "currentWindowId"
  const val LAST_FOCUSED_WINDOW_ID = "lastFocusedWindowId"
  const val WINDOW_ID = "windowId"
  const val TABS = "tabs"
  const val TAB_ID = "tabId"
  const val TAB_IDS = "tabIds"
  const val INDEX = "index"
  const val ACTIVE = "active"
  const val PINNED = "pinned"
  const val FILE_TYPE = "fileType"
  const val FOCUSED = "focused"
  const val LEFT = "left"
  const val TOP = "top"
}

/** The values of a window's `state`: mirrors `WindowState`. */
internal enum class WindowStateName(
  val wireName: String
) {
  NORMAL("normal"),
  MINIMIZED("minimized"),
  MAXIMIZED("maximized")
}
