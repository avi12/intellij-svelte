package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import javax.swing.tree.DefaultMutableTreeNode

/** One node of the `nodes` attribute of a tree. */
internal data class TreeSpecNode(
  val id: String,
  val label: String,
  val isExpanded: Boolean,
  val children: List<TreeSpecNode>
) {
  /** This node and all below it, parents first. */
  fun descendants(): Sequence<TreeSpecNode> = sequenceOf(this) + children.asSequence().flatMap { it.descendants() }
}

/** Reads the `nodes` attribute: nodes without an id are left out, since nothing could name them. */
internal object TreeSpec {
  fun parse(value: JsonValue): List<TreeSpecNode> = value.itemsOrEmpty().mapNotNull(::node)

  private fun node(value: JsonValue): TreeSpecNode? {
    val id = value.member(Field.ID).stringOrNull() ?: return null
    return TreeSpecNode(
      id = id,
      label = value.member(Field.LABEL).stringOrNull() ?: id,
      isExpanded = value.member(Field.IS_EXPANDED).booleanOrNull() == true,
      children = parse(value.member(Field.CHILDREN))
    )
  }
}

/** The node of the app a node of the Swing tree stands for. */
internal fun treeSpecOf(node: Any?): TreeSpecNode? = (node as? DefaultMutableTreeNode)?.userObject as? TreeSpecNode
