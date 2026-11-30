package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** Where a link leads: a file, and a stretch of it; an empty stretch at the start is the file itself. */
internal data class LinkTarget(
  val path: String,
  val start: Int,
  val end: Int
) {
  val isWholeFile: Boolean
    get() = start == 0 && end == 0
}

/** One link the app found: a stretch of the document that names something elsewhere. */
internal data class ReferenceLink(
  val start: Int,
  val end: Int,
  val target: LinkTarget,
  val canRename: Boolean = false
) {
  fun contains(offset: Int): Boolean = offset in start..end

  companion object {
    /** Reads the answer to `references`; a link with no target or a range outside the text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<ReferenceLink> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): ReferenceLink? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val target = value.member(Field.TARGET)
      val path = target.member(Field.PATH).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val targetStart = target.member(Field.START).intOrNull() ?: 0
      val targetEnd = target.member(Field.END).intOrNull() ?: targetStart
      val isInside = start in 0..<end && end <= textLength
      val isTargetOrdered = targetStart in 0..targetEnd
      val canRename = value.member(Field.CAN_RENAME).booleanOrNull() == true
      val link = ReferenceLink(start, end, LinkTarget(path, targetStart, targetEnd), canRename)
      return link.takeIf { isInside && isTargetOrdered }
    }
  }
}
