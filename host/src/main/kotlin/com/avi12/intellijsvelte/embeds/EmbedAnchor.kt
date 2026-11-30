package com.avi12.intellijsvelte.embeds

/** Where a block hangs: at an offset, above the line that starts there or below the line that ends there. */
internal data class EmbedAnchor(
  val offset: Int,
  val isAbove: Boolean
)

/**
 * The anchor of a block under a line. A block below a line belongs to that line, so a highlighter over the line
 * would paint it too; hanging it above the next line keeps it clear of the lines before. Only the last line, which
 * has no next line, takes the block below it. A line past the end falls back to the last line.
 */
internal fun embedAnchor(
  lineCount: Int,
  afterLine: Int,
  lineStart: (Int) -> Int,
  lineEnd: (Int) -> Int
): EmbedAnchor {
  val lastLine = lineCount - 1
  val isDocumentEmpty = lastLine < 0
  if (isDocumentEmpty) {
    return EmbedAnchor(0, false)
  }
  val isAtEnd = afterLine >= lastLine
  if (isAtEnd) {
    return EmbedAnchor(lineEnd(lastLine), false)
  }
  return EmbedAnchor(lineStart(afterLine + 1), true)
}
