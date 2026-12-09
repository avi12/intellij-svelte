package com.avi12.intellijsvelte.wire.web.data

/** The member names of those messages that `Field` does not already have. */
internal object FilesField {
  const val MODE = "mode"
  const val IS_MULTIPLE = "isMultiple"
  const val EXTENSIONS = "extensions"
  const val SHOW_HIDDEN_FILES = "showHiddenFiles"
  const val START_PATH = "startPath"
  const val SUGGESTED_NAME = "suggestedName"
  const val IS_FOCUSED = "isFocused"
}

/** The values of `mode`: which dialog is shown. */
internal object ChooserMode {
  const val OPEN = "open"
  const val SAVE = "save"
  const val DIRECTORY = "directory"
}
