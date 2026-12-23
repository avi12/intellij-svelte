package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.wire.Field
import com.intellij.util.ui.UIUtil
import java.awt.Font
import java.awt.font.FontRenderContext

private const val MEASURED_SIZE = 1000f

/** How large the parts of a font are, as shares of its size: what `ex`, `ch`, `cap`, `ic` and `lh` read. */
internal data class FontMeasures(
  val exHeight: Double,
  val zeroWidth: Double,
  val capHeight: Double,
  val ideographWidth: Double,
  val lineHeight: Double
) {
  fun toJson(): JsonValue =
    jsonObject(
      Field.EX_HEIGHT to JsonNumber(exHeight),
      Field.ZERO_WIDTH to JsonNumber(zeroWidth),
      Field.CAP_HEIGHT to JsonNumber(capHeight),
      Field.IDEOGRAPH_WIDTH to JsonNumber(ideographWidth),
      Field.LINE_HEIGHT to JsonNumber(lineHeight)
    )

  companion object {
    /** The name of the UI's own font, which a component without a `font-family` has. */
    const val INTERFACE = ""

    private const val IDEOGRAPH = '\u6c34'

    fun of(font: Font): FontMeasures {
      val measured = font.deriveFont(MEASURED_SIZE)
      val context = FontRenderContext(null, true, true)

      fun heightOf(text: String) = measured.createGlyphVector(context, text).visualBounds.height / MEASURED_SIZE

      fun widthOf(character: Char): Double {
        val glyph = measured.createGlyphVector(context, character.toString()).getGlyphMetrics(0)
        return glyph.advance.toDouble() / MEASURED_SIZE
      }

      return FontMeasures(
        exHeight = heightOf("x"),
        zeroWidth = widthOf('0'),
        capHeight = heightOf("H"),
        ideographWidth = IDEOGRAPH.takeIf(measured::canDisplay)?.let(::widthOf) ?: 1.0,
        lineHeight = measured.getLineMetrics("x", context).height.toDouble() / MEASURED_SIZE
      )
    }

    /** The measures of the two fonts the IDE draws with, by each name a stylesheet has for them. */
    fun ofIde(): Map<String, FontMeasures> {
      val label = UIUtil.getLabelFont()
      val editorFamily = IdeAppearance.scheme.editorFontName
      val interfaceFont = of(label)
      val editorFont = of(Font(editorFamily, Font.PLAIN, label.size))
      return mapOf(
        INTERFACE to interfaceFont,
        label.family to interfaceFont,
        Font.MONOSPACED to editorFont,
        editorFamily to editorFont
      )
    }
  }
}
