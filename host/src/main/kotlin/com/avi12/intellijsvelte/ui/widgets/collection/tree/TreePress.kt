package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.intellij.ui.treeStructure.Tree
import java.awt.event.MouseEvent
import javax.swing.SwingUtilities
import javax.swing.tree.DefaultMutableTreeNode

/** A click on a row, not on its arrow: a group opens or closes, a leaf is [activate]d. */
internal fun Tree.pressRow(
  event: MouseEvent,
  activate: () -> Unit
): Boolean {
  if (!SwingUtilities.isLeftMouseButton(event)) {
    return false
  }
  val path = getPathForLocation(event.x, event.y) ?: return false
  val node = path.lastPathComponent as? DefaultMutableTreeNode ?: return false
  when {
    node.isLeaf -> activate()
    isExpanded(path) -> collapsePath(path)
    else -> expandPath(path)
  }
  return true
}
