package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.layout.position.implicitAnchor
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleApplier
import com.avi12.intellijsvelte.ui.widgets.LabelWidget
import javax.swing.JComponent
import javax.swing.JLabel

private const val GENERATED_ID = -1

/**
 * The boxes `::before` and `::after` add to a panel: labels the app's tree does not hold, laid out as its first and
 * last child.
 */
internal class GeneratedContent(
  private val container: JComponent
) {
  private val boxes = mutableMapOf<Part, UiNode>()

  /** Takes the boxes out, so the container holds only the app's children. */
  fun detach() = boxes.values.forEach { container.remove(it.component) }

  /** Puts in the boxes [style] asks for and returns everything the container now shows, in order. */
  fun attach(
    style: Style,
    children: List<UiNode>
  ): List<UiNode> {
    // A mark outside the panel is painted beside it
    val isInside =
      style
        .part(Part.MARKER)
        .text.content
        ?.isInside == true
    val marker = box(style.part(Part.MARKER).takeIf { isInside } ?: Style(), Part.MARKER)
    val before = box(style.part(Part.BEFORE), Part.BEFORE)
    val after = box(style.part(Part.AFTER), Part.AFTER)
    val ahead = listOfNotNull(marker, before)
    ahead.forEachIndexed { index, node -> place(node, index) }
    after?.let { place(it, -1) }
    return ahead + children + listOfNotNull(after)
  }

  private fun place(
    node: UiNode,
    index: Int
  ) {
    val isAbsent = node.component.parent !== container
    if (isAbsent) {
      container.add(node.component, null, index)
    }
  }

  private fun box(
    own: Style,
    part: Part
  ): UiNode? {
    val text = own.content
    val isTextMissing = text == null
    if (isTextMissing) {
      boxes.remove(part)?.let { container.remove(it.component) }
      return null
    }
    val node = boxes.getOrPut(part) { UiNode(GENERATED_ID, Tag.LABEL, LabelWidget()) }
    node.style = own
    node.component.implicitAnchor = container
    (node.component as? JLabel)?.text = text
    StyleApplier.apply(node)
    return node
  }
}
