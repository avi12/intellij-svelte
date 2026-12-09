package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.avi12.intellijsvelte.ui.widgets.collection.CellFrame
import com.avi12.intellijsvelte.ui.widgets.collection.CellStore
import com.intellij.ui.ColoredTreeCellRenderer
import com.intellij.util.ui.UIUtil
import java.awt.Component
import javax.swing.JTree
import javax.swing.tree.TreeCellRenderer

/** Draws a node as the cell the app drew for its id, and as its label when it drew none. */
internal class TreeNodeRenderer(
  private val cells: CellStore,
  private val frame: CellFrame
) : TreeCellRenderer {
  private val labelled =
    object : ColoredTreeCellRenderer() {
      override fun customizeCellRenderer(
        tree: JTree,
        value: Any?,
        selected: Boolean,
        expanded: Boolean,
        leaf: Boolean,
        row: Int,
        hasFocus: Boolean
      ) {
        treeSpecOf(value)?.let { append(it.label) }
      }
    }

  override fun getTreeCellRendererComponent(
    tree: JTree,
    value: Any?,
    selected: Boolean,
    expanded: Boolean,
    leaf: Boolean,
    row: Int,
    hasFocus: Boolean
  ): Component {
    val cell = treeSpecOf(value)?.let { cells.componentFor(it.id) }
    val background = UIUtil.getTreeSelectionBackground(hasFocus).takeIf { selected }
    return cell?.let { frame.hold(it, background) }
      ?: labelled.getTreeCellRendererComponent(tree, value, selected, expanded, leaf, row, hasFocus)
  }
}
