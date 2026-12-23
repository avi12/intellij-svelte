package com.avi12.intellijsvelte.ui.layout

import java.awt.Container
import java.awt.Dimension
import javax.swing.JComponent
import javax.swing.SwingUtilities

/**
 * The height of what wraps is known only once its panel has a width: a parent that asked for the panel's size before
 * that asks again. A parent that is a flex panel itself measures at the width it gives, and needs no second time.
 */
internal class WrappedHeight {
  private var asked: Int? = null

  fun check(
    panel: Container,
    wanted: Dimension,
    natural: Dimension
  ) {
    val isAsAsked = wanted.height == (asked ?: natural.height)
    asked = wanted.height
    val isMeasuredAtWidth = (panel.parent?.layout as? FlexLayout)?.isGrid == false
    val isStale = !isAsAsked && !isMeasuredAtWidth && panel is JComponent
    if (isStale) {
      SwingUtilities.invokeLater { panel.revalidate() }
    }
  }
}
