package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.text.TextDirection
import javax.swing.JComponent
import javax.swing.JProgressBar
import javax.swing.JSlider
import javax.swing.SwingConstants

/** `writing-mode` on a slider and a progress bar, which stand up and run down, or up with `direction: rtl`. */
internal object VerticalControls {
  fun apply(
    control: JComponent,
    style: Style
  ) {
    val isVertical = style.text.writing != null
    val orientation = SwingConstants.VERTICAL.takeIf { isVertical } ?: SwingConstants.HORIZONTAL
    when (control) {
      is JSlider -> {
        control.orientation = orientation
        control.inverted = isVertical && !isUpward(style)
      }

      is JProgressBar -> {
        control.orientation = orientation
      }
    }
  }

  /** Whether a vertical control starts at the bottom, as Swing's own do. */
  fun isUpward(style: Style): Boolean {
    val isReversed = style.text.direction == TextDirection.RTL
    val isUp = style.text.writing?.isUpward == true
    return isReversed != isUp
  }
}
