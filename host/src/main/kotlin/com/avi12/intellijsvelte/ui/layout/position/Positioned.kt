package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.contentBounds
import com.avi12.intellijsvelte.ui.layout.position.surface.Seat
import com.avi12.intellijsvelte.ui.style.Position
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.position.AxisInsets
import com.intellij.ui.scale.JBUIScale
import java.awt.Component
import java.awt.Container
import java.awt.Rectangle
import kotlin.math.roundToInt

/**
 * `position` after the layout: a relative child moves by its offsets from where the layout put it, a sticky one stays
 * in view, and an absolute one is placed by its offsets inside the panel's padding (its own panel is its containing
 * block, positioned or not). What is placed in the whole surface has a [Seat] in its panel instead.
 */
internal object Positioned {
  fun place(
    parent: Container,
    styleOf: (Component) -> Style?
  ) {
    for (child in parent.components.filter { it.isVisible && it !is Seat }) {
      val style = styleOf(child) ?: continue
      when (style.placement.position) {
        Position.RELATIVE -> child.bounds = shifted(child.bounds, style, parent)
        Position.STICKY -> Sticky.place(child, style)
        Position.ABSOLUTE, Position.FIXED -> placeAbsolute(parent, child, style)
        Position.STATIC -> Unit
      }
    }
  }

  private fun placeAbsolute(
    parent: Container,
    child: Component,
    style: Style
  ) {
    val content = parent.contentBounds()
    val panel = (parent.layout as? FlexLayout)?.panel ?: Style()
    placeOutOfFlow(child, style, OutOfFlow(parent, content, RestPlace.of(panel, style, content))) {
      val isStillThere = child.parent === parent
      if (isStillThere) {
        placeAbsolute(parent, child, style)
      }
    }
  }

  private fun shifted(
    bounds: Rectangle,
    style: Style,
    parent: Container
  ): Rectangle {
    val content = parent.contentBounds()
    val insets = style.placement.insets
    return Rectangle(
      bounds.x + shift(insets.across, content.width),
      bounds.y + shift(insets.down, content.height),
      bounds.width,
      bounds.height
    )
  }

  private fun shift(
    insets: AxisInsets,
    whole: Int
  ): Int {
    val basis = LengthBasis(whole.toDouble(), JBUIScale.scale(1f).toDouble())
    return (insets.before?.on(basis) ?: insets.after?.on(basis)?.unaryMinus() ?: 0.0).roundToInt()
  }
}
