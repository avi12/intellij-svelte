package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.Wrap
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import java.awt.GridBagLayout
import javax.swing.JComponent
import javax.swing.SwingUtilities

/**
 * A `GridBagLayout` that does not give every child its minimum size when the panel is short of its preferred size:
 * a single row or column is then fitted by [ShortArrangement], each axis on its own. Grids, and lines with room, are left to
 * the superclass.
 */
internal class FlexLayout : GridBagLayout() {
  private val cells = HashMap<Component, Cell>()

  /** The panel's own style: whether its lines wrap. */
  var panel = Style()

  /** Whether a child is positioned, so children may overlap and paint in `z-index` order. */
  val hasPositioned: Boolean
    get() = cells.values.any { it.style.placement.isPositioned }

  private var wrappedSize: Dimension? = null

  private val isWrapping: Boolean
    get() = panel.display == Display.FLEX && panel.wrap != Wrap.NOWRAP

  private val shares = WidthShares(cells)
  private val short = ShortArrangement(cells, ::getConstraints)

  fun setCell(
    child: Component,
    cell: Cell
  ) {
    cells[child] = cell
    shares.forget(child)
    setConstraints(child, cell.toConstraints())
  }

  override fun removeLayoutComponent(comp: Component) {
    cells.remove(comp)
    shares.forget(comp)
    super.removeLayoutComponent(comp)
  }

  override fun arrangeGrid(parent: Container) {
    shares.resolve(parent)
    if (isWrapping) {
      val wrapping = wrapping(parent)
      wrapping.arrange(parent)
      askAgainIfTaller(parent, wrapping.size(parent, parent.width))
    } else {
      arrange(parent)
    }
    shares.hold(parent)
    Positioned.place(parent, cells)
  }

  override fun preferredLayoutSize(parent: Container): Dimension {
    if (isWrapping) {
      return wrapping(parent).size(parent, parent.width)
    }
    return super.preferredLayoutSize(parent)
  }

  // The narrowest a wrapping panel gets is one child a line
  override fun minimumLayoutSize(parent: Container): Dimension {
    if (isWrapping) {
      return wrapping(parent).size(parent, 1)
    }
    return super.minimumLayoutSize(parent)
  }

  // How tall wrapped lines are is known only once the panel has a width: its parent asks again
  private fun askAgainIfTaller(
    parent: Container,
    wanted: Dimension
  ) {
    val isChanged = wanted != wrappedSize
    wrappedSize = wanted
    val isParentJComponent = isChanged && parent is JComponent
    if (isParentJComponent) {
      SwingUtilities.invokeLater { parent.revalidate() }
    }
  }

  private fun wrapping(parent: Container): WrapArrangement {
    val children = inFlow(parent).mapNotNull { child -> cells[child]?.let { child to it } }
    return WrapArrangement(panel, children)
  }

  /** The visible children the layout places, in their planned order (`order`); an absolute one is placed after. */
  private fun inFlow(parent: Container): List<Component> =
    parent.components
      .filter { it.isVisible && cells[it]?.isOutOfFlow != true }
      .sortedBy { cells[it]?.let { cell -> cell.row * ORDER_STRIDE + cell.column } ?: 0 }

  private fun arrange(parent: Container) {
    val wanted = preferredLayoutSize(parent)
    val isShort = parent.width < wanted.width || parent.height < wanted.height
    val children = inFlow(parent)
    val line = children.mapNotNull { cells[it] }
    val isRow = line.all { it.row == 0 }
    val isLine = line.size == children.size && (isRow || line.all { it.column == 0 })
    if (!isShort) {
      super.arrangeGrid(parent)
      return
    }
    if (isLine) {
      short.line(parent, children, line, isRow)
      return
    }
    short.grid(parent, children.filter { it in cells })
  }

  private companion object {
    // Sorts by row, then column: no panel has this many columns
    const val ORDER_STRIDE = 100_000
  }
}
