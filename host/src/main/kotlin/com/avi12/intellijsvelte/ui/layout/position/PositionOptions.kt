package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.position.FallbackOrder
import java.awt.Component
import javax.swing.JComponent

private const val CHOSEN_OPTION = "intellij-svelte.positionOption"

/** The way an element was placed that fitted last, and what its style was then. */
private data class ChosenOption(
  val style: Style,
  val index: Int
)

/**
 * `position-try`: the ways to place an element, its own style first. It keeps the one it has while that fits, and
 * takes the first that does when it no longer fits; with none that fits it stays as it is.
 */
internal class PositionOptions(
  private val component: Component,
  private val style: Style
) {
  private val options: List<Style> by lazy(LazyThreadSafetyMode.NONE) {
    listOf(style) +
      style.placement.anchoring.fallbacks
        .map { it.flips.fold(Style.parse(it.style), Style::flipped) }
  }

  fun place(context: PlacingContext): PlacedBox {
    val hasNoFallback =
      style.placement.anchoring.fallbacks
        .isEmpty()
    if (hasNoFallback) {
      return PositionedBox(component, style, context).place()
    }
    val places = options.map { PositionedBox(component, it, context).place() }
    val order = style.placement.anchoring.order
    val inOrder =
      when (order) {
        FallbackOrder.AS_WRITTEN -> places.indices.toList()
        FallbackOrder.MOST_WIDTH -> places.indices.sortedByDescending { places[it].room.width }
        FallbackOrder.MOST_HEIGHT -> places.indices.sortedByDescending { places[it].room.height }
      }
    val current = chosen()?.takeIf { it in options.indices } ?: inOrder.first()
    val index =
      current.takeUnless { places[it].isOverflowing } ?: inOrder.firstOrNull { !places[it].isOverflowing } ?: current
    (component as? JComponent)?.putClientProperty(CHOSEN_OPTION, ChosenOption(style, index))
    return places[index]
  }

  // A style that changed starts over
  private fun chosen(): Int? =
    ((component as? JComponent)?.getClientProperty(CHOSEN_OPTION) as? ChosenOption)?.takeIf { it.style == style }?.index
}
