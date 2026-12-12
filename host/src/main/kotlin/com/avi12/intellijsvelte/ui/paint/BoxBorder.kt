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
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.geom.RoundRectangle2D
import javax.swing.JButton
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.JProgressBar
import javax.swing.JScrollPane
import javax.swing.border.AbstractBorder
import javax.swing.border.Border
import javax.swing.border.CompoundBorder
import javax.swing.border.EmptyBorder
import javax.swing.text.JTextComponent

private const val ORIGINAL_BORDER = "intellij-svelte.originalBorder"

private val PAINTED_BY_BOX = listOf(JPanel::class.java, JButton::class.java, JProgressBar::class.java)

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
    val sides = box.sides
    insets.set(
      JBUI.scale(padding.top) + (sides?.let { JBUI.scale(it.top.width ?: 0) } ?: outline),
      JBUI.scale(padding.left) + (sides?.let { JBUI.scale(it.left.width ?: 0) } ?: outline),
      JBUI.scale(padding.bottom) + (sides?.let { JBUI.scale(it.bottom.width ?: 0) } ?: outline),
      JBUI.scale(padding.right) + (sides?.let { JBUI.scale(it.right.width ?: 0) } ?: outline)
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
    val sides = box.sides
    val isSidesSet = sides != null
    if (isSidesSet) {
      SidePainter.paint(pen, sides, Rectangle(x, y, width, height))
      pen.dispose()
      return
    }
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

/**
 * Puts a [BoxBorder] on a component when the style asks for a box, and gives the native border back when not. A style
 * with no `border` or `border-radius` keeps the native outline of an input or another control, whatever its
 * `background-color`, and `padding` is then a minimum: only what the theme's own inset lacks is added.
 */
internal object BoxPainter {
  fun hasPainted(component: JComponent): Boolean = component.getClientProperty(ORIGINAL_BORDER) != null

  fun apply(
    component: JComponent,
    box: BoxLook,
    fallbackPadding: Edges = Edges()
  ) {
    val remembered = component.getClientProperty(ORIGINAL_BORDER) as? OriginalBorder
    val original =
      remembered ?: OriginalBorder(component.border).also { component.putClientProperty(ORIGINAL_BORDER, it) }
    val outline = original.border
    val view = (component as? JScrollPane)?.viewport?.view
    val text = (view ?: component) as? JTextComponent
    // A panel, a button and a progress bar are painted by the box itself
    val isBoxPainted = PAINTED_BY_BOX.any { it.isInstance(component) }
    val isOutlineKept = !isBoxPainted && !box.isOutlineAsked && !box.isDefault && outline != null
    component.border =
      if (isOutlineKept) {
        val native = outline.getBorderInsets(component)
        // A scroll pane's text keeps its own inset inside the pane's
        val inner = view?.let { text?.insets } ?: Insets(0, 0, 0, 0)
        val extra =
          Insets(
            maxOf(0, JBUI.scale(box.padding.top) - native.top - inner.top),
            maxOf(0, JBUI.scale(box.padding.left) - native.left - inner.left),
            maxOf(0, JBUI.scale(box.padding.bottom) - native.bottom - inner.bottom),
            maxOf(0, JBUI.scale(box.padding.right) - native.right - inner.right)
          )
        CompoundBorder(outline, EmptyBorder(extra))
      } else {
        outline.takeIf { box.isDefault } ?: BoxBorder(box, fallbackPadding)
      }
    component.revalidate()
    component.repaint()
  }
}
