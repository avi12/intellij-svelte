package com.avi12.intellijsvelte.ui.text

import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Shape
import javax.swing.JComponent
import javax.swing.text.Document
import javax.swing.text.PlainDocument
import javax.swing.text.Position
import javax.swing.text.View

/**
 * A styled text as the view Swing asks every label and button for its HTML text, whatever the look and feel: it is
 * measured and painted where the component's own text would be.
 */
internal class StyledTextView(
  private val owner: JComponent,
  val text: DrawnText,
  private val content: String
) : View(null) {
  override fun getPreferredSpan(axis: Int): Float {
    val isAcross = axis == X_AXIS
    val span = widthNow().takeIf { isAcross } ?: heightNow()
    return StyledText.whole(span).toFloat()
  }

  // A component short of room gives up its text first, as with a plain one
  override fun getMinimumSpan(axis: Int): Float {
    val isAcross = axis == X_AXIS
    return StyledText.whole(text.narrowestWidth).toFloat().takeIf { isAcross } ?: getPreferredSpan(axis)
  }

  override fun getMaximumSpan(axis: Int): Float = getPreferredSpan(axis)

  private fun widthNow(): Double {
    val height = TextRoom.heightOf(owner) ?: return text.naturalWidth
    return text.widthAt(height.toDouble()) ?: text.naturalWidth
  }

  // A component that has a width already asks how tall its text is at that width
  private fun heightNow(): Double {
    val width = TextRoom.widthOf(owner) ?: return text.naturalHeight
    val beside = (text as? StyledText)?.beside?.at(width.toDouble())
    return beside?.height ?: text.heightAt(width.toDouble())
  }

  override fun paint(
    g: Graphics,
    allocation: Shape
  ) {
    val box = allocation.bounds
    val room = TextRoom.within(owner, box, text)
    val pen = g.create() as Graphics2D
    try {
      TextRoom.prepare(pen)
      pen.translate(room.x, room.y)
      text.paint(pen, room.width.toDouble(), room.height.toDouble(), TextColors.of(owner))
    } finally {
      pen.dispose()
    }
  }

  // A screen reader asks for the document of a text it was told is HTML
  override fun getDocument(): Document = PlainDocument().apply { insertString(0, content, null) }

  override fun modelToView(
    pos: Int,
    a: Shape,
    b: Position.Bias
  ): Shape = a

  override fun viewToModel(
    x: Float,
    y: Float,
    a: Shape,
    biasReturn: Array<Position.Bias>
  ): Int = 0
}
