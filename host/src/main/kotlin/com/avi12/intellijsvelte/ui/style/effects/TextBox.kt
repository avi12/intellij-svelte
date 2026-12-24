package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.text.TextViews
import com.avi12.intellijsvelte.ui.widgets.input.UiFontTextArea
import com.intellij.util.ui.JBUI
import java.awt.Font
import java.awt.Insets
import javax.swing.JComponent
import javax.swing.border.Border
import javax.swing.border.CompoundBorder
import javax.swing.border.EmptyBorder
import kotlin.math.roundToInt

// The components that show one line of text, whose box a line height and an indent can size
private val ONE_LINE =
  setOf(
    Tag.LABEL,
    Tag.LINK,
    Tag.BUTTON,
    Tag.CHECK_BOX,
    Tag.RADIO,
    Tag.TEXT_FIELD,
    Tag.PASSWORD_FIELD,
    Tag.NUMBER_FIELD,
    Tag.SEARCH_FIELD
  )

/** The room `line-height` and `text-indent` add around the text, on top of whatever border the component has. */
internal class TextBoxBorder(
  val inner: Border?,
  room: Insets
) : CompoundBorder(inner, EmptyBorder(room))

internal object TextBox {
  /** Takes the room off, before the style's own border is worked out again. */
  fun strip(component: JComponent) {
    val border = component.border as? TextBoxBorder ?: return
    component.border = border.inner
  }

  fun apply(node: UiNode) {
    val effects = node.style.effects
    val control = node.widget.control
    val height = effects.lineHeight?.let { pixelsOf(it, control.font) }
    if (control is UiFontTextArea) {
      control.lineHeight = height
      return
    }
    if (node.tag !in ONE_LINE) {
      return
    }
    // A text the host draws has its line height and its indent in it
    val isDrawn = TextViews.of(control) != null
    if (isDrawn) {
      return
    }
    val extra = height?.let { it - control.getFontMetrics(control.font).height } ?: 0
    val indent = JBUI.scale(effects.textIndent.toFloat()).roundToInt()
    val isUntouched = extra == 0 && indent == 0
    if (isUntouched) {
      return
    }
    val top = Math.floorDiv(extra, 2)
    strip(node.component)
    node.component.border = TextBoxBorder(node.component.border, Insets(top, indent, extra - top, 0))
    node.component.revalidate()
  }

  /** A line's height in the IDE's pixels; a ratio is of the font's size, which is scaled already. */
  fun pixelsOf(
    height: LineHeight,
    font: Font
  ): Int {
    val pixels = height.pixels?.let { JBUI.scale(it.toFloat()) }
    return (pixels ?: (font.size2D * (height.ratio ?: 1.0).toFloat())).roundToInt()
  }
}
