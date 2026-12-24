package com.avi12.intellijsvelte.ui.widgets.layout.scroll

import com.avi12.intellijsvelte.ui.interaction.scroll.Gutters
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.HeightForWidth
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import com.avi12.intellijsvelte.ui.style.Overflow
import java.awt.Dimension
import java.awt.Rectangle
import javax.swing.ScrollPaneConstants
import javax.swing.Scrollable
import javax.swing.border.Border

private const val UNIT_INCREMENT = 16

/**
 * What a panel that scrolls holds: as large as the panel, and larger on an axis that scrolls when its children cannot
 * be squeezed into it.
 */
internal class ScrolledContent :
  EffectsPanel(FlexLayout()),
  Scrollable {
  var overflow = Overflow()

  init {
    isOpaque = false
  }

  private val flex: FlexLayout
    get() = layout as FlexLayout

  override fun getPreferredSize(): Dimension {
    val port = parent?.width?.takeIf { it > 0 } ?: return flex.measure(this, null, Measures())
    val measures = Measures()
    val width = widthIn(port, measures)
    return Dimension(width, flex.measure(this, width, measures).height)
  }

  /** The width of the content in a panel [port] pixels wide. */
  private fun widthIn(
    port: Int,
    measures: Measures
  ): Int {
    val least = flex.least(this, null, measures).width
    return maxOf(port, least).takeIf { overflow.across.isScrolling } ?: port
  }

  fun heightIn(port: Int): Int {
    val measures = Measures()
    return flex.measure(this, widthIn(port, measures), measures).height
  }

  override fun getPreferredScrollableViewportSize(): Dimension = flex.measure(this, null, Measures())

  override fun getScrollableTracksViewportWidth(): Boolean {
    val port = parent?.width ?: 0
    return widthIn(port, Measures()) <= port
  }

  override fun getScrollableTracksViewportHeight(): Boolean {
    val port = parent ?: return false
    return !overflow.down.isScrolling || heightIn(port.width) <= port.height
  }

  override fun getScrollableUnitIncrement(
    visible: Rectangle,
    orientation: Int,
    direction: Int
  ): Int = UNIT_INCREMENT

  override fun getScrollableBlockIncrement(
    visible: Rectangle,
    orientation: Int,
    direction: Int
  ): Int = visible.height

  // Children may lie over each other, so a repaint of one must repaint what lies over it
  override fun isOptimizedDrawingEnabled(): Boolean = (layout as? FlexLayout)?.hasOverlaps != true
}

/** The bars around a panel's [content]; only the panel's own border is drawn. */
internal class PanelScrollPane(
  private val content: ScrolledContent
) : ScrollArea(content),
  HeightForWidth {
  init {
    isOpaque = false
    viewport.isOpaque = false
    border = null
    viewportBorder = null
  }

  override fun heightAt(width: Int): Int {
    val edge = insets
    return content.heightIn((width - edge.left - edge.right).coerceAtLeast(0)) + edge.top + edge.bottom
  }

  // The theme gives a scroll pane a border of its own whenever it changes
  override fun setBorder(border: Border?) = super.setBorder(null)

  fun showBars(isNever: Boolean) {
    val overflow = content.overflow
    verticalScrollBarPolicy =
      when {
        isNever || !overflow.down.isScrolling -> ScrollPaneConstants.VERTICAL_SCROLLBAR_NEVER
        overflow.down.isAlwaysShown -> ScrollPaneConstants.VERTICAL_SCROLLBAR_ALWAYS
        else -> Gutters.policyOf(this)
      }
    horizontalScrollBarPolicy =
      when {
        isNever || !overflow.across.isScrolling -> ScrollPaneConstants.HORIZONTAL_SCROLLBAR_NEVER
        overflow.across.isAlwaysShown -> ScrollPaneConstants.HORIZONTAL_SCROLLBAR_ALWAYS
        else -> ScrollPaneConstants.HORIZONTAL_SCROLLBAR_AS_NEEDED
      }
  }
}
