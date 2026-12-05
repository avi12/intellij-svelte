package com.avi12.intellijsvelte.refactoring

/** A refactoring, spelled as the TypeScript side's `RefactoringAction`; [title] is the IDE's name for it. */
internal enum class RefactoringAction(
  val wireName: String,
  val title: String
) {
  EXTRACT_VARIABLE("extractVariable", "Extract Variable"),
  EXTRACT_METHOD("extractMethod", "Extract Method"),
  INTRODUCE_CONSTANT("introduceConstant", "Introduce Constant"),
  INLINE("inline", "Inline")
}
