package com.avi12.intellijsvelte.ui.text.letters

import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.text.FontPosition
import com.avi12.intellijsvelte.ui.style.text.VerticalAlign
import com.intellij.util.ui.JBUI

/** How far a text is raised, in pixels or in shares of its font's size. */
internal object Rises {
  fun of(position: FontPosition): Double =
    when (position) {
      FontPosition.SUB -> VerticalAlign.Script.SUB.rise
      FontPosition.SUPER -> VerticalAlign.Script.SUPER.rise
    }

  /** In pixels; a percentage is of [lineHeight]. */
  fun of(
    align: VerticalAlign?,
    fontSize: Double,
    lineHeight: Double
  ): Double =
    when (align) {
      is VerticalAlign.Script -> align.rise * fontSize
      is VerticalAlign.Raised -> align.by.on(LengthBasis(lineHeight, JBUI.scale(1f).toDouble())) ?: 0.0
      is VerticalAlign.Place, null -> 0.0
    }
}
