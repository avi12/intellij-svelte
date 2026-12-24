package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.style.CaretShape
import com.intellij.util.ui.JBUI
import java.awt.Graphics
import java.awt.Rectangle
import javax.swing.text.Caret
import javax.swing.text.DefaultCaret
import javax.swing.text.JTextComponent

private const val LINE = 2
private const val BAR = 1

/** The text cursor in the shape `caret-shape` asks for: a line before the character, a box over it or a line under it. */
internal class ShapedCaret(
  private val shape: CaretShape
) : DefaultCaret() {
  // The superclass repaints the place of a thin line; the shape may be as wide as a character
  @Synchronized
  override fun damage(place: Rectangle?) {
    val area = place?.let(::areaAt) ?: return
    x = area.x
    y = area.y
    width = area.width
    height = area.height
    repaint()
  }

  override fun paint(g: Graphics) {
    if (!isVisible) {
      return
    }
    val place = runCatching { component.modelToView2D(dot) }.getOrNull()?.bounds ?: return
    val area = areaAt(place)
    val isMoved = area != this
    if (isMoved) {
      setBounds(area)
    }
    g.color = component.caretColor
    g.fillRect(area.x, area.y, area.width, area.height)
    val isLetterCovered = shape == CaretShape.BLOCK
    if (isLetterCovered) {
      letterOver(g, place)
    }
  }

  private fun letterOver(
    g: Graphics,
    place: Rectangle
  ) {
    val covered = characterAt() ?: return
    g.color = component.background
    g.font = component.font
    g.drawString(covered.toString(), place.x, place.y + component.getFontMetrics(component.font).ascent)
  }

  private fun areaAt(place: Rectangle): Rectangle {
    val metrics = component.getFontMetrics(component.font)
    val letter = metrics.charWidth(characterAt() ?: ' ')
    val line = JBUI.scale(LINE)
    return when (shape) {
      CaretShape.BAR -> Rectangle(place.x, place.y, JBUI.scale(BAR), place.height)
      CaretShape.BLOCK -> Rectangle(place.x, place.y, letter, place.height)
      CaretShape.UNDERSCORE -> Rectangle(place.x, place.y + place.height - line, letter, line)
    }
  }

  // What the caret stands before, null at the end of a line
  private fun characterAt(): Char? {
    val document = component.document
    val isAtEnd = dot >= document.length
    if (isAtEnd) {
      return null
    }
    return document.getText(dot, 1).firstOrNull()?.takeUnless { it.isISOControl() }
  }
}

/** Gives a text input the caret its style asks for, and the platform's own back when the style stops asking. */
internal class CaretPaint(
  private val input: JTextComponent
) {
  private var native: Caret? = null
  private var nativeRate: Int? = null
  private var shown: CaretShape? = null

  fun apply(
    shape: CaretShape?,
    isSteady: Boolean
  ) {
    val isReshaped = shape != shown
    if (isReshaped) {
      shown = shape
      swap(shape)
    }
    val isRateTouched = isSteady || nativeRate != null
    if (isRateTouched) {
      val rate = nativeRate ?: input.caret.blinkRate
      input.caret.blinkRate = 0.takeIf { isSteady } ?: rate
      nativeRate = rate.takeIf { isSteady }
    }
  }

  private fun swap(shape: CaretShape?) {
    val former = input.caret
    val own = native ?: former
    val next = shape?.let(::ShapedCaret) ?: own
    val (dot, mark) = former.dot to former.mark
    next.blinkRate = former.blinkRate
    input.caret = next
    next.dot = mark
    next.moveDot(dot)
    // A caret shows itself as its input gets the focus, which this one may have already
    next.isVisible = input.isFocusOwner && input.isEditable
    native = own.takeIf { shape != null }
  }
}
