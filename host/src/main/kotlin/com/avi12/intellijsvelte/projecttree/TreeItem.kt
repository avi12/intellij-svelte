package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** A node the app puts under a file or folder: without a [label] it is the file or folder [path] itself. */
internal data class TreeItem(
  val label: String?,
  val path: String?,
  val badge: TreeBadge? = null,
  val tooltip: String? = null,
  val icon: JsonValue? = null,
  val children: List<TreeItem> = emptyList()
) {
  /** Every path this node and those under it show. */
  fun paths(): Sequence<String> = sequenceOf(path).filterNotNull() + children.asSequence().flatMap(TreeItem::paths)

  companion object {
    /** Reads `children`: a node with neither a label nor a path is left out, and a label counts once. */
    fun parseAll(value: JsonValue): List<TreeItem> =
      value.itemsOrEmpty().mapNotNull(::parse).distinctBy { it.label ?: it }

    private fun parse(value: JsonValue): TreeItem? {
      val label = value.member(Field.LABEL).stringOrNull()
      // An app on Windows may join a path with backslashes, which the IDE's paths never have
      val path = value.member(Field.PATH).stringOrNull()?.replace('\\', '/')
      val isEmpty = label == null && path == null
      if (isEmpty) {
        return null
      }
      val tooltip = value.member(Field.TOOLTIP).stringOrNull()
      val children = parseAll(value.member(Field.CHILDREN))
      return TreeItem(label, path, TreeBadge.of(value), tooltip, iconOf(value), children)
    }
  }
}

/** The files and folders that stand inside a group, and so no longer beside it. */
internal fun movedPaths(items: List<TreeItem>): Set<String> =
  items.filter { it.label != null }.flatMapTo(mutableSetOf()) { group -> movedInto(group) }

private fun movedInto(group: TreeItem): List<String> =
  group.children.flatMap { child ->
    val isFile = child.label == null
    if (isFile) {
      listOfNotNull(child.path)
    } else {
      movedInto(child)
    }
  }

/** The node a chain of labels leads to. */
internal fun List<TreeItem>.at(labels: List<String>): TreeItem? {
  val found = firstOrNull { it.label == labels.firstOrNull() } ?: return null
  val isLast = labels.size == 1
  if (isLast) {
    return found
  }
  return found.children.at(labels.drop(1))
}
