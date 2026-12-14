package com.avi12.intellijsvelte.services

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.projecttree.TreeBadge
import com.avi12.intellijsvelte.projecttree.iconOf
import com.avi12.intellijsvelte.wire.Field

/** One item of a group of the Services view as the app gave it, with the items under it. */
internal data class ServiceNode(
  val id: String,
  val label: String,
  val badge: TreeBadge?,
  val tooltip: String?,
  val icon: JsonValue?,
  val path: String?,
  val children: List<ServiceNode>
) {
  companion object {
    /** Reads the answer to `serviceItems`; an item with no id or label is dropped, and so is a repeated id. */
    fun parseAll(answer: JsonValue): List<ServiceNode> {
      val seen = mutableSetOf<String>()
      return parseLevel(answer, seen)
    }

    private fun parseLevel(
      answer: JsonValue,
      seen: MutableSet<String>
    ): List<ServiceNode> =
      answer.itemsOrEmpty().mapNotNull { value ->
        val id = value.member(Field.ID).stringOrNull()?.takeIf { it.isNotEmpty() && seen.add(it) }
        val label = value.member(Field.LABEL).stringOrNull()?.takeIf { it.isNotEmpty() }
        val isIncomplete = id == null || label == null
        if (isIncomplete) {
          return@mapNotNull null
        }
        ServiceNode(
          id,
          label,
          TreeBadge.of(value),
          value.member(Field.TOOLTIP).stringOrNull(),
          iconOf(value),
          value.member(Field.PATH).stringOrNull(),
          parseLevel(value.member(Field.CHILDREN), seen)
        )
      }
  }
}
