package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/** A file or folder asked about. */
internal data class TreeNodeFacts(
  val path: String,
  val name: String,
  val isDirectory: Boolean
) {
  fun toJson(): JsonObject =
    jsonObject(Field.PATH to path.toJson(), Field.NAME to name.toJson(), Field.IS_DIRECTORY to isDirectory.toJson())
}

internal data class TreeBadge(
  val text: String,
  val color: String?
) {
  companion object {
    fun of(value: JsonValue): TreeBadge? {
      val text = value.member(Field.BADGE).stringOrNull() ?: return null
      return TreeBadge(text, value.member(Field.COLOR).stringOrNull())
    }
  }
}

/** The icon of a decoration or a node as the wire carries it, or null. */
internal fun iconOf(value: JsonValue): JsonValue? {
  val icon = value.member(Field.ICON)
  val hasIcon = icon is JsonObject || icon.stringOrNull() != null
  return icon.takeIf { hasIcon }
}

/** What the decorators say about one node; [NONE] leaves it as the IDE draws it. */
internal data class TreeDecoration(
  val badges: List<TreeBadge> = emptyList(),
  val tooltip: String? = null,
  val icon: JsonValue? = null,
  val isHidden: Boolean = false,
  val items: List<TreeItem> = emptyList()
) {
  /** Several decorators of one node: every badge and node, the first tooltip and icon, hidden when any says so. */
  operator fun plus(other: TreeDecoration): TreeDecoration =
    TreeDecoration(
      badges + other.badges,
      tooltip ?: other.tooltip,
      icon ?: other.icon,
      isHidden || other.isHidden,
      items + other.items
    )

  companion object {
    val NONE = TreeDecoration()

    /** The request about [nodes] for one decorator. */
    fun request(
      provider: String,
      nodes: List<TreeNodeFacts>
    ): JsonObject =
      jsonObject(Field.PROVIDER to provider.toJson(), Field.NODES to JsonArray(nodes.map(TreeNodeFacts::toJson)))

    /** The answer: one entry per node, in their order, null for a node left alone. */
    fun parseAll(answer: JsonValue): List<TreeDecoration> = answer.itemsOrEmpty().map(::parse)

    private fun parse(value: JsonValue): TreeDecoration =
      TreeDecoration(
        listOfNotNull(TreeBadge.of(value)),
        value.member(Field.TOOLTIP).stringOrNull(),
        iconOf(value),
        value.member(Field.IS_HIDDEN).booleanOrNull() == true,
        TreeItem.parseAll(value.member(Field.CHILDREN))
      )
  }
}
