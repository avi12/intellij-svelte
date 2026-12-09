package com.avi12.intellijsvelte.wire.web.windows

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
