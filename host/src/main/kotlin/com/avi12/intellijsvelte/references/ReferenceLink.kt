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

  companion object {
    /** Reads a target as the wire spells it; null with no path, or with offsets out of order. */
    fun of(value: JsonValue): LinkTarget? {
      val path = value.member(Field.PATH).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val start = value.member(Field.START).intOrNull() ?: 0
      val end = value.member(Field.END).intOrNull().takeUnless { it == 0 } ?: start
      val isOrdered = start in 0..end
      return LinkTarget(path, start, end).takeIf { isOrdered }
    }
  }
}

/** Which navigation follows a link, as `ReferenceRole` of `src/protocol/areas/language/insight/references.ts` says. */
internal enum class ReferenceRole(
  val wire: String
) {
  DECLARATION("declaration"),
  IMPLEMENTATION("implementation"),
  TYPE_DECLARATION("typeDeclaration"),
  SUPER("super");

  companion object {
    /** The role the wire names; a link with no role, or one this host does not know, is a declaration. */
    fun of(wire: String?): ReferenceRole = entries.firstOrNull { it.wire == wire } ?: DECLARATION
  }
}

/** One link the app found: a stretch of the document that names something elsewhere. */
internal data class ReferenceLink(
  val start: Int,
  val end: Int,
  val target: LinkTarget,
  val canRename: Boolean = false,
  val role: ReferenceRole = ReferenceRole.DECLARATION,
  /** The group Find Usages lists the link under, or null for the IDE's own. */
  val usageType: String? = null
) {
  fun contains(offset: Int): Boolean = offset in start..end

  /** Whether the link covers the same text as [other], so it belongs to what [other]'s text leads to. */
  fun overlaps(other: ReferenceLink): Boolean = start < other.end && other.start < end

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
      val target = LinkTarget.of(value.member(Field.TARGET)) ?: return null
      val isInside = start in 0..<end && end <= textLength
      val canRename = value.member(Field.CAN_RENAME).booleanOrNull() == true
      val role = ReferenceRole.of(value.member(Field.ROLE).stringOrNull())
      val usageType = value.member(Field.USAGE_TYPE).stringOrNull()?.takeIf { it.isNotEmpty() }
      return ReferenceLink(start, end, target, canRename, role, usageType).takeIf { isInside }
    }
  }
}
