package com.avi12.intellijsvelte.wire.web.data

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
