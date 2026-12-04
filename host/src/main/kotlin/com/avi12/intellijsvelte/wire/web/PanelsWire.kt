package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.sidePanel, chrome.omnibox, chrome.search and chrome.identity: mirrors `src/protocol/areas/web/panels.ts`. */
internal object PanelsMessage {
  const val OPEN_SIDE_PANEL = "openSidePanel"
  const val CLOSE_SIDE_PANEL = "closeSidePanel"
  const val SET_SIDE_PANEL_OPTIONS = "setSidePanelOptions"
  const val READ_SIDE_PANEL_OPTIONS = "readSidePanelOptions"
  const val QUERY_SEARCH = "querySearch"
  const val OMNIBOX_ENTERED = "omniboxEntered"
  const val OMNIBOX_CANCELLED = "omniboxCancelled"
}

/** The member names of those messages that `Field` does not already have. */
internal object PanelsField {
  const val WINDOW_ID = "windowId"
  const val ENABLED = "enabled"
  const val VIEW = "view"
  const val CONTENT = "content"
}

/** The values of `search.query`'s `view`: mirrors `SearchView`. */
internal enum class SearchViewName(
  val wireName: String
) {
  FIND_IN_FILES("findInFiles")
}
