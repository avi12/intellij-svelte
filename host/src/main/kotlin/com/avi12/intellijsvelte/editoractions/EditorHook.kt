package com.avi12.intellijsvelte.editoractions

/** The hooks of a `<name>.editor-actions.ts`, as the build lists them and `editorAction` names its `action`. */
internal enum class EditorHook(
  val wire: String
) {
  SELECTION_RANGES("selectionRanges"),
  STATEMENTS("statements"),
  JOIN_LINES("joinLines"),
  SMART_ENTER("smartEnter"),
  PASTE("paste")
}
