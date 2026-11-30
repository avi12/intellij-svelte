package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Font
import java.awt.font.TextAttribute
import javax.swing.JComponent

private const val BOLD_FROM = 600
private val UNDERLINED = mapOf(TextAttribute.UNDERLINE to TextAttribute.UNDERLINE_ON)

/** Paints a node with what the stylesheets resolved for it: color, font, size and whether it shows. */
internal object StyleApplier {
  fun apply(node: UiNode) {
    val style = node.style
    updateVisibility(node)
    val control = node.widget.control
    val look = node.look
    // A tab's colors paint its strip, not the panel that is its page: the `tabs` parent reads them
    val isColorable = node.tag != Tag.TAB
    if (isColorable) {
      colors(control, look, style)
    }
    font(control, look, style)
    sizes(node.component, look, style)
    applyCursor(node)
  }

  /** A cursor is per component, so it is set again whenever the style or the parent changes. */
  fun applyCursor(node: UiNode) {
    Cursors.apply(node.component, Cursors.resolve(node.tag, node.style.cursor))
  }

  fun updateVisibility(node: UiNode) {
    node.component.isVisible = node.isVisibleAttribute && !node.style.isHidden
  }

  private fun colors(
    control: JComponent,
    look: Look,
    style: Style
  ) {
    val foreground = style.color?.let { Color(it, true) }
    val shouldSetForeground = foreground != null || look.isForegroundStyled
    if (shouldSetForeground) {
      control.foreground = foreground ?: look.foreground
      look.isForegroundStyled = foreground != null
    }
    val background = style.backgroundColor?.let { Color(it, true) }
    val shouldSetBackground = background != null || look.isBackgroundStyled
    if (shouldSetBackground) {
      control.background = background ?: look.background
      control.isOpaque = background != null || look.isOpaque
      look.isBackgroundStyled = background != null
    }
  }

  private fun font(
    control: JComponent,
    look: Look,
    style: Style
  ) {
    val isStyled = style.hasFont
    if (!isStyled && !look.isFontStyled) {
      return
    }
    control.font = derive(look.font, style).takeIf { isStyled } ?: look.font
    look.isFontStyled = isStyled
  }

  private fun derive(
    base: Font,
    style: Style
  ): Font {
    val isBold = style.fontWeight?.let { it >= BOLD_FROM } ?: base.isBold
    val isItalic = style.isItalic ?: base.isItalic
    val flags = Font.BOLD.takeIf { isBold }.orPlain() or Font.ITALIC.takeIf { isItalic }.orPlain()
    val size = style.fontSize?.let { JBUI.scaleFontSize(it.toFloat()).toFloat() } ?: base.size2D
    val family = style.fontFamily ?: base.family
    val font = Font(family, flags, base.size).deriveFont(size)
    return font.takeIf { style.appearance.isUnderlined != true } ?: font.deriveFont(UNDERLINED)
  }

  private fun sizes(
    component: JComponent,
    look: Look,
    style: Style
  ) {
    val isSized = style.hasSize
    if (!isSized && !look.isSizeStyled) {
      return
    }
    look.isSizeStyled = isSized
    // A set size is a snapshot of both axes, so one whose content changes applies the styled axes itself
    if (component is SizedByStyle) {
      component.sizeBy(style)
      return
    }
    component.preferredSize = null
    component.minimumSize = null
    component.maximumSize = null
    component.preferredSize = resized(component.preferredSize, style.width, style.height)
    component.minimumSize = resized(component.minimumSize, style.minWidth, style.minHeight)
    component.maximumSize = resized(component.maximumSize, style.maxWidth, style.maxHeight)
  }

  private fun Int?.orPlain() = this ?: Font.PLAIN
}
