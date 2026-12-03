package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.util.ui.JBUI
import kotlin.math.roundToInt

private const val FULL = 100.0

/**
 * `width`, `min-width` and `max-width` in percent: a share of the width the parent gives its children, which only
 * the layout knows. It turns them into the pixel sizes the rest of the host already reads, so a component never
 * measures its own width.
 */
internal object WidthShare {
  /** [style] with each percent replaced by that share of [available] (CSS pixels); the other sizes are kept. */
  fun resolve(
    style: Style,
    available: Int
  ): Style {
    fun share(percent: Double?) = percent?.let { (available * it / FULL).roundToInt() }
    return style.copy(
      width = share(style.widthPercent) ?: style.width,
      minWidth = share(style.minWidthPercent) ?: style.minWidth,
      maxWidth = share(style.maxWidthPercent) ?: style.maxWidth
    )
  }

  /**
   * The width (device pixels) a child laid out at [current] ends with: its `width` share when it has one, then held
   * between its `min-width` and `max-width`, whichever of them are set. [resolved] is [style] after [resolve].
   */
  fun widthOf(
    style: Style,
    resolved: Style,
    current: Int
  ): Int {
    val own = resolved.width.takeIf { style.widthPercent != null }?.let(JBUI::scale) ?: current
    val atMost = resolved.maxWidth?.let { own.coerceAtMost(JBUI.scale(it)) } ?: own
    return (resolved.minWidth?.let { atMost.coerceAtLeast(JBUI.scale(it)) } ?: atMost).coerceAtLeast(0)
  }

  /** CSS pixels in [device] pixels. */
  fun css(device: Int): Int = (device / JBUI.scale(1f)).roundToInt()
}
