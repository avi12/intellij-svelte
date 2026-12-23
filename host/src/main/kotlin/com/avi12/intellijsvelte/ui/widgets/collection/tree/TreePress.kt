package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.intellij.ui.treeStructure.Tree
import com.intellij.util.ui.tree.TreeUtil
import java.awt.event.MouseEvent
import javax.swing.SwingUtilities
import javax.swing.tree.TreePath

/**
 * A click anywhere on a row, as wide as its highlight is: a group opens or closes, a leaf is [activate]d by its id, not
 * by what is selected, which the app may have changed since the button went down.
 */
internal fun Tree.pressRow(
  event: MouseEvent,
  activate: (id: String) -> Unit
): Boolean {
  val path = pathAt(event) ?: return false
  val spec = treeSpecOf(path.lastPathComponent) ?: return false
  when {
    spec.children.isEmpty() -> activate(spec.id)
    isExpanded(path) -> collapsePath(path)
    else -> expandPath(path)
  }
  return true
}

/** The node whose row a click of the left button is on; null for the arrow of a group, which the tree itself toggles. */
internal fun Tree.pathAt(event: MouseEvent): TreePath? {
  val isOnRow = SwingUtilities.isLeftMouseButton(event) && !TreeUtil.isLocationInExpandControl(this, event.x, event.y)
  return if (isOnRow) {
    TreeUtil.getPathForLocation(this, event.x, event.y)
  } else {
    null
  }
}
