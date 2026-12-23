package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.layout.position.anchorNames
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.avi12.intellijsvelte.ui.style.effects.TextBox
import com.avi12.intellijsvelte.ui.widgets.button.StyledButton
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Cursor
import java.awt.Font
import javax.swing.JComponent
import javax.swing.JTextField
import javax.swing.SwingUtilities

internal const val BOLD_FROM = 600

/** Paints a node with what the stylesheets resolved for it: color, font, size and whether it shows. */
internal object StyleApplier {
  fun apply(node: UiNode) {
    val style = node.style
    updateVisibility(node)
    node.component.anchorNames = style.placement.anchorNames
    TextBox.strip(node.component)
    val control = node.widget.control
    val look = node.look
    // A tab's colors paint its strip, not the panel that is its page: the `tabs` parent reads them
    val isColorable = node.tag != Tag.TAB
    if (isColorable) {
      colors(control, look, style)
    }
    font(control, look, style)
    sizes(node.component, look, style)
    ElementStyle.apply(node)
    applyCursor(node)
  }

  /**
   * A cursor is per component, so it is set again whenever the style or the parent changes. What is inside a button
   * presses it, so it shows the button's cursor unless its own style asks for another.
   */
  fun applyCursor(node: UiNode) {
    val button = SwingUtilities.getAncestorOfClass(StyledButton::class.java, node.component) as? StyledButton
    Cursors.apply(node.component, cursorOf(node, button))
    // A button's style can arrive after what is inside it
    val isPressed = button != null || node.component is StyledButton
    if (isPressed) {
      for (child in node.children) {
        applyCursor(child)
      }
    }
  }

  private fun cursorOf(
    node: UiNode,
    button: StyledButton?
  ): Cursor {
    val style = node.style
    // A tab strip's cursor is for its titles alone, which show it themselves: not the whole strip or the page below
    val isStrip = node.tag == Tag.TABS
    val pictures = style.interaction.cursorPictures
    val picture = pictures.firstNotNullOfOrNull { it.cursor() }.takeUnless { isStrip }
    val asked = style.cursor.takeUnless { isStrip }
    val pressing = button?.cursor.takeIf { asked == null }
    // As on the web, text that can be selected shows it
    val isSelectable = node.tag == Tag.LABEL && style.interaction.userSelect == UserSelect.TEXT
    val kind = asked ?: CursorKind.TEXT.takeIf { isSelectable }
    return picture ?: pressing ?: Cursors.of(Cursors.resolve(node.tag, kind))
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
      control.foreground = foreground ?: look.restoredForeground()
      look.isForegroundStyled = foreground != null
    }
    val background = style.backgroundColor?.let { Color(it, true) }
    val shouldSetBackground = background != null || look.isBackgroundStyled
    if (shouldSetBackground) {
      control.background = background ?: look.restoredBackground()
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
    val isFontUntouched = !isStyled && !look.isFontStyled
    if (isFontUntouched) {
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
    val family = EditorFont.familyOf(style.fontFamily) ?: base.family
    val own = style.fontFile?.let(FontFiles::load)?.deriveFont(flags, size)
    val font = own ?: Font(family, flags, base.size).deriveFont(size)
    return FontAttributes.apply(font, style.appearance)
  }

  private fun sizes(
    component: JComponent,
    look: Look,
    style: Style
  ) {
    val isSized = style.hasSize
    val isSizeUntouched = !isSized && !look.isSizeStyled
    if (isSizeUntouched) {
      return
    }
    look.isSizeStyled = isSized
    applySizes(component, style)
  }

  /**
   * Gives [component] the sizes [style] asks for, in CSS pixels, and its natural ones on an axis the style leaves
   * alone. The layout calls it too, with a percent resolved to pixels.
   */
  fun applySizes(
    component: JComponent,
    style: Style
  ) {
    // A set size is a snapshot of both axes, so one whose content changes applies the styled axes itself
    if (component is SizedByStyle) {
      component.sizeBy(style)
      return
    }
    if (component is JTextField) {
      TextColumns.yieldTo(style, component)
    }
    component.preferredSize = null
    component.minimumSize = null
    component.maximumSize = null
    component.preferredSize = resized(component.preferredSize, style.width, style.height)
    component.minimumSize = resized(component.minimumSize, style.minWidth, style.minHeight)
    component.maximumSize = resized(component.maximumSize, style.maxWidth, style.maxHeight)
    component.isSizedByStyle = style.hasSize
  }

  private fun Int?.orPlain() = this ?: Font.PLAIN
}
