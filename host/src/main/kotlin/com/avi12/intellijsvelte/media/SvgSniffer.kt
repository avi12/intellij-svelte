package com.avi12.intellijsvelte.media

/**
 * SVG is text: after an optional byte order mark, XML prolog, doctype, comments and white space the first element is
 * `<svg`.
 */
internal object SvgSniffer {
  private val whitespace = byteArrayOf(0x20, 0x09, 0x0a, 0x0c, 0x0d)

  fun isSvg(head: ByteArray): Boolean {
    var rest = withoutBom(head)
    while (true) {
      rest = rest.copyOfRange(rest.indexOfFirst { it !in whitespace }.takeIf { it >= 0 } ?: rest.size, rest.size)
      val skipped = MediaSignatures.SVG_SKIPPED.firstOrNull { rest.startsWith(it.first) } ?: return startsWithSvg(rest)
      val close = rest.indexOf(skipped.second)
      val isUnclosed = close < 0
      if (isUnclosed) {
        return false
      }
      rest = rest.copyOfRange(close + skipped.second.size, rest.size)
    }
  }

  private fun withoutBom(head: ByteArray): ByteArray {
    val bom = MediaSignatures.SVG_BOM
    return when {
      head.startsWith(bom) -> head.copyOfRange(bom.size, head.size)
      else -> head
    }
  }

  private fun startsWithSvg(rest: ByteArray): Boolean {
    val root = MediaSignatures.SVG_ROOT
    if (!rest.startsWith(root)) {
      return false
    }
    val after = rest.getOrNull(root.size) ?: return false
    return after in whitespace || after == '>'.code.toByte() || after == '/'.code.toByte()
  }
}
