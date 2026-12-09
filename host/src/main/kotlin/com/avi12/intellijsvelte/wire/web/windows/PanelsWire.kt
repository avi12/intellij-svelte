package com.avi12.intellijsvelte.wire.web.windows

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
