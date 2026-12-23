package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.flex.FlexArrangement
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.hasNegativeMargin
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import java.awt.GridBagLayout

/**
 * Lays a panel's children out by its style and theirs. It picks the [Arrangement] of the panel's `display`, adds the
 * padding and the border around it, and places positioned children afterwards. A grid is still the superclass's.
 */
internal class FlexLayout : GridBagLayout() {
  private val cells = HashMap<Component, Cell>()

  /** The panel's own style. */
  var panel = Style()

  /** Whether children may lie over each other: one is positioned, or a negative margin pulls it in. */
  val hasOverlaps: Boolean
    get() = cells.values.any { it.style.placement.isPositioned || it.style.hasNegativeMargin }

  private val height = WrappedHeight()

  val isGrid: Boolean
    get() = panel.display == Display.GRID

  private val grid = CellArrangement(cells, ::getConstraints)

  fun setCell(
    child: Component,
    cell: Cell
  ) {
    cells[child] = cell
    grid.forget(child)
    setConstraints(child, cell.toConstraints())
  }

  fun styleOf(child: Component): Style? = cells[child]?.style

  override fun removeLayoutComponent(comp: Component) {
    cells.remove(comp)
    grid.forget(comp)
    super.removeLayoutComponent(comp)
  }

  override fun arrangeGrid(parent: Container) {
    if (isGrid) {
      grid.arrange(parent, inFlow(parent).filter { it in cells }, super.preferredLayoutSize(parent)) {
        super.arrangeGrid(parent)
      }
    } else {
      val measures = Measures()
      arrangementOf(parent, measures).arrange(parent.contentBounds(), isHeightKnown(parent))
      height.check(parent, wanted = measure(parent, parent.width, measures), natural = measure(parent, null, measures))
    }
    Positioned.place(parent, cells)
  }

  override fun preferredLayoutSize(parent: Container): Dimension {
    val measures = Measures()
    val natural = measure(parent, null, measures)
    val isUnlaid = parent.width <= 0
    val held = natural.takeIf { isGrid || isUnlaid } ?: measure(parent, parent.width, measures)
    return natural.takeIf { it.height == held.height } ?: held
  }

  override fun minimumLayoutSize(parent: Container): Dimension = least(parent, null, Measures())

  /** The size of the panel's border box in a [width], or as wide as it likes when that is null. */
  fun measure(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension {
    if (isGrid) {
      return super.preferredLayoutSize(parent)
    }
    return parent.around(arrangementOf(parent, measures).sizeAt(width?.let(parent::contentWidth)))
  }

  /** The least the panel's border box can be squeezed to. */
  fun least(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension {
    if (isGrid) {
      return super.minimumLayoutSize(parent)
    }
    return parent.around(arrangementOf(parent, measures).leastAt(width?.let(parent::contentWidth)))
  }

  /** The children the layout places, by their `order`; an absolute one is placed after them. */
  private fun inFlow(parent: Container): List<Component> =
    parent.components
      .filter { it.isVisible && cells[it]?.isOutOfFlow != true }
      .sortedBy { styleOf(it)?.placement?.order ?: 0 }

  /** How the panel's `display` lays out what is in its flow. */
  fun arrangementOf(
    parent: Container,
    measures: Measures
  ): Arrangement = FlexArrangement(panel, inFlow(parent).map { LayoutItem(it, styleOf(it) ?: Style()) }, measures)
}
