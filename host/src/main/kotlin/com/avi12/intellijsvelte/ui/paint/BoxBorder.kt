package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.style.Edges
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Insets
import java.awt.RenderingHints
import java.awt.geom.RoundRectangle2D
import javax.swing.JComponent
import javax.swing.border.AbstractBorder
import javax.swing.border.Border

private const val ORIGINAL_BORDER = "intellij-svelte.originalBorder"

/** The outline of a box, and the padding inside it; the corners are rounded by the radius. */
internal class BoxBorder(
  private val box: BoxLook,
  private val fallbackPadding: Edges
) : AbstractBorder() {
  override fun getBorderInsets(
    c: Component?,
    insets: Insets
  ): Insets {
    val padding = fallbackPadding.takeIf { box.padding == Edges() } ?: box.padding
    val outline = JBUI.scale(box.borderWidth)
    insets.set(
      JBUI.scale(padding.top) + outline,
      JBUI.scale(padding.left) + outline,
      JBUI.scale(padding.bottom) + outline,
      JBUI.scale(padding.right) + outline
    )
    return insets
  }

  override fun paintBorder(
    c: Component?,
    g: Graphics,
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ) {
    if (!box.hasOutline) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = box.borderColor?.let { Color(it, true) } ?: JBColor.border()
      val thickness = JBUI.scale(box.borderWidth).toFloat()
      pen.stroke = BasicStroke(thickness)
      val arc = JBUI.scale(box.radius) * 2f
      pen.draw(
        RoundRectangle2D.Float(x + thickness / 2, y + thickness / 2, width - thickness, height - thickness, arc, arc)
      )
    } finally {
      pen.dispose()
    }
  }
}

private class OriginalBorder(
  val border: Border?
)

/** Puts a [BoxBorder] on a component when the style asks for a box, and gives the native border back when not. */
internal object BoxPainter {
  fun apply(
    component: JComponent,
    box: BoxLook,
    fallbackPadding: Edges = Edges()
  ) {
    val remembered = component.getClientProperty(ORIGINAL_BORDER) as? OriginalBorder
    val original =
      remembered ?: OriginalBorder(component.border).also { component.putClientProperty(ORIGINAL_BORDER, it) }
    component.border = original.border.takeIf { box.isDefault } ?: BoxBorder(box, fallbackPadding)
    component.revalidate()
    component.repaint()
  }
}
