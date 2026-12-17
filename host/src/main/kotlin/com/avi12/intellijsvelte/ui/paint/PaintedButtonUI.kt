package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.style.Edges
import com.intellij.util.ui.GraphicsUtil
import com.intellij.util.ui.JBUI
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.geom.RoundRectangle2D
import javax.swing.AbstractButton
import javax.swing.JButton
import javax.swing.JComponent
import javax.swing.UIManager
import javax.swing.plaf.ButtonUI
import javax.swing.plaf.InsetsUIResource
import javax.swing.plaf.basic.BasicButtonUI
import javax.swing.plaf.basic.BasicGraphicsUtils

private const val FOCUS_RING_WIDTH = 2

private val BUTTON_PADDING = Edges(4, 12, 4, 12)

/** A button the stylesheet paints: its fill, corners and text color, where the theme's own look has none of them. */
internal class PaintedButtonUI : BasicButtonUI() {
  var box = BoxLook(null, 0, null, 0, Edges())
  var foreground: Color? = null

  override fun paint(
    g: Graphics,
    c: JComponent
  ) {
    GraphicsUtil.setupAntialiasing(g)
    val fill = box.background
    val isFilled = fill != null
    if (isFilled) {
      val pen = g.create() as Graphics2D
      try {
        pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
        pen.color = Color(fill, true)
        val arc = JBUI.scale(box.radius) * 2f
        pen.fill(RoundRectangle2D.Float(0f, 0f, c.width.toFloat(), c.height.toFloat(), arc, arc))
      } finally {
        pen.dispose()
      }
    }
    super.paint(g, c)
  }

  override fun paintText(
    g: Graphics,
    c: JComponent,
    textRect: Rectangle,
    text: String
  ) {
    val button = c as? AbstractButton ?: return
    val metrics = button.getFontMetrics(button.font)
    g.color = foreground ?: enabledOrDimmed(button)
    BasicGraphicsUtils.drawStringUnderlineCharAt(
      g,
      text,
      button.displayedMnemonicIndex,
      textRect.x + textShiftOffset,
      textRect.y + metrics.ascent + textShiftOffset
    )
  }

  override fun paintFocus(
    g: Graphics,
    b: AbstractButton,
    viewRect: Rectangle,
    textRect: Rectangle,
    iconRect: Rectangle
  ) {
    // The fill the stylesheet paints hides the theme's focus ring, so a focused button draws its own outline
    if (!b.hasFocus()) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = UIManager.getColor("Component.focusColor") ?: b.foreground
      pen.stroke = BasicStroke(JBUI.scale(FOCUS_RING_WIDTH).toFloat())
      val inset = JBUI.scale(FOCUS_RING_WIDTH) / 2f
      val arc = JBUI.scale(box.radius) * 2f
      pen.draw(
        RoundRectangle2D.Float(inset, inset, b.width - inset * 2, b.height - inset * 2, arc, arc)
      )
    } finally {
      pen.dispose()
    }
  }

  private fun enabledOrDimmed(button: AbstractButton): Color {
    if (button.isEnabled) {
      return button.foreground
    }
    return UIManager.getColor("Button.disabledText") ?: Color.GRAY
  }
}

/** Swaps a button between the theme's look and [PaintedButtonUI] as the style asks. */
internal object ButtonPainter {
  fun apply(
    button: JButton,
    box: BoxLook,
    color: Int?
  ) {
    val painted = button.ui as? PaintedButtonUI
    if (!box.isPainted) {
      val isRepainted = painted != null
      // Not `updateUI`, which a styled button answers by keeping its painted UI
      if (isRepainted) {
        button.setUI(UIManager.getUI(button) as ButtonUI)
      }
      BoxPainter.apply(button, box)
      return
    }
    val ui = painted ?: PaintedButtonUI().also { button.ui = it }
    ui.box = box
    ui.foreground = color?.let { Color(it, true) }
    button.isOpaque = false
    button.margin = InsetsUIResource(0, 0, 0, 0)
    BoxPainter.apply(button, box, BUTTON_PADDING)
  }
}
