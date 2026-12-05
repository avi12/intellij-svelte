package com.avi12.intellijsvelte.formatting

/** What a formatter is asked for, spelled as the TypeScript side's `FormatAction`. */
internal enum class FormatAction(
  val wireName: String
) {
  DOCUMENT("run"),
  SELECTION("formatRange"),
  IMPORTS("optimizeImports")
}
