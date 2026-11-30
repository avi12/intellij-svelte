package com.avi12.intellijsvelte.ui.style

import com.intellij.util.ui.JBUI
import java.awt.Dimension

/** A component that keeps its natural size on every axis the stylesheets leave alone, however its content changes. */
internal interface SizedByStyle {
  fun sizeBy(style: Style)
}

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
