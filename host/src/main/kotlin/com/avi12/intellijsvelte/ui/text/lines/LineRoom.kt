package com.avi12.intellijsvelte.ui.text.lines

/** The mark a cut line ends in: its text, and whether letters are taken off until it fits. */
internal data class LineEnd(
  val mark: String?,
  val isCut: Boolean
)

/** What a line's pieces are placed in. */
internal data class LineRoom(
  val width: Double,
  val indent: Double,
  val isFirst: Boolean,
  val isLast: Boolean,
  val end: LineEnd
) {
  /** What is left of the width beside the indent. */
  val inner: Double
    get() = width - indent
}
