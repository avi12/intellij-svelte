package com.avi12.intellijsvelte.refactoring

/**
 * A refactoring, spelled as the TypeScript side's `RefactoringAction`; [title] is the IDE's name for it, and [prompt]
 * what the dialog asks for, if anything.
 */
internal enum class RefactoringAction(
  val wireName: String,
  val title: String,
  val prompt: String? = "Name:"
) {
  EXTRACT_VARIABLE("extractVariable", "Extract Variable"),
  EXTRACT_METHOD("extractMethod", "Extract Method"),
  INTRODUCE_CONSTANT("introduceConstant", "Introduce Constant"),
  INLINE("inline", "Inline", null),
  MOVE("move", "Move", "Move to:"),
  CHANGE_SIGNATURE("changeSignature", "Change Signature", "New signature:")
}
