package com.avi12.intellijsvelte.ui.interaction.focus

import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.ReadingFlow
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Component
import java.awt.Container
import java.awt.Point
import javax.swing.JComponent
import javax.swing.LayoutFocusTraversalPolicy
import javax.swing.SwingUtilities

/** A child of a panel in the markup's order, and the style that places it. */
internal data class ReadChild(
  val component: Component,
  val style: Style
)

/** Tab goes through a panel's children as its `reading-flow` says, and through what is in one of them by its place. */
internal class ReadingFocusPolicy(
  private val container: Container,
  private val panel: Style,
  private val children: List<ReadChild>
) : LayoutFocusTraversalPolicy() {
  init {
    comparator = compareBy<Component>({ rankOf(it) }, { placeOf(it).y }, { placeOf(it).x })
  }

  // How early the child that holds a component is read
  private fun rankOf(component: Component): Int {
    val holder = generateSequence(component) { it.parent }.firstOrNull { it.parent === container }
    return inOrder().indexOfFirst { it.component === holder }
  }

  private fun placeOf(component: Component): Point =
    SwingUtilities.convertPoint(component.parent ?: component, component.location, container)

  /** The children, the first one to be read at the front. */
  fun inOrder(): List<ReadChild> {
    val flowing =
      when (panel.box.reading.flow) {
        ReadingFlow.NORMAL, ReadingFlow.SOURCE_ORDER -> children
        ReadingFlow.FLEX_FLOW, ReadingFlow.GRID_ORDER -> children.sortedBy { it.style.placement.order }
        ReadingFlow.GRID_ROWS -> byLines(isAcross = true)
        ReadingFlow.GRID_COLUMNS -> byLines(isAcross = false)
        ReadingFlow.FLEX_VISUAL -> byLines(isAcross = panel.display != Display.FLEX || panel.direction.isRow)
      }
    return flowing.sortedBy { it.style.box.reading.rank }
  }

  // Row by row, or column by column, each from the side its text starts at
  private fun byLines(isAcross: Boolean): List<ReadChild> {
    val side = { child: ReadChild -> child.component.x * (-1).takeIf { panel.box.isRightToLeft }.orOne() }
    val top = { child: ReadChild -> child.component.y }
    val (first, second) = (top to side).takeIf { isAcross } ?: (side to top)
    return children.sortedWith(compareBy(first, second))
  }

  private fun Int?.orOne() = this ?: 1

  companion object {
    /** Gives [container] the order its style asks for, or the IDE's own back. */
    fun apply(
      container: JComponent,
      panel: Style,
      children: List<ReadChild>
    ) {
      val isAsked = panel.box.reading.flow != ReadingFlow.NORMAL
      val isSet = container.focusTraversalPolicy is ReadingFocusPolicy
      if (isAsked) {
        container.focusTraversalPolicy = ReadingFocusPolicy(container, panel, children)
        container.isFocusTraversalPolicyProvider = true
      } else if (isSet) {
        container.focusTraversalPolicy = null
        container.isFocusTraversalPolicyProvider = false
      }
    }
  }
}
