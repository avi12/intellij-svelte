package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.paint.layer.tint
import com.avi12.intellijsvelte.ui.style.effects.Shadow
import java.awt.AlphaComposite
import java.awt.Color
import java.awt.Graphics2D
import java.awt.Rectangle
import javax.swing.AbstractButton
import javax.swing.Icon
import javax.swing.JCheckBox
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.JRadioButton
import javax.swing.SwingUtilities
import javax.swing.UIManager

/** What Swing's label layout needs to know of a label or a button. */
private data class IconPlacement(
  val icon: Icon,
  val text: String?,
  val verticalAlignment: Int,
  val horizontalAlignment: Int,
  val verticalTextPosition: Int,
  val horizontalTextPosition: Int,
  val gap: Int
) {
  companion object {
    fun of(
      label: JLabel,
      icon: Icon
    ) = IconPlacement(
      icon,
      label.text,
      label.verticalAlignment,
      label.horizontalAlignment,
      label.verticalTextPosition,
      label.horizontalTextPosition,
      label.iconTextGap
    )

    fun of(
      button: AbstractButton,
      icon: Icon
    ) = IconPlacement(
      icon,
      button.text,
      button.verticalAlignment,
      button.horizontalAlignment,
      button.verticalTextPosition,
      button.horizontalTextPosition,
      button.iconTextGap
    )
  }
}

/**
 * `text-shadow` for a component that paints no background: its own painting, less its icon, is the shape of the
 * shadow, and the component then paints over it.
 */
internal object TextShadows {
  fun paint(
    g: Graphics2D,
    child: JComponent,
    shadow: Shadow,
    color: Color
  ) {
    val blur = scaled(shadow.blur)
    val area = Rectangle(child.bounds).apply { grow(blur.toInt() + 1, blur.toInt() + 1) }
    val layer = layerOn(g, area)
    val pen = layer.pen()
    try {
      pen.translate(child.x, child.y)
      pen.clipRect(0, 0, child.width, child.height)
      child.paintUnbuffered(pen)
      iconBounds(child)?.let {
        pen.composite = AlphaComposite.Clear
        pen.fill(it)
      }
    } finally {
      pen.dispose()
    }
    layer.tint(color, blur)
    layer.draw(g, scaled(shadow.x), scaled(shadow.y))
  }

  private fun iconBounds(child: JComponent): Rectangle? =
    when (child) {
      is JLabel -> child.icon?.let { iconArea(child, IconPlacement.of(child, it)) }
      is AbstractButton -> (child.icon ?: markOf(child))?.let { iconArea(child, IconPlacement.of(child, it)) }
      else -> null
    }

  // Where Swing's own label layout puts the icon
  private fun iconArea(
    child: JComponent,
    placement: IconPlacement
  ): Rectangle {
    val insets = child.insets
    val view =
      Rectangle(
        insets.left,
        insets.top,
        child.width - insets.left - insets.right,
        child.height - insets.top - insets.bottom
      )
    val area = Rectangle()
    SwingUtilities.layoutCompoundLabel(
      child,
      child.getFontMetrics(child.font),
      placement.text,
      placement.icon,
      placement.verticalAlignment,
      placement.horizontalAlignment,
      placement.verticalTextPosition,
      placement.horizontalTextPosition,
      view,
      area,
      Rectangle(),
      placement.gap
    )
    return area
  }

  private fun markOf(child: JComponent): Icon? =
    when (child) {
      is JCheckBox -> UIManager.getIcon("CheckBox.icon")
      is JRadioButton -> UIManager.getIcon("RadioButton.icon")
      else -> null
    }
}
