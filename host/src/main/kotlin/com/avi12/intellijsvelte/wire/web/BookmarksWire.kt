package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.bookmarks, chrome.history and chrome.sessions: mirrors `src/protocol/areas/web/bookmarks.ts`. */
internal object BookmarksMessage {
  const val READ_BOOKMARKS = "readBookmarks"
  const val ADD_BOOKMARK_GROUP = "addBookmarkGroup"
  const val CHANGE_BOOKMARK_GROUP = "changeBookmarkGroup"
  const val REMOVE_BOOKMARK_GROUP = "removeBookmarkGroup"
  const val ADD_BOOKMARK = "addBookmark"
  const val CHANGE_BOOKMARK = "changeBookmark"
  const val REMOVE_BOOKMARK = "removeBookmark"
  const val READ_HISTORY = "readHistory"
  const val DELETE_HISTORY = "deleteHistory"
  const val READ_CLOSED_FILES = "readClosedFiles"
  const val RESTORE_CLOSED_FILE = "restoreClosedFile"
  const val READ_RECENT_PROJECTS = "readRecentProjects"
  const val WATCH_HOST = "watchHost"
  const val BOOKMARKS_CHANGED = "bookmarksChanged"
  const val FILE_VISITED = "fileVisited"
  const val CLOSED_FILES_CHANGED = "closedFilesChanged"
}

/** The member names of those messages that `Field` does not already have. */
internal object BookmarksField {
  const val GROUP = "group"
  const val SHOULD_BE_DEFAULT = "shouldBeDefault"
  const val IS_DEFAULT = "isDefault"
  const val BOOKMARKS = "bookmarks"
  const val MNEMONIC = "mnemonic"
  const val IS_MNEMONIC_CHANGED = "isMnemonicChanged"
  const val CLOSED_AT = "closedAt"
  const val TOPIC = "topic"
}

/** What the app can ask to be told about: mirrors `WatchTopic`. */
internal enum class BookmarksTopic(
  val wireName: String
) {
  BOOKMARKS("bookmarks"),
  VISITS("visits"),
  CLOSED_FILES("closedFiles")
}
