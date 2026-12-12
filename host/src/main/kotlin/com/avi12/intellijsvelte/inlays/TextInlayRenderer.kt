package com.avi12.intellijsvelte.inlays

import com.intellij.openapi.editor.DefaultLanguageHighlighterColors
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorCustomElementRenderer
import com.intellij.openapi.editor.Inlay
import com.intellij.openapi.editor.colors.EditorFontType
import com.intellij.openapi.editor.markup.TextAttributes
import com.intellij.util.ui.JBUI
import java.awt.Font
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints

/** An inlay of the app: what the pointer reads from it, and what the controller removes before drawing anew. */
internal interface AppInlayRenderer : EditorCustomElementRenderer {
  val item: InlayItem
}

/** Draws a text hint in the colors the scheme gives parameter hints; one above a line starts at its indentation. */
internal class TextInlayRenderer(
  override val item: InlayItem,
  private val text: String
) : AppInlayRenderer {
  private fun font(editor: Editor): Font {
    val plain = editor.colorsScheme.getFont(EditorFontType.PLAIN)
    val family = item.fontFamily?.let { Font(it, Font.PLAIN, plain.size) } ?: plain
    return family.deriveFont(plain.size2D - 1f)
  }

  override fun calcWidthInPixels(inlay: Inlay<*>): Int =
    inlay.editor.contentComponent
      .getFontMetrics(font(inlay.editor))
      .stringWidth(text) + 2 * JBUI.scale(PADDING)

  override fun paint(
    inlay: Inlay<*>,
    graphics: Graphics,
    targetRegion: Rectangle,
    textAttributes: TextAttributes
  ) {
    val editor = inlay.editor
    val colors = editor.colorsScheme.getAttributes(DefaultLanguageHighlighterColors.INLINE_PARAMETER_HINT)
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      canvas.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON)
      canvas.font = font(editor)
      val isAbove = item.placement == InlayPlacement.ABOVE
      val left =
        if (isAbove) {
          targetRegion.x + indentOf(editor)
        } else {
          targetRegion.x
        }
      val width = calcWidthInPixels(inlay)
      colors?.backgroundColor?.let {
        canvas.color = it
        canvas.fillRect(left, targetRegion.y, width, targetRegion.height)
      }
      canvas.color = colors?.foregroundColor ?: editor.colorsScheme.defaultForeground
      val metrics = canvas.fontMetrics
      val baseline = targetRegion.y + (targetRegion.height - metrics.height) / 2 + metrics.ascent
      canvas.drawString(text, left + JBUI.scale(PADDING), baseline)
    } finally {
      canvas.dispose()
    }
  }

  private fun indentOf(editor: Editor): Int {
    val document = editor.document
    val offset = item.offset.coerceAtMost(document.textLength)
    val line = document.getLineNumber(offset)
    val start = document.getLineStartOffset(line)
    val content = document.immutableCharSequence.subSequence(start, document.getLineEndOffset(line))
    val indented = start + content.indexOfFirst { !it.isWhitespace() }.coerceAtLeast(0)
    return editor.offsetToXY(indented).x - editor.offsetToXY(start).x
  }

  private companion object {
    const val PADDING = 4
  }
}
