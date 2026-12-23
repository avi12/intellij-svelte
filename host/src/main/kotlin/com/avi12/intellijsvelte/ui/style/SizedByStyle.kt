package com.avi12.intellijsvelte.ui.style

import com.intellij.util.ui.JBUI
import java.awt.Dimension
import javax.swing.JComponent

/** A component that keeps its natural size on every axis the stylesheets leave alone, however its content changes. */
internal interface SizedByStyle {
  fun sizeBy(style: Style)

  /** The size its content asks for, whatever the style says. */
  fun naturalSize(): Dimension

  /** The least its content can be squeezed to, whatever the style says. */
  fun naturalMinimum(): Dimension
}

private const val IS_SIZED = "intellij-svelte.sizedByStyle"

/** Whether the sizes set on a component are a style's, and not ones the component was made with. */
internal var JComponent.isSizedByStyle: Boolean
  get() = getClientProperty(IS_SIZED) == true
  set(value) = putClientProperty(IS_SIZED, true.takeIf { value })

/** [base] with the styled axes (CSS pixels) in place of its own, or null when neither axis is styled. */
internal fun resized(
  base: Dimension,
  width: Int?,
  height: Int?
): Dimension? {
  val isUnsized = width == null && height == null
  if (isUnsized) {
    return null
  }
  return Dimension(width?.let(JBUI::scale) ?: base.width, height?.let(JBUI::scale) ?: base.height)
}

/** [natural] with the minimums of the style, in place of its own. */
internal fun Style.leastOf(natural: Dimension): Dimension = resized(natural, minWidth, minHeight) ?: natural

internal fun Style.mostOf(natural: Dimension): Dimension = resized(natural, maxWidth, maxHeight) ?: natural

/** [natural] as the preferred size a styled component asks for: its set axes, held within its `min-` and `max-` ones. */
internal fun bounded(
  natural: Dimension,
  style: Style?
): Dimension {
  style ?: return natural
  return Dimension(
    boundedAxis(natural.width, style.width, style.minWidth, style.maxWidth),
    boundedAxis(natural.height, style.height, style.minHeight, style.maxHeight)
  )
}

private fun boundedAxis(
  natural: Int,
  set: Int?,
  least: Int?,
  most: Int?
): Int {
  val wanted = set?.let(JBUI::scale) ?: natural
  val capped = most?.let { wanted.coerceAtMost(JBUI.scale(it)) } ?: wanted
  return least?.let { capped.coerceAtLeast(JBUI.scale(it)) } ?: capped
}
