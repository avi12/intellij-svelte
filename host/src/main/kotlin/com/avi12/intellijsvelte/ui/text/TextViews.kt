package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.effects.TextBox
import com.avi12.intellijsvelte.ui.style.text.TextRendering
import com.intellij.DynamicBundle
import java.awt.font.FontRenderContext
import java.beans.PropertyChangeListener
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.plaf.basic.BasicHTML

private const val STATE = "intellij-svelte.styledText"
private const val HTML_PREFIX = "<html>"
private val INPUTS = setOf("text", "font", "foreground", "enabled", "componentOrientation", BasicHTML.propertyKey)

private class ViewState(
  var style: Style
) {
  var isUpdating = false
  var listener: PropertyChangeListener? = null
}

/**
 * Gives a label or a button the [StyledTextView] its style asks for, and takes it away when the style no longer does.
 * The look and feel drops the view whenever the text or the font changes, so each such change puts a new one in.
 */
internal object TextViews {
  fun apply(
    control: JComponent,
    style: Style
  ) {
    val hasText = control is JLabel || control is AbstractButton
    if (!hasText) {
      return
    }
    val current = control.getClientProperty(STATE) as? ViewState
    val isNeeded = isNeeded(style)
    val isUntouched = current == null && !isNeeded
    if (isUntouched) {
      return
    }
    if (!isNeeded) {
      control.removePropertyChangeListener(current?.listener)
      control.putClientProperty(STATE, null)
      BasicHTML.updateRenderer(control, textOf(control))
      control.revalidate()
      control.repaint()
      return
    }
    val state = current ?: ViewState(style).also { install(control, it) }
    state.style = style
    refresh(control, state)
  }

  fun of(control: JComponent): StyledTextView? = control.getClientProperty(BasicHTML.propertyKey) as? StyledTextView

  /** Whether the host draws this text itself. */
  fun isNeeded(style: Style): Boolean {
    val isGenerated = listOf(Part.BEFORE, Part.AFTER).any { style.part(it).hasLook() }
    val hasParts = style.part(Part.FIRST_LETTER) != Style() || style.part(Part.FIRST_LINE) != Style()
    val isReplaced =
      !style.text.content
        ?.pieces
        .isNullOrEmpty()
    val isMarked =
      style
        .part(Part.MARKER)
        .text.content
        ?.isInside == true
    return style.text.isDrawn || isGenerated || isReplaced || hasParts || isMarked
  }

  // Generated content without a look of its own is a part of the text Swing draws
  private fun Style.hasLook(): Boolean {
    val isPlain = copy(content = null, text = text.copy(content = null)) == Style()
    return content != null && !(isPlain && text.content?.pieces.isNullOrEmpty())
  }

  private fun install(
    control: JComponent,
    state: ViewState
  ) {
    val listener =
      PropertyChangeListener { event ->
        if (event.propertyName in INPUTS) {
          refresh(control, state)
        }
      }
    state.listener = listener
    control.addPropertyChangeListener(listener)
    control.putClientProperty(STATE, state)
  }

  private fun refresh(
    control: JComponent,
    state: ViewState
  ) {
    if (state.isUpdating) {
      return
    }
    state.isUpdating = true
    try {
      val text = textOf(control)
      // HTML is laid out by Swing's own view
      val isPlain = !text.startsWith(HTML_PREFIX, ignoreCase = true)
      if (isPlain) {
        control.putClientProperty(BasicHTML.propertyKey, viewOf(control, state.style, text))
      }
    } finally {
      state.isUpdating = false
    }
    control.revalidate()
    control.repaint()
  }

  private fun viewOf(
    control: JComponent,
    style: Style,
    text: String
  ): StyledTextView {
    val isCombined = style.text.writing != null && style.text.isCombined
    if (!isCombined) {
      return StyledTextView(control, drawn(control, style, text), text)
    }
    val across = style.copy(text = style.text.copy(writing = null))
    return StyledTextView(control, CombinedText(drawn(control, across, text), control.font.size2D.toDouble()), text)
  }

  private fun drawn(
    control: JComponent,
    style: Style,
    text: String
  ): StyledText {
    val font = control.font
    val metrics = control.getFontMetrics(font)
    val height = style.effects.lineHeight?.let { TextBox.pixelsOf(it, font).toDouble() } ?: metrics.height.toDouble()
    val source = TextSource(text, style, font, height, DynamicBundle.getLocale())
    val isPrecise = style.text.font.rendering == TextRendering.GEOMETRIC
    val whole = metrics.fontRenderContext
    // Letters that sit between pixels, where a component rounds each to a whole one
    val exact = FontRenderContext(whole.transform, true, true).takeIf { isPrecise } ?: whole
    return StyledText(source, exact, !control.componentOrientation.isLeftToRight)
  }

  private fun textOf(control: JComponent): String =
    when (control) {
      is JLabel -> control.text.orEmpty()
      is AbstractButton -> control.text.orEmpty()
      else -> ""
    }
}
