package com.avi12.intellijsvelte.ui.text

import com.intellij.util.ui.GraphicsUtil
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints
import javax.swing.AbstractButton
import javax.swing.Icon
import javax.swing.JCheckBox
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.JRadioButton
import javax.swing.UIManager

/** The room a component leaves its text: what is inside its border and beside its icon. */
internal object TextRoom {
  /** How wide the text may be now, or null for a component that has no width yet. */
  fun widthOf(owner: JComponent): Int? = widthOf(owner, owner.width).takeIf { owner.width > 0 }

  fun widthOf(
    owner: JComponent,
    width: Int
  ): Int {
    val edge = owner.insets
    return (width - edge.left - edge.right - iconRoom(owner)).coerceAtLeast(1)
  }

  /** How far the text is from the left edge of its component. */
  fun leftOf(owner: JComponent): Int {
    val isIconFirst = owner.componentOrientation.isLeftToRight
    return owner.insets.left + (iconRoom(owner).takeIf { isIconFirst } ?: 0)
  }

  /** How tall the text may be now, or null for a component that has no height yet. */
  fun heightOf(owner: JComponent): Int? {
    val edge = owner.insets
    return (owner.height - edge.top - edge.bottom).takeIf { it > 0 }
  }

  /** The box to draw into: what Swing gives a text, or all there is for one that fills its component. */
  fun within(
    owner: JComponent,
    box: Rectangle,
    text: DrawnText
  ): Rectangle {
    if (!text.isFilling) {
      return box
    }
    val edge = owner.insets
    val width = widthOf(owner, owner.width)
    val isIconFirst = box.x > edge.left && iconRoom(owner) > 0
    val left = box.x.coerceAtMost(edge.left + iconRoom(owner)).takeIf { isIconFirst } ?: edge.left
    if (!text.isVertical) {
      return Rectangle(left, box.y, width, box.height)
    }
    return Rectangle(left, edge.top, width, heightOf(owner) ?: box.height)
  }

  fun prepare(pen: Graphics2D) {
    GraphicsUtil.setupAntialiasing(pen)
    pen.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON)
  }

  private fun iconRoom(owner: JComponent): Int {
    val icon = iconOf(owner) ?: return 0
    val gap = (owner as? JLabel)?.iconTextGap ?: (owner as? AbstractButton)?.iconTextGap ?: 0
    return icon.iconWidth + gap
  }

  private fun iconOf(owner: JComponent): Icon? =
    when (owner) {
      is JLabel -> owner.icon
      is JCheckBox -> owner.icon ?: UIManager.getIcon("CheckBox.icon")
      is JRadioButton -> owner.icon ?: UIManager.getIcon("RadioButton.icon")
      is AbstractButton -> owner.icon
      else -> null
    }
}
