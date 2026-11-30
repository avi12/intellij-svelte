package com.avi12.intellijsvelte.themes

import com.intellij.util.ui.JBUI
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Insets
import java.awt.KeyboardFocusManager
import java.awt.RenderingHints
import java.awt.geom.Path2D
import javax.swing.AbstractButton
import javax.swing.UIManager
import javax.swing.border.Border
import javax.swing.plaf.UIResource

private const val KEY = "IntellijSvelte.bevel"
private const val DEFAULT_SIZE = 7
private const val DEFAULT_WIDTH = 2
private const val BUTTON_VERTICAL = 3
private const val BUTTON_HORIZONTAL = 14
private const val INPUT_VERTICAL = 4
private const val INPUT_HORIZONTAL = 8
private const val HALF = 2f

/** The top-left and bottom-right corners cut by [cut], as `corner-shape: bevel` draws them. */
internal fun bevelPath(
  x: Float,
  y: Float,
  width: Float,
  height: Float,
  cut: Float
): Path2D.Float {
  val path = Path2D.Float()
  path.moveTo(x + cut, y)
  path.lineTo(x + width, y)
  path.lineTo(x + width, y + height - cut)
  path.lineTo(x + width - cut, y + height)
  path.lineTo(x, y + height)
  path.lineTo(x, y + cut)
  path.closePath()
  return path
}

/**
 * The outline a theme's `bevel` gives buttons and inputs (`src/theme/resolve.ts` points their `*.border` keys here).
 * An `*.arc` key can only round a corner, so the cut is drawn by this border, with every measurement read from the
 * theme's keys and every colour from its border colours.
 */
class BevelBorder :
  Border,
  UIResource {
  override fun paintBorder(
    component: Component,
    graphics: Graphics,
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ) {
    val outline = outlineOf(component) ?: return
    val canvas = graphics.create() as? Graphics2D ?: return
    canvas.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    canvas.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE)
    val cut = scaled("$KEY.size", DEFAULT_SIZE).toFloat()
    val stroke = scaled("$KEY.width", DEFAULT_WIDTH)
    val half = stroke / HALF
    // The component's own UI fills a square, so the two cut corners are painted back in what lies under it
    val box = Path2D.Float(Path2D.WIND_EVEN_ODD)
    box.append(java.awt.Rectangle(x, y, width, height), false)
    box.append(bevelPath(x.toFloat(), y.toFloat(), width.toFloat(), height.toFloat(), cut), false)
    canvas.color = groundOf(component)
    canvas.fill(box)
    canvas.color = outline
    canvas.stroke = BasicStroke(stroke.toFloat())
    canvas.draw(bevelPath(x + half, y + half, width - stroke.toFloat(), height - stroke.toFloat(), cut))
    canvas.dispose()
  }

  override fun getBorderInsets(component: Component): Insets =
    if (component is AbstractButton) {
      insets("$KEY.buttonInsets", BUTTON_VERTICAL, BUTTON_HORIZONTAL)
    } else {
      insets("$KEY.inputInsets", INPUT_VERTICAL, INPUT_HORIZONTAL)
    }

  override fun isBorderOpaque(): Boolean = false

  private fun scaled(
    key: String,
    fallback: Int
  ): Int = JBUI.scale(UIManager.getInt(key).takeIf { it > 0 } ?: fallback)

  // Insets from the theme are scaled by the platform already; only the fallback is scaled here
  private fun insets(
    key: String,
    vertical: Int,
    horizontal: Int
  ): Insets = UIManager.getInsets(key) ?: JBUI.insets(vertical, horizontal)

  private fun groundOf(component: Component): Color? =
    generateSequence(component.parent) { it.parent }.firstOrNull { it.isOpaque && it.background != null }?.background
      ?: UIManager.getColor("Panel.background")
      ?: component.background

  // A combo box or a spinner holds the focus on an editor inside it
  private fun isFocused(component: Component): Boolean {
    val owner = KeyboardFocusManager.getCurrentKeyboardFocusManager().focusOwner
    return component.hasFocus() || generateSequence(owner) { it.parent }.any { it === component }
  }

  private fun outlineOf(component: Component): Color? {
    val key =
      when {
        !component.isEnabled -> "Component.disabledBorderColor"
        isFocused(component) -> "Component.focusedBorderColor"
        else -> "Component.borderColor"
      }
    return UIManager.getColor(key) ?: UIManager.getColor("Component.borderColor")
  }
}
