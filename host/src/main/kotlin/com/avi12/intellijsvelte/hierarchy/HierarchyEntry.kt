package com.avi12.intellijsvelte.hierarchy

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** What a hierarchy is asked for, spelled as the TypeScript side's `HierarchyStep`. */
internal enum class HierarchyStep(
  val wireName: String
) {
  PREPARE("prepare"),
  SUPERTYPES("supertypes"),
  SUBTYPES("subtypes"),
  INCOMING("incoming"),
  OUTGOING("outgoing")
}

/** One item the app named; [raw] goes back to it as the item whose neighbors are wanted. */
internal data class HierarchyEntry(
  val name: String,
  val path: String,
  val offset: Int,
  val detail: String?,
  val raw: JsonValue = JsonNull
) {
  companion object {
    /** The items of the app's answer; one without a name, file or offset is skipped. */
    fun parseAll(answer: JsonValue): List<HierarchyEntry> =
      answer.itemsOrEmpty().mapNotNull { item ->
        val name = item.member(Field.NAME).stringOrNull() ?: return@mapNotNull null
        val path = item.member(Field.PATH).stringOrNull() ?: return@mapNotNull null
        val offset = item.member(Field.OFFSET).intOrNull() ?: return@mapNotNull null
        HierarchyEntry(name, path, offset, item.member(Field.DETAIL).stringOrNull(), item)
      }
  }
}
