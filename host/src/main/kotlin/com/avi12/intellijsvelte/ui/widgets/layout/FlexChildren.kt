package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.interaction.focus.ReadChild
import com.avi12.intellijsvelte.ui.interaction.focus.ReadingFocusPolicy
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.PaintOrder
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.Style
import javax.swing.JComponent

/** The children of a [container], laid out by its style and theirs: see [FlexLayout]. */
internal class FlexChildren(
  private val container: JComponent
) {
  var style = Style()
    set(value) {
      field = value
      refresh()
    }
  private var children = emptyList<UiNode>()
  private var isReordered = false
  private val generated = GeneratedContent(container)
  private val seating = Seating(container)

  fun change(
    edits: List<ChildEdit<UiNode>>,
    next: List<UiNode>
  ) {
    val isOtherLayout = container.layout !is FlexLayout
    if (isOtherLayout) {
      container.layout = FlexLayout()
    }
    // Edits name markup positions, which generated content and a paint order may have moved
    generated.detach()
    if (isReordered) {
      children.forEachIndexed { index, child -> container.setComponentZOrder(seating.standIn(child), index) }
      isReordered = false
    }
    for (edit in edits) {
      when (edit) {
        is ChildEdit.Remove -> seating.remove(edit.index)
        is ChildEdit.Insert -> container.add(edit.item.component, null, edit.index)
      }
    }
    children = next
    refresh()
  }

  fun refresh() {
    val layout = container.layout as? FlexLayout ?: return
    seating.update(style, children)
    val shown = generated.attach(style, children)
    val styles = shown.map { it.style }
    layout.panel = style
    shown.forEach { layout.setStyle(seating.standIn(it), it.style) }
    stack(shown, styles)
    ReadingFocusPolicy.apply(container, style, shown.map { ReadChild(seating.standIn(it), it.style) })
    container.revalidate()
    container.repaint()
  }

  // Swing paints the last child first, so the top one goes first
  private fun stack(
    shown: List<UiNode>,
    styles: List<Style>
  ) {
    val paintOrder = PaintOrder(style, styles)
    val isStacked = paintOrder.isReordered
    val isMetDifferent = !isStacked && !isReordered
    if (isMetDifferent) {
      return
    }
    val order = paintOrder.bottomToTop().reversed().takeIf { isStacked } ?: styles.indices.toList()
    order.forEachIndexed { position, index -> container.setComponentZOrder(seating.standIn(shown[index]), position) }
    isReordered = isStacked
  }
}
