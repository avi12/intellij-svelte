package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** One named part of a document as the app outlined it, with the parts inside it. */
internal data class SymbolNode(
  val name: String,
  val start: Int,
  val end: Int,
  val nameStart: Int = start,
  val detail: String? = null,
  val icon: JsonValue? = null,
  val children: List<SymbolNode> = emptyList()
) {
  companion object {
    /** Reads the answer to `documentSymbols`; a part with no name or a range outside the text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<SymbolNode> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    /** The parts the offset is inside, outermost first: what breadcrumbs show for a caret there. */
    fun pathTo(
      nodes: List<SymbolNode>,
      offset: Int
    ): List<SymbolNode> {
      val inside = nodes.lastOrNull { offset in it.start..<it.end } ?: return emptyList()
      return listOf(inside) + pathTo(inside.children, offset)
    }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): SymbolNode? {
      val name = value.member(Field.NAME).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val isInside = start in 0..end && end <= textLength
      if (!isInside) {
        return null
      }
      val nameStart = value.member(Field.NAME_START).intOrNull()?.coerceIn(start, end) ?: start
      return SymbolNode(
        name,
        start,
        end,
        nameStart,
        value.member(Field.DETAIL).stringOrNull(),
        value.member(Field.ICON),
        parseAll(value.member(Field.CHILDREN), textLength)
      )
    }
  }
}
