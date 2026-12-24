package com.avi12.intellijsvelte.ui.text

import com.intellij.ide.ui.laf.darcula.ui.DarculaButtonUI
import com.intellij.ui.components.ActionLink
import com.intellij.util.ui.JBUI
import com.intellij.util.ui.NamedColorUtil
import java.awt.Color
import javax.swing.AbstractButton
import javax.swing.JButton
import javax.swing.JComponent
import javax.swing.UIManager
import javax.swing.plaf.UIResource

/** The color a component draws its own text with, by the state it is in. */
internal object TextColors {
  fun of(owner: JComponent): Color {
    val isStyled = owner.foreground !is UIResource && owner.foreground != null
    if (!owner.isEnabled) {
      return UIManager.getColor("Label.disabledForeground") ?: NamedColorUtil.getInactiveTextColor()
    }
    val isPlainLink = owner is ActionLink && !isStyled
    if (isPlainLink) {
      return linkColor(owner)
    }
    val isDefault = owner is JButton && !isStyled && DarculaButtonUI.isDefaultButton(owner)
    return UIManager.getColor("Button.default.foreground").takeIf { isDefault } ?: owner.foreground
  }

  private fun linkColor(link: AbstractButton): Color =
    when {
      link.model.isPressed -> JBUI.CurrentTheme.Link.Foreground.PRESSED
      link.model.isRollover -> JBUI.CurrentTheme.Link.Foreground.HOVERED
      else -> JBUI.CurrentTheme.Link.Foreground.ENABLED
    }
}
