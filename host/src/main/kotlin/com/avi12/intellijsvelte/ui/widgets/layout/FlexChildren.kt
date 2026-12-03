package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.LayoutPlanner
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.Style
import javax.swing.JComponent

/** The children of a [container], laid out by its style and theirs: see [LayoutPlanner]. */
internal class FlexChildren(
  private val container: JComponent
) {
  var style = Style()
    set(value) {
      field = value
      refresh()
    }
  private var children = emptyList<UiNode>()

  fun change(
    edits: List<ChildEdit<UiNode>>,
    next: List<UiNode>
  ) {
    children = next
    val isOtherLayout = container.layout !is FlexLayout
    if (isOtherLayout) {
      container.layout = FlexLayout()
    }
    for (edit in edits) {
      when (edit) {
        is ChildEdit.Remove -> container.remove(edit.index)
        is ChildEdit.Insert -> container.add(edit.item.component, null, edit.index)
      }
    }
    refresh()
  }

  fun refresh() {
    val layout = container.layout as? FlexLayout ?: return
    val cells = LayoutPlanner.plan(style, children.map { it.style })
    children.forEachIndexed { index, child -> layout.setCell(child.component, cells[index]) }
    container.revalidate()
    container.repaint()
  }
}
