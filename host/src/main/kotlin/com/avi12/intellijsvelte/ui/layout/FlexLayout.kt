package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.grid.subgrid.inheritedTracks
import com.avi12.intellijsvelte.ui.layout.position.Positioned
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.hasNegativeMargin
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import java.awt.GridBagLayout

/**
 * Lays a panel's children out by its style and theirs. It picks the [Arrangement] of the panel's `display`, adds the
 * padding and the border around it, and places positioned children afterwards. Nothing of its superclass is left but
 * the type, which a running IDE cannot change.
 */
internal class FlexLayout : GridBagLayout() {
  private val styles = HashMap<Component, Style>()

  /** The panel's own style. */
  var panel = Style()

  /** Whether children may lie over each other: one is positioned, or a negative margin pulls it in. */
  val hasOverlaps: Boolean
    get() = styles.values.any { it.placement.isPositioned || it.hasNegativeMargin }

  private val height = WrappedHeight()

  fun setStyle(
    child: Component,
    style: Style
  ) {
    styles[child] = style
  }

  fun styleOf(child: Component): Style? = styles[child]

  override fun removeLayoutComponent(comp: Component) {
    styles.remove(comp)
    super.removeLayoutComponent(comp)
  }

  override fun arrangeGrid(parent: Container) {
    val measures = Measures()
    arrangementOf(parent, measures).arrange(parent.contentBounds(), isHeightKnown(parent))
    height.check(parent, wanted = measure(parent, parent.width, measures), natural = measure(parent, null, measures))
    Positioned.place(parent, ::styleOf)
  }

  override fun preferredLayoutSize(parent: Container): Dimension {
    val measures = Measures()
    val natural = measure(parent, null, measures)
    val isUnlaid = parent.width <= 0
    val held = natural.takeIf { isUnlaid } ?: measure(parent, parent.width, measures)
    return natural.takeIf { it.height == held.height } ?: held
  }

  override fun minimumLayoutSize(parent: Container): Dimension = least(parent, null, Measures())

  /** The size of the panel's border box in a [width], or as wide as it likes when that is null. */
  fun measure(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension = parent.around(arrangementOf(parent, measures).sizeAt(width?.let(parent::contentWidth)))

  /** The least the panel's border box can be squeezed to. */
  fun least(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension = parent.around(arrangementOf(parent, measures).leastAt(width?.let(parent::contentWidth)))

  /** How the panel lays out what is in its flow, by the children's `order`; an absolute one is placed after them. */
  fun arrangementOf(
    parent: Container,
    measures: Measures
  ): Arrangement {
    val items =
      parent.components
        .filter { it.isVisible && styleOf(it)?.placement?.isOutOfFlow != true }
        .map { LayoutItem(it, styleOf(it) ?: Style()) }
        .sortedBy { it.style.placement.order }
    val isInGrid = (parent.parent?.layout as? FlexLayout)?.panel?.display == Display.GRID
    return arrangementOf(panel, items, measures, parent.inheritedTracks.takeIf { isInGrid })
  }
}
