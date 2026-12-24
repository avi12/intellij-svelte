package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.layout.against
import com.avi12.intellijsvelte.ui.layout.contentWidth
import com.avi12.intellijsvelte.ui.style.BoxStyle
import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.box.BySide
import java.awt.Component
import java.awt.Insets
import javax.swing.JComponent
import javax.swing.border.AbstractBorder
import javax.swing.border.CompoundBorder

/** The paddings that are a share of the width of the panel around a component, as that width is now. */
internal class SharePadding(
  private val sides: BySide<Size?>
) : AbstractBorder() {
  override fun getBorderInsets(
    c: Component?,
    insets: Insets
  ): Insets {
    val width = c?.parent?.let { it.contentWidth(it.width) } ?: 0

    fun roomOf(side: Size?) = (side as? Size.Fixed)?.length?.against(width)?.coerceAtLeast(0) ?: 0
    insets.set(roomOf(sides.top), roomOf(sides.left), roomOf(sides.bottom), roomOf(sides.right))
    return insets
  }

  companion object {
    /** Puts them inside the border [component] has, in place of the ones put there before. */
    fun apply(
      component: JComponent,
      sides: BySide<Size?>
    ) {
      val around = component.border as? CompoundBorder
      val isAdded = around?.insideBorder is SharePadding
      val own = around?.outsideBorder.takeIf { isAdded } ?: component.border.takeIf { !isAdded }
      val isAsked = sides != BoxStyle().padding
      val isChanging = isAsked || isAdded
      if (isChanging) {
        component.border = CompoundBorder(own, SharePadding(sides)).takeIf { isAsked } ?: own
      }
    }
  }
}
